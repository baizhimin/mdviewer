<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import MenuBar from './components/MenuBar.vue'
import OutlinePanel from './components/OutlinePanel.vue'
import MarkdownEditor from './components/MarkdownEditor.vue'
import WysiwygEditor from './components/WysiwygEditor.vue'
import PreviewPane from './components/PreviewPane.vue'
import StatusBar from './components/StatusBar.vue'
import FindReplace from './components/FindReplace.vue'
import ModalDialog from './components/ModalDialog.vue'
import { buildMenus, buildAcceleratorMap, eventToAccel, isMacPlatform } from './lib/menu'
import { locale, t, tr, setLocale, welcomeDoc } from './lib/i18n'
import { countWords, renderMarkdown, type HeadingItem } from './lib/markdown'
import { buildExportHtml } from './lib/exportHtml'
import * as textops from './lib/textops'
import { Events } from '@wailsio/runtime'
import * as backend from '../bindings/mdviewer/fileservice'
import type { AppInfo } from '../bindings/mdviewer/models'

const appInfo = ref<AppInfo>({ name: t('app.name'), version: '1.0.1' })
const content = ref('')
const savedContent = ref('')
const filePath = ref('')
const fileName = ref(t('file.untitled'))
const showWelcome = ref(true)

type ViewMode = 'instant' | 'preview' | 'source'
const mode = ref<ViewMode>('instant')
const theme = ref<'light' | 'dark' | 'system'>('light')
const showOutline = ref(true)
const outlineWidth = ref(240)
const zoom = ref(1)

const headings = ref<HeadingItem[]>([])
const previewHtml = ref('')
const activeHeadingId = ref('')
const caret = ref({ line: 1, column: 1 })

const findOpen = ref(false)
const findMode = ref<'find' | 'replace'>('find')
const findInitialQuery = ref('')
const toast = ref('')
const dialog = ref<'table' | 'link' | 'image' | 'about' | 'shortcuts' | 'confirm' | null>(null)
const confirmState = ref<{ title: string; message: string; confirmText: string; action: () => void } | null>(null)

const tableForm = reactive({ rows: 3, cols: 3, align: 'none' as 'none' | 'left' | 'center' | 'right' })
const linkForm = reactive({ text: '', url: '' })
const imageForm = reactive({ alt: '', url: '' })

const editorRef = ref<InstanceType<typeof MarkdownEditor> | null>(null)
const wysiwygRef = ref<InstanceType<typeof WysiwygEditor> | null>(null)
const previewRef = ref<InstanceType<typeof PreviewPane> | null>(null)

const dirty = computed(() => content.value !== savedContent.value)
const words = computed(() => countWords(content.value))
const lines = computed(() => content.value.split('\n').length)

const menus = computed(() => buildMenus())
const accelerators = buildAcceleratorMap()

