#!/usr/bin/env bash
# iOS download smoke: in the simulator, does a book download run through the
# NATIVE background URLSession and land in place?
#
#   scripts/ios-download-smoke.sh            # build web + app, run the check
#   scripts/ios-download-smoke.sh cleanup    # remove this run's simulator + container
#   SMOKE_WEB_BUILD=0 scripts/ios-download-smoke.sh   # reuse ios/App/App/public
#
# Like ios-launch-smoke.sh it seeds the session into Capacitor Preferences and
# points the app at a hermetic Jellyfin through the recording proxy. An XCUITest
# (ios/App/AppUITests) then taps Books → first book → "…" → Download and waits
# for "Remove download". PASS needs, on top of the test passing:
#   1. the book's audio files under <app container>/Documents/downloads/*.audio,
#      each non-empty (where the Filesystem blob store reads them),
#   2. the proxy to have served those /Audio/<id>/universal requests with 200 —
#      from the native session (no web Authorization header → no DeviceId).
# A screen recording, screenshots (in the xcresult) and the request log land in
# $SMOKE_OUT either way. Needs: npm ci, pod install, ruby add_ui_test_target.rb,
# Docker, Xcode with an iOS runtime.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
BUNDLE_ID=com.johncorser.cadence
DEVICE_TYPE="${SMOKE_DEVICE_TYPE:-iPhone 17 Pro}"
CONFIGURATION="${SMOKE_CONFIGURATION:-Debug}"
OUT="${SMOKE_OUT:-$ROOT/ios-download-smoke-output}"
DERIVED="${SMOKE_DERIVED_DATA:-$OUT/DerivedData}"
RUN_TAG="${SMOKE_RUN_TAG:-${GITHUB_RUN_ID:-local}-${GITHUB_RUN_ATTEMPT:-$$}}"
export E2E_JELLYFIN_NAME="${E2E_JELLYFIN_NAME:-cadence-dlsmoke-$RUN_TAG}"
SIM_NAME="cadence-dlsmoke-$RUN_TAG"
SIM_USER=cadence-e2e-ios-sim
PASSWORD="${TEST_PASSWORD:-cadence-e2e-pass}"
SMOKE_DEVICE_ID="cadence-ios-dlsmoke-$RUN_TAG"

if [ "${1:-}" = "cleanup" ]; then
  for udid in $(xcrun simctl list devices | sed -n "s/^ *$SIM_NAME (\([0-9A-F-]*\)).*/\1/p"); do
    xcrun simctl shutdown "$udid" >/dev/null 2>&1 || true
    xcrun simctl delete "$udid" && echo "ios-dlsmoke: deleted simulator $udid"
  done
  exec bash "$ROOT/scripts/e2e-jellyfin.sh" down
fi

free_port() { python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])'; }
export E2E_JELLYFIN_PORT="${E2E_JELLYFIN_PORT:-$(free_port)}"
PROXY_PORT="$(free_port)"
JF_URL="http://127.0.0.1:$E2E_JELLYFIN_PORT"
APP_URL="http://127.0.0.1:$PROXY_PORT"
mkdir -p "$OUT"
rm -rf "$OUT/ui.xcresult" "$OUT/download.mov" "$OUT/requests.jsonl"
REQUESTS="$OUT/requests.jsonl"
UDID="" PROXY_PID="" REC_PID=""
say() { echo "ios-dlsmoke: $*"; }
cleanup() {
  local rc=$?
  set +e
  [ -n "$REC_PID" ] && { kill -INT "$REC_PID" 2>/dev/null; wait "$REC_PID" 2>/dev/null; }
  [ -n "$PROXY_PID" ] && { kill "$PROXY_PID" 2>/dev/null; wait "$PROXY_PID" 2>/dev/null; }
  if [ -n "$UDID" ]; then
    xcrun simctl shutdown "$UDID" >/dev/null 2>&1
    xcrun simctl delete "$UDID" >/dev/null 2>&1
  fi
  bash "$ROOT/scripts/e2e-jellyfin.sh" down
  exit "$rc"
}
trap cleanup EXIT
fail() {
  echo "ios-dlsmoke: FAIL — $*" >&2
  [ -s "$REQUESTS" ] && { echo "---- requests the app made ----" >&2; cut -c1-200 "$REQUESTS" >&2; }
  exit 1
}

