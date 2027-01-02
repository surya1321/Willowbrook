# Evidence-first daily work

## Choose what actually runs

On your own machine copy example.json to brief.json once. Replace the example with your goal and set `focus` to `qa` for Docker tests, `ms` for university pages or `all` for both. Keep personal data local. The goal gives the meeting context. Only the focus selects tools. No text is executed as a command.

Run `python work.py --daily` and then `node daily.cjs` from the checkout. The first command asks for missing priorities, reserves one attempt per UTC date, focus and goal in SQLite, and writes the evidence to runtime/work. Inspect a partial run before retrying with `python work.py --focus qa` or `python work.py --focus ms`. Manual checks bypass the daily reservation. The second command archives one meeting per local day. New priorities can trigger fresh evidence immediately but do not replace an archived meeting. Keep the SQLite files on persistent storage. Create runtime/PAUSE to pause both commands. The local collector and meeting need a running machine. A private daily cron example for a host with Docker, Node and Python on PATH follows.

    17 4 * * * cd /path/to/Willowbrook && (python work.py --daily && node daily.cjs) >> runtime-cron.log 2>&1

Keep logs private. Set up the brief first. Review the API and delivery settings below and in DAILY.md before enabling either integration. No model is needed for testing or source extraction.

## Public checks

The Daily evidence workflow is designed for standard GitHub-hosted Linux runners at 04:17 UTC and manual dispatch. It checks public inputs only. The repository variable WILLOWBROOK_FOCUS selects qa, ms or all. WILLOWBROOK_PAUSE set to 1 skips the job. The public-evidence artifact contains Markdown for 14 days. A blocked check fails the job. Each runner is temporary, so private SQLite history stays on the owner's machine. Never put a personal goal, keys or meeting records in the public checkout. A schedule is best effort and depends on GitHub Actions being enabled.

The private ChatGPT daily task is the model coordinator. It reads the owner's latest priorities, performs work where access allows and reports in ChatGPT. Its configuration is account-specific. The public demo has no access to the private runner, the database, or the owner's queue. The 17 role names are still planning roles, not independent services.

## Local execution path

Use Python 3.12, Node 22.13 or newer, a trusted Git checkout and Docker. Copy example.json to brief.json only on a fresh checkout. Replace examples with verified facts. The scheduled task should honor runtime/PAUSE before making changes. To run manually from the repository root:

~~~sh
docker pull node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400
python work.py
node daily.cjs
~~~

The collector executes the committed core test suite in a disposable non-root Docker container without a network, secrets or mounted host files. The host fetches three fixed university pages and extracts matching text. A changed format, missing dependency or inaccessible page is a blocker, never an inferred result. Partial runs return nonzero. Review their records and still run the daily job to log failures. The source list is a starting example for CS, not a personalized university ranking.

The evidence store lives at runtime/work/history.sqlite. Every collection writes a dated work.md and tests.txt, then replaces latest.json. The first daily meeting for a local date imports fresh evidence. Later invocations reuse the original meeting, so consult the new work record directly for same-day changes. A pause in the chat schedule is distinct from stopping the local watcher. The local watcher alone does not run the collector or autonomously modify code. The chat schedule is the only configured background trigger. Its first unattended run has not been verified. Workspace persistence depends on the host. Back up runtime and brief.json privately. Git archives omit them.

## Cost controls

This workflow uses no separate paid inference endpoint by default. The ChatGPT task is subject to the account's usage limits. Optional OpenAI calls require --ai, OPENAI_API_KEY and WILLOWBROOK_DAILY_CALLS between 1 and 100. A full meeting needs 35 calls. A smaller allowance may stop an opted-in meeting mid-run. Each attempted request reserves a slot before transmission, including timeouts. The UTC counter is SQLite-backed in runtime/requests.sqlite, scoped to one working directory, with 96 KB maximum input JSON and 300 output tokens per request. This is a request ceiling, not a dollar guarantee. Keep API use disabled until provider pricing and spending limits are acceptable. External model use can transmit personal information.

## Verification

Run node --test core.test.cjs and python -m pytest -q. Docker verifies only the committed core, not the host-side tests. A release should include evidence files separately from publishable source. No public-facing data bridge, GitHub repository creation, or automatic deployment is implied.

## Interrupted publication

A failed replacement of latest.json previously left a complete SQLite run and a stale packet. The collector now records completion only after the Markdown and packet writes succeed. A write failure leaves the prior packet intact and records publish_failed when SQLite is writable. A hard stop can leave started. Both statuses make a same-day repeat exit unsuccessfully without repeating the checks. Inspect the run folder, correct storage problems and use a manual focused check to publish fresh evidence before running the meeting. The daily reservation stays in place.
