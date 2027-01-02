"""GradPath Desk. A local shortlist and evidence ledger."""
import argparse
import csv
import hashlib
import io
import json
import os
import re
import secrets
import sqlite3
from datetime import date, datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
DB = ROOT / "runtime" / "desk.sqlite"
FIELDS = ("University", "Program", "Campus", "Sheet total USD",
          "Date or planning estimate", "Date basis", "Sources")
STAGES = ("To review", "In progress", "Blocked", "Done")
TEAM = {
    "Chief of Staff": "Owner", "Admissions": "Chief of Staff",
    "Calendar": "Admissions", "Source Review": "Admissions",
    "Finance": "Chief of Staff", "Cost Review": "Finance", "Historian": "Chief of Staff"
}


def connect(path=DB):
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    db.executescript("""
        CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY, data TEXT, stage TEXT, note TEXT);
        CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, cap INTEGER);
        CREATE TABLE IF NOT EXISTS log(stamp TEXT, event TEXT);
    """)
    return db


def dollars(value):
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]{1,8}(?:\.[0-9]{1,2})?", value):
        raise ValueError("Use a USD amount with up to two decimals.")
    whole, _, cents = value.partition(".")
    return int(whole) * 100 + int(cents.ljust(2, "0"))


def money(amount):
    return "Unknown" if amount is None else f"${amount / 100:,.2f}"


def parse(raw):
    reader = csv.DictReader(io.StringIO(raw.lstrip("\ufeff"), newline=""), strict=True)
    names = reader.fieldnames or []
    if not set(FIELDS).issubset(names) or len(names) != len(set(names)):
        raise ValueError("Choose a GradPath shortlist CSV with unique column names.")
    result = {}
    for row in reader:
        if None in row or None in row.values() or len(result) >= 500:
            raise ValueError("Invalid column count or more than 500 programs.")
        school, program, campus, total, when, basis, links = [
            " ".join(row[k].split()) for k in FIELDS]
        if not school or not program or max(map(len, (school, program, campus, when, basis))) > 300:
            raise ValueError(f"Check required fields on line {reader.line_num}.")
        key = hashlib.sha256(json.dumps([school, program, campus]).encode()).hexdigest()
        if key in result:
            raise ValueError(f"Duplicate program on line {reader.line_num}.")
        cost = None if total.lower() in ("", "unknown", "n/a") else dollars(total)
        urls = [s for s in links.split() if s.startswith("https://") and urlsplit(s).hostname]
        result[key] = dict(school=school, program=program, campus=campus, cost=cost,
                           when=when, basis=basis or "Unknown", urls=urls)
    if not result:
        raise ValueError("The shortlist is empty.")
    return result


def record(db, event):
    db.execute("INSERT INTO log VALUES (?,?)", (datetime.now(timezone.utc).isoformat(timespec="seconds"), event))


def set_budget(db, cap):
    # Keep the comparison and progress updates in the caller's write transaction.
    db.execute("INSERT OR IGNORE INTO settings VALUES (1,?)", (cap,))
    previous = db.execute("SELECT cap FROM settings WHERE id=1").fetchone()[0]
    if previous == cap:
        return
    db.execute("UPDATE settings SET cap=? WHERE id=1", (cap,))
    for key, raw in db.execute("SELECT id,data FROM items WHERE stage='Done'").fetchall():
        item = json.loads(raw)
        cost = item["cost"]
        if cost is not None and (cost > previous) != (cost > cap):
            db.execute("UPDATE items SET stage='To review' WHERE id=?", (key,))
            record(db, f"Reopened {item['school']} · {item['program']} · "
                       f"annual limit changed from {money(previous)} to {money(cap)}")


class StalePlan(ValueError):
    pass


def revision(db):
    # Every successful change appends at least one event in the same transaction.
    return db.execute("SELECT COALESCE(MAX(rowid), 0) FROM log").fetchone()[0]


def update(db, data):
    if not isinstance(data, dict):
        raise ValueError("Expected a JSON object.")
    with db:
        db.execute("BEGIN IMMEDIATE")
        if type(data.get("version")) is not int or data["version"] != revision(db):
            raise StalePlan("Saved plan changed. Copy your edits, reload and review before saving.")
        if "csv" in data:
            if not isinstance(data["csv"], str):
                raise ValueError("Expected CSV text.")
            items = parse(data["csv"])
            cap = dollars(data.get("cap"))
            for key, item in items.items():
                db.execute("""INSERT INTO items VALUES (?,?,'To review','')
                    ON CONFLICT(id) DO UPDATE SET data=excluded.data,
                    stage=CASE WHEN items.data!=excluded.data THEN 'To review' ELSE items.stage END
                    """, (key, json.dumps(item)))
            db.execute("DELETE FROM items WHERE id NOT IN (" + ",".join("?" for _ in items) + ")", tuple(items))
            set_budget(db, cap)
            record(db, f"Imported {len(items)} programs at {money(cap)} per year")
        elif "stage" in data:
            stage, note, key = data["stage"], data.get("note", ""), data.get("id")
            if stage not in STAGES or not isinstance(key, str) or not isinstance(note, str) or len(note) > 600:
                raise ValueError("Invalid progress entry.")
            if stage == "Blocked" and not note.strip():
                raise ValueError("Describe the blocker before saving.")
            row = db.execute("SELECT data FROM items WHERE id=?", (key,)).fetchone()
            if not row:
                raise ValueError("Reload the shortlist.")
            item = json.loads(row[0])
            db.execute("UPDATE items SET stage=?,note=? WHERE id=?", (stage, note, key))
            record(db, f"{item['school']} · {item['program']} · {stage} · {note}")
        else:
            cap = dollars(data.get("cap"))
            set_budget(db, cap)
            record(db, f"Annual ceiling changed to {money(cap)}")


