"""Local single-operator simulator. No provider network calls."""
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from routing import route


class Problem(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


def encode(value):
    return json.dumps(value, allow_nan=False).encode()


def sign(secret, raw):
    return "sha256=" + hmac.new(secret, raw, hashlib.sha256).hexdigest()


def event(run, text):
    run["events"].append({"time": datetime.now(timezone.utc).isoformat(), "text": text})


class Workspace:
    def __init__(self, db, secret, repository):
        self.db, self.secret, self.repo = db, secret, repository
        with closing(sqlite3.connect(db)) as c:
            c.executescript("""
              CREATE TABLE IF NOT EXISTS runs(id INTEGER PRIMARY KEY, source TEXT UNIQUE, data TEXT);
              CREATE TABLE IF NOT EXISTS effects(run INTEGER, provider TEXT, payload TEXT,
                                                  PRIMARY KEY(run,provider));
              CREATE TABLE IF NOT EXISTS config(repo TEXT PRIMARY KEY);
            """)
            with c:
                c.execute("INSERT OR IGNORE INTO config VALUES (?)", (repository,))
                if c.execute("SELECT count(*) FROM config").fetchone()[0] != 1:
                    raise ValueError("Use a separate database per repository")

    def receive(self, raw, signature):
        if not hmac.compare_digest(sign(self.secret, raw).encode(), signature.encode()):
            raise Problem(401, "Invalid signature")
        body = json.loads(raw)
        if body["repository"]["full_name"] != self.repo:
            raise Problem(403, "Wrong repository")
        issue = body["issue"]
        title, number = issue["title"], issue["number"]
        if (body["action"] != "opened" or type(number) is not int or number <= 0
                or not isinstance(title, str) or not title.strip() or len(title) > 256):
            raise Problem(400, "Expected a newly opened issue")
        key = f"{self.repo}#{number}"
        with closing(sqlite3.connect(self.db)) as c, c:
            c.execute("BEGIN IMMEDIATE")
            found = c.execute("SELECT data FROM runs WHERE source=?", (key,)).fetchone()
            if found:
                return json.loads(found[0])
            rid = c.execute("INSERT INTO runs(source) VALUES (?)", (key,)).lastrowid
            run = dict(id=rid, source=key, title=title, **route(title), state="review",
                       ticket=None, events=[])
            event(run, f"Verified GitHub issue {key}")
            event(run, "Suggested " + run["team"])
            return self.save(c, run)

    @staticmethod
    def save(c, run):
        c.execute("UPDATE runs SET data=? WHERE id=?", (json.dumps(run), run["id"]))
        return run

    def runs(self):
        with closing(sqlite3.connect(self.db)) as c:
            return [json.loads(row[0]) for row in c.execute("SELECT data FROM runs ORDER BY id DESC")]

    def action(self, rid, op, body):
        required = {"approve": "review", "reject": "review", "retry": "failed", "sync": "sent"}
        with closing(sqlite3.connect(self.db)) as c, c:
            c.execute("BEGIN IMMEDIATE")
            row = c.execute("SELECT data FROM runs WHERE id=?", (rid,)).fetchone()
            if not row:
                raise Problem(404, "Unknown run")
            run = json.loads(row[0])
            if run["state"] != required.get(op):
                raise Problem(409, "Action already taken or out of order")

            def deliver(provider, payload):
                c.execute("INSERT INTO effects VALUES (?,?,?)", (rid, provider, json.dumps(payload)))

            if op == "reject":
                run["state"] = "rejected"
                event(run, "Operator rejected routing")
            if op == "approve":
                team = body["team"]
                if team not in ("Platform", "Frontend", "Billing") or type(body.get("fail", False)) is not bool:
                    raise Problem(400, "Invalid approval")
                event(run, "Operator approved " + team)
                run.update(team=team, ticket=f"FF-{rid}")
                deliver("jira", {"key": run["ticket"], "fields": {"summary": run["title"],
                        "labels": [team], "issuetype": {"name": "Task"}, "project": {"key": "FF"}}})
                event(run, "Created Jira ticket " + run["ticket"])
                if body.get("fail"):
                    run["state"] = "failed"
                    event(run, "Slack unavailable · retry notification")
                    return self.save(c, run)
            if op in ("approve", "retry"):
                deliver("slack", {"channel": run["team"].lower(), "text": run["ticket"] + " ready"})
                run["state"] = "sent"
                event(run, "Slack notified · " + run["team"])
            if op == "sync":
                deliver("jira-transition", {"key": run["ticket"], "status": "Done"})
                deliver("github", {"issue": run["source"], "state": "closed"})
                run["state"] = "synced"
                event(run, "Jira done · GitHub issue closed")
            return self.save(c, run)


class Handler(BaseHTTPRequestHandler):
    def respond(self, status, data, mime="application/json"):
        raw = data if isinstance(data, bytes) else encode(data)
        self.send_response(status)
        for k, v in {"Content-Type": mime, "Content-Length": str(len(raw)), "Cache-Control": "no-store",
                     "Content-Security-Policy": "default-src 'self'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:"}.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(raw)

    def dispatch(self):
        try:
            port = self.server.server_port
            if self.headers.get("Host") != f"127.0.0.1:{port}":
                raise Problem(403, "Loopback only")
            store = self.server.store
            if self.command == "GET":
                files = {"/": ("index.html", "text/html"), "/style.css": ("style.css", "text/css"),
                         "/app.js": ("app.js", "text/javascript")}
                if self.path in files:
                    name, mime = files[self.path]
                    return self.respond(200, Path(__file__).with_name(name).read_bytes(), mime+"; charset=utf-8")
                if self.path == "/favicon.ico":
                    return self.respond(204, b"")
            else:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 <= size <= 262144:
                    raise Problem(413, "Body too large")
                raw = self.rfile.read(size)
                if self.path == "/hooks/github":
                    if self.headers.get("X-GitHub-Event") != "issues":
                        raise Problem(400, "Expected issues event")
                    return self.respond(200, store.receive(raw, self.headers.get("X-Hub-Signature-256", "")))
            if self.headers.get("X-FlowForge") != "local":
                raise Problem(403, "Missing local header")
            if self.command == "GET" and self.path == "/api/runs":
                return self.respond(200, store.runs())
            if self.command == "POST":
                data = json.loads(raw or b"{}")
                if not isinstance(data, dict):
                    raise Problem(400, "Expected object")
                if self.path == "/api/demo":
                    sample = encode({"action": "opened", "repository": {"full_name": store.repo},
                                     "issue": {"number": secrets.randbits(48)+1,
                                               "title": "Checkout page overlaps on mobile"}})
                    return self.respond(200, store.receive(sample, sign(store.secret, sample)))
                match = re.fullmatch(r"/api/runs/([0-9]+)/([a-z]+)", self.path)
                if match:
                    return self.respond(200, store.action(int(match[1]), match[2], data))
            raise Problem(404, "Unknown endpoint")
        except Problem as exc:
            self.respond(exc.status, {"error": str(exc)})
        except (ValueError, KeyError, TypeError, OverflowError, RecursionError):
            self.respond(400, {"error": "Invalid payload"})
        except sqlite3.Error:
            self.respond(503, {"error": "Storage unavailable. Refresh before retrying."})

    do_GET = do_POST = dispatch


def server(db, secret, repo="demo/shop", port=0):
    store = Workspace(db, secret, repo)
    http = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    http.store = store
    return http


if __name__ == "__main__":
    with server(os.getenv("FLOW_DB", "flow.sqlite3"),
                os.getenv("FLOW_SECRET", "").encode() or secrets.token_bytes(32),
                os.getenv("FLOW_REPO", "demo/shop"), int(os.getenv("PORT", "8080"))) as http:
        print(f"http://127.0.0.1:{http.server_port}", flush=True)
        http.serve_forever()
