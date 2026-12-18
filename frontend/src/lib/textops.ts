/**
 * 编辑器文本操作工具集。
 * 所有修改都通过 execCommand('insertText') 完成，以保证浏览器原生撤销/重做栈可用。
 */

export interface BlockInfo {
  lineStart: number
  lineEnd: number
  block: string
  start: number
  end: number
}

function getBlock(el: HTMLTextAreaElement): BlockInfo {
  const value = el.value
  const start = el.selectionStart
  const end = el.selectionEnd
  const lineStart = value.lastIndexOf('\n', start - 1) + 1
  let lineEnd = value.indexOf('\n', end)
  if (lineEnd === -1) lineEnd = value.length
  return { lineStart, lineEnd, block: value.slice(lineStart, lineEnd), start, end }
}

function replaceRange(
  el: HTMLTextAreaElement,
  start: number,
  end: number,
  text: string,
  selStart?: number,
  selEnd?: number,
): void {
  el.focus()
  el.setSelectionRange(start, end)
  if (text.length === 0) {
    document.execCommand('delete')
  } else {
    document.execCommand('insertText', false, text)
  }
  if (selStart !== undefined) {
    el.setSelectionRange(selStart, selEnd ?? selStart)
  }
}

/** 对选中行应用变换，并尽量保持光标位置 */
function transformLines(el: HTMLTextAreaElement, transform: (lines: string[]) => string[]): void {
  const { lineStart, block, start } = getBlock(el)
  const lines = block.split('\n')
  const newLines = transform([...lines])
  const newBlock = newLines.join('\n')
  if (newBlock === block) return

  const caretOffset = start - lineStart
  const caretLine = block.slice(0, caretOffset).split('\n').length - 1
  const caretCol = caretOffset - (block.lastIndexOf('\n', caretOffset - 1) + 1)
  const safeLine = Math.min(caretLine, newLines.length - 1)
  const delta = newLines[safeLine].length - lines[safeLine].length
  let newCol = caretCol + delta
  if (newCol < 0) newCol = 0
  if (newCol > newLines[safeLine].length) newCol = newLines[safeLine].length
  const newLineStart = newLines.slice(0, safeLine).reduce((acc, line) => acc + line.length + 1, 0)

  replaceRange(el, lineStart, lineStart + block.length, newBlock, lineStart + newLineStart + newCol)
}

/** 在选区两侧包裹标记（选区内已有标记时移除） */
export function wrapInline(
  el: HTMLTextAreaElement,
  before: string,
  after: string,
  placeholder = '',
): void {
  const value = el.value
  const start = el.selectionStart
  const end = el.selectionEnd
  const selected = value.slice(start, end)

  const outerStart = start - before.length
  if (
    outerStart >= 0 &&
    value.slice(outerStart, start) === before &&
    value.slice(end, end + after.length) === after
  ) {
    replaceRange(el, outerStart, end + after.length, selected, outerStart, outerStart + selected.length)
    return
  }

  if (selected.startsWith(before) && selected.endsWith(after) && selected.length > before.length + after.length) {
    const inner = selected.slice(before.length, selected.length - after.length)
    replaceRange(el, start, end, inner, start, start + inner.length)
    return
  }

  if (selected.length === 0) {
    const text = before + placeholder + after
    replaceRange(el, start, end, text, start + before.length, start + before.length + placeholder.length)
    return
  }

  const text = before + selected + after
  replaceRange(el, start, end, text, start + before.length, start + before.length + selected.length)
}

