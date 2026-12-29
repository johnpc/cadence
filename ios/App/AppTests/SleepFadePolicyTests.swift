import XCTest

final class SleepFadePolicyTests: XCTestCase {
    func testWaitsUntilTheFadeWindow() {
        XCTAssertEqual(SleepFadePolicy.step(remaining: 600, fade: 10), .wait)
        XCTAssertEqual(SleepFadePolicy.step(remaining: 10, fade: 10), .wait)
    }

    func testFadesLinearlyInsideTheWindow() {
        XCTAssertEqual(SleepFadePolicy.step(remaining: 5, fade: 10), .fade(0.5))
        XCTAssertEqual(SleepFadePolicy.step(remaining: 2.5, fade: 10), .fade(0.25))
        XCTAssertEqual(SleepFadePolicy.step(remaining: 0.001, fade: 10), .fade(0.0001))
    }

    func testIsDueAtAndPastTheDeadline() {
        XCTAssertEqual(SleepFadePolicy.step(remaining: 0, fade: 10), .due)
        XCTAssertEqual(SleepFadePolicy.step(remaining: -30, fade: 10), .due)
    }

    func testNoFadeMeansFullVolumeUntilDue() {
        XCTAssertEqual(SleepFadePolicy.step(remaining: 3, fade: 0), .wait)
        XCTAssertEqual(SleepFadePolicy.step(remaining: 0, fade: 0), .due)
    }

    func testAFileEndingInsideTheFadeWindowFinishesTheTimer() {
        XCTAssertEqual(SleepFadePolicy.endedAction(remaining: 0.3, fade: 10, grace: 1.5), .finishTimer)
        XCTAssertEqual(SleepFadePolicy.endedAction(remaining: 11.5, fade: 10, grace: 1.5), .finishTimer)
        XCTAssertEqual(SleepFadePolicy.endedAction(remaining: -4, fade: 10, grace: 1.5), .finishTimer)
    }

    func testAFileEndingWellBeforeTheDeadlineAdvances() {
        XCTAssertEqual(SleepFadePolicy.endedAction(remaining: 11.6, fade: 10, grace: 1.5), .advance)
        XCTAssertEqual(SleepFadePolicy.endedAction(remaining: 600, fade: 10, grace: 1.5), .advance)
        XCTAssertEqual(SleepFadePolicy.endedAction(remaining: nil, fade: 10, grace: 1.5), .advance)
    }

    func testFirstFireLandsAtTheStartOfTheFade() {
        XCTAssertEqual(SleepFadePolicy.firstFireDelay(remaining: 600, fade: 10), 590)
        XCTAssertEqual(SleepFadePolicy.firstFireDelay(remaining: 4, fade: 10), 0)
        XCTAssertEqual(SleepFadePolicy.firstFireDelay(remaining: -1, fade: 10), 0)
    }
}
