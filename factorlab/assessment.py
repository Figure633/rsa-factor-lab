"""Bounded, exact checks for deliberately small RSA teaching examples.

An empty list of attack findings is not a certificate of key security.  Every
reported divisor is checked by integer division before it reaches the caller.
"""

from __future__ import annotations

from collections import Counter
import math
import re
import time

from .primes import is_prime


class _Expired(Exception):
    pass


class _Budget:
    def __init__(self, seconds: float):
        self.started = time.perf_counter()
        self.deadline = self.started + seconds

    def check(self):
        if time.perf_counter() >= self.deadline:
            raise _Expired


def _decimal(value, label: str, minimum: int = 4) -> int:
    if not isinstance(value, str):
        raise ValueError(f"{label} 必须为十进制字符串")
    value = value.strip()
    # Check text length before conversion to avoid giant decimal allocations.
    if len(value) > 155 or not re.fullmatch(r"[0-9]+", value):
        raise ValueError(f"{label} 必须为最多 155 位十进制数字")
    result = int(value)
    if result < minimum or result.bit_length() > 512:
        raise ValueError(f"{label} 必须介于 {minimum} 与 2^512−1 之间")
    return result


def _primes(bound: int, budget: _Budget):
    sieve = bytearray(b"\x01") * (bound + 1)
    sieve[:2] = b"\x00\x00"
    for p in range(2, math.isqrt(bound) + 1):
        budget.check()
        if sieve[p]:
            start = p * p
            sieve[start:bound + 1:p] = b"\x00" * (((bound - start) // p) + 1)
    return [p for p in range(2, bound + 1) if sieve[p]]


def _valid_factor(n: int, factor: int) -> bool:
    return 1 < factor < n and n % factor == 0


def _fermat(n: int, budget: _Budget, steps: int = 4096):
    if n % 2 == 0:
        return 2, 0
    a = math.isqrt(n)
    if a * a < n:
        a += 1
    for step in range(steps):
        budget.check()
        delta = a * a - n
        b = math.isqrt(delta)
        if b * b == delta and _valid_factor(n, a - b):
            return a - b, step
        a += 1
    return None, steps


def _prime_powers(primes, bound):
    for prime in primes:
        power = prime
        while power * prime <= bound:
            power *= prime
        yield power


def _pminus1(n: int, primes, bound: int, budget: _Budget):
    for base in (2, 3, 5, 7):
        budget.check()
        divisor = math.gcd(base, n)
        if _valid_factor(n, divisor):
            return divisor, base
        x = base % n
        for power in _prime_powers(primes, bound):
            budget.check()
            x = pow(x, power, n)
            divisor = math.gcd(x - 1, n)
            if _valid_factor(n, divisor):
                return divisor, base
            if divisor == n:
                break
    return None, None


def _lucas_v(parameter: int, k: int, n: int, budget: _Budget):
    """V_k(P, Q=1) using the adjacent-term binary identities."""
    left, right = 2, parameter % n
    for bit in bin(k)[2:]:
        budget.check()
        cross = (left * right - parameter) % n
        if bit == "0":
            left, right = (left * left - 2) % n, cross
        else:
            left, right = cross, (right * right - 2) % n
    return left


def _pplus1(n: int, primes, bound: int, budget: _Budget):
    for parameter in (3, 5, 7, 11):
        budget.check()
        divisor = math.gcd(parameter * parameter - 4, n)
        if _valid_factor(n, divisor):
            return divisor, parameter
        value = parameter
        for power in _prime_powers(primes, bound):
            budget.check()
            value = _lucas_v(value, power, n, budget)
            divisor = math.gcd(value - 2, n)
            if _valid_factor(n, divisor):
                return divisor, parameter
            if divisor == n:
                break
    return None, None


def _wiener(n: int, e: int, budget: _Budget):
    numerator, denominator = e, n
    h_old, h = 0, 1
    k_old, k = 1, 0
    while denominator:
        budget.check()
        quotient, remainder = divmod(numerator, denominator)
        numerator, denominator = denominator, remainder
        h_old, h = h, quotient * h + h_old
        k_old, k = k, quotient * k + k_old
        candidate_k, candidate_d = h, k
        if candidate_k == 0 or candidate_d == 0:
            continue
        ed_minus_one = e * candidate_d - 1
        if ed_minus_one <= 0 or ed_minus_one % candidate_k:
            continue
        phi = ed_minus_one // candidate_k
        total = n - phi + 1
        discriminant = total * total - 4 * n
        if discriminant < 0:
            continue
        square = math.isqrt(discriminant)
        if square * square != discriminant or (total + square) % 2:
            continue
        p, q = (total - square) // 2, (total + square) // 2
        if p > 1 and q > 1 and p != q and p * q == n and phi == (p - 1) * (q - 1):
            # The exact reconstruction is stronger than an approximate threshold.
            # The phi identity assumes two distinct primes. Do not mislabel a
            # square or a multiprime input as recovery of an RSA private key.
            if math.gcd(e, phi) == 1 and pow(e, -1, phi) == candidate_d and is_prime(p) and is_prime(q):
                budget.check()
                return p, q, candidate_d
    return None


def _smooth(value: int, primes, budget: _Budget):
    remainder = value
    powers = []
    for p in primes:
        budget.check()
        exponent = 0
        while remainder % p == 0:
            budget.check()
            remainder //= p
            exponent += 1
        if exponent:
            powers.append({"prime": str(p), "exponent": exponent})
        if remainder == 1:
            break
    return {"smooth": remainder == 1, "factors": powers, "residual": str(remainder)}


def audit(moduli: list[str], e: str = "65537", check_wiener: bool = True,
          time_limit: float = 2, B1: int = 1000) -> dict:
    """Inspect at most 64 small moduli within one shared wall-time budget.

    The p−1/p+1 routines implement bounded stage-one checks; non-detection does
    not imply a non-smooth group order.  Timing includes all arithmetic checks
    after validation.  A check underway at the deadline is marked partial.
    """
    if not isinstance(moduli, list) or not 1 <= len(moduli) <= 64:
        raise ValueError("请提供 1 至 64 个 RSA 模数")
    values = [_decimal(value, f"模数 {i + 1}") for i, value in enumerate(moduli)]
    public_e = _decimal(e, "公钥指数 e", 3)
    if public_e % 2 == 0:
        raise ValueError("公钥指数 e 必须是大于等于 3 的奇数")
    if not isinstance(check_wiener, bool):
        raise ValueError("check_wiener 必须为布尔值")
    if isinstance(time_limit, bool) or not isinstance(time_limit, (int, float)) or not math.isfinite(time_limit) or not 0.01 <= time_limit <= 30:
        raise ValueError("评估总时限必须在 0.01 至 30 秒之间")
    if isinstance(B1, bool) or not isinstance(B1, int) or not 2 <= B1 <= 20000:
        raise ValueError("B1 必须为 2 至 20000 的整数")

    budget = _Budget(time_limit)
    findings = []
    completed = []
    partial = False
    unique = list(dict.fromkeys(values))

    def add(severity, kind, title, detail, numbers, evidence, recommendation):
        findings.append({"severity": severity, "type": kind, "title": title,
                         "detail": detail, "moduli": [str(n) for n in numbers],
                         "evidence": evidence, "recommendation": recommendation})

    def found(kind, title, n, divisor, evidence, detail):
        if not _valid_factor(n, divisor):
            raise ArithmeticError("内部因子验证失败")
        evidence = dict(evidence, factor=str(divisor), cofactor=str(n // divisor),
                        product_verified=True)
        add("high", kind, title, detail, [n], evidence,
            "此教学模数已被分解；真实部署应使用可信密码库重新生成符合应用规范的密钥。")

    try:
        counts = Counter(values)
        for n, count in counts.items():
            budget.check()
            if count > 1:
                add("medium", "duplicate_modulus", "发现重复模数",
                    "输入中重复使用同一模数；重复本身不能证明可恢复私钥，也不作为共享素因子攻击成功。",
                    [n], {"occurrences": count}, "确认重复是否来自同一密钥，检查密钥生成与资产管理流程。")
        completed.append("duplicate_moduli")

        pairs = 0
        for i, n in enumerate(unique):
            for m in unique[i + 1:]:
                budget.check()
                pairs += 1
                divisor = math.gcd(n, m)
                if divisor > 1:
                    # Distinct moduli can divide one another.  State exactly
                    # which ones have a proper factor, rather than gcd(n,n).
                    recovered = [str(x) for x in (n, m) if _valid_factor(x, divisor)]
                    add("high", "shared_prime", "不同模数存在公共非平凡因子",
                        "最大公约数提供了可直接验证的公共因子；这通常指向随机数或密钥生成故障。",
                        [n, m], {"gcd": str(divisor), "properly_factored_moduli": recovered,
                                 "gcd_verified": n % divisor == 0 and m % divisor == 0},
                        "更换涉及的密钥并排查随机源；检查其他由相同设备生成的公开模数。")
        completed.append("pairwise_gcd")

        primes = _primes(max(1000, B1), budget)
        smooth_primes = [p for p in primes if p <= B1]
        for n in unique:
            known = set()
            for p in primes:
                budget.check()
                if p > 1000 or p * p > n:
                    break
                if n % p == 0:
                    found("small_factor", "模数包含小因子", n, p,
                          {"trial_bound": 1000}, "试除找到不超过 1000 的因子。")
                    known.add(p)
                    break
            completed.append(f"small_factor:{n}")

            factor, iterations = _fermat(n, budget)
            if factor is not None:
                found("close_factors", "Fermat 有界检测找到因子", n, factor,
                      {"increments": iterations, "iteration_limit": 4096,
                       "factor_gap": str(abs(n // factor - factor))},
                      "从 ceil(sqrt(n)) 出发，在给定步数内构成平方差；容易程度取决于因子间距。")
                known.add(factor)
            completed.append(f"fermat:{n}")

            factor, base = _pminus1(n, smooth_primes, B1, budget)
            if factor is not None:
                found("p_minus_1", "Pollard p−1 有界检测找到因子", n, factor,
                      {"B1": B1, "base": base, "stage": 1},
                      "阶段一的模幂与 GCD 找到真因子；这不等价于证明所有素因子的 p−1 均平滑。")
                known.add(factor)
            completed.append(f"p_minus_1:{n}")

            factor, parameter = _pplus1(n, smooth_primes, B1, budget)
            if factor is not None:
                found("p_plus_1", "Lucas p+1 有界检测找到因子", n, factor,
                      {"B1": B1, "lucas_P": parameter, "lucas_Q": 1, "stage": 1},
                      "Lucas 序列阶段一与 GCD 找到真因子；是否成功还取决于 Lucas 参数。")
                known.add(factor)
            completed.append(f"p_plus_1:{n}")

            if check_wiener:
                result = _wiener(n, public_e, budget)
                if result is not None:
                    p, q, private_d = result
                    found("wiener", "Wiener 检测恢复小私钥指数", n, p,
                          {"e": str(public_e), "d": str(private_d),
                           "phi": str((p - 1) * (q - 1)), "inverse_verified": True,
                           "distinct_prime_factors_checked": True,
                           "primality_note": "小于 2^64 为确定性检查；更大因子为 Miller–Rabin 概率素性检查。"},
                          "从 e/n 的连分数收敛分数恢复 d，并以判别式、p×q 和模逆进行精确验证。")
                    known.add(p)
                completed.append(f"wiener:{n}")

            for divisor in sorted(known):
                budget.check()
                minus = _smooth(divisor - 1, smooth_primes, budget)
                plus = _smooth(divisor + 1, smooth_primes, budget)
                if minus["smooth"] or plus["smooth"]:
                    add("info", "smooth_structure", "已知因子的邻近整数平滑性",
                        "对已恢复因子 f，直接试除检查 f−1 与 f+1；只报告已验证的分解，不从攻击失败推断非平滑性。",
                        [n], {"factor": str(divisor), "B1": B1,
                              "factor_minus_1": minus, "factor_plus_1": plus},
                        "结合算法轨迹解释结构对性能的影响；该结果只适用于这一因子。")
            completed.append(f"smooth_structure:{n}")
    except _Expired:
        partial = True

    tally = Counter(item["severity"] for item in findings)
    return {
        "findings": findings,
        "summary": {
            "moduli_count": len(values), "unique_moduli_count": len(unique),
            "high": tally["high"], "medium": tally["medium"], "info": tally["info"],
            "findings_count": len(findings), "partial": partial,
            "completed_checks": completed,
            "checked_pairs": locals().get("pairs", 0),
            "B1": B1, "e": str(public_e),
            "scope": "n≥4、上限 512 位的教学整数；试除上界 1000，Fermat 上限 4096 步，p±1 仅阶段一。",
            "interpretation": "检测命中表示发现具体弱点；未命中仅表示本次有界检查未发现，不能证明 RSA 密钥安全。"
        },
        "elapsed_ms": round((time.perf_counter() - budget.started) * 1000, 3)
    }
