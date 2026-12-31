import AVFoundation
import Capacitor
import Foundation
import os.log
import UIKit

/// Native-side trace of the audio engine, readable in the device's unified log
/// (`subsystem == "com.johncorser.cadence"`), independent of the web process.
let audioLog = Logger(subsystem: "com.johncorser.cadence", category: "audio")

/// The iOS audio engine behind the web player's `AudioLike` interface
/// (src/features/player/engine/nativeAudio.ts): an AVPlayer in the UI process.
///
/// Why native: with the WKWebView's <audio> producing the sound, WebKit's GPU
/// process is the Now Playing client iOS wakes for a lock-screen tap, and that
/// client can do nothing while its web process is suspended — proven step by
/// step in the iPhone's unified log (Dec-19 2026). With the sound coming from
/// here, native is the only client; it handles play/pause/seek/next itself the
/// instant the tap arrives, advances to the next track and reports playback to
/// Jellyfin (JellyfinReporter) even while the web is frozen, and the web mirror
/// re-syncs from `getState` when it runs again.
///
/// The web stays the source of truth for the queue: it hands native a short
/// window around the current track (NativeQueue). Native only advances on its
/// own when the web has not reacted to `ended` within `advanceGrace` — i.e. it
/// is suspended.
@objc(NativeAudioPlugin)
public class NativeAudioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativeAudioPlugin"
    public let jsName = "NativeAudio"
    public let pluginMethods: [CAPPluginMethod] = [
        "load", "play", "pause", "seek", "setRate", "setVolume", "unload", "getState", "setQueue", "setReporting", "getEnvironment",
        "drainUnreported", "setSleepTimer",
    ].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    static weak var shared: NativeAudioPlugin?
    let engine = NativeAudioEngine()

    override public func load() {
        NativeAudioPlugin.shared = self
        engine.onState = { [weak self] state, event in
            var data = state
            data["event"] = event
            self?.notifyListeners("state", data: data)
        }
        engine.reporter.onReported = { [weak self] kind, id in
            self?.notifyListeners("reported", data: ["id": id, "kind": kind])
        }
        #if DEBUG
        // Validation only (scripts/ios-media-reset-sim.sh, ~/asc/reset.sh on a dev
        // build): the simulator has no media server of its own to kill and the
        // phone's can only be reset by hand (Settings → Developer), so stage the
        // notification iOS posts. Compiled out of Release.
        if let after = ProcessInfo.processInfo.environment["CADENCE_SIM_MEDIA_RESET_AFTER"].flatMap(Double.init) {
            DispatchQueue.main.asyncAfter(deadline: .now() + after) {
                NotificationCenter.default.post(name: AVAudioSession.mediaServicesWereResetNotification, object: AVAudioSession.sharedInstance())
            }
        }
        #endif
    }

    @objc func load(_ call: CAPPluginCall) {
        guard let src = call.getString("src") else { return call.reject("src is required") }
        engine.load(src: src, id: call.getString("id"), autoplay: call.getBool("autoplay") ?? false)
        call.resolve(engine.state())
    }
    @objc func play(_ call: CAPPluginCall) { engine.play(); call.resolve(engine.state()) }
    @objc func pause(_ call: CAPPluginCall) { engine.pause(); call.resolve(engine.state()) }
    @objc func seek(_ call: CAPPluginCall) {
        engine.seek(to: call.getDouble("seconds") ?? 0)
        call.resolve(engine.state())
    }
    @objc func setRate(_ call: CAPPluginCall) { engine.setRate(call.getDouble("rate") ?? 1); call.resolve(engine.state()) }
    @objc func setVolume(_ call: CAPPluginCall) { engine.setVolume(Float(call.getDouble("volume") ?? 1)); call.resolve(engine.state()) }
    @objc func unload(_ call: CAPPluginCall) { engine.unload(); call.resolve(engine.state()) }
    @objc func getState(_ call: CAPPluginCall) { call.resolve(engine.state()) }
    /// The web's sleep deadline (epoch ms; absent/null clears). Native keeps it
    /// from here on — see NativeAudioEngine.setSleepTimer.
    @objc func setSleepTimer(_ call: CAPPluginCall) {
        let fade = call.getDouble("fadeSeconds") ?? SleepFadePolicy.defaultFade
        if let ms = call.getDouble("endsAt"), ms > 0 {
            engine.setSleepTimer(endsAt: Date(timeIntervalSince1970: ms / 1000), fadeSeconds: fade)
        } else {
            engine.setSleepTimer(endsAt: nil, fadeSeconds: fade)
        }
        call.resolve(engine.state())
    }

    /// Where the app runs. The simulator validation (scripts/ios-native-audio-sim.sh)
    /// launches with CADENCE_SIM_AUTOPLAY=1 so the web starts the liked songs at
    /// boot — `simctl openurl cadence://play` stops at an "Open in Cadence?" sheet.
    @objc func getEnvironment(_ call: CAPPluginCall) {
        #if targetEnvironment(simulator)
        let simulator = true
        #else
        let simulator = false
        #endif
        let autoplay = simulator && ProcessInfo.processInfo.environment["CADENCE_SIM_AUTOPLAY"] == "1"
        var env: [String: Any] = ["simulator": simulator, "autoplay": autoplay]
        #if DEBUG
        // Validation only (scripts/ios-sleep-timer-sim.sh): ask the web to arm a
        // sleep timer N seconds out, the way a listener would — the web then hands
        // the deadline down to this engine, so the whole chain is what is proven.
        if simulator, let secs = ProcessInfo.processInfo.environment["CADENCE_SIM_SLEEP_SECONDS"].flatMap(Double.init), secs > 0 {
            env["sleepSeconds"] = secs
        }
        // …or an end-of-chapter timer (the web computes the deadline from the
        // playing file's end), to prove the file's end sleeps instead of advancing.
        if simulator, ProcessInfo.processInfo.environment["CADENCE_SIM_SLEEP_CHAPTER"] == "1" {
            env["sleepChapter"] = true
        }
        #endif
        audioLog.info("environment: simulator=\(simulator, privacy: .public) autoplay=\(autoplay, privacy: .public)")
        call.resolve(env)
    }
    @objc func setQueue(_ call: CAPPluginCall) {
        engine.setQueue(NativeQueue.decode(call.options) ?? .empty)
        call.resolve()
    }
    @objc func setReporting(_ call: CAPPluginCall) {
        guard let base = call.getString("apiBase") else {
            audioLog.info("reporting cleared")
            engine.reporter.config = nil
            return call.resolve()
        }
        audioLog.info("reporting configured base=\(base, privacy: .public)")
        let headers = (call.getObject("headers") ?? [:]).compactMapValues { $0 as? String }
        engine.reporter.config = .init(apiBase: base, headers: headers, userId: call.getString("userId") ?? "")
        call.resolve()
    }
    /// The plays the reporter could not deliver, handed to the web's play outbox
    /// (which records them once the server answers) and forgotten here.
    @objc func drainUnreported(_ call: CAPPluginCall) {
        let plays = engine.reporter.unreported.drain()
        if !plays.isEmpty { audioLog.info("handing \(plays.count, privacy: .public) unreported plays to the web") }
        call.resolve(["plays": plays.map { $0.dictionary }])
    }
}