const currentHeadingLevel = computed(() => {
  const line = content.value.split('\n')[caret.value.line - 1] ?? ''
  const match = /^\s{0,3}(#{1,6})\s+/.exec(line)
  return match ? match[1].length : 0
})

const checkedState = computed<Record<string, boolean>>(() => {
  const state: Record<string, boolean> = {
    'mode-instant': mode.value === 'instant',
    'mode-preview': mode.value === 'preview',
    'mode-source': mode.value === 'source',
    'theme-light': theme.value === 'light',
    'theme-dark': theme.value === 'dark',
    'theme-system': theme.value === 'system',
    'lang-zh-CN': locale.value === 'zh-CN',
    'lang-zh-TW': locale.value === 'zh-TW',
    'lang-en': locale.value === 'en',
    paragraph: currentHeadingLevel.value === 0,
  }
  for (let level = 1; level <= 6; level++) {
    state[`h${level}`] = currentHeadingLevel.value === level
  }
  return state
})

/* ---------------- 主题 ---------------- */

const systemDark = ref(window.matchMedia('(prefers-color-scheme: dark)').matches)

function applyTheme(): void {
  const dark = theme.value === 'dark' || (theme.value === 'system' && systemDark.value)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}

function onSystemThemeChange(event: MediaQueryListEvent): void {
  systemDark.value = event.matches
  if (theme.value === 'system') applyTheme()
}

watch(theme, () => {
  applyTheme()
  localStorage.setItem('mdviewer.theme', theme.value)
})

/* ---------------- 渲染 ---------------- */

let renderTimer = 0
let renderToken = 0

async function render(): Promise<void> {
  const token = ++renderToken
  const result = renderMarkdown(content.value)
  headings.value = result.headings
  let html = result.html
  if (filePath.value) {
    html = await inlineLocalImages(html, true)
  }
  if (token === renderToken) previewHtml.value = html
}

function scheduleRender(): void {
  window.clearTimeout(renderTimer)
  renderTimer = window.setTimeout(() => void render(), 60)
}

watch(content, scheduleRender)
watch(filePath, () => void render())

function dirOf(path: string): string {
  const index = Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/'))
  return index > 0 ? path.slice(0, index) : path
}

function isLocalImage(src: string): boolean {
  return src.length > 0 && !/^(https?:|data:|file:|about:|blob:|#|\/\/)/i.test(src)
}

async function inlineLocalImages(html: string, fragment: boolean): Promise<string> {
  try {
    const doc = new DOMParser().parseFromString(fragment ? `<div id="__root__">${html}</div>` : html, 'text/html')
    const root = fragment ? doc.getElementById('__root__') : doc.documentElement
    if (!root) return html
    const images = Array.from(root.querySelectorAll('img'))
    const relatives = new Set<string>()
    for (const img of images) {
      const src = img.getAttribute('src') ?? ''
      if (!isLocalImage(src)) continue
      relatives.add(decodeURIComponent(src.split('#')[0]))
    }
    if (relatives.size === 0) return html
    const resolved = (await backend.ResolveImages(dirOf(filePath.value), Array.from(relatives))) ?? {}
    for (const img of images) {
      const src = img.getAttribute('src') ?? ''
      if (!isLocalImage(src)) continue
      const key = decodeURIComponent(src.split('#')[0])
      const data = resolved[key]
      if (data) img.setAttribute('src', data)
    }
    if (fragment) return root.innerHTML
    return doc.documentElement.outerHTML
  } catch {
    return html
  }
}

/* ---------------- 标题与状态栏 ---------------- */

watch(mode, (value, old) => {
  if (old === 'instant' && value !== 'instant') wysiwygRef.value?.commit()
})

watch(
  [fileName, dirty, locale],
  () => {
    const prefix = dirty.value ? '● ' : ''
    backend.SetTitle(`${prefix}${fileName.value} - ${t('app.name')}`).catch(() => {
      /* 运行时尚未就绪时忽略 */
    })
  },
  { immediate: true },
)

function onCaret(info: { line: number; column: number }): void {
  caret.value = info
}

/* ---------------- 编辑器操作 ---------------- */

function getEditor(): HTMLTextAreaElement | null {
  if (mode.value === 'instant') return wysiwygRef.value?.getActiveTextarea() ?? null
  return editorRef.value?.getElement() ?? null
}

async function ensureEditorVisible(): Promise<HTMLTextAreaElement | null> {
  if (mode.value === 'preview') {
    mode.value = 'instant'
    await nextTick()
    showToast(t('toast.switchedInstant'))
    return null
  }
  const el = getEditor()
  if (!el) showToast(t('toast.clickParagraph'))
  return el
}

function showToast(message: string, duration = 2200): void {
  toast.value = message
  window.setTimeout(() => {
    if (toast.value === message) toast.value = ''
  }, duration)
}

function selectRangeInEditor(start: number, end: number): void {
  const el = getEditor()
  if (!el) return
  el.focus()
  el.setSelectionRange(start, end)
}

function insertAtCursor(text: string, caretOffset?: number): void {
  const el = getEditor()
  if (!el) return
  const start = el.selectionStart
  el.focus()
  el.setSelectionRange(start, start)
  document.execCommand('insertText', false, text)
  if (caretOffset !== undefined) el.setSelectionRange(start + caretOffset, start + caretOffset)
}

function wrap(before: string, after: string, placeholder: string): void {
  const el = getEditor()
  if (!el) return
  textops.wrapInline(el, before, after, placeholder)
}

function setDocument(text: string): void {
  content.value = text
  savedContent.value = text
  caret.value = { line: 1, column: 1 }
}

/** 欢迎页：开始写作，进入空白文档编辑 */
async function startWriting(): Promise<void> {
  showWelcome.value = false
  if (mode.value === 'preview') mode.value = 'instant'
  await nextTick()
  await render()
  await nextTick()
  if (mode.value === 'instant') wysiwygRef.value?.startEmpty()
  else editorRef.value?.getElement()?.focus()
}

/** 欢迎页：打开文件 */
function openFromWelcome(): void {
  void handleFile('file.open')
}

/** 打开内置使用说明（只读预览） */
function openGuide(): void {
  confirmDiscard(() => {
    showWelcome.value = false
    filePath.value = ''
    fileName.value = t('file.guide')
    setDocument(welcomeDoc(locale.value))
    mode.value = 'preview'
    void render()
  })
}

/* ---------------- 文件命令 ---------------- */

let offFilesDropped: (() => void) | null = null

function confirmDiscard(action: () => void): void {
  if (!dirty.value) {
    action()
    return
  }
  confirmState.value = {
    title: t('confirm.unsaved.title'),
    message: t('confirm.unsaved.message'),
    confirmText: t('confirm.unsaved.confirm'),
    action,
  }
  dialog.value = 'confirm'
}

/** 拖拽文件到窗口时打开（由后端 files-dropped 事件触发） */
function openDroppedFiles(paths: unknown): void {
  const list = Array.isArray(paths) ? (paths as string[]) : []
  if (list.length === 0) return
  const target = list.find((item) => /\.(md|markdown|mdown|mdx|txt)$/i.test(item)) ?? list[0]
  const name = target.split(/[\\/]/).pop() ?? target
  if (list.length > 1) showToast(t('toast.multipleDropped', { name }))
  confirmDiscard(() => {
    wysiwygRef.value?.commit()
    void (async () => {
      try {
        const data = await backend.ReadFile(target)
        if (!data) {
          showToast(t('toast.openFailedNoFile'))
          return
        }
        filePath.value = data.path
        fileName.value = data.name
        setDocument(data.content)
        showWelcome.value = false
        showToast(t('toast.opened', { name: data.name }))
      } catch (error) {
        showToast(t('toast.openFailed', { error: String(error) }))
      }
    })()
  })
}

async function handleFile(command: string): Promise<void> {
  switch (command) {
    case 'file.new':
      confirmDiscard(() => {
        wysiwygRef.value?.commit()
        filePath.value = ''
        fileName.value = t('file.untitled')
        setDocument('')
        showWelcome.value = false
        showToast(t('toast.newDoc'))
      })
      return
    case 'file.open':
      confirmDiscard(() => {
        void (async () => {
          try {
            wysiwygRef.value?.commit()
            const data = await backend.OpenFile()
            if (!data) return
            filePath.value = data.path
            fileName.value = data.name
            setDocument(data.content)
            showWelcome.value = false
            showToast(t('toast.opened', { name: data.name }))
          } catch (error) {
            showToast(t('toast.openFailed', { error: String(error) }))
          }
        })()
      })
      return
    case 'file.save':
      if (!filePath.value) {
        await handleFile('file.saveAs')
        return
      }
      try {
        await backend.SaveFile(filePath.value, content.value)
        savedContent.value = content.value
        showToast(t('toast.saved'))
      } catch (error) {
        showToast(t('toast.saveFailed', { error: String(error) }))
      }
      return
    case 'file.saveAs':
      try {
        const data = await backend.SaveFileAs(content.value, fileName.value)
        if (!data) return
        filePath.value = data.path
        fileName.value = data.name
        savedContent.value = content.value
        showToast(t('toast.savedAs', { name: data.name }))
      } catch (error) {
        showToast(t('toast.saveFailed', { error: String(error) }))
      }
      return
    case 'file.exportHtml': {
      try {
        const html = await inlineLocalImages(await buildExportHtml(fileName.value, content.value), false)
        const target = await backend.ExportHTML(html, fileName.value)
        if (target) showToast(t('toast.exportedHtml', { target }))
      } catch (error) {
        showToast(t('toast.exportHtmlFailed', { error: String(error) }))
      }
      return
    }
    case 'file.exportPdf': {
      showToast(t('toast.generatingPdf'), 8000)
      try {
        const html = await inlineLocalImages(await buildExportHtml(fileName.value, content.value), false)
        const target = await backend.ExportPDF(html, fileName.value)
        if (target) showToast(t('toast.exportedPdf', { target }))
        else toast.value = ''
      } catch (error) {
        showToast(t('toast.exportPdfFailed', { error: String(error) }), 5000)
      }
      return
    }
    case 'file.print':
      try {
        await render()
        await nextTick()
        await backend.Print()
      } catch (error) {
        showToast(t('toast.printFailed', { error: String(error) }))
      }
      return
    default:
      return
  }
}

/* ---------------- 编辑命令 ---------------- */

async function handleEdit(command: string): Promise<void> {
  if (command === 'edit.find' || command === 'edit.replace') {
    const el = getEditor()
    findInitialQuery.value = el && el.selectionEnd > el.selectionStart ? el.value.slice(el.selectionStart, el.selectionEnd) : ''
    findMode.value = command === 'edit.find' ? 'find' : 'replace'
    findOpen.value = true
    return
  }
  if (command === 'edit.undo' || command === 'edit.redo') {
    if (mode.value === 'instant') {
      if (command === 'edit.undo') wysiwygRef.value?.undo()
      else wysiwygRef.value?.redo()
      return
    }
    const editor = await ensureEditorVisible()
    if (!editor) return
    if (command === 'edit.undo') textops.undo()
    else textops.redo()
    return
  }

  const el = await ensureEditorVisible()
  if (!el) return
  switch (command) {
    case 'edit.cut':
      textops.cutSelection(el)
      break
    case 'edit.copy':
      textops.copySelection(el)
      break
    case 'edit.paste':
      await textops.pasteClipboard(el)
      break
    default:
      break
  }
}

/* ---------------- 视图 / 主题 / 帮助 ---------------- */

async function handleView(command: string): Promise<void> {
  switch (command) {
    case 'view.outline':
      showOutline.value = !showOutline.value
      localStorage.setItem('mdviewer.outline', showOutline.value ? '1' : '0')
      break
    case 'view.modeInstant':
      mode.value = 'instant'
      break
    case 'view.modePreview':
      mode.value = 'preview'
      break
    case 'view.modeSource':
      mode.value = 'source'
      break
    case 'view.zoomIn':
      zoom.value = Math.min(2, Number((zoom.value + 0.1).toFixed(2)))
      break
    case 'view.zoomOut':
      zoom.value = Math.max(0.7, Number((zoom.value - 0.1).toFixed(2)))
      break
    case 'view.zoomReset':
      zoom.value = 1
      break
    case 'view.fullscreen':
      await backend.ToggleFullscreen()
      break
    default:
      break
  }
}

function handleTheme(command: string): void {
  if (command === 'theme.light') theme.value = 'light'
  if (command === 'theme.dark') theme.value = 'dark'
  if (command === 'theme.system') theme.value = 'system'
}

function handleLanguage(command: string): void {
  if (command === 'lang.zhCN') setLocale('zh-CN')
  if (command === 'lang.zhTW') setLocale('zh-TW')
  if (command === 'lang.en') setLocale('en')
}

function handleHelp(command: string): void {
  if (command === 'help.guide') openGuide()
  if (command === 'help.about') dialog.value = 'about'
  if (command === 'help.shortcuts') dialog.value = 'shortcuts'
}

/* ---------------- 段落 / 格式命令 ---------------- */

async function handleFormat(command: string): Promise<void> {
  if (mode.value === 'instant' && wysiwygRef.value?.handleCommand(command)) return

  const el = await ensureEditorVisible()
  if (!el) return

  switch (command) {
    case 'para.h1':
    case 'para.h2':
    case 'para.h3':
    case 'para.h4':
    case 'para.h5':
    case 'para.h6':
      textops.setHeading(el, Number(command.slice(-1)))
      break
    case 'para.paragraph':
      textops.setHeading(el, 0)
      break
    case 'para.headingUp':
      textops.changeHeadingLevel(el, -1)
      break
    case 'para.headingDown':
      textops.changeHeadingLevel(el, 1)
      break
    case 'para.table.insert':
      tableForm.rows = 3
      tableForm.cols = 3
      tableForm.align = 'none'
      dialog.value = 'table'
      break
    case 'para.table.row':
      textops.tableInsertRow(el)
      break
    case 'para.table.column':
      textops.tableInsertColumn(el)
      break
    case 'para.table.remove':
      textops.tableRemove(el)
      break
    case 'para.codeBlock':
      textops.insertBlock(el, '```\n\n```', 4)
      break
    case 'para.mathBlock':
      textops.insertBlock(el, '$$\n\n$$', 3)
      break
    case 'para.quote':
      textops.togglePrefix(el, 'quote')
      break
    case 'para.ol':
      textops.togglePrefix(el, 'ol')
      break
    case 'para.ul':
      textops.togglePrefix(el, 'ul')
      break
    case 'para.task':
      textops.togglePrefix(el, 'task')
      break
    case 'para.task.todo':
      textops.setTaskState(el, false)
      break
    case 'para.task.done':
      textops.setTaskState(el, true)
      break
    case 'para.indent.in':
      textops.indentLines(el, 1)
      break
    case 'para.indent.out':
      textops.indentLines(el, -1)
      break
    case 'para.insertParagraph':
      textops.insertParagraphBelow(el)
      break
    case 'para.linkReference':
      textops.insertBlock(el, `[${t('fmt.placeholder.linkRef')}][1]\n\n[1]: https://example.com`, 1)
      break
    case 'para.footnote':
      textops.insertBlock(el, `[^1]\n\n[^1]: ${t('fmt.placeholder.footnote')}`, 3)
      break
    case 'para.hr':
      textops.insertBlock(el, '---')
      break
    case 'para.toc':
      textops.insertBlock(el, '[TOC]')
      break
    case 'para.yaml':
      insertAtCursor('---\ntitle: \n---\n\n', 11)
      break
    case 'fmt.bold':
      wrap('**', '**', t('fmt.placeholder.bold'))
      break
    case 'fmt.italic':
      wrap('*', '*', t('fmt.placeholder.italic'))
      break
    case 'fmt.underline':
      wrap('<u>', '</u>', t('fmt.placeholder.underline'))
      break
    case 'fmt.code':
      wrap('`', '`', t('fmt.placeholder.code'))
      break
    case 'fmt.strike':
      wrap('~~', '~~', t('fmt.placeholder.strike'))
      break
    case 'fmt.comment':
      wrap('<!-- ', ' -->', t('fmt.placeholder.comment'))
      break
    case 'fmt.link':
      linkForm.text = el.value.slice(el.selectionStart, el.selectionEnd)
      linkForm.url = 'https://'
      dialog.value = 'link'
      break
    case 'fmt.link.open': {
      const link = textops.getLinkAtCursor(el)
      if (!link) {
        showToast(t('toast.linkNotAtCursor'))
        break
      }
      await backend.OpenURL(link.url)
      break
    }
    case 'fmt.link.copy': {
      const link = textops.getLinkAtCursor(el)
      if (!link) {
        showToast(t('toast.linkNotAtCursor'))
        break
      }
      await navigator.clipboard.writeText(link.url)
      showToast(t('toast.linkCopied'))
      break
    }
    case 'fmt.link.remove':
      textops.removeLinkMarkup(el)
      break
    case 'fmt.image.local': {
      const path = await backend.SelectImage()
      if (!path) break
      textops.insertImage(el, t('fmt.placeholder.image'), path.replace(/\\/g, '/'))
      break
    }
    case 'fmt.image.remote':
      imageForm.alt = t('fmt.placeholder.image')
      imageForm.url = 'https://'
      dialog.value = 'image'
      break
    case 'fmt.clear':
      textops.clearInlineStyles(el)
      break
    default:
      break
  }
}

/* ---------------- 命令分发 ---------------- */

async function dispatch(command: string): Promise<void> {
  if (showWelcome.value && !/^(file\.|lang\.|theme\.|help\.)/.test(command)) return
  if (command.startsWith('file.')) {
    await handleFile(command)
    return
  }
  if (command.startsWith('edit.')) {
    await handleEdit(command)
    return
  }
  if (command.startsWith('view.')) {
    await handleView(command)
    return
  }
  if (command.startsWith('theme.')) {
    handleTheme(command)
    return
  }
  if (command.startsWith('lang.')) {
    handleLanguage(command)
    return
  }
  if (command.startsWith('help.')) {
    handleHelp(command)
    return
  }
  await handleFormat(command)
}

function onMenuCommand(command: string): void {
  void dispatch(command)
}

function onGlobalKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    if (dialog.value) {
      dialog.value = null
      return
    }
    if (findOpen.value) {
      findOpen.value = false
      return
    }
  }

  const primaryModifier = isMacPlatform ? event.metaKey : event.ctrlKey
  const hasModifier = primaryModifier || event.altKey
  if (!hasModifier && event.key !== 'F11') return

  const accel = eventToAccel(event).toLowerCase()
  const command = accelerators[accel]
  if (!command) return
  event.preventDefault()
  event.stopPropagation()
  void dispatch(command)
}

