#!/usr/bin/env bash
# D-6 on a virtual device: does Android back up or transfer the probe's data?
# Follows Android's "Test backup and restore" page: local transport for cloud-style
# backup, D2D test mode for device-to-device transfer, restore by uninstall + reinstall.
# usage: backup-test.sh <local|localD2d|d2d> <a|b|c|d|e|f>   (needs adb root on a userdebug image)
# localD2d sets the local transport's is_device_transfer=true parameter, which Android's testing page does not
# document; the nobackup and rulescontrol variants act as controls for it.
set -u
ADB="${ADB:-$LOCALAPPDATA/Android/Sdk/platform-tools/adb}"
HERE="$(cd "$(dirname "$0")" && pwd)"
mode="$1"; v="$2"
case "$v" in a) P=spike.jambo.probe.rules;; b) P=spike.jambo.probe.control;; c) P=spike.jambo.probe.nobackup;; d) P=spike.jambo.probe.rulescontrol;; e) P=spike.jambo.probe.legacyrules;; f) P=spike.jambo.probe.legacycontrol;; esac
APK="$HERE/build/probe-$v.apk"
GMS=com.google.android.gms/.backup.BackupTransportService
D2D=com.google.android.gms/.backup.migrate.service.D2dTransport
LOCAL=com.android.localtransport/.LocalTransport

run() { echo "\$ $*"; "$@" 2>&1 | tr -d '\r'; }
probe() { # probe <cmd> <label>
  "$ADB" shell am start -f 0x10008000 -n "$P/spike.jambo.probe.MainActivity" --es cmd "$1" --es label "$2" >/dev/null 2>&1
  sleep 4
  "$ADB" logcat -d -s JamboProbe | tr -d '\r' | grep "REPORT $2 pkg=$P" | tail -1 | sed 's/.*JamboProbe: //'
}
nonce="$mode-$v-$(date +%H%M%S)"
# The transport active before the test, restored at the end (an AOSP image has no Google transport).
ORIG=$("$ADB" shell bmgr list transports | tr -d "\r" | sed -n "s/^ *\* *//p" | head -1)
ARCH_TAG="${ARCH_TAG:-}"
echo "== D-6 $mode variant $v ($P) at $(date -Iseconds) on Android $("$ADB" shell getprop ro.build.version.release | tr -d "\r") (API $("$ADB" shell getprop ro.build.version.sdk | tr -d "\r"))"
run "$ADB" uninstall "$P" >/dev/null
run "$ADB" install -t "$APK"

if [ "$mode" = local ] || [ "$mode" = localD2d ]; then
  run "$ADB" shell bmgr transport "$LOCAL"
  if [ "$mode" = localD2d ]; then run "$ADB" shell settings put secure backup_local_transport_parameters "is_device_transfer=true"; else run "$ADB" shell settings put secure backup_local_transport_parameters "is_encrypted=true,fake_encryption_flag=true"; fi
else
  run "$ADB" shell settings put secure backup_enable_d2d_test_mode 1
  run "$ADB" shell bmgr transport "$D2D"
  run "$ADB" shell bmgr init "$D2D"
fi

echo "-- seed"; probe seed "seed-$nonce"
echo "-- backup"; run "$ADB" shell bmgr backupnow "$P"
if [ "$mode" = local ] || [ "$mode" = localD2d ]; then
  echo "-- what the local transport stored (full-backup tar), copied to out/avd/d6-archives"
  F="/data/data/com.android.localtransport/files/1/_full/$P"
  OUT="$HERE/../out/avd/d6-archives/$ARCH_TAG$mode-$v.tar"; mkdir -p "$(dirname "$OUT")"; rm -f "$OUT"
  MSYS_NO_PATHCONV=1 "$ADB" shell "ls -l $F 2>&1" | tr -d '\r'
  MSYS_NO_PATHCONV=1 "$ADB" exec-out "cat $F 2>/dev/null" > "$OUT"
  if [ -s "$OUT" ]; then node "$HERE/../tarlist.mjs" "$OUT"; else echo "   (no archive stored for $P)"; fi
fi
echo "-- restore (uninstall for user 0, then reinstall)"
run "$ADB" shell pm uninstall --user 0 "$P"
run "$ADB" install -t "$APK"
sleep 6
echo "-- after restore"; probe check "restored-$nonce"
# Remove the stored archive only after the restore check (an earlier version removed it before
# the reinstall, which made restore results meaningless for the runs that used it).
if [ "$mode" = local ] || [ "$mode" = localD2d ]; then MSYS_NO_PATHCONV=1 "$ADB" shell "rm -f /data/data/com.android.localtransport/files/1/_full/$P"; fi

if [ "$mode" = d2d ]; then
  run "$ADB" shell bmgr init "$D2D"
  run "$ADB" shell settings put secure backup_enable_d2d_test_mode 0
fi
echo "-- restore the original transport: $ORIG"; run "$ADB" shell bmgr transport "${ORIG:-$GMS}"
run "$ADB" shell settings delete secure backup_local_transport_parameters
echo "== done"
