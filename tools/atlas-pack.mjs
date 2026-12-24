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

function placeTree(terms, cx, cy, step, a0, a1, depth, parent, out) {
  const n = terms.length
  if (!n) return
  const weights = terms.map((term) => Math.max(1, leaves(term)))
  const total = weights.reduce((a, b) => a + b, 0)
  let cursor = a0
  const span = a1 - a0
  const ring = 28 + depth * step
  terms.forEach((term, i) => {
    const slice = span * (weights[i] / total)
    const mid = cursor + slice / 2
    const x = cx + Math.cos(mid) * ring
    const y = cy + Math.sin(mid) * ring
    const index = out.ids.length
    out.ids.push(term.id)
    out.names.push(term.name)
    out.x.push(Math.round(x * 10) / 10)
    out.y.push(Math.round(y * 10) / 10)
    out.depth.push(term.depth)
    out.parent.push(parent)
    out.kids.push(term.children?.length ?? 0)
    if (term.children?.length) {
      const pad = Math.min(slice * 0.06, 0.04)
      placeTree(term.children, cx, cy, step, cursor + pad, cursor + slice - pad, depth + 1, index, out)
    }
    cursor += slice
  })
}

function layoutDomain(domain, cx, cy, radius) {
  const out = { ids: [], names: [], x: [], y: [], depth: [], parent: [], kids: [] }
  const step = Math.max(22, (radius - 36) / Math.max(2, domain.maxDepth + 0.4))
  placeTree(domain.terms, cx, cy, step, -Math.PI, Math.PI, 1, -1, out)
  return out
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

const golden = Math.PI * (3 - Math.sqrt(5))
const domains = []
const search = []

const seeds = atlas.domains.map((domain, i) => {
  const radius = 110 + Math.sqrt(domain.termCount) * 9.2 + domain.maxDepth * 8
  const dist = i === 0 ? 0 : 340 + Math.sqrt(i) * 248
  const angle = i * golden
  return {
    domain,
    radius,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist * 0.9,
  }
})

for (let iter = 0; iter < 80; iter++) {
  for (let i = 0; i < seeds.length; i++) {
    for (let j = i + 1; j < seeds.length; j++) {
      const a = seeds[i]
      const b = seeds[j]
      let dx = b.x - a.x
      let dy = b.y - a.y
      let dist = Math.hypot(dx, dy) || 0.01
      const min = a.radius + b.radius + 56
      if (dist < min) {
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
}

seeds.forEach(({ domain, radius, x: cx, y: cy }) => {
  const packed = layoutDomain(domain, cx, cy, radius)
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
    r: Math.round(radius * 10) / 10,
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

console.log(`packed ${atlas.domainCount} domains, ${search.length} terms -> public/atlas-data`)
