import { t, type MessageKey } from './i18n'

export interface MenuNode {
  type?: 'item' | 'separator' | 'submenu'
  label?: string
  accel?: string
  command?: string
  /** 与 App 中的状态键对应，用于显示勾选标记 */
  check?: string
  children?: MenuNode[]
}

export interface MenuDefinition {
  label: string
  items: MenuNode[]
}

interface RawMenuNode {
  type?: 'item' | 'separator' | 'submenu'
  labelKey?: MessageKey
  accel?: string
  command?: string
  check?: string
  children?: RawMenuNode[]
}

interface RawMenuDefinition {
  labelKey: MessageKey
  items: RawMenuNode[]
}

const sep: RawMenuNode = { type: 'separator' }

const RAW_MENUS: RawMenuDefinition[] = [
  {
    labelKey: 'menu.file',
    items: [
      { labelKey: 'menu.file.new', accel: 'Ctrl+N', command: 'file.new' },
      { labelKey: 'menu.file.open', accel: 'Ctrl+O', command: 'file.open' },
      { labelKey: 'menu.file.save', accel: 'Ctrl+S', command: 'file.save' },
      { labelKey: 'menu.file.saveAs', accel: 'Ctrl+Shift+S', command: 'file.saveAs' },
      sep,
      { labelKey: 'menu.file.exportPdf', command: 'file.exportPdf' },
      { labelKey: 'menu.file.exportHtml', command: 'file.exportHtml' },
      sep,
      { labelKey: 'menu.file.print', accel: 'Ctrl+P', command: 'file.print' },
    ],
  },
  {
    labelKey: 'menu.edit',
    items: [
      { labelKey: 'menu.edit.undo', accel: 'Ctrl+Z', command: 'edit.undo' },
      { labelKey: 'menu.edit.redo', accel: 'Ctrl+Y', command: 'edit.redo' },
      sep,
      { labelKey: 'menu.edit.cut', accel: 'Ctrl+X', command: 'edit.cut' },
      { labelKey: 'menu.edit.copy', accel: 'Ctrl+C', command: 'edit.copy' },
      { labelKey: 'menu.edit.paste', accel: 'Ctrl+V', command: 'edit.paste' },
      sep,
      { labelKey: 'menu.edit.find', accel: 'Ctrl+F', command: 'edit.find' },
      { labelKey: 'menu.edit.replace', accel: 'Ctrl+H', command: 'edit.replace' },
    ],
  },
  {
    labelKey: 'menu.para',
    items: [
      { labelKey: 'menu.para.h1', accel: 'Ctrl+1', command: 'para.h1', check: 'h1' },
      { labelKey: 'menu.para.h2', accel: 'Ctrl+2', command: 'para.h2', check: 'h2' },
      { labelKey: 'menu.para.h3', accel: 'Ctrl+3', command: 'para.h3', check: 'h3' },
      { labelKey: 'menu.para.h4', accel: 'Ctrl+4', command: 'para.h4', check: 'h4' },
      { labelKey: 'menu.para.h5', accel: 'Ctrl+5', command: 'para.h5', check: 'h5' },
      { labelKey: 'menu.para.h6', accel: 'Ctrl+6', command: 'para.h6', check: 'h6' },
      { labelKey: 'menu.para.paragraph', accel: 'Ctrl+0', command: 'para.paragraph', check: 'paragraph' },
      sep,
      { labelKey: 'menu.para.headingUp', accel: 'Ctrl+=', command: 'para.headingUp' },
      { labelKey: 'menu.para.headingDown', accel: 'Ctrl+-', command: 'para.headingDown' },
      sep,
      {
        labelKey: 'menu.para.table',
        type: 'submenu',
        children: [
          { labelKey: 'menu.para.table.insert', command: 'para.table.insert' },
          { labelKey: 'menu.para.table.row', command: 'para.table.row' },
          { labelKey: 'menu.para.table.column', command: 'para.table.column' },
          { labelKey: 'menu.para.table.remove', command: 'para.table.remove' },
        ],
      },
      { labelKey: 'menu.para.codeBlock', accel: 'Ctrl+Shift+K', command: 'para.codeBlock' },
      { labelKey: 'menu.para.mathBlock', accel: 'Ctrl+Shift+M', command: 'para.mathBlock' },
      sep,
      { labelKey: 'menu.para.quote', accel: 'Ctrl+Shift+Q', command: 'para.quote' },
      sep,
      { labelKey: 'menu.para.ol', accel: 'Ctrl+Shift+[', command: 'para.ol' },
      { labelKey: 'menu.para.ul', accel: 'Ctrl+Shift+]', command: 'para.ul' },
      { labelKey: 'menu.para.task', accel: 'Ctrl+Shift+X', command: 'para.task' },
      {
        labelKey: 'menu.para.taskStatus',
        type: 'submenu',
        children: [
          { labelKey: 'menu.para.taskTodo', command: 'para.task.todo' },
          { labelKey: 'menu.para.taskDone', command: 'para.task.done' },
        ],
      },
      {
        labelKey: 'menu.para.indent',
        type: 'submenu',
        children: [
          { labelKey: 'menu.para.indentIn', accel: 'Ctrl+]', command: 'para.indent.in' },
          { labelKey: 'menu.para.indentOut', accel: 'Ctrl+[', command: 'para.indent.out' },
        ],
      },
      sep,
      { labelKey: 'menu.para.insertParagraph', command: 'para.insertParagraph' },
      sep,
      { labelKey: 'menu.para.linkReference', command: 'para.linkReference' },
      { labelKey: 'menu.para.footnote', command: 'para.footnote' },
      sep,
      { labelKey: 'menu.para.hr', command: 'para.hr' },
      { labelKey: 'menu.para.toc', command: 'para.toc' },
      { labelKey: 'menu.para.yaml', command: 'para.yaml' },
    ],
  },
  {
    labelKey: 'menu.fmt',
    items: [
      { labelKey: 'menu.fmt.bold', accel: 'Ctrl+B', command: 'fmt.bold' },
      { labelKey: 'menu.fmt.italic', accel: 'Ctrl+I', command: 'fmt.italic' },
      { labelKey: 'menu.fmt.underline', accel: 'Ctrl+U', command: 'fmt.underline' },
      { labelKey: 'menu.fmt.code', accel: 'Ctrl+Shift+`', command: 'fmt.code' },
      sep,
      { labelKey: 'menu.fmt.strike', accel: 'Alt+Shift+5', command: 'fmt.strike' },
      { labelKey: 'menu.fmt.comment', command: 'fmt.comment' },
      sep,
      { labelKey: 'menu.fmt.link', accel: 'Ctrl+K', command: 'fmt.link' },
      {
        labelKey: 'menu.fmt.linkActions',
        type: 'submenu',
        children: [
          { labelKey: 'menu.fmt.linkOpen', command: 'fmt.link.open' },
          { labelKey: 'menu.fmt.linkCopy', command: 'fmt.link.copy' },
          { labelKey: 'menu.fmt.linkRemove', command: 'fmt.link.remove' },
        ],
      },
      {
        labelKey: 'menu.fmt.image',
        type: 'submenu',
        children: [
          { labelKey: 'menu.fmt.imageLocal', command: 'fmt.image.local' },
          { labelKey: 'menu.fmt.imageRemote', command: 'fmt.image.remote' },
        ],
      },
      sep,
      { labelKey: 'menu.fmt.clear', accel: 'Ctrl+\\', command: 'fmt.clear' },
    ],
  },
  {
    labelKey: 'menu.view',
    items: [
      { labelKey: 'menu.view.outline', accel: 'Ctrl+Shift+L', command: 'view.outline' },
      sep,
      { labelKey: 'menu.view.modeInstant', accel: 'Ctrl+Alt+1', command: 'view.modeInstant', check: 'mode-instant' },
      { labelKey: 'menu.view.modePreview', accel: 'Ctrl+Alt+2', command: 'view.modePreview', check: 'mode-preview' },
      { labelKey: 'menu.view.modeSource', accel: 'Ctrl+Alt+3', command: 'view.modeSource', check: 'mode-source' },
      sep,
      { labelKey: 'menu.view.zoomIn', accel: 'Ctrl+Shift+=', command: 'view.zoomIn' },
      { labelKey: 'menu.view.zoomOut', accel: 'Ctrl+Shift+-', command: 'view.zoomOut' },
      { labelKey: 'menu.view.zoomReset', accel: 'Ctrl+Shift+0', command: 'view.zoomReset' },
      sep,
      { labelKey: 'menu.view.fullscreen', accel: 'F11', command: 'view.fullscreen' },
    ],
  },
  {
    labelKey: 'menu.theme',
    items: [
      { labelKey: 'menu.theme.light', command: 'theme.light', check: 'theme-light' },
      { labelKey: 'menu.theme.dark', command: 'theme.dark', check: 'theme-dark' },
      { labelKey: 'menu.theme.system', command: 'theme.system', check: 'theme-system' },
    ],
  },
  {
    labelKey: 'menu.language',
    items: [
      { labelKey: 'menu.language.zhCN', command: 'lang.zhCN', check: 'lang-zh-CN' },
      { labelKey: 'menu.language.zhTW', command: 'lang.zhTW', check: 'lang-zh-TW' },
      { labelKey: 'menu.language.en', command: 'lang.en', check: 'lang-en' },
    ],
  },
  {
    labelKey: 'menu.help',
    items: [
      { labelKey: 'menu.help.guide', command: 'help.guide' },
      sep,
      { labelKey: 'menu.help.shortcuts', command: 'help.shortcuts' },
      { labelKey: 'menu.help.about', command: 'help.about' },
    ],
  },
]

