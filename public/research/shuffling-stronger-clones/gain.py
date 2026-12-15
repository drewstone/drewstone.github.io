#!/usr/bin/env python3
"""Table 1: the central epsilon at delta = 1e-6 that each reference pair certifies, for n = 10^4 users.
Standard library only (floating point).

Both pairs have the form (n_0, n_1) = (A + D, C - A + 1 - D) under b = 0 and (A + 1 - D, C - A + D) under b = 1, with
C ~ Bin(n-1, c_prob), A ~ Bin(C, 1/2) and D ~ Ber(e/(e+1)), e = exp(eps0):
    2021 clone pair (Feldman, McMillan, Talwar, FOCS 2021, Theorem 3.2):     c_prob = 1/e
    stronger clone pair (SODA 2023 Theorem 3.1, proved here in Theorem 1):  c_prob = 2/(e+1)
Given C = c, n_0 = k has probability p_0(k) = (e b(k-1) + b(k))/(e+1) and p_1(k) = (b(k-1) + e b(k))/(e+1), b the
Bin(c, 1/2) law, and n_1 = c + 1 - k.  For 1 <= t < e the difference p_0(k) - t p_1(k) is positive exactly when
k/(c-k+1) > r := (t e - 1)/(e - t), that is for k >= k*, so the inner sum is a combination of two binomial tails.
The smallest eps with H_{e^eps}(P_0 || P_1) <= delta (the pair is symmetric) is found by bisection.  C and A are summed
within 14 standard deviations of their means; the neglected mass is far below delta.
"""
import math


def tails(c):
    """(lo, T) with T[j - lo] = P(Bin(c, 1/2) >= j) for j in lo .. hi + 1, on a window around c/2."""
    sd = math.sqrt(c) / 2 + 1
    lo, hi = max(0, int(c / 2 - 14 * sd)), min(c, int(c / 2 + 14 * sd) + 1)
    lc = math.lgamma(c + 1) - c * math.log(2)
    pm = [math.exp(lc - math.lgamma(k + 1) - math.lgamma(c - k + 1)) for k in range(lo, hi + 1)]
    T = [0.0] * (len(pm) + 1)
    for i in range(len(pm) - 1, -1, -1):
        T[i] = T[i + 1] + pm[i]
    return lo, T


def tail(lo, T, j):
    if j < lo:
        return 1.0
    if j - lo >= len(T):
        return 0.0
    return T[j - lo]


def delta(n, e, cprob, t, cache):
    if t >= e:
        return 0.0
    r = (t * e - 1) / (e - t)
    mu, sd = (n - 1) * cprob, math.sqrt((n - 1) * cprob * (1 - cprob)) + 1
    total = 0.0
    for c in range(max(0, int(mu - 14 * sd)), min(n - 1, int(mu + 14 * sd)) + 1):
        lw = (math.lgamma(n) - math.lgamma(c + 1) - math.lgamma(n - c)
              + c * math.log(cprob) + (n - 1 - c) * math.log1p(-cprob))
        if lw < -690:
            continue
        if c not in cache:
            cache[c] = tails(c)
        lo, T = cache[c]
        kstar = math.floor(r * (c + 1) / (1 + r)) + 1
        s = ((e - t) * tail(lo, T, kstar - 1) + (1 - t * e) * tail(lo, T, kstar)) / (e + 1)
        total += math.exp(lw) * max(s, 0.0)
    return total


def eps_at(n, eps0, cprob, target=1e-6):
    e = math.exp(eps0)
    cache = {}
    lo, hi = 0.0, eps0
    for _ in range(40):
        mid = (lo + hi) / 2
        if delta(n, e, cprob, math.exp(mid), cache) > target:
            lo = mid
        else:
            hi = mid
    return hi


def brute(n, e, cprob, t):
    """Direct sum over all (c, k), for the self-test at small n."""
    tot = 0.0
    for c in range(n):
        w = math.comb(n - 1, c) * cprob ** c * (1 - cprob) ** (n - 1 - c)
        b = [math.comb(c, k) / 2 ** c for k in range(c + 1)] + [0.0]
        for k in range(c + 2):
            bk1 = b[k - 1] if k >= 1 else 0.0
            d = ((e * bk1 + b[k]) - t * (bk1 + e * b[k])) / (e + 1)
            tot += w * max(d, 0.0)
    return tot


def main():
    # self-test: the tail formula equals the direct sum at small n
    worst = 0.0
    for n in (5, 17, 60):
        for eps0 in (0.5, 2.0, 4.0):
            e = math.exp(eps0)
            for cprob in (1 / e, 2 / (e + 1)):
                for t in (1.0, 1.3, (1 + e) / 2, e * 0.99):
                    worst = max(worst, abs(delta(n, e, cprob, t, {}) - brute(n, e, cprob, t)))
    print(f"self-test against the direct sum: largest difference {worst:.2e}")
    assert worst < 1e-12
    n = 10_000
    print(f"central eps at delta = 1e-6, n = {n}")
    print(" eps0   2021 clones   stronger clones   ratio")
    for eps0 in (0.5, 1.0, 2.0, 3.0, 4.0, 5.0):
        e = math.exp(eps0)
        old = eps_at(n, eps0, 1 / e)
        new = eps_at(n, eps0, 2 / (e + 1))
        print(f" {eps0:4.1f}   {old:11.4f}   {new:15.4f}   {old / new:5.3f}")
    print("GAIN TABLE DONE")


if __name__ == "__main__":
    main()
