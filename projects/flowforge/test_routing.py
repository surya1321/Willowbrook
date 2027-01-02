"""Frozen synthetic check set. Run python test_routing.py to print the score."""

import unittest

from routing import EXAMPLES, route

CHECKS = {
    "Platform": (
        "Production deployment stuck",
        "Worker drops background jobs",
        "Intermittent 503 when starting API",
        "Migration locks the database",
        "Gateway timeout in Europe",
        "Caches evicted under load",
    ),
    "Frontend": (
        "Checkout page overlaps on mobile",
        "Tiny screen hides the button",
        "Navigation bar covers banner",
        "Layout shifts on refresh",
        "Browser shows blank form",
        "Icons clipped at narrow widths",
    ),
    "Billing": (
        "Tax absent on latest invoice",
        "Subscription charged at old rate",
        "Second refund pending since Monday",
        "Renewal payment rejected by bank",
        "Duplicate receipt sent for one charge",
        "Prorated total looks too high",
    ),
}


def hits(team):
    return sum(route(t)["team"] == team for t in CHECKS[team])


class RoutingTests(unittest.TestCase):
    def test_holdout(self):
        fit = {t.casefold() for rows in EXAMPLES.values() for t in rows}
        held = [t.casefold() for rows in CHECKS.values() for t in rows]
        self.assertTrue(fit.isdisjoint(held))
        self.assertEqual(len(set(held)), len(held))
        for team in CHECKS:
            with self.subTest(team=team):
                self.assertGreaterEqual(hits(team), 5)

    def test_demo_and_repetition(self):
        expected = route("Checkout page overlaps on mobile")
        self.assertEqual(expected["team"], "Frontend")
        self.assertTrue(1/3 < expected["confidence"] <= 1)
        self.assertEqual(route("MOBILE mobile checkout page overlaps!"), expected)

    def test_unknown_has_no_evidence(self):
        for title in ("", "Nothing familiar", "こんにちは"):
            self.assertAlmostEqual(route(title)["confidence"], 1/3)


if __name__ == "__main__":
    for label in CHECKS:
        print(label, hits(label), "/", len(CHECKS[label]))
    unittest.main()
