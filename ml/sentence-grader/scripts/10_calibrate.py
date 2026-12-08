"""Calibrate Head A temperature and pick accept/reject thresholds (spec 7.10). Usage: python scripts/10_calibrate.py --run r1 [--batch 64]"""
import argparse, json, math, sys
from pathlib import Path
import numpy as np
import torch
from torch.nn import functional as F
from transformers import AutoTokenizer

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.grader import Grader, LEVELS, MAX_LEN, input_text, read_jsonl  # noqa: E402

MIN_LEVEL_ROWS = 150
MAX_FA = 0.10
MAX_FR = 0.05
MAX_UNSURE = 0.15


def fit_temperature(logits, labels):
    """Fit a positive scalar temperature minimizing Head A binary cross-entropy."""
    x = torch.as_tensor(logits, dtype=torch.float64)
    y = torch.as_tensor(labels, dtype=torch.float64)
    log_t = torch.zeros(1, dtype=torch.float64, requires_grad=True)
    opt = torch.optim.LBFGS([log_t], lr=1.0, max_iter=100, line_search_fn="strong_wolfe")

    def closure():
        opt.zero_grad()
        t = log_t.clamp(-3.0, 3.0).exp()
        loss = F.binary_cross_entropy_with_logits(x / t, y)
        loss.backward()
        return loss

    opt.step(closure)
    return float(log_t.detach().clamp(-3.0, 3.0).exp().item())


def pick_thresholds(probs, labels, max_fa=MAX_FA, max_fr=MAX_FR):
    """Pick accept (lowest p with false-accepts <= max_fa) and reject (highest p with false-rejects <= max_fr)."""
    probs = np.asarray(probs, dtype=np.float64)
    labels = np.asarray(labels, dtype=np.int8)
    wrong = np.sort(probs[labels == 0])
    correct = np.sort(probs[labels == 1])
    cands = np.unique(np.concatenate(([0.0, 1.0], probs)))

    if len(wrong):
        max_wrong = int(math.floor(len(wrong) * max_fa + 1e-12))
        fa_counts = len(wrong) - np.searchsorted(wrong, cands, side="left")
        ok = cands[fa_counts <= max_wrong]
        accept = float(ok[0]) if len(ok) else 1.0
    else:
        accept = 0.0

    if len(correct):
        max_correct = int(math.floor(len(correct) * max_fr + 1e-12))
        fr_counts = np.searchsorted(correct, cands, side="left")
        ok = cands[fr_counts <= max_correct]
        reject = float(ok[-1]) if len(ok) else 0.0
    else:
        reject = 1.0

    collapsed = reject > accept
    if collapsed:
        mid = (accept + reject) / 2.0
        accept = reject = mid
    return accept, reject, collapsed


def band_stats(probs, labels, accept, reject):
    wrong = labels == 0
    correct = labels == 1
    fa = float((probs[wrong] >= accept).mean()) if wrong.any() else 0.0
    fr = float((probs[correct] < reject).mean()) if correct.any() else 0.0
    unsure = float(((probs >= reject) & (probs < accept)).mean()) if len(probs) else 0.0
    return fa, fr, unsure


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--run", required=True)
    a.add_argument("--batch", type=int, default=64)
    a = a.parse_args()

    out = ROOT / "out" / a.run
    best = out / "best"
    run_info = json.loads((out / "run.json").read_text(encoding="utf-8"))
    cards = {c["point_id"]: c for c in read_jsonl(ROOT / "data" / "cards.jsonl")}
    val = read_jsonl(ROOT / "data" / "val.jsonl")
    assert val, "data/val.jsonl is empty"

    tok = AutoTokenizer.from_pretrained(best)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cuda":
        torch.backends.cuda.matmul.allow_tf32 = False
    model = Grader(run_info["size"], model=run_info.get("model"), revision=run_info.get("revision"))
    model.load_state_dict(torch.load(best / "model.pt", map_location="cpu", weights_only=True))
    model.float().to(device).eval()

    texts = [input_text(cards[r["point_id"]], r["text"], tok.sep_token) for r in val]
    logits = []
    with torch.no_grad():
        for i in range(0, len(texts), a.batch):
            x = tok(texts[i:i + a.batch], padding="max_length", truncation=True, max_length=MAX_LEN, return_tensors="pt")
            p_logit, _ = model(x["input_ids"].to(device), x["attention_mask"].to(device))
            logits.append(p_logit.float().cpu().numpy())

    p_logits = np.concatenate(logits, axis=0).astype(np.float64)
    labels = np.array([1 if r["label"] == "correct" else 0 for r in val], dtype=np.int8)
    levels = np.array([r["level"] for r in val], dtype=str)

    nll_before = float(F.binary_cross_entropy_with_logits(torch.from_numpy(p_logits), torch.from_numpy(labels.astype(np.float64))).item())
    temp = fit_temperature(p_logits, labels)
    nll_after = float(F.binary_cross_entropy_with_logits(torch.from_numpy(p_logits / temp), torch.from_numpy(labels.astype(np.float64))).item())
    print(f"temperature={temp:.6f} (val NLL {nll_before:.4f} -> {nll_after:.4f})")

    probs = torch.sigmoid(torch.from_numpy(p_logits / temp)).numpy()

    g_acc, g_rej, g_collapsed = pick_thresholds(probs, labels)
    if g_collapsed:
        print(f"Note (global): reject > accept; set both to midpoint {g_acc:.6f}")
    g_fa, g_fr, g_unsure = band_stats(probs, labels, g_acc, g_rej)
    print(f"global (n={len(val)}): accept={g_acc:.4f} reject={g_rej:.4f} FA={g_fa:.1%} FR={g_fr:.1%} unsure={g_unsure:.1%}")
    if g_unsure > MAX_UNSURE:
        print(f"WARNING: global unsure share is {g_unsure:.1%} (> {MAX_UNSURE:.0%}) — model is not good enough yet")

    per_level = {}
    for lvl in LEVELS:
        mask = levels == lvl
        n = int(mask.sum())
        if n < MIN_LEVEL_ROWS:
            print(f"{lvl} (n={n}): skipped (< {MIN_LEVEL_ROWS} rows, using global)")
            continue
        acc, rej, collapsed = pick_thresholds(probs[mask], labels[mask])
        if collapsed:
            print(f"Note ({lvl}): reject > accept; set both to midpoint {acc:.6f}")
        fa, fr, unsure = band_stats(probs[mask], labels[mask], acc, rej)
        print(f"{lvl} (n={n}): accept={acc:.4f} reject={rej:.4f} FA={fa:.1%} FR={fr:.1%} unsure={unsure:.1%}")
        if unsure > MAX_UNSURE:
            print(f"WARNING: {lvl} unsure share is {unsure:.1%} (> {MAX_UNSURE:.0%}) — model is not good enough yet")
        per_level[lvl] = {"accept": acc, "reject": rej}

    out_path = out / "thresholds.json"
    out_path.write_text(json.dumps({
        "run": a.run,
        "temperature": temp,
        "global": {"accept": g_acc, "reject": g_rej},
        "per_level": per_level,
    }, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {out_path}")


if __name__ == "__main__":
    main()
