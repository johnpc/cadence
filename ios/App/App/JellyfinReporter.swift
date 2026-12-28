import Foundation
import os.log

private let reportLog = Logger(subsystem: "com.johncorser.cadence", category: "report")

/// Playback reporting to Jellyfin from native — the same three calls the web
/// player makes (`src/lib/jellyfinPlayback.ts`): Start when a track actually
/// plays, Progress every 10 s, Stopped when the track changes or playback is
/// torn down; audiobooks also save their position to UserData after each
/// report. Native owns reporting on iOS so play counts, Recently Played and
/// cross-client Now Playing stay current while the web process is suspended.
/// The web hands over the API base, the auth headers and the user id.
final class JellyfinReporter {
    struct Config: Equatable {
        let apiBase: String
        let headers: [String: String]
        let userId: String
    }

    static let ticksPerSecond: Double = 10_000_000
    static let progressInterval: TimeInterval = 10

    var config: Config?
    /// Injectable transport: (url, headers, body) → fire and forget.
    var post: (URL, [String: String], Data, @escaping (Bool) -> Void) -> Void = JellyfinReporter.urlSessionPost
    /// Fires once the server accepted a report: (kind "start" | "progress" | "stop", item id).
    /// The web refreshes play-derived shelves on "start" and re-asserts a favorite
    /// written during the session after every one (Jellyfin 12.4 reverts it otherwise).
    /// "stop" is announced after the session's LAST write — for a book that is the
    /// position save — so what the web writes in answer (a cleared book) sticks.
    var onReported: ((String, String) -> Void)?

    private(set) var sessionId: String?
    private var audiobook = false

    /// A track became audible. Idempotent for the same id.
    func start(id: String, audiobook: Bool) {
        if sessionId == id { return }
        if sessionId != nil { stop(position: 0) }
        sessionId = id
        self.audiobook = audiobook
        report("/Sessions/Playing", id: id, position: 0, kind: "start")
    }

    /// Periodic position while playing (caller supplies the 10 s cadence).
    /// An audiobook's position is saved AFTER the report has landed: Jellyfin
    /// writes position 0 for audio items on every Progress/Stopped report, so a
    /// save racing the report loses whenever the report's reply comes last.
    func progress(position: Double) {
        guard let id = sessionId, position > 0 else { return }
        let book = audiobook
        report("/Sessions/Playing/Progress", id: id, position: position, kind: "progress") { [weak self] ok in
            if ok, book { self?.save(id: id, position: position) }
        }
    }

    /// The track changed or playback was torn down.
    func stop(position: Double) {
        guard let id = sessionId else { return }
        sessionId = nil
        let book = audiobook
        report("/Sessions/Playing/Stopped", id: id, position: position, kind: nil) { [weak self] ok in
            guard let self = self, ok else { return }
            let announce = { [weak self] in self?.onReported?("stop", id) }
            if book, position > 0 { self.save(id: id, position: position) { _ in announce() } } else { announce() }
        }
    }

    static func ticks(_ seconds: Double) -> Int {
        Int((max(0, seconds) * ticksPerSecond).rounded())
    }

    static func body(id: String, position: Double) -> Data {
        (try? JSONSerialization.data(withJSONObject: ["ItemId": id, "PositionTicks": ticks(position)])) ?? Data()
    }

    private func report(_ path: String, id: String, position: Double, kind: String?, then: ((Bool) -> Void)? = nil) {
        guard let c = config, let url = URL(string: c.apiBase + path) else {
            reportLog.error("no reporting config — dropped \(path, privacy: .public) for \(id, privacy: .public)")
            return
        }
        reportLog.notice("POST \(path, privacy: .public) id=\(id, privacy: .public) pos=\(Int(position), privacy: .public)")
        post(url, c.headers, JellyfinReporter.body(id: id, position: position)) { [weak self] ok in
            if ok, let kind = kind { self?.onReported?(kind, id) }
            then?(ok)
        }
    }

    private func save(id: String, position: Double, then: @escaping (Bool) -> Void = { _ in }) {
        guard let c = config, !c.userId.isEmpty,
              let url = URL(string: "\(c.apiBase)/Users/\(c.userId)/Items/\(id)/UserData") else { return then(false) }
        let body = (try? JSONSerialization.data(withJSONObject: ["PlaybackPositionTicks": JellyfinReporter.ticks(position)])) ?? Data()
        post(url, c.headers, body, then)
    }

    static func urlSessionPost(_ url: URL, _ headers: [String: String], _ body: Data, _ done: @escaping (Bool) -> Void) {
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.httpBody = body
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        headers.forEach { req.setValue($1, forHTTPHeaderField: $0) }
        URLSession.shared.dataTask(with: req) { _, response, error in
            let code = (response as? HTTPURLResponse)?.statusCode ?? -1
            if let error = error { reportLog.error("\(url.path, privacy: .public) failed: \(error.localizedDescription, privacy: .public)") }
            else { reportLog.notice("\(url.path, privacy: .public) -> \(code, privacy: .public)") }
            DispatchQueue.main.async { done(error == nil && (200..<400).contains(code)) }
        }.resume()
    }
}
