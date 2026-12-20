import XCTest

final class NativeQueueTests: XCTestCase {
    private func track(_ id: String) -> NativeTrack {
        NativeTrack(id: id, src: "https://jf/Audio/\(id)/universal", title: "T\(id)", artist: "A", album: "Al", artUrl: nil, duration: 200, audiobook: false)
    }

    func testAdvanceAndBackMoveWithinTheWindow() {
        var q = NativeQueue(items: [track("a"), track("b"), track("c")], index: 1)
        XCTAssertEqual(q.current?.id, "b")
        XCTAssertEqual(q.advance()?.id, "c")
        XCTAssertNil(q.advance()) // nothing further in the window
        XCTAssertEqual(q.current?.id, "c")
        XCTAssertEqual(q.back()?.id, "b")
        XCTAssertEqual(q.back()?.id, "a")
        XCTAssertNil(q.back())
    }

    func testSelectRepointsByIdAndDecodeClampsTheIndex() {
        var q = NativeQueue(items: [track("a"), track("b")], index: 0)
        XCTAssertTrue(q.select(id: "b"))
        XCTAssertEqual(q.index, 1)
        XCTAssertFalse(q.select(id: "zzz"))
        let decoded = NativeQueue.decode([
            "items": [["id": "x", "src": "https://s/x", "title": "X", "artist": "Y", "album": "Z", "artUrl": NSNull(), "duration": 12.5, "audiobook": true]],
            "index": 9,
        ])
        XCTAssertEqual(decoded?.index, 0)
        XCTAssertEqual(decoded?.current?.id, "x")
        XCTAssertEqual(decoded?.current?.audiobook, true)
        XCTAssertNil(NativeQueue.decode("nonsense"))
    }
}
