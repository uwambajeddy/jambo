# Phase 4 spikes: downloads and validation results

Recorded 18 December 2026. This covers the approved downloads (Inter 4.1, Literata 3.103, libwebp 1.6.0, the Android 16 system image, and later the same day the Android 11 system image) and the checks run with them. It is spike evidence for the Phase 4 blueprint, not application code. No owner decision (DEC-01, DEC-10, DEC-11, DEC-12, DEC-13, DEC-17, DEC-21, P4-01 to P4-04) is made or implied here.

## Status: validation cycle closed (18 December 2026)

At the owner's direction, this Phase 4 validation cycle is closed. No more Android system images will be downloaded for now. The Android 16 and Android 11 images stay installed, and every script, log, archive and screenshot below is kept. Implementation of M2 Foundations starts alongside the remaining M1 work.

What this cycle did **not** establish, and where each item now sits:

| Not established | Why | Where it is picked up |
|---|---|---|
| Backup exclusion on Android 8, 9 and 10 | No image for those versions; no more downloads for now | D-6 on a reference phone running one of those versions, if DEC-17 keeps Android 8 as the floor |
| Device transfer on Android 11 | Android 11's test transport cannot simulate it | D-6 with two reference phones |
| Real Google Drive backup | Needs a test Google account on a phone | D-6 on a reference phone |
| Phone-to-phone transfer, including Samsung Smart Switch | Needs two phones; Samsung needs Samsung phones | D-6 with two reference phones |
| Any performance figure: scrolling, start-up, chapter load, search speed, memory, battery | Virtual devices are not evidence of phone performance | D-1, D-2, D-3, D-5, D-8 on the five reference phones (DEC-17) |
| React Native's own text line height and the final Bible text renderer | Needs a React Native build on a phone | D-4 and the renderer choice in M1, before the reader is built (Gate 1) |
| Reminder lateness over days, OEM battery managers, battery use | Needs real phones over seven days | D-7 on the five reference phones |
| WebP illustrations on real screens and density delivery | Desktop only so far | A look on the phones; bundletool check in M2 |

## Where each result comes from

Every result below carries one of these labels. They are not interchangeable.

| Label | What it is | What it can show | What it cannot show |
|---|---|---|---|
| **Desktop** | Windows 11 Pro laptop; Node.js; libwebp 1.6.0 tools; headless Microsoft Edge 159 | File contents, font tables, encoding sizes and image quality, browser rendering | Anything about Android behaviour or phone speed |
| **Virtual device** | Android 16 (API 36) Google APIs x86_64 system image, revision 7 (`jambo_spike_api36`), and, for D-6 only, Android 11 (API 30) AOSP x86_64 system image (`jambo_spike_api30`); both on the Android Emulator 37.2.12.0 with Windows Hypervisor Platform; 2 cores, 2 GB RAM, 1080 × 2400 at 420 dpi; no Google account, Play Store off (the Android 11 image has no Google services at all) | Android platform behaviour: text rendering, backup rules, alarms, broadcasts | Speed, battery, low-end phones, OEM changes (Samsung, Xiaomi, Tecno and others), real Google Drive backup, real phone-to-phone transfer |
| **Physical device** | The five reference phones | Everything above, on real hardware | — |

**No physical-device test has been run.** The five reference phones are still needed for D-1, D-2, D-3, D-5, D-7 (seven-day runs, battery and OEM behaviour), D-8 and the real-transfer part of D-6.

## Downloads

The first four were approved on 18 December 2026. The Android 11 image was approved separately the same day, after its download size was reported. The font and libwebp archives are kept unchanged under `downloads/`; the unpacked copies under `vendor/` are working copies.

