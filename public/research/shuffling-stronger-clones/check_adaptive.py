#!/usr/bin/env python3
"""Exact check of Theorem 1 on small adaptive instances, and of the closed form of the reference side (Lemma 3.1).
Standard library only; every number is a Fraction; the random choices are seeded, so the run is reproducible.

An instance: e = e^eps0, n users, an input for each of x_1^0, x_1^1, x_2, ..., x_n (some may coincide), and for every
slot i and every history z_{1:i-1} an eps0-DP randomizer on those inputs with m_i outputs, drawn afresh per history.
The left side H_t(M_0 || M_1) is computed from the definition, summing over all n! orders and all output sequences.
The right side H_t(P_0 || P_1) is computed from the law of the counts (n_0, n_1) and, separately, from the closed form
(1/n) E[(G_1 + ... + G_n)_+].  Both sides are convex and piecewise linear in t, so it suffices to compare them at the
breakpoints of both; both directions (b = 0 against 1 and 1 against 0) are tested.
"""
from fractions import Fraction as F
from itertools import permutations, product
import random
import sys


def rand_dp_randomizer(rng, inputs, m, e):
    """A random eps0-DP randomizer on the given inputs with m outputs, by rejection: integer weights, then normalised."""
    lo = 4 if e < 2 else 2
    while True:
        kind = rng.random()
        base = [F(rng.randint(1, 4)) for _ in range(m)]
        rows = {}
        for x in sorted(set(inputs)):
            if kind < 0.25:
                # two-level style: each entry is a common base times 1 or e
                rows[x] = [b * (e if rng.random() < 0.5 else 1) for b in base]
            else:
                rows[x] = [F(rng.randint(lo, 6)) for _ in range(m)]
        laws = {x: tuple(v / sum(w) for v in w) for x, w in rows.items()}
        ok = True
        for x in laws:
            for y in laws:
                for j in range(m):
                    if laws[x][j] > e * laws[y][j]:
                        ok = False
        if ok:
            return laws


def shuffled_law(n, data, R, outs):
    """Exact law of A_s(data): uniform order pi, z_i drawn from R[i][history][data[pi(i)]]."""
    law = {}
    perms = list(permutations(range(n)))
    w = F(1, len(perms))
    for pi in perms:
        stack = [((), w)]
        for i in range(n):
            nxt = []
            for hist, p in stack:
                lawi = R[i][hist][data[pi[i]]]
                for z in range(outs[i]):
                    if lawi[z] > 0:
                        nxt.append((hist + (z,), p * lawi[z]))
            stack = nxt
        for z, p in stack:
            law[z] = law.get(z, F(0)) + p
    return law


def H(P, Q, t):
    keys = set(P) | set(Q)
    return sum(((P.get(k, F(0)) - t * Q.get(k, F(0))) for k in keys if P.get(k, F(0)) - t * Q.get(k, F(0)) > 0), F(0))


def reference_counts(e, n):
    """The law of (n_0, n_1) for b = 0 and 1: one draw from q_b and n - 1 draws from q = (1, 1, e-1)/(e+1)."""
    q = (F(1) / (e + 1), F(1) / (e + 1), (e - 1) / (e + 1))
    qb = {0: (e / (e + 1), F(1) / (e + 1), F(0)), 1: (F(1) / (e + 1), e / (e + 1), F(0))}
    others = {(0, 0): F(1)}
    for _ in range(n - 1):
        nxt = {}
        for (a, b), p in others.items():
            for s, ps in enumerate(q):
                key = (a + (s == 0), b + (s == 1))
                nxt[key] = nxt.get(key, F(0)) + p * ps
        others = nxt
    laws = {}
    for b in (0, 1):
        L = {}
        for (a, c), p in others.items():
            for s, ps in enumerate(qb[b]):
                if ps == 0:
                    continue
                key = (a + (s == 0), c + (s == 1))
                L[key] = L.get(key, F(0)) + p * ps
        laws[b] = L
    return laws


