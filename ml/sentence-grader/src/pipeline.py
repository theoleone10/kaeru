"""Paths, seed and jsonl helpers shared by the Python data steps."""
import json
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPO = ROOT.parent.parent
# shortcut: reads only the top-level seed by regex, add pyyaml when a Python step needs more of pipeline.yaml
SEED = int(re.search(r"^seed:\s*(\d+)", (ROOT / "config/pipeline.yaml").read_text(encoding="utf-8"), re.M).group(1))


def rng(key):
    """Generator that depends only on the seed and the row, so row order doesn't matter."""
    return random.Random(f"{SEED}:{key}")


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def read_jsonl(path):
    # split("\n"), not splitlines(): JSON strings may hold U+2028
    return [json.loads(line) for line in Path(path).read_text(encoding="utf-8").split("\n") if line.strip()]


def write_jsonl(path, rows):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.writelines(json.dumps(r, ensure_ascii=False) + "\n" for r in rows)