/* ---------------- 对话框操作 ---------------- */

function insertTableFromDialog(): void {
  const el = getEditor()
  dialog.value = null
  if (!el) return
  textops.insertTable(el, tableForm.rows, tableForm.cols, tableForm.align)
}

function insertLinkFromDialog(): void {
  const el = getEditor()
  dialog.value = null
  if (!el) return
  textops.insertLink(el, linkForm.text, linkForm.url)
}

function insertImageFromDialog(): void {
  const el = getEditor()
  dialog.value = null
  if (!el) return
  textops.insertImage(el, imageForm.alt, imageForm.url)
}

function confirmDialog(): void {
  const state = confirmState.value
  dialog.value = null
  confirmState.value = null
  state?.action()
}

/* ---------------- 大纲与定位 ---------------- */

function onPreviewScroll(ratio: number): void {
  void ratio
  updateActiveHeading()
}

function updateActiveHeading(): void {
  const container = mode.value === 'instant' ? wysiwygRef.value?.getElement() : previewRef.value?.getElement()
  if (!container) return
  const containerTop = container.getBoundingClientRect().top
  const nodes = Array.from(container.querySelectorAll<HTMLElement>('[id^="heading-"]'))
  let current = ''
  for (const node of nodes) {
    if (node.getBoundingClientRect().top - containerTop <= 60) current = node.id
    else break
  }
  activeHeadingId.value = current
}

