"""Local, advisory issue routing. No user content is saved or used for training."""

import math
import re
from collections import Counter

EXAMPLES = {
    "Platform": (
        "Deployment failed on the build server",
        "Database connection timeout from API",
        "Worker queue stalled after deploy",
        "API gateway returns 503 errors",
        "Server down after migration",
        "Webhook delivery timeout",
        "Database backup failed",
        "Slow queries in production",
    ),
    "Frontend": (
        "Mobile menu overlaps navigation",
        "Button hidden on small screen",
        "Page layout broken in Safari",
        "Blank dashboard after refresh",
        "Text wraps outside modal",
        "Checkout form not visible on mobile",
        "Broken image in browser",
        "CSS button overlaps banner",
    ),
    "Billing": (
        "Invoice has incorrect tax",
        "Card charged twice for subscription",
        "Refund still pending",
        "Payment declined during checkout",
        "Duplicate charge after renewal",
        "Billing address missing from receipt",
        "Wrong currency on invoice",
        "Subscription discount not applied",
    ),
}


def _terms(title):
    return set(re.findall(r"[a-z0-9]+", title.lower())) - {
        "a", "the", "in", "for", "on", "from", "has", "is", "not", "after",
    }


def _fit():
    counts = {
        team: Counter(word for title in titles for word in _terms(title))
        for team, titles in EXAMPLES.items()
    }
    vocabulary = set().union(*counts.values())
    return {
        team: {
            word: math.log((freq[word] + 1) / (freq.total() + len(vocabulary)))
            for word in vocabulary
        }
        for team, freq in counts.items()
    }


_WEIGHTS = _fit()


def route(title):
    """Return a team suggestion and relative model score using uniform priors."""
    words = sorted(_terms(title))
    scores = {
        team: sum(weights.get(word, 0.0) for word in words)
        for team, weights in _WEIGHTS.items()
    }
    winner = max(scores, key=scores.get)
    denominator = sum(math.exp(s - scores[winner]) for s in scores.values())
    return {"team": winner, "confidence": 1.0 / denominator}