| Item | Version | Official source | File kept | Bytes | SHA-256 |
|---|---|---|---|---|---|
| Inter | 4.1 (release v4.1, 2024-11-16, rsms/inter) | https://github.com/rsms/inter/releases/download/v4.1/Inter-4.1.zip | `downloads/inter-4.1/Inter-4.1.zip` | 33,707,794 (matches the GitHub release asset size) | `9883fdd4a49d4fb66bd8177ba6625ef9a64aa45899767dde3d36aa425756b11e` |
| Literata | 3.103 (release 3.103, 2023-05-19, googlefonts/literata) | https://github.com/googlefonts/literata/releases/download/3.103/3.103.zip | `downloads/literata-3.103/3.103.zip` | 17,546,949 (matches) | `f7fb973cafb26cf785cbebaeaf51c18f87c15a3bcf4d82a7d4857564db5b056d` |
| libwebp tools for Windows | 1.6.0 (`cwebp -version`: 1.6.0, libsharpyuv 0.4.2) | https://storage.googleapis.com/downloads.webmproject.org/releases/webp/libwebp-1.6.0-windows-x64.zip, linked from https://developers.google.com/speed/webp/download | `downloads/libwebp-1.6.0/libwebp-1.6.0-windows-x64.zip` and its `.asc` signature | 4,106,264 | `48886f506b21f62e4661f0f4cbfca19800897c385128e8902542d29a950c93f1` |
| Android 16 system image | `system-images;android-36;google_apis;x86_64`, revision 7 | https://dl.google.com/android/repository/sys-img/google_apis/x86_64-36_r07.zip, as listed in Google's SDK repository file `sys-img2` (the list SDK Manager reads) | Installed into the Android SDK; the zip was deleted after unpacking | 1,895,447,397 (1.77 GiB); 4.27 GiB unpacked | `b1bb0769d0bed7698e61f203d7dc9bf6e7c37cd01a39d0d8788a11186bc78160` (SHA-1 `c6bf44bdcd885bb902b4ba752d111a073ad7a817` matches Google's repository listing) |
| Android 11 system image | `system-images;android-30;default;x86_64` (AOSP, no Google APIs), repository revision 11; build `RSR1.210722.013.A2`, userdebug, test keys | https://dl.google.com/android/repository/sys-img/android/x86_64-30_r11.zip, as listed in Google's SDK repository file `sys-img2-4.xml` | Installed into the Android SDK; the zip was deleted after unpacking | 676,379,777 (645 MiB); 3.2 GB unpacked | `8d591034a4244a920d7a3ec274bb1734dd6474a3d8c11d0fce902010db3a13aa` (SHA-1 `5e4de3946d46f88856c35efcc4d797b381456347` matches Google's repository listing) |

Notes:

- **libwebp signature not verified.** The `.asc` file is an OpenPGP signature made on 2025-07-09 by key `6B0E6B70976DE303EDF2F601F9C3D6BDB8232B5D`. Google's download page does not publish a signing key or fingerprint, so the signature could not be checked against a trusted key. Only the checksum above is recorded.
- The Android image was sized from Google's repository listing before download (SDK Manager's own source). Android Studio's window could not be driven from here and no SDK command-line tools are installed.
- Already present and not downloaded: Android SDK platform 36, build-tools 36.1.0, platform-tools and the virtual-device software.
- Disk use: `downloads/` 55 MB, `vendor/` about 98 MB, the system image 4.27 GiB in the SDK. After the tests, at the owner's request, the virtual device `jambo_spike_api36` had its data and saved boot state removed (4.2 GB freed). Its configuration and the Android 16 system image are kept; it starts with fresh data next time. All evidence from it had already been copied into `out/`.
- Android 11 image: the AOSP image was chosen over the Google APIs one (revision 16, 1,438,186,618 bytes) because D-6 needs only Android's own backup service and test transport. Unpacked it takes 3.2 GB, about twice the roughly 1.5 GB estimated when the download size was reported. Its `source.properties` says revision 10 although the repository lists the file as revision 11; the checksum matches the revision 11 listing. After the tests the `jambo_spike_api30` virtual device's data and saved boot state were removed the same way (2.4 GB freed); its configuration and the image are kept. Free disk space afterwards: 36 GB.

## Licences

