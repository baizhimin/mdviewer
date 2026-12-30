<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  CODE_LANGUAGES,
  canonicalCodeLang,
  highlightCode,
  renderBlocks,
  renderInlinePreview,
  type DocBlock,
} from '../lib/markdown'
import { locale, t } from '../lib/i18n'
import { diagramKindForLang, observeDiagramTheme, renderDiagramsIn } from '../lib/diagrams'

type BlockKind = 'paragraph' | 'heading' | 'quote' | 'list' | 'ol' | 'task' | 'code' | 'math' | 'raw'
type ListKind = 'list' | 'ol' | 'task'

interface ListItem {
  text: string
  depth: number
  kind: ListKind
  checked: boolean
}

interface EditState {
  startLine: number
  endLine: number
  kind: BlockKind
  level: number
  lang: string
  text: string
  /** 任务列表每行的勾选状态（仅用于非结构化列表的兼容路径） */
  checks?: boolean[]
  /** 结构化列表项，列表块编辑时按项渲染 */
  items?: ListItem[]
}

interface DisplayItem {
  key: string
  block?: DocBlock
  editor?: boolean
}

const props = defineProps<{
  content: string
  zoom: number
}>()

const emit = defineEmits<{
  (e: 'update:content', value: string): void
  (e: 'caret', info: { line: number; column: number }): void
  (e: 'heading', id: string): void
}>()

const blocks = ref<DocBlock[]>([])
const active = ref<EditState | null>(null)
const textarea = ref<HTMLTextAreaElement | null>(null)
const activeItemIndex = ref(0)
const itemTextareas: (HTMLTextAreaElement | null)[] = []
const hideLangHint = ref(false)
/** 输入法组合输入状态：期间只同步文本，不刷新 Markdown 文档，避免打断拼音与闪烁 */
let composing = false
let compositionDirty = false

function setTextarea(el: any): void {
  textarea.value = (el as HTMLTextAreaElement) ?? null
}
function setItemTextarea(el: any, index: number): void {
  const node = (el as HTMLTextAreaElement) ?? null
  itemTextareas[index] = node
  if (node) autoResize(node)
}
const container = ref<HTMLElement | null>(null)
const diagramPreview = ref<HTMLElement | null>(null)

/** 代码块正在编辑图表语法时，实时显示渲染预览 */
const diagramPreviewKind = computed(() => {
  const state = active.value
  if (!state || state.kind !== 'code') return ''
  return diagramKindForLang(state.lang)
})

let diagramPreviewTimer: number | null = null
watch(
  () => {
    const state = active.value
    if (!state || state.kind !== 'code') return null
    return [state.lang, state.text] as const
  },
  () => {
    if (diagramPreviewTimer !== null) {
      window.clearTimeout(diagramPreviewTimer)
      diagramPreviewTimer = null
    }
    if (!diagramPreviewKind.value) return
    diagramPreviewTimer = window.setTimeout(async () => {
      diagramPreviewTimer = null
      await nextTick()
      if (diagramPreview.value) await renderDiagramsIn(diagramPreview.value, { force: true })
    }, 300)
  },
)

const past = ref<string[]>([])
const future = ref<string[]>([])
let snapshot = ''
let docText = props.content
let rendered = ''

function refresh(): void {
  blocks.value = renderBlocks(docText).blocks
  rendered = docText
}

let stopDiagramTheme: (() => void) | null = null

onMounted(() => {
  void nextTick().then(() => {
    if (container.value) return renderDiagramsIn(container.value)
  })
  stopDiagramTheme = observeDiagramTheme(() => container.value)
})

onUnmounted(() => {
  stopDiagramTheme?.()
})

watch(blocks, async () => {
  await nextTick()
  if (container.value) await renderDiagramsIn(container.value)
})

watch(
  () => props.content,
  (value) => {
    docText = value
    if (value !== rendered) refresh()
  },
  { immediate: true },
)

watch(locale, () => {
  if (active.value) commit()
  else refresh()
})

const items = computed<DisplayItem[]>(() => {
  const state = active.value
  const list: DisplayItem[] = []
  let placed = false
  for (const block of blocks.value) {
    if (state && !placed && block.start > state.startLine) {
      list.push({ key: 'editor', editor: true })
      placed = true
    }
    if (state && block.start === state.startLine) {
      if (!placed) {
        list.push({ key: 'editor', editor: true })
        placed = true
      }
      continue
    }
    list.push({ key: `${block.start}-${block.type}`, block })
  }
  if (state && !placed) list.push({ key: 'editor', editor: true })
  return list
})

const activeList = computed<ListItem[]>(() => {
  const state = active.value
  return isListState(state) ? state.items : []
})

const editorClass = computed(() => {
  const state = active.value
  if (!state) return ''
  return [`ed-${state.kind}`, state.kind === 'heading' ? `ed-level-${state.level}` : '']
})

/** 当前编辑块的实时行内 Markdown 预览（加粗/斜体/删除线/行内代码） */
const inlinePreviewHtml = computed(() => {
  const state = active.value
  if (!state) return ''
  return renderInlinePreview(state.text)
})

const editorStyle = computed(() => ({
  fontSize: stateFontSize(active.value),
}))

function stateFontSize(state: EditState | null): string {
  if (!state || state.kind !== 'heading') return 'inherit'
  const sizes: Record<number, string> = { 1: '2em', 2: '1.5em', 3: '1.25em', 4: '1.1em', 5: '1em', 6: '0.95em' }
  return sizes[state.level] ?? '1em'
}

function isListKind(kind: BlockKind): kind is ListKind {
  return kind === 'list' || kind === 'ol' || kind === 'task'
}

function isListState(state: EditState | null): state is EditState & { items: ListItem[] } {
  return !!state && isListKind(state.kind) && Array.isArray(state.items)
}

/* ---------------- 解析 / 序列化 ---------------- */

function indentColumns(raw: string): number {
  let col = 0
  for (const ch of raw) {
    if (ch === '\t') col += 4
    else col += 1
  }
  return col
}

