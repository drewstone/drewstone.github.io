import { getCollection } from 'astro:content'
import type { OgArtKind } from '../../tools/og-art'
import { coverVersion, type OgInput } from '../../tools/og-render'
import { texPlain } from './tex'

export const pageCovers = {
  home: { title: 'Systems, agents, and mathematics', section: 'Essays & research', art: 'topology' },
  research: { title: 'Proofs & counterexamples', section: 'Mathematics · Computer science', art: 'bcww' },
  essays: { title: 'Essays', section: 'AI systems · Mathematics', art: 'text' },
  about: { title: 'Drew Stone', section: 'About', art: 'text' },
  experiment: { title: 'Writing with agents', section: 'Authorship & revision history', art: 'traces' },
  traces: { title: 'The work behind the writing', section: 'Agent records', art: 'traces' },
  slop: { title: 'Slop', section: 'Agent-written', art: 'traces' },
  atlas: { title: 'Expert Vocabulary Atlas', section: '110 domains · 46,852 terms', art: 'topology' },
} satisfies Record<string, { title: string; section: string; art: OgArtKind }>

const researchArt: Record<string, OgArtKind> = { bcww: 'bcww', ghz: 'ghz', 'linden-winter': 'linden-winter' }

/** Every card the site serves, keyed by its /og/<slug>.png name. The card endpoint and every og:image read this map. */
export async function socialCovers(): Promise<Map<string, OgInput>> {
  const [posts, slop, research] = await Promise.all([
    getCollection('posts', ({ data }) => !data.draft),
    getCollection('slop', ({ data }) => !data.draft),
    getCollection('research'),
  ])
  const entries: [string, OgInput][] = [
    ...posts.map((post): [string, OgInput] => [post.id, {
      title: post.data.title, section: 'Essay', art: essayArt(post.id), original: !!post.data.original,
      figure: post.data.figure?.src,
    }]),
    ...slop.map((post): [string, OgInput] => [post.id, {
      title: post.data.title, section: 'Slop', art: essayArt(post.id), figure: post.data.figure?.src,
    }]),
    ...research.map((entry): [string, OgInput] => [`research-${entry.id}`, {
      // A research title may carry TeX; the card draws its plain form, so a title written in TeX keeps its card URL.
      title: texPlain(entry.data.title), section: entry.data.area, art: researchArt[entry.id] ?? 'text',
      figure: entry.data.figure?.src,
    }]),
    ...Object.entries(pageCovers),
  ]
  const covers = new Map(entries)
  if (covers.size !== entries.length) throw new Error('Duplicate social cover slug')
  return covers
}

/** The card URL carries a hash of what the card draws, so a retitled post gets a URL that link-preview caches have not seen. */
export async function coverUrl(slug: string): Promise<string> {
  const cover = (await socialCovers()).get(slug)
  if (!cover) throw new Error(`No social cover for ${slug}`)
  return `/og/${slug}.png?v=${coverVersion(cover)}`
}

export function pageCoverUrl(pathname: string): Promise<string> {
  const path = pathname.replace(/^\/+|\/+$/g, '')
  if (path.startsWith('posts/')) return coverUrl(path.slice('posts/'.length))
  if (path.startsWith('slop/')) return coverUrl(path.slice('slop/'.length))
  if (path.startsWith('research/')) return coverUrl(`research-${path.slice('research/'.length)}`)
  if (path.startsWith('traces/')) return coverUrl('traces')
  if (path === 'atlas' || path.startsWith('atlas/')) return coverUrl('atlas')
  const key = path === '' ? 'home' : path === 'posts' ? 'essays' : path
  return coverUrl(Object.hasOwn(pageCovers, key) ? key : 'home')
}

// Curated illustration choices; a new essay gets typography until its figure is chosen.
const essayFigures: Record<string, OgArtKind> = {
  'agentic-eval-improvement': 'search',
  'browser-agent-stuck-detection': 'traces',
  'convergence-as-eval-primitive': 'traces',
  'convergence-loops': 'traces',
  'deepwork-orchestrator': 'topology',
  'exploit-or-disprove': 'topology',
  'lifting-auto-research': 'search',
  'redteam-architecture': 'topology',
  'self-improving-agents': 'search',
  'the-ensemble-and-the-edit': 'traces',
  'vibecoding-a-browser-agent': 'search',
  'self-improving-stack-agent-runtime-topology': 'topology',
  'self-improving-stack-evaluation-gates': 'search',
  'self-improving-stack-harness-evolution': 'search',
  'self-improving-stack-memory-flywheels': 'traces',
  'self-improving-stack-multi-agent-coordination': 'topology',
  'self-improving-stack-optimization-theory': 'search',
  'self-improving-stack-post-training': 'search',
  'self-improving-stack-prompt-optimization': 'search',
  'self-improving-stack-skill-optimization': 'search',
  'self-improving-stack-test-time-compute': 'search',
  'self-improving-stack-trace-systems': 'traces',
}
export const essayArt = (slug: string): OgArtKind => essayFigures[slug] ?? 'text'
