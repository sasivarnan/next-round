"""Film one continuous browser take, using the X11 pointer and keyboard."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread
import time

from playwright.sync_api import expect, sync_playwright


WIDTH, HEIGHT, FPS = 1728, 972, 30


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


class Pointer:
    def __init__(self, page, top):
        self.scale = page.evaluate("devicePixelRatio")
        self.top = top
        self.position = (WIDTH - 28, 105)
        self.run("mousemove", *self.position)

    def run(self, *args):
        subprocess.run(["xdotool", *map(str, args)], check=True)

    def move(self, x, y):
        start_x, start_y = self.position
        steps = max(9, min(22, round(math.hypot(x - start_x, y - start_y) / 38)))
        for step in range(1, steps + 1):
            t = step / steps
            weight = t * t * (3 - 2 * t)
            self.run("mousemove", round(start_x + (x - start_x) * weight), round(start_y + (y - start_y) * weight))
            time.sleep(0.012)
        self.position = (x, y)

    def target(self, locator, left=None):
        expect(locator).to_be_in_viewport()
        box = locator.bounding_box()
        if not box:
            raise RuntimeError("Could not locate the pointer target.")
        self.move(round((box["x"] + (left if left is not None else box["width"] / 2)) * self.scale),
                  self.top + round((box["y"] + box["height"] / 2) * self.scale))

    def click(self, locator, left=None):
        self.target(locator, left)
        time.sleep(0.1)
        self.run("click", "1")


def film(page, origin, assets, beats):
    page.goto(origin)
    session = page.context.new_cdp_session(page)
    window = session.send("Browser.getWindowForTarget")
    if window["bounds"]["windowState"] != "fullscreen":
        session.send("Browser.setWindowBounds", {"windowId": window["windowId"], "bounds": {"windowState": "fullscreen"}})
    page.get_by_role("button", name="Try the demo").click()
    prep = page.get_by_role("region", name="Prepare next")
    why = prep.get_by_text("Why this drill?", exact=True)
    expect(prep.get_by_role("heading", name="Explain a window function out loud")).to_be_visible()
    page.evaluate("document.fonts.ready")
    # Let the browser's fullscreen notice and the sample workspace toast clear before recording.
    page.wait_for_timeout(4800)

    viewport = page.evaluate("[Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio)]")
    if abs(viewport[0] - WIDTH) > 4 or not HEIGHT - 120 <= viewport[1] <= HEIGHT + 4:
        raise RuntimeError(f"Chromium must fill the recording display. Browser viewport: {viewport}.")
    height = min(HEIGHT, viewport[1]) // 2 * 2
    top = HEIGHT - height
    mouse = Pointer(page, top)
    nav = page.get_by_role("navigation", name="Workspace")
    today = nav.get_by_role("link", name="Today", exact=True)
    graph = page.get_by_role("region", name="Workspace graph")
    inspector = page.get_by_role("region", name="Selected record")
    feedback = graph.locator('.react-flow__node[data-id="round:round-screen"]')
    skill = graph.locator('.react-flow__node[data-id="skill:window functions"]')
    needed = page.get_by_role("region", name="Evidence needed")
    dialog = page.get_by_role("dialog", name="Add skill evidence")
    shared = page.get_by_role("region", name="Shared work sample")
    round_dialog = page.get_by_role("dialog", name="Interview round")

    def click(locator, **kwargs):
        mouse.click(locator, **kwargs)

    def show_graph():
        click(prep.get_by_role("button", name="View connections", exact=True))
        expect(inspector.get_by_role("heading", name="Explain a window function out loud")).to_be_visible()
        expect(inspector.get_by_role("button", name="Technical screen Based on")).to_be_visible()
        expect(feedback).to_be_in_viewport(ratio=0.98)
        expect(skill).to_be_in_viewport(ratio=0.98)

    def follow_edge():
        click(skill)
        expect(inspector.get_by_role("heading", name="Window functions", exact=True)).to_be_visible()

    def log_practice():
        click(today)
        time.sleep(0.65)
        click(prep.get_by_role("button", name="Mark done", exact=True))
        expect(needed).to_be_visible()

    def log_sample():
        click(needed.get_by_role("button", name="Link work sample"))
        expect(dialog.get_by_role("link", name="Open sample SQL")).to_have_attribute("href", origin + "/demo/window-functions.sql")
        time.sleep(0.8)
        click(dialog.get_by_text("I reviewed this sample", exact=False))
        time.sleep(0.55)
        click(dialog.get_by_role("button", name="Save evidence"))
        expect(shared.get_by_role("list", name="Jobs with requirement covered").get_by_role("listitem")).to_have_count(2)

    def reschedule():
        click(nav.get_by_role("link", name="Target jobs", exact=True))
        click(page.get_by_role("button", name="Select Business Intelligence Analyst at Form & Field"))
        click(page.get_by_role("button", name="Final interview"))
        day = round_dialog.get_by_label("Date", exact=True)
        date = page.evaluate("new Date().toLocaleDateString('sv-SE')")
        year, month, number = date.split("-")
        click(day, left=17)
        mouse.run("key", "--delay", "85", *(month + number + year))
        expect(day).to_have_value(date)
        mouse.run("click", "--repeat", "6", "--delay", "60", "5")
        click(round_dialog.get_by_role("button", name="Save round"))
        expect(round_dialog).to_have_count(0)

    def show_new_plan():
        click(today)
        expect(prep.get_by_role("heading", name="Compare two window frames")).to_be_visible()
        time.sleep(1.25)
        click(why)
        expect(prep.get_by_text("Explain when to use a running frame", exact=False)).to_be_visible()

    actions = {
        "plan": lambda: mouse.target(prep.get_by_role("heading", name="Explain a window function out loud")),
        "why": lambda: click(why),
        "graph": show_graph,
        "relate": follow_edge,
        "practice": log_practice,
        "evidence": log_sample,
        "proof": lambda: mouse.target(shared.get_by_role("list", name="Jobs with requirement covered")),
        "reschedule": reschedule,
        "replan": show_new_plan,
    }

    with (assets / "capture.log").open("w") as log:
        recorder = subprocess.Popen([
            "ffmpeg", "-hide_banner", "-loglevel", "warning", "-y", "-stats_period", "0.1", "-progress", "pipe:1",
            "-f", "x11grab", "-draw_mouse", "1", "-framerate", str(FPS), "-video_size", f"{WIDTH}x{height}",
            "-i", f"{os.environ['DISPLAY']}+0,{top}", "-an", "-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency",
            "-threads", "3", "-crf", "15", "-pix_fmt", "yuv420p", str(assets / "browser-take.mp4"),
        ], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=log, text=True)
        try:
            for line in recorder.stdout:
                if line.strip() == "progress=continue":
                    break
            else:
                raise RuntimeError("Screen recording did not start. See capture.log.")
            start = time.monotonic()
            Thread(target=recorder.stdout.read, daemon=True).start()

            def pause(until):
                time.sleep(max(0, start + until - time.monotonic()))

            offset = 0
            for beat in beats:
                pause(offset + 0.45)
                print(f"{offset:.2f}s  {beat['id']}", flush=True)
                actions[beat["id"]]()
                offset += beat["frames"] / FPS
                if time.monotonic() - start > offset:
                    raise RuntimeError(f"The {beat['id']} action ran past its narration cue.")
            pause(offset + 0.4)
        finally:
            if recorder.poll() is None:
                recorder.stdin.write("q\n")
                recorder.stdin.flush()
            recorder.wait(timeout=10)
        if recorder.returncode != 0:
            raise RuntimeError("Screen recording failed. See capture.log.")
    (assets / "recording.json").write_text(json.dumps({"height": height}) + "\n")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("assets", type=Path)
    parser.add_argument("--dist", type=Path, default=Path("dist"))
    args = parser.parse_args()
    story = json.loads((args.assets / "story-render.json").read_text())
    beats = next(scene["beats"] for scene in story if scene["id"] == "live")
    with (ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(args.dist))) as server,
          TemporaryDirectory() as profile, sync_playwright() as playwright):
        Thread(target=server.serve_forever, daemon=True).start()
        context = playwright.chromium.launch_persistent_context(
            profile, executable_path=os.environ.get("CHROMIUM_PATH"), headless=False, no_viewport=True,
            color_scheme="light", locale="en-US", args=["--ozone-platform=x11", "--force-device-scale-factor=1.1"],
        )
        film(context.pages[0], f"http://127.0.0.1:{server.server_port}", args.assets, beats)
        context.close()


if __name__ == "__main__":
    main()
