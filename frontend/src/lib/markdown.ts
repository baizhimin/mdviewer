import MarkdownIt from 'markdown-it'
import footnote from 'markdown-it-footnote'
import hljs from 'highlight.js'
import katex from 'katex'
import DOMPurify from 'dompurify'
import { diagramKindForLang } from './diagrams'
import 'katex/dist/katex.min.css'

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

export interface CodeLanguageOption {
  /** 写入 Markdown 围栏的语言标识 */
  value: string
  /** 下拉列表展示的名称 */
  label: string
  /** highlight.js 实际使用的语言 */
  hljs: string
}

/** 编辑器代码块支持的编程语言 */
export const CODE_LANGUAGES: CodeLanguageOption[] = [
  { value: 'shell', label: 'Shell', hljs: 'bash' },
  { value: 'c', label: 'C', hljs: 'c' },
  { value: 'cpp', label: 'C++', hljs: 'cpp' },
  { value: 'java', label: 'Java', hljs: 'java' },
  { value: 'python', label: 'Python', hljs: 'python' },
  { value: 'javascript', label: 'JavaScript', hljs: 'javascript' },
  { value: 'typescript', label: 'TypeScript', hljs: 'typescript' },
  { value: 'go', label: 'Go', hljs: 'go' },
  { value: 'vue', label: 'Vue', hljs: 'xml' },
  { value: 'html', label: 'HTML', hljs: 'xml' },
  { value: 'mermaid', label: 'Mermaid 图表', hljs: '' },
  { value: 'graphviz', label: 'Graphviz DOT', hljs: '' },
  { value: 'vega', label: 'Vega', hljs: '' },
  { value: 'vega-lite', label: 'Vega-Lite', hljs: '' },
]

const CODE_LANG_ALIASES: Record<string, string> = {
  shell: 'shell',
  bash: 'shell',
  sh: 'shell',
  zsh: 'shell',
  c: 'c',
  cpp: 'cpp',
  'c++': 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  h: 'cpp',
  hpp: 'cpp',
  java: 'java',
  python: 'python',
  py: 'python',
  javascript: 'javascript',
  js: 'javascript',
  node: 'javascript',
  typescript: 'typescript',
  ts: 'typescript',
  go: 'go',
  golang: 'go',
  vue: 'vue',
  html: 'html',
  htm: 'html',
  mermaid: 'mermaid',
  dot: 'graphviz',
  graphviz: 'graphviz',
  vega: 'vega',
  'vega-lite': 'vega-lite',
  vegalite: 'vega-lite',
  vl: 'vega-lite',
}

/** 把用户书写或选择的语言标识归一为受支持的选项值 */
export function canonicalCodeLang(lang: string): string {
  const key = (lang ?? '').trim().toLowerCase()
  return CODE_LANG_ALIASES[key] ?? key
}

/** 解析 highlight.js 可识别的语言名 */
export function highlightLanguage(lang: string): string {
  const canonical = canonicalCodeLang(lang)
  if (!canonical) return ''
  const option = CODE_LANGUAGES.find((item) => item.value === canonical)
  if (option) return option.hljs
  return hljs.getLanguage(canonical) ? canonical : ''
}

/** 对代码文本做语法高亮，返回 HTML */
export function highlightCode(code: string, lang: string): string {
  const target = highlightLanguage(lang)
  if (target) {
    try {
      return hljs.highlight(code, { language: target, ignoreIllegals: true }).value
    } catch {
      /* 高亮失败时退回纯文本 */
    }
  }
  return md.utils.escapeHtml(code)
}

/** 代码块语言展示名 */
export function codeLangLabel(lang: string): string {
  const canonical = canonicalCodeLang(lang)
  const option = CODE_LANGUAGES.find((item) => item.value === canonical)
  return option ? option.label : (lang || '').trim()
}

md.options.highlight = (str: string, lang: string): string => {
  return `<pre class="hljs"><code>${highlightCode(str, lang)}</code></pre>`
}

