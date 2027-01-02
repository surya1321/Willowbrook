# Relay · offline ticket triage

Small support teams can use Relay to suggest a queue for incoming requests and reserve ambiguous cases for a person. It runs offline and never dispatches a real ticket.

## Try it

Open **index.html** in a modern browser with the other files alongside it. No installation or API key is needed. Inspect one of the fictional messages or choose **New ticket**. Try “I need a receipt for my subscription payment.” Review the highlighted words, choose Billing or override it, confirm, then export JSON. Try “Can someone help?” to see an uncertain case. The browser clears decisions on reload. The export includes the message, so use synthetic examples and keep downloads private.

## How the work is divided

The inbox sends each ticket through the local classifier. It shows the evidence and lets a human make the final decision. The optional batch pipeline adds three cooperating software roles. Intake validates and normalizes the records, Triage attaches the classifier result, and Review flags duplicate, sensitive or uncertain reports before the coordinator totals the queues. These are local functions sharing structured records. They do not call remote agents.

The model learns word weights from 48 fictional English tickets across four teams. Each distinct word contributes a log-scaled class frequency discounted by the number of teams using it. Low scores or close competitors cause abstention. The score is a routing heuristic. The model cannot reliably interpret negation, multilingual input, sarcasm or unfamiliar vocabulary. The small synthetic evaluation does not establish field accuracy. The batch sensitive-word check is a narrow precaution and cannot detect all sensitive data.

## Reproduce the example

From the repository root with Node 22 or later, run

    node projects/relay/batch.cjs projects/relay/example.json
    node --test projects/relay/*.test.cjs

The five example messages produce one Billing ticket, one Delivery ticket and three flagged for review. Each record needs a unique ID made of 1–64 letters, digits, underscores or hyphens and a nonempty text field of up to 4,000 characters. Batch size is 1–1,000. Output omits full text but retains IDs and recognized keywords.

For the browser test run `npm ci --ignore-scripts` at repository root and set CHROMIUM_PATH to the local Chromium or Chrome executable before running `node projects/relay/browser.cjs`. This checks two widths, untrusted markup, manual reassignment, the JSON download and offline operation.

If your browser blocks local files, run `python -m http.server 8080 --bind 127.0.0.1 --directory projects/relay` from the repository root and open http://127.0.0.1:8080/.
