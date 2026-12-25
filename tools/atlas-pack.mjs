#!/usr/bin/env node
/**
 * Pack the vendored Expert Vocabulary Atlas into static files the site can
 * load without reading the 23 MB atlas.json on first paint.
 */
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FAMILIES, familyFor } from '../src/lib/atlas-families.mjs'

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
  'zk-applied-crypto': 'ZK proofs',
  'gpu-ai-compute': 'GPU compute',
  'rl-post-training': 'RL post-training',
  'llm-agent-evals': 'Agent evals',
  'agent-sandboxes': 'Agent sandboxes',
  'compilers-ml-compilers': 'Compilers',
  'automated-scientific-discovery': 'Scientific discovery',
  'materials-science': 'Materials',
  'semiconductor-fab': 'Semiconductors',
  'synthetic-biology': 'Synthetic biology',
  'clinical-trials': 'Clinical trials',
  'energy-batteries': 'Energy',
  'sound-audio-design': 'Sound design',
  'cinematography-photography': 'Cinematography',
  'probability-statistics': 'Probability',
  optimization: 'Optimization',
  'linear-algebra-numerical': 'Linear algebra',
  'quantum-computing': 'Quantum',
  'statistical-mechanics-complex-systems': 'Complex systems',
  'category-type-theory': 'Type theory',
  'physics-simulation-graphics': 'Physics sim',
  'e1-painting': 'Painting',
  'e10-djing': 'DJing',
  'e11-genres-jazz-popular': 'Jazz',
  'e12-litigation-trial-advocacy': 'Litigation',
  'e13-contracts-transactions': 'Contracts',
  'e14-legal-reasoning-research': 'Legal research',
  'e15-tax-law-planning': 'Tax law',
  'e16-criminal-procedure': 'Criminal procedure',
  'e19-legal-style': 'Legal style',
  'e2-drawing': 'Drawing',
  'e20-appellate-advocacy': 'Appellate advocacy',
  'e21-tax-procedure': 'Tax procedure',
  'e23-estate-gift-tax-planning': 'Estate planning',
  'e24-oil-painting-practice': 'Oil painting',
  'e25-fresco-painting': 'Fresco',
  'e26-pen-drawing': 'Pen drawing',
  'e29-woodblock-printing': 'Wood-block printing',
  'e3-photography': 'Photography',
  'e30-etching': 'Etching',
  'e31-lithography': 'Lithography',
  'e32-potters-craft': 'Pottery',
  'e34-underglaze-decoration': 'Underglaze',
  'e35-wood-carving': 'Wood carving',
  'e37-artists-techniques': 'Artists techniques',
  'e38-silver-printing': 'Silver printing',
  'e39-photographic-processes': 'Photo processes',
  'e4-film-directing-editing': 'Film directing',
  'e40-naturalistic-photography': 'Naturalistic photo',
  'e41-writing-illuminating-lettering': 'Lettering',
  'e42-embroidery-tapestry': 'Embroidery',
  'e43-batik-pattern-dyeing': 'Batik dyeing',
  'e44-batik-lessons': 'Batik',
  'e45-jacquard-weaving': 'Jacquard weaving',
  'e46-cotton-weaving': 'Cotton weaving',
  'e47-bookbinding-care': 'Bookbinding',
  'e48-art-of-bookbinding': 'Book finishing',
  'e49-practical-bookbinding': 'Library binding',
  'e5-screenwriting': 'Screenwriting',
  'e50-art-in-needlework': 'Embroidery stitches',
  'e51-wood-engraving': 'Wood engraving',
  'e53-elements-of-drawing': 'Drawing principles',
  'e54-studio-field-photography': 'Studio photography',
  'e55-perspective': 'Perspective',
  'e56-needlework-encyclopedia': 'Needlework',
  'e6-vfx-compositing': 'VFX compositing',
  'e7-simulation-world-models': 'World models',
  'e8-music-theory-harmony': 'Music theory',
  'e9-orchestration-instruments': 'Orchestration',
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
const missingFamily = atlas.domains.filter((domain) => !familyFor(domain.id)).map((domain) => domain.id)
if (missingFamily.length) {
  throw new Error(`Atlas domains missing a family: ${missingFamily.join(', ')}`)
}

const seeds = atlas.domains.map((domain) => {
  const family = familyFor(domain.id)
  return {
    domain,
    family: family.id,
    radius: 26 + Math.sqrt(Math.max(domain.termCount, 4)) * 8.4,
    x: 0,
    y: 0,
  }
})
const n = seeds.length

function separate(list, gap) {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]
      const b = list[j]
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

const familySeeds = FAMILIES.map((family, i) => {
  const members = seeds.filter((seed) => seed.family === family.id)
  const area = members.reduce((sum, seed) => sum + seed.radius * seed.radius, 0)
  return {
    family,
    members,
    radius: Math.sqrt(area) * 1.08 + 48,
    x: Math.cos(i * GOLDEN) * (420 + i * 36),
    y: Math.sin(i * GOLDEN) * (420 + i * 36) * 0.9,
  }
})

