// Run with `pnpm exec tsx --test tools/og-render.test.ts`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cardTitle, coverVersion, DESIGN_VERSION, type OgInput } from './og-render'

const NBSP = ' '

test('a short math expression wraps as one unit', () => {
  const title = cardTitle('Six or more people can always split 2n chores fairly, but not always 2n + 1')
  assert.ok(title.includes(`2n${NBSP}+${NBSP}1`))
  assert.ok(cardTitle('Exact maximum periods of binary orientable sequences, n = 8 to 17').includes(`n${NBSP}=${NBSP}8`))
  assert.ok(cardTitle('Bounds where x ≤ 2k and y ≥ k − 1 hold').includes(`k${NBSP}−${NBSP}1`))
  // Long words around an operator are prose, not an expression.
  assert.ok(!cardTitle('Search = exploration plus selection pressure').includes(`Search${NBSP}=`))
})

test('the last line never holds one stranded word', () => {
  assert.ok(cardTitle('A family refuting Linden–Winter Conjecture 6').endsWith(`Conjecture${NBSP}6`))
  assert.ok(cardTitle('Six or more people can always split 2n chores fairly, but not always 2n + 1')
    .endsWith(`always${NBSP}2n${NBSP}+${NBSP}1`))
  // A tail too wide to hold together, or a two-word title, keeps its ordinary spaces.
  assert.equal(cardTitle('Adversarial Validation of Security Findings'), 'Adversarial Validation of Security Findings')
  assert.equal(cardTitle('Drew Stone'), 'Drew Stone')
})

test('a card URL changes when anything drawn on the card changes', () => {
  const base: OgInput = { title: 'Six or more people can always split 2n chores fairly', section: 'Fair division', art: 'text' }
  const version = coverVersion(base)
  assert.match(version, new RegExp(`^${DESIGN_VERSION}-[0-9a-f]{8}$`))
  assert.equal(coverVersion({ ...base }), version)
  const changes: OgInput[] = [
    { ...base, title: `${base.title}, but not always 2n + 1` },
    { ...base, section: 'Combinatorics' },
    { ...base, art: 'search' },
    { ...base, original: true },
    { ...base, figure: '/images/software-3.svg' },
  ]
  for (const changed of changes) assert.notEqual(coverVersion(changed), version, JSON.stringify(changed))
})
