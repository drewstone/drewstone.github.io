#!/usr/bin/env python3
"""Exact check of Section 6: the k-ary randomized response bound of the original paper (its Theorem 5.2) and its
Lemma 3.5 for p* < 1/(e^eps0 + 1).  Standard library only; every number is a Fraction.

For one special user (law s_b on neighbouring input b) and n - 1 other users drawn i.i.d. from q (q > 0 wherever s_b > 0),
the shuffled output sequence has law  h_b(y) = prod_l q(y_l) * (1/n) sum_i s_b(y_i)/q(y_i),  so

    H_a(h_0 || h_1) = sum over count vectors c ~ Mult(n, q) of  Mult(c) * ( (1/n) sum_j c_j (s_0 - a s_1)(j)/q(j) )_+ .

Both curves a -> H_a are convex and piecewise linear, so the largest difference between them is attained at a breakpoint
of one of them; every breakpoint is a ratio  sum_j c_j s_0(j)/q(j)  /  sum_j c_j s_1(j)/q(j).
"""
from fractions import Fraction as F
import sys


def multinomial(n, q):
    """Exact law of the count vector of n i.i.d. draws from q (a tuple of Fractions)."""
    dist = {tuple([0] * len(q)): F(1)}
    for _ in range(n):
        nxt = {}
        for c, w in dist.items():
            for j, p in enumerate(q):
                if p == 0:
                    continue
                d = list(c)
                d[j] += 1
                d = tuple(d)
                nxt[d] = nxt.get(d, F(0)) + w * p
        dist = nxt
    return dist


class Pair:
    """The pair (h_0, h_1) for one special user with laws s0, s1 and n - 1 i.i.d. others with law q."""

    def __init__(self, s0, s1, q, n):
        assert all(qq > 0 for qq in q), "q must have full support"
        assert sum(s0) == 1 and sum(s1) == 1 and sum(q) == 1
        self.r0 = [a / b for a, b in zip(s0, q)]
        self.r1 = [a / b for a, b in zip(s1, q)]
        self.n = n
        self.counts = multinomial(n, q)

    def H(self, a):
        tot = F(0)
        for c, w in self.counts.items():
            v = sum(cj * (x - a * y) for cj, x, y in zip(c, self.r0, self.r1))
            if v > 0:
                tot += w * v
        return tot / self.n

    def breakpoints(self):
        out = set()
        for c in self.counts:
            num = sum(cj * x for cj, x in zip(c, self.r0))
            den = sum(cj * y for cj, y in zip(c, self.r1))
            if den > 0:
                out.add(num / den)
        return out


def kRR(k, e, x):
    """k-ary randomized response at e = exp(eps0): the true value with probability e/(e+k-1), each other value 1/(e+k-1)."""
    return tuple(F(e if j == x else 1) / (e + k - 1) for j in range(k))


def reference(e, p, n):
    """The original paper's pair P_b(eps0, p): one draw from Y_1^b, n - 1 draws from Y = (p, p, 1-2p)."""
    s0 = (e * p, p, 1 - e * p - p)
    s1 = (p, e * p, 1 - e * p - p)
    q = (p, p, 1 - 2 * p)
    return Pair(s0, s1, q, n)


def max_excess(true_pair, ref_pair, e):
    """max over a of H_a(true) - H_a(ref), over [1/e, e] (outside it both sides agree), with an argmax."""
    pts = {F(1) / e, F(e)} | {a for a in true_pair.breakpoints() | ref_pair.breakpoints() if F(1) / e <= a <= e}
    best, arg = None, None
    for a in sorted(pts):
        d = true_pair.H(a) - ref_pair.H(a)
        if best is None or d > best:
            best, arg = d, a
    return best, arg


def kary_instance(k, e, n):
    """The instance of the original paper's Theorem 5.3: user 1 holds 0 or 1, the n - 1 others hold 2 (0-based symbols)."""
    return Pair(kRR(k, e, 0), kRR(k, e, 1), kRR(k, e, 2), n)


def fail(msg):
    print("CHECK FAILED:", msg)
    sys.exit(1)


