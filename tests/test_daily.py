"""Daily runner contract. Every test has a private clock, filesystem and offline transport."""
import json
import os
from pathlib import Path
import subprocess
import pytest

ROOT = Path(__file__).resolve().parents[1]
MODULE = json.dumps(str(ROOT / "daily.cjs"))
DATE = "2030-05-10"
BRIEF = {
    "goal": "Finish portfolio and MS applications",
    "engineering": "Check duplicate submissions", "ms": "Compare systems courses",
    "currency": "INR", "limit": "500", "expenses": "API 125", "notes": "Team estimate",
    "updates": {"QA": "Added idempotence test"},
}


@pytest.fixture()
def folder(tmp_path):
    (tmp_path / "brief.json").write_text(json.dumps(BRIEF))
    return tmp_path


def run(folder, *args, day=DATE, clock="09:00", ok=True, transport="deny"):
    # No external requests, even if credentials exist in the launching shell.
    script = f"""
const {{tick,settings}} = require({MODULE})
const fs=require('node:fs')
global.fetch=async(url,options)=>{{
  fs.appendFileSync('requests.txt',options.body+'\\n')
  if({json.dumps(transport)}!=='accept')throw Error('private response detail')
  return {{ok:true,json:async()=>({{ok:true,result:{{message_id:123}}}})}}
}}
Promise.resolve().then(()=>tick(settings({json.dumps(args)}),new Date('{day}T{clock}:00')))
  .then(r=>console.log(r||'idle')).catch(e=>{{console.error(e.message);process.exitCode=1}})
"""
    env = {**os.environ, "TELEGRAM_BOT_TOKEN": "42:test_only", "TELEGRAM_CHAT_ID": "123"}
    env.pop("OPENAI_API_KEY", None)
    if os.getenv("WILLOWBROOK_REPO") != str(folder):
        env.pop("WILLOWBROOK_REPO", None)
    proc = subprocess.run(["node", "-e", script], cwd=folder, text=True, capture_output=True,
                          env=env, timeout=15)
    assert (proc.returncode == 0) == ok, proc.stderr or proc.stdout
    assert "test_only" not in proc.stderr and "private response detail" not in proc.stderr
    return proc.stdout.strip()


def report(folder, day=DATE):
    return json.loads((folder / "runtime" / day / "report.json").read_text())


def test_date_boundary_and_no_duplicates(folder):
    assert run(folder, "--watch", clock="08:59") == "idle"
    assert run(folder, "--watch", "--at=10:30", clock="10:29") == "idle"
    assert not (folder / "runtime").exists()
    digest = run(folder, "--watch", clock="10:00")
    assert digest == run(folder, "--watch", clock="16:00")
    archive = folder / "runtime" / DATE
    assert digest == (archive / "digest.txt").read_text().strip()
    assert "Historian" in (archive / "meeting.md").read_text()
    assert not (folder / "requests.txt").exists()
    saved = report(folder)
    assert saved["world"]["step"] == 4
    assert len(saved["messages"]) == 544
    assert saved["calendarDate"] == DATE
    assert (folder / "runtime" / "historian.md").read_text().count("Meeting saved") == 1


def test_pause_retry_and_recovery(folder):
    runtime = folder / "runtime"
    runtime.mkdir()
    pause = runtime / "PAUSE"
    pause.touch()
    assert run(folder) == run(folder) == "Paused"
    pause.unlink()
    (folder / "brief.json").write_text("bad")
    run(folder, ok=False)
    assert not (runtime / DATE).exists()
    (folder / "brief.json").write_text(json.dumps(BRIEF))
    run(folder)
    issues = report(folder)["world"]["incidents"]
    assert [i["kind"] for i in issues] == ["pause", "failure"]
    assert "Retrying" in (runtime / "historian.md").read_text()
    fixed = dict(issues[1], status="resolved", next="Corrected JSON")
    (folder / "brief.json").write_text(json.dumps(dict(BRIEF, incidents=[fixed])))
    run(folder, day="2030-05-11")
    (folder / "brief.json").write_text(json.dumps(BRIEF))
    run(folder, day="2030-05-13")
    world = report(folder, "2030-05-13")["world"]
    assert world["day"] == 3
    assert world["incidents"][1]["status"] == "resolved"
    assert world["incidents"][-1]["id"].endswith("-gap")


def test_transport_is_opt_in_and_ambiguous_results_do_not_resend(folder):
    run(folder, "--telegram", ok=False)
    run(folder, "--telegram", ok=False)
    assert (folder / "requests.txt").read_text().count("chat_id") == 1
    run(folder, "--telegram", "--retry-delivery", transport="accept")
    run(folder, "--telegram", "--retry-delivery", transport="accept")
    lines = (folder / "requests.txt").read_text().splitlines()
    assert len(lines) == 2
    assert json.loads(lines[1])["text"].strip() == run(folder)
    assert "test_only" not in (folder / "runtime" / "historian.md").read_text()


