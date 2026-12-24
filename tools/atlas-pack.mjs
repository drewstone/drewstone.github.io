#!/usr/bin/env node
/**
 * Pack the vendored Expert Vocabulary Atlas into static files the site can
 * load without reading the 6 MB atlas.json on first paint.
 */
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const atlasPath = join(root, 'data/atlas/atlas.json')
const outDir = join(root, 'public/atlas-data')

const atlas = JSON.parse(readFileSync(atlasPath, 'utf8'))

function leaves(term) {
  if (!term.children?.length) return 1
  return term.children.reduce((sum, child) => sum + leaves(child), 0)
}

function hashHue(id) {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) % 360
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5))

function hash01(id) {
  return (hashHue(id) % 10000) / 10000
}

function pushTerm(term, x, y, parent, out) {
  const index = out.ids.length
  out.ids.push(term.id)
  out.names.push(term.name)
  out.x.push(x)
  out.y.push(y)
  out.depth.push(term.depth)
  out.parent.push(parent)
  out.kids.push(term.children?.length ?? 0)
  return index
}

function placeCloud(terms, cx, cy, radius, parent, out, heading, depth) {
  const n = terms.length
  if (!n) return
  const weights = terms.map((term) => Math.max(1, leaves(term)))
  const total = weights.reduce((a, b) => a + b, 0)
  const maxWeight = Math.max(...weights)

  if (depth === 1) {
    const start = (hashHue(terms[0].id) / 360) * Math.PI * 2
    let cursor = 0
    terms.forEach((term, i) => {
      const slice = (Math.PI * 2 * weights[i]) / total
      const mid = start + cursor + slice / 2
      const size = Math.sqrt(weights[i] / maxWeight)
      const reach = radius * (0.18 + 0.46 * size)
      const x = cx + Math.cos(mid) * reach
      const y = cy + Math.sin(mid) * reach
      const index = pushTerm(term, x, y, parent, out)
      if (term.children?.length) {
        const cloudR = Math.max(10, radius * (0.16 + 0.34 * size))
        placeCloud(term.children, x, y, cloudR, index, out, mid, depth + 1)
      }
      cursor += slice
    })
    return
  }

  terms.forEach((term, i) => {
    const size = Math.sqrt(weights[i] / maxWeight)
    const t = (i + 0.55) / n
    const r = radius * Math.sqrt(t) * (0.42 + 0.58 * size)
    const angle = heading + i * GOLDEN + (hash01(term.id) - 0.5) * 0.35
    const x = cx + Math.cos(angle) * r
    const y = cy + Math.sin(angle) * r
    const index = pushTerm(term, x, y, parent, out)
    if (term.children?.length) {
      const childR = Math.max(6, radius * (0.28 + 0.34 * size) * Math.sqrt(weights[i] / Math.max(1, total / n)))
      placeCloud(term.children, x, y, childR, index, out, angle, depth + 1)
    }
  })
}

function layoutDomain(domain, cx, cy, radius) {
  const out = { ids: [], names: [], x: [], y: [], depth: [], parent: [], kids: [] }
  placeCloud(domain.terms, cx, cy, radius * 0.92, -1, out, 0, 1)
  let maxR = 1
  for (let i = 0; i < out.x.length; i++) {
    maxR = Math.max(maxR, Math.hypot(out.x[i] - cx, out.y[i] - cy))
  }
  const fit = radius / maxR
  for (let i = 0; i < out.x.length; i++) {
    out.x[i] = Math.round((cx + (out.x[i] - cx) * fit) * 10) / 10
    out.y[i] = Math.round((cy + (out.y[i] - cy) * fit) * 10) / 10
  }
  return { packed: out, radius: Math.round(maxR * fit * 10) / 10 }
}

function tokens(text) {
  return (text.toLowerCase().match(/[a-z]{4,}/g) || []).filter((word) => !STOP.has(word))
}

const STOP = new Set(['that', 'this', 'with', 'from', 'into', 'their', 'about', 'which', 'when', 'what', 'have', 'been', 'were', 'will', 'than', 'then', 'them', 'they', 'also', 'over', 'such', 'only', 'more', 'most', 'some', 'each', 'into'])

function domainVector(domain) {
  const counts = new Map()
  const add = (text, weight) => {
    for (const token of tokens(text)) counts.set(token, (counts.get(token) || 0) + weight)
  }
  add(domain.name, 4)
  add(domain.overview, 2)
  const walk = (term) => {
    add(term.name, 1)
    term.children?.forEach(walk)
  }
  domain.terms.forEach(walk)
  return counts
}

