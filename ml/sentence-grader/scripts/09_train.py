"""Train the sentence grader (spec 7.9). Usage: python scripts/09_train.py --run r1 [--size 70m|130m] [--epochs 4] [--batch 32] [--grad-accum 1] [--seed 1]"""
import argparse, json, math, random, sys, time
from pathlib import Path
import torch
from torch import nn
from torch.nn import functional as F
from transformers import AutoTokenizer, get_linear_schedule_with_warmup

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.grader import Grader, LEVELS, MAX_LEN, MODELS, TYPES, input_text, read_jsonl  # noqa: E402


def augment(t, rng):
    if rng.random() < .2: t = t.translate(str.maketrans("。、！？", ".,!?"))
    if rng.random() < .3: t = t.removesuffix("。")
    if rng.random() < .1: t = t.replace("、", "")
    return t


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--size", choices=list(MODELS), default="70m")
    a.add_argument("--epochs", type=int, default=4); a.add_argument("--batch", type=int, default=32)
    a.add_argument("--grad-accum", type=int, default=1)
    a.add_argument("--seed", type=int, default=1); a.add_argument("--run", required=True)
    a = a.parse_args()
    assert a.grad_accum >= 1, "--grad-accum must be >= 1"
    torch.manual_seed(a.seed); rng = random.Random(a.seed)
    model_name, revision = MODELS[a.size]
    cards = {c["point_id"]: c for c in read_jsonl(ROOT / "data" / "cards.jsonl")}
    train, val = read_jsonl(ROOT / "data" / "train.jsonl"), read_jsonl(ROOT / "data" / "val.jsonl")
    kw = {"revision": revision} if revision else {}
    tok = AutoTokenizer.from_pretrained(model_name, **kw)

    def batch(rows, aug):
        c = [cards[r["point_id"]] for r in rows]
        # This tokenizer doesn't separate text pairs, so the separator is written out.
        texts = [input_text(k, augment(r["text"], rng) if aug else r["text"], tok.sep_token) for k, r in zip(c, rows)]
        x = tok(texts, padding=True, truncation=True, max_length=MAX_LEN, return_tensors="pt")
        y = torch.tensor([float(r["label"] == "correct") for r in rows])
        e = torch.tensor([TYPES.index(r["error_type"]) if r["error_type"] else -100 for r in rows])
        return x["input_ids"].cuda(), x["attention_mask"].cuda(), y.cuda(), e.cuda()

    assert tok.sep_token_id in tok(f"あ{tok.sep_token}い")["input_ids"][1:-1], "separator is not read as one token"
    model = Grader(a.size).cuda()
    heads = [*model.ok.parameters(), *model.err.parameters()]
    opt = torch.optim.AdamW([{"params": model.enc.parameters(), "lr": 3e-5}, {"params": heads, "lr": 1e-4}], weight_decay=.01)
    num_micro = math.ceil(len(train) / a.batch)
    steps = a.epochs * math.ceil(num_micro / a.grad_accum)
    sched = get_linear_schedule_with_warmup(opt, int(.06 * steps), steps)
    out = ROOT / "out" / a.run; out.mkdir(parents=True, exist_ok=True)
    (out / "run.json").write_text(json.dumps({
        "run": a.run, "size": a.size, "model": model_name, "revision": revision,
        "seed": a.seed, "epochs": a.epochs,
    }, indent=2) + "\n", encoding="utf-8")

    def evaluate():
        model.eval(); probs, types = [], []
        with torch.no_grad(), torch.autocast("cuda", torch.bfloat16):
            for i in range(0, len(val), 64):
                ids, mask, _, _ = batch(val[i:i + 64], False)
                p, t = model(ids, mask)
                probs += p.float().sigmoid().tolist(); types += t.argmax(-1).tolist()
        hit = lambda rs: round(sum((p > .5) == (r["label"] == "correct") for r, p in rs) / len(rs), 4) if rs else None
        rs = list(zip(val, probs))
        acc_ok, acc_bad = hit([x for x in rs if x[0]["label"] == "correct"]), hit([x for x in rs if x[0]["label"] != "correct"])
        bad = [(r, t) for r, t in zip(val, types) if r["error_type"]]
        return {"balanced_accuracy": round((acc_ok + acc_bad) / 2, 4), "correct_accepted": acc_ok, "wrong_caught": acc_bad,
                "error_type_accuracy": round(sum(TYPES[t] == r["error_type"] for r, t in bad) / len(bad), 4) if bad else None,
                "wrong_caught_by_type": {k: [hit([x for x in rs if x[0]["error_type"] == k]), sum(r["error_type"] == k for r in val)] for k in TYPES},
                "by_level": {l: hit([x for x in rs if x[0]["level"] == l]) for l in LEVELS}}

    best = -1
    with open(out / "metrics.jsonl", "w", encoding="utf-8") as log:
        def note(d): log.write(json.dumps(d) + "\n"); log.flush(); print(json.dumps(d), flush=True)
        note({"epoch": 0, **evaluate()})
        for ep in range(1, a.epochs + 1):
            model.train(); rng.shuffle(train); t0, tot = time.time(), 0.
            opt.zero_grad()
            for step, i in enumerate(range(0, len(train), a.batch)):
                ids, mask, y, e = batch(train[i:i + a.batch], True)
                with torch.autocast("cuda", torch.bfloat16):
                    p, t = model(ids, mask)
                    loss = F.binary_cross_entropy_with_logits(p, y)
                    if (e >= 0).any(): loss = loss + .5 * F.cross_entropy(t, e)
                win = min(a.grad_accum, num_micro - (step // a.grad_accum) * a.grad_accum)
                (loss / win).backward()
                tot += loss.item() * len(y)
                if (step + 1) % a.grad_accum == 0 or step + 1 == num_micro:
                    nn.utils.clip_grad_norm_(model.parameters(), 1.)
                    opt.step(); sched.step(); opt.zero_grad()
            m = evaluate(); note({"epoch": ep, "loss": round(tot / len(train), 4), "seconds": round(time.time() - t0), **m})
            if m["balanced_accuracy"] <= best: break  # early stop
            best = m["balanced_accuracy"]
            (out / "best").mkdir(exist_ok=True); torch.save(model.state_dict(), out / "best" / "model.pt"); tok.save_pretrained(out / "best")


if __name__ == "__main__":
    main()
