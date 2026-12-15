// Shuffled k-ary randomized response against two bounds, in exact fractions: the bound Feldman, McMillan and Talwar
// claimed for it in 2023 (their Theorem 5.2) and the bound of their Theorem 3.1, which holds for every randomizer.
// The same computation, in Python, is /research/shuffling-check-kary.py.
//
// One user holds input 0 or 1, the other n - 1 hold input 2, and every user applies k-ary randomized response with
// e^eps0 = theta. With q the report law of input 2 and r_b = R(b)/q, the shuffled reports have likelihood
// (1/n) sum_i r_b(y_i) against q^n, so the hockey-stick divergence of order a is
//     H_a = (1/n) sum over count vectors c ~ Mult(n, q) of Mult(c) * (sum_j c_j (r_0 - a r_1)(j))^+ .
// Each curve a -> H_a is convex and piecewise linear, with breakpoints at the ratios sum c r_0 / sum c r_1.

/** An exact fraction with a positive denominator, in lowest terms. */
export interface Frac {
  readonly n: bigint
  readonly d: bigint
}

const gcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a
  b = b < 0n ? -b : b
  while (b) [a, b] = [b, a % b]
  return a
}

export const frac = (n: bigint | number, d: bigint | number = 1n): Frac => {
  let nn = BigInt(n)
  let dd = BigInt(d)
  if (dd === 0n) throw new Error('zero denominator')
  if (dd < 0n) [nn, dd] = [-nn, -dd]
  const g = gcd(nn, dd) || 1n
  return { n: nn / g, d: dd / g }
}

const ZERO = frac(0)
const ONE = frac(1)
const add = (x: Frac, y: Frac) => frac(x.n * y.d + y.n * x.d, x.d * y.d)
const sub = (x: Frac, y: Frac) => frac(x.n * y.d - y.n * x.d, x.d * y.d)
const mul = (x: Frac, y: Frac) => frac(x.n * y.n, x.d * y.d)
const div = (x: Frac, y: Frac) => frac(x.n * y.d, x.d * y.n)
const cmp = (x: Frac, y: Frac) => {
  const s = x.n * y.d - y.n * x.d
  return s > 0n ? 1 : s < 0n ? -1 : 0
}
export const toNumber = (x: Frac) => Number(x.n) / Number(x.d)
export const show = (x: Frac) => (x.d === 1n ? `${x.n}` : `${x.n}/${x.d}`)
const key = (x: Frac) => `${x.n}/${x.d}`

/** All count vectors of n draws over k categories, with their exact probabilities under q. */
function countLaw(n: number, q: readonly Frac[]): { c: number[]; w: Frac }[] {
  let law: { c: number[]; w: Frac }[] = [{ c: q.map(() => 0), w: ONE }]
  for (let step = 0; step < n; step++) {
    const next = new Map<string, { c: number[]; w: Frac }>()
    for (const { c, w } of law)
      q.forEach((p, j) => {
        if (p.n === 0n) return
        const d = [...c]
        d[j]++
        const id = d.join(',')
        const prev = next.get(id)
        next.set(id, { c: d, w: prev ? add(prev.w, mul(w, p)) : mul(w, p) })
      })
    law = [...next.values()]
  }
  return law
}

