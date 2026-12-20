import Foundation

/// Keeps a lock-screen tap from dying in a suspended web process.
///
/// The iPhone's own log showed the whole chain: while paused in the background
/// the app (and WebKit's web content process) are suspended. A lock-screen Play
/// is routed by mediaremoted to WebKit's Now Playing client in the GPU process,
/// which hands it to the web content process — still suspended, because nothing
/// in the app asks WebKit to resume it. iOS DOES wake the app process for ~10 s
/// for that tap, and gives the client 5 s to start playing before it pops the
/// app off the Now Playing stack (the card disappears).
///
/// So: while paused in the background, run a 1 s timer. It cannot fire while the
/// process is suspended (no cost), and fires promptly when iOS wakes us. Each
/// tick runs a trivial `evaluateJavaScript`, which makes WebKit take a foreground
/// activity for the web content process (`runJavaScriptInFrameInScriptWorld`) and
/// resume it — inside the 5 s window — so it processes the queued Play.
///
/// The policy is pure and the timer is injected, so unit tests drive both.
final class BackgroundWakePoke {
    /// Starts a repeating timer on the main queue; returns a cancel.
    typealias StartTimer = (_ interval: TimeInterval, _ tick: @escaping () -> Void) -> () -> Void

    static let interval: TimeInterval = 1.0
    /// Ticks further apart than this mean the process was asleep in between —
    /// that is a wake worth one log line (not one per second).
    static let wakeGap: TimeInterval = 3.0

    var poke: () -> Void = {}
    var onLog: ((String, String) -> Void)?

    private let startTimer: StartTimer
    private let now: () -> Date
    private var cancel: (() -> Void)?
    private var lastTick: Date?
    private(set) var inBackground = false
    private(set) var isPlaying = false
    private(set) var hasTrack = false

    init(startTimer: @escaping StartTimer = BackgroundWakePoke.dispatchTimer, now: @escaping () -> Date = Date.init) {
        self.startTimer = startTimer
        self.now = now
    }

    /// The one rule: poke only while backgrounded with a paused track.
    static func shouldRun(inBackground: Bool, isPlaying: Bool, hasTrack: Bool) -> Bool {
        inBackground && !isPlaying && hasTrack
    }

    func appDidEnterBackground() { inBackground = true; reconcile() }
    func appWillEnterForeground() { inBackground = false; reconcile() }
    func playbackChanged(isPlaying: Bool, hasTrack: Bool) {
        self.isPlaying = isPlaying
        self.hasTrack = hasTrack
        reconcile()
    }

    var isRunning: Bool { cancel != nil }

    private func reconcile() {
        let want = BackgroundWakePoke.shouldRun(inBackground: inBackground, isPlaying: isPlaying, hasTrack: hasTrack)
        if want && cancel == nil {
            lastTick = nil
            cancel = startTimer(BackgroundWakePoke.interval) { [weak self] in self?.tick() }
        } else if !want, let c = cancel {
            c()
            cancel = nil
        }
    }

    private func tick() {
        let t = now()
        if let last = lastTick, t.timeIntervalSince(last) > BackgroundWakePoke.wakeGap {
            onLog?("wake", "process resumed while paused in the background — poking the web process")
        }
        lastTick = t
        poke()
    }

    static func dispatchTimer(interval: TimeInterval, tick: @escaping () -> Void) -> () -> Void {
        let source = DispatchSource.makeTimerSource(queue: .main)
        source.schedule(deadline: .now() + interval, repeating: interval, leeway: .milliseconds(200))
        source.setEventHandler(handler: tick)
        source.resume()
        return { source.cancel() }
    }
}
