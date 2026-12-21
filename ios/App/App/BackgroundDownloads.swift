import Foundation
import os

private let bgdlLog = Logger(subsystem: "com.johncorser.cadence", category: "bgdl")

/// Where native downloads report to. The Capacitor plugin forwards these to the
/// web layer as `BackgroundDownload` events; tests use a recorder.
protocol DownloadEventSink: AnyObject {
    func downloadProgress(id: String, fraction: Double)
    func downloadFinished(id: String)
    func downloadFailed(id: String, message: String)
}

/// Outcomes the web layer has not acknowledged yet, persisted so a download that
/// finishes while the app is suspended or gone is still indexed on the next
/// launch (the JS keeps the track's metadata under the same id until then).
final class DownloadLedger {
    private let defaults: UserDefaults
    private let completedKey: String
    private let failedKey: String

    init(defaults: UserDefaults = .standard, keyPrefix: String = "cadence.downloads") {
        self.defaults = defaults
        completedKey = "\(keyPrefix).completed"
        failedKey = "\(keyPrefix).failed"
    }

    /// Ids whose file is in place but not yet acknowledged.
    var completed: [String] { defaults.stringArray(forKey: completedKey) ?? [] }
    /// id → message for downloads that failed and are not yet acknowledged.
    var failed: [String: String] { defaults.dictionary(forKey: failedKey) as? [String: String] ?? [:] }

    func markCompleted(_ id: String) {
        var list = completed.filter { $0 != id }
        list.append(id)
        defaults.set(list, forKey: completedKey)
        var f = failed
        f.removeValue(forKey: id)
        defaults.set(f, forKey: failedKey)
    }

    func markFailed(_ id: String, message: String) {
        var f = failed
        f[id] = message
        defaults.set(f, forKey: failedKey)
        defaults.set(completed.filter { $0 != id }, forKey: completedKey)
    }

    /// The web layer has recorded the outcome; forget it.
    func ack(_ id: String) {
        defaults.set(completed.filter { $0 != id }, forKey: completedKey)
        var f = failed
        f.removeValue(forKey: id)
        defaults.set(f, forKey: failedKey)
    }
}

/// Decides which progress updates are worth a bridge round-trip: at least one
/// percent moved, or half a second passed. Pure.
struct ProgressThrottle {
    var last: Double = -1
    var lastAt: TimeInterval = 0

    mutating func shouldEmit(_ fraction: Double, at now: TimeInterval) -> Bool {
        if fraction >= 1 || fraction - last >= 0.01 || now - lastAt >= 0.5 {
            last = fraction
            lastAt = now
            return true
        }
        return false
    }
}

/// Downloads a track's audio with a BACKGROUND URLSession straight into the app's
/// Documents directory — the same `downloads/<id>.audio` path the web layer's
/// Capacitor Filesystem store reads — so a download keeps going when the app is
/// backgrounded or even terminated, and no audio bytes ever cross the JS bridge.
///
/// Each task is tagged with the track id (`taskDescription`). Finished files are
/// moved into place atomically (`.part` → `.audio`), outcomes are recorded in the
/// ledger until the web layer acknowledges them, and the system's background
/// completion handler (handed over by AppDelegate) is called once every event of
/// a background wake-up has been delivered.
final class BackgroundDownloader: NSObject {
    static let sessionIdentifier = "com.johncorser.cadence.downloads"

    /// The app-wide instance over the background session. Touching it at launch
    /// re-attaches to tasks that outlived the previous process.
    static let shared = BackgroundDownloader(
        configuration: {
            let c = URLSessionConfiguration.background(withIdentifier: sessionIdentifier)
            c.isDiscretionary = false
            c.sessionSendsLaunchEvents = true
            return c
        }(),
        ledger: DownloadLedger(),
        destination: BackgroundDownloader.defaultDestination
    )

