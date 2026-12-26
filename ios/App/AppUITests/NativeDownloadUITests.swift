import XCTest

/// Drives the REAL app in the simulator through the Books tab to download a
/// book, then waits until the row offers "Remove download" — which the web
/// layer only shows once every part is indexed, i.e. once the native background
/// URLSession has delivered each file into place and the JS has recorded it.
/// scripts/ios-download-smoke.sh seeds the session, runs this, and then checks
/// the files on disk and the audio requests the native session made.
final class NativeDownloadUITests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    /// Web content comes through with mixed element types (a button with
    /// aria-haspopup is an "Other"), so match by accessibility label only.
    private func labelled(_ web: XCUIElement, _ format: String, _ value: String) -> XCUIElement {
        web.descendants(matching: .any).matching(NSPredicate(format: format, value)).firstMatch
    }

    private func shot(_ app: XCUIApplication, _ name: String) {
        let a = XCTAttachment(screenshot: app.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    func testDownloadsTheFirstBookThroughTheNativeSession() throws {
        let app = XCUIApplication()
        app.launch()
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout: 90), "the web view never appeared")

        // Wait for Home's own content, not just the tab bar: the bar is in the
        // shell and appears first, and a tap while Home is still mounting is lost.
        XCTAssertTrue(labelled(web, "label == %@", "Recently added").waitForExistence(timeout: 120), "Home never rendered")
        let books = labelled(web, "label == %@", "Books")
        XCTAssertTrue(books.waitForExistence(timeout: 10), "no Books tab")
        shot(app, "01-home")
        books.tap()

        let more = labelled(web, "label BEGINSWITH %@", "More options for")
        XCTAssertTrue(more.waitForExistence(timeout: 120), "no book rows on the Books tab")
        shot(app, "02-books")
        more.tap()

        let download = labelled(web, "label == %@", "Download")
        XCTAssertTrue(download.waitForExistence(timeout: 20), "the book menu has no Download")
        shot(app, "03-menu")
        download.tap()

        // Poll the menu until the book reads as downloaded (every part indexed).
        let deadline = Date().addingTimeInterval(240)
        var downloaded = false
        while !downloaded && Date() < deadline {
            sleep(3)
            if more.waitForExistence(timeout: 3) { more.tap() }
            if labelled(web, "label == %@", "Remove download").waitForExistence(timeout: 3) {
                downloaded = true
                shot(app, "04-downloaded")
            }
            let cancel = labelled(web, "label == %@", "Cancel")
            if cancel.waitForExistence(timeout: 2) { cancel.tap() }
        }
        XCTAssertTrue(downloaded, "the book never reached 'Remove download' within 4 minutes")
    }
}
