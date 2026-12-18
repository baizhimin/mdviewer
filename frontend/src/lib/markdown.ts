import MarkdownIt from 'markdown-it'
import footnote from 'markdown-it-footnote'
import hljs from 'highlight.js'
import katex from 'katex'
import DOMPurify from 'dompurify'
import 'katex/dist/katex.min.css'
import { t } from './i18n'

export interface HeadingItem {
  level: number
  text: string
  id: string
}

export interface RenderResult {
  html: string
  headings: HeadingItem[]
}

const md = new MarkdownIt({
  html: true,
  linkify: true,
  breaks: false,
})

// 导出时使用纯 MathML 输出，无需 KaTeX 样式表即可正确显示公式
let mathOutput: 'htmlAndMathml' | 'mathml' = 'htmlAndMathml'

md.use(footnote)

md.options.highlight = (str: string, lang: string): string => {
  if (lang && hljs.getLanguage(lang)) {
    try {
      return `<pre class="hljs"><code>${hljs.highlight(str, { language: lang, ignoreIllegals: true }).value}</code></pre>`
    } catch {
      /* 忽略无法高亮的代码块 */
    }
  }
  return `<pre class="hljs"><code>${md.utils.escapeHtml(str)}</code></pre>`
}

function renderMath(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex, { displayMode, throwOnError: false, output: mathOutput })
  } catch {
    return md.utils.escapeHtml(tex)
  }
}

// 行内公式：$...$
md.inline.ruler.after('escape', 'math_inline', (state: any, silent: boolean): boolean => {
  const src: string = state.src
  if (src[state.pos] !== '$') return false
  let pos = state.pos + 1
  if (pos >= state.posMax) return false
  if (src[pos] === ' ' || src[pos] === '\n' || src[pos] === '$') return false
  while (pos < state.posMax) {
    const ch = src[pos]
    if (ch === '\\') {
      pos += 2
      continue
    }
    if (ch === '$') {
      if (src[pos - 1] === ' ') return false
      const content = src.slice(state.pos + 1, pos)
      if (!content) return false
      if (!silent) {
        const token = state.push('math_inline', 'math', 0)
        token.markup = '$'
        token.content = content
      }
      state.pos = pos + 1
      return true
    }
    pos++
  }
  return false
})

md.renderer.rules.math_inline = (tokens: any[], idx: number): string => {
  return `<span class="math-inline">${renderMath(tokens[idx].content, false)}</span>`
}

// 块级公式：$$ ... $$
md.block.ruler.after('blockquote', 'math_block', (state: any, startLine: number, endLine: number, silent: boolean): boolean => {
  let pos = state.bMarks[startLine] + state.tShift[startLine]
  const max = state.eMarks[startLine]
  if (pos + 2 > max) return false
  if (state.src.slice(pos, pos + 2) !== '$$') return false
  pos += 2

  let firstLine = state.src.slice(pos, max)
  if (silent) return true

  let found = firstLine.trim().endsWith('$$')
  let lastLine = ''
  if (found) {
    firstLine = firstLine.trim().slice(0, -2)
  }

  let next = startLine
  while (!found) {
    next++
    if (next >= endLine) break
    pos = state.bMarks[next] + state.tShift[next]
    const lineMax = state.eMarks[next]
    if (pos < lineMax && state.tShift[next] < state.blkIndent) break
    if (state.src.slice(pos, lineMax).trim().endsWith('$$')) {
      found = true
      lastLine = state.src.slice(pos, lineMax).trim().slice(0, -2)
    }
  }

  state.line = next + 1
  const token = state.push('math_block', 'math', 0)
  token.block = true
  token.content =
    (firstLine.trim() ? firstLine.trim() + '\n' : '') +
    state.getLines(startLine + 1, next, state.tShift[startLine], true) +
    (lastLine.trim() ? lastLine.trim() : '')
  token.map = [startLine, state.line]
  token.markup = '$$'
  return true
})

md.renderer.rules.math_block = (tokens: any[], idx: number): string => {
  return `<div class="math-block">${renderMath(tokens[idx].content, true)}</div>`
}

// 任务列表：- [ ] / - [x]
md.core.ruler.after('inline', 'task_lists', (state: any): void => {
  const tokens = state.tokens
  for (let i = 2; i < tokens.length; i++) {
    if (tokens[i].type !== 'inline') continue
    if (tokens[i - 1].type !== 'paragraph_open' || tokens[i - 2].type !== 'list_item_open') continue
    const children = tokens[i].children
    if (!children || !children.length) continue
    const first = children[0]
    if (first.type !== 'text') continue
    const match = /^\[([ xX])\]\s+/.exec(first.content)
    if (!match) continue
    first.content = first.content.slice(match[0].length)
    const checked = match[1].toLowerCase() === 'x'
    const checkbox = new state.Token('html_inline', '', 0)
    checkbox.content = `<input type="checkbox" class="task-checkbox" disabled${checked ? ' checked' : ''}>`
    children.unshift(checkbox)
    tokens[i - 2].attrJoin('class', 'task-list-item')
  }
})

