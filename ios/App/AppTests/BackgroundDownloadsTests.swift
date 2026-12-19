import XCTest

final class BackgroundDownloadsTests: XCTestCase {
    /// Records every event the downloader reports, like the plugin would.
    final class Recorder: DownloadEventSink {
        var progress: [(String, Double)] = []
        var finished: [String] = []
        var failed: [(String, String)] = []
        func downloadProgress(id: String, fraction: Double) { progress.append((id, fraction)) }
        func downloadFinished(id: String) { finished.append(id) }
        func downloadFailed(id: String, message: String) { failed.append((id, message)) }
    }

    private var defaults: UserDefaults!
    private var suite: String!
    private var dir: URL!

    override func setUpWithError() throws {
        suite = "BackgroundDownloadsTests.\(UUID().uuidString)"
        defaults = UserDefaults(suiteName: suite)
        dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
    }

    override func tearDownWithError() throws {
        defaults.removePersistentDomain(forName: suite)
        try? FileManager.default.removeItem(at: dir)
    }

    private func makeDownloader(now: @escaping () -> TimeInterval = { 0 }) -> (BackgroundDownloader, Recorder) {
        let recorder = Recorder()
        let d = BackgroundDownloader(
            configuration: .ephemeral,
            ledger: DownloadLedger(defaults: defaults, keyPrefix: "test"),
            destination: dir.appendingPathComponent("downloads", isDirectory: true),
            now: now
        )
        d.sink = recorder
        return (d, recorder)
    }

    private func tempFile(_ contents: String) throws -> URL {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try contents.data(using: .utf8)!.write(to: url)
        return url
    }

    // MARK: Ledger

    func testLedgerKeepsOutcomesUntilAcknowledged() {
        let ledger = DownloadLedger(defaults: defaults, keyPrefix: "test")
        ledger.markCompleted("a")
        ledger.markFailed("b", message: "HTTP 404")
        XCTAssertEqual(ledger.completed, ["a"])
        XCTAssertEqual(ledger.failed, ["b": "HTTP 404"])
        // A retry that succeeds clears the earlier failure.
        ledger.markCompleted("b")
        XCTAssertEqual(ledger.completed, ["a", "b"])
        XCTAssertEqual(ledger.failed, [:])
        ledger.ack("a")
        ledger.ack("b")
        XCTAssertEqual(ledger.completed, [])
    }

    // MARK: Throttle

    func testProgressThrottleEmitsOnOnePercentOrHalfASecond() {
        var t = ProgressThrottle()
        XCTAssertTrue(t.shouldEmit(0.001, at: 0))
        XCTAssertFalse(t.shouldEmit(0.005, at: 0.1))
        XCTAssertTrue(t.shouldEmit(0.02, at: 0.2))    // ≥ 1 % moved
        XCTAssertFalse(t.shouldEmit(0.025, at: 0.3))
        XCTAssertTrue(t.shouldEmit(0.025, at: 0.9))   // ≥ 0.5 s passed
        XCTAssertTrue(t.shouldEmit(1.0, at: 0.91))    // completion always
    }

    // MARK: Outcomes

    func testFinishMovesTheFileIntoPlaceAndRecordsCompletion() throws {
        let (d, rec) = makeDownloader()
        let temp = try tempFile("audio-bytes")
        d.finish(id: "t1", temporaryFile: temp, statusCode: 200)
        let final = d.fileURL(for: "t1")
        XCTAssertEqual(try String(contentsOf: final), "audio-bytes")
        XCTAssertFalse(FileManager.default.fileExists(atPath: temp.path))
        XCTAssertFalse(FileManager.default.fileExists(atPath: d.destination.appendingPathComponent("t1.part").path))
        XCTAssertEqual(rec.finished, ["t1"])
        XCTAssertEqual(d.ledger.completed, ["t1"])
    }

    func testFinishReplacesAnExistingFile() throws {
        let (d, _) = makeDownloader()
        d.finish(id: "t1", temporaryFile: try tempFile("old"), statusCode: 200)
        d.finish(id: "t1", temporaryFile: try tempFile("new"), statusCode: 200)
        XCTAssertEqual(try String(contentsOf: d.fileURL(for: "t1")), "new")
    }

