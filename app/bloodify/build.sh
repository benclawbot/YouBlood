#!/bin/bash
# Keep the familiar Bloodify build entry point. No Spotify helper is built.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "$(uname -s)" != Darwin ]]; then
  echo "The YouBlood Mac container needs macOS and Xcode Command Line Tools. See README for the web player." >&2
  exit 1
fi
mkdir -p out
tmp=$(mktemp -d "$PWD/out/.youblood-XXXXXX")
trap 'rm -rf "$tmp"' EXIT
app="$tmp/YouBlood.app"
mac=app/youblood/mac
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" "$tmp/App.iconset"
xcrun clang -O2 -fobjc-arc -mmacosx-version-min=15.0 -framework Cocoa -framework WebKit \
  "$mac/main.m" -o "$app/Contents/MacOS/YouBlood"
for s in 16 32 128 256 512; do
  sips -z "$s" "$s" "$mac/icon.png" --out "$tmp/App.iconset/icon_${s}x${s}.png" >/dev/null
  sips -z "$((s*2))" "$((s*2))" "$mac/icon.png" --out "$tmp/App.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$tmp/App.iconset" -o "$app/Contents/Resources/YouBlood.icns"
cp "$mac/Info.plist" "$app/Contents/"
cp LICENSE dist/fonts/*-OFL.txt "$app/Contents/Resources/"
plutil -lint "$app/Contents/Info.plist"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
if [[ -e out/YouBlood.app ]]; then
  mv out/YouBlood.app "out/YouBlood-$(date +%Y%m%d-%H%M%S)-$$.app"
fi
mv "$app" out/YouBlood.app
echo "Built out/YouBlood.app"
