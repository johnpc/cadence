import UIKit
import Capacitor
import WebKit
import AVFoundation
#if canImport(WidgetKit)
import WidgetKit
#endif

/// Capacitor bridge VC that listens for one-way messages from the web layer:
///  - "cadenceAudioSession": posted when playback starts, so we keep the
///    AVAudioSession alive for background audio (see src/lib/nativeAudioSession.ts).
///  - "cadenceWidget": the "Continue listening" snapshot JSON, which we persist to
///    the shared App Group so the WidgetKit extension can render it (the widget
///    process can't run any web code). See src/features/widget/.
///  - "cadenceWatch": now-playing JSON relayed to the paired Apple Watch remote;
///    the watch's transport commands come back and become cadence:watch:* DOM
///    events on the web player. See src/features/watch/ + WatchBridge.swift.
///  - "cadenceNowPlaying": now-playing JSON mirrored onto MPNowPlayingInfoCenter +
///    MPRemoteCommandCenter so Cadence stays the durable OS Now Playing app; the
///    lock-screen / Bluetooth transport commands come back as cadence:nowplaying:*
///    DOM events. See src/features/nowplaying/ + NowPlayingBridge.swift.
class MainViewController: CAPBridgeViewController, WKScriptMessageHandler {

    /// Relays now-playing state to / commands from the paired Apple Watch.
    private let watch = WatchBridge()

    /// Registers Cadence as the durable OS Now Playing app (MPNowPlayingInfoCenter
    /// + MPRemoteCommandCenter) so a Bluetooth reconnect resumes THIS app, not
    /// Apple Podcasts/Music. See NowPlayingBridge.swift.
    private let nowPlaying = NowPlayingBridge()

    /// Resumes the suspended web process when iOS wakes us for a lock-screen tap
    /// while paused in the background. See BackgroundWakePoke.swift.
    private let wakePoke = BackgroundWakePoke()

    /// App Group shared with the widget extension — the ONLY channel between the
    /// app and the widget. Must match the extension's entitlement + the id used
    /// in CadenceWidget.swift.
    static let appGroup = "group.com.johncorser.cadence"
    /// Key under which the snapshot JSON string is stored in the shared defaults.
    static let widgetSnapshotKey = "continueListeningSnapshot"

