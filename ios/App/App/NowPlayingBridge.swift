import Foundation
import UIKit
import MediaPlayer
import AVFoundation

/// Registers Cadence as a DURABLE OS "Now Playing" app via MPNowPlayingInfoCenter
/// + MPRemoteCommandCenter, and relays the remote transport commands back to the
/// web player.
///
/// Why native (not just the WKWebView's W3C MediaSession): WebKit only holds the
/// Now Playing slot WHILE its <audio> is actively playing — pause, background, or
/// a Bluetooth route drop tears it down. So on a Bluetooth RECONNECT iOS resumes
/// whichever app kept a durable registration (Apple Podcasts/Music register
/// natively), not Cadence. Registering here keeps Cadence the Now Playing app
/// across pause/background/route changes, so a reconnect resumes THIS app's queue.
///
/// The web player stays the source of truth: it pushes STATE (title/art/position/
/// isPlaying) via `update(...)`, and native hands remote COMMANDS to `onCommand`
/// (MainViewController turns each into a `cadence:nowplaying:*` DOM event — the
/// same evaluateJavaScript relay used for the watch + audio interruptions).
final class NowPlayingBridge: NSObject {
    /// Command strings handed to the web layer: "play" | "pause" | "next" | "prev".
    var onCommand: ((String) -> Void)?
    /// Absolute-seek target in seconds from the lock-screen scrubber.
    var onSeek: ((Double) -> Void)?
    /// Native-side diagnostics (category, message) → the web diagnostics timeline.
    var onLog: ((String, String) -> Void)?
    /// Re-activate the app's AVAudioSession; returns whether iOS accepted. Injectable
    /// so tests can observe the call without an audio session.
    var reactivateAudioSession: () -> Bool = {
        do {
            try AVAudioSession.sharedInstance().setActive(true)
            return true
        } catch {
            return false
        }
    }
    /// What the handler says about the audio session at command time (route,
    /// other-audio) — diagnostics only. Injectable so tests need no session.
    var describeAudioSession: () -> String = {
        let s = AVAudioSession.sharedInstance()
        let outs = s.currentRoute.outputs.map(\.portType.rawValue).joined(separator: ",")
        return "route=\(outs.isEmpty ? "none" : outs) otherAudio=\(s.isOtherAudioPlaying)"
    }

    private var artworkURL: String?
    private var artworkCache: MPMediaItemArtwork?
    /// Serialises artwork fetches so a fast metadata change can't race two loads
    /// onto the info center out of order.
    private let artworkQueue = DispatchQueue(label: "com.johncorser.cadence.nowplaying.art")

    /// Wire the remote command center once. Each handler forwards to the web
    /// player and returns `.success` so iOS keeps sending us commands.
    func activate() {
        let center = MPRemoteCommandCenter.shared()
        center.playCommand.addTarget { [weak self] _ in self?.handle("play") ?? .commandFailed }
        center.pauseCommand.addTarget { [weak self] _ in self?.handle("pause") ?? .commandFailed }
        // A toggle from some accessories → derive from the last known state.
        center.togglePlayPauseCommand.addTarget { [weak self] _ in
            self?.handle(self?.isPlaying == true ? "pause" : "play") ?? .commandFailed
        }
        center.nextTrackCommand.addTarget { [weak self] _ in self?.handle("next") ?? .commandFailed }
        center.previousTrackCommand.addTarget { [weak self] _ in self?.handle("prev") ?? .commandFailed }
        // Explicitly enable track skip. addTarget enables a command implicitly, but
        // asserting it here guards against any later OS/state reset silently
        // disabling it — the skip buttons are the whole point of a music player's
        // lock screen, and we saw them disappear on device.
        center.nextTrackCommand.isEnabled = true
        center.previousTrackCommand.isEnabled = true
        // Absolute scrubber seek (lock screen / CarPlay).
        center.changePlaybackPositionCommand.addTarget { [weak self] event in
            guard let e = event as? MPChangePlaybackPositionCommandEvent else { return .commandFailed }
            self?.onSeek?(e.positionTime)
            return .success
        }
        // We're a music player: expose track skip, not ±15s podcast skip, so the
        // lock screen shows next/prev (iOS prefers skip buttons when registered).
        center.skipForwardCommand.isEnabled = false
        center.skipBackwardCommand.isEnabled = false
    }

