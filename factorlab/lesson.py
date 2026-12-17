"""Replay decisions from completed runs. Explanations never spend the run's budget."""
from math import isqrt

from .algorithms import ALGORITHMS

# Line numbers below are one-based and refer to these teaching pseudocodes.
METHODS = {
    "trial": ("只要 n 是合数，至少有一个因子不超过 √n。先排除 2，再试奇数。",
              ["检查 2，令 d = 3", "当 d ≤ ⌊√n⌋，算 r = n mod d", "若 r = 0，取 d", "否则 d ← d + 2"]),
    "fermat": ("奇数的两个因子可写成 a − b 和 a + b。让 a 从 √n 向上试，直到差值是平方数。",
               ["检查 2，取 a = ⌈√n⌉", "Δ ← a² − n", "b ← ⌊√Δ⌋，比较 b² 与 Δ", "若相等，取 a − b 和 a + b", "否则 a ← a + 1"]),
    "rho": ("若两个值模某个因子相等，它们的差就含有这个因子。用最大公约数 gcd 检验这个猜想。",
            ["取起点和 c，令 f(t) = (t² + c) mod n", "沿序列前进，取差或一批差的积 D", "g ← gcd(D, n)", "若 g = 1，继续迭代", "若 g = n，回查或换起点", "若 1 < g < n，取 g"]),
    "pminus1": ("若累积指数是某个素因子 p 的 p − 1 的倍数，互素底数的幂模 p 就会回到 1。",
                ["选底数 v，先检查 gcd(v, n)", "取界内各素数的最高幂 m", "v ← vᵐ mod n", "g ← gcd(v − 1, n)", "检查 g，必要时改换底数"]),
    "pplus1": ("当判别式模 p 为非平方且指数含 p + 1 时，Lucas 序列的值模 p 回到 2。用 gcd 检查。",
               ["选 P，检查 gcd(P² − 4, n)，令 v = P", "取界内各素数的最高幂 m", "v ← Vₘ(v, 1) mod n", "g ← gcd(v − 2, n)", "检查 g，必要时改换 P"]),
    "ecm": ("曲线点相加需要做模除法。如果分母与 n 有非平凡公因子，求逆失败反而给出了因子。",
            ["选曲线和点，检查 4a³ + 27b²", "对各素数幂 m 计算 [m]P", "检查点运算中能否求逆", "提取公因子，或改换曲线"]),
    "qs": ("把几个 x² − n 相乘，凑出每个素因子的偶次幂。得到平方同余后，用和与差找公因子。",
           ["检查小因子、平方数，建立因子基", "筛出能被基中素数除尽的 Q(x)", "按指数奇偶做异或消元", "零行组合得到 X² ≡ Y² (mod n)", "检查 gcd(|X − Y|, n) 和 gcd(X + Y, n)"]),
}
END = {"exhausted": "预算耗尽", "not_found": "本轮未命中", "cancelled": "已停止",
       "prime": "素性预检通过", "factored": "乘积验算"}



