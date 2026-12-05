import argparse
from hashlib import md5
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class ReleaseServer(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=args[2].release, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *_args):
        pass


def make_update(original, updated):
    copytree(original, updated)
    index = updated / "index.html"
    worker = updated / "sw.js"
    previous_html = index.read_bytes()
    new_html = previous_html.replace(b"<title>Next Round</title>", b"<title>Next Round updated</title>")
    assert previous_html != new_html
    previous_revision = md5(previous_html, usedforsecurity=False).hexdigest()
    new_revision = md5(new_html, usedforsecurity=False).hexdigest()
    worker_source = worker.read_text()
    assert previous_revision in worker_source
    index.write_bytes(new_html)
    worker.write_text(worker_source.replace(previous_revision, new_revision))


def verify_offline_workspace(context, page, origin):
    page.get_by_role("button", name="Start my workspace").click()
    expect(page.get_by_text("Available offline", exact=True)).to_be_visible(timeout=30_000)
    page.wait_for_function("Boolean(navigator.serviceWorker.controller)")
    cdp = context.new_cdp_session(page)
    manifest = cdp.send("Page.getAppManifest")["parsed"]
    assert manifest["scope"] == origin + "/", manifest
    installability_errors = cdp.send("Page.getInstallabilityErrors")["installabilityErrors"]
    assert not installability_errors, installability_errors

    context.set_offline(True)
    page.close()
    page = context.new_page()
    page.goto(origin)
    page.get_by_role("button", name="Log practice").click()
    practice = "Practiced explaining query plans offline."
    page.get_by_role("textbox", name="What did you do today?").fill(practice)
    page.get_by_role("button", name="Save check-in").click()
    expect(page.get_by_role("dialog", name="Log practice")).to_have_count(0)

    page.get_by_role("link", name="Graph", exact=True).click()
    expect(page.get_by_role("region", name="Workspace graph")).to_be_visible()
    page.get_by_role("link", name="Activity", exact=True).click()
    expect(page.get_by_text(practice, exact=True)).to_be_visible()
    page.get_by_role("link", name="Settings", exact=True).click()
    with page.expect_download() as download:
        page.get_by_role("button", name="Export backup").click()
    assert practice in download.value.path().read_text(encoding="utf-8")
    context.set_offline(False)
    return page, practice


def verify_update(server, update_dir, context, page, practice):
    draft = page.get_by_role("textbox", name="Name", exact=True)
    draft.fill("Alex's pending changes")
    page.wait_for_function("navigator.onLine")
    page.evaluate("async () => (await navigator.serviceWorker.ready).update()")
    server.release = update_dir
    page.evaluate("async () => (await navigator.serviceWorker.ready).update()")

    update = page.get_by_role("button", name="Update available", exact=True)
    panel = page.get_by_role("dialog", name="Update available")
    expect(update).to_be_visible(timeout=30_000)
    expect(panel).to_have_count(0)
    expect(update.locator("span[aria-hidden=true]")).to_have_css("animation-name", "pulse")

    second_tab = context.new_page()
    second_tab.emulate_media(reduced_motion="reduce")
    second_tab.goto(page.url)
    second_draft = second_tab.get_by_role("textbox", name="Name", exact=True)
    second_draft.fill("Draft in another tab")
    second_update = second_tab.get_by_role("button", name="Update available", exact=True)
    expect(second_update.locator("span[aria-hidden=true]")).to_have_css("animation-name", "none")
    expect(draft).to_have_value("Alex's pending changes")
    update.click()
    expect(panel.get_by_role("button", name="Reload to update")).to_be_disabled()
    panel.get_by_role("button", name="Later").click()
    page.get_by_role("button", name="Save profile").click()
    expect(page.get_by_text("Profile saved.", exact=True)).to_be_visible()

    update.click()
    panel.get_by_role("button", name="Reload to update").click()
    expect(page).to_have_title("Next Round updated", timeout=30_000)
    expect(draft).to_have_value("Alex's pending changes")
    expect(second_draft).to_have_value("Draft in another tab")
    expect(second_tab).to_have_title("Next Round")
    page.get_by_role("link", name="Activity", exact=True).click()
    expect(page.get_by_text(practice, exact=True)).to_be_visible()


def run(dist):
    with (TemporaryDirectory() as temp, ThreadingHTTPServer(("127.0.0.1", 0), ReleaseServer) as server,
          sync_playwright() as playwright):
        update_dir = Path(temp) / "updated"
        make_update(dist, update_dir)
        server.release = dist
        Thread(target=server.serve_forever, daemon=True).start()
        origin = f"http://127.0.0.1:{server.server_port}"
        context = playwright.chromium.launch_persistent_context(
            str(Path(temp) / "profile"), channel="chromium", executable_path=os.environ.get("CHROMIUM_PATH"),
            accept_downloads=True, reduced_motion="no-preference", viewport={"width": 1280, "height": 900},
        )
        page = context.pages[0]
        page.goto(origin)
        page, practice = verify_offline_workspace(context, page, origin)
        verify_update(server, update_dir, context, page, practice)
        context.close()
    print("PASS: Chromium installability, offline relaunch, practice, graph, backup export, and prompted update across two tabs.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--dist", type=Path, default=Path("dist"))
    run(parser.parse_args().dist)
