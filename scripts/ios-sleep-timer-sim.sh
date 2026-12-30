#!/usr/bin/env bash
# Simulator check: the NATIVE engine owns the sleep timer — it fades and pauses
# at the deadline while the app is in the background and the web view is
# suspended (ios-launch-smoke.sh after-hook, like ios-native-audio-sim.sh):
#
#   SMOKE_AFTER_HOOK=scripts/ios-sleep-timer-sim.sh scripts/ios-launch-smoke.sh
#
#   1. relaunch with CADENCE_SIM_AUTOPLAY=1 (liked songs start playing natively)
#      and CADENCE_SIM_SLEEP_SECONDS=<n>: a DEBUG-only environment hook that the
#      WEB reads (NativeAudioPlugin.getEnvironment → useWidgetDeepLink) and turns
#      into a real engine `armSleep`, which hands the deadline to native exactly
#      as a listener's tap in the sheet would — the production chain, end to end;
#   2. once the proxy has the Start report, send the app to the background
#      (Settings in front) and leave it there past the deadline;
#   3. the proof, from outside the app: the engine's unified-log line says it
#      paused for the sleep timer; from then on every Progress report the native
#      reporter sends is flagged IsPaused (it keeps reporting while paused so the
#      server shows the pause instead of counting it as listening — the song
#      itself had minutes left) and nothing advances (one Start, no Stopped
#      storm); and when the app comes back to the front the web takes the pause
#      as the timer — no unpaused Progress resumes, no new Start.
#   4. the same again with an END-OF-CHAPTER timer (CADENCE_SIM_SLEEP_CHAPTER=1)
#      on the shortest song: the file's own end must finish the timer and stay
#      put — one Start report, never a second track — while backgrounded.
# The simulator has no lock screen; the real-device rig covers that.
set -euo pipefail
say() { echo "sleep-timer-sim: $*"; }
SLEEP_SECS="${SLEEP_SIM_SECONDS:-45}"   # from the web's arm (a few seconds after launch)
QUIET=25                                 # a window with no UNPAUSED Progress = paused (reports are every 10 s)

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
playing_reports() { # Progress reports that say the sound is ADVANCING (IsPaused false); a paused track keeps reporting, flagged
  python3 - "$REQUESTS" "$SMOKE_DEVICE_ID" <<'PY'
import json, sys
log, device = sys.argv[1:3]
print(sum(1 for l in open(log) if l.strip() and (r := json.loads(l))["device"] == device and r["method"] == "POST"
          and r["path"] == "/Sessions/Playing/Progress" and r.get("paused") is not True))
PY
}
audio_log() { # the native engine's own lines since T0 that mention the sleep timer
  xcrun simctl spawn "$UDID" log show --start "$T0" --style compact \
    --predicate 'subsystem == "com.johncorser.cadence" AND category == "audio"' 2>/dev/null | grep -i "sleep timer" || true
}

# Counts are RELATIVE to this point: the proxy log already holds every report the
# earlier checks in the chain (native-audio-sim, media-reset-sim) produced.
BASE_START=$(report /Sessions/Playing); BASE_PLAYING=$(playing_reports); BASE_STOP=$(report /Sessions/Playing/Stopped)
starts() { echo $(( $(report /Sessions/Playing) - BASE_START )); }
playing() { echo $(( $(playing_reports) - BASE_PLAYING )); }
stops() { echo $(( $(report /Sessions/Playing/Stopped) - BASE_STOP )); }
T0=$(date "+%Y-%m-%d %H:%M:%S")
SIMCTL_CHILD_CADENCE_SIM_AUTOPLAY=1 SIMCTL_CHILD_CADENCE_SIM_SLEEP_SECONDS="$SLEEP_SECS" \
  xcrun simctl launch --terminate-running-process "$UDID" "$BUNDLE_ID" >/dev/null
