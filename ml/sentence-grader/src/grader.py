"""Shared model, constants, input formatting and JSONL reader for the sentence grader (spec 7.9)."""
import json
from pathlib import Path
from torch import nn
from transformers import AutoModel

MODELS = {
    "70m": ("sbintuitions/modernbert-ja-70m", "ca49e733a062934aef34312f496fea8f4a0beba8"),  # MIT
    "130m": ("sbintuitions/modernbert-ja-130m", None),  # MIT
}
TYPES = ["connection", "meaning", "register", "particle", "lookalike", "ungrammatical", "unnatural"]
LEVELS = ["N5", "N4", "N3", "N2", "N1"]
MAX_LEN = 192


def read_jsonl(path):
    # split("\n"), not splitlines(): JSON strings may hold U+2028
    return [json.loads(line) for line in Path(path).read_text(encoding="utf-8").split("\n") if line.strip()]


def input_text(card, sentence, sep):
    return f"[{card['level']}] {card['title']}：{card['meaning']}{sep}{sentence}"


class Grader(nn.Module):
    def __init__(self, size="70m", model=None, revision=None, attn_implementation="sdpa", enc=None):
        super().__init__()
        if enc is not None:
            self.enc = enc
        else:
            if model is None:
                model, revision = MODELS[size]
            kw = {"revision": revision} if revision else {}
            self.enc = AutoModel.from_pretrained(model, attn_implementation=attn_implementation, **kw)
        h = self.enc.config.hidden_size
        self.ok, self.err = nn.Linear(h, 1), nn.Linear(h, len(TYPES))

    def forward(self, input_ids, attention_mask):
        out = self.enc(input_ids=input_ids, attention_mask=attention_mask).last_hidden_state
        m = attention_mask.unsqueeze(-1).to(out.dtype)
        v = (out * m).sum(1) / m.sum(1).clamp(min=1)
        return self.ok(v).squeeze(-1), self.err(v)