# ---- 1. Build (app + UI test bundle) -----------------------------------------
if [ "${SMOKE_WEB_BUILD:-1}" = "1" ]; then
  say "building the web bundle"
  npm run build >"$OUT/web-build.log" 2>&1 || { tail -40 "$OUT/web-build.log" >&2; fail "web build failed"; }
  npx cap sync ios >>"$OUT/web-build.log" 2>&1 || { tail -40 "$OUT/web-build.log" >&2; fail "cap sync failed"; }
fi
[ -f ios/App/App/public/index.html ] || fail "no web bundle in ios/App/App/public"
[ -d ios/App/Pods ] || fail "no ios/App/Pods — run (cd ios/App && pod install)"
grep -q AppUITests ios/App/App.xcodeproj/project.pbxproj || fail "no AppUITests target — run (cd ios/App && ruby add_ui_test_target.rb)"
say "building the app + UI tests for the simulator ($CONFIGURATION)"
xcodebuild -workspace ios/App/App.xcworkspace -scheme AppUITests -configuration "$CONFIGURATION" \
  -destination "platform=iOS Simulator,name=$DEVICE_TYPE" -derivedDataPath "$DERIVED" \
  CODE_SIGNING_ALLOWED=NO ENABLE_DEBUG_DYLIB=NO build-for-testing >"$OUT/xcodebuild.log" 2>&1 \
  || { grep -E "error:|BUILD FAILED" "$OUT/xcodebuild.log" | head -30 >&2; fail "xcodebuild failed (log: $OUT/xcodebuild.log)"; }
APP="$DERIVED/Build/Products/$CONFIGURATION-iphonesimulator/App.app"
[ -d "$APP" ] || fail "built app not found at $APP"

# ---- 2. Hermetic Jellyfin + proxy ------------------------------------------
say "starting the hermetic Jellyfin ($E2E_JELLYFIN_NAME on :$E2E_JELLYFIN_PORT)"
bash scripts/e2e-jellyfin.sh up >"$OUT/jellyfin-up.log" 2>&1 || { tail -30 "$OUT/jellyfin-up.log" >&2; fail "e2e-jellyfin up failed"; }
ADMIN_KEY=$(sed -n 's/^JELLYFIN_ADMIN_KEY=//p' "$OUT/jellyfin-up.log" | tail -1)
[ -n "$ADMIN_KEY" ] || fail "e2e-jellyfin printed no JELLYFIN_ADMIN_KEY"
VITE_JELLYFIN_URL="$JF_URL" JELLYFIN_ADMIN_KEY="$ADMIN_KEY" USERNAME_OVERRIDE="$SIM_USER" AREA=ios-sim \
  TEST_PASSWORD="$PASSWORD" bash scripts/ensure-e2e-users.sh
VITE_JELLYFIN_URL="$JF_URL" TEST_USERNAME="$SIM_USER" TEST_PASSWORD="$PASSWORD" bash scripts/seed-e2e-user.sh
CLIENT="MediaBrowser Client=\"Cadence\", Device=\"ios-dlsmoke\", DeviceId=\"$SMOKE_DEVICE_ID\", Version=\"1\""
AUTH=$(curl -sS --fail-with-body --max-time 30 -X POST "$JF_URL/Users/AuthenticateByName" \
  -H 'Content-Type: application/json' -H "Authorization: $CLIENT" \
  -d "{\"Username\":\"$SIM_USER\",\"Pw\":\"$PASSWORD\"}") || fail "sign-in as $SIM_USER failed: $AUTH"
