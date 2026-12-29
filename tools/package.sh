#!/usr/bin/env bash
# Builds what a release has for this machine, in dist/: the program, the library and a Python wheel.
#   tools/package.sh linux-x86_64|linux-arm64|macos-arm64|windows-x86_64
set -euo pipefail
cd "$(dirname "$0")/.."
name=$1 program=hematex target=()
mkdir -p dist
case $name in
  linux-x86_64)   library=libhematex.so    tag=manylinux_2_34_x86_64  target=(--target x86_64-unknown-linux-musl); export BLOOD_CPU=x86-64-v2 ;;
  linux-arm64)    library=libhematex.so    tag=manylinux_2_34_aarch64 target=(--target aarch64-unknown-linux-musl) ;;
  macos-arm64)    library=libhematex.dylib tag=macosx_11_0_arm64 ;;
  windows-x86_64) library=hematex.dll      tag=win_amd64 program=hematex.exe; export BLOOD_CPU=x86-64-v2 ;;
esac
stage=$(mktemp -d)
cp -r python/. "$stage"
cp LICENSE OFL.txt "$stage"
blood build command.main ${target[@]+"${target[@]}"} -o "$stage/hematex/$program"
case $name in linux-*) export BLOOD_CC=$PWD/tools/cc-portable.sh ;; esac
blood build capi --emit cdylib --emit-header "$stage/hematex.h" -o "$stage/hematex/$library"
python3 -m pip -q wheel --no-deps -w "$stage/wheel" "$stage"
python3 -m pip -q install wheel
python3 -m wheel tags --remove --platform-tag "$tag" "$stage"/wheel/*.whl
cp "$stage"/wheel/*.whl dist/
tar czf "dist/hematex-$name.tar.gz" -C "$stage/hematex" "$program" "$library" -C "$stage" hematex.h LICENSE OFL.txt
rm -rf "$stage"
ls -l dist
