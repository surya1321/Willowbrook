# Project brief · GradPath Desk

Build a private, single-user application that turns a GradPath CSV shortlist into a daily admissions work plan. The owner sets an annual USD ceiling, imports a shortlist, checks deadlines and records progress. Offer a downloadable Markdown brief for Willowbrook or ChatGPT. Keep all data on the local machine.

## Reporting hierarchy

The owner directs the Chief of Staff. The Admissions lead coordinates Calendar and Source Review. The Finance lead coordinates Cost Review. The Historian reports directly to the Chief and preserves decisions and blockers. Each role performs a defined computation or handoff. No synthetic chat or paid inference is needed.

## Acceptance

Read the current export including quoted fields, preserve date uncertainty and distinguish missing costs from zero. Rank actions, retain task state across restarts, reject malformed imports without losing prior data and support replacement shortlists. Provide a local browser interface, an authenticated API, SQLite history, a CLI report and regression tests. Never publish a user's shortlist or submit an application.