SESSION=$(printf '%s' "$AUTH" | python3 -c 'import sys,json; a=json.load(sys.stdin); u=a["User"]; print(json.dumps({"token":a["AccessToken"],"userId":u["Id"],"username":u["Name"],"isAdmin":bool(u["Policy"]["IsAdministrator"])}))')
say "starting the recording proxy on :$PROXY_PORT → $JF_URL"
python3 scripts/ios-smoke-proxy.py "$PROXY_PORT" "$JF_URL" "$REQUESTS" &
PROXY_PID=$!
for _ in $(seq 1 50); do curl -sf --max-time 2 "$APP_URL/System/Info/Public" >/dev/null && break; sleep 0.2; done
curl -sf --max-time 5 "$APP_URL/System/Info/Public" >/dev/null || fail "proxy never answered on $APP_URL"
: >"$REQUESTS"

# ---- 3. Simulator: install, seed the session, record -------------------------
say "creating simulator $SIM_NAME ($DEVICE_TYPE)"
UDID=$(xcrun simctl create "$SIM_NAME" "$DEVICE_TYPE") || fail "simctl create failed"
xcrun simctl boot "$UDID"
xcrun simctl bootstatus "$UDID" -b >/dev/null || fail "simulator never finished booting"
xcrun simctl install "$UDID" "$APP" || fail "simctl install failed"
prefs() { xcrun simctl spawn "$UDID" defaults write "$BUNDLE_ID" "CapacitorStorage.$1" -string "$2"; }
prefs cadence.session "$SESSION"
prefs cadence.device-id "$SMOKE_DEVICE_ID"
prefs cadence.server-url "$APP_URL"
xcrun simctl io "$UDID" recordVideo --codec h264 "$OUT/download.mov" >/dev/null 2>&1 &
REC_PID=$!

# ---- 4. Drive the app through the UI test ------------------------------------
say "running the UI test (Books → first book → Download → wait for 'Remove download')"
set +e
xcodebuild -workspace ios/App/App.xcworkspace -scheme AppUITests -configuration "$CONFIGURATION" \
  -destination "id=$UDID" -derivedDataPath "$DERIVED" -resultBundlePath "$OUT/ui.xcresult" \
  CODE_SIGNING_ALLOWED=NO test-without-building >"$OUT/uitest.log" 2>&1
UI_RC=$?
set -e
kill -INT "$REC_PID" 2>/dev/null; wait "$REC_PID" 2>/dev/null || true; REC_PID=""
grep -E "Test Case .*(passed|failed)|error:" "$OUT/uitest.log" | tail -5
[ "$UI_RC" -eq 0 ] || fail "the UI test failed (log: $OUT/uitest.log, results: $OUT/ui.xcresult)"

# ---- 5. Evidence: files in place + native audio requests ---------------------
CONTAINER=$(xcrun simctl get_app_container "$UDID" "$BUNDLE_ID" data) || fail "no app container"
FILES=$(find "$CONTAINER/Documents/downloads" -name '*.audio' -size +0 2>/dev/null | wc -l | tr -d ' ')
PARTS=$(find "$CONTAINER/Documents/downloads" -name '*.part' 2>/dev/null | wc -l | tr -d ' ')
say "$FILES audio file(s) in Documents/downloads ($PARTS .part left over)"
[ "$FILES" -ge 1 ] || fail "no audio file landed in $CONTAINER/Documents/downloads"
[ "$PARTS" -eq 0 ] || fail "partial files left behind"
AUDIO=$(python3 - "$REQUESTS" <<'PY'
import json, sys
reqs = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
audio = [r for r in reqs if r["method"] == "GET" and r["path"].startswith("/Audio/") and r["status"] == 200]
native = [r for r in audio if not r.get("device")]
print(f"{len(audio)} audio GETs served 200, {len(native)} without a web DeviceId (native session)")
sys.exit(0 if native else 1)
PY
) || fail "the proxy saw no audio request from the native session: $AUDIO"
say "$AUDIO"
ls -la "$CONTAINER/Documents/downloads" | sed 's/^/  /'
say "PASS — the book downloaded through the background URLSession into place (recording: $OUT/download.mov, screenshots in $OUT/ui.xcresult)"
