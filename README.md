<p align="center">
  <img src="assets/banner.png" alt="Cadence — your Jellyfin library, like Spotify" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/johnpc/cadence/actions/workflows/ci.yml"><img src="https://github.com/johnpc/cadence/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT" />
</p>

# Cadence

**A Spotify-like music client for your self-hosted Jellyfin server.** Your whole library isn't a
giant scroll list — you discover through **recommendations, search, and playlists**, and build your
own world by adding songs to your **library, playlists, and liked songs**.

Log in with your Jellyfin account and everything is yours: your liked songs, your playlists, your
recommendations — all backed by the Jellyfin server you already run.

## Features

| Feature                                       | Status |
| --------------------------------------------- | ------ |
| Spotify-style shell (Home / Search / Library) | ✅     |
| Light / Dark / System theme                   | ✅     |
| Log in with your Jellyfin account             | ✅     |
| Playback + persistent Now-Playing bar         | ✅     |
| Search (the primary discovery surface)        | ✅     |
| Liked songs                                   | ✅     |
| Playlists (browse, create, add)               | ✅     |
| Home recommendations (recently added, radio)  | ✅     |
| Native iOS (background audio, lock-screen)    | ✅     |
| Read along with Storyteller (karaoke-style)   | ✅     |
| Fuzzy search via Meilisearch                  | ⬜     |

## The vision

Spotify's magic isn't the size of the catalog — it's that you never see the catalog. You see **a few
things worth playing right now**: recommendations tuned to you, a fast search box, and the playlists
and songs you've saved. Cadence brings that shape to the music you already own on Jellyfin.

## Screenshots

### On your phone

<p align="center">
  <img src="assets/screenshots/cadence-01-home.png" alt="Home — recommendations, recently added, and made-for-you mixes" width="30%" />
  <img src="assets/screenshots/cadence-02-now-playing.png" alt="Full-screen player with album art, scrubbing, shuffle and repeat" width="30%" />
  <img src="assets/screenshots/cadence-03-search.png" alt="Search across songs, albums, and artists, or browse by genre" width="30%" />
</p>
<p align="center">
  <img src="assets/screenshots/cadence-04-album.png" alt="Rich album pages with one-tap play, shuffle, and offline downloads" width="30%" />
  <img src="assets/screenshots/cadence-05-library.png" alt="Your library — liked songs, smart mixes, and every playlist" width="30%" />
</p>

### On the big screen

The same app scales to a roomy desktop layout in any web browser.

<p align="center">
  <img src="assets/screenshots/cadence-desktop-01.png" alt="Cadence on desktop — full sidebar, recommendations, and made-for-you mixes" width="80%" />
</p>
<p align="center">
  <img src="assets/screenshots/cadence-desktop-02.png" alt="Rich album pages with a roomy, responsive desktop layout" width="49%" />
  <img src="assets/screenshots/cadence-desktop-03.png" alt="Browse by genre and search across everything you own" width="49%" />
</p>

## Architecture

Cadence is a **static PWA** (Ionic 8 + React 19 + TypeScript, built with Vite, wrapped with
Capacitor for iOS). It has **no backend of its own** — your Jellyfin server _is_ the backend:

- **Jellyfin** handles auth, the library, liked songs (favorites), playlists, streaming, and
  recommendations/radio (instant mixes) — all natively, all per-user.
- The browser talks to Jellyfin **directly** (CORS-enabled), so there's no proxy in the hot path.
- **Search** starts on Jellyfin's native search and later upgrades to **Meilisearch** (via the
  self-hosted `marlin-search` indexer) for fuzzy, typo-tolerant results.

### Where the data comes from

Everything you see is **your Jellyfin server's real data**, read live over its HTTP API. Cadence
stores nothing of its own except your session token and your theme choice (on-device). Liking a song
or creating a playlist writes straight to Jellyfin — so it shows up in every other Jellyfin client
too.

