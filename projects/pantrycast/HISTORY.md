# Plan with local records

Run these commands inside the project directory with Node 24. They also work with a synthetic example.

    node plan.cjs --example > service.local.json
    node plan.cjs service.local.json

Keep local inputs out of version control. Replace the example with 84 consecutive calendar days in chronological order. Each observation needs integer day (Monday 0 through Sunday 6), rain (0 or 1), preorder count orders (0–50), and total sold (including fulfilled preorders, up to 10,000). A gap or repeated weekday is rejected. Whole missing weeks cannot be detected from weekdays alone. Enter only aggregate counts for one comparable service. Exclude personal details.

In service, set day, rain and orders for the upcoming service, usable stock and capacity in whole portions, and buffer as a Boolean. The first 63 days train the local model. The last 21 estimate historical error and inform the optional buffer. Compare mae with weekdayMAE before relying on the output. When the model performs worse or there are stockouts, review the numbers manually. No forecast verifies food safety, storage suitability or actual availability.

Forecasts can exceed the 10,000-bowl input limit. The planner still caps preparation at available capacity and reports unmet demand. The CLI regression covers a 10,010 upper estimate with the buffer both on and off.