    /// Capacitor's `Directory.Data` on iOS is the Documents directory; the web
    /// store keeps audio under `downloads/`.
    static var defaultDestination: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("downloads", isDirectory: true)
    }

    let ledger: DownloadLedger
    let destination: URL
    weak var sink: DownloadEventSink?
    /// Set by AppDelegate when iOS relaunches/wakes the app for this session.
    var backgroundCompletionHandler: (() -> Void)?

    private let configuration: URLSessionConfiguration
    private lazy var session: URLSession = URLSession(configuration: configuration, delegate: self, delegateQueue: nil)
    private var throttles: [String: ProgressThrottle] = [:]
    private var deciles: [String: Int] = [:]
    private let lock = NSLock()
    private let now: () -> TimeInterval

    init(
        configuration: URLSessionConfiguration,
        ledger: DownloadLedger,
        destination: URL,
        now: @escaping () -> TimeInterval = { Date().timeIntervalSince1970 }
    ) {
        self.configuration = configuration
        self.ledger = ledger
        self.destination = destination
        self.now = now
        super.init()
        // Create the session NOW: iOS only delivers a background session's pending
        // events (and the app-relaunch completion handler) once a session with its
        // identifier exists in the new process — a lazily created one would never
        // hear about downloads that finished while the app was gone.
        _ = session
    }

    /// Where a finished track lives (what the web layer plays from).
    func fileURL(for id: String) -> URL {
        destination.appendingPathComponent("\(id).audio")
    }

    /// Begin (or re-request) a download. A task already running for this id is
    /// left alone — the caller just waits for its outcome like any other.
    func start(id: String, url: URL, completion: @escaping () -> Void) {
        session.getAllTasks { tasks in
            if tasks.contains(where: { $0.taskDescription == id && $0.state != .completed }) {
                bgdlLog.notice("start \(id, privacy: .public): a task is already running")
                return completion()
            }
            let task = self.session.downloadTask(with: url)
            task.taskDescription = id
            task.resume()
            bgdlLog.notice("start \(id, privacy: .public) host=\(url.host ?? "?", privacy: .public) tasks=\(tasks.count, privacy: .public)")
            completion()
        }
    }

    func cancel(id: String, completion: @escaping () -> Void) {
        session.getAllTasks { tasks in
            tasks.filter { $0.taskDescription == id }.forEach { $0.cancel() }
            completion()
        }
    }

    /// Ids with a task still in flight.
    func activeIds(completion: @escaping ([String]) -> Void) {
        session.getAllTasks { tasks in
            completion(tasks.compactMap { $0.state == .completed ? nil : $0.taskDescription })
        }
    }

    // MARK: - Outcomes (also exercised directly by tests)

    /// A download's bytes arrived: reject a non-2xx body, else move the file into
    /// place and record the completion.
    func finish(id: String, temporaryFile: URL, statusCode: Int?) {
        let size = (try? FileManager.default.attributesOfItem(atPath: temporaryFile.path)[.size] as? Int64) ?? -1
        bgdlLog.notice("finished \(id, privacy: .public) status=\(statusCode ?? -1, privacy: .public) bytes=\(size, privacy: .public)")
        if let code = statusCode, !(200...299).contains(code) {
            try? FileManager.default.removeItem(at: temporaryFile)
            return fail(id: id, message: "HTTP \(code)")
        }
        do {
            let fm = FileManager.default
            try fm.createDirectory(at: destination, withIntermediateDirectories: true)
            let part = destination.appendingPathComponent("\(id).part")
            let final = fileURL(for: id)
            try? fm.removeItem(at: part)
            try fm.moveItem(at: temporaryFile, to: part)
            try? fm.removeItem(at: final)
            try fm.moveItem(at: part, to: final)
        } catch {
            return fail(id: id, message: "could not store the file: \(error.localizedDescription)")
        }
        lock.lock(); throttles[id] = nil; lock.unlock()
        ledger.markCompleted(id)
        sink?.downloadFinished(id: id)
    }

    func fail(id: String, message: String) {
        bgdlLog.error("failed \(id, privacy: .public): \(message, privacy: .public)")
        lock.lock(); throttles[id] = nil; lock.unlock()
        ledger.markFailed(id, message: message)
        sink?.downloadFailed(id: id, message: message)
    }

    func progress(id: String, written: Int64, expected: Int64) {
        guard expected > 0 else { return }
        let decile = Int(written * 10 / expected)
        lock.lock(); let last = deciles[id] ?? -1; if decile != last { deciles[id] = decile }; lock.unlock()
        if decile != last { bgdlLog.notice("progress \(id, privacy: .public) \(decile * 10, privacy: .public)% (\(written / 1_000_000, privacy: .public) of \(expected / 1_000_000, privacy: .public) MB)") }
        let fraction = min(1, Double(written) / Double(expected))
        lock.lock()
        var throttle = throttles[id] ?? ProgressThrottle()
        let emit = throttle.shouldEmit(fraction, at: now())
        throttles[id] = throttle
        lock.unlock()
        if emit { sink?.downloadProgress(id: id, fraction: fraction) }
    }
}

extension BackgroundDownloader: URLSessionDownloadDelegate {
    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        guard let id = downloadTask.taskDescription else { return }
        finish(id: id, temporaryFile: location, statusCode: (downloadTask.response as? HTTPURLResponse)?.statusCode)
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didWriteData bytesWritten: Int64, totalBytesWritten: Int64, totalBytesExpectedToWrite: Int64) {
        guard let id = downloadTask.taskDescription else { return }
        progress(id: id, written: totalBytesWritten, expected: totalBytesExpectedToWrite)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        guard let error = error, let id = task.taskDescription else { return }
        let message = (error as NSError).code == NSURLErrorCancelled ? "cancelled" : error.localizedDescription
        fail(id: id, message: message)
    }

    func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
        DispatchQueue.main.async {
            self.backgroundCompletionHandler?()
            self.backgroundCompletionHandler = nil
        }
    }
}