function cosine(a, b) {
  let dot = 0
  let na = 0
  let nb = 0
  for (const value of a.values()) na += value * value
  for (const value of b.values()) nb += value * value
  for (const [key, value] of a) {
    const other = b.get(key)
    if (other) dot += value * other
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0
}

const SHORT_NAMES = {
  'industrial-design': 'Industrial design',
  'ui-color-design': 'UI design',
  'feeds-social': 'Feeds',
  dataviz: 'Data visualization',
  'ai-ux': 'AI product UX',
  'game-feel': 'Game feel',
  'meshes-shaders': '3D meshes',
  aerospace: 'Aerospace',
  'dev-tools': 'Developer tools',
  'drug-discovery': 'Drug discovery',
  'process-chemistry': 'Process chemistry',
  'distributed-reliability': 'Reliability',
  'design-theory': 'Design theory',
  'color-theory': 'Color theory',
  'product-design': 'Product design',
  '3d-characters': '3D characters',
  '3d-animation': '3D animation',
  'motion-ui': 'Motion design',
  'generative-art': 'Generative art',
  manufacturing: 'Manufacturing',
  'chemical-engineering': 'Chemical engineering',
  bioinformatics: 'Bioinformatics',
  biotech: 'Biotech',
  'information-theory': 'Information theory',
  neuroscience: 'Neuroscience',
  consciousness: 'Consciousness',
  rsi: 'Self-improvement',
  geometry: 'Geometry',
  'topology-tda': 'Topology',
  performance: 'Performance',
  'mech-interp-llm': 'LLM interpretability',
  'mech-interp-other': 'Interpretability',
  styles: 'Design styles',
  architecture: 'Architecture',
  lighting: 'Lighting',
  'food-science': 'Food science',
  'agent-skills': 'Agent skills',
  typography: 'Typography',
  'representation-learning': 'Representation learning',
  'distributed-systems': 'Distributed systems',
  'control-theory': 'Control theory',
}

function shortDomainName(domain) {
  return SHORT_NAMES[domain.id] || domain.name.split(',')[0].trim()
}

rmSync(outDir, { recursive: true, force: true })
mkdirSync(join(outDir, 'd'), { recursive: true })
mkdirSync(join(outDir, 'p'), { recursive: true })

const domains = []
const search = []
const vectors = atlas.domains.map(domainVector)

const seeds = atlas.domains.map((domain, i) => {
  const radius = 118 + Math.sqrt(domain.termCount) * 18.5
  const dist = i === 0 ? 0 : 280 + Math.sqrt(i) * 210
  const angle = i * GOLDEN
  return {
    domain,
    radius,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist * 0.88,
  }
})

const sims = seeds.map((_, i) => seeds.map((__, j) => (i === j ? 1 : cosine(vectors[i], vectors[j]))))
const n = seeds.length
const distTarget = Array.from({ length: n }, (_, i) =>
  Array.from({ length: n }, (_, j) => (i === j ? 0 : 1 / (0.08 + sims[i][j]))),
)

// Classical MDS: embed similarity distances, then scale to cluster radii.
const d2 = distTarget.map((row) => row.map((value) => value * value))
const rowMean = d2.map((row) => row.reduce((a, b) => a + b, 0) / n)
const grand = rowMean.reduce((a, b) => a + b, 0) / n
const gram = d2.map((row, i) => row.map((value, j) => -0.5 * (value - rowMean[i] - rowMean[j] + grand)))

function power(axis) {
  let vec = seeds.map((_, i) => Math.sin((i + 1) * (axis + 1.7)))
  for (let k = 0; k < 40; k++) {
    const next = gram.map((row) => row.reduce((sum, value, j) => sum + value * vec[j], 0))
    if (axis === 1) {
      const prev = seeds.map((seed) => seed.x)
      const dot = next.reduce((sum, value, i) => sum + value * prev[i], 0)
      const norm = prev.reduce((sum, value) => sum + value * value, 0) || 1
      for (let i = 0; i < n; i++) next[i] -= (dot / norm) * prev[i]
    }
    const norm = Math.hypot(...next) || 1
    vec = next.map((value) => value / norm)
  }
  return vec
}

const ax = power(0)
seeds.forEach((seed, i) => { seed.x = ax[i] })
const ay = power(1)
seeds.forEach((seed, i) => { seed.y = ay[i] })

const nearest = seeds.map((seed, i) => {
  let best = Infinity
  for (let j = 0; j < n; j++) {
    if (i === j) continue
    best = Math.min(best, Math.hypot(seed.x - seeds[j].x, seed.y - seeds[j].y) || 1)
  }
  return best
}).sort((a, b) => a - b)
const medianNearest = nearest[Math.floor(nearest.length / 2)] || 1
const radii = seeds.map((seed) => seed.radius).sort((a, b) => a - b)
const medianRadius = radii[Math.floor(radii.length / 2)] || 280
const scale = (medianRadius * 2.05) / medianNearest
seeds.forEach((seed) => {
  seed.x *= scale
  seed.y *= scale
})

function separate(gap) {
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = seeds[i]
      const b = seeds[j]
      let dx = b.x - a.x
      let dy = b.y - a.y
      const dist = Math.hypot(dx, dy) || 0.01
      const min = a.radius + b.radius + gap
      if (dist >= min) continue
      const push = (min - dist) / 2
      dx /= dist
      dy /= dist
      a.x -= dx * push
      a.y -= dy * push
      b.x += dx * push
      b.y += dy * push
    }
  }
}