def test_corrupt_history_never_resets_memory(folder):
    run(folder)
    (folder / "runtime" / DATE / "report.json").write_text("{}")
    run(folder, day="2030-05-11", ok=False)
    assert not (folder / "runtime" / "2030-05-11").exists()
    assert "history unreadable" in (folder / "runtime" / "historian.md").read_text()


def test_busy_lock_preserves_owner(folder):
    runtime = folder / "runtime"
    runtime.mkdir()
    lock = runtime / "writer.pid"
    lock.write_text(str(os.getpid()))
    run(folder, ok=False)
    assert lock.read_text() == str(os.getpid())
    assert not (runtime / DATE).exists()


@pytest.mark.parametrize("flag", ["--at=24:00", "--at=09:60", "--retry-delivery", "--send", "--ai"])
def test_reject_misconfiguration(folder, flag):
    run(folder, flag, ok=False)
    assert not (folder / "runtime" / DATE).exists()
    assert not (folder / "requests.txt").exists()


def test_interrupted_writer_recovery(folder):
    completed = subprocess.Popen(["node", "-e", "process.exit(0)"])
    completed.wait(timeout=5)
    runtime = folder / "runtime"
    runtime.mkdir()
    (runtime / "writer.pid").write_text(str(completed.pid))
    run(folder)
    issue = report(folder)["world"]["incidents"][0]
    assert issue["kind"] == "pause" and issue["id"].endswith("-interrupted")
    assert not (runtime / "writer.pid").exists()


def test_validated_private_text_only(folder):
    from datetime import datetime
    timestamp = datetime.fromisoformat(DATE + "T09:00").timestamp()
    os.utime(folder / "brief.json", (timestamp, timestamp))
    run(folder, "--telegram", transport="accept")
    msg = json.loads((folder / "requests.txt").read_text())
    assert msg["chat_id"] == "123"
    assert "idempotence" in msg["text"]
    assert msg["link_preview_options"]["is_disabled"]
    assert msg["text"] == (folder / "runtime" / DATE / "digest.txt").read_text()


def test_stale_progress_excluded_and_git_observed(folder, monkeypatch):
    os.utime(folder / "brief.json", (1, 1))
    subprocess.run(["git", "init", "-q"], cwd=folder, check=True)
    subprocess.run(["git", "-c", "user.name=Demo", "-c", "user.email=demo@localhost",
                    "commit", "-qm", "Private subject", "--allow-empty"], cwd=folder, check=True)
    monkeypatch.setenv("WILLOWBROOK_REPO", str(folder))
    digest = run(folder)
    assert "idempotence" not in digest and "Private subject" not in digest
    assert "Git HEAD" in digest and "1 commit" in digest


def test_fresh_evidence_enters_meeting_once(folder):
    from datetime import datetime
    day = datetime.now().date().isoformat()
    root = folder / "runtime" / "work"
    root.mkdir(parents=True)
    packet = dict(started=datetime.now().astimezone().isoformat(), revision="abc123",
                  id="abc", updates={"QA":"Passed isolated tests"}, results={"Research":"blocked"})
    (root / "latest.json").write_text(json.dumps(packet))
    digest=run(folder,day=day)
    assert "Passed isolated tests" in digest
    assert "work-abc" in digest
    assert digest==run(folder,day=day)


@pytest.mark.parametrize("file,damage", [
    ("report.json", "{}"),
    ("meeting.md", ""),
    ("digest.txt", "wrong meeting"),
])
def test_damaged_archive_is_blocked_until_restored(folder, file, damage):
    original_digest = run(folder)
    archive = folder / "runtime" / DATE
    target = archive / file
    original = target.read_bytes()
    target.write_text(damage)
    run(folder, ok=False)
    assert target.read_text() == damage
    assert "history" in (folder / "runtime" / "historian.md").read_text()
    target.write_bytes(original)
    assert run(folder) == original_digest
    assert (folder / "runtime" / "historian.md").read_text().count("Meeting saved") == 1


def test_unrelated_evidence_excluded(folder):
    from datetime import datetime
    root = folder / "runtime" / "work"
    root.mkdir(parents=True)
    packet = dict(started=datetime.now().astimezone().isoformat(), revision="abc123",
                  goal="different priority", id="abc", updates={"QA":"unrelated"}, results={})
    (root / "latest.json").write_text(json.dumps(packet))
    digest = run(folder, day=datetime.now().date().isoformat())
    assert "another priority" in digest and "unrelated" not in digest
