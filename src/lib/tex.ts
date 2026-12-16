import { createMarkdownProcessor, type MarkdownRenderer } from '@astrojs/markdown-remark'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { SHORT, splitTrailing } from './rehype-math-punctuation'

/**
 * Front-matter strings that state mathematics (research titles, claims and limitations) write it as TeX:
 * `$…$` inline, `$$…$$` displayed, and `\$` for a literal dollar sign.
 *
 * Formulas go through remark-math and rehype-katex, the pipeline that renders article bodies, so the header uses the
 * KaTeX release the body uses and the stylesheet Base.astro loads. The `katex` package itself is a newer release whose
 * class names that stylesheet does not style.
 */

type Segment = { math: false; text: string } | { math: true; tex: string; display: boolean }

export function texSegments(source: string): Segment[] {
  const segments: Segment[] = []
  let text = ''
  let i = 0
  while (i < source.length) {
    if (source.startsWith('\\$', i)) {
      text += '$'
      i += 2
    } else if (source[i] !== '$') {
      text += source[i++]
    } else {
      const fence = source.startsWith('$$', i) ? '$$' : '$'
      const end = source.indexOf(fence, i + fence.length)
      if (end < 0) throw new Error(`Unclosed ${fence} in "${source}"`)
      const tex = source.slice(i + fence.length, end).trim()
      if (!tex) throw new Error(`Empty formula in "${source}"`)
      if (text) segments.push({ math: false, text })
      text = ''
      segments.push({ math: true, tex, display: fence === '$$' })
      i = end + fence.length
    }
  }
  if (text) segments.push({ math: false, text })
  return segments
}

let processor: Promise<MarkdownRenderer> | undefined
const markdown = () =>
  (processor ??= createMarkdownProcessor({
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
    syntaxHighlight: false,
    gfm: false,
    smartypants: false,
  }))

async function katexHtml(tex: string, display: boolean): Promise<string> {
  const { code } = await (await markdown()).render(display ? `$$\n${tex}\n$$` : `$${tex}$`)
  // rehype-katex reports a formula it cannot parse as a red katex-error span; fail the build instead of shipping it.
  if (code.includes('katex-error')) throw new Error(`KaTeX cannot render "${tex}"`)
  return code.trim().replace(/^<p>([\s\S]*)<\/p>$/, '$1')
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)

/** HTML for a TeX-bearing string. `inline` sets displayed formulas in text style, for titles and list rows. */
export async function texHtml(source: string, { inline = false } = {}): Promise<string> {
  let html = ''
  let formula = '' // the last short inline formula, held until we know whether punctuation follows it
  for (const s of texSegments(source)) {
    if (s.math && s.display && !inline) {
      html += formula + (await katexHtml(s.tex, true))
      formula = ''
    } else if (s.math) {
      html += formula
      formula = ''
      if (s.tex.length <= SHORT) formula = await katexHtml(s.tex, false)
      else html += await katexHtml(s.tex, false)
    } else {
      // As rehype-math-punctuation does for article bodies: punctuation after a formula stays on its line.
      const [punctuation, rest] = formula ? splitTrailing(s.text) : ['', s.text]
      html += punctuation ? `<span class="math-nobreak">${formula}${escapeHtml(punctuation)}</span>` : formula
      html += escapeHtml(rest)
      formula = ''
    }
  }
  return html + formula
}

// Plain text for places that cannot show KaTeX: the document title, link previews and the social card.
// An unknown command fails the build, so a new formula gets a plain form here before it ships.
const symbols: Record<string, string> = {
  varepsilon: 'ε', epsilon: 'ε', gamma: 'γ', mu: 'μ', Theta: 'Θ', Lambda: 'Λ', ell: 'ℓ',
  ge: '≥', geq: '≥', le: '≤', leq: '≤', approx: '≈', cdot: '·', dots: '…', ldots: '…', cdots: '⋯',
  ast: '∗', times: '×', to: '→', mapsto: '↦', in: '∈', infty: '∞', quad: ' ', qquad: ' ',
  ln: 'ln', log: 'log', max: 'max', min: 'min', exp: 'exp', lim: 'lim',
}
const spacing: Record<string, string> = { ',': '', '!': '', ';': ' ', ':': ' ', ' ': ' ', '{': '{', '}': '}', '$': '$' }
const fonts = new Set(['mathbb', 'mathrm', 'mathit', 'mathbf', 'mathcal', 'operatorname', 'text'])
const sizing = new Set(['big', 'Big', 'bigl', 'bigr', 'Bigl', 'Bigr', 'left', 'right'])
const bracket = (s: string) => (/^[\p{L}\p{N}.]+$/u.test(s) ? s : `(${s})`)

function plainMath(tex: string): string {
  let i = 0
  const group = (): string => {
    let out = ''
    while (i < tex.length && tex[i] !== '}') out += atom()
    if (tex[i++] !== '}') throw new Error(`Unclosed { in "${tex}"`)
    return out
  }
  const argument = (): string => {
    while (tex[i] === ' ') i++
    if (tex[i] === '{') {
      i++
      return group()
    }
    return atom()
  }
  const atom = (): string => {
    const c = tex[i++]
    if (c === '{') return group()
    if (c === '^' || c === '_') {
      const a = argument()
      return c === '^' && a === '*' ? '*' : c + ([...a].length === 1 ? a : `(${a})`)
    }
    if (c === '-') return '−'
    if (c !== '\\') return c
    const name = /^[A-Za-z]+/.exec(tex.slice(i))?.[0]
    if (!name) {
      const s = tex[i++]
      if (s in spacing) return spacing[s]
      throw new Error(`No plain-text form for \\${s} in "${tex}"`)
    }
    i += name.length
    if (name === 'frac' || name === 'tfrac' || name === 'dfrac') return `${bracket(argument())}/${bracket(argument())}`
    if (fonts.has(name)) return argument()
    if (sizing.has(name)) return ''
    if (name in symbols) return symbols[name]
    throw new Error(`No plain-text form for \\${name} in "${tex}"`)
  }
  let out = ''
  while (i < tex.length) out += atom()
  return out
}

/** The string with each formula written in plain characters, e.g. `$d^{1/\varepsilon}$` as d^(1/ε). */
export function texPlain(source: string): string {
  return texSegments(source)
    .map((s) => (s.math ? plainMath(s.tex) : s.text))
    .join('')
}