for (let iter = 0; iter < 180; iter++) separate(36)

// Compact the galaxy so clusters fill the overview instead of floating in empty space.
for (let iter = 0; iter < 70; iter++) {
  const cx = seeds.reduce((sum, seed) => sum + seed.x, 0) / n
  const cy = seeds.reduce((sum, seed) => sum + seed.y, 0) / n
  for (const seed of seeds) {
    seed.x += (cx - seed.x) * 0.03
    seed.y += (cy - seed.y) * 0.03
  }
  separate(28)
}
for (let iter = 0; iter < 80; iter++) separate(32)

seeds.forEach(({ domain, radius, x: cx, y: cy }) => {
  const laid = layoutDomain(domain, cx, cy, radius)
  const packed = laid.packed
  const extent = laid.radius
  writeFileSync(join(outDir, 'p', `${domain.id}.json`), JSON.stringify(packed))
  writeFileSync(
    join(outDir, 'd', `${domain.id}.json`),
    JSON.stringify({
      id: domain.id,
      name: domain.name,
      overview: domain.overview,
      refs: domain.refs,
      termCount: domain.termCount,
      maxDepth: domain.maxDepth,
      terms: domain.terms,
    }),
  )
  domains.push({
    id: domain.id,
    name: domain.name,
    overview: domain.overview,
    termCount: domain.termCount,
    maxDepth: domain.maxDepth,
    shortName: shortDomainName(domain),
    x: Math.round(cx * 10) / 10,
    y: Math.round(cy * 10) / 10,
    r: Math.round(extent * 10) / 10,
    hue: hashHue(domain.id),
    roots: domain.terms.map((term) => ({ id: term.id, name: term.name, kids: term.children.length })),
  })
  const walk = (term) => {
    search.push([term.id, term.name])
    term.children?.forEach(walk)
  }
  domain.terms.forEach(walk)
})

writeFileSync(
  join(outDir, 'manifest.json'),
  JSON.stringify({
    version: atlas.version,
    generatedAt: atlas.generatedAt,
    domainCount: atlas.domainCount,
    termCount: atlas.termCount,
    maxDepth: atlas.maxDepth,
    domains,
  }),
)
writeFileSync(join(outDir, 'search.json'), JSON.stringify(search))

const starIds = []
const starBuf = Buffer.alloc(8 + atlas.termCount * 10)
starBuf.writeUInt32LE(0x41544c53, 0)
starBuf.writeUInt32LE(atlas.termCount, 4)
let offset = 8
const domainIndex = new Map(atlas.domains.map((domain, i) => [domain.id, i]))
for (const domain of domains) {
  const packed = JSON.parse(readFileSync(join(outDir, 'p', `${domain.id}.json`), 'utf8'))
  for (let i = 0; i < packed.ids.length; i++) {
    starIds.push(packed.ids[i])
    starBuf.writeFloatLE(packed.x[i], offset)
    starBuf.writeFloatLE(packed.y[i], offset + 4)
    starBuf.writeUInt8(domainIndex.get(domain.id), offset + 8)
    starBuf.writeUInt8(packed.depth[i], offset + 9)
    offset += 10
  }
}
writeFileSync(join(outDir, 'stars.bin'), starBuf)
writeFileSync(join(outDir, 'ids.json'), JSON.stringify(starIds))

console.log(`packed ${atlas.domainCount} domains, ${search.length} terms -> public/atlas-data`)
