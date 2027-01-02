# GradPath Desk

A standalone, local admissions planner. It reads an exported GradPath shortlist and produces a prioritized worklist, a Markdown report and a Willowbrook briefing file. It requires Python 3.12 and uses only the standard library at runtime.

## Start

From the project root run `python gradpath/desk.py`. Open the full private URL printed in the terminal on that computer. Stop with Ctrl+C. Each restart generates a new launch key. Try the fictional example or use **Export CSV** in GradPath, select that file, enter the annual USD ceiling and save. A replacement import removes omitted programs from the active list. Matching school, program and campus retain progress. Changed inputs reopen the item. Save a note before switching tabs or saving another card. The history retains prior notes.

## How work moves

- The owner sets the shortlist and budget. Chief of Staff prioritizes confirmed dates within 30 days, then unresolved blockers and remaining dates. Finished tasks go last.
- Calendar evaluates the exported date basis. Source Review checks for HTTPS links. Admissions combines their output. Missing, recurring and estimated dates require verification. Confirmed means labeled as such in the file. Check linked sources yourself before relying on them.
- Cost Review subtracts the annual ceiling from each sheet total using integer cents. Finance flags missing costs or overruns. These are alternative annual scenarios. They are never added together.
- Historian writes changes to local SQLite. The latest 100 events appear in the report.

These are seven deterministic processing roles. They run when you load or update the plan. No model, credentialed university account or external service is needed. Reload after midnight for updated countdowns.

## Handoff

Download **Save Markdown** for your records or attach the reviewed report in ChatGPT. **Export brief** creates JSON for Willowbrook. From the repository root, with Node 22.13+ installed, run the following commands for a local meeting.

    python gradpath/desk.py --brief > gradpath-brief.json
    node office.cjs gradpath-brief.json

The brief passes shortened summaries to Chief, Admissions, Research and Funding. It leaves the structured program list empty so unofficial dates and unknown aid cannot become firm deadlines or award amounts. No office expenses are assumed. The generic MS collector still checks its configured pages independently. This release uses file transfer. It cannot read another browser's saved data or sync a ChatGPT account.

## Privacy and verification

Bind only to loopback. Do not expose this development server to a network. Anyone with the launch URL on this computer can access the plan. Data in gradpath/runtime/desk.sqlite is unencrypted. Keep CSV files, reports, exported JSON and backups private. Only open source links you trust. Use `python gradpath/desk.py --report` for Markdown.

Run `python -m pytest -q gradpath` from the repository root. With project dev dependencies installed, set CHROMIUM_PATH to a Chromium executable and run `node gradpath/browser.cjs`. The test uses a temporary copy. Early tests exposed a duplicate action field when combining department results. The coordinator now overrides the department suggestion exactly once, and browser tests exercise the full path.

The initial CI browser check detected horizontal overflow at phone width on GitHub’s Chrome runner. Mobile controls now shrink inside their containers, and the browser test checks 320, 375 and 414 pixel widths.

### Budget changes and completed reviews

Previously a budget edit could leave a newly over-budget program marked Done and absent from the exported brief. On a budget edit or reimport, a completed program now returns to review when its annual cost crosses the limit in either direction. An exact match is within budget. The planner keeps the note and logs the change. A budget edit alone leaves unknown costs, existing blockers and same-side reviews unchanged.

### Exporting from an older tab

An older tab could download a budget that another tab had already changed. Both Markdown and JSON downloads now request a fresh saved plan, including current countdowns. The export leaves unsaved fields in place and excludes them from the file. If the server is unreachable, the download stops and shows an error. Reload to refresh the worklist after recording any outstanding edits.

### Editing in more than one tab

Every save, budget change and import must include the integer `version` returned by the last `GET /plan` or successful save. The server checks it inside a SQLite write transaction. A missing or stale version returns HTTP 409 and leaves the saved plan and history unchanged. Copy any unsaved notes, reload and check the new budget or program details before saving again. A successful write in any tab invalidates older versions across the whole shortlist.