const TOC_PLACEHOLDER = '<p>[TOC]</p>'

/** 提取标题的纯文本（去除行内标记） */
function inlineText(token: any): string {
  if (!token) return ''
  const children = token.children
  if (children && children.length > 0) {
    return children.map((child: any) => child.content ?? '').join('').trim()
  }
  return (token.content ?? '').trim()
}

/**
 * 渲染 Markdown 为 HTML，并返回标题大纲。
 */
export function renderMarkdown(source: string, options?: { forExport?: boolean }): RenderResult {
  mathOutput = options?.forExport ? 'mathml' : 'htmlAndMathml'
  const env: Record<string, unknown> = {}
  const tokens = md.parse(source, env)
  const headings: HeadingItem[] = []
  let index = 0

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token.type !== 'heading_open') continue
    const level = Number(token.tag.slice(1))
    const text = inlineText(tokens[i + 1]) || t('outline.untitled')
    const id = `heading-${index++}`
    token.attrSet('id', id)
    headings.push({ level, text, id })
  }

  let html = md.renderer.render(tokens, md.options, env)

  if (html.includes(TOC_PLACEHOLDER)) {
    const toc = headings
      .filter((h) => h.level >= 1 && h.level <= 6)
      .map((h) => `<li class="toc-item toc-level-${h.level}"><a href="#${h.id}">${md.utils.escapeHtml(h.text)}</a></li>`)
      .join('')
    html = html.split(TOC_PLACEHOLDER).join(`<div class="toc"><ul>${toc}</ul></div>`)
  }

  return {
    html: DOMPurify.sanitize(html, {
      ADD_ATTR: ['id', 'target', 'align', 'checked', 'disabled', 'type'],
      ADD_TAGS: ['math', 'semantics', 'annotation', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'msqrt', 'mtext', 'mspace', 'mover', 'munder', 'mtable', 'mtr', 'mtd'],
    }),
    headings,
  }
}

const SANITIZE_OPTIONS = {
  ADD_ATTR: ['id', 'target', 'align', 'checked', 'disabled', 'type'],
  ADD_TAGS: ['math', 'semantics', 'annotation', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'msqrt', 'mtext', 'mspace', 'mover', 'munder', 'mtable', 'mtr', 'mtd'],
}

/** 文档块：一个顶层 Markdown 块及其源行范围 */
export interface DocBlock {
  start: number
  end: number
  type: string
  html: string
}

function buildToc(headings: HeadingItem[]): string {
  const items = headings
    .map((h) => `<li class="toc-item toc-level-${h.level}"><a href="#${h.id}">${md.utils.escapeHtml(h.text)}</a></li>`)
    .join('')
  return `<div class="toc"><ul>${items}</ul></div>`
}

/** 渲染为可逐块编辑的顶层块列表（用于即时预览） */
export function renderBlocks(source: string): { blocks: DocBlock[]; headings: HeadingItem[] } {
  mathOutput = 'htmlAndMathml'
  const env: Record<string, unknown> = {}
  const tokens = md.parse(source, env)
  const headings: HeadingItem[] = []
  let index = 0

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token.type !== 'heading_open') continue
    const level = Number(token.tag.slice(1))
    const text = inlineText(tokens[i + 1]) || t('outline.untitled')
    const id = `heading-${index++}`
    token.attrSet('id', id)
    headings.push({ level, text, id })
  }

  const blocks: DocBlock[] = []
  let buffer: any[] = []
  let depth = 0
  let start = -1
  let end = -1

  const flush = (): void => {
    if (buffer.length === 0) return
    let html = md.renderer.render(buffer, md.options, env)
    if (html.includes(TOC_PLACEHOLDER)) {
      html = html.split(TOC_PLACEHOLDER).join(buildToc(headings))
    }
    blocks.push({
      start: start < 0 ? 0 : start,
      end: end < 0 ? (start < 0 ? 1 : start + 1) : end,
      type: buffer[0].type,
      html: DOMPurify.sanitize(html, SANITIZE_OPTIONS),
    })
    buffer = []
    depth = 0
    start = -1
    end = -1
  }

  for (const token of tokens) {
    if (buffer.length === 0 && token.nesting === -1) continue
    buffer.push(token)
    depth += token.nesting
    if (token.map) {
      if (start === -1) start = token.map[0]
      end = Math.max(end, token.map[1] ?? end)
    }
    if (depth === 0 && token.nesting !== 1) flush()
  }
  flush()

  return { blocks, headings }
}

/** 统计中英文字符数 */
export function countWords(text: string): number {
  const cjk = text.match(/[\u3400-\u9fa5\uf900-\ufaff]/g)?.length ?? 0
  const words = text
    .replace(/[\u3400-\u9fa5\uf900-\ufaff]/g, ' ')
    .match(/[A-Za-z0-9_'-]+/g)?.length ?? 0
  return cjk + words
}
