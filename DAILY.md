# Daily meetings and text updates

## Run once

Use Node.js 22 or later. Work in a private local folder on one device. Start with a fresh copy of the release, then run the following from its root.

```sh
node -e "require('node:fs').copyFileSync('example.json','brief.json',1)"
```

The command refuses to replace an existing brief. Edit `brief.json` before the first meeting. Replace every sample update, expense and incident with your own information. Remove the optional `event` after its first use. Run the meeting.

```sh
node daily.cjs
```

The digest prints in the terminal and is saved locally. Running again on the same calendar date reuses the result without repeating work. Changes after publication apply to tomorrow's meeting. For immediate experiments, use the standalone town or the separate `office.cjs` runner.

| File | Contents |
| --- | --- |
| runtime/YYYY-MM-DD/digest.txt | Plain-text update with progress, engineering, MS preparation, open issues and next step |
| runtime/YYYY-MM-DD/meeting.md | Detailed reports, replies, decisions, incidents and memory |
| runtime/YYYY-MM-DD/report.json | Browser replay and history for the next meeting |
| runtime/historian.md | Operational events and recovery notes in UTC |
| runtime/incidents.json | Operational issues queued for inclusion in the next successful report |

The last complete archive provides the next day's state. For a clean demonstration, use a separate checkout or unpacked release with its own private working folder. The daily runner reads the current folder. Browser saves and edits do not automatically synchronize with it.

## Schedule

```sh
node daily.cjs --watch --at=09:00
```

The foreground process checks every minute using the host's local clock. The default time is 09:00. The first check after that time runs today's meeting, including after a same-day restart. Leave the host awake and the process running. Stop with Ctrl+C. A machine powered off all day cannot run a meeting. Missed dates since the last successful run are recorded as a pause on the next run. No substitute progress is invented.

For unattended operation, use **one** scheduler. For example, the following user crontab entry invokes the one-time command on an always-on host. Replace both example paths after checking the absolute Node executable and project directory.

```cron
0 9 * * * cd /home/me/willowbrook && umask 077 && /usr/bin/node daily.cjs >> daily.log 2>&1
```

The cron option requires the machine to be awake at 09:00. Protect and rotate daily.log because it contains the digest. Keep the checkout on a local filesystem supporting hard links and atomic renames. Avoid shared writers, network drives and multiple replicas. Back up the entire runtime folder and brief together. Monitor disk space and today's dated archive.

## Optional private Telegram delivery

By default updates stay on disk. For private Telegram messages, create a bot through BotFather, start a private chat with it and obtain your own positive numeric chat ID. Verify the recipient. Put TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in the scheduler's secret environment. Never put them in the brief, source code, screenshots, logs or Git.

```sh
node daily.cjs --watch --telegram
```

This sends the exact digest to Telegram, including progress and incident information. Use only with material suitable for that service. Only the text digest is sent. Telegram accepting a message does not confirm that the recipient read it. This integration does not connect to WhatsApp. No live provider is included in the test suite.

A pending receipt may mean the request reached Telegram even if a response was lost. The runner suppresses automatic resends. Check your chat first. If today's message is missing, use `node daily.cjs --telegram --retry-delivery` once. If configuration was missing before any request was attempted, correct it and run `node daily.cjs --telegram`. An accepted receipt prevents further sends for that date. Do not edit receipts.

## Recovery

