import Foundation

/// What the native engine's play watchdog does when `playWatchdogDelay` has
/// passed since play() and the playhead has not moved.
///
/// A big audiobook or a cold transcode can take several seconds before the
/// first audio: AVPlayer reports `waiting` (buffering) or even `playing` with
/// the playhead still at 0, and that is not a dead stream. So a player that is
/// still trying (not paused by itself, item not failed) is believed for up to
/// `bufferingBudget`; after that, or when it has given up, the old answer
/// stands: reload once at the same place, then fail (and the queue moves on).
/// The dead-stream-after-suspension case is mostly caught earlier by the
/// proactive reload on play after a long idle (NativeAudioEngine.staleAfter).
enum PlayStallPolicy {
    enum Verdict: Equatable {
        case keepWaiting
        case reload
        case fail
    }

    static let bufferingBudget: TimeInterval = 20

    static func verdict(buffering: Bool, waited: TimeInterval, reloadedAlready: Bool) -> Verdict {
        if buffering, waited < bufferingBudget { return .keepWaiting }
        return reloadedAlready ? .fail : .reload
    }
}
