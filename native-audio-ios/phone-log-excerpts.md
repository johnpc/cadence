# Phone runs (John's iPhone 15 Pro, dev build, driven by the CadenceTestRemote companion; lines from the phone's unified log, native engine)

## Lock-screen controls: next, next, prev, pause, play (21:51 local)
21:51:14.236 load autoplay=false resumeAt=-1.000000 src=https://jellyfin.jpc.io/Audio/5dfb17d61a
21:51:22.736 load autoplay=true resumeAt=-1.000000 src=https://jellyfin.jpc.io/Audio/4fcdbad0ce
21:51:23.025 POST /Sessions/Playing id=4fcdbad0ce374707a9f085572ebd0e2a pos=0
21:51:38.680 remote command: next (paused=false, src set=true)
21:51:38.680 load autoplay=true resumeAt=-1.000000 src=https://jellyfin.jpc.io/Audio/7175954208
21:51:38.685 POST /Sessions/Playing id=7175954208f62e11ea46036580aac05d pos=0
21:51:48.886 remote command: next (paused=false, src set=true)
21:51:48.886 load autoplay=true resumeAt=-1.000000 src=capacitor://localhost/_capacitor_file_/v
21:51:48.889 local file → c2235142fe3e2002a4476d53ff094b26.flac
21:51:48.891 POST /Sessions/Playing id=c2235142fe3e2002a4476d53ff094b26 pos=0
21:51:59.115 remote command: prev (paused=false, src set=true)
21:52:09.349 remote command: pause (paused=false, src set=true)
21:52:15.549 remote command: play (paused=true, src set=true)

## Queue continuity in the background: a 196 s download ends, native starts the next (22:09–22:13)
22:09:39.804 load autoplay=false resumeAt=-1.000000 src=https://jellyfin.jpc.io/Audio/5dfb17d61a
22:09:40.745 load autoplay=false resumeAt=-1.000000 src=https://jellyfin.jpc.io/Audio/5dfb17d61a
22:09:48.827 load autoplay=true resumeAt=-1.000000 src=https://jellyfin.jpc.io/Audio/4fcdbad0ce
22:09:49.535 POST /Sessions/Playing id=4fcdbad0ce374707a9f085572ebd0e2a pos=0
22:10:05.052 remote command: next (paused=false, src set=true)
22:10:05.052 load autoplay=true resumeAt=-1.000000 src=https://jellyfin.jpc.io/Audio/7175954208
22:10:05.052 POST /Sessions/Playing/Stopped id=4fcdbad0ce374707a9f085572ebd0e2a pos=15
22:10:05.057 POST /Sessions/Playing id=7175954208f62e11ea46036580aac05d pos=0
22:10:05.079 /Sessions/Playing/Stopped -> 204
22:10:10.339 remote command: next (paused=false, src set=true)
22:10:10.339 load autoplay=true resumeAt=-1.000000 src=capacitor://localhost/_capacitor_file_/v
22:10:10.339 POST /Sessions/Playing/Stopped id=7175954208f62e11ea46036580aac05d pos=4
22:10:10.344 local file → c2235142fe3e2002a4476d53ff094b26.flac
22:10:10.349 POST /Sessions/Playing id=c2235142fe3e2002a4476d53ff094b26 pos=0
22:10:10.384 /Sessions/Playing/Stopped -> 204
22:13:26.842 ended at 196.255057s; next in window: f9d21cff8d9b786ad3a84033206f87dd
22:13:26.842 POST /Sessions/Playing/Stopped id=c2235142fe3e2002a4476d53ff094b26 pos=196
22:13:26.884 /Sessions/Playing/Stopped -> 204
22:13:26.889 load autoplay=true resumeAt=-1.000000 src=capacitor://localhost/_capacitor_file_/v
22:13:26.891 local file → f9d21cff8d9b786ad3a84033206f87dd.flac
22:13:26.939 POST /Sessions/Playing id=f9d21cff8d9b786ad3a84033206f87dd pos=0
distinct tracks started=4 natural ends=1
VERDICT: PASS — the track ended in the background and native started the next one

## The run that found the downloads bug (before the fix): AVPlayer 'Cannot Open' on downloads/<id>.audio
21:40:31.814 remote command: next
21:40:31.814 load autoplay=true src=capacitor://localhost/_capacitor_file_/var/mobile/Containers/…/downloads/c223….audio
21:40:31.912 item failed: Cannot Open
… web retried + skipped: c223 ×2, f9d2 ×2 failed, 0954 (a stream) played