def _steps(n, event, op):
    """(line, title, expression, reasoning, action) for one retained event."""
    e, k = event, event["kind"]
    if k == "trial_step":
        d, r = int(e["divisor"]), int(e["remainder"])
        yield 2, "试一个奇数", f"{n} = {d} × {n//d} + {r}", f"第 {e['iteration']} 次奇数试除。看余数是否为 0。", "比较余数"
        yield (4, "余数不为零", f"{r} ≠ 0", f"{d} 不能整除 {n}。偶因子已经排除，所以跳过下一个偶数。", f"改试 {d+2}") if r else (
            3, "整除成立", f"{n} mod {d} = 0", f"{d} 是非平凡因子，还需核对另一个约数。", "取商验算")
    elif k == "fermat_step":
        a, b, delta = int(e["a"]), int(e["b"]), int(e["delta"])
        yield 2, f"第 {e['iteration']+1} 次检查", f"{a}² − {n} = {delta}", "如果这个差正好等于某个整数的平方，就能用平方差公式拆开 n。", "求整数平方根"
        if e["square"]:
            yield 3, "找到完全平方数", f"{b}² = {delta}", f"差值恰好是 {b} 的平方，a 和 b 都已确定。", "展开平方差"
            yield 4, "从平方差取因子", f"({a} − {b}) × ({a} + {b})", f"去掉边长为 {b} 的正方形。余下两块有一条边一样长，拼起来就得到 {a-b} × {a+b}。" if b and a<=36 else f"一减一加得到 {a-b} 和 {a+b}。", "检查乘积"
        else:
            yield 3, "差值落在两个平方数之间", f"{b}² < {delta} < {b+1}²", f"相邻平方数是 {b*b} 和 {(b+1)**2}，中间没有其他整数的平方。", "排除当前 a"
            yield 5, "检查下一个整数", f"a ← {a} + 1 = {a+1}", "逐一递增不会跳过可能的整数解。", "重新求差"
    elif k == "rho_start":
        yield 1, f"{e['variant']} · 第 {e['attempt']} 轮", f"f(t) = (t² + {e['c']}) mod {n}", f"本轮从 {e['seed_point']} 出发。固定随机种子可重现起点与常数。", "生成序列"
    elif k == "rho_step":
        x, y, g = int(e["x"]), int(e["y"]), int(e["g"])
        batch = e["phase"] == "batch"
        d = e.get("product", op.get("a", "?")) if batch else abs(x-y)
        note = (f"固定 x = {x}，批末 y = {y}。把 {e['batch']} 个差连乘后模 n，一批只求一次 gcd。"
                if batch else ("回到上一批起点，逐项检查单个差。" if e["phase"] == "backtrack" else "慢指针走一步，快指针走两步。"))
        yield 2, "合并一批差" if batch else "计算指针间距", f"D = {d}" if batch else f"|{x} − {y}| = {d}", note, "求最大公约数"
        yield 3, "检查是否共享因子", f"gcd({d}, {n}) = {g}", "若只碰到一个素因子的倍数，最大公约数就会落在 1 和 n 之间。", "判断 g 的范围"
        if g == 1:
            yield 4, "还没有碰撞证据", "g = 1", "当前差或差积与 n 互素。", "继续迭代"
        elif g == n:
            yield 5, "公约数等于整个模数", f"g = n = {n}", "这一批可能同时包含多个因子的倍数，逐项检查可将它们分开。" if batch else "单个差是 n 的倍数，不能分开两个因子。", "逐项回查" if batch else "本轮结束"
        else:
            yield 6, "非平凡公因子", f"1 < {g} < {n}", f"{g} 同时整除 D 和 n。", "取商验算"
    elif k in ("base_start", "lucas_start", "pminus_step", "pplus_step"):
        start = k.endswith("start")
        g = int(e["g"])
        if start:
            arg = e["base"] if k == "base_start" else f"{e['P']}² − 4"
        else:
            v, m, p = e["value"], e["multiplier"], e.get("before", "v")
            plus = k == "pplus_step"
            calc = f"V_{m}({p}, 1)" if plus else f"{p}^{m}"
            yield 3, f"素数 {e['prime']} 的最高幂为 {m}", f"{calc} mod {n} = {v}", f"界 B₁ = {e['B1']}。把本次得到的值交给下一次更新，可以逐步累积指数。", "检查是否回到目标值"
            arg = f"{v} − {2 if plus else 1}"
        action = "继续本轮" if g == 1 else "结束本轮" if g == n else "取商验算"
        why = "互素，当前没有非平凡公因子。" if g == 1 else "得到整个模数，本轮无法区分因子。" if g == n else "公约数大于 1 且小于 n，找到了一个因子。"
        yield 1 if start else 4, "检查起始参数" if start else "检查公因子", f"gcd({arg}, {n}) = {g}", why, action
    elif k == "curve_start":
        g = int(e["discriminant_gcd"])
        yield 1, f"第 {e['curve']} 条曲线", f"y² ≡ x³ + {e['a']}x + {e['b']} (mod {n})", f"起点 ({e['x']}, {e['y']})。gcd(4a³ + 27b², n) = {g}，" + ("可以开始点乘。" if g == 1 else "先处理公因子。"), "点乘" if g == 1 else "检查曲线"
    elif k == "ecm_step":
        point = "∞" if e["x"] is None else f"({e['x']}, {e['y']})"
        yield 2, "更新曲线上的点", f"[{e['multiplier']}]P = {point}", f"用素数 {e['prime']} 在 {e['B1']} 以内的最高幂做点乘。", "下一项" if e["x"] is not None else "结束曲线"
    elif k == "curve_end":
        if "factor" in e:
            d = "4a³ + 27b²" if e["outcome"] == "factor_from_discriminant" else e.get("operand", op.get("a", "D"))
            yield 4, "发现非平凡公因子", f"gcd({d}, {n}) = {e['factor']}", "曲线参数或点运算中的量与 n 共享了因子。此时无需继续做点乘。", "取商验算"
        else:
            why = {"singular_curve":"曲线退化", "infinity":"到达无穷远点", "stage1_exhausted":"界内素数幂已经用完", "denominator_zero_mod_n":"这一步无法求逆且未分离出因子"}
            yield 4, "结束当前曲线", f"曲线 {e['curve']}", why.get(e["outcome"], "本轮未命中") + "，若有剩余曲线则继续。", "检查剩余预算"
    elif k == "factor_base":
        yield 1, "选出可参与筛选的素数", "  ".join(map(str,e["bases"][:10])) + (" …" if e["size"] > 10 else ""), f"在 {e['B']} 以内找到 {e['size']} 个使 x² ≡ n (mod p) 有解的素数。", "筛选余数"
    elif k == "relation":
        product = " × ".join(f"{p}^{a}" for p,a in zip(e["bases"],e["exponents"]) if a) or "1"
        yield 2, f"收下关系 #{e['row']}", f"{e['x']}² − {n} = {e['Q']}", f"{e['Q']} = {product}。只保留每个指数的奇偶性，目标是让所有指数配成偶数。", "检查奇偶向量"
    elif k == "eliminate":
        row, old = int(e["parity"]), e.get("pivot_row")
        calc = f"{row:b} ⊕ {int(old):b} = {row ^ int(old):b}" if old else f"主元列 {e['pivot']}"
        yield 3, f"消元 · 关系 #{e['row']}", calc, ("同一列两个 1 相消，零向量表示所有指数和都为偶数。" if old else "在最高非零列查找主元。若该列为空，就把当前行存为主元。"), "检查剩余位"
    elif k == "dependency":
        yield 4, "合并偶次幂", f"{e['X']}² ≡ {e['Y']}² (mod {n})", "组合关系 " + "、".join(f"#{i}" for i in e["rows"][:16]) + (" 等" if len(e["rows"])>16 else "") + "，平方同余已核验。还要排除平凡解。", "检查和与差"
    elif k == "qs_gcd":
        good = any(1 < int(e[x]) < n for x in ("minus","plus"))
        yield 5, "哪一项能分开因子？", f"g₋ = {e['minus']}   g₊ = {e['plus']}", f"分别取 |{e['X']} − {e['Y']}|、{e['X']} + {e['Y']} 与 n 的最大公约数。", "取商验算" if good else "继续收集关系"
    elif k == "sieve_block":
        yield 2, "一个筛区间结束", f"{e['relations']} 条关系 · 秩 {e['rank']}", "还有预算时就换到下一区间，收集新的关系。", "检查预算"
    elif k == "factor":
        f, q = int(e["factor"]), int(e["cofactor"])
        if f*q != n or not (1 < f < n):
            raise ValueError("乘积核验失败")
        yield 0, "乘积验算通过", f"{f} × {q} = {n}", "两个约数都大于 1。乘积等于输入值，分解成立。是否为素数还需单独检验。", "完成"



