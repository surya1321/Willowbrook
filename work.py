"""Collect real evidence independently of the town meeting simulation."""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import sqlite3
import subprocess
import urllib.request
import uuid
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parent
IMAGE = "node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400"
SOURCES = {
    "Georgia Tech OMSCS": (
        "https://omscs.gatech.edu/deadlines-decisions-requirements-and-guidelines",
        r"Application deadline for Fall matriculation.{0,140}?Application deadline for Spring matriculation\s*:\s*[A-Za-z]+ \d{1,2}"),
    "Georgia Tech preferred background": (
        "https://omscs.gatech.edu/admission-criteria",
        r"Preferred qualifications for admitted OMSCS students.{10,400}?or higher\."),
    "Stanford CS": (
        "https://www.cs.stanford.edu/admissions-graduate-application-deadlines",
        r"Master['’]s Application Autumn [A-Za-z]+ \d{1,2}, \d{4} [A-Za-z]+ \d{1,2}, \d{4} [A-Za-z]+ \d{4}")
}

class VisibleText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = False

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style"}:
            self.skip = True

    def handle_endtag(self, tag):
        if tag in {"script", "style"}:
            self.skip = False

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)

def extract(page, pattern):
    parser = VisibleText()
    parser.feed(page)
    match = re.search(pattern, " ".join(" ".join(parser.parts).split()), re.I)
    if not match:
        raise ValueError("Source changed. Recheck the official page manually.")
    return match.group()

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

def read_source(url, pattern):
    with urllib.request.build_opener(NoRedirect).open(url, timeout=15) as res:
        return extract(res.read(2_000_000).decode("utf-8", "replace"), pattern)

def command(*args, data=None):
    result = subprocess.run(args, cwd=ROOT, input=data, capture_output=True, timeout=100)
    if result.returncode:
        raise RuntimeError(f"{args[0]} exited {result.returncode}. " +
                           (result.stderr or result.stdout).decode(errors="replace")[-400:])
    return result.stdout

def isolated_tests(revision):
    # Only these two committed files enter the container. No host bind mounts.
    archive = command("git", "archive", "--format=tar", revision, "core.js", "core.test.cjs")
    result = command("docker","run","--pull=never","--rm","-i","--network=none",
        "--read-only","--user=1000:1000","--security-opt=no-new-privileges",
        "--cap-drop=ALL","--pids-limit=64","--cpus=1","--memory=384m",
        "--tmpfs=/tmp:rw,nosuid,nodev,size=32m,mode=1777",IMAGE,
        "sh","-ec","cd /tmp && tar xf - && node --test core.test.cjs",data=archive).decode()
    if not re.search(r'(?m)^# pass [1-9]\d*$',result) or '# fail 0' not in result:
        raise ValueError("Unexpected test output")
    return result

