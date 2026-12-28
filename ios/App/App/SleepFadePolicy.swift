import Foundation

/// What the native sleep timer does at each tick, given how long is left until
/// its deadline. Pure, so the fade curve and the moment of silence are tested
/// without an AVPlayer.
///
/// The web engine computes the deadline (minutes from now, or the end of the
/// chapter at the playback speed) and hands native a moment on the wall clock;
/// native owns it from there because the web process is suspended at night and
/// no JavaScript timer would fire. Over the last `fade` seconds the volume
/// falls linearly to silence; at the deadline playback pauses and the
/// listener's volume is put back, so the next play is at the level they set.
enum SleepFadePolicy {
    enum Step: Equatable {
        /// Long before the deadline: nothing to do yet.
        case wait
        /// Inside the fade window: play at this fraction of the listener's volume.
        case fade(Float)
        /// The deadline has arrived: pause and restore the volume.
        case due
    }

    /// The fade the web asks for when it says nothing (matches SLEEP_FADE_SECONDS).
    static let defaultFade: TimeInterval = 10

    static func step(remaining: TimeInterval, fade: TimeInterval) -> Step {
        if remaining <= 0 { return .due }
        if fade <= 0 || remaining >= fade { return .wait }
        return .fade(Float(max(0, min(1, remaining / fade))))
    }

    /// How long the timer may sleep before its first tick: straight to the start
    /// of the fade (never negative).
    static func firstFireDelay(remaining: TimeInterval, fade: TimeInterval) -> TimeInterval {
        max(0, remaining - max(0, fade))
    }
}
