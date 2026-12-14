// Run with `pnpm exec tsx --test src/lib/efx-puzzle.test.ts`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countEfx } from './efx-four-agents'
import { cheapestOwner, decode, encode, envyPairs, evaluate, shortfall, survey } from './efx-puzzle'

const result = survey()

test('F has no EFX allocation among all 4^9', (t) => {
  t.diagnostic(JSON.stringify({ ...result, closest: result.closest.join('') }))
  assert.equal(result.total, 262_144)
  assert.equal(result.efx, 0)
  assert.equal(countEfx([0, 1, 2, 3, 4, 5, 6, 7, 8]), 0)
  assert.equal(
    result.histogram.reduce((a, b) => a + b, 0),
    result.total,
  )
})

test('the per-allocation evaluator agrees with the survey', () => {
  const tally = new Array<number>(result.histogram.length).fill(0)
  for (let code = 0; code < result.total; code += 97) tally[envyPairs(evaluate(decode(code)))]++
  assert.equal(tally[0], 0)
  const closest = evaluate(result.closest)
  assert.equal(envyPairs(closest), result.closestPairs)
  assert.equal(shortfall(closest), result.closestShortfall)
  assert.ok(result.closestPairs > 0)
  assert.ok(result.closestCount >= 1)
})

test('EFX definition on a hand-checked allocation', () => {
  // Agent 1 holds every chore: her reduced cost 199 exceeds the empty bundles (0), and nobody else envies.
  const views = evaluate(new Array(9).fill(0))
  assert.equal(views[0].cost, 200)
  assert.equal(views[0].reduced, 199)
  assert.deepEqual(views[0].envies, [1, 2, 3])
  assert.deepEqual(views[1].envies, [])
  assert.equal(envyPairs(views), 3)
})

test('encode inverts decode and the opening allocation is valid', () => {
  for (const code of [0, 1, 4095, 262_143]) assert.equal(encode(decode(code)), code)
  assert.deepEqual(cheapestOwner(), [0, 1, 2, 3, 0, 0, 0, 1, 1])
})
