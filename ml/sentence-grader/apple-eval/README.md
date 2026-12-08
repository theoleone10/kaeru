# Apple FoundationModels vs. Kaeru Grader

Compares Apple's on-device `FoundationModels` LLM (`SystemLanguageModel.default`) against our trained sentence grader on the same stratified validation + junk sample (`sample.jsonl` and `ours.jsonl`).

## Requirements (macOS)

- Apple Silicon Mac running **macOS 26** or later
- **Apple Intelligence** enabled in System Settings (with on-device model assets downloaded)
- **Xcode 26** (or Swift 6 toolchain with the macOS 26 SDK)
- Stock `python3` (stdlib only — no virtualenv or `numpy` needed)

## Run on Mac

```bash
cd ml/sentence-grader/apple-eval
swift run -c release apple-eval --in sample.jsonl --out apple.jsonl
python3 report.py
```

Notes:
- **Resumable:** each result line is appended and flushed immediately. Re-running the same command skips IDs already present in `apple.jsonl`.
- **Quick smoke test / subset:** pass `--limit 50` and/or `--level N5` to `apple-eval`.
- **SDK differences:** any `FoundationModels` API name that may vary across Xcode 26 SDK seeds is marked with a `// CHECK:` comment in `Sources/apple-eval/`.
- `python3 report.py` reads `sample.jsonl`, `ours.jsonl`, and `apple.jsonl` and writes `report.md`.

## Regenerate Sample on Windows

From the repository root (using the sentence-grader `.venv` and a trained handoff directory):

```powershell
ml\sentence-grader\.venv\Scripts\python.exe ml\sentence-grader\scripts\16_apple_sample.py `
  --handoff ml\sentence-grader\out\<run>\handoff `
  --n 1000 --junk-n 150 --seed 42
```

This overwrites `ml/sentence-grader/apple-eval/sample.jsonl` and `ml/sentence-grader/apple-eval/ours.jsonl`, which can be committed so the Mac needs no training data or PyTorch environment.
