/**
 * Shape of the runtime configuration injected at container startup
 * (window.__CADENCE_CONFIG__, written by deploy/runtime-config.sh from env, or
 * merged from the CadenceConfig Jellyfin plugin at sign-in) — NOT baked into the
 * build. Everything is optional; readers (see runtimeConfig.ts) must tolerate a
 * missing config.js.
 */
export interface RuntimeConfig {
  /** Optional sign-up URL — when set, the sign-in screen shows a "Sign up" link
   * (e.g. an invite/registration page for the server operator's Jellyfin). */
  signupUrl?: string;
  /** Optional default Jellyfin server URL — pre-fills the sign-in Server field
   * so a self-hoster can pin their server without rebuilding the image. The
   * user can still override it; a saved choice takes precedence. */
  serverUrl?: string;
  /** Optional Google Cast receiver application id. When set, casting uses this
   * custom receiver (which renders the visualizer/lyrics/queue on the TV)
   * instead of the default media receiver. Unset → default receiver (audio
   * only). Registered in the Google Cast console; see receiver/README. */
  castReceiverAppId?: string;
  /** Optional default marlin-search (Meilisearch) base URL for faster search.
   * A per-deploy default the user can override in Settings; unset → native
   * Jellyfin search until the user configures a URL themselves. The token is
   * NOT here — it's entered/stored on-device (see marlinStore). */
  marlinUrl?: string;
  /** When true, the serving nginx proxies `/api/search` to the marlin indexer
   * and injects the auth token SERVER-SIDE (see deploy/runtime-config.sh). The
   * client then searches the same-origin `/api/search` with NO token in the
   * browser and no direct indexer exposure — the preferred setup. Web/PWA only
   * (native has no nginx; config.js is absent there, so this stays false). */
  marlinProxy?: boolean;
  /** When true, the CadenceConfig Jellyfin plugin's Lidarr proxy
   * (`/Cadence/Lidarr/*`: signed-in users only, allowlisted endpoints, key kept
   * server-side) is available. Set from the plugin config (pluginConfigStore).
   * Enables the "request missing music" feature on web and native. */
  lidarrProxy?: boolean;
  /** When true, the CadenceConfig Jellyfin plugin exposes the Deezer playlist
   * import endpoint (POST /Cadence/Deezer/Import). Set by the plugin-config fetch
   * (pluginConfigStore); gates the "Import a playlist" screen. */
  deezerImport?: boolean;
  /** When true, that endpoint also accepts Apple Music playlist links. Set by the
   * plugin-config fetch. */
  appleMusicImport?: boolean;
  /** When true, the CadenceConfig Jellyfin plugin bridges to a Storyteller
   * server (`/Cadence/Storyteller/*`): karaoke-style read-along text for
   * audiobooks and a shared listening/reading position. Set by the plugin-config
   * fetch (pluginConfigStore); gates the "Read along" button and the Settings
   * "Storyteller" card. */
  storyteller?: boolean;
  /** When true, the CadenceConfig Jellyfin plugin stores per-user book ratings
   * (`/Cadence/Books/*`). Set by the plugin-config fetch (pluginConfigStore);
   * gates every star-rating control — without the plugin a server has nowhere
   * to keep a rating, so the app shows none. */
  bookRatings?: boolean;
  /** When true, the CadenceConfig Jellyfin plugin stores per-user audiobook
   * bookmarks (`/Cadence/Books/{itemId}/Bookmarks`). Set by the plugin-config
   * fetch (pluginConfigStore); gates the bookmark button, the Bookmarks section
   * on a book's page and the note editor — a server without the plugin has
   * nowhere to keep them, so the app shows none. */
  bookBookmarks?: boolean;
  /** When true, the CadenceConfig Jellyfin plugin serves community book scores
   * (`GET /Cadence/Books/Scores`: each audiobook's average reader rating from
   * Hardcover or Open Library, cached server-side). Set by the plugin-config
   * fetch (pluginConfigStore); gates the score on book rows and pages and the
   * "Top rated" sort. */
  bookScores?: boolean;
  /** When true, the CadenceConfig Jellyfin plugin serves book discovery
   * (`/Cadence/Books/Discover/*`: trending and new audiobooks on Open Library,
   * each marked on/off Cadence). Set by the plugin-config fetch; gates the books
   * half of the Discover tab (and the tab itself on a books-only server). */
  bookDiscover?: boolean;
  /** When true, the plugin can also ADD a book — it has a BookGrab URL
   * (MyAnonamouse search + Transmission download, LAN-only, no key). Set by the
   * plugin-config fetch; gates "Add to Cadence" on book cards. */
  bookGrab?: boolean;
  /** When true, the CadenceConfig Jellyfin plugin collects usage counts
   * (`POST /Cadence/Rum`: allowlisted event NAMES and how often each happened —
   * never ids, titles or user data; see lib/telemetry.ts). Set by the
   * plugin-config fetch from the server's `CADENCE_METRICS_ENABLED`; the client
   * sends nothing unless this is true. Default false. */
  telemetry?: boolean;
  /** When true, the CadenceConfig Jellyfin plugin stores each user's bookshelf
   * (`/Cadence/Books/Shelf`: the books THEY added, as distinct from everything
   * on Cadence). Set by the plugin-config fetch; the Books tab then shows only
   * your bookshelf, with the whole catalog one tap away. Without it the tab
   * lists every audiobook as before. */
  bookShelf?: boolean;
  /** When true, the plugin serves the "From the community" feed for books
   * (`GET /Cadence/Books/Discover/Community`: what this server's readers
   * finished, are reading, rated and shelved). Set by the plugin-config fetch;
   * gates that shelf on Discover books. */
  bookCommunity?: boolean;
}

/** The boolean-valued keys of RuntimeConfig — the set of plugin/deploy feature
 * flags. Derived so it self-maintains as flags are added (see runtimeConfig's
 * configFlag), rather than a hand-kept union that drifts. */
export type BooleanFlag = {
  [K in keyof RuntimeConfig]-?: RuntimeConfig[K] extends boolean | undefined ? K : never;
}[keyof RuntimeConfig];

declare global {
  interface Window {
    __CADENCE_CONFIG__?: RuntimeConfig;
    /** Set by the e2e harness (before app boot) to disable Ionic route/gesture
     * animations, so transitions are instant and deterministic under test. */
    __CADENCE_E2E__?: boolean;
  }
}
