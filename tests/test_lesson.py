import json
import unittest
from math import gcd

from factorlab.arithmetic import ArithmeticProxy
from factorlab.lesson import explain
from factorlab.runner import run_factor


class LessonTests(unittest.TestCase):
    def run_example(self, algorithm, n, **kwargs):
        result = run_factor(n, algorithm, params={'B1':30}, **kwargs)
        lesson = explain(result)
        json.dumps(lesson, allow_nan=False)
        ids = {e["op_id"] for e in result["events"]}
        for f in lesson["frames"]:
            if f["line"] is not None:
                self.assertLessEqual(f["line"], len(lesson["methods"][f["algorithm"]]["code"]))
                self.assertGreater(f["line"], 0)
            if "op_id" in f:
                self.assertIn(f["op_id"], ids)
        return result, lesson["frames"]

    def test_seven_methods_and_schedules(self):
        for alg,n in [('trial',203),('fermat',203),('rho',8051),('pminus1',299),
                      ('pplus1',299),('ecm',10403),('qs',24961),
                      ('adaptive',1000036000099),('round_robin',8051)]:
            with self.subTest(alg=alg):
                r, frames = self.run_example(alg,n,trace_mode="off")
                self.assertTrue(r["verified"])
                self.assertEqual(frames[-1]["kind"],"factor")
                self.assertIn(str(n),frames[-1]["math"])

    def test_motion_data_matches_events(self):
        for alg,n in [('trial',203),('fermat',203),('rho',8051),('pminus1',299),
                      ('pplus1',299),('ecm',10403),('qs',24961)]:
            r, frames = self.run_example(alg,n)
            for frame in frames:
                if 'kind' not in frame:
                    continue
                candidates = [e for e in r["events"] if e["op_id"]==frame["op_id"] and e["kind"]==frame["kind"]]
                self.assertTrue(frame["visual"])
                self.assertTrue(any(all(e.get('exponents' if k=='powers' else k)==v
                                        for k,v in frame["visual"].items()) for e in candidates))

    def test_animation_uses_exact_large_operands(self):
        n = (2**67+1)**2
        _, frames = self.run_example("fermat",n)
        self.assertEqual(frames[1]["visual"]["a"], str(2**67+1))
        self.assertEqual(frames[1]["visual"]["delta"], "0")
        self.assertEqual(frames[-1]["visual"]["factor"], str(2**67+1))

    def test_paired_counts(self):
        for method, expected in [('fermat',[(4,24),(1,9)]),('trial',[(3,7),(6,13)])]:
            for n, counts in zip((203,221),expected):
                r, rows = self.run_example(method,n)
                self.assertEqual((sum(f["line"]==2 for f in rows),r["metrics"]["operations"]),counts)
                advance, hit = (5, 4) if method == 'fermat' else (4, 3)
                decisions = [f["line"] for f in rows if f["line"] in (advance, hit)]
                self.assertEqual(decisions, [advance] * (counts[0] - 1) + [hit])
                self.assertTrue(r["verified"])

    def test_fermat_reconstruction(self):
        r, rows = self.run_example("fermat",203)
        self.assertEqual([e["delta"] for e in r["events"][:-1]],["22","53","86","121"])
        self.assertIn("4² < 22 < 5²",[f["math"] for f in rows])
        self.assertEqual(len(rows),14)

    def test_brent_product_and_euclidean_proof(self):
        r, frames = self.run_example("rho",8051)
        for event in r["events"]:
            if event.get("phase") == "batch":
                accumulated = 1
                for y, diff, product in event["details"]:
                    self.assertEqual(abs(int(event["x"])-int(y)),int(diff))
                    accumulated = accumulated*int(diff)%8051
                    self.assertEqual(accumulated,int(product))
        self.assertEqual(frames[-3]["proof"][-1],"最后一个非零除数是 97。")

    def test_brent_batch_and_backtrack(self):
        r, rows = self.run_example("rho",24961)
        for e in r["events"]:
            if e.get("phase")=="batch":
                self.assertEqual(gcd(int(e["product"]),24961),int(e["g"]))
        self.assertIn(5,[f["line"] for f in rows])
        self.assertIn("backtrack",[e.get("phase") for e in r["events"]])

    def test_prime_even_and_budget(self):
        for n, title in [(97,"素性预检通过"),(202,"乘积验算通过"),(203,"预算耗尽")]:
            _, rows = self.run_example("fermat",n,max_ops=20)
            self.assertEqual(rows[-1]["title"],title)
        self.assertIn("运算上限",rows[-1]["why"])

    def test_qs_nontrivial_after_trivial(self):
        r, rows = self.run_example("qs",24961)
        self.assertEqual([f["action"] for f in rows if f.get("kind")=="qs_gcd"],["继续收集关系","取商验算"])
        for e in r["events"]:
            if e["kind"]=="qs_gcd":
                self.assertEqual(int(e["plus"]),gcd(int(e["X"])+int(e["Y"]),24961))

    def test_sampled_gap(self):
        r, rows = self.run_example("fermat",3*10007)
        self.assertIn("间隔 64 次检查",[f["math"] for f in rows])
        self.assertTrue(r["verified"])

    def test_event_retention(self):
        p = ArithmeticProxy(203,"trial")
        for i in range(1234):
            p.event("trial_step",iteration=i)
        p.event("factor",factor="7",cofactor="29")
        seq = [e["sequence"] for e in p.ordered_events()]
        self.assertEqual(seq,list(range(1,897))+list(range(1172,1236)))

    def test_large_integer_no_rounding(self):
        n = (2**67+1)**2
        r, rows = self.run_example("fermat",n)
        self.assertIn(str(n),rows[-1]["math"])
        self.assertEqual(r["factors"], [str(2**67+1)]*2)

