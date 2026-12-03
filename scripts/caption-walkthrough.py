"""Make a captioned walkthrough from the browser smoke test's actual frames."""
from pathlib import Path
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont


CAPTIONS = [
    ("01-initial", 11, "What should I practice in the next 25 minutes?",
     "Relate picks a 15-minute Window functions drill for two active jobs."),
    ("02-paths", 14, "Why this drill?",
     "The recommendation shows the interview feedback and the two role requirements behind it."),
    ("03-controls", 14, "Three controls leave the recommendation unchanged",
     "A note, a prerequisite sample, and a closed-job round do not resolve the Window functions gap."),
    ("04-changed", 14, "One confirmed work sample changes the plan",
     "The sample addresses the drill. Experiment design is now the next uncovered requirement to prepare."),
    ("05-coverage", 11, "The same work sample supports both active jobs",
     "The workspace persists in local Relate. Before and after stores are included in the judge kit."),
]


def main(directory, output):
    fonts = Path("/usr/share/fonts/truetype/dejavu")
    title = ImageFont.truetype(str(fonts / "DejaVuSans-Bold.ttf"), 28)
    body = ImageFont.truetype(str(fonts / "DejaVuSans.ttf"), 20)
    playlist = []
    for name, seconds, heading, detail in CAPTIONS:
        frame = Image.open(directory / (name + ".png")).convert("RGB")
        width, height = frame.size
        canvas = Image.new("RGB", (width, height + 100), "#18181b")
        canvas.paste(frame, (0, 0))
        draw = ImageDraw.Draw(canvas)
        draw.text((26, height + 13), heading, font=title, fill="#ffffff")
        draw.text((26, height + 52), detail, font=body, fill="#e4e4e7")
        caption = directory / (name + "-caption.png")
        canvas.save(caption)
        playlist.extend([f"file '{caption.name}'", f"duration {seconds}"])
    playlist.append(f"file '{caption.name}'")
    listing = directory / "frames.txt"
    listing.write_text("\n".join(playlist) + "\n")
    subprocess.run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0",
        "-i", str(listing), "-r", "24", "-c:v", "libx264", "-crf", "20",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(output),
    ], check=True)


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
