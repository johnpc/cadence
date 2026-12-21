import Foundation
import os

private let sourceLog = Logger(subsystem: "com.johncorser.cadence", category: "audio")

/// Turns the `src` the web hands the native engine into a URL AVPlayer can open.
///
/// Streams pass through. A download lives at `Documents/downloads/<id>.audio`
/// (filesystemBlobStore.ts) and reaches the web as
/// `capacitor://localhost/_capacitor_file_/<path>`. The WKWebView sniffed the
/// bytes, but AVFoundation decides a LOCAL file's container from its path
/// extension and refuses an unknown one ("Cannot Open") — so the download is
/// hard-linked under a name carrying the extension its first bytes say it is,
/// and that link is what AVPlayer opens. No copy: a link shares the file's bytes.
enum NativeAudioSource {
    static let capacitorFilePrefix = "/_capacitor_file_"

    /// Extensions AVFoundation already understands as-is.
    static let knownExtensions: Set<String> = [
        "mp3", "m4a", "m4b", "mp4", "aac", "flac", "wav", "aif", "aiff", "caf", "ogg", "opus", "ts",
    ]

    /// The container a file is, from its first bytes; nil when unrecognised.
    static func sniff(_ header: Data) -> String? {
        let b = [UInt8](header.prefix(12))
        guard b.count >= 4 else { return nil }
        if b.starts(with: [0x66, 0x4C, 0x61, 0x43]) { return "flac" } // fLaC
        if b.starts(with: [0x49, 0x44, 0x33]) { return "mp3" } // ID3 tag ahead of the frames
        if b[0] == 0xFF, b[1] & 0xE0 == 0xE0 { return "mp3" } // bare MPEG frame sync
        if b.starts(with: [0x4F, 0x67, 0x67, 0x53]) { return "ogg" } // OggS
        if b.starts(with: [0x52, 0x49, 0x46, 0x46]) { return "wav" } // RIFF
        if b.count >= 8, Array(b[4..<8]) == [0x66, 0x74, 0x79, 0x70] { return "m4a" } // ....ftyp
        if b[0] == 0x47 { return "ts" } // MPEG-TS sync byte (Jellyfin's transcode container)
        return nil
    }

    static var defaultLinkDir: URL {
        FileManager.default.temporaryDirectory.appendingPathComponent("native-audio", isDirectory: true)
    }

    /// The URL to hand AVPlayer for `src`, or nil when `src` is not a URL at all.
    static func resolve(_ src: String, linkDir: URL = defaultLinkDir) -> URL? {
        guard let url = URL(string: src) else { return nil }
        guard url.scheme == "capacitor", url.path.hasPrefix(capacitorFilePrefix + "/") else { return url }
        let file = URL(fileURLWithPath: String(url.path.dropFirst(capacitorFilePrefix.count)))
        return playable(file, linkDir: linkDir)
    }

    /// `file` itself when its extension is already known, else a hard link (or,
    /// failing that, a symlink) named `<basename>.<sniffed>` under `linkDir`. A
    /// link left from an earlier copy of the same download is replaced.
    static func playable(_ file: URL, linkDir: URL) -> URL {
        if knownExtensions.contains(file.pathExtension.lowercased()) { return file }
        guard let handle = try? FileHandle(forReadingFrom: file) else { return file }
        let header = handle.readData(ofLength: 12)
        try? handle.close()
        guard let ext = sniff(header) else { return file }
        let fm = FileManager.default
        try? fm.createDirectory(at: linkDir, withIntermediateDirectories: true)
        let link = linkDir
            .appendingPathComponent(file.deletingPathExtension().lastPathComponent)
            .appendingPathExtension(ext)
        if fm.fileExists(atPath: link.path) {
            if sameFile(link, file) { return link }
            try? fm.removeItem(at: link)
        }
        do { try fm.linkItem(at: file, to: link); return link } catch {
            do { try fm.createSymbolicLink(at: link, withDestinationURL: file); return link } catch {
                sourceLog.error("could not link \(file.lastPathComponent, privacy: .public): \(error.localizedDescription, privacy: .public)")
                return file
            }
        }
    }

    /// Same inode: the link still points at the bytes on disk today.
    private static func sameFile(_ a: URL, _ b: URL) -> Bool {
        let fm = FileManager.default
        guard let ia = (try? fm.attributesOfItem(atPath: a.path))?[.systemFileNumber] as? Int,
              let ib = (try? fm.attributesOfItem(atPath: b.path))?[.systemFileNumber] as? Int
        else { return false }
        return ia == ib
    }
}
