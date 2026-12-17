import unittest
from unittest.mock import patch

from factorlab.assessment import audit, _Budget, _Expired, _lucas_v


class AssessmentTests(unittest.TestCase):
    def test_distinct_shared_prime_is_exact(self):
        result = audit(["3233", "2867"], time_limit=1)
        hits = [f for f in result["findings"] if f["type"] == "shared_prime"]
        self.assertEqual(len(hits), 1)
        self.assertEqual(hits[0]["evidence"]["gcd"], "61")
        self.assertTrue(hits[0]["evidence"]["gcd_verified"])

    def test_duplicates_do_not_fabricate_shared_factor(self):
        result = audit(["77", "077"], time_limit=1)
        self.assertTrue(any(f["type"] == "duplicate_modulus" for f in result["findings"]))
        self.assertFalse(any(f["type"] == "shared_prime" for f in result["findings"]))
        self.assertEqual(result["summary"]["unique_moduli_count"], 1)

    def test_wiener_recovers_verified_private_key(self):
        result = audit(["90581"], e="17993", time_limit=1)
        hit = next(f for f in result["findings"] if f["type"] == "wiener")
        self.assertEqual(hit["evidence"]["d"], "5")
        self.assertEqual(int(hit["evidence"]["factor"]) * int(hit["evidence"]["cofactor"]), 90581)
        self.assertTrue(hit["evidence"]["inverse_verified"])

    def test_prime_is_not_declared_secure_or_factored(self):
        result = audit(["1009"], time_limit=1)
        self.assertFalse(any(f["severity"] == "high" for f in result["findings"]))
        self.assertIn("不能证明", result["summary"]["interpretation"])

    def test_square_does_not_use_distinct_prime_phi_formula(self):
        # 5/9 has convergent 1/1; (5*1-1)/1=4=(3-1)^2, but phi(9)=6.
        result = audit(["9"], e="5", time_limit=1)
        self.assertFalse(any(f["type"] == "wiener" for f in result["findings"]))

    def test_every_reported_factor_divides_input(self):
        result = audit(["77", "1022117", "90581"], e="17993", time_limit=1)
        for finding in result["findings"]:
            ev = finding["evidence"]
            if "cofactor" in ev:
                n = int(finding["moduli"][0])
                self.assertEqual(int(ev["factor"]) * int(ev["cofactor"]), n)
                self.assertGreater(int(ev["factor"]), 1)
                self.assertLess(int(ev["factor"]), n)

    def test_lucas_binary_matches_recurrence(self):
        budget = _Budget(1)
        sequence = [2, 7]
        for _ in range(2, 40):
            sequence.append((7 * sequence[-1] - sequence[-2]) % 1009)
        for k, expected in enumerate(sequence):
            self.assertEqual(_lucas_v(7, k, 1009, budget), expected)

    def test_total_budget_marks_partial(self):
        with patch.object(_Budget, "check", side_effect=_Expired):
            result = audit(["1009"])
        self.assertTrue(result["summary"]["partial"])
        self.assertEqual(result["summary"]["completed_checks"], [])

    def test_input_limits(self):
        for value in ("3", "-15", "1e8", "1" * 10000, str(1 << 512)):
            with self.subTest(value=value[:20]):
                with self.assertRaises(ValueError):
                    audit([value])
        for kwargs in ({"e": "2"}, {"e": "9" * 10000}, {"B1": True},
                       {"B1": 20001}, {"time_limit": float("nan")}, {"time_limit": 0},
                       {"check_wiener": "yes"}):
            with self.subTest(kwargs=kwargs):
                with self.assertRaises(ValueError):
                    audit(["77"], **kwargs)
        with self.assertRaises(ValueError):
            audit([])
        with self.assertRaises(ValueError):
            audit(["77"] * 65)


if __name__ == "__main__":
    unittest.main()