/** The pair of shuffled laws for one special user (laws s0, s1) and n - 1 i.i.d. others (law q, full support). */
export class Pair {
  private readonly r0: Frac[]
  private readonly r1: Frac[]
  private readonly law: { c: number[]; w: Frac }[]
  constructor(
    s0: readonly Frac[],
    s1: readonly Frac[],
    q: readonly Frac[],
    private readonly users: number,
  ) {
    this.r0 = s0.map((x, j) => div(x, q[j]))
    this.r1 = s1.map((x, j) => div(x, q[j]))
    this.law = countLaw(users, q)
  }
  /** H_a(P_0 || P_1), exactly. */
  H(a: Frac): Frac {
    let total = ZERO
    for (const { c, w } of this.law) {
      let v = ZERO
      c.forEach((cj, j) => {
        if (cj) v = add(v, mul(frac(cj), sub(this.r0[j], mul(a, this.r1[j]))))
      })
      if (v.n > 0n) total = add(total, mul(w, v))
    }
    return div(total, frac(this.users))
  }
  /** The breakpoints of a -> H_a. */
  breakpoints(): Frac[] {
    const out = new Map<string, Frac>()
    for (const { c } of this.law) {
      let num = ZERO
      let den = ZERO
      c.forEach((cj, j) => {
        num = add(num, mul(frac(cj), this.r0[j]))
        den = add(den, mul(frac(cj), this.r1[j]))
      })
      if (den.n > 0n) {
        const b = div(num, den)
        out.set(key(b), b)
      }
    }
    return [...out.values()]
  }
}

/** k-ary randomized response at e^eps0 = theta, on input x in 0..k-1. */
export const kRR = (k: number, theta: Frac, x: number): Frac[] =>
  Array.from({ length: k }, (_, j) => div(j === x ? theta : ONE, add(theta, frac(k - 1))))

/** The original paper's pair P_b(eps0, p): one draw from (theta p, p, 1-theta p-p) or (p, theta p, ...), n-1 from (p, p, 1-2p). */
export function referencePair(theta: Frac, p: Frac, n: number): Pair {
  const rest = sub(ONE, add(mul(theta, p), p))
  return new Pair([mul(theta, p), p, rest], [p, mul(theta, p), rest], [p, p, sub(ONE, add(p, p))], n)
}

export interface KaryResult {
  k: number
  theta: Frac
  n: number
  /** The largest H_a(shuffled k-RR) - H_a(claimed bound), and where it is attained. */
  excess: Frac
  at: Frac
  truth: Frac
  claimed: Frac
  theorem: Frac
  /** The excess curve on [1, theta], exact at every breakpoint of either curve (piecewise linear between them). */
  curve: { a: number; excess: number }[]
}

export function compareKary(k: number, theta: Frac, n: number): KaryResult {
  const truth = new Pair(kRR(k, theta, 0), kRR(k, theta, 1), kRR(k, theta, 2), n)
  const claimed = referencePair(theta, div(ONE, add(theta, frac(k - 1))), n)
  const theorem = referencePair(theta, div(ONE, add(theta, ONE)), n)
  const points = new Map<string, Frac>([
    [key(ONE), ONE],
    [key(theta), theta],
  ])
  for (const b of [...truth.breakpoints(), ...claimed.breakpoints()])
    if (cmp(b, ONE) >= 0 && cmp(b, theta) <= 0) points.set(key(b), b)
  const sorted = [...points.values()].sort(cmp)
  let best = { excess: frac(-1), at: ONE }
  const curve: { a: number; excess: number }[] = []
  for (const a of sorted) {
    const d = sub(truth.H(a), claimed.H(a))
    curve.push({ a: toNumber(a), excess: toNumber(d) })
    if (cmp(d, best.excess) > 0) best = { excess: d, at: a }
  }
  return {
    k,
    theta,
    n,
    excess: best.excess,
    at: best.at,
    truth: truth.H(best.at),
    claimed: claimed.H(best.at),
    theorem: theorem.H(best.at),
    curve,
  }
}

export const thetas: readonly { label: string; value: Frac }[] = [
  { label: '3/2', value: frac(3, 2) },
  { label: '2', value: frac(2) },
  { label: '3', value: frac(3) },
  { label: '5', value: frac(5) },
]

/** The excess curve as an SVG plot (classes styled by the component): above the zero line, the shuffled k-RR is less
 * private than the claimed bound says. Exact between breakpoints, since both curves are piecewise linear. */
