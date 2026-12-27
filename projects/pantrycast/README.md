# PantryCast

A lunch counter needs to estimate grain bowl demand before the midday rush. PantryCast converts preorders, expected weather, weekday, usable stock and kitchen capacity into a proposed batch size. It runs locally with no paid service or data upload.

## Try the example

Open `index.html` with its local assets in a modern browser, or serve this directory using `python -m http.server 8080 --bind 127.0.0.1` and visit http://127.0.0.1:8080. No installation is needed for the UI.

1. A dry Friday with 28 preorders yields 108 expected bowls, including preorders. With 12 ready, prepare 96 more.
2. Select **Plan for the upper estimate** and calculate again. Preparing 106 instead carries a potential surplus of 10 versus the expected demand.
3. Set capacity to five. The planner caps the batch and reports the gap. Reset restores the synthetic example.

The browser uses a fixed fictional dataset. See [local history instructions](HISTORY.md) for the command-line workflow with your own aggregate records.

## How the decision is made

The service form supplies structured inputs to three local computational roles. The evaluator trains ridge regression by coordinate descent on the first 63 days of 84 synthetic days, using weekday indicators, rain and scaled preorders. It measures errors against the final 21 days, without feeding them into the fitted coefficients. The demand forecaster returns expected, low and high counts, floored at preorders. The prep planner selects the expected or upper target, subtracts usable stock and limits new production to capacity. A human retains responsibility for the actual batch. The roles are JavaScript functions, with no remote inference or autonomous ordering.

## Evaluation and limits

On the synthetic holdout, the model missed by **5.62 bowls** on average versus **14.19** for a training-only weekday mean, both rounded and floored at preorders. The synthetic generator favors the included features. This result cannot establish real savings or accuracy in another kitchen. The planning range uses the 90th percentile of the 21 absolute errors (10 bowls) and has no independent coverage guarantee. Stockouts can hide unmet demand. Events, price changes, holidays and ingredient constraints are omitted. Only count existing servings that are safe to use.

From this directory run `node --test *.test.cjs` for regression and CLI tests. For browser checks install the repository's dev dependencies with `npm ci --ignore-scripts` at its root, then from this directory run `CHROMIUM_PATH=/path/to/chrome node browser.cjs`. The browser checks exercise constrained batches, excess stock and reset at desktop and phone widths. They caught the initial reset recalculation running before native form restoration. Deferring the render until after reset resolved both cases.