def calendar(item, today):
    try:
        deadline = date.fromisoformat(item["when"])
    except ValueError:
        deadline = None
    if item["basis"] != "Confirmed" or deadline is None:
        return None, "Verify date and intake"
    days = (deadline - today).days
    if days < 0:
        return days, "Past date · check next intake"
    return days, "Due today" if days == 0 else f"{days} days left"


def source_review(item):
    return "Check source and time zone" if item["urls"] else "Find an official source"


def admissions(item, today):
    days, timing = calendar(item, today)
    source = source_review(item)
    urgent = days is not None and 0 <= days <= 30
    return dict(days=days, timing=timing, source=source, urgent=urgent,
                action=source if urgent or days is not None and days >= 0 else timing)


def cost_review(item, cap):
    return None if item["cost"] is None else item["cost"] - cap


def finance(item, cap):
    gap = cost_review(item, cap)
    if gap is None:
        return "Verify annual cost", True
    if gap > 0:
        return money(gap) + " over budget", True
    return money(-gap) + " remaining", False


def plan(db, today):
    # Keep the version, costs and rows on the same snapshot across concurrent edits.
    with db:
        db.execute("BEGIN")
        return _snapshot(db, today)


def _snapshot(db, today):
    cap = (db.execute("SELECT cap FROM settings").fetchone() or (0,))[0]
    rows = []
    for key, data, stage, note in db.execute("SELECT * FROM items"):
        item = json.loads(data)
        review = admissions(item, today)
        budget, risk = finance(item, cap)
        action = review["action"]
        if risk and not review["urgent"]:
            action = "Review funding gap" if item["cost"] is not None else budget
        if stage in ("Blocked", "Done"):
            action = "Resolve blocker" if stage == "Blocked" else "Review complete"
        rows.append(dict(item | review, id=key, stage=stage, note=note, budget=budget,
                         total=money(item["cost"]), risk=risk, action=action))
    def priority(row):
        days = row["days"]
        return (row["stage"] == "Done", not row["urgent"], row["stage"] != "Blocked",
                days if days is not None and days >= 0 else 9999999, row["school"])
    rows.sort(key=priority)
    history = db.execute("SELECT stamp,event FROM log ORDER BY rowid DESC LIMIT 100").fetchall()
    return dict(version=revision(db), cap=f"{cap / 100:.2f}", date=today.isoformat(), rows=rows, history=history, team=TEAM)


def brief(plan):
    active = [r for r in plan["rows"] if r["stage"] != "Done"]
    def lines(field):
        return "\n".join(f"{r['school']} / {r['program']} · {r[field]}" for r in active)[:1900]
    return dict(goal="Review shortlist and verify admissions evidence", focus="ms",
                currency="USD", limit=plan["cap"], expenses="", programs="",
                ms=f"{len(active)} active programs. First action: " + (lines("action")[:400] or "No open tasks"),
                notes="Annual estimates only. Use the Desk report for the full list. Verify dates independently.",
                updates={"Admissions": lines("timing"), "Funding": lines("budget"),
                         "Research": lines("source"), "Chief": lines("action")})


def markdown(plan):
    lines = ["# GradPath Desk · " + plan["date"], "Annual ceiling USD " + plan["cap"]]
    for r in plan["rows"]:
        lines.extend([f"## {r['school']} · {r['program']} · {r['campus']}",
                      f"{r['stage']} · {r['action']} · {r['note']}",
                      f"{r['when']} ({r['basis']}) · {r['timing']} · {r['source']}",
                      f"Annual estimate {r['total']} · {r['budget']}", *r["urls"]])
    lines.append("## Recent history")
    lines.extend(f"{stamp} · {event}" for stamp, event in plan["history"])
    return "\n\n".join(lines) + "\n"


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, body, mime="text/plain"):
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(body.encode())

    def do_GET(self):
        if self.path in ("/", "/app.js"):
            file = "index.html" if self.path == "/" else "app.js"
            return self.reply(200, (ROOT / file).read_text(), "text/html" if file.endswith("html") else "text/javascript")
        self.api()

    def do_POST(self):
        self.api()

    def api(self):
        if not secrets.compare_digest(self.headers.get("Authorization", "").encode(), self.server.auth):
            return self.reply(401, "Open the full launch link from your terminal.")
        if self.path != "/plan":
            return self.reply(404, "Unknown route")
        try:
            if self.command == "POST":
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 8_000_000:
                    return self.reply(413, "Choose a smaller file.")
                data = json.loads(self.rfile.read(size))
            db = connect()
            try:
                if self.command == "POST":
                    update(db, data)
                current = plan(db, date.today())
            finally:
                db.close()
            current.update(report=markdown(current), brief=brief(current))
            return self.reply(200, json.dumps(current), "application/json")
        except StalePlan as error:
            return self.reply(409, str(error))
        except (ValueError, csv.Error, RecursionError) as error:
            return self.reply(400, str(error))
        except sqlite3.Error:
            return self.reply(503, "Database unavailable. Check storage and retry.")


if __name__ == "__main__":
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    parser.add_argument("--report", action="store_true")
    parser.add_argument("--brief", action="store_true")
    args = parser.parse_args()
    database = connect()
    if args.report or args.brief:
        current = plan(database, date.today())
        print(json.dumps(brief(current), indent=2) if args.brief else markdown(current))
    else:
        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            key = secrets.token_urlsafe(32)
            server.auth = ("Bearer " + key).encode()
            database.close()
            print(f"Private launch link  http://127.0.0.1:{server.server_port}/#{key}", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
    database.close()
