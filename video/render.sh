#!/usr/bin/env bash
set -euo pipefail

video_dir="$(cd "$(dirname "$0")" && pwd)"
assets="$(realpath "${1:?Pass the render assets directory}")"
output="$(realpath -m "${2:?Pass an MP4 output path outside the repository}")"
browser="${CHROMIUM_PATH:-$(command -v chromium)}"
scratch="$(mktemp -d)"
trap 'rm -r "$scratch"' EXIT

python "$video_dir/prepare.py" "$assets"
npm --prefix "$video_dir" run render -- "$scratch/picture.mp4" \
  --props="$assets/props.json" --public-dir="$assets" \
  --browser-executable="$browser" --concurrency="${VIDEO_CONCURRENCY:-4}" \
  --codec=h264 --crf=18 --pixel-format=yuv420p --jpeg-quality=94 --audio-bitrate=192k

ffmpeg -hide_banner -loglevel error -y -i "$scratch/picture.mp4" -i "$assets/walkthrough.srt" \
  -map 0:v:0 -map 0:a:0 -map 1:0 -c:v copy \
  -af 'loudnorm=I=-16:TP=-1.5:LRA=7' -c:a aac -b:a 192k -ar 48000 \
  -c:s mov_text -metadata:s:s:0 language=eng -metadata:s:s:0 title='English' \
  -metadata title='Next Round | Product walkthrough' -movflags +faststart "$output"
