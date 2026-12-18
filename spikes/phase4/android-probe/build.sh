#!/usr/bin/env bash
# Builds the Phase 4 probe APKs with the Android SDK's command-line tools only
# (aapt2, javac, d8, zipalign, apksigner). No Gradle, no npm. Output: build/*.apk
#
# Variants (installable side by side):
#   a  spike.jambo.probe.rules    Jambo's proposed config: allowBackup=false + dataExtractionRules + fullBackupContent
#   b  spike.jambo.probe.control  positive control: allowBackup=true, no rules
#   c  spike.jambo.probe.nobackup allowBackup=false only, no rules
#   d  spike.jambo.probe.rulescontrol  the proposed rules minus the device-transfer "file" exclusion (parsing control)
#   e  spike.jambo.probe.legacyrules   allowBackup=true + fullBackupContent only (tests the Android 11-and-lower rules themselves)
#   f  spike.jambo.probe.legacycontrol e minus the "file" exclusion (parsing control for fullBackupContent)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_HOME:-$LOCALAPPDATA/Android/Sdk}"
BT="$SDK/build-tools/36.1.0"
JAR="$SDK/platforms/android-36/android.jar"
JBR="/c/Program Files/Android/Android Studio/jbr/bin"
export PATH="$JBR:$PATH"
B="$HERE/build"
mkdir -p "$B"; rm -rf "$B"/*; mkdir -p "$B/res/font" "$B/gen" "$B/classes" "$B/dex"

# Fonts as resources (lower-case names, as Android requires).
V="$HERE/../vendor"
cp "$V/literata-3.103/fonts/ttf/Literata-Regular.ttf" "$B/res/font/literata_regular.ttf"
cp "$V/literata-3.103/fonts/ttf/Literata-Italic.ttf" "$B/res/font/literata_italic.ttf"
cp "$V/literata-3.103/fonts/ttf/Literata-SemiBold.ttf" "$B/res/font/literata_semibold.ttf"
cp "$V/inter-4.1/extras/ttf/Inter-Regular.ttf" "$B/res/font/inter_regular.ttf"
cp "$V/inter-4.1/extras/ttf/Inter-Medium.ttf" "$B/res/font/inter_medium.ttf"
cp "$V/inter-4.1/extras/ttf/Inter-SemiBold.ttf" "$B/res/font/inter_semibold.ttf"
cp -r "$HERE/res/." "$B/res/"

"$BT/aapt2" compile --dir "$B/res" -o "$B/res.zip"

if [ ! -f "$B/../probe.keystore" ]; then
  keytool -genkeypair -keystore "$B/../probe.keystore" -storepass probepass -keypass probepass \
    -alias probe -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Jambo Phase 4 probe (throwaway)" >/dev/null 2>&1
fi

build_variant() {
  local id="$1" pkg="$2" label="$3" attrs="$4"
  local m="$B/$id/AndroidManifest.xml"; mkdir -p "$B/$id"
  sed -e "s#@PACKAGE@#$pkg#" -e "s#@LABEL@#$label#" -e "s#@BACKUP_ATTRS@#$attrs#" "$HERE/AndroidManifest.template.xml" > "$m"
  "$BT/aapt2" link -o "$B/$id/base.apk" -I "$JAR" --manifest "$m" "$B/res.zip" \
    --java "$B/gen" --custom-package spike.jambo.probe --auto-add-overlay
  if [ ! -f "$B/dex/classes.dex" ]; then
    javac --release 11 -nowarn -cp "$JAR" -d "$B/classes" "$B/gen/spike/jambo/probe/R.java" "$HERE"/src/spike/jambo/probe/*.java
    (cd "$B/classes" && find . -name '*.class' > ../classlist.txt)
    (cd "$B/classes" && "$BT/d8.bat" --release --min-api 26 --lib "$(cygpath -w "$JAR")" --output "$(cygpath -w "$B/dex")" $(cat ../classlist.txt))
  fi
  cp "$B/$id/base.apk" "$B/$id/unsigned.apk"
  jar -u -M -f "$B/$id/unsigned.apk" -C "$B/dex" classes.dex
  "$BT/zipalign" -p -f 4 "$B/$id/unsigned.apk" "$B/$id/aligned.apk"
  "$BT/apksigner.bat" sign --ks "$(cygpath -w "$B/../probe.keystore")" --ks-pass pass:probepass --key-pass pass:probepass \
    --out "$(cygpath -w "$B/probe-$id.apk")" "$(cygpath -w "$B/$id/aligned.apk")"
  echo "built $B/probe-$id.apk ($pkg)"
}

build_variant a spike.jambo.probe.rules "Probe rules" 'android:allowBackup="false" android:fullBackupContent="@xml/backup_rules_legacy" android:dataExtractionRules="@xml/data_extraction_rules"'
build_variant b spike.jambo.probe.control "Probe control" 'android:allowBackup="true"'
build_variant c spike.jambo.probe.nobackup "Probe nobackup" 'android:allowBackup="false"'
build_variant d spike.jambo.probe.rulescontrol "Probe rules control" 'android:allowBackup="false" android:fullBackupContent="@xml/backup_rules_legacy" android:dataExtractionRules="@xml/data_extraction_rules_control"'
build_variant e spike.jambo.probe.legacyrules "Probe legacy rules" 'android:allowBackup="true" android:fullBackupContent="@xml/backup_rules_legacy"'
build_variant f spike.jambo.probe.legacycontrol "Probe legacy control" 'android:allowBackup="true" android:fullBackupContent="@xml/backup_rules_legacy_control"'
