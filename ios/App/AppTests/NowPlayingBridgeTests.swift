import XCTest
import MediaPlayer
// Host-less unit test: NowPlayingBridge.swift is compiled directly into this
// bundle (see add_test_target.rb), so no `@testable import App` — and thus no
// Capacitor/Pods dependency — is needed. NowPlayingBridge + NowPlayingSnapshot
// are visible as same-module types.

/// Unit tests for the native Now Playing bridge — the piece that keeps Cadence a
/// durable OS Now Playing app and relays lock-screen transport commands. These run
/// on a macOS/simulator test host in CI (see .github/workflows), so they exercise
/// the REAL MPNowPlayingInfoCenter / MPRemoteCommandCenter singletons the app uses.
final class NowPlayingBridgeTests: XCTestCase {
    private var bridge: NowPlayingBridge!

    override func setUp() {
        super.setUp()
        bridge = NowPlayingBridge()
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
    }

    override func tearDown() {
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
        bridge = nil
        super.tearDown()
    }

    private func snapshot(
        hasTrack: Bool = true,
        isPlaying: Bool = true,
        position: Double = 12,
        duration: Double = 200,
        queueIndex: Int = 2,
        queueCount: Int = 7,
        rate: Double? = nil,
        released: Bool? = nil
    ) -> NowPlayingSnapshot {
        NowPlayingSnapshot(
            title: "Song", artist: "The Band", album: "Album", artUrl: nil,
            isPlaying: isPlaying, position: position, duration: duration,
            hasTrack: hasTrack, queueIndex: queueIndex, queueCount: queueCount,
            rate: rate, released: released
        )
    }

    func testPlaybackStateFollowsTheWebPlayer() {
        bridge.update(snapshot(isPlaying: true))
        XCTAssertEqual(MPNowPlayingInfoCenter.default().playbackState, .playing)
        bridge.update(snapshot(isPlaying: false))
        XCTAssertEqual(MPNowPlayingInfoCenter.default().playbackState, .paused)
        bridge.update(snapshot(hasTrack: false))
        XCTAssertEqual(MPNowPlayingInfoCenter.default().playbackState, .stopped)
    }

    func testAReleasedElementReassertsNativeNowPlayingAfterWebKitClears() {
        // The web player unloaded its element so WebKit drops its Now Playing
        // claim. Simulate WebKit's clear landing AFTER our push: the delayed
        // re-assert must put Cadence's info back.
        bridge.reassertDelay = 0.05
        bridge.update(snapshot(isPlaying: false, position: 42, released: true))
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil // WebKit's clear
        let restored = expectation(description: "native info re-asserted")
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { restored.fulfill() }
        wait(for: [restored], timeout: 2)
        let info = MPNowPlayingInfoCenter.default().nowPlayingInfo
        XCTAssertEqual(info?[MPMediaItemPropertyTitle] as? String, "Song")
        XCTAssertEqual(info?[MPNowPlayingInfoPropertyElapsedPlaybackTime] as? Double, 42)
        XCTAssertEqual(MPNowPlayingInfoCenter.default().playbackState, .paused)
    }

    func testOlderBundlesWithoutReleasedStillDecode() throws {
        let json = """
        {"title":"S","artist":"A","album":"Al","artUrl":null,"isPlaying":false,
         "position":5,"duration":100,"hasTrack":true,"queueIndex":1,"queueCount":4}
        """
        let snap = try JSONDecoder().decode(NowPlayingSnapshot.self, from: Data(json.utf8))
        XCTAssertFalse(snap.isReleased)
        let released = try JSONDecoder().decode(
            NowPlayingSnapshot.self,
            from: Data(json.replacingOccurrences(of: "\"queueCount\":4", with: "\"queueCount\":4,\"released\":true").utf8)
        )
        XCTAssertTrue(released.isReleased)
    }

