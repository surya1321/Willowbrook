# FlowForge · Local issue handoff

A software agency operator can correct an issue assignment, approve or reject the handoff, then recover a failed notification without opening a second ticket. This is a single-user simulator. All Jira, Slack and GitHub writes are local SQLite records.

## Run the example

Use Python 3.12 from this directory. No runtime packages or provider accounts required.

    python server.py

Visit http://127.0.0.1:8080 and select **Create demo issue**. Change Frontend to Billing, check the Slack outage option and approve. Note the ticket key. Restart the process, reload, retry and sync status. The original key should remain. Reject a second issue to see how a handoff stops before delivery. The notification text includes the ticket key only.

## Interface and storage

- POST /hooks/github accepts up to 256 KiB of JSON with X-GitHub-Event set to issues and X-Hub-Signature-256 set to sha256= followed by the hex HMAC-SHA256 of the raw bytes. It accepts the opened action for FLOW_REPO (default demo/shop). Set FLOW_SECRET privately to test an independent sender. Otherwise a random key lasts one process. Use test fixtures only. The demo button signs its own fixture and calls the same receiver.
- The receiver identifies one initial handoff per repository and issue number. The routing model returns a team and confidence for operator review. See [model evaluation](MODEL.md). Title text is data only.
- The local console requests GET /api/runs and POST /api/runs/{id}/{approve,reject,retry,sync}. Approval takes a team and optional boolean fail. Other actions take an empty object. The X-FlowForge header and loopback Host check limit browser cross-origin calls. They do not authenticate local users.
- The coordinator serializes changes with BEGIN IMMEDIATE. The audit timeline and simulated provider effects commit together. A failed notification commits just the Jira effect. Retry is legal only from failed. Sync simulates Jira Done and the associated GitHub closure. Duplicate provider effects violate a database key. Stale actions receive HTTP 409.
- PORT defaults to 8080. FLOW_DB defaults to flow.sqlite3 in the working directory. Use a distinct private database, port and secret per instance. Stop the process before copying or restoring the database. Protect backups like the original. Do not expose this development server to a network.

## Verification

From the extracted archive or repository root on Linux with Node 24, Python 3.12 and Chromium installed, run

    npm ci --ignore-scripts
    CHROMIUM_PATH="$(command -v chromium)" sh projects/flowforge/verify.sh

Use an absolute Chrome executable path if named differently. Tests use disposable databases. The API suite covers signature tampering, repository mismatch, state validation, signed replay after partial failure, concurrency, simulated payloads and reopening storage. Browser tests cover approval, recovery, sync and rejection at desktop and phone widths.

## Release limits

Local atomic writes do not guarantee exactly-once delivery across external services. No external provider SDK, callback validation for live Jira, remote reconciliation, authenticated multi-user access, visual workflow editor, production deployment or measured customer time savings yet. Next test a lost acknowledgement with a separate provider store and correlation lookup. Verify provider contracts in authorized sandboxes before a pilot.
