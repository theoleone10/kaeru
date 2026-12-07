"""Paths, seed and jsonl helpers shared by the Python data steps."""
import json
import random
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
REPO = ROOT.parent.parent
CONFIG = yaml.safe_load((ROOT / "config/pipeline.yaml").read_text(encoding="utf-8"))
SEED = int(CONFIG["seed"])


def rng(key, seed=None):
    """Generator that depends only on the seed and the key, so row order doesn't matter."""
    return random.Random(f"{SEED if seed is None else seed}:{key}")


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def read_jsonl(path):
    # split("\n"), not splitlines(): JSON strings may hold U+2028
    return [json.loads(line) for line in Path(path).read_text(encoding="utf-8").split("\n") if line.strip()]


def write_jsonl(path, rows):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.writelines(json.dumps(r, ensure_ascii=False) + "\n" for r in rows)