def main(scope="all", goal="", *, daily=False):
    if (ROOT/"runtime"/"PAUSE").exists():
        print("Paused by runtime/PAUSE")
        return 0
    if scope not in {"all", "qa", "ms"}:
        raise ValueError("Unknown focus")
    if daily and not goal.strip():
        print("What should I work on? Set a goal and choose qa, ms or all.")
        return 2
    now = dt.datetime.now(dt.timezone.utc)
    key = now.strftime('%Y%m%dT%H%M%SZ')+'-'+uuid.uuid4().hex[:6]
    root = ROOT/'runtime'/'work'
    folder = root/key
    root.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(root/'history.sqlite',timeout=5)
    db.executescript("""
        CREATE TABLE IF NOT EXISTS priorities(run TEXT PRIMARY KEY, scope TEXT, goal TEXT);
        CREATE TABLE IF NOT EXISTS scheduled(day TEXT, scope TEXT, goal TEXT, run TEXT,
          PRIMARY KEY(day, scope, goal));
        CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, started TEXT, revision TEXT, status TEXT);
        CREATE TABLE IF NOT EXISTS evidence(run TEXT, role TEXT, source TEXT, status TEXT,
          body TEXT, digest TEXT, PRIMARY KEY(run,role));
    """)
    revision = command("git","rev-parse","HEAD").decode().strip()
    lines = ["# Willowbrook work record",now.isoformat(),"Git revision `"+revision+"`"]
    if daily:
        slot = (now.date().isoformat(),scope,goal)
        if not db.execute("INSERT OR IGNORE INTO scheduled VALUES(?,?,?,?)", (*slot,key)).rowcount:
            prior = db.execute("SELECT run FROM scheduled WHERE day=? AND scope=? AND goal=?",slot).fetchone()[0]
            status = db.execute("SELECT status FROM runs WHERE id=?",(prior,)).fetchone()[0]
            db.close()
            print(f"Already attempted today · {prior} · {status}")
            return int(status != "complete")
    folder.mkdir()
    db.execute("INSERT INTO priorities VALUES(?,?,?)",(key,scope,goal))
    lines.extend(["## Owner focus",scope,"    "+(goal or "Manual evidence collection").replace("\n","\n    ")])
    db.execute("INSERT INTO runs VALUES(?,?,?,?)",(key,now.isoformat(),revision,"started"))
    db.commit()
    results = {}
    updates = {}
    def capture(role,source,action):
        previous = db.execute("SELECT digest FROM evidence WHERE role=? AND status='ok' ORDER BY rowid DESC LIMIT 1",(role,)).fetchone()
        try:
            body = action().strip()
            status = 'ok'
        except Exception as err:
            status = 'blocked'
            body = str(err)
        digest = hashlib.sha256(body.encode()).hexdigest()
        db.execute("INSERT INTO evidence VALUES(?,?,?,?,?,?)",(key,role,source,status,body,digest))
        db.commit()
        results[role]=status
        delta = ("unchanged" if previous[0]==digest else "changed") if previous and status=='ok' else status
        lines.extend(["## "+role+" · "+delta,source,"    "+body.replace("\n","\n    ")])
        owner={"Georgia Tech OMSCS":"Admissions","Georgia Tech preferred background":"Research","Stanford CS":"Applications","QA":"QA"}[role]
        if status!='ok':
            updates[owner]=role+' blocked. Inspect the evidence record.'
        elif role=='QA':
            count=re.search(r'# pass (\d+)',body)
            updates[owner]=count[1]+' core tests passed in Docker at '+revision[:10] if count else 'Test count unavailable'
        else:
            updates[owner]=role+' ('+delta+') · '+body
        return body
    if scope in ("all","qa"):
        tests=capture("QA","Network-disabled Docker test of committed core",lambda:isolated_tests(revision))
        (folder/"tests.txt").write_text(tests)
    if scope in ("all","ms"):
        for name,(url,pattern) in SOURCES.items():
            capture(name,url,lambda:read_source(url,pattern))
        lines.extend(["## Interpretation","Stanford lists the entry quarter, opening date, application deadline and decision month in that order. Georgia Tech specifies recurring dates. Confirm the intake before applying. The examples do not establish eligibility.","No paid model or notification API calls were made by this collector."])
    state="complete" if all(x=="ok" for x in results.values()) else "partial"
    path=folder/"work.md"
    packet=dict(id=key, scope=scope, goal=goal, started=now.isoformat(), revision=revision, updates=updates, results=results)
    # A scheduled retry trusts the database. Never mark complete before publication.
    published = False
    try:
        path.write_text("\n\n".join(lines)+"\n")
        tmp=folder/'packet.json'
        tmp.write_text(json.dumps(packet))
        tmp.replace(root/'latest.json')
        published = True
    finally:
        if not published:
            state = "publish_failed"
        with db:
            db.execute("UPDATE runs SET status=? WHERE id=?",(state,key))
        db.close()
    print(json.dumps(dict(status=state,results=results,record=str(path))))
    return int(state!="complete")

if __name__=="__main__":
    os.umask(0o077)
    parser = argparse.ArgumentParser(description="Run bounded Willowbrook tools")
    parser.add_argument("--focus", choices=["all","qa","ms"])
    parser.add_argument("--daily", action="store_true", help="Use the private brief once per UTC day and priority")
    args = parser.parse_args()
    if (ROOT/"runtime"/"PAUSE").exists():
        raise SystemExit(main())
    brief = {}
    if args.daily and (ROOT/"brief.json").exists():
        brief = json.loads((ROOT/"brief.json").read_text())
    if args.daily and not (args.focus or brief.get("focus")):
        raise SystemExit("Choose focus in brief.json (qa, ms or all). What should I check today?")
    raise SystemExit(main(args.focus or brief.get("focus","all"), brief.get("goal",""), daily=args.daily))
