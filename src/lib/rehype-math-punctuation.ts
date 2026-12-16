/**
 * rehype plugin, after rehype-katex: keep the punctuation that follows a short inline formula on the formula's line.
 *
 * KaTeX sets a formula as inline-block boxes, and a browser may break a line after such a box even before a comma,
 * leaving ", the classes" at the start of the next line; a word joiner does not stop it. The formula and the
 * punctuation go in one nowrap `.math-nobreak` span. That also stops the formula breaking at its own relations, so only
 * formulas of at most SHORT characters of TeX are wrapped: narrow enough for a phone line. Longer ones keep their breaks.
 * It runs after rehype-paragraph-ids, so paragraph ids are unchanged.
 */
import type { Element, ElementContent, Root } from 'hast'
import { SKIP, visit } from 'unist-util-visit'

const TRAILING = /^[,.;:!?)\]’”'-]+/
export const SHORT = 24

/** The punctuation an inline formula should keep on its line, and the text after it. */
export const splitTrailing = (text: string): [string, string] => {
  const punctuation = TRAILING.exec(text)?.[0] ?? ''
  return [punctuation, text.slice(punctuation.length)]
}

const isInlineFormula = (node: Element) => {
  const className = node.properties?.className
  return Array.isArray(className) && className.includes('katex')
}

/** The TeX source KaTeX keeps in the formula's MathML annotation. */
const texOf = (node: ElementContent): string =>
  node.type === 'text' ? node.value : node.type === 'element' ? node.children.map(texOf).join('') : ''
const annotation = (node: Element): Element | undefined => {
  for (const child of node.children) {
    if (child.type !== 'element') continue
    if (child.tagName === 'annotation') return child
    const found = annotation(child)
    if (found) return found
  }
}

export default function rehypeMathPunctuation() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element, index, parent) => {
      if (!parent || index === undefined || !isInlineFormula(node)) return
      const next = parent.children[index + 1]
      if (next?.type !== 'text') return SKIP
      const [punctuation, rest] = splitTrailing(next.value)
      const tex = annotation(node)
      if (!punctuation || !tex || texOf(tex).trim().length > SHORT) return SKIP
      next.value = rest
      parent.children[index] = {
        type: 'element',
        tagName: 'span',
        properties: { className: ['math-nobreak'] },
        children: [node, { type: 'text', value: punctuation }],
      }
      return SKIP
    })
  }
}
