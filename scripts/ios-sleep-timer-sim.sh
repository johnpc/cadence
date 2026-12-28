#!/usr/bin/env bash
# Simulator check: the NATIVE engine owns the sleep timer — it fades and pauses
# at the deadline while the app is in the background and the web view is
# suspended (ios-launch-smoke.sh after-hook, like ios-native-audio-sim.sh):
#
#   SMOKE_AFTER_HOOK=scripts/ios-sleep-timer-sim.sh scripts/ios-launch-smoke.sh
#
#   1. relaunch with CADENCE_SIM_AUTOPLAY=1 (liked songs start playing natively)
#      and CADENCE_SIM_SLEEP_SECONDS=<n> (a DEBUG-only hook: NativeAudioPlugin
#      arms its own sleep deadline n seconds after launch, exactly as the web's
#      setSleepTimer call would);
#   2. once the proxy has the Start report, send the app to the background
#      (Settings in front) and leave it there past the deadline;
#   3. the proof, from outside the app: the native reporter's Progress reports
#      STOP at the deadline (no Progress lands after it, while the song itself
#      had minutes left), there is no Stopped/Start storm (nothing advanced), and
#      the engine's own unified-log line says it paused for the sleep timer.
# The simulator has no lock screen; the real-device rig covers that.
set -euo pipefail
say() { echo "sleep-timer-sim: $*"; }
SLEEP_SECS="${SLEEP_SIM_SECONDS:-45}"   # after launch; autoplay starts well within this
FADE_SECS="${SLEEP_SIM_FADE:-10}"
GRACE=25                                 # how long after the deadline we keep watching

TOKEN=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["token"])' "$SESSION")
AUTH="MediaBrowser Client=\"Cadence\", Device=\"ios-smoke\", DeviceId=\"$SMOKE_DEVICE_ID\", Version=\"1\", Token=\"$TOKEN\""
# Like a few long songs so the one playing has minutes left when the timer fires.
IDS=$(curl -s --max-time 30 "$JF_URL/Items?IncludeItemTypes=Audio&Recursive=true&Limit=4&SortBy=Runtime&SortOrder=Descending&userId=$USER_ID" \
  -H "Authorization: $AUTH" -H "X-Emby-Authorization: $AUTH" \
  | python3 -c 'import json,sys; print(" ".join(i["Id"] for i in json.load(sys.stdin).get("Items", [])))' 2>/dev/null)
for id in $IDS; do
  curl -s -o /dev/null --max-time 30 -X POST "$JF_URL/Users/$USER_ID/FavoriteItems/$id" -H "Authorization: $AUTH" -H "X-Emby-Authorization: $AUTH"
done

report() { # count POSTs of one reporting path from the app's own DeviceId
  python3 - "$REQUESTS" "$SMOKE_DEVICE_ID" "$1" <<'PY'
import json, sys
log, device, path = sys.argv[1:4]
print(sum(1 for l in open(log) if l.strip() and (r := json.loads(l))["device"] == device and r["method"] == "POST" and r["path"] == path))
PY
}

T0=$(date "+%Y-%m-%d %H:%M:%S")
LAUNCHED=$(date +%s)
SIMCTL_CHILD_CADENCE_SIM_AUTOPLAY=1 SIMCTL_CHILD_CADENCE_SIM_SLEEP_SECONDS="$SLEEP_SECS" SIMCTL_CHILD_CADENCE_SIM_SLEEP_FADE="$FADE_SECS" \
  xcrun simctl launch --terminate-running-process "$UDID" "$BUNDLE_ID" >/dev/null
say "relaunched; native sleep timer armed for ${SLEEP_SECS}s after launch (fade ${FADE_SECS}s)"
for _ in $(seq 1 90); do [ "$(report /Sessions/Playing)" -ge 1 ] && break; sleep 1; done
[ "$(report /Sessions/Playing)" -ge 1 ] || { say "FAIL — nothing started playing"; exit 1; }
xcrun simctl io "$UDID" screenshot "$OUT/sleep-playing.png" >/dev/null && say "screenshot → $OUT/sleep-playing.png"

say "backgrounding the app (Settings in front) until ${GRACE}s past the deadline"
xcrun simctl launch "$UDID" com.apple.Preferences >/dev/null
DEADLINE=$((LAUNCHED + SLEEP_SECS))
while [ "$(date +%s)" -lt "$DEADLINE" ]; do sleep 1; done
at_deadline_progress=$(report /Sessions/Playing/Progress)
say "deadline reached; progress reports so far: $at_deadline_progress"
# Reports in flight at the deadline may still land; after that, silence.
sleep 12
settled_progress=$(report /Sessions/Playing/Progress)
sleep $((GRACE - 12))
after_progress=$(report /Sessions/Playing/Progress); stops=$(report /Sessions/Playing/Stopped); starts=$(report /Sessions/Playing)
say "reports after the deadline: start=$starts stopped=$stops progress=$after_progress (settled at $settled_progress)"
[ "$starts" -eq 1 ] || { say "FAIL — the queue moved on (Start reports: $starts); the sleep pause did not hold"; exit 1; }
[ "$after_progress" -eq "$settled_progress" ] || { say "FAIL — Progress reports kept coming after the deadline: playback did not pause"; exit 1; }
[ "$at_deadline_progress" -ge 1 ] || { say "FAIL — no Progress report before the deadline: nothing was playing to pause"; exit 1; }

# The engine's own word, from the simulator's unified log.
LOG=$(xcrun simctl spawn "$UDID" log show --start "$T0" --style compact \
  --predicate 'subsystem == "com.johncorser.cadence" AND category == "audio"' 2>/dev/null | grep -i "sleep timer" || true)
echo "$LOG" | sed 's/^/  log: /'
echo "$LOG" | grep -q "sleep timer: pausing" || { say "FAIL — the native engine never logged pausing for the sleep timer"; exit 1; }

xcrun simctl launch "$UDID" "$BUNDLE_ID" >/dev/null
sleep 4
xcrun simctl io "$UDID" screenshot "$OUT/sleep-after-background.png" >/dev/null && say "screenshot → $OUT/sleep-after-background.png"
# Back in front, the web must have taken the pause as the timer (no auto-resume).
sleep 6
final_progress=$(report /Sessions/Playing/Progress)
[ "$final_progress" -eq "$after_progress" ] || { say "FAIL — playback resumed by itself when the app came back"; exit 1; }
say "PASS — native faded and paused at the deadline while backgrounded; nothing advanced or resumed"
