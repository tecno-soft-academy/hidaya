#!/bin/bash
# بناء APK من غير Gradle. المفتاح وكلمة السر من برّه (أسرار الـ CI أو ملف مؤقت)، مش في الريبو.
set -e
JAVA_HOME=${JAVA_HOME:-/tmp/jdk17}
export PATH="$JAVA_HOME/bin:$PATH"
SDK=${ANDROID_SDK_ROOT:-/tmp/android}
BT=$SDK/build-tools/34.0.0
PLAT=$SDK/platforms/android-34/android.jar
SRC=$(cd "$(dirname "$0")" && pwd)
B=/tmp/apkbuild
: "${ADHAN_KEYSTORE:?set ADHAN_KEYSTORE to a keystore path}"
: "${ADHAN_KEYSTORE_PASS:?set ADHAN_KEYSTORE_PASS}"
rm -rf $B && mkdir -p $B/gen $B/classes $B/dex
cd $SRC
$BT/aapt2 compile --dir res -o $B/res.zip
$BT/aapt2 link -I $PLAT --manifest AndroidManifest.xml -o $B/base.apk $B/res.zip -A assets \
  --java $B/gen --min-sdk-version 23 --target-sdk-version 34 --version-code 3 --version-name 1.1 --auto-add-overlay
find java $B/gen -name '*.java' > $B/sources.txt
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath $PLAT -cp $PLAT -d $B/classes @$B/sources.txt
jar cf $B/classes.jar -C $B/classes .
$BT/d8 --lib $PLAT --min-api 23 --release --output $B/dex $B/classes.jar
cp $B/base.apk $B/unsigned.apk
cd $B && cp dex/classes.dex . && zip -q -j unsigned.apk classes.dex
$BT/zipalign -f 4 $B/unsigned.apk $B/aligned.apk
$BT/apksigner sign --ks "$ADHAN_KEYSTORE" --ks-pass env:ADHAN_KEYSTORE_PASS \
  --key-pass env:ADHAN_KEYSTORE_PASS --out $B/hidaya-adhan.apk $B/aligned.apk
$BT/apksigner verify --print-certs $B/hidaya-adhan.apk | head -3
echo "signed: $B/hidaya-adhan.apk"
