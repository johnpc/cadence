import UIKit
import Capacitor
import AVFoundation

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    /// Set by SceneDelegate when the scene connects (the scene owns the window).
    var window: UIWindow?

    /// Native diagnostics → the web timeline, surviving a suspended web process
    /// (see NativeLogRelay). Shared with MainViewController.
    lazy var logRelay = NativeLogRelay(evaluate: { [weak self] js, done in
        DispatchQueue.main.async {
            let vc = self?.window?.rootViewController as? CAPBridgeViewController
            guard let webView = vc?.webView else { return done(false) }
            webView.evaluateJavaScript(js) { _, error in done(error == nil) }
        }
    })

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Play audio in the background and drive the lock screen / Control Center.
        // The `.playback` category keeps the WKWebView's <audio> alive when the
        // app is backgrounded and routes W3C MediaSession metadata + remote
        // commands to the Now Playing info center.
        do {
            try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
            try AVAudioSession.sharedInstance().setActive(true)
        } catch {
            print("Failed to set audio session category: \(error)")
        }
        // iOS pauses the WKWebView's <audio> on an interruption (Siri, a phone
        // call) but never auto-resumes it — the user would have to tap play
        // again. Observe the interruption notification and, when it ENDS with the
        // system's "should resume" hint, tell the web player to resume via a JS
        // event (see useAudioInterruptionResume).
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleAudioInterruption(_:)),
            name: AVAudioSession.interruptionNotification,
            object: nil
        )
        // Headphones / Bluetooth / CarPlay going away must PAUSE (like Apple's
        // media apps) instead of carrying on out of the phone speaker.
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleRouteChange(_:)),
            name: AVAudioSession.routeChangeNotification,
            object: nil
        )
        // Re-attach to the background download session straight away, so tracks
        // that kept downloading (or finished) while the app was gone report in.
        _ = BackgroundDownloader.shared
        return true
    }

    /// iOS woke or relaunched the app because the background download session has
    /// events to deliver. Hand the completion handler to the downloader; it calls
    /// it once every delegate callback has been processed.
    func application(_ application: UIApplication, handleEventsForBackgroundURLSession identifier: String, completionHandler: @escaping () -> Void) {
        guard identifier == BackgroundDownloader.sessionIdentifier else { return completionHandler() }
        nativeLog("download", "background session events pending")
        BackgroundDownloader.shared.backgroundCompletionHandler = completionHandler
    }

    /// A private output disappeared (see AudioRouteLoss) → tell the web player to
    /// pause. A directional pause there also clears play intent, so the
    /// interruption-resume nudge won't restart it on the speaker.
    @objc func handleRouteChange(_ notification: Notification) {
        guard
            let info = notification.userInfo,
            let raw = info[AVAudioSessionRouteChangeReasonKey] as? UInt,
            let reason = AVAudioSession.RouteChangeReason(rawValue: raw)
        else { return }
        let previous = (info[AVAudioSessionRouteChangePreviousRouteKey] as? AVAudioSessionRouteDescription)?
            .outputs.map(\.portType) ?? []
        guard AudioRouteLoss.shouldPause(reason: reason, previousOutputs: previous) else { return }
        nativeLog("route", "output lost (\(previous.map(\.rawValue).joined(separator: ","))) — pausing")
        DispatchQueue.main.async {
            let vc = self.window?.rootViewController as? CAPBridgeViewController
            vc?.webView?.evaluateJavaScript(
                "window.dispatchEvent(new Event('cadence:audioroutelost'))",
                completionHandler: nil
            )
        }
    }

    // On interruption END, reactivate the audio session and — only when iOS
    // signals `.shouldResume` — dispatch a JS event so the web player resumes the
    // track it was on. We resume via the web layer (not the raw element) so the
    // player's state stays consistent. `.began` needs no handling: iOS has
    // already paused the element and MediaSession reflects it.
    @objc func handleAudioInterruption(_ notification: Notification) {
        guard
            let info = notification.userInfo,
            let raw = info[AVAudioSessionInterruptionTypeKey] as? UInt,
            AVAudioSession.InterruptionType(rawValue: raw) == .ended
        else {
            // Name the reason: a Bluetooth / headphone disconnect interrupts with
            // `routeDisconnected`, and THAT interruption never gets an `.ended` —
            // so nothing below re-activates the session. The lock-screen command
            // path covers it instead (NowPlayingBridge.handle); the log line is
            // how a device diagnostics trace tells the two apart.
            nativeLog("interruption", "began (\(interruptionReason(notification.userInfo)))")
            return
        }
        nativeLog("interruption", "ended")
        // Reactivate the session on EVERY interruption-end, regardless of
        // `.shouldResume`. iOS drops the session's active state during the
        // interruption; if we don't re-activate it, the WKWebView's <audio> can't
        // produce sound — so even a lock-screen "play" tap did nothing until a
        // manual pause/play cycle reactivated it. Re-activating here is harmless
        // when already active and fixes that dead first tap.
        try? AVAudioSession.sharedInstance().setActive(true)
        let shouldResume: Bool
        if let optsRaw = info[AVAudioSessionInterruptionOptionKey] as? UInt {
            shouldResume = AVAudioSession.InterruptionOptions(rawValue: optsRaw).contains(.shouldResume)
        } else {
            shouldResume = false
        }
        // Only auto-resume when iOS says we may. The web player still gates on the
        // user's play intent, so this never overrides a deliberate pause.
        guard shouldResume else { return }
        nudgeWebPlayerToResume()
    }

    /// The interruption's reason as a diagnostics label. `routeDisconnected` (iOS 17+)
    /// is the one with no matching `.ended` notification.
    private func interruptionReason(_ info: [AnyHashable: Any]?) -> String {
        guard let raw = info?[AVAudioSessionInterruptionReasonKey] as? UInt else { return "reason=unknown" }
        if #available(iOS 17.0, *), raw == AVAudioSession.InterruptionReason.routeDisconnected.rawValue {
            return "reason=routeDisconnected, no end will follow"
        }
        return "reason=\(raw)"
    }

    // Tell the web player to re-assert playback (it only acts if it still intends
    // to be playing — see useAudioInterruptionResume). Used both on interruption
    // end and on foreground: Siri's interruption-ended notification is unreliable
    // in a WKWebView, so returning to the app is a safety net that re-establishes
    // audio output iOS silently dropped.
    func nudgeWebPlayerToResume() {
        DispatchQueue.main.async {
            let vc = self.window?.rootViewController as? CAPBridgeViewController
            vc?.webView?.evaluateJavaScript(
                "window.dispatchEvent(new Event('cadence:audiointerruptionended'))",
                completionHandler: nil
            )
        }
    }

    // Record a native-side event into the web diagnostics log (opt-in on the JS
    // side; a no-op when the global isn't installed). Keeps native audio-session
    // events in the same timeline as the JS player events for diagnosis — and,
    // via the relay, keeps them even when the web process is suspended.
    func nativeLog(_ category: String, _ message: String) {
        logRelay.log(category, message)
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    // With the UIScene life cycle (SceneDelegate) these app-level callbacks are
    // no longer delivered; the scene forwards them to didEnterBackground() and
    // applicationDidBecomeActiveResume(). Kept for any pre-scene host.
    func applicationDidEnterBackground(_ application: UIApplication) {
        didEnterBackground()
    }

    func didEnterBackground() {
        // Mark that we actually left the foreground, so the next didBecomeActive
        // nudges resume only after a real background trip (see the guard there).
        wasBackgrounded = true
        // Log it so a lock-screen/background test is legible end-to-end in the
        // diagnostics: 'background entered' → progress heartbeats should KEEP
        // ticking while backgrounded (audio survives) → 'resume after background'
        // on return. If the heartbeats stop right after this, background audio is
        // still being suspended and we know exactly where to look.
        nativeLog("background", "entered")
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    // True only between entering the background and the next foreground, so the
    // foreground handler nudges resume ONLY after an actual background trip — not
    // on every didBecomeActive (which also fires for in-app returns, e.g. after a
    // Control Center peek). Nudging on every activation, plus setActive(true) then,
    // itself paused playback → the "click play twice" behaviour.
    private var wasBackgrounded = false

    func applicationDidBecomeActiveResume() {
        guard wasBackgrounded else { return }
        wasBackgrounded = false
        // Do NOT setActive(true) here — device logs showed it fires an
        // AVAudioSession interruption that pauses the WKWebView's <audio>. Just ask
        // the web player to resume; it no-ops unless it still intends to play.
        nativeLog("foreground", "resume after background")
        // Anything native logged while the web process was suspended lands now.
        logRelay.replayPending()
        nudgeWebPlayerToResume()
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        applicationDidBecomeActiveResume()
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}
