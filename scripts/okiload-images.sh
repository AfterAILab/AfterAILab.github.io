#!/usr/bin/env bash
# Okiload のページ(public/okiload/)が使うアイコンと OG 画像を、Okiload リポジトリのアプリアイコンから作る。
#
#   scripts/okiload-images.sh [Okiload リポジトリの場所(既定: このリポジトリの隣の okiload)]
#
# 元は design/app-icon/app-1024.png(1024 px の中に 824 px の角丸タイル、余白 100 px)。
# アイコンを差し替えたら再実行する。要: ImageMagick(magick)、cwebp、macOS の Georgia とヒラギノ明朝・角ゴ(見出しはページと同じ書体)。
# メニューバーのアイコン(design/menu-bar/*.svg)は小さいので、HTML に直接書いてある。
set -euo pipefail
# 引数は呼んだ場所から読む(cd の前に絶対パスにする)。既定は git の共通ディレクトリの隣なので、worktree からでも同じ
REPO=$(cd "$(dirname "$0")/.." && pwd)
OKILOAD=${1:-$(dirname "$(cd "$REPO" && git rev-parse --path-format=absolute --git-common-dir)")/../okiload}
SRC="$(cd "$OKILOAD" 2>/dev/null && pwd)/design/app-icon/app-1024.png" || { echo "$OKILOAD が見つかりません" >&2; exit 1; }
cd "$REPO"
[[ -f "$SRC" ]] || { echo "$SRC が見つかりません" >&2; exit 1; }
command -v magick >/dev/null || { echo "magick が見つかりません(brew install imagemagick)" >&2; exit 1; }
command -v cwebp >/dev/null || { echo "cwebp が見つかりません(brew install webp)" >&2; exit 1; }
# ファイル名は NFD で保存されているので glob で拾う
GEORGIA=/System/Library/Fonts/Supplemental/Georgia.ttf
MINCHO=$(ls /System/Library/Fonts/*ProN.ttc 2>/dev/null | grep -v -e '角' -e 'W4' | head -1 || true)  # 明朝。かなは NFD なので漢字で外す
SANS=$(ls /System/Library/Fonts/*角*W4.ttc 2>/dev/null | head -1 || true)
[[ -f "$GEORGIA" && -f "$MINCHO" && -f "$SANS" ]] || { echo "Georgia・ヒラギノ明朝 ProN・ヒラギノ角ゴ W4 が見つかりません" >&2; exit 1; }

OUT=public/okiload/assets
# アイコンのタイルの夜空(design/app-icon/app.svg の #night)
TOP='#33476d'; MID='#252a51'; DEEP='#14182e'

tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
# 余白を落としてタイルだけにする
magick "$SRC" -crop 824x824+100+100 +repage -strip "$tmp/tile.png"

# ページに置くアイコン(ヒーローは 1x/2x、ヘッダーと favicon は 64 px)
for s in 320 640; do
  magick "$tmp/tile.png" -filter Lanczos -resize ${s}x${s} "$tmp/icon-$s.png"
  cwebp -quiet -q 88 -alpha_q 100 -metadata none "$tmp/icon-$s.png" -o "$OUT/icon-$s.webp"
done
magick "$tmp/tile.png" -filter Lanczos -resize 64x64 -strip -define png:exclude-chunks=date,time "$OUT/icon-64.png"
# iOS のホーム画面用: 不透明な正方形が要るので、角の外を夜空の色で埋める
magick "$tmp/tile.png" -filter Lanczos -resize 180x180 -background "$MID" -flatten -alpha off -strip \
  -define png:exclude-chunks=date,time "$OUT/apple-touch-icon.png"

# OG 画像(1200×630): 夜空にアイコンと見出し。英語と日本語の 2 枚
magick "$tmp/tile.png" -filter Lanczos -resize 400x400 "$tmp/og-icon.png"
og() { # og <出力> <見出しの書体> <見出し 1 行目> <見出し 2 行目> <小さい行>
  magick -size 1200x630 "gradient:$TOP-$DEEP" \
    \( -size 900x900 radial-gradient:'#d07953'-none -channel A -evaluate multiply .45 +channel \) -geometry -20-150 -composite \
    "$tmp/og-icon.png" -geometry +100+115 -composite \
    -font "$SANS" -fill '#f6f2e8' -pointsize 60 -gravity NorthWest -annotate +580+150 "Okiload" \
    -font "$2" -pointsize 46 -annotate +580+258 "$3" -annotate +580+328 "$4" \
    -font "$SANS" -fill '#b9c0dc' -pointsize 26 -annotate +580+430 "$5" \
    -alpha off -depth 8 -strip -define png:exclude-chunks=date,time "$1"
}
og "$OUT/og-en.png" "$GEORGIA" 'Close the lid.' 'The work goes on.' 'A menu bar app for MacBook'
og "$OUT/og-ja.png" "$MINCHO" '蓋を閉じても、' '作業は続く。' 'MacBook のメニューバーアプリ'
echo "wrote $OUT/{icon-320.webp,icon-640.webp,icon-64.png,apple-touch-icon.png,og-en.png,og-ja.png}"
