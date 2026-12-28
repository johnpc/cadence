#!/usr/bin/env bash
# Simulator check of the iOS native audio engine (NativeAudioPlugin.swift), run as
# the ios-launch-smoke.sh after-hook:
#
#   SMOKE_AFTER_HOOK=scripts/ios-native-audio-sim.sh scripts/ios-launch-smoke.sh
#
# With the app booted against the hermetic Jellyfin through the recording proxy:
#   1. relaunch with CADENCE_SIM_AUTOPLAY=1 (the simulator build turns it into the
#      cadence://play request) → the liked songs play through the native AVPlayer;
#      screenshot the Now-Playing bar;
#   2. the proxy must see POST /Sessions/Playing from the app's DeviceId — that is
#      the NATIVE reporter (the web one stands down on iOS);
#   3. send the app to the background (open Settings), wait past the fixture
#      songs' length, bring it back → native advanced on its own: more than one
#      Start, a Stopped, Progress reports; screenshot again (the web re-synced);
#   4. the in-app controls: AppUITests (XCUITest) taps the Now Playing bar's Next,
#      then the full player's Next / Previous / Pause / Play on the real app, and
#      the proxy must show a distinct Start report per track the taps reached.
# The simulator cannot show a lock screen; the real-device rig covers that.
set -euo pipefail
say() { echo "native-audio-sim: $*"; }
WAIT_BG="${NATIVE_SIM_BACKGROUND_SECS:-75}"   # fixture songs run 62 s+: one auto-advance

# The seeded user likes ONE song; cadence://play plays liked songs, so like a few
# more (through the proxy, as the app would) to give native something to advance to.
TOKEN=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["token"])' "$SESSION")
AUTH="MediaBrowser Client=\"Cadence\", Device=\"ios-smoke\", DeviceId=\"$SMOKE_DEVICE_ID\", Version=\"1\", Token=\"$TOKEN\""
IDS=$(curl -s --max-time 30 "$JF_URL/Items?IncludeItemTypes=Audio&Recursive=true&Limit=4&SortBy=SortName&userId=$USER_ID" \
  -H "Authorization: $AUTH" -H "X-Emby-Authorization: $AUTH" \
  | python3 -c 'import json,sys; print(" ".join(i["Id"] for i in json.load(sys.stdin).get("Items", [])))' 2>/dev/null)
for id in $IDS; do
  curl -s -o /dev/null --max-time 30 -X POST "$JF_URL/Users/$USER_ID/FavoriteItems/$id" -H "Authorization: $AUTH" -H "X-Emby-Authorization: $AUTH"
done
LIKED=$(curl -s --max-time 30 "$JF_URL/Items?IncludeItemTypes=Audio&Recursive=true&Filters=IsFavorite&userId=$USER_ID" \
  -H "Authorization: $AUTH" -H "X-Emby-Authorization: $AUTH" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("TotalRecordCount", 0))' 2>/dev/null)
say "sim user now has $LIKED liked songs"
[ "${LIKED:-0}" -ge 2 ] || { say "FAIL — could not like fixture songs for the sim user"; exit 1; }

# `simctl openurl cadence://play` stops at an "Open in Cadence?" sheet, so the
# simulator build takes the request from its launch environment instead
# (MainViewController → window.__cadenceSimulator.autoplay → useWidgetDeepLink).
SIMCTL_CHILD_CADENCE_SIM_AUTOPLAY=1 xcrun simctl launch --terminate-running-process "$UDID" "$BUNDLE_ID" >/dev/null
say "relaunched with CADENCE_SIM_AUTOPLAY=1"

report() { # count POSTs of one reporting path from the app's own DeviceId
  python3 - "$REQUESTS" "$SMOKE_DEVICE_ID" "$1" <<'PY'
import json, sys
log, device, path = sys.argv[1:4]
n = sum(1 for l in open(log) if l.strip() and (r := json.loads(l))["device"] == device and r["method"] == "POST" and r["path"] == path)
print(n)
PY
}
# Wait for the Start report rather than a fixed pause: a cold simulator on a busy
# runner (the mini also builds other apps) can take well over 10 s from launch to
# the first native play, and the condition — not the clock — is what we assert.
START_WAIT="${NATIVE_SIM_START_SECS:-90}"
for _ in $(seq 1 "$START_WAIT"); do
  starts=$(report /Sessions/Playing)
  [ "$starts" -ge 1 ] && break
  sleep 1
