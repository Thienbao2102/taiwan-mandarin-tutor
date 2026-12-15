#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID_DIR="$ROOT_DIR/android"
BUILD_DIR="$ANDROID_DIR/build"
DIST_DIR="$ANDROID_DIR/dist"
SDK_DIR="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="$SDK_DIR/build-tools/35.0.0"
ANDROID_JAR="$SDK_DIR/platforms/android-35/android.jar"
KEYSTORE="$ANDROID_DIR/xiaomei-release.jks"
OUT_APK="$DIST_DIR/XiaoMei-AI-v1.2.0.apk"

echo "==> [1/6] Building Tailwind CSS bundle for Android..."
cd "$ROOT_DIR"
./node_modules/.bin/tailwindcss \
  -i "$ROOT_DIR/android-src/styles.css" \
  -o "$ANDROID_DIR/assets/www/app.css" \
  --minify

echo "==> [2/6] Bundling standalone React + Taiwan Chinese engine with esbuild..."
./node_modules/.bin/esbuild "$ROOT_DIR/android-src/main.tsx" \
  --bundle \
  --minify \
  --format=iife \
  --platform=browser \
  --target=es2020 \
  --jsx=automatic \
  --define:process.env.NODE_ENV='"production"' \
  --outfile="$ANDROID_DIR/assets/www/app.js"

echo "==> [3/6] Compiling Android resources with aapt2..."
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/res_flat" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex" "$DIST_DIR"

"$BUILD_TOOLS/aapt2" compile --dir "$ANDROID_DIR/res" -o "$BUILD_DIR/res_flat/resources.zip"

"$BUILD_TOOLS/aapt2" link \
  -o "$BUILD_DIR/app-unsigned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$ANDROID_DIR/AndroidManifest.xml" \
  --java "$BUILD_DIR/gen" \
  -A "$ANDROID_DIR/assets" \
  "$BUILD_DIR/res_flat/resources.zip" \
  --auto-add-overlay

echo "==> [4/6] Compiling Java sources and converting to DEX..."
javac --release 11 \
  -classpath "$ANDROID_JAR" \
  -d "$BUILD_DIR/classes" \
  "$BUILD_DIR/gen/com/xiaomei/taiwanmandarin/R.java" \
  "$ANDROID_DIR/src/com/xiaomei/taiwanmandarin/MainActivity.java"

"$BUILD_TOOLS/d8" \
  --min-api 26 \
  --lib "$ANDROID_JAR" \
  --output "$BUILD_DIR/dex" \
  $(find "$BUILD_DIR/classes" -name "*.class")

echo "==> [5/6] Packaging DEX into APK & running zipalign..."
cp "$BUILD_DIR/app-unsigned.apk" "$BUILD_DIR/app-with-dex.apk"
(cd "$BUILD_DIR/dex" && zip -q -u "$BUILD_DIR/app-with-dex.apk" classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD_DIR/app-with-dex.apk" "$BUILD_DIR/app-aligned.apk"

echo "==> [6/6] Signing APK (v2 + v3) and verifying..."
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass xiaomei2026 \
    -keypass xiaomei2026 \
    -alias xiaomei \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=XiaoMei AI, OU=Mobile, O=XiaoMei Language, L=Taipei, C=TW" >/dev/null 2>&1
fi

"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-key-alias xiaomei \
  --ks-pass pass:xiaomei2026 \
  --key-pass pass:xiaomei2026 \
  --out "$OUT_APK" \
  "$BUILD_DIR/app-aligned.apk"

"$BUILD_TOOLS/apksigner" verify --verbose "$OUT_APK"
ls -lh "$OUT_APK"
echo "==> DONE! APK ready at: $OUT_APK"