## Self-hosting

Cadence works with **any** Jellyfin server — run it yourself in one command:

```bash
docker run -d -p 8095:80 mrorbitman/cadence:latest
# or, with the compose file in this repo:
docker compose up -d
```

Open **http://localhost:8095**, and on the sign-in screen enter your **Jellyfin server address**
(e.g. `https://jellyfin.example.com`) along with your Jellyfin username and password. The server
address is remembered on that device — the image itself is server-agnostic, so nothing about your
setup is baked in.

### Optional runtime settings

Both are read at **container start** (not baked into the image) — set or change them per deployment
without rebuilding:

- **`JELLYFIN_URL`** — pre-fills the sign-in **Server** field with your Jellyfin URL, so users don't
  have to type it. They can still override it, and a saved choice on the device wins.
- **`SIGNUP_URL`** — shows a _Sign up_ link on the sign-in screen pointing at your own
  registration/invite page.

```bash
docker run -d -p 8095:80 \
  -e JELLYFIN_URL=https://jellyfin.example.com \
  -e SIGNUP_URL=https://your-server.example/signup \
  mrorbitman/cadence:latest
```

Unset → the field is empty / no link.

### Optional plugins & sidecars (better search & recommendations)

Cadence works great against a stock Jellyfin, but a few **optional** server-side add-ons make it
faster and higher-quality. All are opt-in — Cadence detects/uses them when present and falls back
cleanly when they're not.

