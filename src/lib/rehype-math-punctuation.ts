/**
 * rehype plugin, after rehype-katex: keep the punctuation that follows an inline formula on the formula's line.
 *
 * KaTeX sets a formula as inline-block boxes, and a browser may break a line after such a box even before a comma,
 * leaving ", the classes" at the start of the next line. A word joiner (U+2060) forbids that break and is invisible.
 * It runs after rehype-paragraph-ids, so paragraph ids hash the text without it.
 */
import type { Element, Root } from 'hast'
import { SKIP, visit } from 'unist-util-visit'

const TRAILING = /^[,.;:!?)\]’”'-]/

/** The text that follows an inline formula, with a word joiner in front when it starts with punctuation. */
export const joinAfterFormula = (text: string): string => (TRAILING.test(text) ? `\u2060${text}` : text)

const isInlineFormula = (node: Element) => {
  const className = node.properties?.className
  return Array.isArray(className) && className.includes('katex')
}

export default function rehypeMathPunctuation() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element, index, parent) => {
      if (!parent || index === undefined || !isInlineFormula(node)) return
      const next = parent.children[index + 1]
      if (next?.type === 'text') next.value = joinAfterFormula(next.value)
      return SKIP
    })
  }
}
