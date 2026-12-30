#!/usr/bin/env bash
# Simulator check: the native engine survives an iOS media-services reset
# (ios-launch-smoke.sh after-hook, like ios-native-audio-sim.sh):
#   1. relaunch with CADENCE_SIM_AUTOPLAY=1 → liked songs play natively (Start report);
#   2. stage the media-services reset iOS posts when its media server restarts
#      (the phone showed the real thing: every AVPlayer dead, "Session lookup
#      failed", 47 tracks in a row failed the watchdog and were skipped);
#   3. the engine must log the reset, rebuild its player and keep reporting
#      Progress for the same session — not Stopped/Start/skip storms.
set -euo pipefail
say() { echo "media-reset-sim: $*"; }
TOKEN=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["token"])' "$SESSION")
AUTH="MediaBrowser Client=\"Cadence\", Device=\"ios-smoke\", DeviceId=\"$SMOKE_DEVICE_ID\", Version=\"1\", Token=\"$TOKEN\""
IDS=$(curl -s --max-time 30 "$JF_URL/Items?IncludeItemTypes=Audio&Recursive=true&Limit=4&SortBy=SortName&userId=$USER_ID" \
  -H "Authorization: $AUTH" -H "X-Emby-Authorization: $AUTH" \
  | python3 -c 'import json,sys; print(" ".join(i["Id"] for i in json.load(sys.stdin).get("Items", [])))' 2>/dev/null)
for id in $IDS; do
  curl -s -o /dev/null --max-time 30 -X POST "$JF_URL/Users/$USER_ID/FavoriteItems/$id" -H "Authorization: $AUTH" -H "X-Emby-Authorization: $AUTH"
done
report() {
  python3 - "$REQUESTS" "$SMOKE_DEVICE_ID" "$1" <<'PY'
import json, sys
log, device, path = sys.argv[1:4]
print(sum(1 for l in open(log) if l.strip() and (r := json.loads(l))["device"] == device and r["method"] == "POST" and r["path"] == path))
PY
}
playing_reports() { # Progress reports with the sound ADVANCING (IsPaused false) — a paused or stuck player keeps reporting, flagged
  python3 - "$REQUESTS" "$SMOKE_DEVICE_ID" <<'PY'
import json, sys
log, device = sys.argv[1:3]
print(sum(1 for l in open(log) if l.strip() and (r := json.loads(l))["device"] == device and r["method"] == "POST"
          and r["path"] == "/Sessions/Playing/Progress" and r.get("paused") is not True))
PY
}
# The simulator has no media server of its own (audio goes through the Mac's
# audiomxd), so the simulator build stages the reset notification iOS posts,
# RESET_AFTER seconds after launch — well after the first song is playing.
RESET_AFTER="${MEDIA_RESET_AFTER_SECS:-25}"
T0=$(date "+%Y-%m-%d %H:%M:%S")
SIMCTL_CHILD_CADENCE_SIM_AUTOPLAY=1 SIMCTL_CHILD_CADENCE_SIM_MEDIA_RESET_AFTER="$RESET_AFTER" \
  xcrun simctl launch --terminate-running-process "$UDID" "$BUNDLE_ID" >/dev/null
for _ in $(seq 1 90); do [ "$(report /Sessions/Playing)" -ge 1 ] && break; sleep 1; done
[ "$(report /Sessions/Playing)" -ge 1 ] || { say "FAIL — nothing started playing"; exit 1; }
# Let a Progress report land before the reset fires, then give recovery 25 s.
while [ "$(playing_reports)" -lt 1 ]; do sleep 1; done
before_progress=$(playing_reports); before_stop=$(report /Sessions/Playing/Stopped); before_start=$(report /Sessions/Playing)
say "playing; reports before the reset: start=$before_start progress=$before_progress stopped=$before_stop"
sleep $((RESET_AFTER + 25))
xcrun simctl io "$UDID" screenshot "$OUT/media-reset-after.png" >/dev/null || true
# The simulator's log lives in the simulator (simctl spawn … log show), not the Mac's.
xcrun simctl spawn "$UDID" log show --style compact --info --debug --start "$T0" \
  --predicate 'subsystem == "com.johncorser.cadence"' 2>/dev/null \
  | grep -E "media services reset|rebuilding|setActive failed|item failed|no progress|skipping|POST /Sessions/Playing|load autoplay" \
  | sed -E 's/^[^ ]+ ([0-9:.]+)[^A-Za-z]*/\1 /' | cut -c1-150 | head -30 > "$OUT/media-reset.log" || true
cat "$OUT/media-reset.log"
after_progress=$(playing_reports); after_stop=$(report /Sessions/Playing/Stopped); after_start=$(report /Sessions/Playing)
say "after the reset: start=$after_start progress=$after_progress stopped=$after_stop"
grep -q "media services reset" "$OUT/media-reset.log" || { say "FAIL — the engine never noticed the reset (no rebuild)"; exit 1; }
[ "$after_progress" -gt "$before_progress" ] || { say "FAIL — no unpaused Progress report after the reset: playback did not recover"; exit 1; }
[ $((after_stop - before_stop)) -le 1 ] || { say "FAIL — $((after_stop - before_stop)) Stopped reports after the reset: a retry/skip storm"; exit 1; }
say "PASS — the engine rebuilt its player after the media-services reset and kept playing/reporting"
