# Next Round

Next Round helps people preparing for several interviews decide what to practice next. It connects job requirements, interview feedback, and work samples in a private workspace.

[Watch the 78-second demo](https://raw.githubusercontent.com/sasivarnan/next-round/main/public/demo/walkthrough.mp4)

## Run locally

Use Node.js 22.12+ or 24, npm, and a current desktop Chromium browser.

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. Select **Try the demo** to load fictional data or **Start my workspace** to enter your own.

## Try the demo

1. On **Today**, open **Why this drill?**. The 25-minute plan recommends a Window functions drill tied to interview feedback and two job requirements.
2. Open **Settings → Manage sample** and run the first three checks. A skill note, a sample for a prerequisite, and a round on a closed job leave the recommendation in place.
3. Select **Confirm the Window functions sample**. The next drill switches to A/B test metrics. In **Target jobs**, Northstar now has samples for 1 of 3 requirements and Form & Field has samples for 2 of 3.
4. Return to **Today** and reload to check that the new plan persists. Use **Reset demo checks** under **Manage sample** to repeat the demo.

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

Cypher finds open drills that cover skills or prerequisites for active jobs. The app filters the results by available time and ranks them by interview date, jobs helped, how directly the drill matches, and duration. Coverage counts confirmed samples linked to the required skill. [Prep query](public/demo/prep-paths.cypher) · [Coverage query](public/demo/coverage.cypher)

## Inspect the sample databases

The two native Relate files show the graph before and after the four demo checks. The app also accepts their JSON backups under **Settings → Restore backup**. [Before database](public/demo/before.rl) · [After database](public/demo/after.rl) · [Before backup](public/demo/before.json) · [After backup](public/demo/after.json)

To inspect them from a shell, install the Relate Python client and run the same prep query against both files.

```sh
python -m pip install 'relate-db==1.5.0'
python - <<'PY'
from pathlib import Path
import relate

query = Path("public/demo/prep-paths.cypher").read_text()
for stage in ("before", "after"):
    with relate.connect(f"public/demo/{stage}.rl", read_only=True) as db:
        rows = db.execute(query, {"today": "2026-12-03"}).fetchall()
        print(stage, len(rows), sorted({row["task.key"] for row in rows}))
PY
```

The saved fixture uses a fixed date so the results stay the same. Expect three paths for two drills before the checks and one path for the A/B test drill after them.

## Verify

```sh
npm test
npm run build
```

The tests run the production Cypher in Relate WASM. To run the walkthrough in Chromium and test real browser storage, use the smoke test after the build.

```sh
python -m pip install playwright
python -m playwright install chromium
python scripts/browser-smoke.py
```

## Tools and privacy

- The core app runs locally without an account or API key. Backups can be exported as JSON. Peer transfer sends a one-time copy over WebRTC on compatible networks.
- On supported Chrome devices, the optional Prompt API suggests skills and drills from pasted text for you to review. Supported browsers can also dictate practice notes on-device.
- The app uses Relate WASM, Cypher, React, TypeScript, Tailwind CSS, UI SDK, TanStack Router, React Flow, Dagre, Driver.js, Ajv, and Playwright. Google Sans is bundled with the app under the SIL Open Font License. Codex assisted with implementation, review, and testing.
