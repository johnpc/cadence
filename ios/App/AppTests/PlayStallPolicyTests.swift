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
