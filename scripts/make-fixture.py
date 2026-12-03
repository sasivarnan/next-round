"""Build inspectable Relate snapshots using the same Cypher and fixture as the app."""
import json
from pathlib import Path
import sys

import relate

bundle = json.load(sys.stdin)
directory = Path(sys.argv[1])
directory.mkdir(parents=True, exist_ok=True)

for stage in ("before", "after", "rescheduled"):
    path = directory / f"{stage}.rl"
    if path.exists():
        path.unlink()
    with relate.connect(str(path)) as database:
        database.execute(bundle["writeGraph"], bundle[stage])
        coverage = database.execute(bundle["coverageQuery"]).fetchall()
        candidates = database.execute(
            bundle["prepQuery"], {"today": bundle["today"]}
        ).fetchall()
        print(f"{stage}: {len(candidates)} paths, {len(coverage)} requirement rows")
        for candidate in candidates:
            print(candidate)
    (directory / f"{stage}.json").write_text(
        json.dumps(json.loads(bundle[stage]["payload"]), indent=2) + "\n"
    )
for name, key in (
    ("prep-paths.cypher", "prepQuery"),
    ("coverage.cypher", "coverageQuery"),
    ("relationships.cypher", "linksQuery"),
):
    (directory / name).write_text(bundle[key].strip() + "\n")