def _proof(n, event, line, op):
    """Inspectable derivations, never counted as measured algorithm calls."""
    kind = event["kind"]
    if kind == "rho_step" and line == 2 and event.get("details"):
        lines = []
        for i, (y, diff, product) in enumerate(event["details"], 1):
            lines.append(f"第 {i} 项　|{event['x']} − {y}| = {diff}，累乘后模 {n} 得 {product}")
        if event["batch"] > len(lines):
            lines.append(f"仅展开前 {len(lines)} 项，本批共 {event['batch']} 项。")
        return lines
    if kind == "relation" and line == 2:
        return [f"素数 {p} 的指数是 {a}，奇偶位为 {a % 2}" for p,a in zip(event["bases"],event["exponents"]) if a] or ["Q = 1，所有素数的指数都为 0。"]
    if kind == "rho_step" and line != 3 or kind in ("pminus_step","pplus_step") and line != 4:
        return []
    if op.get("op") != "gcd" or kind not in ("rho_step","pminus_step","pplus_step","base_start","lucas_start","curve_end"):
        return []
    a,b = sorted((abs(int(op["a"])),abs(int(op["b"]))),reverse=True)
    lines = ["用辗转相除法复核。每轮用除数和余数替换原来两个数。"]
    while b and len(lines) <= 12:
        q,r = divmod(a,b)
        lines.append(f"{a} = {q} × {b} + {r}")
        a,b = b,r
    lines.append("仅展示前 12 轮。" if b else f"最后一个非零除数是 {a}。")
    return lines


