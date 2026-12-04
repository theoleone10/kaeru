"""Train the sentence grader (spec 7.9). Pilot: python scripts/09_train.py --epochs 1 --run pilot"""
import argparse, json, random, time
from pathlib import Path
import torch
from torch import nn
from torch.nn import functional as F
from transformers import AutoModel, AutoTokenizer, get_linear_schedule_with_warmup

ROOT = Path(__file__).resolve().parents[1]
MODEL, REVISION = "sbintuitions/modernbert-ja-70m", "ca49e733a062934aef34312f496fea8f4a0beba8"  # MIT
TYPES = ["connection", "meaning", "register", "particle", "lookalike", "ungrammatical", "unnatural"]

def read(name):
    return [json.loads(l) for l in (ROOT / "data" / name).read_text("utf8").splitlines() if l]

def augment(t, rng):
    if rng.random() < .2: t = t.translate(str.maketrans("。、！？", ".,!?"))
    if rng.random() < .3: t = t.removesuffix("。")
    if rng.random() < .1: t = t.replace("、", "")
    return t

class Grader(nn.Module):
    def __init__(self):
        super().__init__()
        self.enc = AutoModel.from_pretrained(MODEL, revision=REVISION, attn_implementation="sdpa")
        h = self.enc.config.hidden_size
        self.ok, self.err = nn.Linear(h, 1), nn.Linear(h, len(TYPES))
    def forward(self, x):
        out = self.enc(**x).last_hidden_state
        m = x["attention_mask"].unsqueeze(-1).to(out.dtype)
        v = (out * m).sum(1) / m.sum(1)
        return self.ok(v).squeeze(-1), self.err(v)

def main():
    a = argparse.ArgumentParser()
    a.add_argument("--epochs", type=int, default=4); a.add_argument("--batch", type=int, default=32)
    a.add_argument("--seed", type=int, default=1); a.add_argument("--run", required=True)
    a = a.parse_args()
    torch.manual_seed(a.seed); rng = random.Random(a.seed)
    cards = {c["point_id"]: c for c in read("cards.jsonl")}
    train, val = read("train.jsonl"), read("val.jsonl")
    tok = AutoTokenizer.from_pretrained(MODEL, revision=REVISION)
    def batch(rows, aug):
        c = [cards[r["point_id"]] for r in rows]
        # This tokenizer doesn't separate text pairs, so the separator is written out.
        x = tok([f"[{k['level']}] {k['title']}：{k['meaning']}{tok.sep_token}{augment(r['text'], rng) if aug else r['text']}"
                 for k, r in zip(c, rows)],
                padding=True, truncation=True, max_length=192, return_tensors="pt")
        y = torch.tensor([float(r["label"] == "correct") for r in rows])
        e = torch.tensor([TYPES.index(r["error_type"]) if r["error_type"] else -100 for r in rows])
        x = {k: x[k].cuda() for k in ("input_ids", "attention_mask")}
        return x, y.cuda(), e.cuda()
    assert tok.sep_token_id in tok(f"あ{tok.sep_token}い")["input_ids"][1:-1], "separator is not read as one token"
    model = Grader().cuda()
    heads = [*model.ok.parameters(), *model.err.parameters()]
    opt = torch.optim.AdamW([{"params": model.enc.parameters(), "lr": 3e-5}, {"params": heads, "lr": 1e-4}], weight_decay=.01)
    steps = a.epochs * -(-len(train) // a.batch)
    sched = get_linear_schedule_with_warmup(opt, int(.06 * steps), steps)
    out = ROOT / "out" / a.run; out.mkdir(parents=True, exist_ok=True)

    def evaluate():
        model.eval(); probs, types = [], []
        with torch.no_grad(), torch.autocast("cuda", torch.bfloat16):
            for i in range(0, len(val), 64):
                p, t = model(batch(val[i:i + 64], False)[0])
                probs += p.float().sigmoid().tolist(); types += t.argmax(-1).tolist()
        hit = lambda rs: round(sum((p > .5) == (r["label"] == "correct") for r, p in rs) / len(rs), 4) if rs else None
        rs = list(zip(val, probs))
        acc_ok, acc_bad = hit([x for x in rs if x[0]["label"] == "correct"]), hit([x for x in rs if x[0]["label"] != "correct"])
        bad = [(r, t) for r, t in zip(val, types) if r["error_type"]]
        return {"balanced_accuracy": round((acc_ok + acc_bad) / 2, 4), "correct_accepted": acc_ok, "wrong_caught": acc_bad,
                "error_type_accuracy": round(sum(TYPES[t] == r["error_type"] for r, t in bad) / len(bad), 4),
                "wrong_caught_by_type": {k: [hit([x for x in rs if x[0]["error_type"] == k]), sum(r["error_type"] == k for r in val)] for k in TYPES},
                "by_level": {l: hit([x for x in rs if x[0]["level"] == l]) for l in ("N5", "N2")}}

    best = -1
    with open(out / "metrics.jsonl", "w") as log:
        def note(d): log.write(json.dumps(d) + "\n"); log.flush(); print(json.dumps(d), flush=True)
        note({"epoch": 0, **evaluate()})
        for ep in range(1, a.epochs + 1):
            model.train(); rng.shuffle(train); t0, tot = time.time(), 0.
            for i in range(0, len(train), a.batch):
                x, y, e = batch(train[i:i + a.batch], True)
                with torch.autocast("cuda", torch.bfloat16):
                    p, t = model(x)
                    loss = F.binary_cross_entropy_with_logits(p, y)
                    if (e >= 0).any(): loss = loss + .5 * F.cross_entropy(t, e)
                opt.zero_grad(); loss.backward()
                nn.utils.clip_grad_norm_(model.parameters(), 1.); opt.step(); sched.step(); tot += loss.item() * len(y)
            m = evaluate(); note({"epoch": ep, "loss": round(tot / len(train), 4), "seconds": round(time.time() - t0), **m})
            if m["balanced_accuracy"] <= best: break  # early stop
            best = m["balanced_accuracy"]
            (out / "best").mkdir(exist_ok=True); torch.save(model.state_dict(), out / "best" / "model.pt"); tok.save_pretrained(out / "best")

main()
