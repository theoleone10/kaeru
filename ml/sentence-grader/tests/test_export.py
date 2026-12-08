"""Tests for 10b_export.py GitHub pre-release handoff upload."""
import importlib.util
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent


def load_script(name: str):
    spec = importlib.util.spec_from_file_location("script_" + name, ROOT / f"scripts/{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


E = load_script("10b_export")


def test_upload_handoff_creates_prerelease_when_missing(tmp_path, monkeypatch):
    a = tmp_path / "model.safetensors"
    b = tmp_path / "thresholds.json"
    a.write_bytes(b"weights")
    b.write_text("{}", encoding="utf-8")
    (tmp_path / "subdir").mkdir()

    calls = []

    def fake_run(cmd, **kwargs):
        calls.append((cmd, kwargs))
        if cmd[:3] == ["gh", "release", "view"]:
            return subprocess.CompletedProcess(cmd, returncode=1)
        return subprocess.CompletedProcess(cmd, returncode=0)

    monkeypatch.setattr(E.subprocess, "run", fake_run)
    E.upload_handoff(tmp_path, "r3-130m")

    assert [c[0] for c in calls] == [
        ["gh", "release", "view", "grader-handoff-r3-130m"],
        [
            "gh", "release", "create", "grader-handoff-r3-130m",
            "--prerelease",
            "--title", "Grader handoff r3-130m",
            "--notes", "Training handoff for the Core ML conversion workflow; not an app model.",
        ],
        ["gh", "release", "upload", "grader-handoff-r3-130m", str(a), str(b), "--clobber"],
    ]
    assert calls[1][1].get("check") is True
    assert calls[2][1].get("check") is True


def test_upload_handoff_reuses_existing_release(tmp_path, monkeypatch):
    f = tmp_path / "run.json"
    f.write_text("{}", encoding="utf-8")

    calls = []

    def fake_run(cmd, **kwargs):
        calls.append((cmd, kwargs))
        return subprocess.CompletedProcess(cmd, returncode=0)

    monkeypatch.setattr(E.subprocess, "run", fake_run)
    E.upload_handoff(tmp_path, "r3-130m")

    assert [c[0] for c in calls] == [
        ["gh", "release", "view", "grader-handoff-r3-130m"],
        ["gh", "release", "upload", "grader-handoff-r3-130m", str(f), "--clobber"],
    ]
    assert calls[1][1].get("check") is True


def test_upload_handoff_empty_dir_exits(tmp_path, monkeypatch):
    called = False

    def fake_run(cmd, **kwargs):
        nonlocal called
        called = True
        return subprocess.CompletedProcess(cmd, returncode=0)

    monkeypatch.setattr(E.subprocess, "run", fake_run)
    with pytest.raises(SystemExit):
        E.upload_handoff(tmp_path, "r3-130m")
    assert not called
