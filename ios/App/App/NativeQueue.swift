import Foundation

/// One track the web player handed native, so native can keep playing — and
/// keep the lock screen and Jellyfin reporting honest — while the web process
/// is suspended. Mirrors the shape pushed by `nativeQueueSync.ts`.
struct NativeTrack: Equatable, Decodable {
    let id: String
    let src: String
    let title: String
    let artist: String
    let album: String
    let artUrl: String?
    let duration: Double?
    let audiobook: Bool
}

/// A short, linear window of the web player's queue around the current track
/// (the web already applied shuffle/repeat to its order). Pure, so the
/// advance rules are unit-tested without AVFoundation.
struct NativeQueue: Equatable {
    var items: [NativeTrack]
    var index: Int

    static let empty = NativeQueue(items: [], index: 0)

    var current: NativeTrack? { items.indices.contains(index) ? items[index] : nil }
    var next: NativeTrack? { items.indices.contains(index + 1) ? items[index + 1] : nil }
    var previous: NativeTrack? { items.indices.contains(index - 1) ? items[index - 1] : nil }

    /// Move to the next track; nil when the window has nothing further.
    mutating func advance() -> NativeTrack? {
        guard next != nil else { return nil }
        index += 1
        return current
    }

    mutating func back() -> NativeTrack? {
        guard previous != nil else { return nil }
        index -= 1
        return current
    }

    /// Re-point at the track with this id if it is in the window.
    @discardableResult
    mutating func select(id: String) -> Bool {
        guard let i = items.firstIndex(where: { $0.id == id }) else { return false }
        index = i
        return true
    }

    /// Re-point at the track with this src (the web mirror hands native a src,
    /// not an id — see nativeAudio.ts).
    @discardableResult
    mutating func select(src: String) -> Bool {
        guard let i = items.firstIndex(where: { $0.src == src }) else { return false }
        index = i
        return true
    }

    /// Decode the JSON the web pushes: {"items":[…],"index":n}.
    static func decode(_ json: Any?) -> NativeQueue? {
        guard let json = json, JSONSerialization.isValidJSONObject(json),
              let data = try? JSONSerialization.data(withJSONObject: json) else { return nil }
        struct Payload: Decodable { let items: [NativeTrack]; let index: Int }
        guard let p = try? JSONDecoder().decode(Payload.self, from: data) else { return nil }
        return NativeQueue(items: p.items, index: max(0, min(p.index, max(0, p.items.count - 1))))
    }
}
