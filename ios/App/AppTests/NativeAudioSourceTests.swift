import AVFoundation
import XCTest

final class NativeAudioSourceTests: XCTestCase {
    private var dir: URL!

    override func setUpWithError() throws {
        dir = FileManager.default.temporaryDirectory.appendingPathComponent("nas-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws {
        try? FileManager.default.removeItem(at: dir)
    }

    // MARK: sniff

    func testSniffRecognisesTheContainersJellyfinServes() {
        XCTAssertEqual(NativeAudioSource.sniff(Data("fLaC\0\0\0\"".utf8)), "flac")
        XCTAssertEqual(NativeAudioSource.sniff(Data("ID3\u{03}\0\0\0\u{07}".utf8)), "mp3")
        XCTAssertEqual(NativeAudioSource.sniff(Data([0xFF, 0xFB, 0x90, 0x64])), "mp3")
        XCTAssertEqual(NativeAudioSource.sniff(Data("OggS\0\u{02}\0\0".utf8)), "ogg")
        XCTAssertEqual(NativeAudioSource.sniff(Data("RIFF\u{24}\0\0\0WAVE".utf8)), "wav")
        XCTAssertEqual(NativeAudioSource.sniff(Data([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4D, 0x34, 0x41, 0x20])), "m4a")
        XCTAssertEqual(NativeAudioSource.sniff(Data([0x47, 0x40, 0x11, 0x10])), "ts")
        XCTAssertNil(NativeAudioSource.sniff(Data("nope".utf8)))
        XCTAssertNil(NativeAudioSource.sniff(Data([0x47])), "too short to judge")
    }

    // MARK: resolve

    func testStreamsPassThrough() {
        let url = NativeAudioSource.resolve("https://jf.example/Audio/abc/universal?ApiKey=x", linkDir: dir)
        XCTAssertEqual(url?.absoluteString, "https://jf.example/Audio/abc/universal?ApiKey=x")
        XCTAssertNil(NativeAudioSource.resolve("", linkDir: dir))
    }

    func testADownloadIsLinkedUnderItsRealExtension() throws {
        let file = dir.appendingPathComponent("abc123.audio")
        try wav(seconds: 0.2).write(to: file)
        let src = "capacitor://localhost/_capacitor_file_" + file.path
        let url = try XCTUnwrap(NativeAudioSource.resolve(src, linkDir: dir.appendingPathComponent("links")))
        XCTAssertEqual(url.pathExtension, "wav")
        XCTAssertEqual(url.deletingPathExtension().lastPathComponent, "abc123")
        XCTAssertEqual(try Data(contentsOf: url), try Data(contentsOf: file))
        // Same answer again, no churn: the existing link is reused.
        XCTAssertEqual(NativeAudioSource.resolve(src, linkDir: dir.appendingPathComponent("links")), url)
    }

    func testAReDownloadReplacesTheStaleLink() throws {
        let file = dir.appendingPathComponent("abc123.audio")
        let links = dir.appendingPathComponent("links")
        try wav(seconds: 0.1).write(to: file)
        let src = "capacitor://localhost/_capacitor_file_" + file.path
        let first = try XCTUnwrap(NativeAudioSource.resolve(src, linkDir: links))
        // The downloads store deletes and rewrites (a new inode) on re-download.
        try FileManager.default.removeItem(at: file)
        try wav(seconds: 0.3).write(to: file)
        let second = try XCTUnwrap(NativeAudioSource.resolve(src, linkDir: links))
        XCTAssertEqual(first, second)
        XCTAssertEqual(try Data(contentsOf: second).count, wav(seconds: 0.3).count)
    }

    func testAFileWithAKnownExtensionIsUsedAsIs() throws {
        let file = dir.appendingPathComponent("book.m4b")
        try Data([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70]).write(to: file)
        let url = NativeAudioSource.resolve("capacitor://localhost/_capacitor_file_" + file.path, linkDir: dir)
        XCTAssertEqual(url, file)
    }

    /// The reason this module exists: AVFoundation will not open the `.audio`
    /// file, and does open the link.
    func testAVFoundationOpensTheLinkNotTheRawDownload() async throws {
        let file = dir.appendingPathComponent("abc123.audio")
        try wav(seconds: 0.2).write(to: file)
        let raw = try await AVURLAsset(url: file).load(.isPlayable)
        XCTAssertFalse(raw, "if this starts passing, the link indirection is no longer needed")
        let link = try XCTUnwrap(NativeAudioSource.playable(file, linkDir: dir.appendingPathComponent("links")))
        let linked = try await AVURLAsset(url: link).load(.isPlayable)
        XCTAssertTrue(linked)
    }

    /// A valid 8 kHz 16-bit mono PCM WAV of silence.
    private func wav(seconds: Double) -> Data {
        let rate: UInt32 = 8000
        let frames = UInt32(Double(rate) * seconds)
        let dataSize = frames * 2
        var d = Data()
        func u32(_ v: UInt32) { var x = v.littleEndian; d.append(Data(bytes: &x, count: 4)) }
        func u16(_ v: UInt16) { var x = v.littleEndian; d.append(Data(bytes: &x, count: 2)) }
        d.append(Data("RIFF".utf8)); u32(36 + dataSize); d.append(Data("WAVE".utf8))
        d.append(Data("fmt ".utf8)); u32(16); u16(1); u16(1); u32(rate); u32(rate * 2); u16(2); u16(16)
        d.append(Data("data".utf8)); u32(dataSize)
        d.append(Data(count: Int(dataSize)))
        return d
    }
}
