# Next Round walkthrough

Chromium captures the real app. Kokoro generates the narration, and Remotion adds the highlights and overlays. [Narration and overlays](story.json)

Use Node.js 24, Python 3.12, Chromium, and FFmpeg on Linux. Download `kokoro-v1.0.onnx` and `voices-v1.0.bin` to a folder outside the repository. [Kokoro model files](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)

From the repository root, run:

```sh
npm ci
npm run build
npm ci --prefix video
python -m pip install playwright kokoro-onnx==0.6.1 soundfile

video_assets=$(mktemp -d)
models=/path/to/downloaded/models
export CHROMIUM_PATH=/usr/bin/chromium
python video/capture.py "$video_assets"
python video/narrate.py "$video_assets" --models "$models"
cp node_modules/@fontsource-variable/google-sans/files/google-sans-latin-wght-normal.woff2 "$video_assets/google-sans.woff2"
bash video/render.sh "$video_assets" "$video_assets/Next-Round-Walkthrough.mp4"
```

The script creates a 1080p MP4 with English subtitles in the temporary directory. Keep generated audio, captures, models, and video with the render assets.
