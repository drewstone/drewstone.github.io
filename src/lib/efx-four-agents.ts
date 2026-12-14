// Four agents, nine chores and no EFX allocation: the instance F and the exhaustive check that shows it.
// The same check, for F and for the solver's original form F0, is /research/verify-efx-four-agents.py.

/** Cost of chores e1..e9 to agents 1..4. */
export const costs: readonly (readonly number[])[] = [
  [1, 43, 49, 2, 10, 13, 22, 27, 33],
  [49, 1, 2, 43, 33, 13, 27, 22, 10],
  [49, 2, 1, 43, 33, 13, 22, 27, 10],
  [2, 43, 49, 1, 10, 13, 27, 22, 33],
]

const agents = costs.length

/**
 * Whether the allocation giving chores[k] to agent owner[k] is EFX: for all agents i and j, agent i's cost for her own
 * bundle minus her cheapest chore in it is at most her cost for j's bundle. An empty bundle passes.
 */
function isEfx(chores: readonly number[], owner: readonly number[]): boolean {
  const bundle = new Array<number>(agents)
  for (let i = 0; i < agents; i++) {
    bundle.fill(0)
    let cheapest = Infinity
    for (let k = 0; k < chores.length; k++) {
      const c = costs[i][chores[k]]
      bundle[owner[k]] += c
      if (owner[k] === i && c < cheapest) cheapest = c
    }
    if (cheapest === Infinity) continue
    const reduced = bundle[i] - cheapest
    for (let j = 0; j < agents; j++) if (j !== i && reduced > bundle[j]) return false
  }
  return true
}

/** EFX allocations among all agents^chores.length ways to hand out the given chores. */
export function countEfx(chores: readonly number[]): number {
  const owner = new Array<number>(chores.length).fill(0)
  const total = agents ** chores.length
  let count = 0
  for (let code = 0; code < total; code++) {
    for (let k = 0, c = code; k < chores.length; k++, c = Math.floor(c / agents)) owner[k] = c % agents
    if (isEfx(chores, owner)) count++
  }
  return count
}

export function runFourAgentCheck(): string[] {
  const all = costs[0].map((_, e) => e)
  const removed = all.map((r) => countEfx(all.filter((e) => e !== r)))
  return [
    `EFX allocations of F among all 4^9 = ${(agents ** all.length).toLocaleString('en-US')}: ${countEfx(all)}`,
    `With one chore removed (4^8 = ${(agents ** (all.length - 1)).toLocaleString('en-US')} allocations each):`,
    removed.map((count, r) => `e${r + 1}: ${count}`).join(', '),
  ]
}
