import XCTest

/// The in-app player controls, on the real app in the simulator, with the sound
/// coming from the native AVPlayer engine (NativeAudioPlugin.swift).
///
/// Launched with CADENCE_SIM_AUTOPLAY=1 the simulator build plays the signed-in
/// user's liked songs at boot (scripts/ios-native-audio-sim.sh seeds the session
/// and likes several fixture songs first). The test then taps the Now Playing
/// bar's Next, opens the full player, and taps Next / Previous / Pause / Play —
/// asserting the bar's track label changes and the Play/Pause button flips. The
/// shell script that runs it checks the server side (distinct Start reports
/// from the native reporter) in the proxy's request log.
final class PlayerControlsUITests: XCTestCase {
    private let settle: TimeInterval = 20

    override func setUp() {
        continueAfterFailure = false
    }

    func testInAppControlsDriveTheNativeEngine() throws {
        let app = XCUIApplication()
        app.launchEnvironment["CADENCE_SIM_AUTOPLAY"] = "1"
        app.launch()
        let web = app.webViews.firstMatch

        // 1. The liked songs started: the bar shows Pause.
        let barPause = web.buttons["Pause"].firstMatch
        XCTAssertTrue(barPause.waitForExistence(timeout: 45), "nothing started playing after launch")
        let first = try XCTUnwrap(trackLabel(web, beside: barPause), "no track label on the Now Playing bar")
        shot(app, "1-playing")

        // 2. Bar Next → another track.
        web.buttons["Next"].firstMatch.tap()
        _ = try waitForTrackChange(web, from: first, beside: barPause)
        shot(app, "2-after-bar-next")

        // 3. Full player: Next, then Previous, then Pause, then Play.
        let bar = try XCTUnwrap(trackButton(web, beside: barPause))
        bar.tap()
        let prev = web.buttons["Previous"].firstMatch
        XCTAssertTrue(prev.waitForExistence(timeout: settle), "full player did not open")
        shot(app, "3-full-player")

        // The full player names the track with links (song, artists, "Playing from");
        // that set is the track's fingerprint on screen.
        let atSecond = linkLabels(web)
        let fullNext = web.buttons.matching(identifier: "Next").allElementsBoundByIndex.last!
        press(fullNext)
        let atThird = try waitForLinksChange(web, from: atSecond, after: "Next")
        shot(app, "4-after-full-next")

        press(prev) // within 3 s of the start → previous track, not a restart
        let atBack = try waitForLinksChange(web, from: atThird, after: "Previous")
        XCTAssertEqual(atBack, atSecond, "Previous should return to the track before")
        shot(app, "5-after-previous")

        let fullPause = web.buttons.matching(identifier: "Pause").allElementsBoundByIndex.last!
        press(fullPause)
        // The bar behind the modal also flips to Play/Pause; the full player's
        // controls come last in the document, so take the last match.
        let fullPlay = web.buttons.matching(identifier: "Play")
        XCTAssertTrue(waitFor(fullPlay), "Pause did not pause")
        shot(app, "6-paused")

        press(fullPlay.allElementsBoundByIndex.last!)
        XCTAssertTrue(waitFor(web.buttons.matching(identifier: "Pause")), "Play did not resume")
        shot(app, "7-resumed")
    }

    // MARK: - Reading the UI

    /// The Now Playing bar's open button (title + artist) sits on the same row as
    /// the bar's Pause button and is by far the widest button there.
    private func trackButton(_ web: XCUIElement, beside pause: XCUIElement) -> XCUIElement? {
        let row = web.buttons.allElementsBoundByIndex.filter {
            abs($0.frame.midY - pause.frame.midY) < 12 && $0.frame.width > pause.frame.width * 2
        }
        return row.max { $0.frame.width < $1.frame.width }
    }

    private func trackLabel(_ web: XCUIElement, beside pause: XCUIElement) -> String? {
        trackButton(web, beside: pause)?.label
    }

    private func waitForTrackChange(_ web: XCUIElement, from: String, beside pause: XCUIElement) throws -> String {
        let deadline = Date().addingTimeInterval(settle)
        while Date() < deadline {
            if let now = trackLabel(web, beside: pause), now != from, !now.isEmpty { return now }
            Thread.sleep(forTimeInterval: 0.5)
        }
        throw XCTSkip.never("the Now Playing bar still shows “\(from)” after \(settle)s")
    }

    /// Labels of the links on screen: the full player's song title, artists and
    /// "Playing from" source — a fingerprint of the current track.
    private func linkLabels(_ web: XCUIElement) -> Set<String> {
        Set(web.links.allElementsBoundByIndex.map { $0.label }.filter { !$0.isEmpty })
    }

    private func waitForLinksChange(_ web: XCUIElement, from: Set<String>, after step: String) throws -> Set<String> {
        let deadline = Date().addingTimeInterval(settle)
        var last = from
        while Date() < deadline {
            last = linkLabels(web)
            if !last.isEmpty, last != from { return last }
            Thread.sleep(forTimeInterval: 0.5)
        }
        throw XCTSkip.never("after \(step) the full player still shows \(last.sorted()) \(settle)s later")
    }

    private func waitFor(_ query: XCUIElementQuery) -> Bool {
        let deadline = Date().addingTimeInterval(settle)
        while Date() < deadline {
            if query.count > 0 { return true }
            Thread.sleep(forTimeInterval: 0.5)
        }
        return false
    }

    /// Tap by coordinate: a web button that just re-rendered (icon swap) can be
    /// reported as not hittable for a frame, which `tap()` treats as a failure.
    private func press(_ element: XCUIElement) {
        element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
    }

    private func shot(_ app: XCUIApplication, _ name: String) {
        let a = XCTAttachment(screenshot: app.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }
}

private extension XCTSkip {
    /// A failure with a message, thrown (so the test stops) rather than skipped.
    static func never(_ message: String) -> Error {
        XCTFail(message)
        return NSError(domain: "PlayerControlsUITests", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
    }
}
