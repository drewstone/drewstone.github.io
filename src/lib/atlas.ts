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

export function shortDomainName(name: string, id?: string) {
  if (id && SHORT_NAMES[id]) return SHORT_NAMES[id]
  return name.split(',')[0]?.trim() || name
}