/** 是否运行在 macOS（用于切换到 Cmd 快捷键习惯） */
export const isMacPlatform = /Mac/i.test(navigator.userAgent)

const MAC_SYMBOLS: Record<string, string> = {
  Ctrl: '⌘',
  Alt: '⌥',
  Shift: '⇧',
}

/** 将内部快捷键字符串转换为当前平台的显示形式（macOS 使用 ⌘⌥⇧ 符号） */
export function formatAccel(accel: string): string {
  if (!isMacPlatform) return accel
  return accel
    .split('+')
    .map((part) => MAC_SYMBOLS[part] ?? part)
    .join('')
}

function resolveNodes(nodes: RawMenuNode[]): MenuNode[] {
  return nodes.map((node) => {
    const resolved: MenuNode = {
      type: node.type,
      label: node.labelKey ? t(node.labelKey) : '',
      accel: node.accel ? formatAccel(node.accel) : undefined,
      command: node.command,
      check: node.check,
    }
    if (node.children) resolved.children = resolveNodes(node.children)
    return resolved
  })
}

/** 按当前界面语言生成菜单定义 */
export function buildMenus(): MenuDefinition[] {
  return RAW_MENUS.map((menu) => ({
    label: t(menu.labelKey),
    items: resolveNodes(menu.items),
  }))
}

