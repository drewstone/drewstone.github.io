#!/usr/bin/env python3
"""Four agents, nine chores, no EFX allocation: an exhaustive check. Python 3, standard library only.

An allocation gives each chore to one agent. It is EFX when, for all agents i != j, agent i's cost for her own bundle
minus her cheapest chore in it is at most her cost for j's bundle (an empty bundle passes). With all costs positive
this is the usual definition: c_i(X_i - e) <= c_i(X_j) for every chore e in X_i.
"""
from itertools import product

F = [  # cost of chores e1..e9 to agents 1..4; every cost is at most 49
    [1, 43, 49, 2, 10, 13, 22, 27, 33],
    [49, 1, 2, 43, 33, 13, 27, 22, 10],
    [49, 2, 1, 43, 33, 13, 22, 27, 10],
    [2, 43, 49, 1, 10, 13, 27, 22, 33],
]
F0 = [  # the instance as the solver returned it (doubled, its two zero costs replaced by 1)
    [1, 12576, 24738, 36, 4054, 4108, 8144, 8270, 12144],
    [2882, 1, 16, 1630, 1224, 424, 840, 816, 398],
    [3574, 8, 2, 1404, 1064, 372, 718, 736, 352],
    [396438, 15164818, 20565362, 17850, 3786742, 4536268, 8755148, 8041322, 12188802],
]


def is_efx(cost, chores, owner):
    n = len(cost)
    for i in range(n):
        bundle = [0] * n
        for e, j in zip(chores, owner):
            bundle[j] += cost[i][e]
        own = [cost[i][e] for e, j in zip(chores, owner) if j == i]
        if own and any(bundle[i] - min(own) > bundle[j] for j in range(n) if j != i):
            return False
    return True


def count_efx(cost, chores):
    return sum(is_efx(cost, chores, owner) for owner in product(range(len(cost)), repeat=len(chores)))


for name, cost in (('F', F), ('F0', F0)):
    print(f'{name}: EFX allocations among all 4^9 = 262,144: {count_efx(cost, range(9))}')
    print(f'{name}: with chore e1, ..., e9 removed:', [count_efx(cost, [e for e in range(9) if e != r]) for r in range(9)])