def closed_form(e, n, t):
    """(1/n) E[(G_1 + ... + G_n)_+], G = e - t, 1 - t e, 0 with probabilities 1, 1, e - 1 over e + 1."""
    vals = [(e - t, F(1) / (e + 1)), (1 - t * e, F(1) / (e + 1)), (F(0), (e - 1) / (e + 1))]
    dist = {F(0): F(1)}
    for _ in range(n):
        nxt = {}
        for s, p in dist.items():
            for v, pv in vals:
                nxt[s + v] = nxt.get(s + v, F(0)) + p * pv
        dist = nxt
    return sum((s * p for s, p in dist.items() if s > 0), F(0)) / n


def breakpoints(P, Q):
    return {P[k] / Q[k] for k in P if k in Q and Q[k] > 0 and P[k] > 0}


def fail(msg):
    print("CHECK FAILED:", msg)
    sys.exit(1)


def main():
    rng = random.Random(20261215)
    # Lemma 3.1: the closed form equals the count-law hockey stick at many t, including t outside [1/e, e]
    lemma_cases = 0
    for e in (F(3, 2), F(2), F(3), F(5)):
        for n in (1, 2, 3, 4, 5):
            ref = reference_counts(e, n)
            ts = sorted(breakpoints(ref[0], ref[1]) | {F(0), F(1, 7), F(1), F(9, 4), F(11)})
            for t in ts:
                if H(ref[0], ref[1], t) != closed_form(e, n, t):
                    fail(f"Lemma 3.1 at e = {e}, n = {n}, t = {t}")
                lemma_cases += 1
    print(f"Lemma 3.1 (closed form of the reference side): {lemma_cases} cases, exact equality")

    configs = [(2, F(2)), (2, F(3)), (2, F(3, 2)), (3, F(2)), (3, F(3)), (3, F(3, 2)), (4, F(3))]
    instances = pairs = 0
    worst = None
    for n, e in configs:
        reps = 60 if n <= 3 else 12
        ref = reference_counts(e, n)
        for _ in range(reps):
            # inputs: 0 and 1 are x_1^0 and x_1^1; the others are drawn from {0, 1, 2, ..., n} so they may coincide
            others = [rng.choice(range(n + 1)) for _ in range(n - 1)]
            inputs = [0, 1] + list(range(2, n + 1))
            outs = [rng.choice((2, 3)) if n <= 3 else 2 for _ in range(n)]
            R = []
            for i in range(n):
                table = {}
                for hist in product(*[range(outs[j]) for j in range(i)]):
                    table[hist] = rand_dp_randomizer(rng, inputs, outs[i], e)
                R.append(table)
            M = {b: shuffled_law(n, [b] + others, R, outs) for b in (0, 1)}
            instances += 1
            for b, c in ((0, 1), (1, 0)):
                ts = {t for t in breakpoints(M[b], M[c]) | breakpoints(ref[b], ref[c]) if F(1) / e <= t <= e}
                for t in ts | {F(1) / e, e, F(1)}:
                    lhs, rhs = H(M[b], M[c], t), H(ref[b], ref[c], t)
                    if lhs > rhs:
                        fail(f"Theorem 1 violated: n = {n}, e = {e}, t = {t}, {lhs} > {rhs}")
                    if F(1) / e < t < e and rhs > 0:
                        ratio = lhs / rhs
                        if worst is None or ratio > worst[0]:
                            worst = (ratio, n, e, t)
                    pairs += 1
    print(f"Theorem 1 on adaptive instances: {instances} instances, {pairs} (direction, t) comparisons, 0 violations")
    print(f"  largest ratio left/right for 1/e < t < e: {float(worst[0]):.4f} (n = {worst[1]}, e = {worst[2]}, t = {worst[3]})")
    print("ALL ADAPTIVE CHECKS PASSED")


if __name__ == "__main__":
    main()
