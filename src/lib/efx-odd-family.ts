// The odd family O(a) at the post's example costs: n = 2a + 1 agents (a of type X, a + 1 of type Y) and 4a + 3 chores.
// Costs in the order (D, B, C, A): (3, 2, 4a + 9, 2a + 4) to X and (3a + 11, 3a + 18, 3, 3a + 7) to Y.

export type Kind = 'A' | 'D' | 'B' | 'C'
export type Side = 'x' | 'y'

export interface OddFamily {
  a: number
  n: number
  chores: number
  copies: Record<Kind, number>
  cost: Record<Side, Record<Kind, number>>
  params: { p: number; q: number; h: number; L: number; g: number; hp: number; u: number; v: number }
  conditions: { id: string; text: string; holds: boolean }[]
}

export function oddFamily(a: number): OddFamily {
  const q = 2, p = 3, h = 2 * a + 4, L = 4 * a + 9, g = 3, hp = 3 * a + 7, u = 4, v = 11
  const s = p + a * q
  const conditions = [
    { id: 'O1', text: `0 < q = ${q} < p = ${p}`, holds: 0 < q && q < p },
    { id: 'O2', text: `p + aq = ${s} < h = ${h}`, holds: s < h },
    { id: 'O3', text: `2h = ${2 * h} < L = ${L} < 2h + q = ${2 * h + q}`, holds: 2 * h < L && L < 2 * h + q },
    { id: 'O4', text: `(a + 2)g = ${(a + 2) * g} < h′ = ${hp}`, holds: (a + 2) * g < hp },
    { id: 'O5', text: `g = ${g} < u = ${u} < 2g = ${2 * g}`, holds: g < u && u < 2 * g },
    { id: 'O6', text: `u + 2g = ${u + 2 * g} < v = ${v} < (a + 1)g = ${(a + 1) * g}`, holds: u + 2 * g < v && v < (a + 1) * g },
  ]
  return {
    a,
    n: 2 * a + 1,
    chores: 4 * a + 3,
    copies: { A: 2 * a, D: 1, B: a, C: a + 2 },
    cost: {
      x: { D: p, B: q, C: L, A: h },
      y: { D: hp + u, B: hp + v, C: g, A: hp },
    },
    params: { p, q, h, L, g, hp, u, v },
    conditions,
  }
}
