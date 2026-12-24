import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export type AtlasRef = { title: string; url: string }

export type AtlasTerm = {
  id: string
  name: string
  definition: string
  depth: number
  source?: string
  why?: string
  rule?: string
  fail?: string
  cost?: string
  prompt?: string
  frontier?: string
  children: AtlasTerm[]
}

export type AtlasDomain = {
  id: string
  name: string
  overview: string
  refs: AtlasRef[]
  termCount: number
  maxDepth: number
  terms: AtlasTerm[]
}

export type AtlasFile = {
  version: string
  generatedAt: string
  domainCount: number
  termCount: number
  maxDepth: number
  domains: AtlasDomain[]
}

let cached: AtlasFile | null = null

export function loadAtlas(): AtlasFile {
  if (!cached) {
    const path = join(process.cwd(), 'data/atlas/atlas.json')
    cached = JSON.parse(readFileSync(path, 'utf8')) as AtlasFile
  }
  return cached
}

export function domainById(id: string): AtlasDomain | undefined {
  return loadAtlas().domains.find((domain) => domain.id === id)
}

export function walkTerms(terms: AtlasTerm[], visit: (term: AtlasTerm, parents: AtlasTerm[]) => void, parents: AtlasTerm[] = []) {
  for (const term of terms) {
    visit(term, parents)
    if (term.children.length) walkTerms(term.children, visit, [...parents, term])
  }
}

const SHORT_NAMES: Record<string, string> = {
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

export function shortDomainName(name: string, id?: string) {
  if (id && SHORT_NAMES[id]) return SHORT_NAMES[id]
  return name.split(',')[0]?.trim() || name
}
