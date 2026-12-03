"""Make a captioned walkthrough from the browser smoke test's actual frames."""
from pathlib import Path
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont


CAPTIONS = [
    ("01-initial", 9, "Two interviews. Twenty-five minutes to prepare.",
     "Relate recommends a 15-minute drill based on the jobs, their dates, and the interview feedback."),
    ("02-paths", 12, "See why the drill comes first",
     "Northstar asked Alex to explain why the SQL query partitions by customer."),
    ("03-practiced", 9, "Practice is done. Evidence is still needed.",
     "Marking the drill done logs practice. The Evidence needed card keeps the follow-up visible."),
    ("04-confirm", 9, "Review and link a work sample",
     "The sample demonstrates Window functions and is linked to the Northstar drill."),
    ("05-coverage", 12, "One sample covers a requirement for both jobs",
     "Form & Field's separate feedback about window frames still needs its own drill."),
    ("06-reschedule", 9, "Form & Field moves its final interview to today",
     "Change the date in the interview form. Relate keeps the original feedback and work sample."),
    ("07-replanned", 12, "The next drill changes with the interview date",
     "The window-frame drill moves to the top. Its original feedback is still one click away."),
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
