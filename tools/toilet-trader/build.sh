#!/usr/bin/env bash
# Rebuilds toilet-trader/ from the Toilet Trader source: tools/toilet-trader/build.sh <Toilet-Trader checkout> <work folder>
# Needs cmake, ninja, git and python3 with venv. The first run downloads Qt and Emscripten (about 3 GB unpacked).
set -euo pipefail
SRC=$(realpath "$1"); mkdir -p "$2"; WORK=$(realpath "$2")
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/../.." && pwd)/toilet-trader
QT=6.8.3; EM=3.1.56   # the Emscripten version that Qt 6.8 is built with

if [ ! -d "$WORK/qt/$QT/wasm_singlethread" ]; then
  python3 -m venv "$WORK/venv"
  "$WORK/venv/bin/pip" install -q "aqtinstall==3.2.*"
  "$WORK/venv/bin/aqt" install-qt linux desktop $QT linux_gcc_64 -O "$WORK/qt"
  "$WORK/venv/bin/aqt" install-qt all_os wasm $QT wasm_singlethread -O "$WORK/qt"
  chmod +x "$WORK/qt/$QT/wasm_singlethread/bin/"*
  # Only the Material style is used: leave the others out of the download.
  sed -i -E '/import QtQuick.Controls.(Fusion|FluentWinUI3|Imagine|Universal|Windows|macOS|iOS)/d' \
    "$WORK/qt/$QT/wasm_singlethread/qml/QtQuick/Controls/qmldir"
fi
if [ ! -d "$WORK/emsdk/upstream" ]; then
  git clone --depth 1 https://github.com/emscripten-core/emsdk "$WORK/emsdk"
  "$WORK/emsdk/emsdk" install $EM
  "$WORK/emsdk/emsdk" activate $EM
fi
source "$WORK/emsdk/emsdk_env.sh"

# Work on a copy with the browser changes (file picker, downloads, saved data) applied.
rm -rf "$WORK/src"
git clone -q "$SRC" "$WORK/src"
git -C "$WORK/src" apply "$HERE/browser.patch"
"$WORK/qt/$QT/wasm_singlethread/bin/qt-cmake" -S "$WORK/src" -B "$WORK/build" -G Ninja -DCMAKE_BUILD_TYPE=MinSizeRel \
  -DQT_HOST_PATH="$WORK/qt/$QT/gcc_64" -DQUANTPREP_BUILD_TESTS=OFF
cmake --build "$WORK/build"

cp "$WORK/build/app/qtloader.js" "$OUT/"
cp "$WORK/build/app/QuantPrep.js" "$OUT/ToiletTrader.js"
gzip -9 -n -c "$WORK/build/app/QuantPrep.wasm" > "$OUT/ToiletTrader.wasm.gz"
# A new address for each build, so browsers never mix files from two builds.
BUILD=$(cat "$OUT/ToiletTrader.wasm.gz" "$OUT/ToiletTrader.js" "$OUT/qtloader.js" | sha256sum | cut -c1-10)
sed -i -E "s/BUILD = \"[^\"]+\"/BUILD = \"$BUILD\"/" "$OUT/run.js"
sed -i -E "s/\?v=[0-9a-z.]+\"/?v=$BUILD\"/" "$OUT/index.html"
echo "Built Quant Prep App $(sed -nE 's/^project\(QuantPrep VERSION ([0-9.]+).*/\1/p' "$SRC/CMakeLists.txt") as $BUILD"