    func testPlaybackRateFollowsTheRealSpeed() {
        // A 1.5× audiobook: the lock-screen scrubber must advance at 1.5×.
        bridge.update(snapshot(isPlaying: true, rate: 1.5))
        let info = MPNowPlayingInfoCenter.default().nowPlayingInfo
        XCTAssertEqual(info?[MPNowPlayingInfoPropertyPlaybackRate] as? Double, 1.5)
        XCTAssertEqual(info?[MPNowPlayingInfoPropertyDefaultPlaybackRate] as? Double, 1.5)
        bridge.update(snapshot(isPlaying: false, rate: 1.5))
        XCTAssertEqual(
            MPNowPlayingInfoCenter.default().nowPlayingInfo?[MPNowPlayingInfoPropertyPlaybackRate] as? Double, 0.0
        )
    }

    func testMissingOrInvalidRateMeansNormalSpeed() {
        XCTAssertEqual(snapshot(rate: nil).speed, 1)
        XCTAssertEqual(snapshot(rate: 0).speed, 1)
        XCTAssertEqual(snapshot(rate: 2).speed, 2)
    }

    func testUpdatePopulatesNowPlayingInfo() {
        bridge.update(snapshot())
        let info = MPNowPlayingInfoCenter.default().nowPlayingInfo
        XCTAssertEqual(info?[MPMediaItemPropertyTitle] as? String, "Song")
        XCTAssertEqual(info?[MPMediaItemPropertyArtist] as? String, "The Band")
        XCTAssertEqual(info?[MPMediaItemPropertyPlaybackDuration] as? Double, 200)
        XCTAssertEqual(info?[MPNowPlayingInfoPropertyElapsedPlaybackTime] as? Double, 12)
    }

    func testUpdatePublishesQueueIndexAndCount() {
        // The regression fix: without queue count/index iOS/CarPlay grays out the
        // prev/next-track buttons. Assert both are mirrored onto the info center.
        bridge.update(snapshot(queueIndex: 2, queueCount: 7))
        let info = MPNowPlayingInfoCenter.default().nowPlayingInfo
        XCTAssertEqual(info?[MPNowPlayingInfoPropertyPlaybackQueueCount] as? Int, 7)
        XCTAssertEqual(info?[MPNowPlayingInfoPropertyPlaybackQueueIndex] as? Int, 2)
    }

    func testPlaybackRateReflectsIsPlaying() {
        bridge.update(snapshot(isPlaying: true))
        XCTAssertEqual(
            MPNowPlayingInfoCenter.default().nowPlayingInfo?[MPNowPlayingInfoPropertyPlaybackRate] as? Double,
            1.0
        )
        bridge.update(snapshot(isPlaying: false))
        XCTAssertEqual(
            MPNowPlayingInfoCenter.default().nowPlayingInfo?[MPNowPlayingInfoPropertyPlaybackRate] as? Double,
            0.0
        )
    }

    func testUpdateClearsNowPlayingWhenNoTrack() {
        bridge.update(snapshot())
        XCTAssertNotNil(MPNowPlayingInfoCenter.default().nowPlayingInfo)
        bridge.update(snapshot(hasTrack: false))
        XCTAssertNil(MPNowPlayingInfoCenter.default().nowPlayingInfo)
    }

    func testActivateEnablesTrackSkipAndDisablesIntervalSkip() {
        bridge.activate()
        let center = MPRemoteCommandCenter.shared()
        // Track skip must be enabled (the prev/next lock-screen buttons)...
        XCTAssertTrue(center.nextTrackCommand.isEnabled)
        XCTAssertTrue(center.previousTrackCommand.isEnabled)
        // ...and the ±15s podcast skip disabled, so iOS shows track skip instead.
        XCTAssertFalse(center.skipForwardCommand.isEnabled)
        XCTAssertFalse(center.skipBackwardCommand.isEnabled)
    }

