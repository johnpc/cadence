import XCTest

final class BackgroundWakePokeTests: XCTestCase {
    /// A hand-cranked timer: the test fires ticks and sees cancels.
    final class FakeTimer {
        var tick: (() -> Void)?
        var starts = 0
        var cancels = 0
        lazy var start: BackgroundWakePoke.StartTimer = { [unowned self] _, tick in
            self.starts += 1
            self.tick = tick
            return { self.cancels += 1; self.tick = nil }
        }
    }

    func testRunsOnlyWhilePausedInTheBackgroundWithATrack() {
        XCTAssertTrue(BackgroundWakePoke.shouldRun(inBackground: true, isPlaying: false, hasTrack: true))
        XCTAssertFalse(BackgroundWakePoke.shouldRun(inBackground: false, isPlaying: false, hasTrack: true))
        XCTAssertFalse(BackgroundWakePoke.shouldRun(inBackground: true, isPlaying: true, hasTrack: true))
        XCTAssertFalse(BackgroundWakePoke.shouldRun(inBackground: true, isPlaying: false, hasTrack: false))
    }

    func testTimerStartsOnBackgroundPauseAndStopsOnPlayOrForeground() {
        let timer = FakeTimer()
        let poke = BackgroundWakePoke(startTimer: timer.start)
        poke.playbackChanged(isPlaying: true, hasTrack: true)
        poke.appDidEnterBackground()
        XCTAssertFalse(poke.isRunning) // playing in the background: WebKit keeps itself alive

        poke.playbackChanged(isPlaying: false, hasTrack: true) // headphones off → paused
        XCTAssertTrue(poke.isRunning)
        XCTAssertEqual(timer.starts, 1)

        poke.playbackChanged(isPlaying: true, hasTrack: true) // the tap worked: audio is back
        XCTAssertFalse(poke.isRunning)
        XCTAssertEqual(timer.cancels, 1)

        poke.playbackChanged(isPlaying: false, hasTrack: true)
        XCTAssertTrue(poke.isRunning)
        poke.appWillEnterForeground()
        XCTAssertFalse(poke.isRunning)
        XCTAssertEqual(timer.cancels, 2)
    }

    func testEachTickPokesAndAWakeAfterSuspensionIsLoggedOnce() {
        let timer = FakeTimer()
        var t = Date(timeIntervalSince1970: 1_766_000_000)
        let poke = BackgroundWakePoke(startTimer: timer.start, now: { t })
        var pokes = 0
        var logs: [String] = []
        poke.poke = { pokes += 1 }
        poke.onLog = { _, m in logs.append(m) }
        poke.appDidEnterBackground()
        poke.playbackChanged(isPlaying: false, hasTrack: true)

        timer.tick?() // first tick: nothing to compare against
        t = t.addingTimeInterval(1)
        timer.tick?() // steady 1 s cadence: the process was awake
        XCTAssertEqual(pokes, 2)
        XCTAssertTrue(logs.isEmpty)

        t = t.addingTimeInterval(40) // iOS suspended us, then woke us for a lock-screen tap
        timer.tick?()
        XCTAssertEqual(pokes, 3)
        XCTAssertEqual(logs.count, 1)
        XCTAssertTrue(logs[0].contains("poking the web process"))
    }
}