/** 生成 快捷键 -> 命令 的映射 */
export function buildAcceleratorMap(): Record<string, string> {
  const map: Record<string, string> = {}

  const walk = (nodes: RawMenuNode[]): void => {
    for (const node of nodes) {
      if (node.accel && node.command) {
        map[node.accel.toLowerCase()] = node.command
      }
      if (node.children) walk(node.children)
    }
  }

  for (const menu of RAW_MENUS) walk(menu.items)
  return map
}

/** 将键盘事件转换为与菜单一致的快捷键字符串 */
export function eventToAccel(event: KeyboardEvent): string {
  const parts: string[] = []
  const primary = isMacPlatform ? event.metaKey : event.ctrlKey
  if (primary) parts.push('Ctrl')
  if (event.altKey) parts.push('Alt')
  if (event.shiftKey) parts.push('Shift')

  let key = ''
  const code = event.code
  if (code.startsWith('Key')) {
    key = code.slice(3)
  } else if (code.startsWith('Digit')) {
    key = code.slice(5)
  } else {
    const map: Record<string, string> = {
      Backquote: '`',
      Backslash: '\\',
      BracketLeft: '[',
      BracketRight: ']',
      Equal: '=',
      Minus: '-',
      Comma: ',',
      Period: '.',
      Slash: '/',
      Semicolon: ';',
      Quote: "'",
      Space: 'Space',
      Enter: 'Enter',
      Tab: 'Tab',
    }
    key = map[code] ?? event.key.toUpperCase()
  }

  parts.push(key)
  return parts.join('+')
}
