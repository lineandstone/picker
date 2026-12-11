#!/usr/bin/env bash
# Install each case's app on the running emulator and take a light and a dark screenshot.
set -e
mkdir -p shots
for apk in apks/case*.apk; do
  n=$(basename "$apk" .apk)
  adb install -r "$apk" >/dev/null
  for mode in light dark; do
    adb shell cmd uimode night $([ $mode = dark ] && echo yes || echo no)
    adb shell am force-stop design.check
    adb shell am start -W -n design.check/design.MainActivity >/dev/null
    sleep 4
    adb exec-out screencap -p > "shots/android-$n-$mode.png"
  done
  adb uninstall design.check >/dev/null
done
ls -la shots