| Add-on                                                                                | What you get                                                                                                                                                                                                              | Without it                                                                                                                                      |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **[CadenceConfig plugin](https://github.com/johnpc/jellyfin-plugin-cadence-config)**  | Configure Cadence once, in the Jellyfin dashboard, for **every** user (web + native iOS): search/sign-up/cast URLs are pushed to clients at sign-in, and "request music" is proxied with the Lidarr key kept server-side. | Each user configures URLs by hand in Settings, and "request music" is unavailable (it is only ever proxied by the plugin, for signed-in users). |
| **[marlin-search](https://github.com/fredrikburmester/marlin-search)** (Meilisearch)  | Search answers in **one** fast, well-ranked request, scoped to music.                                                                                                                                                     | Jellyfin's native search — several requests per query, weaker substring ranking.                                                                |
| **[CrowdMix plugin](https://github.com/johnpc/jellyfin-plugin-crowdmix)**             | Instant Mix / radio uses real listening-crowd similarity (Last.fm), re-ranked against your library — close to Spotify's "magic."                                                                                          | Jellyfin's native Instant Mix (audio/metadata heuristics), which feels more random.                                                             |
| **[popular-tracks plugin](https://github.com/johnpc/jellyfin-plugin-popular-tracks)** | An artist's **Popular** row is ordered by real Last.fm popularity (e.g. Radiohead → _Creep_ first).                                                                                                                       | Ordered by local `PlayCount` — ~0 on a server nobody scrobbles, so effectively random.                                                          |

Details for each below. The **CadenceConfig plugin is the recommended starting point** — it's the
only add-on that makes the others work on the native iOS app, and it removes all per-device setup.

- **One-stop client config + native support — [jellyfin-plugin-cadence-config](https://github.com/johnpc/jellyfin-plugin-cadence-config).**
  A Jellyfin plugin that hands every Cadence client (web PWA **and** native iOS) its runtime config at
  sign-in: the marlin search URL, sign-up URL, cast receiver id, and whether the Lidarr "request music"
  proxy is available. It also proxies the request calls to Lidarr, **injecting the API key server-side**
  so the write-capable credential never reaches a client, and only for **signed-in** Jellyfin users
  (allowlisted endpoints). It is the only Lidarr path — the web build no longer proxies Lidarr itself. Configure it once in **Dashboard → Plugins →
  CadenceConfig**; every user is auto-configured and no one touches Settings. When it sets a value, the
  matching Settings field becomes read-only ("Set by the server administrator"). This is what makes
  marlin search and requesting music work on the native app at all — native has no nginx to write the
  runtime `config.js`. Install by adding the repo `https://raw.githubusercontent.com/johnpc/jellyfin-plugin-cadence-config/main/manifest.json`
  to Jellyfin's plugin repositories.

- **Faster search — [Meilisearch](https://www.meilisearch.com/) via
  [marlin-search](https://github.com/fredrikburmester/marlin-search).** Jellyfin's native search fans
  out into several requests per query; a marlin-search indexer answers in **one**, with much better
  ranking. Run marlin against your Jellyfin, then in Cadence go to **Settings → Faster search** and
  enter the indexer's **URL + token** (stored on your device — never in the build). Cadence scopes it
  to music and falls back to native search if the indexer is unreachable or an index isn't built yet.
  A per-deploy default URL can also be set at build time via `VITE_MARLIN_URL` (the token still comes
  from Settings).
  - **Recommended for self-hosters — the same-origin proxy (no token in the browser, no public
    indexer).** Instead of exposing marlin and entering a token per device, set `MARLIN_URL` +
    `MARLIN_TOKEN` on the Cadence container (see `deploy/compose.yaml`). The serving nginx then proxies
    same-origin `/api/search` to the indexer and **injects the token server-side**, so the browser
    sends no token and marlin needs no public hostname (it's reached over the LAN from the container).
    Cadence auto-detects this (`marlinProxy`) and uses it with no per-device setup.
- **Better radio / Instant Mix — [jellyfin-plugin-crowdmix](https://github.com/johnpc/jellyfin-plugin-crowdmix).**
  Jellyfin's native Instant Mix (which Cadence uses for "start radio" and endless play) leans on
  audio/metadata heuristics and can feel random. CrowdMix replaces it with real **listening-crowd
  similarity** from Last.fm ("people who played X also played Y"), re-ranked against tracks you own
  and your play history — close to Spotify's radio "magic." **No Cadence setting needed** — install +
  configure the plugin (Last.fm API key) on Jellyfin; it falls back to the native mix for obscure
  seeds so radio never comes up empty.
- **Real "Popular" tracks — [jellyfin-plugin-popular-tracks](https://github.com/johnpc/jellyfin-plugin-popular-tracks).**
  On a self-hosted server nobody scrobbles, so Jellyfin's `PlayCount` is ~0 and an artist's **Popular**
  row is effectively random. This plugin transparently re-orders that one query by real **Last.fm**
  popularity. **No Cadence setting needed** — install + configure the plugin (Last.fm API key) on
  Jellyfin and the artist Popular row just gets the right order (e.g. Radiohead → _Creep_ first).

> Planned/under consideration for further speedups: a caching or aggregation sidecar in front of
> Jellyfin (individual Jellyfin reads over a remote tunnel are the main latency floor) — e.g. a plugin
> exposing page-shaped/aggregated endpoints, or an edge cache for cover art and instant-mix radio.

Notes:

- The image is multi-arch (`linux/amd64` + `linux/arm64`), so it runs on x86 boxes, a Raspberry Pi,
  or an ARM NAS.
- The browser talks to your Jellyfin server **directly**. For remote access, put Cadence behind your
  own HTTPS reverse proxy (Caddy, nginx, Traefik, cloudflared…), and make sure your Jellyfin server
  is reachable from the browser and sends permissive CORS headers.
- Installable as a PWA from the browser once loaded.

## Develop

```bash
npm install
npm run dev            # Vite dev server on :5173
npm run quality        # full gate: lint + format + lines + features + coverage + crap + build
npm run test:e2e       # Gherkin acceptance tests (Playwright + playwright-bdd) against $VITE_JELLYFIN_URL
scripts/e2e-local.sh search   # one acceptance area against a throwaway Jellyfin container (needs Docker)
scripts/e2e-local.sh all      # every area, the way CI runs them
npm run gen:icons      # regenerate app icons from assets/icon*.png
```

The Jellyfin base URL is a build-time constant (`VITE_JELLYFIN_URL`, defaulted in `.env`).

### Acceptance tests run against a hermetic Jellyfin

CI never touches a real server. Each acceptance area starts its own `jellyfin/jellyfin` container
(`scripts/e2e-jellyfin.sh up`), renders a small fixture library inside it with the bundled
jellyfin-ffmpeg (`scripts/e2e-fixtures.sh`: six albums, a two-disc "Rent", "love" songs and a
"Lovelight Parade" artist, Pop/Rock/Indie genres, two multi-part audiobooks), finishes the setup
wizard, scans, and creates one `cadence-e2e-<area>` user per area — about fifteen seconds. The
fixtures are deterministic, so a red scenario is a bug in the test, the app, or the fixtures, never
"the server was slow today". One opt-in job (`smoke-live`) runs the smoke area against a public
demo server when its secrets are configured; it skips with a notice otherwise.

## Read along with Storyteller

Audiobooks can show the book's text while they play, with the sentence being narrated highlighted
and kept in view — tap any sentence to jump the audio there. Listening in Cadence and reading in
Storyteller share one position, so a chapter read on the couch resumes in your ears on the walk.

How it works: a self-hosted [Storyteller](https://gitlab.com/storyteller-platform/storyteller)
aligns each ebook to its audiobook. The **CadenceConfig Jellyfin plugin** bridges to it (`/Cadence/
Storyteller/*`): it holds your Storyteller token server-side, matches each Jellyfin audiobook to its
Storyteller book, serves the sentence timeline + chapter text, and syncs positions both ways. Cadence
only talks to the plugin. **There is nothing to set up in the app.** The server maintainer configures
Storyteller once in the plugin dashboard — the Storyteller URL plus a Storyteller admin account — and
every Jellyfin user just works: a Storyteller account is created for a user the first time they open
a book (or the maintainer maps a user to an existing Storyteller account). The player's **Read along**
button appears for audiobooks whenever the server has the bridge.

In CI there is no Storyteller: the `readalong` acceptance area fakes the plugin's bridge with
Playwright route handlers built from the hermetic fixture book (real part ids and durations from
the e2e Jellyfin), so the highlighting, tap-to-seek and sanitization are exercised against real
audio with a deterministic timeline.

## Testing policy: no ignored failures

Every test in this repo is a gate, and a failing gate is a bug to fix, not a signal to retry.
There are no Playwright retries, no CI retry wrappers, no re-run-until-green, no parallelism caps
to "calm the server", and no helper scripts that swallow errors. When something in the
environment breaks (a Docker pull failure, a Jellyfin API change), the pipeline fails fast
with the real error and the environment gets fixed. If you find yourself wanting to re-run a red
job, read the report instead — the failure is telling you something. Details and the case study
that led to this rule are in `CLAUDE.md` ("No ignored failures").

## Diagnostics & telemetry (opt-in)

Cadence can capture a **structured, on-device log** of playback events (track load,
play/pause — including unexpected pauses, buffering stalls, rejected `play()`
calls, audio-session re-asserts + interruptions on iOS, stream errors). It's **off
by default**; enable it under **Settings → Diagnostics**. Captured events are
viewable there and **Copy**-able to share — nothing leaves the device unless you
turn on the separate **Upload diagnostics** toggle.

Logs come from **both** layers: the JS player (`platform: web`, or `ios` inside the
Capacitor app) and the iOS native audio session (via `window.__cadenceNativeLog`,
tagged `source: ios`) — so a native interruption and the web player's reaction sit
in one timeline.

When **Upload** is on, batches POST to a small serverless backend (API Gateway →
Lambda → S3), attributed by a random, anonymous per-install id + per-launch session
id. No account, no personal data. The ingest URL + a non-secret throttling key are
baked in at build time (`VITE_DIAGNOSTICS_URL` / `VITE_DIAGNOSTICS_KEY`, injected in
CI); the configured URL is shown in Settings so you can confirm it's present.

- **Backend infra:** the private [`johnpc/cadence-logs`](https://github.com/johnpc/cadence-logs) repo (CDK).
- **Region:** `us-west-2`. **Retention:** objects auto-expire after 90 days.
- **Storage layout:** one NDJSON object per batch, keyed
  `device/<deviceId>/<YYYY-MM-DD>/<receivedAt>-<sessionId>.json`.

### Telemetry (opt-in usage counts)

Separate from diagnostics, and **off unless the server turns it on**: when the
[CadenceConfig plugin](https://github.com/johnpc/jellyfin-plugin-cadence-config) runs with
`CADENCE_METRICS_ENABLED=true`, its `GET /Cadence/Config` answers `"Telemetry": true` and the app
starts counting a fixed set of **event names** — `app_launched`, `play_started`, `play_error`,
`search`, `download_started`, `download_completed`, `request_music`, `request_book`,
`offline_entered`, `cast_started`, `read_along_opened` — and posts them as one batch
(`POST /Cadence/Rum`, `{ "events": [{ "name": "search", "count": 3 }] }`) once a minute and when the
app goes to the background. That is the whole payload: **names and counts, nothing else** — no
item ids, no titles, no search terms, no device or user identifiers beyond the Jellyfin session the
request is made with. The server turns the counts into `cadence_client_events_total` for its own
Prometheus/Grafana. Without the plugin, or with metrics disabled, the app sends nothing and
installs no timer (`src/lib/telemetry.ts`, `src/lib/rum.ts`). A batch that fails to send is never
retried early; its counts wait for the next scheduled flush.

### Reading the logs (maintainers)

```bash
export AWS_PROFILE=personal AWS_REGION=us-west-2
B=$(aws cloudformation describe-stacks --stack-name CadenceLogsStack \
  --query "Stacks[0].Outputs[?OutputKey=='BucketName'].OutputValue" --output text)

aws s3 ls s3://$B/device/                              # which installs reported
aws s3 ls s3://$B/device/<deviceId>/ --recursive       # everything a device sent
aws s3 cp s3://$B/device/<deviceId>/2026-07-15/ ./logs/ --recursive
cat ./logs/*.json | jq -c 'select(.category=="pause")' # e.g. every pause event
cat ./logs/*.json | jq -c 'select(.platform=="ios")'   # native-side records
```

Each line is a fully-enriched record: `deviceId, sessionId, appVersion, platform,
receivedAt, ts, category, message, fields`. Deploy/update the backend with
`cd ~/repo/cadence-logs && npm run deploy`; rotate/read the ingest key from
API Gateway (`aws apigateway get-api-key --api-key <id> --include-value`).

### From a device report to a fix (worked example)

An upload is only useful if it reaches a **test**. The 2026-11-30 "pressed play on a
book, nothing happened" report is the model:

1. **Read the timeline, not single lines.** Sort a day's batches by `ts` and print
   `category`/`message`/`fields` together — the bug was visible only as a sequence:
   `pause` (85 min earlier) → `error code 3` → `play-rejected ×7` → nothing.
2. **Name the state the sequence implies.** Here: the element was spent, yet
   `play()` was still being called on it. That became
   [`PlaybackHealth`](src/features/player/engine/types.ts) — an explicit state, not
   a comment.
3. **Reproduce it in the engine's own test** on `FakeAudio` (`playability: 'dead'`
   models an element whose `play()` never answers and fires nothing) — a unit test
   that fails before the fix, in plain Node, with no device.
4. **Then** fix it, and add the Gherkin that proves recovery in a real browser.

Keep device ids out of commits, PRs and issues: quote the timeline, not the
reporter.