    private var isPlaying = false

    /// Whether a remote command will START sound on a currently silent player —
    /// the case that needs the audio session re-activated first (see `handle`).
    /// Pause never does; play/next/prev while already playing have a live
    /// session, and re-activating one mid-playback itself fires an interruption
    /// that pauses the WKWebView's <audio> (the #318 pause loop).
    static func startsAudio(_ command: String, isPlaying: Bool) -> Bool {
        !isPlaying && ["play", "next", "prev"].contains(command)
    }

    /// A remote command arrived: re-assert the audio session when it is about to
    /// start sound, then relay it to the web player.
    ///
    /// Why: when Bluetooth / headphones disconnect, iOS pauses us AND interrupts
    /// the audio session with reason `routeDisconnected` — and that interruption
    /// never gets an `.ended` notification, so the session stays inactive and
    /// WebKit's media session stays "interrupted". A lock-screen play then reaches
    /// the web player, which calls `audio.play()`, and WebKit silently refuses
    /// (it cannot activate the session from the background on its own). Opening
    /// the app was the only way out. The MPRemoteCommandCenter handler is the one
    /// background context where iOS lets the Now Playing app activate its session,
    /// so do it HERE, synchronously, before the play travels to the web layer —
    /// the same cure that fixed the dead first tap after a call (#362).
    func handle(_ command: String) -> MPRemoteCommandHandlerStatus {
        // Logged on RECEIPT, before anything else: device traces showed NO remote
        // command reaching the web layer after a Bluetooth drop, and this is how
        // we learn whether the native handler ever saw the tap.
        onLog?("remote-command", "\(command) received by native (lastKnownPlaying=\(isPlaying), \(describeAudioSession()))")
        if NowPlayingBridge.startsAudio(command, isPlaying: isPlaying) {
            let ok = reactivateAudioSession()
            onLog?("remote-command", "\(command) from silence — audio session reactivated: \(ok)")
        }
        DispatchQueue.main.async { [weak self] in self?.onCommand?(command) }
        return .success
    }

    /// Re-assert which transport commands the lock screen offers. iOS shows
    /// EITHER prev/next-track OR the ±seek buttons and PREFERS seek when those
    /// commands are enabled — and WebKit RE-ENABLES them on the shared
    /// MPRemoteCommandCenter whenever its media session takes over (every time
    /// the <audio> element starts playing). A one-time disable in activate() is
    /// not durable against that, which is how the lock screen regressed to ±10s
    /// buttons with no next/prev. Cheap to call on every state push.
    private func assertCommandPreferences() {
        let center = MPRemoteCommandCenter.shared()
        center.nextTrackCommand.isEnabled = true
        center.previousTrackCommand.isEnabled = true
        center.skipForwardCommand.isEnabled = false
        center.skipBackwardCommand.isEnabled = false
    }

    /// Update MPNowPlayingInfoCenter from the web player's state. Clears Now
    /// Playing when no track is loaded. Artwork is fetched off the main thread and
    /// only when the URL actually changes (cached otherwise).
    func update(_ state: NowPlayingSnapshot) {
        assertCommandPreferences()
        isPlaying = state.isPlaying
        // MediaPlayer's header: "This property must be set every time the app
        // begins or halts playback, otherwise remote control functionality may
        // not work as expected." It is also how this client, rather than
        // WebKit's, reads as the one to send the lock-screen tap to.
        MPNowPlayingInfoCenter.default().playbackState =
            !state.hasTrack ? .stopped : (state.isPlaying ? .playing : .paused)
        guard state.hasTrack else {
            MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
            artworkURL = nil
            artworkCache = nil
            return
        }
        publish(state)
        // The web player just unloaded its element so WebKit drops its Now
        // Playing claim (see lockScreenHandoff). WebKit's clear lands a moment
        // later than this push; write ours again after it, so the lock-screen
        // card is still Cadence's and the next tap comes HERE.
        if state.isReleased {
            onLog?("lockscreen", "web released its element — re-asserting native Now Playing")
            DispatchQueue.main.asyncAfter(deadline: .now() + reassertDelay) { [weak self] in
                self?.publish(state)
            }
        }
    }

