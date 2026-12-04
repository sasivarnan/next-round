"""Render the written narration locally and record beat lengths for Remotion."""
import argparse
import json
import math
from pathlib import Path

from kokoro_onnx import Kokoro
import soundfile


FPS = 30


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("assets", type=Path)
    parser.add_argument("--models", type=Path, required=True)
    parser.add_argument("--voice", default="af_heart")
    args = parser.parse_args()
    story = json.loads(Path(__file__).with_name("story.json").read_text())
    audio_dir = args.assets / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)
    engine = Kokoro(str(args.models / "kokoro-v1.0.onnx"), str(args.models / "voices-v1.0.bin"))

    for scene in story:
        for index, beat in enumerate(scene["beats"]):
            name = f"{scene['id']}-{index + 1}.wav"
            samples, rate = engine.create(beat["narration"], voice=args.voice, speed=0.97, lang="en-us")
            soundfile.write(audio_dir / name, samples, rate, subtype="PCM_16")
            beat["audio"] = f"audio/{name}"
            beat["speechFrames"] = math.ceil(len(samples) / rate * FPS)
            beat["leadFrames"] = 12 if index == 0 else 7
            hold = 44 if scene["id"] == "outro" else 16 if index == len(scene["beats"]) - 1 else 10
            if beat.get("id") == "reschedule":
                hold = 65
            beat["frames"] = beat["leadFrames"] + beat["speechFrames"] + hold
            print(name, round(beat["frames"] / FPS, 2), flush=True)

    total = sum(beat["frames"] for scene in story for beat in scene["beats"]) / FPS
    if total > 119:
        raise RuntimeError(f"The walkthrough is too long at {total:.1f} seconds.")
    (args.assets / "story-render.json").write_text(json.dumps(story, indent=2) + "\n")
    print(f"Total duration: {total:.2f} seconds.")


if __name__ == "__main__":
    main()