    func testANonSuccessStatusFailsAndDiscardsTheBody() throws {
        let (d, rec) = makeDownloader()
        let temp = try tempFile("<html>not found</html>")
        d.finish(id: "t2", temporaryFile: temp, statusCode: 404)
        XCTAssertFalse(FileManager.default.fileExists(atPath: d.fileURL(for: "t2").path))
        XCTAssertFalse(FileManager.default.fileExists(atPath: temp.path))
        XCTAssertEqual(rec.failed.map { $0.0 }, ["t2"])
        XCTAssertEqual(rec.failed.first?.1, "HTTP 404")
        XCTAssertEqual(d.ledger.failed, ["t2": "HTTP 404"])
        XCTAssertTrue(rec.finished.isEmpty)
    }

    func testProgressIsThrottledPerTrack() {
        var clock: TimeInterval = 0
        let (d, rec) = makeDownloader(now: { clock })
        d.progress(id: "a", written: 1, expected: 1000)     // 0.001 → first emit
        d.progress(id: "a", written: 5, expected: 1000)     // too small, too soon
        d.progress(id: "b", written: 5, expected: 1000)     // another track: its own first emit
        clock = 1
        d.progress(id: "a", written: 6, expected: 1000)     // half a second passed
        d.progress(id: "a", written: 1000, expected: 1000)  // completion
        d.progress(id: "a", written: 1, expected: 0)        // unknown size: nothing
        XCTAssertEqual(rec.progress.map { "\($0.0):\($0.1)" }, ["a:0.001", "b:0.005", "a:0.006", "a:1.0"])
    }

    // MARK: Real transfer (a .default session exercises the same delegate path)

    /// Needs `python3 -m http.server 8765` serving a `big.bin` in the test
    /// runner's cwd (scripts/ios-swift-tests.sh starts one); skipped otherwise.
    func testDownloadsARealFileThroughTheDelegateIntoPlace() throws {
        let url = URL(string: "http://127.0.0.1:8765/big.bin")!
        guard (try? Data(contentsOf: URL(string: "http://127.0.0.1:8765/")!)) != nil else {
            throw XCTSkip("no local file server on :8765")
        }
        let (d, rec) = makeDownloader(now: { Date().timeIntervalSince1970 })
        let started = expectation(description: "started")
        d.start(id: "real", url: url) { started.fulfill() }
        wait(for: [started], timeout: 5)
        let deadline = Date().addingTimeInterval(60)
        while rec.finished.isEmpty && rec.failed.isEmpty && Date() < deadline {
            RunLoop.current.run(until: Date().addingTimeInterval(0.1))
        }
        XCTAssertEqual(rec.finished, ["real"], "failed: \(rec.failed)")
        let attrs = try FileManager.default.attributesOfItem(atPath: d.fileURL(for: "real").path)
        XCTAssertGreaterThan(attrs[.size] as? Int ?? 0, 1_000_000)
        XCTAssertGreaterThan(rec.progress.count, 1)
        XCTAssertEqual(rec.progress.last?.1, 1.0)
        XCTAssertEqual(d.ledger.completed, ["real"])
    }

    func testAMissingFileFailsThroughTheDelegate() throws {
        guard (try? Data(contentsOf: URL(string: "http://127.0.0.1:8765/")!)) != nil else {
            throw XCTSkip("no local file server on :8765")
        }
        let (d, rec) = makeDownloader(now: { Date().timeIntervalSince1970 })
        let started = expectation(description: "started")
        d.start(id: "missing", url: URL(string: "http://127.0.0.1:8765/nope.bin")!) { started.fulfill() }
        wait(for: [started], timeout: 5)
        let deadline = Date().addingTimeInterval(30)
        while rec.failed.isEmpty && rec.finished.isEmpty && Date() < deadline {
            RunLoop.current.run(until: Date().addingTimeInterval(0.1))
        }
        XCTAssertEqual(rec.failed.first?.1, "HTTP 404")
        XCTAssertTrue(rec.finished.isEmpty)
    }
}
