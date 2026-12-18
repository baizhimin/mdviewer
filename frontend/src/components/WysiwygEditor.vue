<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { renderBlocks, type DocBlock } from '../lib/markdown'
import { locale, t } from '../lib/i18n'

type BlockKind = 'paragraph' | 'heading' | 'quote' | 'list' | 'ol' | 'task' | 'code' | 'math' | 'raw'

interface EditState {
  startLine: number
  endLine: number
  kind: BlockKind
  level: number
  lang: string
  text: string
  /** 任务列表每行的勾选状态 */
  checks?: boolean[]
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

function setTextarea(el: any): void {
  textarea.value = (el as HTMLTextAreaElement) ?? null
}
const container = ref<HTMLElement | null>(null)

const past = ref<string[]>([])
const future = ref<string[]>([])
let snapshot = ''
let docText = props.content
let rendered = ''

function refresh(): void {
  blocks.value = renderBlocks(docText).blocks
  rendered = docText
}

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

const editorClass = computed(() => {
  const state = active.value
  if (!state) return ''
  return ['block-editor', `ed-${state.kind}`, state.kind === 'heading' ? `ed-level-${state.level}` : '']
})

const editorStyle = computed(() => ({
  fontSize: stateFontSize(active.value),
}))

function stateFontSize(state: EditState | null): string {
  if (!state || state.kind !== 'heading') return 'inherit'
  const sizes: Record<number, string> = { 1: '2em', 2: '1.5em', 3: '1.25em', 4: '1.1em', 5: '1em', 6: '0.95em' }
  return sizes[state.level] ?? '1em'
}

/* ---------------- 解析 / 序列化 ---------------- */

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
  if (type === 'bullet_list_open') {
    const isTask = lines.some((line) => /^\s{0,3}[-*+]\s+\[[ xX]\]/.test(line))
    state.kind = isTask ? 'task' : 'list'
    if (isTask) state.checks = lines.map((line) => /\[[xX]\]/.test(line))
    state.text = lines.map((line) => line.replace(/^\s{0,3}[-*+]\s+(\[[ xX]\]\s*)?/, '')).join('\n')
    return state
  }
  if (type === 'ordered_list_open') {
    state.kind = 'ol'
    state.text = lines.map((line) => line.replace(/^\s{0,3}\d+[.)]\s+/, '')).join('\n')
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

function beginEdit(block: DocBlock): void {
  if (active.value) return
  const lines = docText.split('\n').slice(block.start, block.end)
  const state = parseBlock(block.type, lines)
  state.startLine = block.start
  state.endLine = block.end
  snapshot = docText
  active.value = state
  nextTick(() => {
    const el = textarea.value
    if (!el) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  })
}

function beginEditByBlock(block: DocBlock): void {
  if (active.value) {
    if (block.start === active.value.startLine) return
    commit()
    const fresh = blocks.value.find((item) => item.start === block.start) ?? block
    beginEdit(fresh)
    return
  }
  beginEdit(block)
}

function startEmpty(): void {
  if (active.value) return
  snapshot = docText
  active.value = { startLine: 0, endLine: 0, kind: 'paragraph', level: 0, lang: '', text: '' }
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

/** 输入过程中识别 Markdown 快捷语法 */
function detectShortcut(state: EditState): boolean {
  if (state.kind !== 'paragraph') return false
  const text = state.text
  if (text.includes('\n')) return false
  let match: RegExpExecArray | null
  if ((match = /^(#{1,6})\s([\s\S]*)$/.exec(text))) {
    state.kind = 'heading'
    state.level = match[1].length
    state.text = match[2]
    return true
  }
  if ((match = /^>\s([\s\S]*)$/.exec(text))) {
    state.kind = 'quote'
    state.text = match[1]
    return true
  }
  if ((match = /^[-*+]\s\[[ xX]\]\s([\s\S]*)$/.exec(text))) {
    state.kind = 'task'
    state.checks = [false]
    state.text = match[1]
    return true
  }
  if ((match = /^[-*+]\s([\s\S]*)$/.exec(text))) {
    state.kind = 'list'
    state.text = match[1]
    return true
  }
  if ((match = /^\d+[.)]\s([\s\S]*)$/.exec(text))) {
    state.kind = 'ol'
    state.text = match[1]
    return true
  }
  if ((match = /^```([A-Za-z0-9+#_-]*)$/.exec(text))) {
    state.kind = 'code'
    state.lang = match[1]
    state.text = ''
    return true
  }
  if (/^\$\$$/.test(text)) {
    state.kind = 'math'
    state.text = ''
    return true
  }
  return false
}

function onInput(event: Event): void {
  const el = event.target as HTMLTextAreaElement
  const state = active.value
  if (!state) return
  const previous = state.text
  state.text = el.value
  if (state.kind === 'paragraph' && detectShortcut(state)) {
    const removed = Math.max(0, previous.length - state.text.length)
    const caret = Math.max(0, el.selectionStart - removed)
    el.value = state.text
    el.setSelectionRange(caret, caret)
  }
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
  syncSource()
  reportCaret()
}

function nextBlockState(state: EditState): EditState {
  const base: EditState = { startLine: 0, endLine: 0, kind: 'paragraph', level: 0, lang: '', text: '' }
  if (state.kind === 'list') return { ...base, kind: 'list' }
  if (state.kind === 'task') return { ...base, kind: 'task', checks: [false] }
  if (state.kind === 'ol') return { ...base, kind: 'ol' }
  return base
}

/** 处理“段落”菜单命令：直接切换当前块的类型，避免源码标记重复 */
function handleCommand(command: string): boolean {
  const state = active.value
  if (!state) return false
  const finish = (): void => {
    syncSource()
    nextTick(() => {
      const el = textarea.value
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    })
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

function isListItem(kind: BlockKind): boolean {
  return kind === 'list' || kind === 'ol' || kind === 'task'
}

function splitBlock(state: EditState, caret: number): void {
  const head = state.text.slice(0, caret)
  const tail = state.text.slice(caret)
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
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  })
}

function onKeyDown(event: KeyboardEvent): void {
  const state = active.value
  if (!state) return
  if (event.key === 'Escape') {
    event.preventDefault()
    commit()
    return
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    if (state.kind === 'code' || state.kind === 'math' || state.kind === 'raw') return
    const el = event.target as HTMLTextAreaElement
    if (el.selectionStart !== el.selectionEnd) return
    event.preventDefault()
    // 在空的列表项上回车：退出列表，转为普通段落
    if (isListItem(state.kind) && state.text === '') {
      state.kind = 'paragraph'
      state.checks = undefined
      syncSource()
      nextTick(() => {
        el.focus()
        el.style.height = 'auto'
        el.style.height = `${el.scrollHeight}px`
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
  active.value = null
  if (docText !== snapshot) {
    past.value.push(snapshot)
    if (past.value.length > 200) past.value.shift()
    future.value = []
  }
  refresh()
}

function undo(): void {
  const el = textarea.value
  if (active.value && el) {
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
  const el = textarea.value
  if (active.value && el) {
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
  return active.value ? textarea.value : null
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
          <textarea
            :ref="setTextarea"
            class="block-editor"
            :class="editorClass"
            :style="editorStyle"
            :value="active?.text ?? ''"
            spellcheck="false"
            @input="onInput"
            @keydown="onKeyDown"
            @keyup="reportCaret"
            @click="reportCaret"
          />
        </div>
        <div
          v-else-if="item.block"
          class="blk markdown-body"
          @click="beginEditByBlock(item.block)"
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
  transition: background 0.12s ease;
}

.blk:hover {
  background: color-mix(in srgb, var(--accent-soft) 55%, transparent);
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
  background: color-mix(in srgb, var(--accent-soft) 40%, transparent);
}

.ed-heading {
  font-weight: 600;
  line-height: 1.35;
  margin: 0.7em 0 0.3em;
}

.ed-level-1 {
  padding-bottom: 0.3em;
  border-bottom: 1px solid var(--border);
}

.ed-level-2 {
  padding-bottom: 0.25em;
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
  padding: 0.2em 1em;
  color: var(--fg-muted);
  border-left: 3px solid var(--blockquote-bar);
  background: var(--code-bg);
}

.ed-list,
.ed-task,
.ed-ol {
  padding-left: 1.5em;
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

.empty-hint {
  padding: 24px 0;
  color: var(--fg-muted);
  cursor: text;
  font-size: 14px;
}
</style>