    func testEveryUpdateReassertsTrackSkipOverIntervalSkip() {
        // WebKit re-enables the ±seek commands on the SHARED command center every
        // time its media session takes over (each <audio> play), and iOS prefers
        // seek buttons over next/prev when they're enabled — the "±10s instead of
        // track skip" lock-screen regression. A one-time disable in activate() is
        // not durable; every state push must re-assert the preference.
        bridge.activate()
        let center = MPRemoteCommandCenter.shared()
        // Simulate WebKit flipping the commands after activation.
        center.skipForwardCommand.isEnabled = true
        center.skipBackwardCommand.isEnabled = true
        center.nextTrackCommand.isEnabled = false
        center.previousTrackCommand.isEnabled = false

        bridge.update(snapshot())

        XCTAssertTrue(center.nextTrackCommand.isEnabled)
        XCTAssertTrue(center.previousTrackCommand.isEnabled)
        XCTAssertFalse(center.skipForwardCommand.isEnabled)
        XCTAssertFalse(center.skipBackwardCommand.isEnabled)
    }

    func testOnlyCommandsThatStartSoundFromSilenceNeedTheSession() {
        // A Bluetooth drop leaves the audio session interrupted with no `.ended`
        // to come; only a command that must START sound re-activates it.
        for cmd in ["play", "next", "prev"] {
            XCTAssertTrue(NowPlayingBridge.startsAudio(cmd, isPlaying: false), cmd)
            XCTAssertFalse(NowPlayingBridge.startsAudio(cmd, isPlaying: true), "\(cmd) while playing")
        }
        XCTAssertFalse(NowPlayingBridge.startsAudio("pause", isPlaying: false))
        XCTAssertFalse(NowPlayingBridge.startsAudio("pause", isPlaying: true))
    }

    func testLockScreenPlayFromSilenceReactivatesTheSessionBeforeRelaying() {
        var reactivations = 0
        var relayed: [String] = []
        let delivered = expectation(description: "command relayed to the web player")
        bridge.reactivateAudioSession = {
            reactivations += 1
            return true
        }
        bridge.onCommand = { cmd in
            relayed.append(cmd)
            delivered.fulfill()
        }
        bridge.update(snapshot(isPlaying: false)) // paused: e.g. after headphones went away

        XCTAssertEqual(bridge.handle("play"), .success)

        // Re-activation happens synchronously inside the remote-command handler —
        // the one background context iOS grants it to — not after the async relay.
        XCTAssertEqual(reactivations, 1)
        wait(for: [delivered], timeout: 2)
        XCTAssertEqual(relayed, ["play"])
    }

    func testPauseAndPlayWhileAlreadyPlayingLeaveTheSessionAlone() {
        var reactivations = 0
        let delivered = expectation(description: "commands relayed")
        delivered.expectedFulfillmentCount = 2
        bridge.reactivateAudioSession = {
            reactivations += 1
            return true
        }
        bridge.onCommand = { _ in delivered.fulfill() }
        bridge.update(snapshot(isPlaying: true))

        _ = bridge.handle("pause")
        _ = bridge.handle("play") // a stale play while audio runs: re-activating would interrupt it

        wait(for: [delivered], timeout: 2)
        XCTAssertEqual(reactivations, 0)
    }

    func testSnapshotDecodesFromWebPayload() throws {
        // The exact JSON shape the web layer posts (see nowPlayingTypes.ts).
        let json = """
        {"title":"S","artist":"A","album":"Al","artUrl":null,"isPlaying":true,
         "position":5,"duration":100,"hasTrack":true,"queueIndex":1,"queueCount":4}
        """
        let snap = try JSONDecoder().decode(NowPlayingSnapshot.self, from: Data(json.utf8))
        XCTAssertEqual(snap.title, "S")
        XCTAssertEqual(snap.queueIndex, 1)
        XCTAssertEqual(snap.queueCount, 4)
        XCTAssertTrue(snap.hasTrack)
        XCTAssertNil(snap.rate) // an older web bundle without `rate` still decodes
        let withRate = try JSONDecoder().decode(
            NowPlayingSnapshot.self,
            from: Data(json.replacingOccurrences(of: "\"queueCount\":4", with: "\"queueCount\":4,\"rate\":1.25").utf8)
        )
        XCTAssertEqual(withRate.speed, 1.25)
    }
}