# Animation packets carry the actual operands, independent of localized text.
# The trace and large QS relation lists stay in the raw experiment.
_MOTION_FIELDS = {
    "trial_step": "divisor remainder", "fermat_step": "a b delta square",
    "rho_start": "seed_point c variant", "rho_step": "x y g phase product batch details",
    "base_start": "base g", "lucas_start": "P g",
    "pminus_step": "before multiplier value g", "pplus_step": "before multiplier value g",
    "curve_start": "curve x y a b", "ecm_step": "curve x y multiplier",
    "curve_end": "curve operand factor", "factor_base": "size",
    "relation": "row parity x Q", "eliminate": "row parity pivot pivot_row",
    "dependency": "X Y", "qs_gcd": "X Y minus plus", "sieve_block": "relations rank",
    "factor": "factor cofactor",
}


def explain(result):
    n = int(result["n"])
    frames, methods = [], {}
    trace = {op["op_id"]:op for op in result["trace"]}
    groups = {}
    for e in result["events"]:
        groups.setdefault(e["algorithm"], []).append(e)

    def add(line, title, math, why, action, event=None):
        frame = dict(algorithm=alg, line=line, title=title, math=math, why=why, action=action)
        if event:
            frame.update(op_id=event["op_id"], kind=event["kind"])
            keys = _MOTION_FIELDS.get(event["kind"], "").split()
            frame["visual"] = {key:event[key] for key in keys if key in event}
            if event["kind"] in ("relation", "factor_base"):
                frame["visual"]["bases"] = event["bases"][:10]
                if "exponents" in event:
                    frame["visual"]["powers"] = event["exponents"][:10]
        frames.append(frame)

    for attempt in result["attempts"]:
        alg = attempt["algorithm"]
        principle, lines = METHODS[alg]
        methods[alg] = dict(name=ALGORITHMS[alg]["name"], principle=principle,
                            code=[*lines, "核对两个约数的乘积"])
        lead, formula = "确定搜索目标", f"n = {n}"
        intro = principle
        if n % 2 == 0:
            lead, formula, intro = "先检查偶因子", f"{n} mod 2 = 0", "偶数可以直接取出因子 2，无需进入主循环。"
        elif alg == "fermat":
            a = isqrt(n-1)+1
            lead, formula, intro = "从哪个整数开始？", f"a = ⌈√{n}⌉ = {a}", f"要让 a² − n 不小于 0，就从平方不小于 {n} 的最小正整数 {a} 开始。"
        elif alg == "trial":
            lead, formula, intro = "确定试除上界", f"⌊√{n}⌋ = {isqrt(n)}", "两个因子若都大于 √n，乘积就会超过 n。这个奇数只需要检查奇因子。"
        add(1, lead, formula, intro, "查看计算")
        previous = 0
        last_iteration = None
        for e in groups.get(alg, []):
            sequence = e.get("sequence", previous+1)
            if sequence > previous+1:
                add(None, "中间记录已省略", f"跳过 {sequence-previous-1} 个事件", "达到事件上限。以下是本次计算末尾实际保留的记录。", "跳到保留段")
            elif e["kind"] in ("fermat_step", "trial_step") and last_iteration is not None:
                jump = e["iteration"] - last_iteration - 1
                if jump > 0:
                    add(None, "跳到下一个采样点", f"间隔 {jump} 次检查", "这里只保留部分候选点。实际检查数请看每次迭代的序号。", "查看采样值")
            previous = sequence
            last_iteration = e.get("iteration")
            op = e.get("operation") or trace.get(e["op_id"], {})
            for line, title, expr, why, action in _steps(n, e, op):
                add(line or len(lines)+1, title, expr, why, action, e)
                proof = _proof(n, e, line, op)
                if proof:
                    frames[-1]["proof"] = proof
        status = attempt["status"]
        if status != "factored":
            reason = {"proxy operation limit reached":"达到本轮运算上限。", "wall-clock time limit reached":"达到本轮时间上限。"}.get(attempt.get("stop_reason"), "")
            add(None, END[status], f"本轮 {attempt['operations']} 次算术调用", reason+"本轮没有得到分解，无法据此判断输入为素数。", "切换算法" if attempt is not result["attempts"][-1] else "停止")
    if not frames:
        alg = result["algorithm"]
        methods[alg] = dict(name="输入预检", principle="先判断是否需要分解。", code=["检查输入与素性"])
        add(1, END.get(result["status"], "没有运算记录"), f"n = {n}",
            ("通过素性预检，未进入分解循环。" + ("当前位宽采用概率测试。" if n >= 2**64 else "当前位宽采用确定性基集合。")) if result["status"] == "prime" else "任务在主循环前停止。", "结束")
    for i, frame in enumerate(frames[:-1]):
        nxt = frames[i+1]
        if frame.get("op_id") != nxt.get("op_id") or frame["algorithm"] != nxt["algorithm"]:
            continue
        if frame.get("kind") == "fermat_step" and frame["line"] == 2 and i+2 < len(frames):
            hit = frames[i+2]["line"] == 4
            frame["quiz"] = dict(ask="这个差值能写成整数的平方吗？", options=["能，展开平方差", "不能，继续找"],
                                 correct=0 if hit else 1, tip=nxt["math"]+"。"+nxt["why"])
        if frame.get("kind") == "rho_step" and frame["line"] == 3 and nxt["line"] in (4,5,6):
            frame["quiz"] = dict(ask="这个最大公约数意味着什么？", options=["继续迭代", "等于整个模数", "找到因子"],
                                 correct=nxt["line"]-4, tip=nxt["why"])
        if frame.get("kind") == "trial_step" and frame["line"] == 2:
            frame["quiz"] = dict(ask="这个候选数是因子吗？", options=["能整除", "有余数"], correct=int(nxt["line"]==4), tip=nxt["why"])
    return dict(frames=frames, methods=methods, n=str(n), algorithm=result["algorithm"],
                seed=result["seed"], status=result["status"], params=result["params"])

