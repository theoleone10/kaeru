"""Check training device, GPU memory, 1-step timing and largest batch that fits (spec 7.8).

Usage: python scripts/00_check_device.py [--size 70m|130m]
"""
import argparse, gc, sys, time
from pathlib import Path
import torch
from torch import nn
from torch.nn import functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.grader import Grader, MAX_LEN, MODELS, TYPES  # noqa: E402

BATCHES = (64, 48, 32, 16, 8)


def detect_device():
    if torch.cuda.is_available():
        props = torch.cuda.get_device_properties(0)
        return "cuda", props.name, f"{props.total_memory / 1024**3:.1f} GB"
    if torch.backends.mps.is_available():
        mem = f"{torch.mps.recommended_max_memory() / 1024**3:.1f} GB" if hasattr(torch.mps, "recommended_max_memory") else "n/a"
        return "mps", "Apple Silicon (MPS)", mem
    return "cpu", "none", "n/a"


def sync(device):
    if device == "cuda": torch.cuda.synchronize()
    elif device == "mps": torch.mps.synchronize()


def clear(device):
    gc.collect()
    if device == "cuda": torch.cuda.empty_cache()
    elif device == "mps": torch.mps.empty_cache()


def train_step(model, opt, bs, device):
    vocab = model.enc.config.vocab_size
    ids = torch.randint(1, vocab, (bs, MAX_LEN), device=device)
    mask = torch.ones((bs, MAX_LEN), dtype=torch.long, device=device)
    y = torch.randint(0, 2, (bs,), dtype=torch.float32, device=device)
    e = torch.randint(0, len(TYPES), (bs,), device=device)
    opt.zero_grad(set_to_none=True)
    with torch.autocast(device, dtype=torch.bfloat16):
        p, t = model(ids, mask)
        loss = F.binary_cross_entropy_with_logits(p, y) + .5 * F.cross_entropy(t, e)
    loss.backward()
    nn.utils.clip_grad_norm_(model.parameters(), 1.)
    opt.step()
    sync(device)


def try_step(model, opt, bs, device):
    try:
        train_step(model, opt, bs, device)
        return True
    except RuntimeError as err:
        if "out of memory" not in str(err).lower():
            raise
        return False


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--size", choices=list(MODELS), default="70m")
    a = a.parse_args()

    device, gpu, vram = detect_device()
    print(f"device: {device}")
    print(f"gpu: {gpu}")
    print(f"vram: {vram}")
    print(f"model: {a.size} ({MODELS[a.size][0]})")

    model = Grader(a.size).to(device)
    model.train()
    opt = torch.optim.AdamW(model.parameters(), lr=3e-5, weight_decay=.01)

    timed = False
    if try_step(model, opt, 32, device):  # warmup + allocate optimizer state
        opt.zero_grad(set_to_none=True); clear(device)
        if device == "cuda": torch.cuda.reset_peak_memory_stats()
        t0 = time.perf_counter()
        if try_step(model, opt, 32, device):
            dt = (time.perf_counter() - t0) * 1000
            peak = f" (peak {torch.cuda.max_memory_allocated() / 1024**3:.1f} GB)" if device == "cuda" else ""
            print(f"step (batch 32 x {MAX_LEN}, bf16): {dt:.1f} ms{peak}")
            timed = True
    if not timed:
        print(f"step (batch 32 x {MAX_LEN}, bf16): OOM")
        opt.zero_grad(set_to_none=True); clear(device)

    max_batch = None
    for bs in BATCHES:
        opt.zero_grad(set_to_none=True); clear(device)
        had_state = bool(opt.state)
        if try_step(model, opt, bs, device) and (had_state or try_step(model, opt, bs, device)):
            max_batch = bs
            break
    opt.zero_grad(set_to_none=True); clear(device)
    print(f"max_batch: {max_batch}")


if __name__ == "__main__":
    main()
