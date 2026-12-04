#!/usr/bin/env bash
set -euo pipefail

capture="$(cd "$(dirname "$0")" && pwd)/capture.py"
assets="$(realpath "${1:?Pass the narration and capture directory}")"

xvfb-run -a -s '-screen 0 1728x972x24 -nolisten tcp' bash -euo pipefail -c '
  capture="$1"
  assets="$2"
  shift 2
  config=()
  if [[ -n "${VIDEO_OPENBOX_CONFIG:-}" ]]; then
    config=(--config-file "$VIDEO_OPENBOX_CONFIG")
  fi
  openbox --sm-disable "${config[@]}" > "$assets/window-manager.log" 2>&1 &
  manager=$!
  trap "kill $manager 2>/dev/null || true" EXIT
  for attempt in {1..50}; do
    if xdotool get_desktop >/dev/null 2>&1; then
      python "$capture" "$assets" "$@"
      exit
    fi
    sleep 0.1
  done
  echo "Openbox did not start. See $assets/window-manager.log." >&2
  exit 1
' _ "$capture" "$assets" "${@:2}"