/// AVPlayer with HTMLMediaElement-shaped state and events.
final class NativeAudioEngine: NSObject {
    /// (state, event) — event names mirror the element's: play, pause, playing,
    /// waiting, canplay, loadedmetadata, timeupdate, seeking, ended, error,
    /// trackchange (native advanced on its own).
    var onState: (([String: Any], String) -> Void)?
    private(set) var queue = NativeQueue.empty

    /// The web pushed its queue window. The mirror's `load` carries only a src
    /// (it arrives before the window does at a cold start), so this is where the
    /// playing track learns its id — and reports its Start if it already plays.
    func setQueue(_ q: NativeQueue) {
        queue = q
        guard !src.isEmpty else { return }
        if currentId == nil || queue.current?.src != src { queue.select(src: src) }
        if let t = queue.current, t.src == src {
            currentId = t.id
            audiobook = t.audiobook
            if !paused, player.timeControlStatus == .playing { reportStartIfNeeded() }
        }
    }
    let reporter = JellyfinReporter()
    /// How long after `ended` native waits for the web to load the next track
    /// before advancing on its own (the web is suspended if it never does).
    static let advanceGrace: TimeInterval = 1.5

    private var player = AVPlayer()
    private var item: AVPlayerItem?
    private var playerObservers: [NSKeyValueObservation] = []
    private var itemObservers: [NSKeyValueObservation] = []
    private var itemNotifications: [NSObjectProtocol] = []
    private var timeObserver: Any?
    private var routeObserver: NSObjectProtocol?
    private var resetObserver: NSObjectProtocol?
    /// The last playhead the live player reported (a player whose media services
    /// died answers 0 or NaN, and that is the place a rebuilt one must resume at).
    private var lastObservedTime: Double = 0
    private var lastRecoveryAt = Date.distantPast
    private var advanceTimer: DispatchWorkItem?
    private var progressTimer: DispatchSourceTimer?
    private var playWatchdog: DispatchWorkItem?
    private var reloadedForThisPlay = false
    private var pausedAt: Date?
    private var positionAtPlay: Double = 0
    /// When the current play() was asked for (the watchdog's buffering budget runs from here).
    private var playRequestedAt = Date()
    /// A pause longer than this has almost certainly outlived the stream's
    /// connection (the app was suspended): reload before playing, don't probe.
    static let staleAfter: TimeInterval = 20
    /// How long a play may stay silent before the item is reloaded from scratch.
    /// After a long suspension the stream's connection is dead and AVPlayer waits
    /// forever; mediaremoted drops the app 5 s after an unanswered Play.
    static let playWatchdogDelay: TimeInterval = 1.5

