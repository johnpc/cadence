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
#      Start, a Stopped, Progress reports; screenshot again (the web re-synced).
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
sleep 10
xcrun simctl io "$UDID" screenshot "$OUT/native-playing.png" >/dev/null && say "screenshot → $OUT/native-playing.png"

report() { # count POSTs of one reporting path from the app's own DeviceId
  python3 - "$REQUESTS" "$SMOKE_DEVICE_ID" "$1" <<'PY'
import json, sys
log, device, path = sys.argv[1:4]
n = sum(1 for l in open(log) if l.strip() and (r := json.loads(l))["device"] == device and r["method"] == "POST" and r["path"] == path)
print(n)
PY
}
starts=$(report /Sessions/Playing)
[ "$starts" -ge 1 ] || { say "FAIL — no POST /Sessions/Playing from the app after cadence://play (native reporter)"; exit 1; }
say "native reporter: $starts Start report(s) so far"

say "backgrounding the app for ${WAIT_BG}s (Settings in front)"
xcrun simctl launch "$UDID" com.apple.Preferences >/dev/null
sleep "$WAIT_BG"
xcrun simctl launch "$UDID" "$BUNDLE_ID" >/dev/null
sleep 5
xcrun simctl io "$UDID" screenshot "$OUT/native-after-background.png" >/dev/null && say "screenshot → $OUT/native-after-background.png"
starts2=$(report /Sessions/Playing); stops=$(report /Sessions/Playing/Stopped); progress=$(report /Sessions/Playing/Progress)
say "reports from the app: start=$starts2 stopped=$stops progress=$progress"
[ "$starts2" -ge 2 ] && [ "$stops" -ge 1 ] || { say "FAIL — native did not advance to the next track while backgrounded"; exit 1; }
[ "$progress" -ge 1 ] || { say "FAIL — no Progress report while playing"; exit 1; }
say "PASS — native engine played, reported, advanced on its own in the background, and the web re-synced"