// 图表代码块（Mermaid / Graphviz / Vega / Vega-Lite）输出占位节点，由前端异步渲染为 SVG
const defaultFenceRule = md.renderer.rules.fence
md.renderer.rules.fence = (tokens: any[], idx: number, options: any, env: any, self: any): string => {
  const token = tokens[idx]
  const info = String(token.info ?? '').trim().split(/\s+/)[0]?.toLowerCase() ?? ''
  const kind = diagramKindForLang(info)
  if (kind) {
    const escaped = md.utils.escapeHtml(token.content)
    return `<div class="diagram-block diagram-kind-${kind}" data-diagram="${kind}" data-source="${escaped}"><pre class="diagram-source">${escaped}</pre></div>\n`
  }
  return defaultFenceRule
    ? defaultFenceRule(tokens, idx, options, env, self)
    : self.renderToken(tokens, idx, options)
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

/** 引用块内的软换行改为硬换行，保证回车换行在渲染后仍然保留 */
function preserveQuoteLineBreaks(tokens: any[]): void {
  let quoteDepth = 0
  for (const token of tokens) {
    if (token.type === 'blockquote_open') quoteDepth++
    else if (token.type === 'blockquote_close') quoteDepth = Math.max(0, quoteDepth - 1)
    else if (quoteDepth > 0 && token.type === 'inline' && Array.isArray(token.children)) {
      // 软换行 token 位于 inline 节点的 children 中
      for (const child of token.children) {
        if (child.type === 'softbreak') child.type = 'hardbreak'
      }
    }
  }
}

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
  preserveQuoteLineBreaks(tokens)
  const headings: HeadingItem[] = []
  let index = 0

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token.type !== 'heading_open') continue
    const text = inlineText(tokens[i + 1])
    if (!text) continue // 空标题不进入大纲
    const level = Number(token.tag.slice(1))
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
      ADD_ATTR: ['id', 'target', 'align', 'checked', 'disabled', 'type', 'data-diagram', 'data-source'],
      ADD_TAGS: ['math', 'semantics', 'annotation', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'msqrt', 'mtext', 'mspace', 'mover', 'munder', 'mtable', 'mtr', 'mtd'],
    }),
    headings,
  }
}

const SANITIZE_OPTIONS = {
  ADD_ATTR: ['id', 'target', 'align', 'checked', 'disabled', 'type', 'data-diagram', 'data-source'],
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
  preserveQuoteLineBreaks(tokens)
  const headings: HeadingItem[] = []
  let index = 0

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token.type !== 'heading_open') continue
    const text = inlineText(tokens[i + 1])
    if (!text) continue // 空标题不进入大纲
    const level = Number(token.tag.slice(1))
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

function renderInlineSegment(text: string): string {
  let out = ''
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    // 行内代码
    if (ch === '`') {
      const end = text.indexOf('`', i + 1)
      if (end > i + 1 && !text.slice(i + 1, end).includes('\n')) {
        const inner = md.utils.escapeHtml(text.slice(i + 1, end))
        out += `<span class="md-mark">\`</span><code>${inner}</code><span class="md-mark">\`</span>`
        i = end + 1
        continue
      }
    }
    // 强调 / 加粗 / 删除线（保留原标记但淡显，保证光标位置对齐）
    let matched = false
    if (ch === '*' || ch === '~') {
      const markers = ch === '*' ? ['***', '**', '*'] : ['~~']
      for (const marker of markers) {
        if (!text.startsWith(marker, i)) continue
        const contentStart = i + marker.length
        let search = contentStart
        let close = -1
        while (search < text.length) {
          const idx = text.indexOf(marker, search)
          if (idx === -1) break
          const candidate = text.slice(contentStart, idx)
          if (idx > contentStart && !candidate.includes('\n') && !/^\s|\s$/.test(candidate)) {
            close = idx
            break
          }
          search = idx + marker.length
        }
        if (close > contentStart) {
          const content = text.slice(contentStart, close)
          const inner = renderInlineSegment(content)
          let openTag = '<em>'
          let closeTag = '</em>'
          if (marker === '***') {
            openTag = '<strong><em>'
            closeTag = '</em></strong>'
          } else if (marker === '**') {
            openTag = '<strong>'
            closeTag = '</strong>'
          } else if (marker === '~~') {
            openTag = '<del>'
            closeTag = '</del>'
          }
          const mark = md.utils.escapeHtml(marker)
          out += `<span class="md-mark">${mark}</span>${openTag}${inner}${closeTag}<span class="md-mark">${mark}</span>`
          i = close + marker.length
          matched = true
          break
        }
      }
    }
    if (matched) continue
    out += md.utils.escapeHtml(ch)
    i++
  }
  return out
}

/** 即时预览编辑中的行内 Markdown 实时预览 HTML（保留标记占位以对齐光标） */
export function renderInlinePreview(text: string): string {
  return renderInlineSegment(text)
}

/** 统计中英文字符数 */
export function countWords(text: string): number {
  const cjk = text.match(/[\u3400-\u9fa5\uf900-\ufaff]/g)?.length ?? 0
  const words = text
    .replace(/[\u3400-\u9fa5\uf900-\ufaff]/g, ' ')
    .match(/[A-Za-z0-9_'-]+/g)?.length ?? 0
  return cjk + words
}