export function excessSvg(r: KaryResult): string {
  const W = 640
  const H = 230
  const m = { l: 58, r: 16, t: 14, b: 42 }
  const a0 = 1
  const a1 = toNumber(r.theta)
  const ys = r.curve.map((p) => p.excess)
  const top = Math.max(...ys, 0)
  const bottom = Math.min(...ys, 0)
  const span = top - bottom || 1e-3
  const yMax = top + 0.12 * span
  const yMin = bottom - 0.06 * span
  const x = (a: number) => m.l + ((a - a0) / (a1 - a0)) * (W - m.l - m.r)
  const y = (v: number) => m.t + ((yMax - v) / (yMax - yMin)) * (H - m.t - m.b)
  const line = r.curve.map((p) => `${x(p.a).toFixed(1)},${y(p.excess).toFixed(1)}`).join(' ')
  // the positive part, closed along the zero line; crossings are interpolated exactly on each linear piece
  const pos: string[] = []
  for (let i = 0; i < r.curve.length; i++) {
    const p = r.curve[i]
    if (i > 0) {
      const q = r.curve[i - 1]
      if ((q.excess > 0) !== (p.excess > 0) && q.excess !== p.excess) {
        const a = q.a + ((0 - q.excess) * (p.a - q.a)) / (p.excess - q.excess)
        pos.push(`${x(a).toFixed(1)},${y(0).toFixed(1)}`)
      }
    }
    pos.push(`${x(p.a).toFixed(1)},${y(Math.max(p.excess, 0)).toFixed(1)}`)
  }
  const area = `${x(a0).toFixed(1)},${y(0).toFixed(1)} ${pos.join(' ')} ${x(a1).toFixed(1)},${y(0).toFixed(1)}`
  const ticks = [0, top > 0 ? top : null, bottom < 0 ? bottom : null].filter((v): v is number => v !== null)
  const fmt = (v: number) => (v === 0 ? '0' : v.toFixed(Math.abs(v) < 0.01 ? 4 : 3))
  const star = r.excess.n > 0n ? `<circle class="kc-star" cx="${x(toNumber(r.at)).toFixed(1)}" cy="${y(toNumber(r.excess)).toFixed(1)}" r="4"/>` +
    `<text class="kc-note" x="${x(toNumber(r.at)).toFixed(1)}" y="${(y(toNumber(r.excess)) - 9).toFixed(1)}" text-anchor="middle">a = ${show(r.at)}</text>` : ''
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Excess of the shuffled ${r.k}-ary randomized response over the claimed bound, for orders a from 1 to ${show(r.theta)}">
<polygon class="kc-area" points="${area}"/>
<line class="kc-zero" x1="${m.l}" x2="${W - m.r}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}"/>
<polyline class="kc-line" points="${line}"/>
${star}
${ticks.map((v) => `<text class="kc-tick" x="${m.l - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${fmt(v)}</text>`).join('')}
<text class="kc-tick" x="${x(a0)}" y="${H - m.b + 16}" text-anchor="middle">1</text>
<text class="kc-tick" x="${x(a1)}" y="${H - m.b + 16}" text-anchor="end">${show(r.theta)}</text>
<text class="kc-axis" x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle">order a of the hockey-stick divergence</text>
</svg>`
}

/** One line of plain text for the result, as the page states it. */
export function summary(r: KaryResult): string[] {
  if (r.excess.n <= 0n)
    return [
      `No excess: for k = ${r.k}, e^ε0 = ${show(r.theta)}, n = ${r.n} the claimed bound holds at every order a.`,
      r.k === 3 ? 'For k = 3 the merged experiment is the true one, so the bound holds with equality.' : '',
    ].filter(Boolean)
  return [
    `Largest excess ${show(r.excess)} (${toNumber(r.excess).toExponential(3)}) at a = ${show(r.at)}.`,
    `Shuffled ${r.k}-ary randomized response: H = ${show(r.truth)}`,
    `The bound the paper claimed (p = 1/(e^ε0 + ${r.k - 1})): ${show(r.claimed)}`,
    `The bound of Theorem 3.1, now proved for every randomizer: ${show(r.theorem)}`,
  ]
}
