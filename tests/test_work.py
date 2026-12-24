import sqlite3
from pathlib import Path
import pytest
import work


def test_evidence_is_grounded_and_fails_closed():
    pattern = work.SOURCES["Stanford CS"][1]
    row = "Master's Application Autumn September 15, 2026 December 8, 2026 March 2027"
    assert work.extract("<tr><td>"+row+"</td></tr>", pattern) == row
    with pytest.raises(ValueError):
        work.extract("<script>"+row+"</script>No reliable data", pattern)


def test_partial_runs_keep_previous_evidence(tmp_path, monkeypatch):
    monkeypatch.setattr(work, "ROOT", tmp_path)
    monkeypatch.setattr(work, "command", lambda *a: b"abc123")
    monkeypatch.setattr(work, "isolated_tests", lambda rev: "# pass 6")
    monkeypatch.setattr(work, "read_source", lambda *a: "official evidence")
    assert work.main() == 0
    def fail(*args):
        raise TimeoutError("unavailable")
    monkeypatch.setattr(work, "read_source", fail)
    assert work.main() == 1
    root = tmp_path / "runtime" / "work"
    with sqlite3.connect(root / "history.sqlite") as db:
        assert db.execute("select count(*) from evidence where status='ok'").fetchone()[0] == 5
        assert db.execute("select count(*) from evidence where status='blocked'").fetchone()[0] == 3
    assert len(list(root.glob("*/work.md"))) == 2


def test_daily_priority_limits_tools_and_restarts(tmp_path, monkeypatch):
    monkeypatch.setattr(work, "ROOT", tmp_path)
    monkeypatch.setattr(work, "command", lambda *a: b"abc123")
    calls = []
    monkeypatch.setattr(work, "isolated_tests", lambda rev: calls.append("qa") or "# pass 6")
    monkeypatch.setattr(work, "read_source", lambda *args: calls.append("ms") or "checked")
    assert work.main("qa", "", daily=True) == 2
    assert not (tmp_path / "runtime").exists()
    for _ in range(2):
        assert work.main("qa", "check core", daily=True) == 0
    assert calls == ["qa"]
    assert work.main("ms", "check requirements", daily=True) == 0
    assert calls == ["qa"] + ["ms"] * len(work.SOURCES)
    folder = tmp_path / "runtime" / "work"
    with sqlite3.connect(folder / "history.sqlite") as db:
        assert db.execute("SELECT scope, goal FROM priorities ORDER BY rowid").fetchall() == [
            ("qa", "check core"), ("ms", "check requirements")]
    assert any("check requirements" in p.read_text() for p in folder.glob("*/work.md"))


def test_pause_precedes_all_io(tmp_path, monkeypatch):
    monkeypatch.setattr(work, "ROOT", tmp_path)
    (tmp_path / "runtime").mkdir()
    (tmp_path / "runtime" / "PAUSE").touch()
    assert work.main() == 0
    assert not (tmp_path / "runtime" / "work").exists()


def test_failed_daily_attempt_stays_visible(tmp_path, monkeypatch):
    monkeypatch.setattr(work, "ROOT", tmp_path)
    monkeypatch.setattr(work, "command", lambda *a: b"abc123")
    def failed(rev):
        raise RuntimeError("Docker offline")
    monkeypatch.setattr(work, "isolated_tests", failed)
    for _ in range(2):
        assert work.main("qa", "check core", daily=True) == 1
    assert len(list((tmp_path / "runtime" / "work").glob("*/work.md"))) == 1


def test_interrupted_publication_never_reports_success(tmp_path, monkeypatch):
    monkeypatch.setattr(work, "ROOT", tmp_path)
    monkeypatch.setattr(work, "command", lambda *args: b"abc123")
    calls = []
    monkeypatch.setattr(work, "isolated_tests", lambda rev: calls.append(rev) or "# pass 6")
    root = tmp_path / "runtime/work"
    root.mkdir(parents=True)
    latest = root / "latest.json"
    latest.write_text('{"id":"old"}')

    def interrupt(source, destination):
        assert destination == latest
        raise OSError("publication interrupted")

    with monkeypatch.context() as patch:
        patch.setattr(Path, "replace", interrupt)
        with pytest.raises(OSError, match="publication interrupted"):
            work.main("qa", "verify", daily=True)

    assert latest.read_text() == '{"id":"old"}'
    assert work.main("qa", "verify", daily=True) == 1
    assert calls == ["abc123"]
    with sqlite3.connect(root / "history.sqlite") as db:
        assert db.execute("SELECT status FROM runs").fetchone() == ("publish_failed",)