| Item | Licence | Copyright line | Kept at | Notes |
|---|---|---|---|---|
| Inter 4.1 | SIL Open Font License 1.1 | "Copyright (c) 2016 The Inter Project Authors" | `licences/Inter-4.1-LICENSE.txt` (copied from the archive) | No Reserved Font Name is declared, so subsetting and renaming are allowed. Each font's `name` table also carries the OFL text and URL. |
| Literata 3.103 | SIL Open Font License 1.1 | "Copyright 2017 The Literata Project Authors" | `licences/Literata-3.103-OFL.txt` (copied from the archive) | No Reserved Font Name. Same as above. |
| libwebp 1.6.0 | WebM Project software licence (a 3-clause BSD-style licence) plus Google's separate "Additional IP Rights Grant (Patents)" | "Copyright (c) 2010, Google Inc." (COPYING at tag v1.6.0) | Not in the archive. Sources: https://www.webmproject.org/license/software/ and https://chromium.googlesource.com/webm/libwebp/+/refs/tags/v1.6.0/COPYING, `.../PATENTS` | A build-time tool here; it does not ship in Jambo. The notice requirement applies to redistributing libwebp binaries or code. |
| Android system images (Android 16 and Android 11) | Android SDK licence (`android-sdk-license`, already accepted in this SDK before this work; the Android 11 image's repository entry names the same licence) | — | SDK `licenses/` folder | Used for testing only. |

The OFL requires the licence to travel with the fonts. When the fonts go into the app, the OFL text for both families belongs in the app's open-source notices.

## D-4 Fonts and glyphs

### Desktop: coverage, metrics and features (`fonts.mjs`, `out/fonts.json`, `out/fonts.log`)

| | Literata 3.103 (Regular, Italic, Medium, SemiBold, Bold) | Inter 4.1 (Regular, Italic, Medium, SemiBold, Bold) |
|---|---|---|
| Size per static TTF | 297 to 324 KB | 402 to 411 KB |
| Glyphs | 1,769 to 1,789 | 2,901 to 2,937 |
| Required characters missing | **U+202F narrow no-break space** (French spacing before ; ! ? and inside « »), **U+2011 non-breaking hyphen** | None |
| Optional set (tone marks, combining accents, arrows, superscripts) | All present | All present |
| Metrics | 1000 units per em; ascent 1177, descent 308, no gap; natural line height 1.485 em | 2048 units per em; ascent 1984, descent 494; natural line height 1.21 em |
| OpenType features | kern, liga, smcp and c2sc (small caps), tnum, pnum, lnum, onum, case, ss01, sups, frac, mark, locl, ccmp | kern, tnum, pnum, case, ss01, sups, frac, mark, mkmk, locl, ccmp (no liga, small caps or oldstyle figures) |

The required set covers Basic Latin, French letters and punctuation, typographic apostrophes, the Scripture marks in use (¶ § † ‡ • · ‐ ‑ — – … quotes and primes), figures and UI symbols. Swahili and Kinyarwanda need no letters outside Basic Latin; tone-marked vowels are in the optional set.

### Desktop: glyph sheet (`glyphsheet.mjs`, `out/glyphsheet.html`, `out/screens/d4-glyphsheet-desktop-edge.png`)

Rendered in headless Edge at scale 2, at 100% and 200% text size, in two 360 dp columns. Every sample line renders, including U+202F and U+2011 through the browser's fallback font. Small caps for "Lord" and both figure styles work. Text wraps cleanly at 200%. Sample lines are English, French, Swahili and Kinyarwanda words and phrases, labelled as not Scripture.

Line boxes (`out/line-box-overflow.log`, CSS model): Phase 3 headings set tighter than Literata's natural 1.485 em let descenders pass the bottom of the line box: title 22/28 by 0.8 dp, 28/36 by 0.8 dp, 40/48 by 2.9 dp. Inter verse numbers at 11/11 pass both edges by 1.1 dp. Body text (19/32), italic (17/24) and UI text (16/24, 14/20) stay inside. This matters where a container clips; it does not by itself mean clipping.

### Virtual device: native rendering (`android-probe/`, `out/screens/d4-android16-vd-*.png`, `out/avd/d4-clip.log`)

A throwaway probe app (not Jambo code) bundles the six fonts in use (Literata Regular, Italic and SemiBold; Inter Regular, Medium and SemiBold) and shows the same lines in native `TextView`s at the Phase 3 sizes. It was run at font scale 1.0 and 2.0, with font padding on and off: 16 screenshots.

- Every glyph renders in all four languages at both scales. Small caps (`smcp`) and both figure styles work.
- U+202F and U+2011 render through Android's fallback font. The fallback glyph is visually acceptable in the screenshots, but it comes from a different typeface.
- **No clipping in any style**: for every style, scale and padding setting, the measured ink stays inside the view (all overTop and overBottom values are negative; for example title 40/48 at scale 1.0 has 11.8 dp to spare at the bottom).
- Android 14 and later scale large text less than small text (non-linear font scaling). At 200%, title 40/48 is visibly less than twice as tall. Phase 3 layouts should expect that.
- **Caveat:** native `TextView` adds line height only between lines, while React Native's `Text` applies `lineHeight` differently. A single-line 11/11 verse number is 13.3 dp tall natively, not 11. The React Native reader must be checked again on the reference phones in M1. This virtual-device result does not validate the React Native text path.

### What D-4 still needs

- The React Native text check (needs an Expo/React Native build, which is implementation work and outside this approval).
- A choice for U+202F and U+2011 in Literata (see "Needs owner input").
- Font subsetting to cut the roughly 1 MB the six fonts add. The OFL allows it; no subsetting tool is installed (fontTools needs Python, which is not installed). It would be a build-pipeline step.
- Physical phones for the final pass, especially OEM font-scale and display-size settings.

## Illustrations: WebP at 1×, 2× and 3× (Desktop)

Scripts: `webp.mjs` (encode and measure), `webp-compare.mjs` (soft-edge figures and comparison sheets). Results: `out/webp.json`, `out/webp.log`, `out/webp-edges.json`, `out/webp-edges.log`, every encoded file under `out/webp/<setting>/`, and nine sheets `out/screens/webp-*-desktop-edge.png`.

**Originals preserved.** The nine PNGs in `Illustrations/` were only read. Their SHA-256 hashes were identical before and after both runs.

**Sources and slots.** File names are numbered differently from the ART ids, so they were matched by subject: file 1 = ART-01, 2a = ART-02a, 2b = ART-02b, 3 (hourglass) = ART-02c, 4 (path) = ART-03, 5 (tea) = ART-04, 6 (ribbon book) = ART-05, 7 (lamp) = ART-06, 8 (tied book) = ART-07. There is no ART-08 file yet. Each output is fitted inside its Phase 3 slot (for example ART-01's 342 × 300 dp, ART-02's 76 × 76 dp) at 1×, 2× and 3×, keeping the source's shape, and named for React Native (`name.webp`, `name@2x.webp`, `name@3x.webp`). Every source is larger than its 3× size, so nothing is upscaled.

**Problems found in the source files** (not changed; for the owner):

- **ART-02a and ART-02c have no transparency.** They are RGB PNGs with a solid black background, so they show as black squares on the light and the dark surface (see their sheets). They need re-exporting with transparency.
- The other seven store solid areas at alpha 250 to 254 (mostly 253) instead of 255, and fully transparent pixels as black. This is harmless on screen, but see the `-exact` note below.
- Each PNG carries a C2PA Content Credentials chunk (`caBX`). cwebp drops metadata by default, so the WebP files do not keep it. The PNG originals remain the record.
- No colour profile in any file, so they are treated as sRGB and no colour shift is expected from conversion.

**Settings compared** (all with `-resize` to the slot and `-metadata none`): lossless `-lossless -z 9`; near-lossless `-near_lossless 60 -z 9`; lossy `-q 90`, `-q 85` and `-q 75`, each with `-m 6 -sharp_yuv -alpha_q 100 -alpha_filter best`.

**Sizes** (all nine illustrations; PNG originals total 10,441,997 bytes):

| Setting | 1× | 2× | 3× | All three densities | Share of the PNGs |
|---|---|---|---|---|---|
| Lossless | 140,950 | 464,644 | 980,162 | 1,585,756 | 15.2% |
| Near-lossless 60 | 96,544 | 314,762 | 664,058 | 1,075,364 | 10.3% |
| Lossy q90 | 58,654 | 153,244 | 276,540 | 488,438 | 4.7% |
| **Lossy q85** | 51,036 | 132,564 | 239,702 | **423,302** | **4.1%** |
| Lossy q75 | 41,736 | 108,198 | 196,406 | 346,340 | 3.3% |

At q85 and 3×, ART-01 is 110 KB, ART-05 to ART-07 are 27 to 32 KB, and the five small pieces are 4 to 10 KB each. If the app bundle's density splits deliver one density per phone, as the blueprint expects, a 3× phone downloads about 240 KB of illustrations at q85. That delivery is not tested here; bundletool checks it in M1.

**Transparency.** Every file made from the seven RGBA sources keeps an alpha channel (`webpinfo` shows `ALPH` or a lossless alpha flag). Lossy alpha came back exactly equal to the reference (largest difference 0). Near-lossless changed alpha by at most 2 levels out of 255.

**Quality** against the lossless reference. "Overall" composites each image over the light surface (#FFFCF6); the dark surface (#211E28) gives the same figures for the lossy files, because their alpha is unchanged. "Soft edges" are the pixels with reference alpha 1 to 239, where halos would show. PSNR above about 40 dB is generally hard to see; SSIM is from libwebp's `get_disto`, over black.

| Setting | Scale | Overall PSNR (dB) | SSIM | Soft-edge PSNR (dB) | Soft-edge 99th-percentile difference (levels of 255) |
|---|---|---|---|---|---|
| Near-lossless 60 | 3× | 51.1 to 53.1 | 0.998 to 0.999 | 49.8 to 52.0 | 1.9 to 2.5 |
| q90 | 3× | 39.8 to 45.0 | 0.990 to 0.993 | 35.4 to 46.3 | 5.5 to 19.7 |
| q85 | 3× | 38.6 to 43.7 | 0.986 to 0.992 | 34.9 to 45.0 | 6.5 to 19.0 |
| q85 | 2× | 37.0 to 42.6 | 0.986 to 0.991 | 34.3 to 43.1 | 8.3 to 20.3 |
| q85 | 1× | 34.4 to 40.3 | 0.986 to 0.993 | 34.0 to 39.2 | 12.7 to 20.0 |
| q75 | 3× | 36.5 to 41.2 | 0.978 to 0.989 | 34.0 to 42.6 | 8.8 to 21.2 |

The lower end of each range is always one of the small 76 to 84 dp pieces; the large pieces score near the top. 1× files score lowest because small images suffer most from lossy colour subsampling; 1× is only used on low-density (about 160 dpi) screens.

**Visual check** (the nine sheets, desktop Edge at device scale 3, so 3× pixels show one to one): at true size, lossless, q85 and q75 cannot be told apart on either surface, and no image shows a light or dark fringe. At 6× zoom, q85 is very slightly softer than lossless, and q75 shows faint colour speckle in fine areas such as ART-04's steam and ART-07's leaf edge.

**`-exact` must not be combined with `-resize` for these files.** The first run encoded its lossless reference with `-exact`. With resizing, that darkened soft edges: the mean edge level over the light surface was 215.9 instead of 221.4 for ART-03 at 3×, a dark rim visible at zoom. The black colour stored under fully transparent pixels appears to bleed into the edges. The first run's files are kept as `out/webp-run1-exact-reference.*` and `out/webp-edges-run1-exact-reference.*`; every figure above comes from the second run, without `-exact`.

**Recommended default, to confirm on phone screens in M1:** lossy q85 with lossless alpha (`-q 85 -m 6 -sharp_yuv -alpha_q 100 -alpha_filter best`), no `-exact`. It is 4.1% of the PNG size and showed no visible difference at true size. Near-lossless 60 is the fallback if a piece shows artefacts on a phone, at about 2.5 times the size. This is an engineering default, not an owner decision; the phones and the final artwork may change it.

## D-6 Backup and transfer exclusion on Android 16 (Virtual device)

Probe variants, all built from one probe with markers seeded into every storage area Jambo would use (`files/SQLite/user.db` with its WAL, `databases/`, shared preferences, `files/packs/`, a root `app_` folder and external app files):

| Variant | Package | Backup settings |
|---|---|---|
| a, rules | `spike.jambo.probe.rules` | Phase 4 section 8 as proposed: `allowBackup="false"`, `dataExtractionRules` excluding every domain from `cloud-backup` and `device-transfer`, and `fullBackupContent` excluding every domain for Android 11 and earlier |
| b, control | `spike.jambo.probe.control` | `allowBackup="true"`, no rules: proves the method restores data |
| c, nobackup | `spike.jambo.probe.nobackup` | `allowBackup="false"` only |
| d, rules control | `spike.jambo.probe.rulescontrol` | Variant a's rules without the device-transfer `file` exclusion: proves the rules are read |
| e, legacy rules | `spike.jambo.probe.legacyrules` | Added for Android 11: `allowBackup="true"` with only variant a's `fullBackupContent` file, which excludes every domain |
| f, legacy control | `spike.jambo.probe.legacycontrol` | Added for Android 11: `allowBackup="true"` with a `fullBackupContent` file that leaves the `file` domain in: proves that file is read |

Method (`android-probe/backup-test.sh`): install, seed, back up with `bmgr backupnow` through Android's local test transport, uninstall, reinstall, check which markers came back, and list what the stored archive contains (`tarlist.mjs`). "Cloud" mode is the local transport with encryption on, standing in for cloud backup. "Transfer" mode sets the local transport's device-transfer flag. That flag is not on Android's documentation page, but the controls below show it works.

| Variant | Mode | Result |
|---|---|---|
| b control | Cloud | Backup succeeded (about 74 KB); all six markers restored. **The method works.** |
| c nobackup | Cloud | "Backup is not allowed"; nothing restored. Also shows that uninstalling clears the data. |
| c nobackup | Transfer | **Backup succeeded; the archive held every area** (user.db with its WAL and shm, packs, `databases/`, preferences, `app_` folder, external files; 76,288 bytes). `allowBackup="false"` alone does not stop device transfer on Android 16. |
| a rules | Cloud | "Backup is not allowed"; no archive; nothing restored. |
| a rules | Transfer | The transport rejected the package; no archive; nothing restored. |
| d rules control | Transfer | Backup succeeded; the archive held only `files/packs/TSTA.marker` and `files/SQLite/user.db` (with WAL and shm), the two items the control rules leave in. **The rules are read and applied.** |
| b control | Google transfer service (`D2dTransport`, test mode) | The backup ran, but reinstalling restored nothing even for the control, so this route is **inconclusive** and is not counted. |

In transfer mode, reinstalling restored nothing. For variant c the stored archive was still in place at the reinstall, so that empty restore is real. For variant d the script version used at the time deleted the stored archive before reinstalling (a flaw found and fixed during the Android 11 runs, see below), so d's empty restore shows nothing either way; its archive contents are still valid. The cloud-mode control b ran before that step was added, so its restore stands. For transfer mode the evidence is therefore what reached the archive, not what came back.

**Virtual-device result: pass.** On Android 16, the proposed rule set kept every Jambo storage area out of both cloud-style backup and device transfer, and `allowBackup="false"` on its own would not have.

Not covered yet: Android 8 to 10 (Android 11 is in the next section); real Google Drive backup (needs a test Google account); real phone-to-phone transfer and Samsung Smart Switch (needs two reference phones). The rules do not list Android's device-protected storage areas (`device_root` and others). Jambo does not plan to use them; listing them too would cost nothing.

## D-6 Backup exclusion on Android 11 (Virtual device, separate evidence)

Run on 18 December 2026 on the Android 11 (API 30) AOSP image, virtual device `jambo_spike_api30`. This is virtual-device evidence for Android 11 only. It does not cover Android 8 to 10, real Google Drive backup, phone-to-phone transfer, Samsung Smart Switch or any physical phone, and it does not replace those tests.

**Why Android 11 matters.** On Android 11 and earlier, Android ignores `dataExtractionRules` and reads `allowBackup` and the older `fullBackupContent` rule file instead. Jambo's proposed configuration (variant a) sets both for that reason.

**Set-up differences from Android 16.**

- Backup Manager is switched off on this image by default; it was switched on with `bmgr enable true` before the tests.
- The image has no Google transport. Android's local test transport was already the selected transport, and the script now puts back whichever transport was selected before it ran.
- Android 11's local test transport understands only `fake_encryption_flag` and `non_incremental_only`; `is_encrypted` and `is_device_transfer` are not in it (string count in its code: 0; `out/avd/d6-api30-localtransport-check.txt`). "Cloud" mode here is therefore the local transport with `fake_encryption_flag=true`.
- **Device transfer cannot be simulated on this image.** With no device-transfer flag in the local transport and no Google transport, there is no way to request a transfer-type backup. Android's documentation says that before Android 12, `allowBackup="false"` also switches off device-to-device transfer and `fullBackupContent` governs both routes; that is documented behaviour, not tested here.

Same probe and method as on Android 16 (`android-probe/backup-test.sh`), with two variants added (e and f, in the variant table above) because variant a's `allowBackup="false"` stops backup before Android reads any rule file. Variant e tests Jambo's `fullBackupContent` file on its own; f is its control.

| Variant | Mode | Result |
|---|---|---|
| b control | Cloud | Backup succeeded (76,288 bytes, every area); all six markers restored. **The method works on Android 11.** |
| a rules (Jambo's proposed configuration) | Cloud | "Backup is not allowed"; no archive; nothing restored. |
| c nobackup | Cloud | "Backup is not allowed"; no archive; nothing restored. |
| d rules control | Cloud | "Backup is not allowed" (it also sets `allowBackup="false"`); no archive; nothing restored. |
| e legacy rules | Cloud | "Transport rejected package because it wasn't able to process it at the time", the same message variant a gave on Android 16 in transfer mode; no archive; nothing restored. **Jambo's `fullBackupContent` file on its own also keeps every area out.** |
| f legacy control | Cloud | Backup succeeded (55,296 bytes); the archive held only `files/packs/TSTA.marker` and `files/SQLite/user.db` with its WAL and shm, the items this control leaves in. **The `fullBackupContent` file is read and applied.** |

Archives and logs: `out/avd/d6-api30-local-{a..f}.log`, `out/avd/d6-archives/api30-local-{a..f}.tar` (empty files where nothing was stored), Android's backup log lines in `out/avd/d6-api30-logcat-backup.txt`.

**An unexplained restore result in f.** Android did run a restore for f at reinstall: the log shows it connecting to the app and finishing in about 55 ms. Yet neither of the two archived files came back. A likely reason is that Android also checks each restored file against the app's `fullBackupContent` rules, and the control's `<exclude domain="root" path="." />` may count as covering the whole app data folder, `files/` included. That is not proven. It does not affect Jambo, whose rules exclude everything anyway, but it means f proves the rule file is read at backup time only.

**A flaw in the test script, found and fixed.** In the first Android 11 run, the control b restored nothing. The cause was the script: it deleted the stored archive before the reinstall, so no restore was possible. The deletion now happens after the restore check, and all six variants were run again; every figure above is from the second run. The first run's logs and archives are kept as `out/avd/d6-api30-run1-local-*.log` and `out/avd/d6-archives/api30-run1-local-*.tar`. The same flaw affected one Android 16 result, the restore for variant d in transfer mode (see the Android 16 section).

**Virtual-device result for Android 11: pass, for cloud-style backup.** Jambo's proposed configuration backed up nothing, and its `fullBackupContent` file kept every area out even with `allowBackup="true"`. Device transfer on Android 11, Android 8 to 10, real Google Drive backup and real phone-to-phone transfer remain untested.

## D-7 Reminders (Virtual device, functional only)

Probe: reminders are saved as a local wall time plus a method, and armed for the next occurrence in the current time zone. Methods: **window**, `setWindow` with a 10-minute window; **idle**, `setAndAllowWhileIdle`; **exact**, `setExactAndAllowWhileIdle`, used only if `canScheduleExactAlarms()` allows it and otherwise downgraded to window. A receiver re-arms on `BOOT_COMPLETED`, `TIMEZONE_CHANGED`, `TIME_SET` and `MY_PACKAGE_REPLACED`. Times are device clock times (Africa/Johannesburg unless noted). Without the R4 re-arm, ids 9 and 10 would have fired at 11:27 Tehran time. The zone was set back to Africa/Johannesburg afterwards.

Permissions on a fresh install targeting API 36: `canScheduleExactAlarms()` returned **false** (app-op at its default), as Android's documentation says. `POST_NOTIFICATIONS` was not granted until asked for; it was granted with `pm grant` for these tests.

| Round | Conditions | Reminder | Planned | Fired | Late by |
|---|---|---|---|---|---|
| R1 | Screen on, device active | id 1, window | 08:29 | 08:29:07 | 7 s |
| R1 | | id 2, idle | 08:29 | 08:29:07 | 7 s |
| R1 | | id 3, exact, downgraded to window (no permission) | 08:30 | 08:31:50 | 110 s |
| R2 | Forced deep Doze: battery unplugged, screen off, `deviceidle force-idle`; idle ended 08:55:30 | id 5, idle | 08:42 | 08:43:56, while in Doze | 116 s |
| R2 | | id 4, window | 08:42 | 08:55:33, 3 s after Doze ended | 813 s |
| R3 | Reboot about 08:57; boot finished 08:58:05; `BOOT_COMPLETED` reached the app 08:59:44 and both were re-armed | id 6, window | 09:04 | 09:05:31 | 91 s |
| R3 | | id 7, idle | 09:04 | 09:05:31 | 91 s |
| U1 | App reinstalled over itself (`install -r`) at 09:08:38; `MY_PACKAGE_REPLACED` arrived and re-armed; exactly one alarm pending afterwards | id 8, idle | 09:15 | 09:15:35 | 35 s |
| R4 | Zone set to Africa/Nairobi (UTC+3) at 10:16 local; both armed for 10:57 there. Zone then set to Asia/Tehran (UTC+3:30) at 10:47 local: `TIMEZONE_CHANGED` arrived and both were re-armed for 10:57 Tehran time, 30 minutes earlier in absolute time | id 9, idle | 10:57 Tehran | 11:01:32 Tehran | 272 s |
| R4 | | id 10, window | 10:57 Tehran | 11:01:32 Tehran | 272 s |

**Delivery windows (read from `dumpsys alarm` after arming).** Android records how late it may deliver each alarm. For `setWindow` it is the 10 minutes asked for. For `setAndAllowWhileIdle` Android sets it itself:

| Armed ahead by | Window Android gave `setAndAllowWhileIdle` |
|---|---|
| about 6 minutes (R3, U1) | 3 min 11 s; 4 min 46 s |
| about 9 minutes (R4, after the zone change) | 6 min 57 s |
| 40 minutes (R4, before the zone change) | 30 min 3 s |
| about 55 minutes (id 11, re-armed when the zone was set back) | 41 min 27 s |
| about 23.4 to 23.7 hours (ids 11 and 13, armed for the next day) | **1 hour** |

The day-ahead and 55-minute cases are saved in `out/avd/d7-dumpsys-alarm-final.txt`; the others were read on screen during the rounds. That is 75% of the lead time, capped at one hour, which matches the rule in Android's alarm service. The rounds above armed reminders only minutes ahead, so they did not show this. A daily reminder armed a day or more ahead may legitimately arrive up to an hour late. How late phones actually deliver within that window is unmeasured.

**What expo-notifications does (source read, not tested).** In the expo/expo repository's main branch (read 18 December 2026), `ExpoSchedulingDelegate.kt` uses `setAndAllowWhileIdle` when `canScheduleExactAlarms()` is false. It uses `setExactAndAllowWhileIdle`, or `setAlarmClock` for alarm-clock triggers, only when exact alarms are allowed. It arms only the next occurrence of a repeating trigger. Its receiver re-arms on `BOOT_COMPLETED`, `REBOOT`, the quick-boot actions and `MY_PACKAGE_REPLACED`, but not on `TIMEZONE_CHANGED` or `TIME_SET`. The version pinned in M1 must be checked against this.

What this shows on the virtual device:

- Re-arming works after reboot, app update and time-zone change when the app has receivers for them. After the reboot, the boot broadcast came about 100 s after boot finished, so a reminder due in the first minutes after a restart may be late.
- `setAndAllowWhileIdle` still delivers during Doze. Plain `setWindow` waits until Doze ends or a maintenance window comes, which can be far past 10 minutes.
- Neither inexact method on its own guarantees the 10-minute target (NFR-021) for reminders armed a day or more ahead. The blueprint keeps 28 days of reminders armed (Section 8), so every one of them is in the one-hour case. This is a question for the owner (see "Needs owner input"), to be settled with D-7's phone measurements.
- Exact alarms are off by default for this target (`canScheduleExactAlarms()` false), which agrees with the blueprint's inexact-only design.
- In U1 the receiver re-armed anyway, so whether Android itself kept the alarm across the update was not isolated. The pending-alarm count before the update was not read correctly, so it is not recorded.

Not covered: seven days per phone, battery use (NFR-020), actual lateness inside Android's windows, OEM battery managers and "auto-start" settings, Doze over hours with real maintenance windows, the notification-permission prompt flow, and the exact-alarm settings screen. These need the reference phones.

## Not done, and why

| Item | Why it is blocked | What unblocks it |
|---|---|---|
| D-1, D-2, D-3, D-5, D-8 | Performance and interaction tests need real phones; the virtual device is not evidence of low-end performance | The five reference phones (DEC-17) |
| D-6 on Android 8 to 10, device transfer on Android 11, Drive backup, phone-to-phone and Samsung transfer | No Android 8 to 10 image downloaded; Android 11's test transport cannot simulate device transfer; no test Google account; no phones | Reference phones on those versions (no further images this cycle, owner decision of 18 December); test account; two phones |
| D-7 seven-day, battery and OEM runs | Needs the phones | The five reference phones |
| React Native text line-height check | Needs an Expo/React Native build: npm downloads and app scaffolding are outside this approval | M1, or a separate approval for a throwaway RN probe |
| Font subsetting | No subsetting tool installed (needs Python and fontTools) | A separate approval, or a build-pipeline step in M1 |
| libwebp signature check | Google publishes no signing key or fingerprint for these archives | None found; the checksum is recorded instead |

## Needs owner input

These are questions, not decisions taken here.

1. **Literata's missing U+202F and U+2011.** Options: map U+202F to U+00A0 and U+2011 to U+2010 when building content packs (a text change in Scripture packs, so it should be agreed with the translation licensing terms); leave them to Android's fallback font (renders, but in another typeface); or subset a patched Literata (the OFL allows modified versions under another name).
2. **The 10-minute reminder target (NFR-021).** With exact alarms off, expo-notifications arms reminders that Android may deliver up to an hour late when they are set a day or more ahead. Options to measure in D-7 before choosing: accept that window and reword NFR-021 (for example "usually within 10 minutes, at most an hour when the phone has been idle"); add a small native module that arms a `setWindow` alarm beside the `setAndAllowWhileIdle` one, so that whichever fires first is used; or offer exact reminders as an opt-in permission, after checking Google Play's policy on exact alarms. Separately, Jambo needs its own time-zone-change receiver if reminders must move with the zone while the app is closed, since expo-notifications has none.
3. **ART-02a and ART-02c backgrounds.** These two PNGs have a solid black background and no transparency, so they show as black squares on both the light and the dark surface. They need re-exporting with transparency before conversion. The originals were not changed.
4. **Older Android image for D-6.** Resolved. The owner approved the Android 11 image, and its results are recorded above. On 18 December the owner closed the validation cycle: no further images for now, so Android 8 to 10 are left to the reference phones.
5. **Large files in git.** `downloads/` (55 MB) and `vendor/` (about 98 MB) are not committed. Keep them in the repository, keep them out with `.gitignore` and rely on the recorded checksums, or move them to other storage.
6. **Virtual device cleanup.** Resolved: the owner chose to keep the Android 16 image for later functional checks and allowed the virtual device's data to be removed. Both virtual devices (`jambo_spike_api36`, `jambo_spike_api30`) now hold only their configuration; both images are kept (4.27 GiB and 3.2 GB). The owner asked for the Android 11 image to stay installed for now.
7. Still awaiting the owner, unchanged by this work: DEC-01, DEC-10, DEC-11, DEC-12, DEC-13, DEC-17, DEC-21 and P4-01 to P4-04.

## Files

| Path | What |
|---|---|
| `fonts.mjs` | Desktop font analysis: coverage, metrics, features, licence fields |
| `glyphsheet.mjs` | Desktop glyph sheet and line-box overflow table |
| `webp.mjs`, `webp-compare.mjs` | Desktop WebP encoding, measurement and comparison sheets |
| `tarlist.mjs` | Lists the entries in Android backup archives and the markers each holds |
| `android-probe/` | Throwaway Android probe (Java, no Gradle): `build.sh` (six variants, a to f), `backup-test.sh`, manifest template, backup rule files (including `res/xml/backup_rules_legacy.xml` and its control `backup_rules_legacy_control.xml`), sources |
| `out/avd/d6-api30-*`, `out/avd/d6-archives/api30-*` | Android 11 D-6 evidence: run-2 logs and archives (the results), run-1 logs and archives (kept, invalid restores), the test-transport check and Android's backup log lines |
| `out/avd/probe-build-2-six-variants.log` | Build log for the six probe variants |
| `out/fonts.json`, `out/fonts.log`, `out/line-box-overflow.*`, `out/glyphsheet.html` | Desktop font results |
| `out/webp.json`, `out/webp.log`, `out/webp/` | Desktop WebP results and every encoded file |
| `out/avd/` | Virtual-device logs: build, backup runs (`d6-*.log`), archives (`d6-archives/`), clipping (`d4-clip.log`), the probe reminder log from R2 onwards (`d7-reminders-device-log.txt`), the final alarm table (`d7-dumpsys-alarm-final.txt`), logcat captures (`logcat-probe*.log`; R1 is in `logcat-probe.log`) |
| `out/screens/` | Desktop renders (`*-desktop-edge.png`) and virtual-device screenshots (`*-android16-vd-*.png`) |
| `out/results.json`, `out/run.log`, `out/tests.log` | Earlier desktop spikes already reported in the blueprint (search, canon, pack checks) |
| `downloads/`, `vendor/`, `licences/` | Original archives, unpacked copies, licence texts |
