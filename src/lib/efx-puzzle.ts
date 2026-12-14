// The "try it yourself" puzzle for the four-agent instance F: evaluate one allocation, and survey all 4^9 of them.
// Pure functions over the cost table in efx-four-agents.ts, so the page and the test share one definition of envy.
import { costs } from './efx-four-agents'

export const agentCount = costs.length
export const choreCount = costs[0].length

/** One agent's view of an allocation. Costs are hers: seen[j] is what agent j's bundle would cost her. */
export interface AgentView {
  agent: number
  /** Chores she holds, in index order. */
  bundle: number[]
  /** c_i(X_i). */
  cost: number
  /** Her cheapest chore in her bundle, or -1 when it is empty. */
  cheapest: number
  /** r_i(X_i): her cost after dropping her cheapest chore; 0 for an empty bundle. */
  reduced: number
  /** c_i(X_j) for every agent j, including herself. */
  seen: number[]
  /** The agents j she envies even after dropping a chore: reduced > seen[j]. */
  envies: number[]
}

/** Evaluate the allocation that gives chore k to agent owner[k]. */
export function evaluate(owner: readonly number[]): AgentView[] {
  return costs.map((row, i) => {
    const seen = new Array<number>(agentCount).fill(0)
    const bundle: number[] = []
    let cheapest = -1
    owner.forEach((j, k) => {
      seen[j] += row[k]
      if (j !== i) return
      bundle.push(k)
      if (cheapest < 0 || row[k] < row[cheapest]) cheapest = k
    })
    const reduced = cheapest < 0 ? 0 : seen[i] - row[cheapest]
    const envies = seen.flatMap((c, j) => (j !== i && reduced > c ? [j] : []))
    return { agent: i, bundle, cost: seen[i], cheapest, reduced, seen, envies }
  })
}

/** Ordered pairs (i, j) where i envies j even after dropping her cheapest chore. 0 means EFX. */
export function envyPairs(views: readonly AgentView[]): number {
  return views.reduce((n, v) => n + v.envies.length, 0)
}

/** How far the allocation is from EFX: the sum, over envy pairs, of reduced cost minus the envied bundle's cost. */
export function shortfall(views: readonly AgentView[]): number {
  return views.reduce((s, v) => s + v.envies.reduce((t, j) => t + v.reduced - v.seen[j], 0), 0)
}

export interface Survey {
  /** agentCount ** choreCount. */
  total: number
  /** Allocations with no envy pair: the EFX allocations. 0 for F. */
  efx: number
  /** histogram[k] = allocations with exactly k envy pairs, for k = 0 .. agentCount (agentCount − 1). */
  histogram: number[]
  /** An allocation with the fewest envy pairs, and among those the smallest shortfall. */
  closest: number[]
  closestPairs: number
  closestShortfall: number
  /** Allocations that share the fewest envy pairs. */
  closestCount: number
}

/** Enumerate every allocation of F once, without allocating per allocation. */
export function survey(): Survey {
  const total = agentCount ** choreCount
  const histogram = new Array<number>(agentCount * (agentCount - 1) + 1).fill(0)
  const owner = new Array<number>(choreCount).fill(0)
  const seen = new Array<number>(agentCount).fill(0)
  let best = { pairs: Infinity, shortfall: Infinity, code: 0, count: 0 }
  for (let code = 0; code < total; code++) {
    for (let k = 0, c = code; k < choreCount; k++, c = Math.floor(c / agentCount)) owner[k] = c % agentCount
    let pairs = 0
    let short = 0
    for (let i = 0; i < agentCount; i++) {
      seen.fill(0)
      let cheapest = Infinity
      const row = costs[i]
      for (let k = 0; k < choreCount; k++) {
        seen[owner[k]] += row[k]
        if (owner[k] === i && row[k] < cheapest) cheapest = row[k]
      }
      if (cheapest === Infinity) continue
      const reduced = seen[i] - cheapest
      for (let j = 0; j < agentCount; j++) {
        if (j !== i && reduced > seen[j]) {
          pairs++
          short += reduced - seen[j]
        }
      }
    }
    histogram[pairs]++
    if (pairs < best.pairs) best = { pairs, shortfall: short, code, count: 1 }
    else if (pairs === best.pairs) {
      best.count++
      if (short < best.shortfall) best = { ...best, shortfall: short, code }
    }
  }
  return {
    total,
    efx: histogram[0],
    histogram,
    closest: decode(best.code),
    closestPairs: best.pairs,
    closestShortfall: best.shortfall,
    closestCount: best.count,
  }
}

/** The allocation numbered code, chore k going to digit k of code in base agentCount. */
export function decode(code: number): number[] {
  return Array.from({ length: choreCount }, (_, k) => Math.floor(code / agentCount ** k) % agentCount)
}

/** The inverse of decode, used to count distinct allocations a reader has tried. */
export function encode(owner: readonly number[]): number {
  return owner.reduce((code, j, k) => code + j * agentCount ** k, 0)
}

/** The opening allocation: each chore to the agent who finds it cheapest, ties to the earlier agent. */
export function cheapestOwner(): number[] {
  return costs[0].map((_, k) => {
    let who = 0
    for (let i = 1; i < agentCount; i++) if (costs[i][k] < costs[who][k]) who = i
    return who
  })
}