function parseListItems(lines: string[]): ListItem[] {
  const result: ListItem[] = []
  const stack: number[] = [0]
  let firstCol: number | null = null

  for (const line of lines) {
    const match = /^([ \t]*)([-*+]|\d+[.)])[ \t]+(.*)$/.exec(line)
    if (!match) {
      if (result.length > 0 && line.trim() !== '') {
        result[result.length - 1].text += '\n' + line.trim()
      }
      continue
    }
    const col = indentColumns(match[1])
    if (firstCol === null) firstCol = col
    const rel = Math.max(0, col - firstCol)
    while (stack.length > 1 && rel < stack[stack.length - 1]) stack.pop()
    if (rel > stack[stack.length - 1]) stack.push(rel)
    const depth = stack.length - 1

    const marker = match[2]
    let body = match[3] ?? ''
    let kind: ListKind
    let checked = false
    if (/^\d/.test(marker)) {
      kind = 'ol'
    } else {
      const taskMatch = /^\[([ xX])\](?:\s+([\s\S]*))?$/.exec(body)
      if (taskMatch) {
        kind = 'task'
        checked = taskMatch[1].toLowerCase() === 'x'
        body = taskMatch[2] ?? ''
      } else {
        kind = 'list'
      }
    }
    result.push({ text: body, depth, kind, checked })
  }
  return result
}

function serializeListItems(items: ListItem[]): string[] {
  if (items.length === 0) return ['']
  const lines: string[] = []
  const lastAtDepth = new Map<number, { kind: ListKind; n: number }>()

  for (const item of items) {
    for (const depth of Array.from(lastAtDepth.keys())) {
      if (depth > item.depth) lastAtDepth.delete(depth)
    }
    const prev = lastAtDepth.get(item.depth)
    let marker = '- '
    if (item.kind === 'task') {
      marker = `- [${item.checked ? 'x' : ' '}] `
      lastAtDepth.set(item.depth, { kind: 'task', n: 0 })
    } else if (item.kind === 'ol') {
      const n = prev && prev.kind === 'ol' ? prev.n + 1 : 1
      lastAtDepth.set(item.depth, { kind: 'ol', n })
      marker = `${n}. `
    } else {
      lastAtDepth.set(item.depth, { kind: 'list', n: 0 })
    }
    const indent = '  '.repeat(Math.max(0, item.depth))
    const textLines = item.text.split('\n')
    lines.push(indent + marker + (textLines[0] ?? ''))
    for (let i = 1; i < textLines.length; i++) {
      lines.push(indent + ' '.repeat(marker.length) + textLines[i])
    }
  }
  return lines
}

function parseBlock(type: string, lines: string[]): EditState {
  const state: EditState = { startLine: 0, endLine: 0, kind: 'paragraph', level: 0, lang: '', text: '' }
  const first = lines[0] ?? ''

  if (type === 'heading_open') {
    const match = /^(#{1,6})\s+(.*)$/.exec(first)
    state.kind = 'heading'
    state.level = match ? match[1].length : 1
    state.text = match ? [match[2], ...lines.slice(1)].join('\n') : lines.join('\n')
    return state
  }
  if (type === 'blockquote_open') {
    state.kind = 'quote'
    state.text = lines.map((line) => line.replace(/^\s{0,3}>\s?/, '')).join('\n')
    return state
  }
  if (type === 'bullet_list_open' || type === 'ordered_list_open') {
    const parsed = parseListItems(lines)
    state.items = parsed
    if (type === 'ordered_list_open') {
      state.kind = 'ol'
    } else if (parsed.length > 0 && parsed.every((item) => item.kind === 'task')) {
      state.kind = 'task'
    } else {
      state.kind = 'list'
    }
    return state
  }
  if (type === 'fence') {
    state.kind = 'code'
    const match = /^```(.*)$/.exec(first)
    state.lang = match ? match[1].trim() : ''
    const inner = lines.slice(1)
    if (inner.length > 0 && /^```\s*$/.test(inner[inner.length - 1])) inner.pop()
    state.text = inner.join('\n')
    return state
  }
  if (type === 'math_block') {
    state.kind = 'math'
    const inner = first.trim() === '$$' ? lines.slice(1) : lines
    if (inner.length > 0 && inner[inner.length - 1].trim() === '$$') inner.pop()
    state.text = inner.join('\n')
    return state
  }
  if (type === 'paragraph_open') {
    state.kind = 'paragraph'
    state.text = lines.join('\n')
    return state
  }
  state.kind = 'raw'
  state.text = lines.join('\n')
  return state
}

function serialize(state: EditState): string[] {
  if (isListState(state)) return serializeListItems(state.items)
  const textLines = state.text.split('\n')
  switch (state.kind) {
    case 'heading': {
      const [head, ...rest] = textLines
      return ['#'.repeat(state.level) + ' ' + (head ?? ''), ...rest]
    }
    case 'quote':
      return textLines.map((line) => (line.length > 0 ? '> ' + line : '>'))
    case 'list':
      return textLines.map((line) => (line.length > 0 ? '- ' + line : ''))
    case 'task':
      return textLines.map((line, index) =>
        line.length > 0 ? `- [${state.checks?.[index] ? 'x' : ' '}] ${line}` : '',
      )
    case 'ol':
      return textLines.map((line, index) => (line.length > 0 ? `${index + 1}. ` + line : ''))
    case 'code':
      return ['```' + state.lang, ...textLines, '```']
    case 'math':
      return ['$$', ...textLines, '$$']
    default:
      return textLines
  }
}

/* ---------------- 编辑流程 ---------------- */