say "relaunched; the web will arm a ${SLEEP_SECS}s sleep timer"
for _ in $(seq 1 90); do [ "$(starts)" -ge 1 ] && break; sleep 1; done
[ "$(starts)" -ge 1 ] || { say "FAIL — nothing started playing"; exit 1; }
xcrun simctl io "$UDID" screenshot "$OUT/sleep-playing.png" >/dev/null && say "screenshot → $OUT/sleep-playing.png"
for _ in $(seq 1 30); do audio_log | grep -q "sleep timer armed" && break; sleep 1; done
audio_log | grep -q "sleep timer armed" || { say "FAIL — the web never handed native a sleep deadline"; audio_log; exit 1; }
say "native holds the deadline: $(audio_log | grep 'sleep timer armed' | tail -1 | sed 's/.*\] //')"

say "backgrounding the app (Settings in front) and waiting for the deadline"
xcrun simctl launch "$UDID" com.apple.Preferences >/dev/null
for _ in $(seq 1 $((SLEEP_SECS + 40))); do audio_log | grep -q "sleep timer: pausing" && break; sleep 1; done
audio_log | grep -q "sleep timer: pausing" || { say "FAIL — the native engine never paused for the sleep timer"; audio_log; exit 1; }
say "native paused: $(audio_log | grep 'sleep timer: pausing' | tail -1 | sed 's/.*\] //')"
# An unpaused Progress report in flight at the deadline may still land; after
# that, every report must be flagged paused.
sleep 12
settled_playing=$(playing); settled_starts=$(starts)
sleep "$QUIET"
after_playing=$(playing); after_stops=$(stops); after_starts=$(starts)
say "reports in this run while backgrounded past the deadline: start=$after_starts stopped=$after_stops unpaused-progress=$after_playing (settled at $settled_playing)"
[ "$after_starts" -eq "$settled_starts" ] && [ "$after_starts" -eq 1 ] || { say "FAIL — the queue moved on (Start reports: $after_starts); the sleep pause did not hold"; exit 1; }
[ "$after_playing" -eq "$settled_playing" ] || { say "FAIL — unpaused Progress reports kept coming after the deadline: playback did not pause"; exit 1; }
[ "$settled_playing" -ge 1 ] || { say "FAIL — no unpaused Progress report before the deadline: nothing was playing to pause"; exit 1; }

say "foregrounding the app; the web must take the pause as the timer, not resume"
xcrun simctl launch "$UDID" "$BUNDLE_ID" >/dev/null
sleep 5
xcrun simctl io "$UDID" screenshot "$OUT/sleep-after-background.png" >/dev/null && say "screenshot → $OUT/sleep-after-background.png"
sleep "$QUIET"
final_playing=$(playing); final_starts=$(starts)
say "reports after coming back: start=$final_starts unpaused-progress=$final_playing"
[ "$final_playing" -eq "$after_playing" ] && [ "$final_starts" -eq "$after_starts" ] || { say "FAIL — playback resumed by itself when the app came back"; exit 1; }
audio_log | sed 's/^/  log: /'
say "minute timer verified — the web armed it, native faded and paused at the deadline while backgrounded, nothing advanced or resumed"

# ---- 4. End of chapter: the file's end sleeps instead of advancing --------------
# Start from a clean liked list of exactly the TWO shortest songs (the earlier
# checks liked others): whichever plays first ends within the run, and a second
# song is there so that advancing IS what would happen without the timer.
LIKED_IDS=$(curl -s --max-time 30 "$JF_URL/Items?IncludeItemTypes=Audio&Recursive=true&Filters=IsFavorite&Limit=200&userId=$USER_ID" \
  -H "Authorization: $AUTH" -H "X-Emby-Authorization: $AUTH" \
  | python3 -c 'import json,sys; print(" ".join(i["Id"] for i in json.load(sys.stdin).get("Items", [])))' 2>/dev/null)