/** 设置标题级别，level=0 表示普通段落 */
export function setHeading(el: HTMLTextAreaElement, level: number): void {
  transformLines(el, (lines) =>
    lines.map((line) => {
      const stripped = line.replace(/^\s{0,3}#{1,6}\s+/, '')
      if (level === 0) return stripped
      return '#'.repeat(level) + ' ' + stripped
    }),
  )
}

/** 提升或降低标题级别 */
export function changeHeadingLevel(el: HTMLTextAreaElement, delta: number): void {
  const { block } = getBlock(el)
  const firstLine = block.split('\n')[0] ?? ''
  const match = /^\s{0,3}(#{1,6})\s+/.exec(firstLine)
  const current = match ? match[1].length : 0
  let next: number
  if (delta < 0) {
    next = current === 0 ? 1 : current - 1
  } else {
    next = current === 0 ? 6 : Math.min(6, current + 1)
  }
  setHeading(el, next)
}

export type PrefixKind = 'quote' | 'ul' | 'ol' | 'task'

const PREFIX_PATTERNS: Record<PrefixKind, RegExp> = {
  quote: /^\s{0,3}>\s?/,
  ul: /^\s{0,3}[-*+]\s+(?!\[[ xX]\])/,
  ol: /^\s{0,3}\d+[.)]\s+/,
  task: /^\s{0,3}[-*+]\s+\[[ xX]\]\s+/,
}

/** 切换引用 / 列表前缀 */
export function togglePrefix(el: HTMLTextAreaElement, kind: PrefixKind): void {
  const pattern = PREFIX_PATTERNS[kind]
  const labels: Record<PrefixKind, string> = {
    quote: '> ',
    ul: '- ',
    ol: '1. ',
    task: '- [ ] ',
  }
  transformLines(el, (lines) => {
    const meaningful = lines.filter((line) => line.trim().length > 0)
    const allPrefixed = meaningful.length > 0 && meaningful.every((line) => pattern.test(line))
    if (allPrefixed) {
      return lines.map((line) => line.replace(pattern, ''))
    }
    return lines.map((line) => {
      if (line.trim().length === 0) return labels[kind].trimEnd()
      const cleaned = line.replace(PREFIX_PATTERNS.ul, '').replace(PREFIX_PATTERNS.ol, '').replace(PREFIX_PATTERNS.task, '')
      return labels[kind] + cleaned
    })
  })
}

/** 列表缩进：delta>0 增加两个空格，delta<0 减少 */
export function indentLines(el: HTMLTextAreaElement, delta: number): void {
  transformLines(el, (lines) =>
    lines.map((line) => {
      if (delta > 0) {
        return line.trim().length === 0 ? line : '  ' + line
      }
      if (line.startsWith('  ')) return line.slice(2)
      if (line.startsWith('\t')) return line.slice(1)
      if (line.startsWith(' ')) return line.slice(1)
      return line
    }),
  )
}

/** 在光标处插入独立块（自动补空行），caretOffset 指定插入后的光标位置 */
export function insertBlock(el: HTMLTextAreaElement, text: string, caretOffset?: number): void {
  const value = el.value
  const start = el.selectionStart
  const end = el.selectionEnd
  const before = value.slice(0, start)
  const after = value.slice(end)

  let prefix = ''
  if (before.length > 0) {
    if (before.endsWith('\n\n')) prefix = ''
    else if (before.endsWith('\n')) prefix = '\n'
    else prefix = '\n\n'
  }

  let suffix = ''
  if (after.length > 0) {
    if (after.startsWith('\n\n')) suffix = ''
    else if (after.startsWith('\n')) suffix = '\n'
    else suffix = '\n\n'
  }

  const full = prefix + text + suffix
  const caret = prefix.length + (caretOffset === undefined ? text.length : caretOffset)
  replaceRange(el, start, end, full, start + caret)
}

/** 在当前行下方插入新段落 */
export function insertParagraphBelow(el: HTMLTextAreaElement): void {
  const value = el.value
  const start = el.selectionStart
  const lineEnd = value.indexOf('\n', start)
  const insertAt = lineEnd === -1 ? value.length : lineEnd
  const needBlank = value[insertAt + 1] === '\n'
  const text = needBlank ? '\n' : '\n\n'
  replaceRange(el, insertAt, insertAt, text, insertAt + text.length)
}

/** 清除行内样式 */
export function clearInlineStyles(el: HTMLTextAreaElement): void {
  const { lineStart, block, start, end } = getBlock(el)
  const hasSelection = end > start
  const target = hasSelection ? el.value.slice(start, end) : block
  const cleaned = target
    .replace(/\*\*\*(.+?)\*\*\*/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '$1')
    .replace(/(?<!_)_(?!_)(.+?)(?<!_)_(?!_)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/<\/?u>/g, '')
    .replace(/<!--|-->/g, '')

  if (hasSelection) {
    replaceRange(el, start, end, cleaned, start, start + cleaned.length)
  } else {
    replaceRange(el, lineStart, lineStart + block.length, cleaned, lineStart + cleaned.length)
  }
}

/** 插入表格 */
export function insertTable(el: HTMLTextAreaElement, rows: number, cols: number, align: 'left' | 'center' | 'right' | 'none'): void {
  const dash = (i: number): string => {
    if (align === 'none' || i === 0) {
      return align === 'center' ? ':---:' : align === 'right' ? '---:' : align === 'left' ? ':---' : '---'
    }
    return align === 'center' ? ':---:' : align === 'right' ? '---:' : align === 'left' ? ':---' : '---'
  }
  const header = '| ' + Array.from({ length: cols }, (_, i) => `列${i + 1}`).join(' | ') + ' |'
  const divider = '| ' + Array.from({ length: cols }, (_, i) => dash(i)).join(' | ') + ' |'
  const body = Array.from({ length: Math.max(1, rows) }, () => '| ' + Array.from({ length: cols }, () => '   ').join(' | ') + ' |')
  const text = [header, divider, ...body].join('\n')
  insertBlock(el, text, text.length)
}

interface TableRange {
  startIndex: number
  endIndex: number
  lines: string[]
}

function getTableRange(el: HTMLTextAreaElement): TableRange | null {
  const value = el.value
  const caret = el.selectionStart
  const allLines = value.split('\n')
  let lineIndex = value.slice(0, caret).split('\n').length - 1
  if (!allLines[lineIndex]?.trim().startsWith('|')) return null
  let startIndex = lineIndex
  let endIndex = lineIndex
  while (startIndex > 0 && allLines[startIndex - 1].trim().startsWith('|')) startIndex--
  while (endIndex < allLines.length - 1 && allLines[endIndex + 1].trim().startsWith('|')) endIndex++
  const lines = allLines.slice(startIndex, endIndex + 1)
  if (lines.length < 2) return null
  return { startIndex, endIndex, lines }
}

function replaceLines(el: HTMLTextAreaElement, startIndex: number, endIndex: number, lines: string[]): void {
  const value = el.value
  const before = value.split('\n').slice(0, startIndex).join('\n')
  const after = value.split('\n').slice(endIndex + 1).join('\n')
  const start = before.length === 0 ? 0 : before.length + 1
  const end = after.length === 0 ? value.length : value.length - after.length - 1
  const text = lines.join('\n')
  replaceRange(el, start, end, text, start + text.length)
}

function countCells(line: string): number {
  return Math.max(0, line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').length)
}

/** 在表格当前行下方插入一行 */
export function tableInsertRow(el: HTMLTextAreaElement): void {
  const range = getTableRange(el)
  if (!range) return
  const value = el.value
  const caretLine = value.slice(0, el.selectionStart).split('\n').length - 1
  const relative = Math.max(0, caretLine - range.startIndex)
  const cells = countCells(range.lines[relative] ?? range.lines[0])
  const newRow = '|' + Array.from({ length: cells }, () => '   |').join('')
  const lines = [...range.lines]
  lines.splice(relative + 1, 0, newRow)
  replaceLines(el, range.startIndex, range.endIndex, lines)
}

/** 在表格右侧插入一列 */
export function tableInsertColumn(el: HTMLTextAreaElement): void {
  const range = getTableRange(el)
  if (!range) return
  const lines = range.lines.map((line, index) => {
    const trimmed = line.trim()
    const separator = /^\|?[\s:-]+\|/.test(trimmed) || /^[\s|:-]+$/.test(trimmed)
    const cell = index === 0 ? ' 列 ' : separator ? ' --- ' : '   '
    if (trimmed.endsWith('|')) return trimmed.slice(0, -1) + '|' + cell + '|'
    return trimmed + '|' + cell + '|'
  })
  replaceLines(el, range.startIndex, range.endIndex, lines)
}

/** 删除当前表格 */
export function tableRemove(el: HTMLTextAreaElement): void {
  const range = getTableRange(el)
  if (!range) return
  const allLines = el.value.split('\n')
  const before = allLines.slice(0, range.startIndex).join('\n')
  const start = range.startIndex === 0 ? 0 : before.length + 1
  const end = allLines.slice(0, range.endIndex + 1).join('\n').length
  const text = allLines.slice(range.endIndex + 1).join('\n')
  replaceRange(el, start, end, text, start)
}

/** 勾选 / 取消当前行的任务状态 */
export function setTaskState(el: HTMLTextAreaElement, done: boolean): void {
  transformLines(el, (lines) =>
    lines.map((line) => {
      const match = /^(\s{0,3}[-*+]\s+\[)([ xX])(\])/.exec(line)
      if (match) return line.replace(/\[[ xX]\]/, done ? '[x]' : '[ ]')
      const cleaned = line.replace(/^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/, '')
      return `- [${done ? 'x' : ' '}] ${cleaned}`
    }),
  )
}

export interface LinkInfo {
  text: string
  url: string
  start: number
  end: number
}

/** 获取光标所在的链接信息 */
export function getLinkAtCursor(el: HTMLTextAreaElement): LinkInfo | null {
  const value = el.value
  const caret = el.selectionStart
  const lineStart = value.lastIndexOf('\n', caret - 1) + 1
  let lineEnd = value.indexOf('\n', caret)
  if (lineEnd === -1) lineEnd = value.length
  const line = value.slice(lineStart, lineEnd)
  const regex = /\[([^\]]*)\]\(([^)\s]+)\)/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(line)) !== null) {
    const globalStart = lineStart + match.index
    if (caret >= globalStart && caret <= globalStart + match[0].length) {
      return {
        text: match[1],
        url: match[2],
        start: globalStart,
        end: globalStart + match[0].length,
      }
    }
  }
  return null
}