def main():
    print("== The smallest instance: e^eps0 = 2, k = 4, n = 2, a = 8/5")
    e, k, n, a = F(2), 4, 2, F(8, 5)
    t = kary_instance(k, e, n)
    r = reference(e, F(1) / (e + k - 1), n)
    ht, hr = t.H(a), r.H(a)
    print(f"  shuffled 4-RR:            H_8/5 = {ht}")
    print(f"  claimed bound (p = 1/5):  H_8/5 = {hr}")
    if not (ht == F(3, 125) and hr == F(2, 125)):
        fail("expected 3/125 and 2/125")
    r31 = reference(e, F(1) / (e + 1), n)
    print(f"  Theorem 1 bound (p = 1/3): H_8/5 = {r31.H(a)}")
    if not t.H(a) <= r31.H(a):
        fail("the k-RR instance exceeds the bound of Theorem 1")

    print("== The decomposition hypothesis of Lemma 3.5 holds for 4-RR at p* = 1/5 (all components are probability laws)")
    p = F(1, 5)
    R0, R1, R2 = kRR(4, e, 0), kRR(4, e, 1), kRR(4, e, 2)
    Q0 = (F(1), F(0), F(0), F(0))
    Q1 = (F(0), F(1), F(0), F(0))
    rest = tuple((x - e * p * y - p * z) / (1 - p - e * p) for x, y, z in zip(R0, Q0, Q1))
    Q2 = tuple((x - p * y - p * z) / (1 - 2 * p) for x, y, z in zip(R2, Q0, Q1))
    rest1 = tuple((x - p * y - e * p * z) / (1 - p - e * p) for x, y, z in zip(R1, Q0, Q1))
    for name, v in (("Q_1", rest), ("Q_1 (from x_1^1)", rest1), ("Q_2", Q2)):
        if min(v) < 0 or sum(v) != 1:
            fail(f"{name} is not a probability law: {v}")
    if rest != rest1:
        fail("the common component differs between the two inputs")
    print(f"  Q_1 = {tuple(str(x) for x in rest)}, Q_2 = {tuple(str(x) for x in Q2)}")

    print("== Largest excess of shuffled k-RR over the claimed bound P_b(eps0, 1/(e+k-1)), exact, over all a")
    print("   k   e^eps0   n   max_a excess            at a        (float)    below Theorem 1")
    rows = 0
    for k in (3, 4, 5, 6):
        for e in (F(3, 2), F(2), F(3), F(5)):
            for n in (2, 3, 4, 5):
                t = kary_instance(k, e, n)
                ref = reference(e, F(1) / (e + k - 1), n)
                exc, arg = max_excess(t, ref, e)
                ok31, _ = max_excess(t, reference(e, F(1) / (e + 1), n), e)
                if k == 3 and exc != 0:
                    fail(f"k = 3 should give equality, got {exc}")
                if k >= 4 and not exc > 0:
                    fail(f"k = {k}, e = {e}, n = {n}: no excess")
                if ok31 > 0:
                    fail(f"Theorem 1 violated at k = {k}, e = {e}, n = {n}")
                print(f"  {k:2d}  {str(e):>6s}  {n:2d}   {str(exc):>22s}  {str(arg):>10s}  {float(exc):.3e}   yes")
                rows += 1
    print(f"  {rows} rows; k = 3 exact equality everywhere; k >= 4 positive excess everywhere; Theorem 1 never violated")

    print("== A witness of larger excess outside k-RR (Discovery run arm B): e^eps0 = 2, n = 2, three outputs")
    e = F(2)
    s0 = (F(1, 5), F(2, 5), F(2, 5))
    s1 = (F(2, 5), F(1, 5), F(2, 5))
    q = (F(2, 5), F(2, 5), F(1, 5))
    w = Pair(s0, s1, q, 2)
    hw = w.H(F(8, 5))
    hr = reference(e, F(1, 5), 2).H(F(8, 5))
    hb = reference(e, F(1, 3), 2).H(F(8, 5))
    print(f"  H_8/5 = {hw}; claimed bound at p = 1/5: {hr}; Theorem 1 bound: {hb}")
    if not (hw == F(4, 125) and hr == F(2, 125) and hw <= hb):
        fail("arm B witness")
    # its decomposition at p = 1/5: Q_1^0 = delta_2, Q_1^1 = delta_1, Q_1 = delta_3, Q_2 uniform
    p = F(1, 5)
    d1, d2, d3 = (F(1), F(0), F(0)), (F(0), F(1), F(0)), (F(0), F(0), F(1))
    u = (F(1, 3),) * 3
    chk0 = tuple(e * p * x + p * y + (1 - p - e * p) * z for x, y, z in zip(d2, d1, d3))
    chk1 = tuple(p * x + e * p * y + (1 - p - e * p) * z for x, y, z in zip(d2, d1, d3))
    chk2 = tuple(p * x + p * y + (1 - 2 * p) * z for x, y, z in zip(d2, d1, u))
    if not (chk0 == s0 and chk1 == s1 and chk2 == q):
        fail("arm B decomposition")
    print("  its decomposition at p = 1/5 exists, so Lemma 3.5 at p* = 1/5 fails on it")
    print("ALL KARY CHECKS PASSED")


if __name__ == "__main__":
    main()
