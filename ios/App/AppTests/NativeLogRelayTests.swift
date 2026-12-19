import XCTest

final class NativeLogRelayTests: XCTestCase {
    /// A fake web view: records every script and lets the test decide when (if
    /// ever) the web layer acknowledges it — like a suspended web process.
    final class FakeWebView {
        var scripts: [String] = []
        var callbacks: [(Bool) -> Void] = []
        lazy var evaluate: NativeLogRelay.Evaluator = { [unowned self] js, done in
            self.scripts.append(js)
            self.callbacks.append(done)
        }
        func ackAll() {
            let cbs = callbacks
            callbacks = []
            cbs.forEach { $0(true) }
        }
    }

    func testAcknowledgedLinesLeaveThePendingQueue() {
        let web = FakeWebView()
        let relay = NativeLogRelay(evaluate: web.evaluate)
        relay.log("route", "output lost")
        XCTAssertEqual(relay.pending.count, 1)
        web.ackAll()
        XCTAssertTrue(relay.pending.isEmpty)
    }

    func testUnacknowledgedLinesAreReplayedOnForegroundWithTheOriginalTimestamp() {
        let web = FakeWebView()
        let t0 = Date(timeIntervalSince1970: 1_766_000_000)
        let relay = NativeLogRelay(evaluate: web.evaluate, now: { t0 })
        relay.log("remote-command", "play received") // web process suspended: no ack
        XCTAssertEqual(web.scripts.count, 1)
        XCTAssertFalse(web.scripts[0].contains("replayed"))

        relay.replayPending() // app foregrounded
        XCTAssertEqual(web.scripts.count, 2)
        XCTAssertTrue(web.scripts[1].contains("\"replayed\":true"), web.scripts[1])
        XCTAssertTrue(web.scripts[1].contains("2025-12-17T"), web.scripts[1]) // nativeTs is when it HAPPENED
        XCTAssertTrue(web.scripts[1].contains("'remote-command','play received'"))

        web.ackAll()
        XCTAssertTrue(relay.pending.isEmpty)
        relay.replayPending()
        XCTAssertEqual(web.scripts.count, 2) // nothing left to replay
    }

    func testQuotesInMessagesCannotBreakTheScript() {
        let line = NativeLogRelay.Line(seq: 7, category: "route", message: "it's 'quoted'", nativeTs: Date())
        let js = NativeLogRelay.script(for: line, replayed: false)
        XCTAssertTrue(js.contains("'it\\'s \\'quoted\\''"), js)
    }

    func testPendingIsBounded() {
        let web = FakeWebView()
        let relay = NativeLogRelay(evaluate: web.evaluate)
        for i in 0..<(NativeLogRelay.maxPending + 25) { relay.log("x", "\(i)") }
        XCTAssertEqual(relay.pending.count, NativeLogRelay.maxPending)
        XCTAssertEqual(relay.pending.first?.message, "25") // oldest dropped first
    }
}
