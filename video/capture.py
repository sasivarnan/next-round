"""Capture actual product states and highlight locations from the sample workspace."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


VIEWPORT = {"width": 1440, "height": 850}


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def record(page, origin, assets):
    shots = {}

    def capture(name, highlights, cursor=None):
        targets = []
        for locator in highlights:
            expect(locator).to_be_visible()
            targets.append(locator.bounding_box())
        if any(not box or box["x"] < 0 or box["y"] < 0 or box["x"] + box["width"] > VIEWPORT["width"]
               or box["y"] + box["height"] > VIEWPORT["height"] for box in targets):
            raise RuntimeError(f"Highlight leaves the viewport in {name}: {targets}")
        marker = cursor.bounding_box() if cursor else None
        point = {"x": marker["x"] + marker["width"] / 2, "y": marker["y"] + marker["height"] / 2} if marker else None
        path = f"shots/{name}.png"
        page.screenshot(path=str(assets / path), animations="disabled")
        shots[name] = {"path": path, "highlights": targets, "cursor": point}

    page.goto(origin)
    page.get_by_role("button", name="Try the demo").click()
    prep = page.get_by_role("region", name="Prepare next")
    why = prep.get_by_text("Why this drill?", exact=True)
    first = prep.get_by_role("heading", name="Explain a window function out loud")
    expect(first).to_be_visible()
    page.add_style_tag(content='[role="status"].fixed { visibility: hidden }')
    page.evaluate("document.fonts.ready")
    capture("today", [prep], why)

    why.click()
    northstar_feedback = prep.get_by_text("Practice explaining why", exact=False)
    view_connections = prep.get_by_role("button", name="View connections", exact=True)
    capture("why", [northstar_feedback.locator(".."), view_connections], view_connections)
    view_connections.click()
    graph = page.get_by_role("region", name="Workspace graph")
    inspector = page.get_by_role("region", name="Selected record")
    expect(inspector.get_by_role("heading", name="Explain a window function out loud")).to_be_visible()
    expect(inspector.get_by_role("button", name="Technical screen Based on")).to_be_visible()
    drill = graph.locator('.react-flow__node[data-id="task:followup:round-screen"]')
    feedback = graph.locator('.react-flow__node[data-id="round:round-screen"]')
    skill = graph.locator('.react-flow__node[data-id="skill:window functions"]')
    for node in (drill, feedback, skill):
        expect(node).to_be_in_viewport(ratio=0.99)
    capture("graph", [feedback, drill, skill])
    nav = page.get_by_role("navigation", name="Workspace")
    nav.get_by_role("link", name="Today", exact=True).click()
    done = prep.get_by_role("button", name="Mark done", exact=True)
    capture("mark", [done], done)
    done.click()

    needed = page.get_by_role("region", name="Evidence needed")
    link = needed.get_by_role("button", name="Link work sample")
    capture("needed", [needed], link)
    link.click()
    dialog = page.get_by_role("dialog", name="Add skill evidence")
    sample = dialog.get_by_role("link", name="Open sample SQL")
    expect(sample).to_have_attribute("href", origin + "/demo/window-functions.sql")
    capture("sample", [dialog.get_by_label("Evidence title").locator(".."), sample])
    review = dialog.get_by_label("I reviewed this sample", exact=False)
    review.check()
    save = dialog.get_by_role("button", name="Save evidence")
    capture("review", [review.locator(".."), save], save)
    save.click()

    shared = page.get_by_role("region", name="Shared work sample")
    expect(shared.get_by_role("list", name="Jobs with requirement covered").get_by_role("listitem")).to_have_count(2)
    capture("shared", [shared])
    remaining = shared.get_by_text("Form & Field · Compare two window frames", exact=True)
    capture("remaining", [remaining.locator("..")])

    nav.get_by_role("link", name="Target jobs", exact=True).click()
    page.get_by_role("button", name="Select Business Intelligence Analyst at Form & Field").click()
    final_round = page.get_by_role("button", name="Final interview")
    capture("job", [final_round], final_round)
    final_round.click()
    round_dialog = page.get_by_role("dialog", name="Interview round")
    day = round_dialog.get_by_label("Date", exact=True)
    day.fill(page.evaluate("new Date().toLocaleDateString('sv-SE')"))
    save_round = round_dialog.get_by_role("button", name="Save round")
    save_round.scroll_into_view_if_needed()
    capture("date", [day.locator(".."), save_round], save_round)
    save_round.click()
    expect(round_dialog).to_have_count(0)
    nav.get_by_role("link", name="Today", exact=True).click()

    expect(prep.get_by_role("heading", name="Compare two window frames")).to_be_visible()
    capture("next", [prep], why)
    why.click()
    form_feedback = prep.get_by_text("Explain when to use a running frame", exact=False)
    capture("next-why", [form_feedback.locator("..")])
    (assets / "shots.json").write_text(json.dumps({"viewport": VIEWPORT, "shots": shots}, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("assets", type=Path)
    parser.add_argument("--dist", type=Path, default=Path("dist"))
    args = parser.parse_args()
    (args.assets / "shots").mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(args.dist))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
            page = browser.new_page(viewport=VIEWPORT, color_scheme="light", reduced_motion="reduce")
            record(page, f"http://127.0.0.1:{server.server_port}", args.assets)
            browser.close()


if __name__ == "__main__":
    main()
