import XCTest

final class PlayStallPolicyTests: XCTestCase {
    func testABufferingPlayerIsBelievedWithinTheBudget() {
        XCTAssertEqual(PlayStallPolicy.verdict(buffering: true, waited: 1.5, reloadedAlready: false), .keepWaiting)
        XCTAssertEqual(PlayStallPolicy.verdict(buffering: true, waited: 12, reloadedAlready: true), .keepWaiting)
    }

    func testPastTheBudgetItIsTreatedLikeAnyStall() {
        XCTAssertEqual(PlayStallPolicy.verdict(buffering: true, waited: 20, reloadedAlready: false), .reload)
        XCTAssertEqual(PlayStallPolicy.verdict(buffering: true, waited: 25, reloadedAlready: true), .fail)
    }

    func testASilentPlayerReloadsOnceThenFails() {
        XCTAssertEqual(PlayStallPolicy.verdict(buffering: false, waited: 1.5, reloadedAlready: false), .reload)
        XCTAssertEqual(PlayStallPolicy.verdict(buffering: false, waited: 1.5, reloadedAlready: true), .fail)
    }
}

final class PlaybackFailureTests: XCTestCase {
    func testNoErrorObjectIsSaidSo() {
        XCTAssertEqual(PlaybackFailure.describe(nil), "no error object")
    }

    func testTheWholeChainIsNamedAndTheTokenNeverLeaks() {
        let socket = NSError(domain: NSURLErrorDomain, code: NSURLErrorNetworkConnectionLost, userInfo: [
            NSLocalizedDescriptionKey: "The network connection was lost.",
            NSURLErrorFailingURLErrorKey: URL(string: "https://jellyfin.example/Audio/abc/universal?ApiKey=SECRET&UserId=u")!,
        ])
        let item = NSError(domain: "AVFoundationErrorDomain", code: -11800, userInfo: [
            NSLocalizedDescriptionKey: "The operation could not be completed",
            NSUnderlyingErrorKey: socket,
        ])
        let line = PlaybackFailure.describe(item)
        XCTAssertTrue(line.hasPrefix("AVFoundationErrorDomain#-11800 The operation could not be completed <- "), line)
        XCTAssertTrue(line.contains("NSURLErrorDomain#-1005 The network connection was lost."), line)
        XCTAssertTrue(line.contains("url=jellyfin.example/Audio/abc/universal"), line)
        XCTAssertFalse(line.contains("SECRET"), line)
        XCTAssertFalse(line.contains("ApiKey"), line)
    }

    func testAnErrorCycleCannotRecurseForever() {
        let inner = NSError(domain: "a", code: 1)
        var chain: NSError = inner
        for i in 2...10 { chain = NSError(domain: "a", code: i, userInfo: [NSUnderlyingErrorKey: chain]) }
        XCTAssertEqual(PlaybackFailure.describe(chain).components(separatedBy: " <- ").count, PlaybackFailure.maxDepth)
    }
}
