# M2b phone checks

Physical-phone results for M2b (blueprint Section 13) and the first M1 benchmark numbers.
Raw results are the JSON files in `docs/device-results/`. Screenshots are kept on the test
computer only (`docs/device-results/screens/` is not committed), because they show the
phone's status bar.

How to run: `npm run phone:build` (release-mode preview APK, synthetic fixture packs), then
`npm run phone:check -- --serial <adb serial> --slot <1-5>`. The script changes no phone
setting, records the maker, model and Android version only, sends swipes only while Jambo is
in front and no call is active, and uninstalls the app unless `--keep` is given.

## Reference phones (DEC-17)

| Slot | Tier in Section 11              | Phone                                        | Status             |
| ---- | ------------------------------- | -------------------------------------------- | ------------------ |
| 1    | Low-end, 2 GB                   | Not named                                    | Not tested         |
| 2    | Samsung, mid-range, Android 15+ | Samsung Galaxy S24 Ultra (SM-S928N), owner's | Tested 18 Dec 2026 |
| 3    | Google Pixel, current Android   | Not named                                    | Not tested         |
| 4    | Tecno, Infinix or Redmi         | Not named                                    | Not tested         |
| 5    | Tecno, Infinix or Redmi         | Not named                                    | Not tested         |

The owner chose the Samsung as phone 2 on 18 December 2026. It is Samsung's flagship, not a
mid-range phone (Android 17, 10.8 GB of RAM), so its numbers are better than a mid-range
phone's will be. The minimum Android version (the other half of DEC-17) is still open.

## Phone 2: Samsung Galaxy S24 Ultra, 18 December 2026

Build: preview profile in release mode, arm64-v8a, 39,534,717 bytes, both fixture packs
(TSTA and TSTB, about 13 MB each). Commit 6683e22 plus the uncommitted M2b work.

| Check                                              | Result on this phone                                         | Target (PRD)                   |
| -------------------------------------------------- | ------------------------------------------------------------ | ------------------------------ |
| Fixture packs install and verify (M2b)             | Pass: both installed and verified at first launch            |                                |
| First launch: copy and verify both packs (NFR-004) | 180 ms (copy 83 + 68 ms, SHA-256 10 + 11 ms)                 | 5 s on the low-end phone       |
| First launch: launch to interactive Home           | 454 ms                                                       |                                |
| Cold start to interactive Home, 20 runs (NFR-001)  | Median 229 ms, 95th percentile 244 ms                        | 2 s mid-range, 4 s low-end     |
| Psalm 119 data load and layout model (part of D-1) | Median 1.26 ms, 95th percentile 2.0 ms (desktop 1.59 / 2.56) | 100 ms budget on low-end       |
| Search, most common word: first 50 (NFR-010)       | Median 1.36 ms; count 1.97 ms (desktop 5.15 / 10)            | 0.8 s                          |
| One save, synchronous NORMAL vs FULL               | Median 0.28 ms vs 0.50 ms                                    | Tap within 0.1 s (NFR-006)     |
| Delete everything, 10,000 rows, secure delete on   | 10 ms, plus 1 ms VACUUM (0.9 ms with secure delete off)      | "Deleting…" only if over 0.5 s |
| quick_check of one pack                            | Median 95 ms (not run at first launch; repairs only)         |                                |
| Memory after the benchmark                         | 165 MB PSS                                                   | No out-of-memory on 2 GB       |

D-5, clay shadows in a scrolling list (60 Saved-style cards, 12 swipes per tier). Re-run on
its own with `--only clay` the same day (`…-clay.json`), because a phone call disturbed the
Flat tier in the first run:

| Tier                      | Frames | Janky (Android's count) | Frame time p50 / p90 / p95 |
| ------------------------- | ------ | ----------------------- | -------------------------- |
| Full: all four layers     | 1493   | 16 (1.07%)              | 19 / 22 / 24 ms            |
| Light: outer shadows only | 1474   | 9 (0.61%)               | 8 / 11 / 11 ms             |
| Flat: border and fill     | 1490   | 3 (0.2%)                | 6 / 8 / 9 ms               |

- Full takes more than twice as long per frame as Light, and three times as long as Flat. Its
  90th percentile (22 ms) is above the 16.7 ms that NFR-007 uses for scrolling, even on
  this flagship; Light and Flat are well within it. The first run agreed (Full 18 / 22 / 24 ms,
  Light 9 / 11 / 12 ms). This points to Light for clay surfaces inside scrolling lists, as
  Section 7 anticipated, but D-5 decides on the low-end phone (phone 1), which is not chosen yet.
- In the first run the Flat tier drew only 150 frames while a phone call was in progress, so
  that row is discarded. The script now sends no swipes during a call or when Jambo is not in
  front, and flags any tier that draws fewer than 300 frames.
- `adb install` took about 4 minutes, far longer than copying 40 MB over USB. That is not an
  app measurement; the phone probably held the install for a security check.

What this run does not show: anything about low-end or mid-range phones, which set the
targets; the reader (D-1 to D-3 need a renderer, which waits for Gate 1); backup and transfer
(D-6); reminders and battery (D-7); final sizes with real packs (D-8).
