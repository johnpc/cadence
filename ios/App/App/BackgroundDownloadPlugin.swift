import Capacitor
import Foundation

/// JS: `BackgroundDownload` (src/features/downloads/nativeDownloader.ts). Hands a
/// track's download to the background URLSession (BackgroundDownloads.swift) and
/// reports back with events: `progress {id, fraction}`, `finished {id}`,
/// `failed {id, message}`. `pending()` lists what is still running and what
/// finished or failed while the web layer was away, until it `ack`s each id.
@objc(BackgroundDownloadPlugin)
public class BackgroundDownloadPlugin: CAPPlugin, CAPBridgedPlugin, DownloadEventSink {
    public let identifier = "BackgroundDownloadPlugin"
    public let jsName = "BackgroundDownload"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pending", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ack", returnType: CAPPluginReturnPromise),
    ]

    private let downloader = BackgroundDownloader.shared

    public override func load() {
        downloader.sink = self
    }

    @objc func start(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), !id.isEmpty else { return call.reject("id is required") }
        guard let raw = call.getString("url"), let url = URL(string: raw) else { return call.reject("url is required") }
        downloader.start(id: id, url: url) { call.resolve() }
    }

    @objc func cancel(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else { return call.reject("id is required") }
        downloader.cancel(id: id) { call.resolve() }
    }

    @objc func pending(_ call: CAPPluginCall) {
        downloader.activeIds { active in
            let failed = self.downloader.ledger.failed.map { ["id": $0.key, "message": $0.value] }
            call.resolve([
                "active": active,
                "completed": self.downloader.ledger.completed,
                "failed": failed,
            ])
        }
    }

    @objc func ack(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else { return call.reject("id is required") }
        downloader.ledger.ack(id)
        call.resolve()
    }

    // MARK: DownloadEventSink → JS events

    func downloadProgress(id: String, fraction: Double) {
        notifyListeners("progress", data: ["id": id, "fraction": fraction])
    }

    func downloadFinished(id: String) {
        // Retained until the web layer listens — it may be mid-launch.
        notifyListeners("finished", data: ["id": id], retainUntilConsumed: true)
    }

    func downloadFailed(id: String, message: String) {
        notifyListeners("failed", data: ["id": id, "message": message], retainUntilConsumed: true)
    }
}