function onOutlineSelect(heading: HeadingItem): void {
  activeHeadingId.value = heading.id
  if (mode.value === 'instant') {
    wysiwygRef.value?.scrollToId(heading.id)
    return
  }
  if (mode.value === 'preview') {
    previewRef.value?.scrollToId(heading.id)
    return
  }
  const el = getEditor()
  if (!el) return
  const lines = content.value.split('\n')
  let offset = 0
  let target = -1
  let length = 0
  for (const line of lines) {
    const match = /^(#{1,6})\s+(.*)$/.exec(line)
    if (match && match[1].length === heading.level) {
      const plain = match[2].replace(/[*_`~[\]()]/g, '').trim()
      if (plain === heading.text.trim() || plain.includes(heading.text.trim())) {
        target = offset
        length = line.length
        break
      }
    }
    offset += line.length + 1
  }
  if (target < 0) return
  el.focus()
  el.setSelectionRange(target, target + length)
  const max = el.scrollHeight - el.clientHeight
  const ratio = content.value.length === 0 ? 0 : target / content.value.length
  el.scrollTop = max * ratio
}

function onPreviewLink(href: string): void {
  if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:')) {
    void backend.OpenURL(href)
  }
}

/* ---------------- 大纲栏拖拽 ---------------- */

let resizing = false

function startResize(event: MouseEvent): void {
  resizing = true
  event.preventDefault()
  window.addEventListener('mousemove', onResizeMove)
  window.addEventListener('mouseup', stopResize)
}

function onResizeMove(event: MouseEvent): void {
  if (!resizing) return
  outlineWidth.value = Math.min(420, Math.max(160, event.clientX))
}

function stopResize(): void {
  resizing = false
  window.removeEventListener('mousemove', onResizeMove)
  window.removeEventListener('mouseup', stopResize)
}

/* ---------------- 初始化 ---------------- */

onMounted(async () => {
  const savedMode = localStorage.getItem('mdviewer.mode') as ViewMode | null
  if (savedMode && ['instant', 'preview', 'source'].includes(savedMode)) mode.value = savedMode
  const savedTheme = localStorage.getItem('mdviewer.theme') as 'light' | 'dark' | 'system' | null
  if (savedTheme) theme.value = savedTheme
  const savedOutline = localStorage.getItem('mdviewer.outline')
  if (savedOutline !== null) showOutline.value = savedOutline === '1'
  const savedWidth = Number(localStorage.getItem('mdviewer.outlineWidth'))
  if (savedWidth >= 160 && savedWidth <= 420) outlineWidth.value = savedWidth

  applyTheme()
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', onSystemThemeChange)
  window.addEventListener('keydown', onGlobalKeyDown)
  offFilesDropped = Events.On('files-dropped', (event) => {
    openDroppedFiles(event.data)
  })

  watch(mode, (value) => localStorage.setItem('mdviewer.mode', value))
  watch(outlineWidth, (value) => localStorage.setItem('mdviewer.outlineWidth', String(value)))

  try {
    appInfo.value = await backend.Info()
  } catch {
    /* 使用默认信息 */
  }

  backend.SetLanguage(locale.value).catch(() => {
    /* 运行时尚未就绪时忽略 */
  })

  await render()
})

watch(locale, (next, previous) => {
  const oldWelcome = welcomeDoc(previous)
  const newWelcome = welcomeDoc(next)
  const untouchedGuide = !filePath.value && content.value === savedContent.value && content.value === oldWelcome
  if (untouchedGuide) {
    content.value = newWelcome
    savedContent.value = newWelcome
  }
  if (!filePath.value && fileName.value === tr(previous, 'file.untitled')) {
    fileName.value = t('file.untitled')
  }
  if (!filePath.value && fileName.value === tr(previous, 'file.guide')) {
    fileName.value = t('file.guide')
  }
  backend.SetLanguage(next).catch(() => {
    /* 运行时尚未就绪时忽略 */
  })
  void render()
})

onBeforeUnmount(() => {
  window.matchMedia('(prefers-color-scheme: dark)').removeEventListener('change', onSystemThemeChange)
  window.removeEventListener('keydown', onGlobalKeyDown)
  offFilesDropped?.()
})

function findDocumentText(): string {
  return content.value
}

function applyReplaceRange(start: number, end: number, text: string): void {
  if (mode.value === 'source') {
    const el = editorRef.value?.getElement()
    if (!el) return
    el.focus()
    el.setSelectionRange(start, end)
    if (text.length > 0) document.execCommand('insertText', false, text)
    else document.execCommand('delete')
    return
  }
  const value = content.value
  content.value = value.slice(0, start) + text + value.slice(end)
}
</script>

<template>
  <div class="app" data-file-drop-target>
    <MenuBar :menus="menus" :checked="checkedState" @command="onMenuCommand" />

    <div v-if="showWelcome" class="welcome">
      <div class="welcome-inner">
        <img class="welcome-logo" src="/appicon.png" alt="" />
        <h1 class="welcome-title">{{ t('app.name') }}</h1>
        <p class="welcome-tagline">{{ t('welcome.tagline') }}</p>
        <div class="welcome-actions">
          <button class="welcome-btn primary" @click="startWriting">{{ t('welcome.start') }}</button>
          <button class="welcome-btn" @click="openFromWelcome">{{ t('welcome.open') }}</button>
        </div>
        <button class="welcome-link" @click="openGuide">{{ t('welcome.guide') }}</button>
        <p class="welcome-drop">{{ t('welcome.dropHint') }}</p>
        <div class="welcome-features">
          <div class="welcome-feature">
            <div class="feature-title">{{ t('welcome.f1.title') }}</div>
            <div class="feature-desc">{{ t('welcome.f1.desc') }}</div>
          </div>
          <div class="welcome-feature">
            <div class="feature-title">{{ t('welcome.f2.title') }}</div>
            <div class="feature-desc">{{ t('welcome.f2.desc') }}</div>
          </div>
          <div class="welcome-feature">
            <div class="feature-title">{{ t('welcome.f3.title') }}</div>
            <div class="feature-desc">{{ t('welcome.f3.desc') }}</div>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="body">
      <aside v-if="showOutline" class="sidebar" :style="{ width: `${outlineWidth}px` }">
        <OutlinePanel :headings="headings" :active-id="activeHeadingId" @select="onOutlineSelect" />
      </aside>
      <div v-if="showOutline" class="resizer" @mousedown="startResize" />

      <main class="workspace">
        <WysiwygEditor
          v-show="mode === 'instant'"
          ref="wysiwygRef"
          v-model:content="content"
          :zoom="zoom"
          @caret="onCaret"
          @heading="activeHeadingId = $event"
        />
        <MarkdownEditor
          v-show="mode === 'source'"
          ref="editorRef"
          v-model="content"
          :zoom="zoom"
          @caret="onCaret"
        />
        <PreviewPane
          v-show="mode === 'preview'"
          ref="previewRef"
          :html="previewHtml"
          :zoom="zoom"
          @scroll="onPreviewScroll"
          @link="onPreviewLink"
        />
      </main>
    </div>

    <StatusBar
      v-if="!showWelcome"
      :file-name="fileName"
      :dirty="dirty"
      :words="words"
      :lines="lines"
      :line="caret.line"
      :column="caret.column"
      :mode="mode"
    />

    <FindReplace
      v-if="findOpen"
      :get-text="findDocumentText"
      :apply-replace="applyReplaceRange"
      :initial-query="findInitialQuery"
      @close="findOpen = false"
    />

    <Transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </Transition>

    <!-- 插入表格 -->
    <ModalDialog v-if="dialog === 'table'" :title="t('dialog.table.title')" :width="360" @close="dialog = null">
      <div class="form-row">
        <label>{{ t('dialog.table.rows') }}</label>
        <input v-model.number="tableForm.rows" type="number" min="1" max="50" />
      </div>
      <div class="form-row">
        <label>{{ t('dialog.table.cols') }}</label>
        <input v-model.number="tableForm.cols" type="number" min="1" max="20" />
      </div>
      <div class="form-row">
        <label>{{ t('dialog.table.align') }}</label>
        <select v-model="tableForm.align">
          <option value="none">{{ t('dialog.table.alignDefault') }}</option>
          <option value="left">{{ t('dialog.table.alignLeft') }}</option>
          <option value="center">{{ t('dialog.table.alignCenter') }}</option>
          <option value="right">{{ t('dialog.table.alignRight') }}</option>
        </select>
      </div>
      <template #footer>
        <button @click="dialog = null">{{ t('common.cancel') }}</button>
        <button class="primary" @click="insertTableFromDialog">{{ t('common.insert') }}</button>
      </template>
    </ModalDialog>

    <!-- 超链接 -->
    <ModalDialog v-if="dialog === 'link'" :title="t('dialog.link.title')" :width="400" @close="dialog = null">
      <div class="form-row">
        <label>{{ t('dialog.link.text') }}</label>
        <input v-model="linkForm.text" :placeholder="t('dialog.link.textPlaceholder')" />
      </div>
      <div class="form-row">
        <label>{{ t('dialog.link.url') }}</label>
        <input v-model="linkForm.url" placeholder="https://" />
      </div>
      <template #footer>
        <button @click="dialog = null">{{ t('common.cancel') }}</button>
        <button class="primary" @click="insertLinkFromDialog">{{ t('common.insert') }}</button>
      </template>
    </ModalDialog>

    <!-- 网络图片 -->
    <ModalDialog v-if="dialog === 'image'" :title="t('dialog.image.title')" :width="400" @close="dialog = null">
      <div class="form-row">
        <label>{{ t('dialog.image.alt') }}</label>
        <input v-model="imageForm.alt" :placeholder="t('dialog.image.altPlaceholder')" />
      </div>
      <div class="form-row">
        <label>{{ t('dialog.image.url') }}</label>
        <input v-model="imageForm.url" placeholder="https://" />
      </div>
      <template #footer>
        <button @click="dialog = null">{{ t('common.cancel') }}</button>
        <button class="primary" @click="insertImageFromDialog">{{ t('common.insert') }}</button>
      </template>
    </ModalDialog>

    <!-- 放弃更改确认 -->
    <ModalDialog
      v-if="dialog === 'confirm' && confirmState"
      :title="confirmState.title"
      :width="380"
      @close="dialog = null"
    >
      <p class="confirm-text">{{ confirmState.message }}</p>
      <template #footer>
        <button @click="dialog = null">{{ t('common.cancel') }}</button>
        <button class="primary" @click="confirmDialog">{{ confirmState.confirmText }}</button>
      </template>
    </ModalDialog>

    <!-- 关于 -->
    <ModalDialog v-if="dialog === 'about'" :title="t('dialog.about.title')" :width="420" @close="dialog = null">
      <div class="about">
        <div class="about-name">{{ t('app.name') }}</div>
        <div class="about-version">{{ t('dialog.about.version', { version: appInfo.version }) }}</div>
        <p>{{ t('dialog.about.description') }}</p>
        <p class="about-tech">{{ t('dialog.about.tech') }}</p>
      </div>
      <template #footer>
        <button class="primary" @click="dialog = null">{{ t('common.ok') }}</button>
      </template>
    </ModalDialog>

    <!-- 快捷键 -->
    <ModalDialog v-if="dialog === 'shortcuts'" :title="t('dialog.shortcuts.title')" :width="520" @close="dialog = null">
      <div class="shortcuts">
        <div v-for="group in menus" :key="group.label" class="shortcut-group">
          <div class="shortcut-title">{{ group.label }}</div>
          <div v-for="item in group.items" :key="item.label">
            <div v-if="item.accel" class="shortcut-row">
              <span>{{ item.label }}</span>
              <span class="kbd">{{ item.accel }}</span>
            </div>
            <template v-if="item.children">
              <div v-for="child in item.children" :key="child.label" class="shortcut-row child">
                <span>{{ item.label }} / {{ child.label }}</span>
                <span class="kbd">{{ child.accel ?? '' }}</span>
              </div>
            </template>
          </div>
        </div>
      </div>
      <template #footer>
        <button class="primary" @click="dialog = null">{{ t('common.close') }}</button>
      </template>
    </ModalDialog>
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--bg);
  overflow: hidden;
  position: relative;
}

.body {
  flex: 1;
  display: flex;
  min-height: 0;
}

.welcome {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 24px;
  background: radial-gradient(820px 420px at 50% -12%, var(--accent-soft), transparent 72%);
}

.welcome-inner {
  width: min(720px, 100%);
  text-align: center;
}

.welcome-logo {
  width: 76px;
  height: 76px;
  border-radius: 18px;
  box-shadow: 0 12px 30px rgba(79, 70, 229, 0.28);
}

.welcome-title {
  margin: 20px 0 6px;
  font-size: 28px;
  font-weight: 700;
  letter-spacing: 0.4px;
}

.welcome-tagline {
  margin: 0 0 28px;
  font-size: 14px;
  color: var(--fg-muted);
}

.welcome-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
}

.welcome-btn {
  height: 38px;
  padding: 0 24px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  font-size: 13.5px;
  transition: background 0.15s ease, filter 0.15s ease, box-shadow 0.15s ease;
}

.welcome-btn:hover {
  background: var(--bg-hover);
}

.welcome-btn.primary {
  border-color: transparent;
  color: #fff;
  background: linear-gradient(135deg, #7c3aed, #2563eb 58%, #06b6d4);
  box-shadow: 0 8px 20px rgba(79, 70, 229, 0.3);
}

.welcome-btn.primary:hover {
  background: linear-gradient(135deg, #7c3aed, #2563eb 58%, #06b6d4);
  filter: brightness(1.07);
}

.welcome-link {
  margin-top: 14px;
  font-size: 12.5px;
  color: var(--accent);
}

.welcome-link:hover {
  text-decoration: underline;
}

.welcome-drop {
  margin: 10px 0 36px;
  font-size: 12px;
  color: var(--fg-muted);
}

.welcome-features {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  text-align: left;
}

.welcome-feature {
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg);
}

.feature-title {
  margin-bottom: 6px;
  font-weight: 600;
}

.feature-desc {
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--fg-muted);
}

.sidebar {
  flex: none;
  min-width: 160px;
  max-width: 420px;
  height: 100%;
  overflow: hidden;
}

.resizer {
  flex: none;
  width: 4px;
  cursor: col-resize;
  background: transparent;
}

.resizer:hover {
  background: var(--accent-soft);
}

.workspace {
  flex: 1;
  display: flex;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.workspace > * {
  flex: 1;
  min-width: 0;
  height: 100%;
}

.pane-splitter {
  flex: none;
  width: 1px;
  background: var(--border);
}

.toast {
  position: fixed;
  left: 50%;
  bottom: 48px;
  transform: translateX(-50%);
  max-width: 70vw;
  padding: 8px 16px;
  font-size: 12.5px;
  color: #fff;
  background: rgba(24, 28, 36, 0.9);
  border-radius: 6px;
  z-index: 200;
  box-shadow: var(--shadow);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.2s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
}

.form-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.form-row label {
  flex: none;
  width: 48px;
  color: var(--fg-muted);
}

.form-row input,
.form-row select {
  flex: 1;
  min-width: 0;
  height: 30px;
}

.confirm-text {
  margin: 0;
}

.about-name {
  font-size: 16px;
  font-weight: 600;
}

.about-version {
  color: var(--fg-muted);
  font-size: 12px;
  margin: 4px 0 12px;
}

.about-tech {
  color: var(--fg-muted);
  font-size: 12px;
}

.shortcuts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 24px;
}

.shortcut-group {
  break-inside: avoid;
}

.shortcut-title {
  font-weight: 600;
  margin: 8px 0 4px;
  color: var(--accent);
}

.shortcut-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
  color: var(--fg-muted);
}

.shortcut-row.child {
  padding-left: 12px;
}

.kbd {
  font-family: var(--font-code);
  color: var(--fg);
}
</style>
