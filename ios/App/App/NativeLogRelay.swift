import Foundation

/// Carries native-side diagnostics into the web diagnostics timeline
/// (`window.__cadenceNativeLog`) WITHOUT losing them when the WKWebView's web
/// content process is suspended.
///
/// Why: iOS suspends the web process a short while after audio pauses in the
/// background. `evaluateJavaScript` then neither runs nor fails — it just sits —
/// so a native event in that window (a lock-screen remote command, a route change,
/// an interruption) left NO trace, which is exactly the window where "lock-screen
/// play did nothing" happens. This relay keeps every line until the web layer
/// acknowledges it, and replays the unacknowledged ones when the app comes to
/// the foreground. Each line carries the ORIGINAL native timestamp in its fields
/// (`nativeTs`), plus `replayed: true` when it arrived late, so the trace reads
/// in true order even when the delivery was delayed by minutes.
///
/// Pure: the JS evaluation is injected, so unit tests drive it with a fake.
final class NativeLogRelay {
    struct Line: Equatable {
        let seq: Int
        let category: String
        let message: String
        let nativeTs: Date
    }

    /// Runs JS in the web view; calls back `true` when the web layer ran it. An
    /// evaluation that never completes (suspended web process) simply never calls
    /// back, which is why lines stay pending until acknowledged.
    typealias Evaluator = (_ js: String, _ done: @escaping (Bool) -> Void) -> Void

    private let evaluate: Evaluator
    private let now: () -> Date
    private var nextSeq = 1
    private(set) var pending: [Line] = []
    /// Bounded so a web process that never comes back cannot grow this forever.
    static let maxPending = 200

    init(evaluate: @escaping Evaluator, now: @escaping () -> Date = Date.init) {
        self.evaluate = evaluate
        self.now = now
    }

    /// Record a native event and try to deliver it right away.
    func log(_ category: String, _ message: String) {
        let line = Line(seq: nextSeq, category: category, message: message, nativeTs: now())
        nextSeq += 1
        pending.append(line)
        if pending.count > NativeLogRelay.maxPending { pending.removeFirst(pending.count - NativeLogRelay.maxPending) }
        deliver(line, replayed: false)
    }

    /// Re-send everything the web layer has not acknowledged (call on foreground).
    func replayPending() {
        for line in pending { deliver(line, replayed: true) }
    }

    private func deliver(_ line: Line, replayed: Bool) {
        evaluate(NativeLogRelay.script(for: line, replayed: replayed)) { [weak self] ok in
            guard ok, let self = self else { return }
            self.pending.removeAll { $0.seq == line.seq }
        }
    }

    /// The JS for one line. Fields ride as JSON so the web side needs no change.
    static func script(for line: Line, replayed: Bool) -> String {
        let c = escape(line.category)
        let m = escape(line.message)
        var fields: [String: Any] = ["nativeTs": iso.string(from: line.nativeTs), "seq": line.seq]
        if replayed { fields["replayed"] = true }
        let json = (try? JSONSerialization.data(withJSONObject: fields)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
        return "window.__cadenceNativeLog && window.__cadenceNativeLog('\(c)','\(m)','\(escape(json))')"
    }

    private static func escape(_ s: String) -> String {
        s.replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "'", with: "\\'")
            .replacingOccurrences(of: "\n", with: " ")
    }

    private static let iso: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
}
