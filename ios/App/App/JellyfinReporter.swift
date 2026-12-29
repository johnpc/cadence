import Foundation
import os.log

private let reportLog = Logger(subsystem: "com.johncorser.cadence", category: "report")

/// A play the server never heard about — a Start it did not take (offline, no
/// network), or an audiobook position that did not land. The same shape as the
/// web's `PendingPlay` (`src/features/player/playOutbox.ts`).
struct UnreportedPlay: Codable, Equatable {
    let id: String
    /// When the play started (ISO 8601) — becomes the item's last-played date.
    let at: String
    let audiobook: Bool
    /// 1 for a Start the server never saw; 0 for a position-only entry.
    var plays: Int
    /// An audiobook's last known position, in seconds.
    var position: Double?

    /// The plugin's wire shape; a nil position is left out, like every other
    /// optional the plugin emits.
    var dictionary: [String: Any] {
        var d: [String: Any] = ["id": id, "at": at, "audiobook": audiobook, "plays": plays]
        if let position = position { d["position"] = position }
        return d
    }
}

/// The unreported plays, kept on disk (UserDefaults) until the web drains them
/// into its play outbox (`NativeAudio.drainUnreported`) and records them once
/// the server answers again. Native itself only collects: the recording logic
/// lives in one place, the web, so both engines agree on what a play is.
final class UnreportedPlays {
    static let key = "cadence.unreported-plays"
    /// The most entries kept; the oldest go first when exceeded.
    static let maxEntries = 500

    private let defaults: UserDefaults
    private let now: () -> Date
    private(set) var all: [UnreportedPlay]

    init(defaults: UserDefaults = .standard, now: @escaping () -> Date = Date.init) {
        self.defaults = defaults
        self.now = now
        let data = defaults.data(forKey: UnreportedPlays.key) ?? Data()
        all = (try? JSONDecoder().decode([UnreportedPlay].self, from: data)) ?? []
    }

    private static let iso: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime]
        return f
    }()

    /// A Start the server did not take.
    func add(id: String, audiobook: Bool) {
        all.append(UnreportedPlay(id: id, at: UnreportedPlays.iso.string(from: now()), audiobook: audiobook, plays: 1, position: nil))
        persist()
    }

    /// An audiobook position the server did not take: goes on the book's latest
    /// pending entry, or on a position-only entry when its Start had landed.
    func notePosition(id: String, position: Double) {
        guard position > 0 else { return }
        if let i = all.lastIndex(where: { $0.id == id }) {
            all[i].position = position
        } else {
            all.append(UnreportedPlay(id: id, at: UnreportedPlays.iso.string(from: now()), audiobook: true, plays: 0, position: position))
        }
        persist()
    }

    /// Hand everything over and forget it.
    func drain() -> [UnreportedPlay] {
        let out = all
        all = []
        persist()
        return out
    }

    private func persist() {
        if all.count > UnreportedPlays.maxEntries { all.removeFirst(all.count - UnreportedPlays.maxEntries) }
        if all.isEmpty { defaults.removeObject(forKey: UnreportedPlays.key) }
        else if let data = try? JSONEncoder().encode(all) { defaults.set(data, forKey: UnreportedPlays.key) }
    }
}

/// Playback reporting to Jellyfin from native — the same three calls the web
/// player makes (`src/lib/jellyfinPlayback.ts`): Start when a track actually
/// plays, Progress every 10 s, Stopped when the track changes or playback is
/// torn down; audiobooks also save their position to UserData after each
/// report. Native owns reporting on iOS so play counts, Recently Played and
/// cross-client Now Playing stay current while the web process is suspended.
/// The web hands over the API base, the auth headers and the user id.
///
/// What the server does not take — a Start while offline, a book position —
/// is kept in `unreported` for the web to drain and record later.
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
    /// Plays and positions the server did not take (see UnreportedPlays).
    let unreported: UnreportedPlays

    private(set) var sessionId: String?
    private var audiobook = false

    init(unreported: UnreportedPlays = UnreportedPlays()) {
        self.unreported = unreported
    }

    /// A track became audible. Idempotent for the same id.
    func start(id: String, audiobook: Bool) {
        if sessionId == id { return }
        if sessionId != nil { stop(position: 0) }
        sessionId = id
        self.audiobook = audiobook
        report("/Sessions/Playing", id: id, position: 0, kind: "start") { [weak self] ok in
            if !ok { self?.unreported.add(id: id, audiobook: audiobook) }
        }
    }

    /// Periodic position while a track is loaded (caller supplies the 10 s
    /// cadence). `paused` tells the server whether sound is advancing: without
    /// it a track left paused stayed "playing" on the server for as long as the
    /// session lived, and Jellystat booked that whole time as listening.
    /// An audiobook's position is saved AFTER the report has landed: Jellyfin
    /// writes position 0 for audio items on every Progress/Stopped report, so a
    /// save racing the report loses whenever the report's reply comes last.
    func progress(position: Double, paused: Bool = false) {
        guard let id = sessionId, position > 0 else { return }
        let book = audiobook
        report("/Sessions/Playing/Progress", id: id, position: position, paused: paused, kind: "progress") { [weak self] ok in
            guard book else { return }
            if ok { self?.save(id: id, position: position) { saved in if !saved { self?.unreported.notePosition(id: id, position: position) } } }
            else { self?.unreported.notePosition(id: id, position: position) }
        }
    }

    /// The track changed or playback was torn down.
    func stop(position: Double) {
        guard let id = sessionId else { return }
        sessionId = nil
        let book = audiobook
        report("/Sessions/Playing/Stopped", id: id, position: position, kind: nil) { [weak self] ok in
            guard let self = self else { return }
            guard ok else {
                if book, position > 0 { self.unreported.notePosition(id: id, position: position) }
                return
            }
            let announce = { [weak self] in self?.onReported?("stop", id) }
            if book, position > 0 {
                self.save(id: id, position: position) { [weak self] saved in
                    if !saved { self?.unreported.notePosition(id: id, position: position) }
                    announce()
                }
            } else { announce() }
        }
    }

    static func ticks(_ seconds: Double) -> Int {
        Int((max(0, seconds) * ticksPerSecond).rounded())
    }

    /// The report body; `paused` is only part of a Progress report.
    static func body(id: String, position: Double, paused: Bool? = nil) -> Data {
        var json: [String: Any] = ["ItemId": id, "PositionTicks": ticks(position)]
        if let paused = paused { json["IsPaused"] = paused }
        return (try? JSONSerialization.data(withJSONObject: json)) ?? Data()
    }

    private func report(_ path: String, id: String, position: Double, paused: Bool? = nil, kind: String?, then: ((Bool) -> Void)? = nil) {
        guard let c = config, let url = URL(string: c.apiBase + path) else {
            reportLog.error("no reporting config — dropped \(path, privacy: .public) for \(id, privacy: .public)")
            return
        }
        reportLog.notice("POST \(path, privacy: .public) id=\(id, privacy: .public) pos=\(Int(position), privacy: .public) paused=\(paused ?? false, privacy: .public)")
        post(url, c.headers, JellyfinReporter.body(id: id, position: position, paused: paused)) { [weak self] ok in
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