done
xcrun simctl io "$UDID" screenshot "$OUT/native-playing.png" >/dev/null && say "screenshot → $OUT/native-playing.png"
[ "${starts:-0}" -ge 1 ] || { say "FAIL — no POST /Sessions/Playing from the app within ${START_WAIT}s of cadence://play (native reporter)"; exit 1; }
say "native reporter: $starts Start report(s) so far"

say "backgrounding the app for ${WAIT_BG}s (Settings in front)"
xcrun simctl launch "$UDID" com.apple.Preferences >/dev/null
sleep "$WAIT_BG"
xcrun simctl launch "$UDID" "$BUNDLE_ID" >/dev/null
# The auto-advance is time-based (the first fixture song ends ~62 s in); give a
# slow runner a little longer for the second Start to show in the proxy log.
for _ in $(seq 1 30); do
  [ "$(report /Sessions/Playing)" -ge 2 ] && break
  sleep 1
done
xcrun simctl io "$UDID" screenshot "$OUT/native-after-background.png" >/dev/null && say "screenshot → $OUT/native-after-background.png"
starts2=$(report /Sessions/Playing); stops=$(report /Sessions/Playing/Stopped); progress=$(report /Sessions/Playing/Progress)
say "reports from the app: start=$starts2 stopped=$stops progress=$progress"
[ "$starts2" -ge 2 ] && [ "$stops" -ge 1 ] || { say "FAIL — native did not advance to the next track while backgrounded"; exit 1; }
[ "$progress" -ge 1 ] || { say "FAIL — no Progress report while playing"; exit 1; }
say "native engine played, reported, advanced on its own in the background, and the web re-synced"

# ---- 4. In-app controls: XCUITest on the same app, session and proxy ----------
say "in-app controls: AppUITests (Next / full player Next, Previous, Pause, Play)"
BEFORE=$(wc -l < "$REQUESTS" | tr -d ' ')
(cd ios/App && ruby add_ui_test_target.rb >/dev/null)
rm -rf "$OUT/AppUITests.xcresult" "$OUT/uitest-shots"
if ! xcodebuild test -workspace ios/App/App.xcworkspace -scheme AppUITests -configuration "$CONFIGURATION" \
    -destination "platform=iOS Simulator,id=$UDID" -derivedDataPath "$DERIVED" \
    -resultBundlePath "$OUT/AppUITests.xcresult" \
    CODE_SIGNING_ALLOWED=NO ENABLE_DEBUG_DYLIB=NO >"$OUT/uitest.log" 2>&1; then
  grep -E "error:|XCTAssert|failed" "$OUT/uitest.log" | grep -v "exit code 0 but" | head -20 >&2
  xcrun xcresulttool export attachments --path "$OUT/AppUITests.xcresult" --output-path "$OUT/uitest-shots" >/dev/null 2>&1 || true
  say "FAIL — AppUITests failed (log: $OUT/uitest.log)"; exit 1
fi
xcrun xcresulttool export attachments --path "$OUT/AppUITests.xcresult" --output-path "$OUT/uitest-shots" >/dev/null 2>&1 \
  && say "UI-test screenshots → $OUT/uitest-shots"
# Server side of the taps: one Start per track reached. Next, Next, Previous
# visit at least three distinct tracks (the Previous within 3 s goes back).
TAPPED=$(tail -n +"$((BEFORE + 1))" "$REQUESTS" | python3 -c '
import json, sys
device = sys.argv[1]
ids = []
for l in sys.stdin:
    if not l.strip():
        continue
    r = json.loads(l)
    if r["device"] == device and r["method"] == "POST" and r["path"] == "/Sessions/Playing" and r.get("item"):
        ids.append(r["item"])
print(len(set(ids)), len(ids))
' "$SMOKE_DEVICE_ID")
set -- $TAPPED
say "in-app controls reached $1 distinct track(s) ($2 Start reports) through the native reporter"
[ "${1:-0}" -ge 3 ] || { say "FAIL — the in-app Next/Previous taps did not start 3 distinct tracks"; exit 1; }
say "in-app controls verified"

# ---- 5. Media-services reset (the Dec-20 phone incident) ----------------------
bash "$(dirname "$0")/ios-media-reset-sim.sh" || { say "FAIL — media-services reset check failed"; exit 1; }

# ---- 6. Sleep timer: native fades + pauses at the deadline while backgrounded -----
bash "$(dirname "$0")/ios-sleep-timer-sim.sh" || { say "FAIL — sleep timer check failed"; exit 1; }
say "PASS — native engine: autoplay, background auto-advance, reporting, in-app controls, media-services reset recovery and the sleep timer all verified"
