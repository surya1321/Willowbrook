# StepFree · River City

A fictional six-stop network demonstrates how to avoid stairs and reroute around unavailable lifts while estimating travel time. It runs locally with no account, data upload, API or external assets. Never use this simulation to plan a real trip.

## Example

Open index.html in a browser or run `python -m http.server 8080 --bind 127.0.0.1` in this directory and visit http://127.0.0.1:8080/. Harbor to Park normally uses Central. Close its lift to try the longer route via Museum. Close both lifts and the planner reports no step-free route even though a stair bridge remains. Reset, then compare peak-hour and rain estimates. Change either endpoint to test a different journey.

## How it works

The delay estimator trains a local regression table using segment, rain and peak-hour indicators. It shrinks each conditional average toward that segment's average with the weight of two observations. Unknown combinations fall back to the segment average, then the training average.

The estimator passes segment records with base minutes and predicted delay to the route planner. The planner excludes stairs, closed lift links and closed endpoints as hard constraints. Dijkstra's algorithm returns the fastest remaining path and a leg breakdown. The UI renders the route, unavailable links and predicted trip time from the same result. A zero-minute trip at an open station differs from an unreachable destination. Display rounding can make leg totals differ slightly from trip time.

## Verification

From this directory with Node 22 or newer run `node --test model.test.cjs`. For browser tests, first run `npm ci --ignore-scripts` in the repository root, then set CHROMIUM_PATH to an installed Chrome or Chromium executable and run `node browser.cjs` here.

Training uses the first 32 days of a deterministic synthetic series with 448 observations. On 112 subsequent observations the mean absolute error was 0.209 minutes per segment versus 0.704 for a constant training-mean baseline. Tests also cover 144 endpoint and outage combinations, invalid inputs, sparse data and rerouting. Browser testing caught incorrect default selection and stale reset behavior. Explicit selection and synchronous rendering after form reset fixed both.

These results characterize the simulation only. The model has no live outage feed, station geometry, wheelchair-space availability, crowd measurements or validated uncertainty interval. It treats links as bidirectional and lift failures as making the entire affected stop unusable. Actual accessibility and travel times require operator verification.
