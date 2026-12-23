# Release verification

## Scope

This release targets one user on one trusted machine. The standalone town is suitable for a client walkthrough with example data. A multi-user hosted service, unattended cloud hosting, automatic deployments, WhatsApp delivery and verified admissions research are outside the tested release.

## Reproduce the checks

Run from the project root on Node.js 22+ and Python 3.12+. Local verification used Node 24 and Chromium. The Python tests use temporary directories, simulated clocks and mocked transport.

~~~sh
npm ci --ignore-scripts
python -m pip install pytest==9.2.0
npm run build
npm test
python -m pytest -q
CHROMIUM_PATH=/usr/bin/chromium npm run test:web
~~~

Set CHROMIUM_PATH to your installed Chrome or Chromium executable. The browser test serves only the generated HTML over loopback. In a Git checkout, verify generated files with `git diff --exit-code -- index.html office.cjs`.

| Check | Local result |
| --- | --- |
| Node core tests | 6 passed, including all directed pairs, incident lifecycles, seven simulated days, invalid inputs, mock AI and MS calculations |
| pytest scheduler tests | 13 passed, including repeat invocation, lock recovery, invalid state, stale progress, Git activity and mocked Telegram delivery |
| Browser workflow | Passed desktop controls, incident reload, resolution, JSON import, four downloads and 390-pixel viewport overflow check |
| Daily smoke test | Ran twice on the same date and reused one published meeting |

## Operations and rollback

Use the release on a private local disk. Keep daily archives and briefs backed up separately. Before an upgrade, stop the watcher and save the active brief, runtime folder and browser state. A ten-role state is incompatible with this version. Keep legacy files and begin a new 17-role state. To roll back, restore the earlier source and its matching data snapshot. Never overwrite a newer archive with an incompatible version.

The GitHub workflow is provided but has not run remotely. Live model and messaging calls require separate credentials and an end-to-end test. Before relying on daily unattended operation, observe the first scheduled run, confirm the expected recipient, verify storage capacity and complete a backup restoration on the deployment host. No uptime guarantee is made.

## Git handoff

Clone the supplied bundle with `git clone Willowbrook.bundle willowbrook`. Its origin is the local bundle. In the new clone, use `git remote set-url origin PRIVATE_REPOSITORY_URL` once the intended private repository exists. Inspect the target and the tracked files before pushing main. The ZIP contains the same tracked project without Git metadata.