- **Pause** by creating an empty file named runtime/PAUSE. It takes effect at the next scheduled check before a meeting starts. Rename the file to resume. It cannot cancel an in-progress request.
- **Failure** stops retries for the rest of the day in watch mode. This protects against repeated billable calls and uncertain deliveries. Check runtime/historian.md, correct the cause and run the one-time command manually. The next day remains scheduled. An interrupted local writer is detected on the next launch if its PID is gone. A live or reused PID blocks takeover. If the guard or PID is stuck, stop all schedulers and verify that no writer remains before moving stale writer.pid or recover.pid aside. A leftover .building- folder is incomplete and ignored.
- **Corrupt history** requires restoration from a trusted backup. The runner fails closed on missing state fields. If the disk is full or inaccessible, the Historian may also be unable to write. Check the scheduler's error output.
- **Resolution** requires evidence. Add the issue's fields from runtime/incidents.json to the brief's incidents array, change status to resolved and describe the verified fix in next. The next published report keeps both entries. Avoid duplicate IDs. The archive holds the current status and timeline. The operational queue retains the original issue.
- **AI** is optional. Add --ai only after setting WILLOWBROOK_DAILY_CALLS (see WORK.md), configuring OPENAI_API_KEY and reviewing cost and confidentiality. This may send the brief and prior memories to the service. A retry after interruption can incur new charges.
- **Verification** uses `python -m pytest -q tests/test_daily.py` with pytest installed. Each test uses an isolated directory, a simulated clock and a mock transport. No API key is needed.

## Project inputs

Set WILLOWBROOK_REPO in the scheduler environment to an absolute path to a trusted local Git checkout to include the abbreviated HEAD and count of commits reachable from it over 24 hours. Git must be installed. No diff, subject or code is sent. This is a repository activity count, not proof of authorship, completed tasks or passing tests. If the path is missing or HEAD does not exist, correct it or unset the variable before retrying.

On a date later than brief.json's last edit the runner omits old progress updates and one-day events. It retains the goals, expenses, program list and incident instructions. The file's modification date is only a freshness check. Review these fields whenever copying a brief. Set an incident's next field to the verified resolution when closing it. An optional entry in the incidents array looks like this.

~~~json
{"id":"QA-12","owner":"QA","kind":"failure","text":"A repeated submission produced a duplicate","next":"Verify idempotence under retries","status":"open"}
~~~

The once-per-date guarantee covers one healthy local archive. A power interruption before publication can leave an incomplete run. Review provider charges before retries. Use one active host only. Keep the runtime directory outside synced public folders.

## Daily checks and optional WhatsApp

GitHub Actions starts the Daily evidence job at 04:17 UTC (09:47 India time). GitHub may delay scheduled runs. The runner stops after each job. It reads public inputs and uploads the Markdown record. It does not host a persistent API. The separate owner-configured ChatGPT automation can write code, run tests and propose changes via review branches. Neither the public town nor cloning this project installs that automation.

To receive a summary of a scheduled or manually dispatched check on main, use the [Meta WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api/). This is an optional business integration. Use a registered sender, an opted-in personal destination and an approved template with one positional body value and no other parameters. For example, request approval for “Willowbrook daily checks — {{1}}. See the run for details.” The value contains QA status, admission source counts and the public run URL. No meeting text, private goal or code is sent.

In GitHub Settings → Secrets and variables → Actions, configure these only after reviewing Meta pricing.

| Type | Name | Value |
| --- | --- | --- |
| Secret | WHATSAPP_TOKEN | Meta access token with WhatsApp messaging permission |
| Secret | WHATSAPP_PHONE_ID | Sender phone number ID from Meta |
| Secret | WHATSAPP_TO | Recipient with country code, digits only |
| Variable | WHATSAPP_API_VERSION | Supported Graph API version including the v prefix |
| Variable | WHATSAPP_TEMPLATE | Approved template name |
| Variable | WHATSAPP_LANGUAGE | Approved language code such as en_US |
| Variable | WILLOWBROOK_WHATSAPP | Set to 1 last to enable sending. Remove to disable. |

Keep secrets out of the repository, issues, logs and chat. Each new run may send one billable message, including a manual dispatch. Re-running a job skips delivery. A timeout leaves acceptance unknown. Check Meta before starting another run. An API message ID indicates acceptance only. Delivery receipts require a webhook and are outside this workflow. If the collector could not write evidence, no message is sent. Review failed jobs in Actions.

For offline verification run `python -m pytest -q tests/test_whatsapp.py`. Tests use a mocked transport and no credentials.
