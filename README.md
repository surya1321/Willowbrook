# Willowbrook
[GradPath Desk](gradpath/README.md) imports a shortlist, tracks deadlines and costs, and exports a private brief. Run `python gradpath/desk.py` to start.

[Explore the public simulation](https://willowbrook-agent-town.jovialbox1024.chatgpt.site) or [run the evidence tools](WORK.md). The public map cannot read your local priorities.
See [WORK.md](WORK.md) for the private work runner, real evidence, and API limits.


A private planning office for software work and MS applications. Open **index.html** to try the offline town. The initial brief uses fictional estimates. Nothing in this demo submits applications, deploys code, spends money or contacts anyone.

## Two-minute client demo

1. Select Engineering in the Lab. Use the transcript to inspect the 64 messages involving that role. The timeline covers all 544 messages. The first round distributes 17 reports to 16 peers each. The second delivers a response in every direction.
2. Open **New brief**. Add an engineering goal, MS plans and a verified progress update under QA. In **Incident or resolution**, record a blocker, an owner and the next action. Run the meeting.
3. Open the Historian log. Run another meeting with memories enabled. The blocker remains open until you select its ID, choose resolved and enter the verified fix. The history stays in the journal.
4. Select Research in the day panel, enter an update and click **Tell agent**. Advance two hours. Select Risk and inspect the exchange. Advance again to watch the signal spread. A transient update lasts for one simulated day. Record persistent issues as incidents.
5. Save **Journal.md**, the text digest and state JSON. Save the journal before replacing a meeting. The browser keeps only the latest town when storage permits. Loading a state replaces it. Keep backups private.

## Daily operation

Use Node.js 22 or newer. Export **brief.json** below the digest, review it and put it beside daily.cjs. Browser edits stay in the browser until exported. A brief contains current incident states. State JSON and daily archives also retain historical entries. Do not overwrite an active brief with older incident data.

- `node daily.cjs` runs or retrieves today's meeting.
- `node daily.cjs --watch --at=09:00` schedules it locally while the machine and process are running.
- See [DAILY.md](DAILY.md) for recovery, Telegram and scheduled operation. A daily ChatGPT summary is separate from the local process. It cannot see changes made only on your laptop.

## Who does what

| Team | Roles and work |
| --- | --- |
| Coordination | Chief sets priorities. Strategy compares approaches. Operations assigns next steps. Scheduling orders dependencies. Communications drafts the update. |
| Evidence and controls | Research organizes supplied sources. Accounts totals costs. Budget calculates headroom. Risk flags concerns. Review gathers evidence for the next decision. |
| Software | Engineering proposes acceptance criteria. QA defines tests. DevOps checks release and rollback requirements. |
| MS | Admissions ranks dates. Funding calculates gaps after confirmed aid. Applications highlights missing materials. |
| Continuity | Historian preserves failures, blockers, pauses, owners and recorded resolutions. |

## Data and limits

Use one currency and at most two decimal places. A reserve below 10% triggers review. For MS programs use one line per program, for example:

    Example University | 2028-01-15 | 50000 | 12000 | CV and two references

The nearest upcoming program is highlighted. Past deadlines and those within seven days trigger review. Check the official deadline, time zone and confirmed aid yourself. No university database is connected.

Offline agents use rules and templates. Optional model advice uses up to 35 billable OpenAI requests for a full run. It can include costs, prior memories and incidents. Enable only on suitable data. Personal files are unencrypted and ignored by Git. Use a private device and never commit actual briefs or reports.

## Portfolio projects

[Relay](projects/relay/README.md) is an offline support triage project. Open `projects/relay/index.html` to try the demo.

## Developer guide

Edit core.js for role behavior, art.js for pixel graphics, shell.html and ui.js for the interface, cli.js for manual runs and daily.cjs for scheduling. Run `node build.cjs` to refresh index.html and office.cjs. Runtime has no npm dependencies. See [RELEASE.md](RELEASE.md) for verification, [BUILD.md](BUILD.md) for the incident record, [PAPER.md](PAPER.md) for the research adaptation and [DESIGN.md](DESIGN.md) for the initial plan.

## Hosted interface source

The web/ directory contains the browser-only Willowbrook site snapshot from Sites revision deee5a5. Its dist/ folder is static. The private collector, secrets, and deployment identity are excluded. From web/ run `node check.cjs` and `node --test core.test.cjs` to verify the demo. It uses separate local browser state from the private workflow.

The scheduled ChatGPT task asks what to prioritize at the end of its daily report. It can continue from the private queue if there is no reply. The schedule itself belongs to the owner's account and is not installed by cloning this repository.
