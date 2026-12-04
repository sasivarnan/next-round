# Next Round product film

The film introduces Next Round and its core features, then sets up the sample story with Alex Morgan's roles and completed interview rounds. The Chromium recording follows the real pointer, opens the graph, saves a work sample, and reschedules an interview. Remotion adds short notes below the app, a tech stack slide, and the closing invitation. [Narration and captions](story.json)

Use Node.js 24 and Python 3.12 on Linux. Install Chromium, FFmpeg, Xvfb, xauth, Openbox, and xdotool. Download `kokoro-v1.0.onnx` and `voices-v1.0.bin` to a directory outside the repository. [Kokoro model files](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)

From the repository root run these commands.

```sh
npm ci
npm run build
npm ci --prefix video
python -m pip install playwright kokoro-onnx==0.6.1 soundfile

video_assets=$(mktemp -d)
models=/path/to/downloaded/models
export CHROMIUM_PATH=/usr/bin/chromium
python video/narrate.py "$video_assets" --models "$models"
bash video/record.sh "$video_assets"
cp node_modules/@fontsource-variable/google-sans/files/google-sans-latin-wght-normal.woff2 "$video_assets/google-sans.woff2"
bash video/render.sh "$video_assets" "$video_assets/Next-Round.mp4"
```

The release uses an ImageGen desk photograph for the opening. To use a photograph, save a portrait crop as `desk.jpg` in the assets directory before rendering. The opening uses a printed-style schedule when the photo is absent.

The final MP4 is 1080p with English subtitles. Keep the rendered video, browser recording, narration, and models outside Git.