    /// Delay before the post-release re-assert. Injectable for tests.
    var reassertDelay: TimeInterval = 0.7

    private func publish(_ state: NowPlayingSnapshot) {
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: state.title,
            MPMediaItemPropertyArtist: state.artist,
            MPMediaItemPropertyAlbumTitle: state.album,
            MPMediaItemPropertyPlaybackDuration: state.duration,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: state.position,
            // Rate drives the lock screen's interpolated scrubber between updates —
            // the REAL speed, or a 1.5× audiobook's scrubber drifts behind.
            MPNowPlayingInfoPropertyPlaybackRate: state.isPlaying ? state.speed : 0.0,
            MPNowPlayingInfoPropertyDefaultPlaybackRate: state.speed,
            // Queue position/length: without these iOS (and especially CarPlay /
            // some Bluetooth heads) treats the app as having no queue and GRAYS OUT
            // the prev/next-track buttons — the "lost next/prev" symptom. The web
            // player is the source of truth for the queue; we just mirror its shape.
            MPNowPlayingInfoPropertyPlaybackQueueCount: state.queueCount,
            MPNowPlayingInfoPropertyPlaybackQueueIndex: state.queueIndex,
        ]
        if let art = currentArtwork(for: state.artUrl) { info[MPMediaItemPropertyArtwork] = art }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }

    /// Return the cached artwork when the URL is unchanged; otherwise kick off a
    /// background fetch that patches the info center in place when it lands.
    private func currentArtwork(for url: String?) -> MPMediaItemArtwork? {
        guard let url = url, !url.isEmpty else {
            artworkURL = nil
            artworkCache = nil
            return nil
        }
        if url == artworkURL { return artworkCache }
        artworkURL = url
        artworkCache = nil
        fetchArtwork(url)
        return nil
    }

    private func fetchArtwork(_ url: String) {
        guard let u = URL(string: url) else { return }
        artworkQueue.async { [weak self] in
            guard
                let data = try? Data(contentsOf: u),
                let image = UIImage(data: data)
            else { return }
            let art = MPMediaItemArtwork(boundsSize: image.size) { _ in image }
            DispatchQueue.main.async {
                guard let self = self, self.artworkURL == url else { return } // stale
                self.artworkCache = art
                // Patch the existing info dict so we don't clobber a newer position.
                var info = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [:]
                info[MPMediaItemPropertyArtwork] = art
                MPNowPlayingInfoCenter.default().nowPlayingInfo = info
            }
        }
    }
}

/// The decoded now-playing state the web player posts (matches NowPlayingState in
/// src/features/nowplaying/nowPlayingTypes.ts).
struct NowPlayingSnapshot: Decodable {
    let title: String
    let artist: String
    let album: String
    let artUrl: String?
    let isPlaying: Bool
    let position: Double
    let duration: Double
    let hasTrack: Bool
    let queueIndex: Int
    let queueCount: Int
    /// Playback speed (1 = normal). Optional so an older web bundle without it
    /// still decodes; read through `speed`.
    var rate: Double? = nil
    /// The web player unloaded its paused element to hand the lock screen to
    /// native (optional: older bundles never send it). Read through `isReleased`.
    var released: Bool? = nil

    var isReleased: Bool { released ?? false }

    /// The playback speed to publish: the web player's, or 1 when absent/invalid.
    var speed: Double { (rate ?? 1) > 0 ? (rate ?? 1) : 1 }
}
