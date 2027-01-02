# Issue routing

Run `python -B test_routing.py` here with Python 3.12. No downloads or credentials are needed.

The routing step receives only a title. It suggests one team and a score for a human reviewer. For example, “Checkout page overlaps on mobile” yields Frontend with a score of 0.916. Review the issue and correct the team before approval.

At import, the classifier learns from 24 hand-written synthetic English titles, eight per team. It uses multinomial naïve Bayes with equal priors, add-one smoothing and one occurrence per distinct token. Terms outside the training vocabulary contribute nothing. The returned confidence is the winning normalized score. It has **not** been calibrated against operational data. An exact tie follows training order. A title with no recognized terms defaults to Platform with a score of one third, meaning there is no evidence.

## Local evaluation

The 18 synthetic test titles are distinct from training and balanced by class. The routing suite requires at least five correct suggestions per team.

| Expected team | Correct | Total |
| --- | ---: | ---: |
| Platform | 6 | 6 |
| Frontend | 5 | 6 |
| Billing | 5 | 6 |
| Overall | 16 | 18 |

Accuracy was 88.9% versus 33.3% for always choosing Platform. “Icons clipped at narrow widths” and “Prorated total looks too high” both fell back to Platform. A third uncommon title was correct by fallback. These cases illustrate why approval remains mandatory.

The small authored benchmark shares vocabulary with the training set and cannot establish accuracy for customers. The classifier ignores word order, negation and non-ASCII tokens. It cannot infer a client's ownership rules. Corrections do not retrain the shared model. Before a pilot, measure overrides, per-team recall and unknown-input rates on independently labeled, authorized data for each tenant.
