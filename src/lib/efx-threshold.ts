// What was known about EFX allocations of additive chores, for n = 3..10 agents and m chores, before and after 14 December 2026.
// Every number comes from the post efx-chores-threshold.mdx: its table, its references and its results.
// A failure at m extends to every larger m (the post's half-cost-chore argument), so each row is one interval per status.

export type Status = 'exists' | 'unknown' | 'fails'
export type Era = 'before' | 'after'

export interface Knowledge {
  /** Every instance with at most this many chores has an EFX allocation. */
  existsUpTo: number
  /** Some instance with this many chores has none; null when no failure is known for this n. */
  failsFrom: number | null
  /** Where the existence bound comes from. */
  existsBy: string
  /** Where the failure comes from. */
  failsBy: string
}

export const agentsShown = [3, 4, 5, 6, 7, 8, 9, 10] as const
export const choresShown = 32

const heTao = (n: number) => n + 1 + 4 * Math.ceil(n / 2)

/** The family that gives 2n + 1 chores for n >= 6: O(a) for n = 2a + 1, E(a) for n = 2a. */
const family = (n: number) => (n % 2 ? `the odd family O(${(n - 1) / 2})` : `the even family E(${n / 2})`)

export function knowledge(n: number, era: Era): Knowledge {
  if (n === 3)
    return {
      existsUpTo: 8,
      failsFrom: null,
      existsBy: 'Zhang, by a solver [4]',
      failsBy: 'no three-agent instance without an EFX allocation is known',
    }
  const kms = 'Kobayashi, Mahara and Sakamoto, m ≤ 2n [1]'
  if (era === 'before')
    return n === 4
      ? { existsUpTo: 8, failsFrom: 10, existsBy: kms, failsBy: 'the ten-chore instance of Qin, Fang, Li, Liu and Chen [3]' }
      : { existsUpTo: 2 * n, failsFrom: heTao(n), existsBy: kms, failsBy: `He and Tao's instance, n + 1 + 4⌈n/2⌉ = ${heTao(n)} chores [2]` }
  if (n === 4) return { existsUpTo: 8, failsFrom: 9, existsBy: kms, failsBy: 'the nine-chore instance F on this page' }
  if (n === 5) return { existsUpTo: 10, failsFrom: 12, existsBy: kms, failsBy: 'a twelve-chore instance of the 2n + 2 family' }
  return { existsUpTo: 2 * n, failsFrom: 2 * n + 1, existsBy: kms, failsBy: family(n) }
}

export function status(n: number, m: number, era: Era): Status {
  const k = knowledge(n, era)
  if (m <= k.existsUpTo) return 'exists'
  if (k.failsFrom !== null && m >= k.failsFrom) return 'fails'
  return 'unknown'
}

/** m*(n) as the post states it: the largest m that guarantees an EFX allocation. */
export function thresholdLabel(n: number, era: Era): string {
  const k = knowledge(n, era)
  if (k.failsFrom === null) return `≥ ${k.existsUpTo}`
  const hi = k.failsFrom - 1
  if (hi === k.existsUpTo) return String(hi)
  if (hi === k.existsUpTo + 1) return `${k.existsUpTo} or ${hi}`
  return `${k.existsUpTo} to ${hi}`
}

/** Pairs (n, m) with 4 ≤ n ≤ 10 and m ≤ choresShown whose status was unknown; n = 3 is unknown above 8 forever. */
export function unknownCount(era: Era): number {
  let count = 0
  for (const n of agentsShown) {
    if (n === 3) continue
    for (let m = 1; m <= choresShown; m++) if (status(n, m, era) === 'unknown') count++
  }
  return count
}

/** One sentence about a cell, for the readout under the figure. */
export function describe(n: number, m: number): string {
  const was = status(n, m, 'before')
  const now = status(n, m, 'after')
  const word = { exists: 'an EFX allocation always exists', unknown: 'unknown', fails: 'some instance has no EFX allocation' }
  const why = (era: Era, s: Status) => {
    const k = knowledge(n, era)
    return s === 'exists' ? k.existsBy : s === 'fails' ? k.failsBy : ''
  }
  const head = `n = ${n}, m = ${m}: `
  if (was === now) return `${head}${word[now]}${why('before', now) ? `, by ${why('before', now)}` : ''}; unchanged on 14 December.`
  return `${head}${word[was]} before 14 December; now ${word[now]}, by ${why('after', now)}.`
}