for (const group of familySeeds) {
  group.members.forEach((seed, i) => {
    const angle = i * GOLDEN + hash01(seed.domain.id) * 0.4
    const dist = 28 + Math.sqrt(i + 0.4) * (seed.radius * 1.15)
    seed.x = group.x + Math.cos(angle) * dist
    seed.y = group.y + Math.sin(angle) * dist
  })
  for (let iter = 0; iter < 90; iter++) separate(group.members, 16)
  const cx = group.members.reduce((sum, seed) => sum + seed.x, 0) / group.members.length
  const cy = group.members.reduce((sum, seed) => sum + seed.y, 0) / group.members.length
  group.x = cx
  group.y = cy
  group.radius = Math.max(...group.members.map((seed) => Math.hypot(seed.x - cx, seed.y - cy) + seed.radius)) + 18
}

for (let iter = 0; iter < 180; iter++) separate(familySeeds, 36)
for (let iter = 0; iter < 80; iter++) {
  const cx = familySeeds.reduce((sum, group) => sum + group.x, 0) / familySeeds.length
  const cy = familySeeds.reduce((sum, group) => sum + group.y, 0) / familySeeds.length
  for (const group of familySeeds) {
    const dx = (cx - group.x) * 0.045
    const dy = (cy - group.y) * 0.045
    group.x += dx
    group.y += dy
    for (const seed of group.members) {
      seed.x += dx
      seed.y += dy
    }
  }
  separate(familySeeds, 28)
}
for (const group of familySeeds) {
  const dx = group.x - group.members.reduce((sum, seed) => sum + seed.x, 0) / group.members.length
  const dy = group.y - group.members.reduce((sum, seed) => sum + seed.y, 0) / group.members.length
  for (const seed of group.members) {
    seed.x += dx
    seed.y += dy
  }
}
for (let iter = 0; iter < 80; iter++) separate(seeds, 18)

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
    family: familyFor(domain.id).id,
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

const families = familySeeds.map((group) => {
  const members = domains.filter((domain) => domain.family === group.family.id)
  const cx = members.reduce((sum, domain) => sum + domain.x, 0) / Math.max(1, members.length)
  const cy = members.reduce((sum, domain) => sum + domain.y, 0) / Math.max(1, members.length)
  const radius = members.reduce((best, domain) => Math.max(best, Math.hypot(domain.x - cx, domain.y - cy) + domain.r), 40)
  return {
    id: group.family.id,
    name: group.family.name,
    hue: group.family.hue,
    x: Math.round(cx * 10) / 10,
    y: Math.round(cy * 10) / 10,
    r: Math.round(radius * 10) / 10,
    domainCount: members.length,
    termCount: members.reduce((sum, domain) => sum + domain.termCount, 0),
    domains: members.map((domain) => domain.id),
  }
})

writeFileSync(
  join(outDir, 'manifest.json'),
  JSON.stringify({
    version: atlas.version,
    generatedAt: atlas.generatedAt,
    domainCount: atlas.domainCount,
    termCount: atlas.termCount,
    maxDepth: atlas.maxDepth,
    familyCount: families.length,
    families,
    domains,
  }),
)
mkdirSync(join(outDir, 's'), { recursive: true })
const shards = new Map()
for (const row of search) {
  const tokens = row[1].toLowerCase().match(/[a-z0-9]{1,}/g) || ['_']
  const keys = new Set(tokens.flatMap((token) => token.length === 1 ? [token] : [token[0], token.slice(0, 2)]))
  for (const key of keys) {
    if (!shards.has(key)) shards.set(key, [])
    shards.get(key).push(row)
  }
}
for (const [key, rows] of shards) {
  writeFileSync(join(outDir, 's', `${key}.json`), JSON.stringify(rows))
}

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

const overview = []
let cursor = 0
for (const domain of domains) {
  const packed = JSON.parse(readFileSync(join(outDir, 'p', `${domain.id}.json`), 'utf8'))
  const chosen = []
  for (let i = 0; i < packed.ids.length; i++) {
    if (packed.depth[i] <= 2) chosen.push(i)
  }
  if (chosen.length > 42) {
    const step = chosen.length / 42
    const sampled = []
    for (let i = 0; i < 42; i++) sampled.push(chosen[Math.min(chosen.length - 1, Math.floor(i * step))])
    chosen.length = 0
    chosen.push(...sampled)
  }
  for (const i of chosen) overview.push(cursor + i)
  cursor += packed.ids.length
}
const overviewBuf = Buffer.alloc(8 + overview.length * 10)
overviewBuf.writeUInt32LE(0x41544c53, 0)
overviewBuf.writeUInt32LE(overview.length, 4)
overview.forEach((starIndex, i) => {
  starBuf.copy(overviewBuf, 8 + i * 10, 8 + starIndex * 10, 18 + starIndex * 10)
})
writeFileSync(join(outDir, 'overview.bin'), overviewBuf)

console.log(`packed ${atlas.domainCount} domains, ${families.length} families, ${search.length} terms, ${overview.length} overview stars -> public/atlas-data`)
