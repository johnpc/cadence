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

/// One line that says WHY a playback item failed, for the diagnostics timeline.
///
/// `audioLog` already records this in the device's unified log, but only the
/// native→web relay reaches an uploaded report — and a report that just says
/// `error code=2` cost a day of guessing (Dec 2026: an iPhone's stream died after
/// its first 2 MiB and nothing said whether the decoder, the socket or the
/// server refused). Each error in the chain contributes `domain#code
/// description`; a failing URL is reduced to host + path because its query
/// carries the API token.
enum PlaybackFailure {
    static let maxDepth = 4

    static func describe(_ error: Error?) -> String {
        guard let error = error else { return "no error object" }
        var parts: [String] = []
        var next: NSError? = error as NSError
        while let e = next, parts.count < maxDepth {
            var part = "\(e.domain)#\(e.code) \(e.localizedDescription)"
            if let url = failingURL(e) { part += " url=\(url.host ?? "")\(url.path)" }
            parts.append(part)
            next = e.userInfo[NSUnderlyingErrorKey] as? NSError
        }
        return parts.joined(separator: " <- ")
    }

    private static func failingURL(_ e: NSError) -> URL? {
        e.userInfo[NSURLErrorFailingURLErrorKey] as? URL
    }
}