/** 移除光标所在链接的标记，仅保留文字 */
export function removeLinkMarkup(el: HTMLTextAreaElement): void {
  const link = getLinkAtCursor(el)
  if (!link) return
  replaceRange(el, link.start, link.end, link.text, link.start, link.start + link.text.length)
}

/** 插入链接 */
export function insertLink(el: HTMLTextAreaElement, text: string, url: string): void {
  const selected = el.value.slice(el.selectionStart, el.selectionEnd)
  const label = text || selected || '链接文字'
  const markup = `[${label}](${url || 'https://'})`
  replaceRange(el, el.selectionStart, el.selectionEnd, markup, el.selectionStart + markup.length)
}

/** 插入图片 */
export function insertImage(el: HTMLTextAreaElement, alt: string, src: string): void {
  const markup = `![${alt}](${src})`
  replaceRange(el, el.selectionStart, el.selectionEnd, markup, el.selectionStart + markup.length)
}

export function undo(): void {
  document.execCommand('undo')
}

export function redo(): void {
  document.execCommand('redo')
}

export function cutSelection(el: HTMLTextAreaElement): void {
  el.focus()
  document.execCommand('cut')
}

export function copySelection(el: HTMLTextAreaElement): void {
  el.focus()
  document.execCommand('copy')
}

export async function pasteClipboard(el: HTMLTextAreaElement): Promise<void> {
  el.focus()
  try {
    const text = await navigator.clipboard.readText()
    if (text) {
      replaceRange(el, el.selectionStart, el.selectionEnd, text, el.selectionStart + text.length)
    }
  } catch {
    document.execCommand('paste')
  }
}