function autoResize(el: HTMLTextAreaElement): void {
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

function autoResizeMain(): void {
  const el = textarea.value
  if (el) autoResize(el)
}

function resizeItemTextareas(): void {
  for (const el of itemTextareas) {
    if (el) autoResize(el)
  }
}

function focusItem(index: number, caret: number | 'end' = 'end'): void {
  activeItemIndex.value = index
  nextTick(() => {
    resizeItemTextareas()
    const el = itemTextareas[index]
    if (!el) return
    el.focus()
    const pos = caret === 'end' ? el.value.length : Math.max(0, Math.min(caret, el.value.length))
    el.setSelectionRange(pos, pos)
    reportItemCaret(index)
  })
}

function clampItemIndex(index: number): number {
  const count = active.value?.items?.length ?? 0
  if (count === 0) return 0
  return Math.max(0, Math.min(index, count - 1))
}

function beginEdit(block: DocBlock, itemIndex = 0): void {
  if (active.value) return
  const lines = docText.split('\n').slice(block.start, block.end)
  const state = parseBlock(block.type, lines)
  state.startLine = block.start
  state.endLine = block.end
  snapshot = docText
  hideLangHint.value = false
  active.value = state
  if (isListState(state)) {
    const target = clampItemIndex(itemIndex)
    itemTextareas.length = 0
    activeItemIndex.value = target
    focusItem(target)
    return
  }
  activeItemIndex.value = 0
  nextTick(() => {
    const el = textarea.value
    if (!el) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
    autoResize(el)
  })
}

function resolveClickedItemIndex(block: DocBlock, event?: MouseEvent): number {
  if (!event || (block.type !== 'bullet_list_open' && block.type !== 'ordered_list_open')) return 0
  const target = event.target as HTMLElement | null
  const li = target?.closest('li')
  const wrapper = target?.closest('.blk')
  if (!li || !wrapper) return 0
  const lis = Array.from(wrapper.querySelectorAll('li'))
  const index = lis.indexOf(li)
  return index >= 0 ? index : 0
}

function beginEditByBlock(block: DocBlock, event?: MouseEvent): void {
  const itemIndex = resolveClickedItemIndex(block, event)
  if (active.value) {
    if (block.start === active.value.startLine) return
    commit()
    const fresh = blocks.value.find((item) => item.start === block.start) ?? block
    beginEdit(fresh, itemIndex)
    return
  }
  beginEdit(block, itemIndex)
}

function startEmpty(): void {
  if (active.value) return
  snapshot = docText
  active.value = { startLine: 0, endLine: 0, kind: 'paragraph', level: 0, lang: '', text: '' }
  activeItemIndex.value = 0
  hideLangHint.value = false
  nextTick(() => textarea.value?.focus())
}

/** 点击文档空白处，在末尾新建段落并开始输入 */
function startAtEnd(): void {
  if (active.value) return
  const lines = docText.split('\n')
  const insertAt = lines.length
  lines.push('', '')
  docText = lines.join('\n')
  snapshot = docText
  active.value = { startLine: insertAt + 1, endLine: insertAt + 2, kind: 'paragraph', level: 0, lang: '', text: '' }
  activeItemIndex.value = 0
  refresh()
  emit('update:content', docText)
  nextTick(() => {
    const el = textarea.value
    if (!el) return
    el.focus()
    el.setSelectionRange(0, 0)
  })
}

function syncSource(): void {
  const state = active.value
  if (!state) return
  const lines = docText.split('\n')
  const newLines = serialize(state)
  lines.splice(state.startLine, state.endLine - state.startLine, ...newLines)
  state.endLine = state.startLine + newLines.length
  docText = lines.join('\n')
  refresh()
  emit('update:content', docText)
}

/** 输入过程中识别 Markdown 快捷语法（兼容全角符号与中文输入法） */
function detectShortcut(state: EditState): boolean {
  if (state.kind !== 'paragraph') return false
  const text = state.text
  if (text.includes('\n')) return false
  let match: RegExpExecArray | null
  if ((match = /^([#＃]{1,6})\s([\s\S]*)$/.exec(text))) {
    state.kind = 'heading'
    state.level = match[1].length
    state.text = match[2]
    return true
  }
  if ((match = /^[>＞]\s([\s\S]*)$/.exec(text))) {
    state.kind = 'quote'
    state.text = match[1]
    return true
  }
  if ((match = /^[-*+－＋＊]\s[\[［][ xX　][\]］]\s([\s\S]*)$/.exec(text))) {
    state.kind = 'task'
    state.text = ''
    state.items = [{ text: match[1], depth: 0, kind: 'task', checked: false }]
    return true
  }
  if ((match = /^[-*+－＋＊]\s([\s\S]*)$/.exec(text))) {
    state.kind = 'list'
    state.text = ''
    state.items = [{ text: match[1], depth: 0, kind: 'list', checked: false }]
    return true
  }
  if ((match = /^[0-9０-９]+[.)．。）]\s([\s\S]*)$/.exec(text))) {
    state.kind = 'ol'
    state.text = ''
    state.items = [{ text: match[1], depth: 0, kind: 'ol', checked: false }]
    return true
  }
  if ((match = /^[`｀]{3}([A-Za-z0-9+#_-]*)$/.exec(text))) {
    state.kind = 'code'
    state.lang = match[1]
    state.text = ''
    hideLangHint.value = false
    return true
  }
  if (/^[$＄]{2}$/.test(text)) {
    state.kind = 'math'
    state.text = ''
    return true
  }
  return false
}

function onCompositionStart(): void {
  composing = true
  compositionDirty = false
}

function onCompositionEnd(event: Event): void {
  composing = false
  onInput(event)
}

function onInput(event: Event): void {
  const el = event.target as HTMLTextAreaElement
  const state = active.value
  if (!state) return
  const isCompositionEnd = event.type === 'compositionend'
  // 输入法组合输入（拼音）期间：仅同步控件状态，不触发文档刷新，避免拼音被重置和闪烁
  if (composing || (event.type === 'input' && (event as InputEvent).isComposing)) {
    state.text = el.value
    compositionDirty = true
    return
  }
  // 组合输入结束后的补发 input（值未变化）直接忽略，避免重复刷新
  if (!isCompositionEnd && !compositionDirty && el.value === state.text) return
  compositionDirty = false
  const previous = state.text
  state.text = el.value
  if (state.kind === 'paragraph' && detectShortcut(state)) {
    const removed = Math.max(0, previous.length - state.text.length)
    const caret = Math.max(0, el.selectionStart - removed)
    if (isListState(state)) {
      itemTextareas.length = 0
      activeItemIndex.value = 0
      syncSource()
      focusItem(0, caret)
      return
    }
    if ((state.kind as BlockKind) === 'code') {
      syncSource()
      nextTick(() => {
        autoResizeMain()
        const codeEl = textarea.value
        if (!codeEl) return
        codeEl.focus()
        codeEl.setSelectionRange(0, 0)
        autoResize(codeEl)
        reportCaret()
      })
      return
    }
    el.value = state.text
    el.setSelectionRange(caret, caret)
  }
  autoResize(el)
  syncSource()
  reportCaret()
}

/* ---------------- 列表编辑 ---------------- */

function onItemFocus(index: number): void {
  activeItemIndex.value = index
  reportItemCaret(index)
}

function onItemCompositionEnd(index: number, event: Event): void {
  composing = false
  onItemInput(index, event)
}

function onItemInput(index: number, event: Event): void {
  const state = active.value
  const item = state?.items?.[index]
  if (!state || !item) return
  const el = event.target as HTMLTextAreaElement
  const isCompositionEnd = event.type === 'compositionend'
  if (composing || (event.type === 'input' && (event as InputEvent).isComposing)) {
    item.text = el.value
    activeItemIndex.value = index
    compositionDirty = true
    return
  }
  if (!isCompositionEnd && !compositionDirty && el.value === item.text) return
  compositionDirty = false
  item.text = el.value
  activeItemIndex.value = index
  autoResize(el)
  syncSource()
  reportItemCaret(index)
}

function orderedNumber(index: number): number {
  const list = active.value?.items ?? []
  const target = list[index]
  if (!target) return 1
  let n = 1
  for (let i = index - 1; i >= 0; i--) {
    const item = list[i]
    if (item.depth < target.depth) break
    if (item.depth === target.depth) {
      if (item.kind === 'ol') n++
      else break
    }
  }
  return n
}

function toggleTask(index: number): void {
  const item = active.value?.items?.[index]
  if (!item) return
  item.checked = !item.checked
  syncSource()
}

function findItemAtDepth(list: ListItem[], index: number, depth: number): ListItem | null {
  for (let i = index - 1; i >= 0; i--) {
    const item = list[i]
    if (item.depth === depth) return item
    if (item.depth < depth) break
  }
  return null
}

function changeItemDepth(index: number, delta: number): void {
  const state = active.value
  if (!state || !isListState(state)) return
  const list = state.items
  const item = list[index]
  if (!item) return
  const el = itemTextareas[index]
  const caret = el?.selectionStart ?? item.text.length

  if (delta > 0) {
    const maxDepth = index === 0 ? 0 : list[index - 1].depth + 1
    if (item.depth >= maxDepth) return
    const oldDepth = item.depth
    item.depth = oldDepth + 1
    for (let i = index + 1; i < list.length; i++) {
      if (list[i].depth > oldDepth) list[i].depth += 1
      else break
    }
  } else {
    if (item.depth <= 0) return
    const oldDepth = item.depth
    const newDepth = oldDepth - 1
    item.depth = newDepth
    for (let i = index + 1; i < list.length; i++) {
      if (list[i].depth > oldDepth) list[i].depth -= 1
      else break
    }
    if (item.text === '') {
      const parent = findItemAtDepth(list, index, newDepth)
      if (parent) {
        item.kind = parent.kind
        item.checked = false
      }
    }
  }
  syncSource()
  focusItem(index, caret)
}

function handleItemEnter(index: number, event: KeyboardEvent): void {
  const state = active.value
  if (!state || !isListState(state)) return
  const list = state.items
  const item = list[index]
  if (!item) return
  const el = event.target as HTMLTextAreaElement
  event.preventDefault()

  if (item.text === '') {
    if (item.depth > 0) {
      const newDepth = item.depth - 1
      const parent = findItemAtDepth(list, index, newDepth)
      item.depth = newDepth
      if (parent) {
        item.kind = parent.kind
        item.checked = false
      }
      syncSource()
      focusItem(index)
      return
    }
    exitListFromEmptyItem(index)
    return
  }

  const pos = el.selectionStart
  const head = item.text.slice(0, pos)
  const tail = item.text.slice(pos)
  item.text = head
  const nextItem: ListItem = { text: tail, depth: item.depth, kind: item.kind, checked: false }
  list.splice(index + 1, 0, nextItem)
  activeItemIndex.value = index + 1
  syncSource()
  focusItem(index + 1, 0)
}

function exitListFromEmptyItem(index: number): void {
  const state = active.value
  if (!state || !isListState(state)) return
  const remaining = state.items.filter((_, i) => i !== index)

  if (remaining.length === 0) {
    state.kind = 'paragraph'
    state.level = 0
    state.checks = undefined
    state.items = []
    state.text = ''
    syncSource()
    activeItemIndex.value = 0
    nextTick(() => {
      autoResizeMain()
      const el = textarea.value
      if (!el) return
      el.focus()
      reportCaret()
    })
    return
  }

  state.items = remaining
  activeItemIndex.value = Math.min(index, remaining.length - 1)
  syncSource()
  activateParagraphAfter(state.endLine)
}

/** 在当前块（已同步到 docText）之后创建并激活一个普通段落 */
function activateParagraphAfter(insertAt: number): void {
  const lines = docText.split('\n')
  let restStart = insertAt
  if (lines[restStart] === '') restStart++
  const rest = lines.slice(restStart)
  const hasFollowing = rest.some((line) => line.trim() !== '')
  const blanks = Array.from({ length: hasFollowing ? 3 : 2 }, () => '')
  docText = [...lines.slice(0, insertAt), ...blanks, ...rest].join('\n')
  const paraStartLine = insertAt + 1
  active.value = {
    startLine: paraStartLine,
    endLine: paraStartLine + 1,
    kind: 'paragraph',
    level: 0,
    lang: '',
    text: '',
  }
  activeItemIndex.value = 0
  refresh()
  emit('update:content', docText)
  nextTick(() => {
    autoResizeMain()
    const el = textarea.value
    if (!el) return
    el.focus()
    reportCaret()
  })
}

/** 代码块末尾空行按 Enter：退出代码块编辑并进入下方普通段落 */
function exitCodeBlock(): void {
  const state = active.value
  if (!state || state.kind !== 'code') return
  if (state.text.endsWith('\n')) state.text = state.text.slice(0, -1)
  syncSource()
  activateParagraphAfter(state.endLine)
}

function onItemKeyDown(index: number, event: KeyboardEvent): void {
  if (event.isComposing || composing) return
  const state = active.value
  if (!state || !isListState(state)) return
  activeItemIndex.value = index
  if (event.key === 'Escape') {
    event.preventDefault()
    commit()
    return
  }
  if (event.key === 'Tab') {
    event.preventDefault()
    changeItemDepth(index, event.shiftKey ? -1 : 1)
    return
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    if (event.isComposing) return
    const el = event.target as HTMLTextAreaElement
    if (el.selectionStart !== el.selectionEnd) return
    handleItemEnter(index, event)
  }
}

/* ---------------- 代码块高亮与语言选择 ---------------- */

const highlightedCode = computed(() => {
  const state = active.value
  if (!state || state.kind !== 'code') return ''
  return highlightCode(state.text, state.lang)
})

const codeLangValue = computed(() => {
  const lang = (active.value?.lang ?? '').trim()
  if (!lang) return ''
  const canonical = canonicalCodeLang(lang)
  return CODE_LANGUAGES.some((item) => item.value === canonical) ? canonical : lang
})

const codeLangIsCustom = computed(() => {
  const lang = (active.value?.lang ?? '').trim()
  if (!lang) return false
  const canonical = canonicalCodeLang(lang)
  return !CODE_LANGUAGES.some((item) => item.value === canonical)
})

const showLangHint = computed(() => {
  const state = active.value
  return !!state && state.kind === 'code' && !hideLangHint.value && !state.lang.trim() && state.text === ''
})

function selectCodeLang(value: string): void {
  const state = active.value
  if (!state || state.kind !== 'code') return
  state.lang = value
  hideLangHint.value = true
  syncSource()
  nextTick(() => {
    autoResizeMain()
    const el = textarea.value
    if (!el) return
    el.focus()
    autoResize(el)
    reportCaret()
  })
}

function onCodeLangChange(event: Event): void {
  selectCodeLang((event.target as HTMLSelectElement).value)
}

function dismissLangHint(): void {
  hideLangHint.value = true
  nextTick(() => textarea.value?.focus())
}

/* ---------------- 段落 / 格式命令 ---------------- */

/** 处理“段落”菜单命令：直接切换当前块的类型，避免源码标记重复 */
function handleCommand(command: string): boolean {
  const state = active.value
  if (!state) return false
  const finish = (): void => {
    syncSource()
    if (isListState(state)) {
      focusItem(clampItemIndex(activeItemIndex.value))
      return
    }
    nextTick(() => {
      autoResizeMain()
      const el = textarea.value
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    })
  }

  if (isListState(state)) {
    const list = state.items
    const idx = clampItemIndex(activeItemIndex.value)
    const current = list[idx]
    if (command === 'para.indent.in') {
      changeItemDepth(idx, 1)
      return true
    }
    if (command === 'para.indent.out') {
      changeItemDepth(idx, -1)
      return true
    }
    if (command === 'para.ul' || command === 'para.ol' || command === 'para.task') {
      const target: ListKind = command === 'para.ul' ? 'list' : command === 'para.ol' ? 'ol' : 'task'
      if (current) {
        if (current.kind === target) {
          state.kind = 'paragraph'
          state.level = 0
          state.text = list.map((item) => item.text).join('\n')
          state.items = []
          state.checks = undefined
        } else {
          current.kind = target
          if (target === 'task') current.checked = false
        }
      }
      finish()
      return true
    }
    if (command === 'para.task.todo' || command === 'para.task.done') {
      if (current) {
        current.kind = 'task'
        current.checked = command === 'para.task.done'
      }
      finish()
      return true
    }
    if (command === 'para.insertParagraph') {
      const newItem: ListItem = { text: '', depth: current?.depth ?? 0, kind: current?.kind ?? 'list', checked: false }
      list.splice(idx + 1, 0, newItem)
      activeItemIndex.value = idx + 1
      syncSource()
      focusItem(idx + 1)
      return true
    }
    // 其他块类型命令：把列表内容拍平后按普通段落转换
    state.text = list.map((item) => item.text).join('\n')
    state.items = []
    state.checks = undefined
    state.kind = 'paragraph'
  }

  if (/^para\.h[1-6]$/.test(command)) {
    state.kind = 'heading'
    state.level = Number(command.slice(-1))
    finish()
    return true
  }

  switch (command) {
    case 'para.paragraph':
      state.kind = 'paragraph'
      state.level = 0
      state.checks = undefined
      finish()
      return true
    case 'para.headingUp':
    case 'para.headingDown': {
      const delta = command === 'para.headingUp' ? -1 : 1
      if (state.kind !== 'heading') {
        state.kind = 'heading'
        state.level = delta > 0 ? 1 : 6
      } else {
        state.level = Math.min(6, Math.max(1, state.level + delta))
      }
      finish()
      return true
    }
    case 'para.quote':
    case 'para.ul':
    case 'para.ol':
    case 'para.task': {
      const target: BlockKind =
        command === 'para.quote' ? 'quote' : command === 'para.ul' ? 'list' : command === 'para.ol' ? 'ol' : 'task'
      if (state.kind === target) {
        state.kind = 'paragraph'
        state.checks = undefined
      } else {
        state.kind = target
        state.checks = target === 'task' ? state.text.split('\n').map(() => false) : undefined
      }
      finish()
      return true
    }
    case 'para.task.todo':
    case 'para.task.done': {
      const done = command === 'para.task.done'
      const count = state.text.split('\n').length
      state.kind = 'task'
      state.checks = Array.from({ length: count }, () => done)
      finish()
      return true
    }
    case 'para.codeBlock':
      state.kind = 'code'
      if (!state.lang) state.lang = ''
      hideLangHint.value = false
      finish()
      return true
    case 'para.mathBlock':
      state.kind = 'math'
      finish()
      return true
    case 'para.insertParagraph':
      splitBlock(state, state.text.length)
      return true
    default:
      return false
  }
}

function nextBlockState(state: EditState): EditState {
  const base: EditState = { startLine: 0, endLine: 0, kind: 'paragraph', level: 0, lang: '', text: '' }
  if (state.kind === 'list') return { ...base, kind: 'list' }
  if (state.kind === 'task') return { ...base, kind: 'task', checks: [false] }
  if (state.kind === 'ol') return { ...base, kind: 'ol' }
  return base
}

function isListItem(kind: BlockKind): boolean {
  return kind === 'list' || kind === 'ol' || kind === 'task'
}

function splitBlock(state: EditState, caret: number): void {
  const head = state.text.slice(0, caret)
  const tail = state.text.slice(caret)
  if (state.kind === 'heading' && head.trim() === '') {
    // 空标题回车：不留下空标题，直接作为普通空段落处理
    state.kind = 'paragraph'
    state.level = 0
  }
  state.text = head

  const lines = docText.split('\n')
  const newLines = serialize(state)
  lines.splice(state.startLine, state.endLine - state.startLine, ...newLines)
  state.endLine = state.startLine + newLines.length

  const next = nextBlockState(state)
  next.text = tail
  const nextLines = serialize(next)
  const insertAt = state.endLine
  // 同级列表项之间不插入空行，保持紧凑列表
  const sameList = isListItem(state.kind) && isListItem(next.kind) && state.kind === next.kind
  if (sameList) {
    lines.splice(insertAt, 0, ...nextLines)
  } else {
    lines.splice(insertAt, 0, '', ...nextLines)
  }
  const startLine = insertAt + (sameList ? 0 : 1)

  docText = lines.join('\n')

  active.value = { ...next, startLine, endLine: startLine + nextLines.length }
  refresh()
  emit('update:content', docText)

  nextTick(() => {
    const el = textarea.value
    if (!el) return
    el.focus()
    el.setSelectionRange(0, 0)
    autoResize(el)
  })
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.isComposing || composing) return
  const state = active.value
  if (!state) return
  if (event.key === 'Escape') {
    event.preventDefault()
    commit()
    return
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    if (event.isComposing) return
    if (state.kind === 'code') {
      const codeEl = event.target as HTMLTextAreaElement
      if (codeEl && codeEl.selectionStart === codeEl.selectionEnd) {
        const value = codeEl.value
        const pos = codeEl.selectionStart
        const lineStart = pos === 0 ? 0 : value.lastIndexOf('\n', pos - 1) + 1
        // 光标位于末尾空行：Enter 退出代码块，进入下一个 Markdown 段落（空代码块仍应先换行）
        if (value.trim() !== '' && pos === value.length && value.slice(lineStart) === '') {
          event.preventDefault()
          exitCodeBlock()
          return
        }
      }
      return
    }
    if (state.kind === 'quote') {
      const quoteEl = event.target as HTMLTextAreaElement
      if (quoteEl && quoteEl.selectionStart === quoteEl.selectionEnd) {
        const value = quoteEl.value
        const pos = quoteEl.selectionStart
        const lineStart = pos === 0 ? 0 : value.lastIndexOf('\n', pos - 1) + 1
        // 末尾空行再按 Enter：退出引用块，进入普通段落
        if (pos === value.length && value.slice(lineStart) === '') {
          event.preventDefault()
          if (state.text.trim() === '') {
            state.kind = 'paragraph'
            state.level = 0
            state.text = ''
            syncSource()
            nextTick(() => {
              autoResize(quoteEl)
              quoteEl.focus()
            })
            return
          }
          if (state.text.endsWith('\n')) state.text = state.text.slice(0, -1)
          syncSource()
          activateParagraphAfter(state.endLine)
          return
        }
      }
      // 普通 Enter 在引用块内换行
      return
    }
    if (state.kind === 'math' || state.kind === 'raw') return
    const el = event.target as HTMLTextAreaElement
    if (el.selectionStart !== el.selectionEnd) return
    event.preventDefault()
    // 在空的列表项上回车：退出列表，转为普通段落（兼容非结构化列表）
    if (isListItem(state.kind) && state.text === '') {
      state.kind = 'paragraph'
      state.checks = undefined
      syncSource()
      nextTick(() => {
        autoResize(el)
      })
      return
    }
    splitBlock(state, el.selectionStart)
    return
  }
  if (event.key === 'Tab') {
    event.preventDefault()
    const el = event.target as HTMLTextAreaElement
    if (!el) return
    const start = el.selectionStart
    document.execCommand('insertText', false, '  ')
    el.setSelectionRange(start + 2, start + 2)
  }
}

function commit(): void {
  const state = active.value
  if (!state) return
  if (state.kind === 'heading' && state.text.trim() === '') {
    // 空标题离开编辑时不保留空标题
    state.kind = 'paragraph'
    state.level = 0
    syncSource()
  }
  if (isListState(state)) {
    let changed = false
    while (state.items.length > 0 && state.items[state.items.length - 1].text.trim() === '') {
      state.items.pop()
      changed = true
    }
    if (changed) {
      if (state.items.length === 0) {
        state.kind = 'paragraph'
        state.level = 0
        state.checks = undefined
        state.items = []
        state.text = ''
      }
      syncSource()
    }
  }
  active.value = null
  if (docText !== snapshot) {
    past.value.push(snapshot)
    if (past.value.length > 200) past.value.shift()
    future.value = []
  }
  refresh()
}

function activeTextarea(): HTMLTextAreaElement | null {
  const state = active.value
  if (!state) return null
  if (isListState(state)) {
    return itemTextareas[clampItemIndex(activeItemIndex.value)] ?? itemTextareas[0] ?? null
  }
  return textarea.value
}

function undo(): void {
  const state = active.value
  const el = activeTextarea()
  if (state && el) {
    el.focus()
    document.execCommand('undo')
    return
  }
  const previous = past.value.pop()
  if (previous === undefined) return
  future.value.push(docText)
  docText = previous
  emit('update:content', previous)
  nextTick(refresh)
}

function redo(): void {
  const state = active.value
  const el = activeTextarea()
  if (state && el) {
    el.focus()
    document.execCommand('redo')
    return
  }
  const next = future.value.pop()
  if (next === undefined) return
  past.value.push(docText)
  docText = next
  emit('update:content', next)
  nextTick(refresh)
}

function reportCaret(): void {
  if (composing) return
  const state = active.value
  const el = textarea.value
  if (!state || !el) return
  const upto = state.text.slice(0, el.selectionStart)
  const rows = upto.split('\n')
  emit('caret', {
    line: state.startLine + rows.length,
    column: (rows[rows.length - 1] ?? '').length + 1,
  })
}

function reportItemCaret(index: number): void {
  if (composing) return
  const state = active.value
  const list = state?.items
  const el = itemTextareas[index]
  if (!state || !list || !el) return
  let lineOffset = 0
  for (let i = 0; i < index && i < list.length; i++) {
    lineOffset += list[i].text.split('\n').length
  }
  const upto = list[index].text.slice(0, el.selectionStart)
  const rows = upto.split('\n')
  emit('caret', {
    line: state.startLine + lineOffset + rows.length,
    column: (rows[rows.length - 1] ?? '').length + 1,
  })
}

/* ---------------- 滚动与定位 ---------------- */

function onScroll(): void {
  const root = container.value
  if (!root) return
  const top = root.getBoundingClientRect().top
  const nodes = Array.from(root.querySelectorAll<HTMLElement>('.blk [id^="heading-"]'))
  let current = ''
  for (const node of nodes) {
    if (node.getBoundingClientRect().top - top <= 60) current = node.id
    else break
  }
  if (current) emit('heading', current)
}

function scrollToId(id: string): void {
  const root = container.value
  if (!root) return
  const target = root.querySelector<HTMLElement>(`#${CSS.escape(id)}`)
  if (!target) return
  root.scrollTop = target.offsetTop - 12
}

function getActiveTextarea(): HTMLTextAreaElement | null {
  return activeTextarea()
}

function getElement(): HTMLElement | null {
  return container.value
}

defineExpose({ commit, undo, redo, handleCommand, scrollToId, getActiveTextarea, getElement, startEmpty })
</script>

<template>
  <div ref="container" class="wysiwyg" @scroll="onScroll" @click.self="startAtEnd">
    <div class="doc" :style="{ fontSize: `${15 * zoom}px` }" @click.self="startAtEnd">
      <template v-for="item in items" :key="item.key">
        <div v-if="item.editor" class="editor-slot">
          <div v-if="active && isListState(active)" class="list-editor">
            <div
              v-for="(it, idx) in activeList"
              :key="idx"
              class="list-row"
              :style="{ paddingLeft: `${it.depth * 1.6}em` }"
            >
              <span class="list-marker" @mousedown.prevent @click="focusItem(idx)">
                <input
                  v-if="it.kind === 'task'"
                  type="checkbox"
                  tabindex="-1"
                  :checked="it.checked"
                  @mousedown.prevent
                  @click.prevent="toggleTask(idx)"
                />
                <template v-else-if="it.kind === 'ol'">{{ orderedNumber(idx) }}.</template>
                <template v-else>•</template>
              </span>
              <div class="list-item-wrap">
                <div class="inline-preview" aria-hidden="true" v-html="renderInlinePreview(it.text)"></div>
                <textarea
                  :ref="(el) => setItemTextarea(el, idx)"
                  class="list-item-input"
                  :value="it.text"
                  rows="1"
                  spellcheck="false"
                  @input="onItemInput(idx, $event)"
                  @compositionstart="onCompositionStart"
                  @compositionend="onItemCompositionEnd(idx, $event)"
                  @keydown="onItemKeyDown(idx, $event)"
                  @keyup="reportItemCaret(idx)"
                  @click="onItemFocus(idx)"
                  @focus="onItemFocus(idx)"
                />
              </div>
            </div>
          </div>
          <div v-else-if="active && active.kind === 'code'" class="code-editor">
            <div class="code-editor-header">
              <span class="code-lang-label">{{ t('code.language') }}</span>
              <select class="code-lang-select" :value="codeLangValue" @change="onCodeLangChange">
                <option value="">{{ t('code.plainText') }}</option>
                <option v-for="lang in CODE_LANGUAGES" :key="lang.value" :value="lang.value">{{ lang.label }}</option>
                <option v-if="codeLangIsCustom" :value="codeLangValue">{{ codeLangValue }}</option>
              </select>
              <span class="code-editor-hint">{{ t('code.exitHint') }}</span>
            </div>
            <div v-if="diagramPreviewKind" ref="diagramPreview" class="code-diagram-preview">
              <div
                class="diagram-block"
                :data-diagram="diagramPreviewKind"
                :data-source="active?.text ?? ''"
              ></div>
            </div>
            <div class="code-editor-body">
              <pre class="code-highlight" aria-hidden="true"><code v-html="highlightedCode"></code></pre>
              <textarea
                :ref="setTextarea"
                class="code-input"
                :value="active?.text ?? ''"
                rows="1"
                spellcheck="false"
                wrap="soft"
                @input="onInput"
                @compositionstart="onCompositionStart"
                @compositionend="onCompositionEnd"
                @keydown="onKeyDown"
                @keyup="reportCaret"
                @click="reportCaret"
              />
            </div>
            <div v-if="showLangHint" class="code-lang-suggest" @mousedown.prevent>
              <div class="code-lang-suggest-title">{{ t('code.chooseLanguage') }}</div>
              <div class="code-lang-list">
                <button
                  v-for="lang in CODE_LANGUAGES"
                  :key="lang.value"
                  type="button"
                  class="code-lang-item"
                  @click="selectCodeLang(lang.value)"
                >
                  {{ lang.label }}
                </button>
                <button type="button" class="code-lang-item" @click="dismissLangHint">
                  {{ t('code.plainText') }}
                </button>
              </div>
            </div>
          </div>
          <div
            v-else-if="active && active.kind !== 'raw' && active.kind !== 'math'"
            class="inline-editor"
            :class="editorClass"
            :style="editorStyle"
          >
            <div class="inline-preview" aria-hidden="true" v-html="inlinePreviewHtml"></div>
            <textarea
              :ref="setTextarea"
              class="inline-input"
              :value="active.text"
              rows="1"
              spellcheck="false"
              @input="onInput"
              @compositionstart="onCompositionStart"
              @compositionend="onCompositionEnd"
              @keydown="onKeyDown"
              @keyup="reportCaret"
              @click="reportCaret"
            />
          </div>
          <textarea
            v-else
            :ref="setTextarea"
            class="block-editor"
            :class="editorClass"
            :style="editorStyle"
            :value="active?.text ?? ''"
            rows="1"
            spellcheck="false"
            @input="onInput"
            @compositionstart="onCompositionStart"
            @compositionend="onCompositionEnd"
            @keydown="onKeyDown"
            @keyup="reportCaret"
            @click="reportCaret"
          />
        </div>
        <div
          v-else-if="item.block"
          class="blk markdown-body"
          @click="beginEditByBlock(item.block, $event)"
          v-html="item.block.html"
        />
      </template>
      <div v-if="items.length === 0 && !active" class="empty-hint" @click="startEmpty">{{ t('editor.emptyHint') }}</div>
    </div>
  </div>
</template>

<style scoped>
.wysiwyg {
  height: 100%;
  overflow-y: auto;
  background: var(--bg);
  padding: 24px 36px 96px;
  position: relative;
}

.doc {
  max-width: var(--content-max-width);
  margin: 0 auto;
}

.blk {
  border-radius: 4px;
  cursor: text;
}

.editor-slot {
  margin: 0;
}

.block-editor {
  display: block;
  width: 100%;
  min-height: 1.75em;
  padding: 0;
  border: none;
  outline: none;
  resize: none;
  overflow: hidden;
  background: transparent;
  color: var(--fg);
  font-family: inherit;
  line-height: 1.75;
  caret-color: var(--accent);
}

.block-editor:focus {
  background: transparent;
}

.ed-heading {
  font-weight: 600;
  line-height: 1.35;
  margin: 0.7em 0 0.3em;
}

/* 文档首块标题不要额外的上边距，避免刚输入 # 空格时标题像被换到下一行 */
.doc > .editor-slot:first-child .ed-heading {
  margin-top: 0;
}

.ed-level-1 {
  --ed-pad: 0 0 0.3em;
  padding: var(--ed-pad);
  border-bottom: 1px solid var(--border);
}

.ed-level-2 {
  --ed-pad: 0 0 0.25em;
  padding: var(--ed-pad);
  border-bottom: 1px solid var(--border);
}

.ed-level-3 {
  font-size: 1.25em;
}

.ed-level-4 {
  font-size: 1.1em;
}

.ed-level-5 {
  font-size: 1em;
}

.ed-level-6 {
  font-size: 0.95em;
  color: var(--fg-muted);
}

.ed-quote {
  --ed-pad: 0.2em 1em;
  padding: var(--ed-pad);
  color: var(--fg-muted);
  border-left: 3px solid var(--blockquote-bar);
  background: var(--code-bg);
}

.ed-list,
.ed-task,
.ed-ol {
  --ed-pad: 0 0 0 1.5em;
  padding: var(--ed-pad);
}

.ed-code,
.ed-math {
  padding: 0.8em 1em;
  font-family: var(--font-code);
  font-size: 0.9em;
  background: var(--code-bg);
  border: 1px solid var(--border);
  border-radius: 6px;
}

.ed-math {
  text-align: center;
}

.ed-raw {
  font-family: var(--font-code);
  font-size: 0.92em;
}

/* ---------- 行内 Markdown 实时预览（加粗/斜体/删除线/行内代码） ---------- */
.inline-editor {
  position: relative;
  font-family: inherit;
  line-height: 1.75;
}

.inline-preview {
  position: absolute;
  inset: 0;
  z-index: 0;
  box-sizing: border-box;
  padding: var(--ed-pad, 0px);
  overflow: hidden;
  pointer-events: none;
  color: inherit;
  font-family: inherit;
  font-size: inherit;
  font-weight: inherit;
  font-style: inherit;
  line-height: inherit;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  word-break: break-word;
  tab-size: 2;
}

.inline-input {
  position: relative;
  z-index: 1;
  display: block;
  width: 100%;
  min-height: 1.75em;
  margin: 0;
  padding: 0;
  border: none;
  outline: none;
  resize: none;
  overflow: hidden;
  background: transparent;
  color: transparent;
  caret-color: var(--accent);
  font-family: inherit;
  font-size: inherit;
  font-weight: inherit;
  font-style: inherit;
  line-height: inherit;
  letter-spacing: inherit;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  word-break: break-word;
  tab-size: 2;
}

.inline-input::selection {
  background: color-mix(in srgb, var(--accent) 30%, transparent);
  color: transparent;
}

.inline-preview :deep(.md-mark) {
  opacity: 0.35;
}

.inline-preview :deep(strong) {
  font-weight: 700;
}

.inline-preview :deep(em) {
  font-style: italic;
}

.inline-preview :deep(del) {
  opacity: 0.7;
  text-decoration: line-through;
}

.inline-preview :deep(code) {
  padding: 0 3px;
  border-radius: 3px;
  background: var(--code-bg);
  font-family: var(--font-code);
  font-size: 0.92em;
}

/* ---------- 结构化列表编辑 ---------- */
.list-editor {
  margin: 0.1em 0;
}

.list-row {
  display: flex;
  align-items: flex-start;
  line-height: 1.75;
}

.list-marker {
  flex: 0 0 auto;
  min-width: 1.4em;
  text-align: right;
  padding-right: 0.3em;
  color: var(--fg-muted);
  user-select: none;
  line-height: 1.75;
  font-variant-numeric: tabular-nums;
  cursor: default;
}

.list-marker input[type='checkbox'] {
  width: 1em;
  height: 1em;
  margin: 0.38em 0.1em 0 0;
  accent-color: var(--accent);
  cursor: pointer;
  vertical-align: top;
}

.list-item-wrap {
  position: relative;
  flex: 1;
  min-width: 0;
}

.list-item-wrap .inline-preview {
  padding: 0;
}

.list-item-input {
  position: relative;
  z-index: 1;
  display: block;
  width: 100%;
  min-width: 0;
  min-height: 1.75em;
  padding: 0;
  border: none;
  outline: none;
  resize: none;
  overflow: hidden;
  background: transparent;
  color: transparent;
  font-family: inherit;
  font-size: inherit;
  line-height: 1.75;
  caret-color: var(--accent);
}

.list-item-input::selection {
  background: color-mix(in srgb, var(--accent) 30%, transparent);
  color: transparent;
}

/* ---------- 代码块编辑与高亮 ---------- */
.code-editor {
  margin: 0.4em 0;
  background: var(--code-bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  overflow: hidden;
}

.code-editor-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--border);
  background: color-mix(in srgb, var(--code-bg) 72%, var(--bg));
  font-family: var(--font-ui, inherit);
  font-size: 12px;
  color: var(--fg-muted);
  user-select: none;
}

.code-lang-label {
  white-space: nowrap;
}

.code-lang-select {
  font-family: inherit;
  font-size: 12px;
  padding: 2px 6px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--bg);
  color: var(--fg);
  outline: none;
  cursor: pointer;
}

.code-lang-select:focus {
  border-color: var(--accent);
}

.code-editor-hint {
  margin-left: auto;
  font-size: 11px;
  color: var(--fg-muted);
  opacity: 0.85;
  white-space: nowrap;
}

.code-diagram-preview {
  max-height: 360px;
  overflow: auto;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
  text-align: center;
}

.code-diagram-preview .diagram-block {
  margin: 0;
}

.code-diagram-preview .diagram-block svg {
  max-width: 100%;
  height: auto;
}

.code-editor-body {
  position: relative;
}

.code-editor-body .code-highlight,
.code-editor-body .code-input {
  width: 100%;
  margin: 0;
  padding: 0.8em 1em;
  border: 0;
  box-sizing: border-box;
  font-family: var(--font-code);
  font-size: 0.9em;
  line-height: 1.55;
  tab-size: 2;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  word-break: break-word;
}

.code-highlight {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  background: transparent;
  color: var(--fg);
}

.code-highlight code {
  display: block;
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  white-space: inherit;
  overflow-wrap: inherit;
  word-break: inherit;
}

.code-input {
  position: relative;
  display: block;
  min-height: 2.9em;
  height: auto;
  resize: none;
  overflow: hidden;
  outline: none;
  background: transparent;
  color: transparent;
  caret-color: var(--accent);
}

.code-input::selection {
  background: color-mix(in srgb, var(--accent) 30%, transparent);
  color: transparent;
}

.code-lang-suggest {
  padding: 8px 10px 10px;
  border-top: 1px solid var(--border);
  background: var(--bg);
}

.code-lang-suggest-title {
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--fg-muted);
}

.code-lang-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.code-lang-item {
  padding: 3px 10px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--bg);
  color: var(--fg);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.12s ease;
}

.code-lang-item:hover {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}

.empty-hint {
  padding: 24px 0;
  color: var(--fg-muted);
  cursor: text;
  font-size: 14px;
}
</style>
