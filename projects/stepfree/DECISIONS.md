# StepFree · December 27, 2026

A rider needs to know whether a trip is still feasible after an elevator outage. We chose a fictional network so the interaction is reproducible without sending private location data or claiming live availability. The product hypothesis is unvalidated with riders.

The product and model lead designed a network and delay estimator. An independent QA contributor supplied a browser scenario covering disruptions. Release engineering checked the planner against a separate Floyd–Warshall implementation across every pair of six stations, four lift configurations and four combinations of weather and peak conditions. All 576 outcomes matched, including unreachable trips.

Access constraints are hard exclusions. A short predicted journey never justifies a stair-only connection. Held-out segment error is measured on the last eight simulated days. This cannot establish real route accuracy or certify accessibility. Field use would require current service feeds and verified station access data.
