# Next Round

Next Round is a private job search and interview prep workspace available as an installable progressive web app (PWA). It uses Relate to connect job requirements, interview feedback, and work samples so you know what to practice next.

## Run locally

Use Node.js 22.12+ or 24, npm, and a current desktop Chromium browser.

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. Select **Try the demo** to load fictional data or **Start my workspace** to enter your own.

## Deploy to GitHub Pages

In the repository's **Settings → Pages**, set the source to **GitHub Actions**. Run **Deploy to GitHub Pages** from the **Actions** tab for the first deployment. The workflow also runs on pushes to `main`. It builds Next Round for the site's base path so its assets, sample files, and offline cache work on a project site.

## Install and work offline

Open Next Round once while online in desktop Chrome or Edge. In **Settings**, select **Install Next Round** when it appears, or use the browser’s install option. When Settings shows **Available offline**, you can reopen the app offline, log practice, use the graph, and export your workspace.

To try installation locally, run `npm run build` and then `npm exec vite preview`. Open the preview URL in your browser.

The pulsing dot on the refresh icon in the header indicates an update. Open it and choose **Reload to update** when your edits are saved.

## Try the demo

1. On **Today**, open **Why this drill?**. Northstar's interview puts its SQL feedback first. **View connections** opens the graph at the drill. Return to **Today** to continue.
2. Select **Mark done**. In **Evidence needed**, select **Link work sample**. Open the sample SQL, check the review box, and save.
3. **Shared work sample** shows the requirement covered for Northstar and Form & Field. Form & Field's feedback about window frames stays open. A/B test metrics is next.
4. In **Target jobs**, open Form & Field's **Final interview** and change its date to today. Return to **Today**. The next drill is **Compare two window frames**, with the original feedback under **Why this drill?**.

To start the story again or update an older sample, use **Settings → Manage sample → Reload sample workspace**. **Manage sample** also has optional checks for a skill note, a prerequisite-only sample, and a closed job round.

## How Relate is used

```mermaid
flowchart LR
    job["Target job"] -->|requires| skill["Required skill"]
    skill -->|builds on| prerequisite["Prerequisite"]
    round["Interview round"] -->|belongs to| job
    round -->|has follow-up| drill["Prep drill"]
    drill -->|practices| skill
    drill -->|produces| sample["Work sample"]
    sample -->|demonstrates| skill
```

Relate runs in a browser worker through WebAssembly. It stores the workspace in one database file in the browser's Origin Private File System (OPFS). This lets the app read and update the graph on the device.

Cypher finds open drills and feedback drills that still need evidence. The app filters open drills by available time and ranks them by interview date. A feedback drill uses the date of the job that gave the feedback, even if it also helps another job. When dates match, the app considers feedback first, then jobs helped, how directly the drill matches, and duration. A confirmed sample can cover a skill for several jobs. Feedback follow-ups use evidence linked to the specific drill. [Prep query](public/demo/prep-paths.cypher) · [Coverage query](public/demo/coverage.cypher)

## Inspect the sample databases

The native Relate files show the graph before the work sample, after confirmation, and after rescheduling. The matching JSON files can be opened under **Settings → Restore backup**. [Before](public/demo/before.rl) · [After confirmation](public/demo/after.rl) · [After rescheduling](public/demo/rescheduled.rl) · [JSON backups](public/demo)

To inspect them from a shell, install the Relate Python client and run the same prep query against both files.

```sh
python -m pip install 'relate-db==1.5.0'
python - <<'PY'
from pathlib import Path
import relate

query = Path("public/demo/prep-paths.cypher").read_text()
for stage in ("before", "after", "rescheduled"):
    with relate.connect(f"public/demo/{stage}.rl", read_only=True) as db:
        rows = db.execute(query, {"today": "2026-12-03"}).fetchall()
        print(stage, len(rows))
        for row in rows:
            print(row["task.key"], row["upcoming"], row["feedback.key"])
PY
```

Expect five paths before confirmation and two afterward. In the rescheduled file, the Form & Field drill has the earlier interview date. The saved fixture uses a fixed date so these results stay the same.

## Verify

```sh
npm test
npm run build
```

The tests run the production Cypher in Relate WASM. CI runs the tests, build, and Chromium smoke test on pull requests and pushes to `main`. To check browser storage and the walkthrough locally, run the smoke test after the build.

```sh
python -m pip install playwright==1.62.0
python -m playwright install chromium
python scripts/browser-smoke.py
python scripts/pwa-smoke.py
```

[Walkthrough production workflow](video/README.md)

## Tools and privacy

- The core app runs locally without an account or API key. Browser storage belongs to the site address and browser profile. Export a JSON backup before switching either or clearing site data. Peer transfer sends a one-time copy over WebRTC on compatible networks.
- On supported Chrome devices, the optional Prompt API suggests skills and drills from pasted text for you to review. Supported browsers can also dictate practice notes on-device.
- The app uses Relate WASM, Cypher, React, TypeScript, Tailwind CSS, UI SDK, TanStack Router, React Flow, Dagre, Driver.js, Ajv, and Playwright. Google Sans is bundled with the app under the SIL Open Font License. Codex assisted with implementation, review, and testing.
