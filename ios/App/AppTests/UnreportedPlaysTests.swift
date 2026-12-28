import XCTest

final class UnreportedPlaysTests: XCTestCase {
    private var suite = ""
    private var defaults: UserDefaults!
    private let t0 = Date(timeIntervalSince1970: 1_767_225_600) // 2026-01-01T00:00:00Z

    override func setUp() {
        super.setUp()
        suite = "unreported-tests-\(UUID().uuidString)"
        defaults = UserDefaults(suiteName: suite)
    }

    override func tearDown() {
        defaults.removePersistentDomain(forName: suite)
        super.tearDown()
    }

    private func store(now: Date? = nil) -> UnreportedPlays {
        let at = now ?? t0
        return UnreportedPlays(defaults: defaults, now: { at })
    }

    /// A reporter whose server is down (every post fails) over the given store.
    private func offlineReporter(_ unreported: UnreportedPlays) -> JellyfinReporter {
        let r = JellyfinReporter(unreported: unreported)
        r.config = .init(apiBase: "https://jf.test", headers: [:], userId: "u1")
        r.post = { _, _, _, done in done(false) }
        return r
    }

    func testAStartTheServerDidNotTakeIsKeptWithItsTimeAndSurvivesARelaunch() {
        let r = offlineReporter(store())
        r.start(id: "song1", audiobook: false)
        r.progress(position: 30) // a song's progress carries nothing to keep
        r.stop(position: 60)
        XCTAssertEqual(r.unreported.all, [UnreportedPlay(id: "song1", at: "2026-01-01T00:00:00Z", audiobook: false, plays: 1, position: nil)])
        // Read back from disk by a fresh instance (the app relaunched).
        XCTAssertEqual(store().all, r.unreported.all)
    }

    func testABookKeepsItsLatestPositionOnItsPendingEntry() {
        let r = offlineReporter(store())
        r.start(id: "book", audiobook: true)
        r.progress(position: 600)
        r.progress(position: 650)
        r.stop(position: 700)
        XCTAssertEqual(r.unreported.all.count, 1)
        XCTAssertEqual(r.unreported.all[0].plays, 1)
        XCTAssertEqual(r.unreported.all[0].position, 700)
    }

    func testAPositionWhoseStartLandedBecomesAPositionOnlyEntry() {
        let r = JellyfinReporter(unreported: store())
        r.config = .init(apiBase: "https://jf.test", headers: [:], userId: "u1")
        var online = true
        r.post = { _, _, _, done in done(online) }
        r.start(id: "book", audiobook: true)
        online = false // the connection drops mid-chapter
        r.progress(position: 120)
        XCTAssertEqual(r.unreported.all, [UnreportedPlay(id: "book", at: "2026-01-01T00:00:00Z", audiobook: true, plays: 0, position: 120)])
        // The report landing but the position save failing is kept the same way.
        online = true
        r.post = { url, _, _, done in done(!url.path.hasSuffix("/UserData")) }
        r.progress(position: 130)
        XCTAssertEqual(r.unreported.all.map { $0.position }, [130])
    }

    func testNothingIsKeptWhileOnlineAndAZeroPositionIsNothing() {
        let r = JellyfinReporter(unreported: store())
        r.config = .init(apiBase: "https://jf.test", headers: [:], userId: "u1")
        r.post = { _, _, _, done in done(true) }
        r.start(id: "book", audiobook: true)
        r.progress(position: 5)
        r.stop(position: 9)
        XCTAssertTrue(r.unreported.all.isEmpty)
        r.unreported.notePosition(id: "book", position: 0)
        XCTAssertTrue(r.unreported.all.isEmpty)
    }

    func testDrainHandsEverythingOverInTheWebsShapeAndForgetsIt() {
        let s = store()
        s.add(id: "a", audiobook: false)
        s.notePosition(id: "bk", position: 42.5)
        let drained = s.drain()
        XCTAssertEqual(drained.count, 2)
        XCTAssertTrue(s.all.isEmpty)
        XCTAssertTrue(store().all.isEmpty) // gone from disk too
        let a = drained[0].dictionary
        XCTAssertEqual(a["id"] as? String, "a")
        XCTAssertEqual(a["at"] as? String, "2026-01-01T00:00:00Z")
        XCTAssertEqual(a["audiobook"] as? Bool, false)
        XCTAssertEqual(a["plays"] as? Int, 1)
        XCTAssertNil(a["position"])
        let bk = drained[1].dictionary
        XCTAssertEqual(bk["plays"] as? Int, 0)
        XCTAssertEqual(bk["audiobook"] as? Bool, true)
        XCTAssertEqual(bk["position"] as? Double, 42.5)
    }

    func testTheOldestGoWhenTheStoreIsFull() {
        let s = store()
        for i in 0..<(UnreportedPlays.maxEntries + 2) { s.add(id: "t\(i)", audiobook: false) }
        XCTAssertEqual(s.all.count, UnreportedPlays.maxEntries)
        XCTAssertEqual(s.all.first?.id, "t2")
    }
}
