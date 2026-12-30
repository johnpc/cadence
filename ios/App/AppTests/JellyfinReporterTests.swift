import XCTest

final class JellyfinReporterTests: XCTestCase {
    private func rig() -> (JellyfinReporter, () -> [(String, [String: Any])]) {
        let r = JellyfinReporter()
        r.config = .init(apiBase: "https://jf.test", headers: ["Authorization": "MediaBrowser Token=\"t\""], userId: "u1")
        var posts: [(String, [String: Any])] = []
        r.post = { url, headers, body, done in
            XCTAssertEqual(headers["Authorization"], "MediaBrowser Token=\"t\"")
            posts.append((url.absoluteString, (try? JSONSerialization.jsonObject(with: body)) as? [String: Any] ?? [:]))
            done(true)
        }
        return (r, { posts })
    }

    func testEachAcceptedReportIsAnnouncedWithItsKind() {
        let (r, _) = rig()
        var seen: [String] = []
        r.onReported = { kind, id in seen.append("\(kind):\(id)") }
        r.start(id: "song1", audiobook: false)
        r.progress(position: 5)
        r.stop(position: 9)
        XCTAssertEqual(seen, ["start:song1", "progress:song1", "stop:song1"])
        // A rejected report is not announced.
        r.post = { _, _, _, done in done(false) }
        r.start(id: "song2", audiobook: false)
        XCTAssertEqual(seen.count, 3)
    }

    func testStartProgressStoppedUseTheWebPlayersPayloads() {
        let (r, posts) = rig()
        r.start(id: "song1", audiobook: false)
        r.progress(position: 12.5)
        r.stop(position: 199.9)
        let p = posts()
        XCTAssertEqual(p.map { $0.0 }, [
            "https://jf.test/Sessions/Playing",
            "https://jf.test/Sessions/Playing/Progress",
            "https://jf.test/Sessions/Playing/Stopped",
        ])
        XCTAssertEqual(p[0].1["ItemId"] as? String, "song1")
        XCTAssertEqual(p[1].1["PositionTicks"] as? Int, 125_000_000)
        XCTAssertEqual(p[2].1["PositionTicks"] as? Int, 1_999_000_000)
        XCTAssertNil(r.sessionId)
    }

    func testProgressSaysWhetherTheSoundIsAdvancing() {
        let (r, posts) = rig()
        r.start(id: "song1", audiobook: false)
        r.progress(position: 12)
        r.progress(position: 12, paused: true)
        r.stop(position: 12)
        let p = posts()
        XCTAssertEqual(p[1].1["IsPaused"] as? Bool, false)
        XCTAssertEqual(p[2].1["IsPaused"] as? Bool, true)
        // Start and Stopped carry no pause flag.
        XCTAssertNil(p[0].1["IsPaused"])
        XCTAssertNil(p[3].1["IsPaused"])
    }

    func testAudiobooksAlsoSaveTheirPositionAfterEachReport() {
        let (r, posts) = rig()
        r.start(id: "book", audiobook: true)
        r.progress(position: 60)
        r.stop(position: 61)
        let urls = posts().map { $0.0 }
        XCTAssertEqual(urls.filter { $0.hasSuffix("/Users/u1/Items/book/UserData") }.count, 2)
        XCTAssertEqual(posts().last?.1["PlaybackPositionTicks"] as? Int, 610_000_000)
    }

    func testStartIsIdempotentAndANewTrackStopsThePreviousOne() {
        let (r, posts) = rig()
        r.start(id: "a", audiobook: false)
        r.start(id: "a", audiobook: false)
        r.start(id: "b", audiobook: false)
        XCTAssertEqual(posts().map { $0.0.components(separatedBy: "/Sessions/Playing").last ?? "" }, ["", "/Stopped", ""])
        XCTAssertEqual(r.sessionId, "b")
    }

    func testAnAudiobookPositionIsSavedOnlyAfterItsReportLanded() {
        let r = JellyfinReporter()
        r.config = .init(apiBase: "https://jf.test", headers: [:], userId: "u1")
        var posts: [String] = []
        var pending: [(Bool) -> Void] = []
        r.post = { url, _, _, done in
            posts.append(url.path)
            pending.append(done)
        }
        r.start(id: "book1", audiobook: true)
        pending.removeFirst()(true)
        r.progress(position: 30)
        XCTAssertEqual(posts, ["/Sessions/Playing", "/Sessions/Playing/Progress"], "no save while the report is in flight")
        pending.removeFirst()(true)
        XCTAssertEqual(posts.last, "/Users/u1/Items/book1/UserData")
        r.stop(position: 40)
        XCTAssertEqual(posts.last, "/Sessions/Playing/Stopped")
        pending.removeFirst()(false)
        XCTAssertEqual(posts.last, "/Sessions/Playing/Stopped", "a rejected report saves nothing")
    }

    func testABooksStopIsAnnouncedOnlyAfterItsFinalPositionSave() {
        let r = JellyfinReporter()
        r.config = .init(apiBase: "https://jf.test", headers: [:], userId: "u1")
        var pending: [(Bool) -> Void] = []
        var seen: [String] = []
        r.post = { _, _, _, done in pending.append(done) }
        r.onReported = { kind, id in seen.append("\(kind):\(id)") }
        r.start(id: "book1", audiobook: true)
        pending.removeFirst()(true)
        r.stop(position: 40)
        pending.removeFirst()(true)
        XCTAssertEqual(seen, ["start:book1"], "the position save is still in flight")
        pending.removeFirst()(true)
        XCTAssertEqual(seen, ["start:book1", "stop:book1"])
    }

    func testNothingIsSentWithoutAConfig() {
        let r = JellyfinReporter()
        var sent = 0
        r.post = { _, _, _, _ in sent += 1 }
        r.start(id: "a", audiobook: false)
        r.progress(position: 5)
        XCTAssertEqual(sent, 0)
    }
}
