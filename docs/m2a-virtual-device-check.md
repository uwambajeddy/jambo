# M2a Foundations: virtual-device check, 18 December 2026

This records one run of the M2a foundation build on an Android 16 virtual device. It is
virtual-device evidence only. It says nothing about performance, low-end phones or OEM
behaviour; those still need the five physical reference devices (M2b).

## What was run

- Build: debug, `development` profile, x86_64 only (`-PreactNativeArchitectures=x86_64`),
  APK 75,291,498 bytes. JavaScript served by Metro over `adb reverse`.
- Device: Android 16 (API 36) virtual device `jambo_spike_api36`.
- Content: the synthetic `TSTA` fixture pack only (licence "test fixture"). No Scripture.

## Results

| Check                                        | Result                                                                                  |
| -------------------------------------------- | --------------------------------------------------------------------------------------- |
| First launch installs and verifies the pack  | Pass: "TSTA installed and verified (synthetic test fixture, not Scripture)"             |
| Pack is found, not re-copied, on relaunch    | Pass: "TSTA already installed"                                                          |
| Four tabs open (Home, Bible, Search, Saved)  | Pass                                                                                    |
| Deep link `jambo://read/GEN/1`               | Pass: placeholder shows "31 verses; blocks: heading 2, paragraph 8". Text is not drawn. |
| Unknown route                                | Covered by the Jest shell test only, not checked on the device                          |
| Theme override (Dark) survives a force-stop  | Pass                                                                                    |
| "System" follows Android dark mode           | Pass in both directions (`cmd uimode night yes/no`)                                     |
| Literata and Inter render; clay shadows draw | Pass on API 36. The flat clay path (below API 29) is covered by unit tests only.        |
| Files on the device                          | `files/SQLite/user.db` (WAL) and `files/SQLite/packs/TSTA.db`                           |
| JavaScript errors in the log                 | None seen                                                                               |

Minor: tab labels sit low and there are no tab icons yet. The gear button at the top
right is the development menu and does not appear in release builds.

## Not covered by this run

- Any physical phone, and any performance measurement.
- The Android 11 virtual device (not run for this build).
- A release build on a device. The release manifest was checked separately by
  `npm run release:manifest-check`, which passed: `allowBackup` false, backup rules
  exclude all domains, no `INTERNET` permission.

## Build environment changes needed on Windows

- CMake 3.31.6 from the Android SDK repository (bundles ninja 1.12.1). The CMake 3.22.1
  default bundles ninja 1.10.2, which fails on paths longer than 260 characters. It is
  selected by `cmake.dir` in `android/local.properties`, which is generated and not
  committed. A fresh machine needs the same setting.
- `react-native-reanimated`, `react-native-worklets` and `react-native-gesture-handler`
  are excluded from autolinking in `package.json`. The foundation build does not use them;
  revisit when the reader needs gestures or animation.
