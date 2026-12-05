"""Run the judging scenario in Chromium with an isolated, local browser profile."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def verify_backup_round_trip(browser, origin, fixture):
    workspace = json.loads(fixture.read_text(encoding="utf-8"))
    workspace["demo"] = False
    workspace["entries"][0]["text"] = "界" * 700_000
    old_backup = json.dumps(workspace, ensure_ascii=False, indent=2).encode("utf-8")
    assert len(old_backup) > 2_000_000

    def start_workspace():
        page = browser.new_page(accept_downloads=True)
        page.goto(origin)
        page.get_by_role("button", name="Start my workspace").click()
        expect(page.get_by_role("heading", name="Settings", exact=True)).to_be_visible()
        return page

    def restore(page, file):
        page.locator("input[type=file]").set_input_files(file)
        dialog = page.get_by_role("dialog", name="Restore workspace")
        expect(dialog).to_be_visible()
        dialog.get_by_role("button", name="Restore backup").click()
        expect(dialog).to_have_count(0)
        expect(page.get_by_role("textbox", name="Name", exact=True)).to_have_value(workspace["profile"]["name"])

    source = start_workspace()
    restore(source, {"name": "old-backup.json", "mimeType": "application/json", "buffer": old_backup})
    with source.expect_download() as download:
        source.get_by_role("button", name="Export backup").click()
    backup_path = download.value.path()
    assert json.loads(backup_path.read_text(encoding="utf-8"))["entries"] == workspace["entries"]
    restore(start_workspace(), {"name": "new-backup.json", "mimeType": "application/json", "buffer": backup_path.read_bytes()})


def run(dist, frames):
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(dist))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        origin = f"http://127.0.0.1:{server.server_port}"
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
            context = browser.new_context(viewport={"width": 1280, "height": 900})
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))

            def capture(name):
                if frames:
                    frames.mkdir(parents=True, exist_ok=True)
                    page.evaluate('window.scrollTo(0, 0)')
                    page.screenshot(path=str(frames / (name + ".png")))

            page.goto(origin)
            expect(page.get_by_role("heading", name="Start your workspace")).to_be_visible()
            page.get_by_role("button", name="Try the demo").click()
            prep = page.get_by_role("region", name="Prepare next")
            first = prep.get_by_role("heading", name="Explain a window function out loud")
            second = prep.get_by_role("heading", name="Sketch the metrics for an A/B test")
            expect(first).to_be_visible()
            expect(prep.get_by_text("15 min · 2 jobs", exact=True)).to_be_visible()
            expect(page.get_by_role("link", name="Settings", exact=True)).to_have_count(1)
            nav = page.get_by_role("navigation", name="Workspace")
            expect(nav.get_by_role("link", name="Sample controls")).to_have_count(0)
            expect(page.get_by_role("button", name="Add an unconfirmed skill note")).to_have_count(0)
            capture("01-initial")

            prep.get_by_text("Why this drill?", exact=True).click()
            expect(prep.get_by_text("Practice explaining why", exact=False)).to_be_visible()
            expect(prep.get_by_text("Form & Field", exact=False)).to_be_visible()
            capture("02-paths")
            prep.get_by_role("button", name="View connections", exact=True).click()
            inspector = page.get_by_role("region", name="Selected record")
            expect(inspector.get_by_role("heading", name="Explain a window function out loud")).to_be_visible()
            expect(inspector.get_by_role("button", name="Technical screen Based on")).to_be_visible()
            nav.get_by_role("link", name="Today", exact=True).click()

            page.get_by_label("Time available").select_option("10")
            expect(prep.get_by_text("No drill fits this time.", exact=True)).to_be_visible()
            page.get_by_label("Time available").select_option("25")
            expect(first).to_be_visible()

            def open_sample_controls():
                nav.get_by_role("link", name="Settings", exact=True).click()
                page.get_by_role("link", name="Manage sample").click()
                expect(page.get_by_role("heading", name="Sample controls")).to_be_visible()

            # Record the demo using the same controls as a personal workspace.
            prep.get_by_role("button", name="Mark done", exact=True).click()
            needed = page.get_by_role("region", name="Evidence needed")
            expect(needed.get_by_text("Practice done", exact=True)).to_be_visible()
            expect(needed.get_by_text("Explain a window function out loud", exact=True)).to_be_visible()
            capture("03-practiced")
            needed.get_by_role("button", name="Link work sample", exact=True).click()
            expect(page.get_by_label("Evidence title")).to_have_value("Partition by customer")
            expect(page.get_by_role("link", name="Open sample SQL")).to_have_attribute("href", origin + "/demo/window-functions.sql")
            page.get_by_label("I reviewed this sample", exact=False).check()
            capture("04-confirm")
            page.get_by_role("button", name="Save evidence", exact=True).click()
            expect(needed).to_have_count(0)
            expect(second).to_be_visible()
            shared = page.get_by_role("region", name="Shared work sample")
            expect(shared.get_by_role("list", name="Jobs with requirement covered").get_by_role("listitem")).to_have_count(2)
            expect(shared.get_by_text("Northstar", exact=True)).to_be_visible()
            expect(shared.get_by_text("Form & Field", exact=True)).to_be_visible()
            expect(shared.get_by_text("Form & Field · Compare two window frames", exact=True)).to_be_visible()
            capture("05-coverage")

            nav.get_by_role("link", name="Target jobs", exact=True).click()
            page.get_by_role("button", name="Select Business Intelligence Analyst at Form & Field").click()
            page.get_by_role("button", name="Final interview").click()
            page.get_by_label("Date", exact=True).fill(page.evaluate("new Date().toLocaleDateString('sv-SE')"))
            capture("06-reschedule")
            page.get_by_role("button", name="Save round", exact=True).click()
            expect(page.get_by_text("Round saved.", exact=True)).to_be_visible()
            nav.get_by_role("link", name="Today", exact=True).click()
            third = prep.get_by_role("heading", name="Compare two window frames")
            expect(third).to_be_visible()
            prep.get_by_text("Why this drill?", exact=True).click()
            expect(prep.get_by_text("Explain when to use a running frame", exact=False)).to_be_visible()
            capture("07-replanned")
            page.reload()
            expect(third).to_be_visible()

            open_sample_controls()
            page.get_by_role("button", name="Reload sample workspace", exact=True).click()
            page.get_by_role("dialog", name="Reload sample workspace").get_by_role("button", name="Reload sample", exact=True).click()
            expect(first).to_be_visible()

            open_sample_controls()
            sample_status = page.get_by_role("region", name="Current recommendation").get_by_role("status")
            expect(sample_status).to_have_text("Explain a window function out loud")
            for label in [
                "Add an unconfirmed skill note",
                "Confirm a prerequisite sample",
                "Schedule a closed job round",
            ]:
                action = page.get_by_role("button", name=label, exact=True)
                action.click()
                expect(action).to_be_disabled()
                expect(sample_status).to_have_text("Explain a window function out loud")
            action = page.get_by_role("button", name="Confirm the Window functions sample", exact=True)
            action.click()
            expect(sample_status).to_have_text("Sketch the metrics for an A/B test")
            nav.get_by_role("link", name="Today", exact=True).click()
            expect(second).to_be_visible()
            expect(prep.get_by_text("15 min · 1 job", exact=True)).to_be_visible()
            nav.get_by_role("link", name="Target jobs").click()
            detail = page.get_by_role("article")
            expect(detail).to_have_count(1)
            expect(detail.get_by_text("1 of 3 covered")).to_be_visible()
            page.get_by_role("button", name="Select Growth Analyst at Canopy").click()
            expect(page.get_by_role("region", name="Application list").get_by_text("Closed", exact=True)).to_be_visible()
            page.get_by_role("button", name="Select Business Intelligence Analyst at Form & Field").click()
            expect(page.get_by_role("button", name="Select Business Intelligence Analyst at Form & Field")).to_have_attribute("aria-pressed", "true")
            expect(detail.get_by_text("2 of 3 covered")).to_be_visible()

            nav.get_by_role("link", name="Activity", exact=True).click()
            expect(page.get_by_role("tab", name="Practice")).to_have_attribute("aria-selected", "true")
            page.get_by_role("tab", name="Interviews").click()
            expect(page.get_by_role("tab", name="Interviews")).to_have_attribute("aria-selected", "true")
            expect(page.get_by_text("Debrief", exact=True)).to_have_count(2)
            nav.get_by_role("link", name="Graph", exact=True).click()
            expect(page.get_by_role("region", name="Workspace graph")).to_be_visible()
            page.get_by_role("button", name="Full graph", exact=True).click()
            expect(page.get_by_role("button", name="Full graph", exact=True)).to_have_attribute("aria-pressed", "true")

            nav.get_by_role("link", name="Today", exact=True).click()
            page.reload()
            expect(second).to_be_visible()
            open_sample_controls()
            page.get_by_role("button", name="Reset demo checks").click()
            expect(sample_status).to_have_text("Explain a window function out loud")
            nav.get_by_role("link", name="Today", exact=True).click()
            expect(first).to_be_visible()

            prep.get_by_role("button", name="Link work sample").click()
            page.get_by_label("Evidence title").fill("Synthetic explanation")
            page.get_by_label("Link to your work", exact=False).fill(origin + "/demo/window-functions.sql")
            page.get_by_role("button", name="Save evidence").click()
            expect(first).to_be_visible()
            prep.get_by_role("button", name="Link work sample").click()
            page.get_by_label("Evidence title").fill("Reviewed synthetic explanation")
            page.get_by_label("Link to your work", exact=False).fill(origin + "/demo/window-functions.sql")
            page.get_by_label("I reviewed this sample", exact=False).check()
            page.get_by_role("button", name="Save evidence").click()
            expect(second).to_be_visible()
            assert page.request.get(origin + "/demo/window-functions.sql").ok
            assert page.request.get(origin + "/demo/before.rl").ok
            assert page.request.get(origin + "/demo/rescheduled.rl").ok
            page.get_by_role("button", name="Dark mode").click()
            expect(page.get_by_role("button", name="Dark mode")).to_have_attribute("aria-pressed", "true")
            capture("08-dark")
            page.reload()
            expect(page.get_by_role("button", name="Dark mode")).to_have_attribute("aria-pressed", "true")
            assert not errors, errors

            mobile = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
            phone = mobile.new_page()
            phone.goto(origin)
            phone.get_by_role("button", name="Try the demo").click()
            expect(phone.get_by_role("heading", name="Today", exact=True)).to_be_visible()
            assert phone.evaluate("document.documentElement.scrollWidth === window.innerWidth")
            if frames:
                phone.screenshot(path=str(frames / "09-mobile.png"))
            phone.get_by_role("button", name="Open navigation").click()
            expect(phone.get_by_role("link", name="Settings", exact=True)).to_have_count(1)
            expect(phone.get_by_role("link", name="Sample controls")).to_have_count(0)
            phone.get_by_role("link", name="Target jobs", exact=True).click()
            expect(phone.get_by_role("heading", name="Target jobs", exact=True)).to_be_visible()
            assert phone.evaluate("document.documentElement.scrollWidth === window.innerWidth")
            phone.get_by_role("button", name="Open navigation").click()
            phone.get_by_role("link", name="Activity", exact=True).click()
            expect(phone.get_by_role("tab", name="Practice")).to_be_visible()
            assert phone.evaluate("document.documentElement.scrollWidth === window.innerWidth")
            verify_backup_round_trip(browser, origin, dist / "demo" / "before.json")
            browser.close()
    print("PASS: sample walkthrough, feedback, practice and evidence, shared coverage, rescheduling, reload, reset, negative controls, activity, graph, fixtures, theme, mobile navigation, and backup round trip.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--dist", type=Path, default=Path("dist"))
    parser.add_argument("--frames", type=Path)
    arguments = parser.parse_args()
    run(arguments.dist, arguments.frames)