    private(set) var src = ""
    private(set) var currentId: String?
    private(set) var paused = true
    private(set) var ended = false
    private(set) var readyState = 0
    private(set) var errorCode: Int?
    private var rate: Double = 1
    private var volume: Float = 1
    private var audiobook = false
    private var reportedId: String?
    /// The sleep timer's deadline, when one is armed; its ticking timer; and the
    /// fade it was asked for. Native owns these so the fade and the pause happen
    /// while the web process sleeps.
    private var sleepDeadline: Date?
    private var sleepTimer: DispatchSourceTimer?
    private var sleepFade: TimeInterval = SleepFadePolicy.defaultFade

    override init() {
        super.init()
        installPlayerObservers()
        routeObserver = NotificationCenter.default.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] n in
            // Headphones / Bluetooth gone: pause here too, so it happens even if the
            // web (which also pauses on this) is suspended.
            guard let raw = n.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
                  let reason = AVAudioSession.RouteChangeReason(rawValue: raw) else { return }
            let previous = (n.userInfo?[AVAudioSessionRouteChangePreviousRouteKey] as? AVAudioSessionRouteDescription)?.outputs.map(\.portType) ?? []
            if AudioRouteLoss.shouldPause(reason: reason, previousOutputs: previous), let self = self, !self.paused { self.pause() }
        }
        // iOS's media server restarted (it happens when another audio app takes it
        // down): every AVPlayer in this process is dead from then on and the audio
        // session cannot be activated ("Session lookup failed"). Rebuild.
        resetObserver = NotificationCenter.default.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in
            self?.recoverFromMediaServicesReset(reason: "mediaServicesWereReset")
        }
    }

    /// The one AVPlayer's observers; installed again on a rebuilt player.
    private func installPlayerObservers() {
        player.automaticallyWaitsToMinimizeStalling = true
        playerObservers.append(player.observe(\.timeControlStatus, options: [.new]) { [weak self] p, _ in
            guard let self = self else { return }
            switch p.timeControlStatus {
            case .playing:
                self.readyState = 4
                audioLog.info("timeControlStatus=playing at \(self.currentTime, privacy: .public)s")
                self.emit("playing")
                self.reportStartIfNeeded()
            case .waitingToPlayAtSpecifiedRate:
                audioLog.info("timeControlStatus=waiting reason=\(p.reasonForWaitingToPlay?.rawValue ?? "nil", privacy: .public)")
                if !self.paused { self.emit("waiting") }
            case .paused:
                audioLog.info("timeControlStatus=paused")
            @unknown default: break
            }
        })
        timeObserver = player.addPeriodicTimeObserver(forInterval: CMTime(seconds: 0.25, preferredTimescale: 600), queue: .main) { [weak self] _ in
            guard let self = self else { return }
            let t = self.player.currentTime().seconds
            if t.isFinite, t > 0 { self.lastObservedTime = t }
            if !self.paused { self.emit("timeupdate") }
        }
    }

    /// Throw the dead player away, make a new one, and put the current track back
    /// where it was (playing if it was playing). At most once every few seconds:
    /// a reset that keeps failing must not turn into a rebuild loop.
    /// A failure, with its reason, into the web diagnostics timeline. `audioLog`
    /// keeps it in the unified log too, but only the relay reaches an uploaded
    /// report — and "error code=2" alone cannot tell a dead socket from a dead
    /// decoder. Never carries a URL query (the API token rides there).
    func relayFailure(_ what: String, _ error: Error? = nil) {
        let line = error == nil ? what : "\(what): \(PlaybackFailure.describe(error))"
        DispatchQueue.main.async {
            (UIApplication.shared.delegate as? AppDelegate)?.nativeLog("audio-error", line)
        }
    }

    func recoverFromMediaServicesReset(reason: String) {
        guard Date().timeIntervalSince(lastRecoveryAt) > 5 else { return }
        lastRecoveryAt = Date()
        let at = lastObservedTime
        let wasPlaying = !paused && !src.isEmpty
        audioLog.notice("media services reset (\(reason, privacy: .public)) — rebuilding the player at \(at, privacy: .public)s, playing=\(wasPlaying, privacy: .public)")
        relayFailure("media services reset (\(reason)) — rebuilding the player at \(Int(at))s, playing=\(wasPlaying)")
        playWatchdog?.cancel()
        advanceTimer?.cancel()
        detachItem()
        playerObservers.forEach { $0.invalidate() }
        playerObservers = []
        if let t = timeObserver { player.removeTimeObserver(t) }
        timeObserver = nil
        player.pause()
        player = AVPlayer()
        installPlayerObservers()
        let session = AVAudioSession.sharedInstance()
        do { try session.setCategory(.playback, mode: .default) } catch { audioLog.error("setCategory after reset failed: \(error.localizedDescription, privacy: .public)") }
        reloadedForThisPlay = false
        guard !src.isEmpty else { return }
        // Put the same track back on the new player at the same place, playing or
        // paused as before (a paused item is ready for the next play()).
        load(src: src, id: currentId, autoplay: wasPlaying, resumeAt: at > 1 ? at : nil)
        if !wasPlaying { pausedAt = Date() }
    }

    // MARK: - Commands (the web mirror and the remote-command relay both land here)

    func load(src: String, id: String?, autoplay: Bool, resumeAt: Double? = nil) {
        audioLog.notice("load autoplay=\(autoplay, privacy: .public) resumeAt=\(resumeAt ?? -1, privacy: .public) src=\(src.prefix(60), privacy: .public)")
        advanceTimer?.cancel()
        playWatchdog?.cancel()
        let sameTrack = src == self.src && resumeAt != nil
        if resumeAt == nil { reloadedForThisPlay = false }
        if !sameTrack, currentId != nil, reporter.sessionId != nil { reporter.stop(position: currentTime) }
        detachItem()
        self.src = src
        if let id = id { queue.select(id: id) } else { queue.select(src: src) }
        currentId = id ?? (queue.current?.src == src ? queue.current?.id : nil)
        audiobook = queue.current?.src == src ? (queue.current?.audiobook ?? false) : false
        ended = false
        errorCode = nil
        readyState = 0
        paused = !autoplay
        guard let url = NativeAudioEngine.resolve(src) else {
            errorCode = 4 // MEDIA_ERR_SRC_NOT_SUPPORTED
            emit("error")
            skipAfterGraceIfWebSilent()
            return
        }
        let newItem = AVPlayerItem(url: url)
        item = newItem
        itemObservers.append(newItem.observe(\.status, options: [.new]) { [weak self] it, _ in
            guard let self = self, it === self.item else { return }
            switch it.status {
            case .readyToPlay:
                self.readyState = max(self.readyState, 1)
                if let at = resumeAt, at > 1 { self.player.seek(to: CMTime(seconds: at, preferredTimescale: 600)) }
                self.emit("loadedmetadata")
                self.emit("canplay")
            case .failed:
                audioLog.error("item failed: \(it.error?.localizedDescription ?? "?", privacy: .public)")
                self.relayFailure("item failed", it.error)
                if let e = it.error as NSError?, e.domain == AVFoundationErrorDomain,
                   e.code == AVError.mediaServicesWereReset.rawValue {
                    self.recoverFromMediaServicesReset(reason: "item: mediaServicesWereReset")
                    return
                }
                self.errorCode = 2 // MEDIA_ERR_NETWORK
                self.paused = true
                self.emit("error")
                self.skipAfterGraceIfWebSilent()
            default: break
            }
        })
        itemNotifications.append(NotificationCenter.default.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: newItem, queue: .main) { [weak self] _ in self?.didEnd() })
        itemNotifications.append(NotificationCenter.default.addObserver(forName: .AVPlayerItemFailedToPlayToEndTime, object: newItem, queue: .main) { [weak self] n in
            self?.relayFailure("failed to play to end", n.userInfo?[AVPlayerItemFailedToPlayToEndTimeErrorKey] as? Error)
            self?.errorCode = 2
            self?.paused = true
            self?.emit("error")
        })
        player.replaceCurrentItem(with: newItem)
        player.volume = volume
        emit("loadstart")
        if autoplay { play() }
    }

    func play() {
        do { try AVAudioSession.sharedInstance().setActive(true) } catch {
            audioLog.error("setActive failed: \(error.localizedDescription, privacy: .public)")
            if Date().timeIntervalSince(lastRecoveryAt) > 5 {
                paused = false
                recoverFromMediaServicesReset(reason: "setActive: \(error.localizedDescription)")
                return
            }
        }
        if ended { seek(to: 0) }
        ended = false
        paused = false
        advanceTimer?.cancel()
        let idle = pausedAt.map { Date().timeIntervalSince($0) } ?? 0
        pausedAt = nil
        if idle > NativeAudioEngine.staleAfter, !src.isEmpty, item != nil {
            // Paused long enough to have been suspended: the stream is dead. One
            // reload at the same place is faster than finding out the hard way.
            audioLog.notice("play after \(Int(idle), privacy: .public)s idle — reloading the stream at \(self.currentTime, privacy: .public)s")
            reloadedForThisPlay = true
            load(src: src, id: currentId, autoplay: true, resumeAt: currentTime)
            emit("play")
            return
        }
        audioLog.notice("play rate=\(self.rate, privacy: .public) at \(self.currentTime, privacy: .public)s")
        positionAtPlay = currentTime
        playRequestedAt = Date()
        player.playImmediately(atRate: Float(rate))
        emit("play")
        startProgressTimer()
        armPlayWatchdog()
    }

    /// "I pressed play and nothing happened": reload the same URL at the same
    /// place once, then let the error path speak.
    private func armPlayWatchdog() {
        playWatchdog?.cancel()
        let work = DispatchWorkItem { [weak self] in
            guard let self = self, !self.paused else { return }
            // Progress, not AVPlayer's own opinion: a dead stream can sit in any state.
            if self.currentTime > self.positionAtPlay + 0.3 { return }
            let waited = Date().timeIntervalSince(self.playRequestedAt)
            let verdict = PlayStallPolicy.verdict(buffering: self.isBuffering, waited: waited, reloadedAlready: self.reloadedForThisPlay)
            if verdict == .keepWaiting {
                // A 10-hour audiobook or a cold transcode: first audio takes a while, and the player says so.
                audioLog.notice("no audio yet after \(Int(waited), privacy: .public)s but the player is still trying — waiting")
                self.armPlayWatchdog()
                return
            }
            audioLog.error("play produced no progress in \(Int(waited), privacy: .public)s (reloaded already: \(self.reloadedForThisPlay, privacy: .public))")
            self.relayFailure("play produced no progress in \(Int(waited))s (reloaded already: \(self.reloadedForThisPlay), timeControl=\(self.player.timeControlStatus.rawValue), item error", self.item?.error)
            if verdict == .fail {
                self.errorCode = 2
                self.paused = true
                self.emit("error")
                self.skipAfterGraceIfWebSilent()
                return
            }
            self.reloadedForThisPlay = true
            let at = self.currentTime
            self.emit("waiting")
            self.load(src: self.src, id: self.currentId, autoplay: true, resumeAt: at)
        }
        playWatchdog = work
        DispatchQueue.main.asyncAfter(deadline: .now() + NativeAudioEngine.playWatchdogDelay, execute: work)
    }

    /// AVPlayer is still trying to get audio out: it reports `playing` or `waiting`
    /// (a 10-hour m4b sat at "playing at 0.0s" for 2+ s before the first sample)
    /// and the item has not failed. Only a player that went `paused` by itself, or
    /// a failed item, is a stall worth acting on before the buffering budget.
    private var isBuffering: Bool {
        player.timeControlStatus != .paused && item?.status != .failed
    }

    func pause() {
        audioLog.notice("pause at \(self.currentTime, privacy: .public)s")
        paused = true
        pausedAt = Date()
        playWatchdog?.cancel()
        // A pause after the file ended (the web finishing a sleep timer) means
        // "stay here": the native advance must not carry on to the next track.
        if ended { advanceTimer?.cancel() }
        player.pause()
        emit("pause")
    }

    func seek(to seconds: Double) {
        let t = CMTime(seconds: max(0, seconds), preferredTimescale: 600)
        emit("seeking")
        player.seek(to: t, toleranceBefore: .zero, toleranceAfter: .zero) { [weak self] _ in self?.emit("timeupdate") }
    }

    func setRate(_ r: Double) {
        rate = r > 0 ? r : 1
        if !paused { player.rate = Float(rate) }
    }

    func setVolume(_ v: Float) {
        volume = max(0, min(1, v))
        player.volume = volume
    }

    // MARK: - Sleep timer (native owns the deadline)

    /// Arm (or, with nil, clear) the sleep deadline. From `fadeSeconds` before it
    /// the player's volume falls to silence; at the deadline playback pauses,
    /// the listener's volume is restored and a `sleeptimer` event tells the web
    /// (when it next runs). The stored `volume` is never touched by the fade.
    func setSleepTimer(endsAt: Date?, fadeSeconds: TimeInterval) {
        sleepTimer?.cancel()
        sleepTimer = nil
        let wasFading = sleepDeadline.map { Date().distance(to: $0) < sleepFade } ?? false
        sleepDeadline = endsAt
        sleepFade = max(0, fadeSeconds)
        guard let deadline = endsAt else {
            audioLog.notice("sleep timer cleared")
            if wasFading { player.volume = volume }
            return
        }
        let remaining = Date().distance(to: deadline)
        audioLog.notice("sleep timer armed: \(Int(remaining), privacy: .public)s from now, fade \(Int(self.sleepFade), privacy: .public)s")
        if !wasFading || remaining >= sleepFade { player.volume = volume }
        let t = DispatchSource.makeTimerSource(queue: .main)
        // Wall-clock scheduling: the deadline is a moment in the night, not a
        // count of ticks, and must hold across the device dozing.
        t.schedule(wallDeadline: .now() + SleepFadePolicy.firstFireDelay(remaining: remaining, fade: sleepFade), repeating: .milliseconds(250))
        t.setEventHandler { [weak self] in self?.sleepTick() }
        t.resume()
        sleepTimer = t
    }

    private func sleepTick() {
        guard let deadline = sleepDeadline else { return }
        switch SleepFadePolicy.step(remaining: Date().distance(to: deadline), fade: sleepFade) {
        case .wait:
            break
        case .fade(let factor):
            player.volume = volume * factor
        case .due:
            audioLog.notice("sleep timer: pausing at \(self.currentTime, privacy: .public)s")
            advanceTimer?.cancel()
            if !paused { pause() }
            finishSleepTimer()
        }
    }

    /// The timer is done (deadline reached, or the file ended inside its reach):
    /// forget the deadline, put the listener's volume back, tell the web.
    private func finishSleepTimer() {
        sleepTimer?.cancel()
        sleepTimer = nil
        sleepDeadline = nil
        player.volume = volume
        emit("sleeptimer")
    }

    func unload() {
        advanceTimer?.cancel()
        stopProgressTimer()
        if reporter.sessionId != nil { reporter.stop(position: currentTime) }
        detachItem()
        player.replaceCurrentItem(with: nil)
        src = ""
        currentId = nil
        paused = true
        ended = false
        readyState = 0
        errorCode = nil
        emit("emptied")
    }

    /// A lock-screen / headset command. Handled here at once (no web round trip),
    /// so it works while the web process is suspended.
    func remote(_ command: String) {
        audioLog.notice("remote command: \(command, privacy: .public) (paused=\(self.paused, privacy: .public), src set=\(!self.src.isEmpty, privacy: .public))")
        switch command {
        case "play": if !src.isEmpty { play() }
        case "pause": pause()
        case "next": goTo(queue.next, afterAdvancing: { self.queue.advance() })
        case "prev":
            if currentTime > 3 { seek(to: 0) } else { goTo(queue.previous, afterAdvancing: { self.queue.back() }) }
        case "toggle": paused ? play() : pause()
        case "seekForward": seek(to: currentTime + NativeAudioEngine.watchSeekStep)
        case "seekBack": seek(to: max(0, currentTime - NativeAudioEngine.watchSeekStep))
        default: break
        }
    }

    /// The Apple Watch's seek nudge (matches SEEK_STEP in watchRemote.ts).
    static let watchSeekStep: Double = 15

    // MARK: - State

    var currentTime: Double {
        // A track that is still loading has no playhead of its own: AVPlayer can
        // keep answering with the previous item's time until the new item is
        // ready, which made a Previous right after Next read as "15 s in →
        // restart" (web mirror and lock-screen prev alike) instead of going back.
        guard readyState > 0 else { return 0 }
        let t = player.currentTime().seconds
        return t.isFinite ? max(0, t) : 0
    }

    var duration: Double {
        guard let d = item?.duration.seconds, d.isFinite else { return 0 }
        return d
    }

    func state() -> [String: Any] {
        var s: [String: Any] = [
            "src": src, "currentTime": currentTime, "duration": duration, "paused": paused, "ended": ended,
            "readyState": readyState, "rate": rate, "volume": Double(volume),
            "queueIndex": queue.index,
        ]
        if let id = currentId { s["currentId"] = id }
        if let e = errorCode { s["error"] = e }
        if let d = sleepDeadline { s["sleepEndsAt"] = d.timeIntervalSince1970 * 1000 }
        return s
    }

    private func emit(_ event: String) { onState?(state(), event) }

    // MARK: - End of track + native advance

    private func didEnd() {
        audioLog.notice("ended at \(self.currentTime, privacy: .public)s; next in window: \(self.queue.next?.id ?? "none", privacy: .public)")
        ended = true
        paused = true
        stopProgressTimer()
        reporter.stop(position: duration > 0 ? duration : currentTime)
        // "Sleep at the end of this chapter": the file ending inside the timer's
        // reach is the moment to sleep — finish the timer and stay on this part.
        // (The web engine's endedAction makes the same call; this is what keeps it
        // true while the web is suspended.)
        let remaining = sleepDeadline.map { Date().distance(to: $0) }
        if SleepFadePolicy.endedAction(remaining: remaining, fade: sleepFade, grace: NativeAudioEngine.advanceGrace) == .finishTimer {
            audioLog.notice("ended inside the sleep timer's reach (\(Int(remaining ?? 0), privacy: .public)s left) — sleeping here, not advancing")
            // `ended` first: an awake web still holds the armed timer and reads this
            // end as the timer (endedAction → sleep); only then is the deadline gone.
            emit("ended")
            finishSleepTimer()
            return
        }
        emit("ended")
        // Give the web `advanceGrace` to load the next track itself; if it is
        // suspended it never will, and native carries on with its window.
        let work = DispatchWorkItem { [weak self] in
            guard let self = self, self.ended else { return }
            self.goTo(self.queue.next, afterAdvancing: { self.queue.advance() })
        }
        advanceTimer = work
        DispatchQueue.main.asyncAfter(deadline: .now() + NativeAudioEngine.advanceGrace, execute: work)
    }

    /// A track that will not play while the web is suspended would otherwise end
    /// the session: after `advanceGrace` with the error still standing (the web
    /// retries or skips itself when it is awake), move on to the next track.
    private func skipAfterGraceIfWebSilent() {
        let failed = src
        let work = DispatchWorkItem { [weak self] in
            guard let self = self, self.errorCode != nil, self.src == failed else { return }
            audioLog.notice("skipping a track that failed (web did not react); next: \(self.queue.next?.id ?? "none", privacy: .public)")
            self.goTo(self.queue.next, afterAdvancing: { self.queue.advance() })
        }
        advanceTimer = work
        DispatchQueue.main.asyncAfter(deadline: .now() + NativeAudioEngine.advanceGrace, execute: work)
    }

    private func goTo(_ track: NativeTrack?, afterAdvancing: () -> Void) {
        guard let track = track else { return }
        afterAdvancing()
        load(src: track.src, id: track.id, autoplay: true)
        emit("trackchange")
    }

    // MARK: - Reporting (native owns it on iOS)

    private func reportStartIfNeeded() {
        guard let id = currentId, reportedId != id || reporter.sessionId == nil else { return }
        reportedId = id
        reporter.start(id: id, audiobook: audiobook)
    }

    private func startProgressTimer() {
        stopProgressTimer()
        let t = DispatchSource.makeTimerSource(queue: .main)
        t.schedule(deadline: .now() + JellyfinReporter.progressInterval, repeating: JellyfinReporter.progressInterval)
        t.setEventHandler { [weak self] in
            guard let self = self else { return }
            // A paused track keeps reporting, flagged paused — the server then
            // shows it paused instead of counting the pause as listening. The
            // timer stops only when the track ends or is unloaded.
            self.reporter.progress(position: self.currentTime, paused: self.paused)
        }
        t.resume()
        progressTimer = t
    }

    private func stopProgressTimer() {
        progressTimer?.cancel()
        progressTimer = nil
    }

    // MARK: - Plumbing

    private func detachItem() {
        itemObservers.forEach { $0.invalidate() }
        itemObservers = []
        itemNotifications.forEach { NotificationCenter.default.removeObserver($0) }
        itemNotifications = []
        item = nil
    }

    /// Streams pass through; a download (`capacitor://…/_capacitor_file_/…`) becomes
    /// a file URL AVPlayer can open — see NativeAudioSource.
    static func resolve(_ src: String) -> URL? {
        let url = NativeAudioSource.resolve(src)
        if let url = url, url.isFileURL {
            audioLog.notice("local file → \(url.lastPathComponent, privacy: .public)")
        }
        return url
    }
}