for id in $LIKED_IDS; do
  curl -s -o /dev/null --max-time 30 -X DELETE "$JF_URL/Users/$USER_ID/FavoriteItems/$id" -H "Authorization: $AUTH" -H "X-Emby-Authorization: $AUTH"
done
SHORT=$(curl -s --max-time 30 "$JF_URL/Items?IncludeItemTypes=Audio&Recursive=true&Limit=2&SortBy=Runtime&SortOrder=Ascending&userId=$USER_ID" \
  -H "Authorization: $AUTH" -H "X-Emby-Authorization: $AUTH" \
  | python3 -c 'import json,sys; items=json.load(sys.stdin)["Items"]; print(" ".join(i["Id"] for i in items), max(int(i.get("RunTimeTicks", 0) / 10_000_000) for i in items))')
set -- $SHORT; SHORT_SECS=${3:-70}
for id in "$1" "$2"; do
  curl -s -o /dev/null --max-time 30 -X POST "$JF_URL/Users/$USER_ID/FavoriteItems/$id" -H "Authorization: $AUTH" -H "X-Emby-Authorization: $AUTH"
done
say "end-of-chapter check: two short songs liked (the longer runs ${SHORT_SECS}s); the first to play must end the session"
BASE_START=$(report /Sessions/Playing)
T0=$(date "+%Y-%m-%d %H:%M:%S")
SIMCTL_CHILD_CADENCE_SIM_AUTOPLAY=1 SIMCTL_CHILD_CADENCE_SIM_SLEEP_CHAPTER=1 \
  xcrun simctl launch --terminate-running-process "$UDID" "$BUNDLE_ID" >/dev/null
for _ in $(seq 1 90); do [ "$(report /Sessions/Playing)" -gt "$BASE_START" ] && break; sleep 1; done
[ "$(report /Sessions/Playing)" -gt "$BASE_START" ] || { say "FAIL — nothing started playing for the end-of-chapter check"; exit 1; }
for _ in $(seq 1 30); do audio_log | grep -q "sleep timer armed" && break; sleep 1; done
audio_log | grep -q "sleep timer armed" || { say "FAIL — the web never handed native the end-of-chapter deadline"; audio_log; exit 1; }
say "native holds the end-of-chapter deadline: $(audio_log | grep 'sleep timer armed' | tail -1 | sed 's/.*\] //')"
xcrun simctl launch "$UDID" com.apple.Preferences >/dev/null
say "backgrounded; waiting for the short song to end (~${SHORT_SECS}s)"
for _ in $(seq 1 $((SHORT_SECS + 40))); do audio_log | grep -qE "sleeping here, not advancing|sleep timer: pausing" && break; sleep 1; done
audio_log | grep -qE "sleeping here, not advancing|sleep timer: pausing" || { say "FAIL — the file ended but native neither slept nor logged it"; audio_log; exit 1; }
say "native: $(audio_log | grep -E 'sleeping here|sleep timer: pausing' | tail -1 | sed 's/.*\] //')"
sleep "$QUIET"
ch_starts=$(( $(report /Sessions/Playing) - BASE_START ))
say "Start reports in the end-of-chapter run: $ch_starts (the following song must never start)"
[ "$ch_starts" -eq 1 ] || { say "FAIL — the queue advanced past the chapter boundary (Start reports: $ch_starts)"; exit 1; }
xcrun simctl launch "$UDID" "$BUNDLE_ID" >/dev/null
sleep "$QUIET"
ch_starts2=$(( $(report /Sessions/Playing) - BASE_START ))
[ "$ch_starts2" -eq 1 ] || { say "FAIL — the next song started once the app came back (Start reports: $ch_starts2)"; exit 1; }
xcrun simctl io "$UDID" screenshot "$OUT/sleep-chapter-after-background.png" >/dev/null && say "screenshot → $OUT/sleep-chapter-after-background.png"
audio_log | sed 's/^/  log: /'
say "PASS — minute timer and end-of-chapter timer both held natively while backgrounded; nothing advanced or resumed"
