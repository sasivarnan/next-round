"""Prepare Remotion props and a timed subtitle track from the generated beats."""
import argparse
import json
from pathlib import Path
from textwrap import fill


def timestamp(frame):
    milliseconds = round(frame * 1000 / 30)
    seconds, remainder = divmod(milliseconds, 1000)
    minutes, seconds = divmod(seconds, 60)
    hours, minutes = divmod(minutes, 60)
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{remainder:03d}"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("assets", type=Path)
    args = parser.parse_args()
    story = json.loads((args.assets / "story-render.json").read_text())
    recording = json.loads((args.assets / "recording.json").read_text())
    props = {"story": story, "hasDeskPhoto": (args.assets / "desk.jpg").is_file(), "recordingHeight": recording["height"]}
    offset = 0
    captions = []
    for scene in story:
        for beat in scene["beats"]:
            start = offset + beat["leadFrames"]
            end = start + beat["speechFrames"]
            captions.append(f"{len(captions) + 1}\n{timestamp(start)} --> {timestamp(end)}\n{fill(beat['narration'], 62)}")
            offset += beat["frames"]
    (args.assets / "props.json").write_text(json.dumps(props, indent=2) + "\n")
    (args.assets / "walkthrough.srt").write_text("\n\n".join(captions) + "\n")


if __name__ == "__main__":
    main()