    /// App-local Capacitor plugins (not from npm): the Keychain session store.
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(SecureSessionPlugin())
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        // Register the one-way handlers on the live web view's content controller.
        // (Done here rather than by overriding the configuration factory so it
        // doesn't depend on a specific Capacitor override point.)
        let controller = webView?.configuration.userContentController
        controller?.add(self, name: "cadenceAudioSession")
        controller?.add(self, name: "cadenceWidget")
        controller?.add(self, name: "cadenceWatch")
        controller?.add(self, name: "cadenceNowPlaying")
        // Force the WEBVIEW's MediaSession into the track-skip shape (see
        // NowPlayingShape.swift). WebKit's GPU process registers its OWN Now
        // Playing client and iOS elects it over our NowPlayingBridge because it
        // owns the audio ("selectionReason=is playing" in mediaremoted) — so the
        // lock screen shows WHATEVER WebKit registers. Without this, that's the
        // default element controls: ±skip and no next/prev.
        controller?.addUserScript(WKUserScript(
            source: NowPlayingShape.script,
            injectionTime: .atDocumentEnd,
            forMainFrameOnly: true
        ))
        // A watch command → the matching DOM event on the web player.
        watch.onCommand = { [weak self] cmd in self?.dispatchWatchCommand(cmd) }
        watch.activate()
        // A lock-screen / Bluetooth remote command → the matching DOM event.
        nowPlaying.onCommand = { [weak self] cmd in self?.dispatchNowPlayingCommand(cmd) }
        nowPlaying.onSeek = { [weak self] seconds in self?.dispatchNowPlayingSeek(seconds) }
        nowPlaying.onLog = { [weak self] category, message in self?.nativeLog(category, message) }
        nowPlaying.onState = { [weak self] isPlaying, hasTrack in
            self?.wakePoke.playbackChanged(isPlaying: isPlaying, hasTrack: hasTrack)
        }
        nowPlaying.activate()
        // A trivial script is enough: WebKit takes a foreground activity for the
        // web content process for the duration of any evaluateJavaScript.
        wakePoke.poke = { [weak self] in self?.webView?.evaluateJavaScript("0", completionHandler: nil) }
        wakePoke.onLog = { [weak self] category, message in self?.nativeLog(category, message) }
        NotificationCenter.default.addObserver(
            self, selector: #selector(didEnterBackground),
            name: UIApplication.didEnterBackgroundNotification, object: nil
        )
        NotificationCenter.default.addObserver(
            self, selector: #selector(willEnterForeground),
            name: UIApplication.willEnterForegroundNotification, object: nil
        )
    }

    @objc private func didEnterBackground() { wakePoke.appDidEnterBackground() }
    @objc private func willEnterForeground() { wakePoke.appWillEnterForeground() }

    /// Map a watch transport command to the `cadence:watch:*` event the web
    /// player listens for (see src/features/watch/watchTypes.ts).
    private func dispatchWatchCommand(_ command: String) {
        let events: [String: String] = [
            "toggle": "cadence:watch:toggle",
            "next": "cadence:watch:next",
            "prev": "cadence:watch:prev",
            "seekForward": "cadence:watch:seekforward",
            "seekBack": "cadence:watch:seekback",
        ]
        guard let evt = events[command] else { return }
        webView?.evaluateJavaScript("window.dispatchEvent(new Event('\(evt)'))", completionHandler: nil)
    }

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage
    ) {
        switch message.name {
        case "cadenceAudioSession":
            reassertAudioSession()
            nativeLog("native-session", "reasserted")
        case "cadenceWidget":
            storeWidgetSnapshot(message.body as? String)
        case "cadenceWatch":
            if let json = message.body as? String { watch.sendState(json) }
        case "cadenceNowPlaying":
            updateNowPlaying(message.body as? String)
        default:
            break
        }
    }

    /// Decode the web player's now-playing JSON and mirror it onto the OS Now
    /// Playing info center (via NowPlayingBridge). A malformed / missing body is
    /// ignored — the last good state stays on the lock screen.
    private func updateNowPlaying(_ json: String?) {
        guard
            let json = json,
            let data = json.data(using: .utf8),
            let snapshot = try? JSONDecoder().decode(NowPlayingSnapshot.self, from: data)
        else { return }
        nowPlaying.update(snapshot)
    }

    /// Map a native remote-transport command to the `cadence:nowplaying:*` event
    /// the web player listens for (see src/features/nowplaying/nowPlayingTypes.ts).
    private func dispatchNowPlayingCommand(_ command: String) {
        let events: [String: String] = [
            "play": "cadence:nowplaying:play",
            "pause": "cadence:nowplaying:pause",
            "next": "cadence:nowplaying:next",
            "prev": "cadence:nowplaying:prev",
        ]
        guard let evt = events[command] else { return }
        webView?.evaluateJavaScript("window.dispatchEvent(new Event('\(evt)'))", completionHandler: nil)
    }

    /// Record a native-side event into the web diagnostics timeline through the
    /// app delegate's relay, so it survives a suspended web process.
    private func nativeLog(_ category: String, _ message: String) {
        (UIApplication.shared.delegate as? AppDelegate)?.nativeLog(category, message)
    }

    /// The lock-screen scrubber's absolute seek → a CustomEvent carrying the
    /// target seconds (useNowPlayingCommands reads `detail`).
    private func dispatchNowPlayingSeek(_ seconds: Double) {
        webView?.evaluateJavaScript(
            "window.dispatchEvent(new CustomEvent('cadence:nowplaying:seek', { detail: \(seconds) }))",
            completionHandler: nil
        )
    }

    /// Persist the "Continue listening" snapshot to the shared App Group and ask
    /// WidgetKit to refresh. The web app posts a JSON string (or the literal
    /// "null" to clear); we store it verbatim and the extension decodes it.
    private func storeWidgetSnapshot(_ json: String?) {
        guard let defaults = UserDefaults(suiteName: MainViewController.appGroup) else { return }
        if let json = json, json != "null" {
            defaults.set(json, forKey: MainViewController.widgetSnapshotKey)
        } else {
            defaults.removeObject(forKey: MainViewController.widgetSnapshotKey)
        }
        #if canImport(WidgetKit)
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadTimelines(ofKind: "CadenceContinueListening")
        }
        #endif
    }

    private func reassertAudioSession() {
        // Ensure the category is .playback (needed for background audio), but do
        // NOT call setActive(true) here. Device logs proved that setActive(true)
        // on each play, while the WKWebView's <audio> is already playing, itself
        // FIRES an AVAudioSession interruption that immediately pauses playback —
        // every tap played ~90ms then an "interruption began" paused it, looping.
        // The session is activated once at launch (AppDelegate) and the playing
        // <audio> keeps it active; re-activating per play is both unnecessary and
        // the direct cause of the pause loop. Only (re)set the category if it has
        // somehow drifted off .playback (cheap, no interruption when unchanged).
        let session = AVAudioSession.sharedInstance()
        guard session.category != .playback else { return }
        do {
            try session.setCategory(.playback, mode: .default)
        } catch {
            print("cadenceAudioSession: failed to set playback category: \(error)")
        }
    }
}
