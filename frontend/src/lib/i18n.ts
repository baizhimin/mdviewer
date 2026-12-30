import { ref } from 'vue'

export type Locale = 'zh-CN' | 'zh-TW' | 'en'

export const LOCALES: { value: Locale; label: string }[] = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en', label: 'English' },
]

const zhCN = {
  'app.name': 'Markdown 编辑器',

  'menu.file': '文件',
  'menu.file.new': '新建',
  'menu.file.open': '打开文件',
  'menu.file.save': '保存',
  'menu.file.saveAs': '另存为',
  'menu.file.exportPdf': '导出 PDF',
  'menu.file.exportHtml': '导出 HTML',
  'menu.file.print': '打印',

  'menu.edit': '编辑',
  'menu.edit.undo': '撤销',
  'menu.edit.redo': '重做',
  'menu.edit.cut': '剪切',
  'menu.edit.copy': '复制',
  'menu.edit.paste': '粘贴',
  'menu.edit.find': '查找',
  'menu.edit.replace': '替换',

  'menu.para': '段落',
  'menu.para.h1': '一级标题',
  'menu.para.h2': '二级标题',
  'menu.para.h3': '三级标题',
  'menu.para.h4': '四级标题',
  'menu.para.h5': '五级标题',
  'menu.para.h6': '六级标题',
  'menu.para.paragraph': '段落',
  'menu.para.headingUp': '提升标题级别',
  'menu.para.headingDown': '降低标题级别',
  'menu.para.table': '表格',
  'menu.para.table.insert': '插入表格…',
  'menu.para.table.row': '下方插入行',
  'menu.para.table.column': '右侧插入列',
  'menu.para.table.remove': '删除表格',
  'menu.para.codeBlock': '代码块',
  'menu.para.mathBlock': '公式块',
  'menu.para.quote': '引用',
  'menu.para.ol': '有序列表',
  'menu.para.ul': '无序列表',
  'menu.para.task': '任务列表',
  'menu.para.taskStatus': '任务状态',
  'menu.para.taskTodo': '未完成',
  'menu.para.taskDone': '已完成',
  'menu.para.indent': '列表缩进',
  'menu.para.indentIn': '增加缩进',
  'menu.para.indentOut': '减少缩进',
  'menu.para.insertParagraph': '在下方插入段落',
  'menu.para.linkReference': '链接引用',
  'menu.para.footnote': '脚注',
  'menu.para.hr': '水平分割线',
  'menu.para.toc': '内容目录',
  'menu.para.yaml': 'YAML Front Matter',

  'menu.fmt': '格式',
  'menu.fmt.bold': '加粗',
  'menu.fmt.italic': '斜体',
  'menu.fmt.underline': '下划线',
  'menu.fmt.code': '代码',
  'menu.fmt.strike': '删除线',
  'menu.fmt.comment': '注释',
  'menu.fmt.link': '超链接',
  'menu.fmt.linkActions': '链接操作',
  'menu.fmt.linkOpen': '打开链接',
  'menu.fmt.linkCopy': '复制链接地址',
  'menu.fmt.linkRemove': '移除链接',
  'menu.fmt.image': '图像',
  'menu.fmt.imageLocal': '插入本地图片',
  'menu.fmt.imageRemote': '插入网络图片',
  'menu.fmt.clear': '清除样式',

  'menu.view': '视图',
  'menu.view.outline': '大纲',
  'menu.view.modeInstant': '即时预览',
  'menu.view.modePreview': '预览模式',
  'menu.view.modeSource': '源代码模式',
  'menu.view.zoomIn': '放大',
  'menu.view.zoomOut': '缩小',
  'menu.view.zoomReset': '实际大小',
  'menu.view.fullscreen': '全屏',

  'menu.theme': '主题',
  'menu.theme.light': '亮色',
  'menu.theme.dark': '暗色',
  'menu.theme.system': '跟随系统',

  'menu.language': '语言',
  'menu.language.zhCN': '简体中文',
  'menu.language.zhTW': '繁體中文',
  'menu.language.en': 'English',

  'menu.help': '帮助',
  'menu.help.guide': '使用说明',
  'menu.help.shortcuts': '快捷键',
  'menu.help.about': '关于',

  'status.mode.instant': '即时预览',
  'status.mode.preview': '预览模式',
  'status.mode.source': '源代码模式',
  'status.lineColumn': '行 {line}，列 {column}',
  'status.lines': '{lines} 行',
  'status.words': '{words} 字',

  'outline.title': '大纲',
  'outline.empty': '暂无标题',
  'outline.untitled': '无标题',

  'find.placeholder': '查找内容',
  'find.replacePlaceholder': '替换为',
  'find.prev': '上一个 (Shift+Enter)',
  'find.next': '下一个 (Enter)',
  'find.close': '关闭 (Esc)',
  'find.replace': '替换',
  'find.replaceAll': '全部替换',
  'find.caseSensitive': '区分大小写',
  'find.noMatch': '未找到匹配项',
  'find.matchInfo': '共 {count} 处匹配，第 {index} 处',
  'find.replacedOne': '已替换 1 处',
  'find.replacedCount': '已替换 {count} 处',

  'editor.placeholder': '在这里输入 Markdown 内容…',
  'editor.emptyHint': '点击此处开始输入…',
  'code.language': '代码语言',
  'code.chooseLanguage': '选择语言',
  'code.plainText': '纯文本',
  'code.exitHint': '空行再按 Enter 退出代码块',

  'common.cancel': '取消',
  'common.insert': '插入',
  'common.ok': '确定',
  'common.close': '关闭',

  'dialog.table.title': '插入表格',
  'dialog.table.rows': '行数',
  'dialog.table.cols': '列数',
  'dialog.table.align': '对齐',
  'dialog.table.alignDefault': '默认',
  'dialog.table.alignLeft': '左对齐',
  'dialog.table.alignCenter': '居中',
  'dialog.table.alignRight': '右对齐',

  'dialog.link.title': '超链接',
  'dialog.link.text': '文字',
  'dialog.link.textPlaceholder': '链接文字',
  'dialog.link.url': '地址',

  'dialog.image.title': '插入网络图片',
  'dialog.image.alt': '描述',
  'dialog.image.altPlaceholder': '图片描述',
  'dialog.image.url': '地址',

  'dialog.about.title': '关于',
  'dialog.about.version': '版本 {version}',
  'dialog.about.description':
    '一款支持 Windows 10 / 11 的 Markdown 编辑器，支持即时预览、大纲视图、表格、原生 HTML 与 PDF / HTML 导出。',
  'dialog.about.tech': '技术栈：Wails v3 · Go · Vue 3.5 · TypeScript',

  'dialog.shortcuts.title': '快捷键',

  'confirm.unsaved.title': '未保存的更改',
  'confirm.unsaved.message': '当前文档有未保存的更改，确定要放弃这些更改吗？',
  'confirm.unsaved.confirm': '放弃更改',

  'file.untitled': '未命名.md',
  'file.guide': '使用说明.md',

  'toast.switchedInstant': '已切换到即时预览，请点击要编辑的段落',
  'toast.clickParagraph': '请先点击要编辑的段落，再使用该功能',
  'toast.multipleDropped': '一次只能打开一个文件，已打开 {name}',
  'toast.opened': '已打开 {name}',
  'toast.openFailedNoFile': '打开失败：无法读取该文件',
  'toast.openFailed': '打开失败：{error}',
  'toast.newDoc': '已新建文档',
  'toast.saved': '已保存',
  'toast.saveFailed': '保存失败：{error}',
  'toast.savedAs': '已另存为 {name}',
  'toast.exportedHtml': '已导出 HTML：{target}',
  'toast.exportHtmlFailed': '导出 HTML 失败：{error}',
  'toast.generatingPdf': '正在生成 PDF，请稍候…',
  'toast.exportedPdf': '已导出 PDF：{target}',
  'toast.exportPdfFailed': '导出 PDF 失败：{error}',
  'toast.printFailed': '打印失败：{error}',
  'toast.linkNotAtCursor': '光标不在链接上',
  'toast.linkCopied': '链接地址已复制',

  'fmt.placeholder.bold': '加粗文字',
  'fmt.placeholder.italic': '斜体文字',
  'fmt.placeholder.underline': '下划线文字',
  'fmt.placeholder.code': '代码',
  'fmt.placeholder.strike': '删除线',
  'fmt.placeholder.comment': '注释',
  'fmt.placeholder.image': '图片',
  'fmt.placeholder.linkRef': '链接文字',
  'fmt.placeholder.footnote': '脚注内容',

  'welcome.tagline': '专注于写作的 Markdown 编辑器',
  'welcome.start': '开始写作',
  'welcome.open': '打开文件',
  'welcome.guide': '查看使用说明',
  'welcome.dropHint': '也可以把 .md 文件直接拖入窗口',
  'welcome.f1.title': '即时预览',
  'welcome.f1.desc': '在渲染页面直接编辑，输入 Markdown 标记立即生效',
  'welcome.f2.title': '大纲与表格',
  'welcome.f2.desc': '自动生成大纲，支持表格、公式、代码高亮与原生 HTML',
  'welcome.f3.title': '导出与打印',
  'welcome.f3.desc': '一键导出 PDF / HTML，支持打印',

  'welcome.doc': `# 使用说明

这是 **Markdown 编辑器** 的快速上手文档，按下面的说明几分钟就能熟悉全部功能。

## 第一步：开始编辑

- 直接点击下方任意文字即可编辑，并实时看到渲染效果。
- 按 **Ctrl+N** 新建空白文档，按 **Ctrl+O** 打开已有文件，也可以把 \`.md\` 文件直接拖进窗口。
- 编辑完成后按 **Ctrl+S** 保存。

## 三种视图模式

| 模式 | 快捷键 | 说明 |
| --- | --- | --- |
| 即时预览 | Ctrl+Alt+1 | 在渲染页面上直接编辑，输入 \`# \`、\`- \`、\`> \` 等标记会立刻转换为对应格式 |
| 预览模式 | Ctrl+Alt+2 | 只读预览最终效果，适合阅读、打印和导出 |
| 源代码模式 | Ctrl+Alt+3 | 直接编辑原始 Markdown 文本 |

## 菜单功能一览

- **文件**：新建、打开、保存、另存为、导出 PDF、导出 HTML、打印
- **编辑**：撤销、重做、剪切、复制、粘贴、查找（Ctrl+F）、替换（Ctrl+H）
- **段落**：标题 1-6 级、提升/降低标题级别、表格、代码块、公式块、引用、有序/无序/任务列表、分割线、目录、YAML 等
- **格式**：加粗、斜体、下划线、行内代码、删除线、注释、超链接、图片、清除样式
- **视图**：切换三种模式、显示/隐藏大纲、缩放、全屏
- **主题 / 语言**：亮色、暗色、跟随系统；简体中文、繁體中文、English

## 常用快捷键

| 操作 | 快捷键 |
| --- | --- |
| 加粗 / 斜体 / 下划线 | Ctrl+B / Ctrl+I / Ctrl+U |
| 插入链接 / 删除线 | Ctrl+K / Alt+Shift+5 |
| 一级~六级标题 | Ctrl+1 ~ Ctrl+6 |
| 段落 / 引用 / 代码块 | Ctrl+0 / Ctrl+Shift+Q / Ctrl+Shift+K |
| 查找 / 替换 | Ctrl+F / Ctrl+H |
| 导出 HTML / 打印 | 文件菜单 / Ctrl+P |

## 小提示

- 左侧大纲会随文档标题自动生成，点击即可跳转。
- 即时预览中按 **Esc** 结束当前段落编辑，按 **Enter** 新建下一段。
- 支持表格、任务列表、代码高亮、KaTeX 公式和原生 HTML。

> 提示：需要空白文档时按 Ctrl+N，或按 Ctrl+O 打开你的文件。
`,
} as const

export type MessageKey = keyof typeof zhCN

const zhTW: Record<MessageKey, string> = {
  'app.name': 'Markdown 編輯器',

  'menu.file': '檔案',
  'menu.file.new': '新增',
  'menu.file.open': '開啟檔案',
  'menu.file.save': '儲存',
  'menu.file.saveAs': '另存新檔',
  'menu.file.exportPdf': '匯出 PDF',
  'menu.file.exportHtml': '匯出 HTML',
  'menu.file.print': '列印',

  'menu.edit': '編輯',
  'menu.edit.undo': '復原',
  'menu.edit.redo': '重做',
  'menu.edit.cut': '剪下',
  'menu.edit.copy': '複製',
  'menu.edit.paste': '貼上',
  'menu.edit.find': '尋找',
  'menu.edit.replace': '取代',

  'menu.para': '段落',
  'menu.para.h1': '一級標題',
  'menu.para.h2': '二級標題',
  'menu.para.h3': '三級標題',
  'menu.para.h4': '四級標題',
  'menu.para.h5': '五級標題',
  'menu.para.h6': '六級標題',
  'menu.para.paragraph': '段落',
  'menu.para.headingUp': '提升標題層級',
  'menu.para.headingDown': '降低標題層級',
  'menu.para.table': '表格',
  'menu.para.table.insert': '插入表格…',
  'menu.para.table.row': '下方插入列',
  'menu.para.table.column': '右側插入欄',
  'menu.para.table.remove': '刪除表格',
  'menu.para.codeBlock': '程式碼區塊',
  'menu.para.mathBlock': '公式區塊',
  'menu.para.quote': '引用',
  'menu.para.ol': '有序清單',
  'menu.para.ul': '無序清單',
  'menu.para.task': '工作清單',
  'menu.para.taskStatus': '工作狀態',
  'menu.para.taskTodo': '未完成',
  'menu.para.taskDone': '已完成',
  'menu.para.indent': '清單縮排',
  'menu.para.indentIn': '增加縮排',
  'menu.para.indentOut': '減少縮排',
  'menu.para.insertParagraph': '在下方插入段落',
  'menu.para.linkReference': '連結參照',
  'menu.para.footnote': '註腳',
  'menu.para.hr': '水平分隔線',
  'menu.para.toc': '內容目錄',
  'menu.para.yaml': 'YAML Front Matter',

  'menu.fmt': '格式',
  'menu.fmt.bold': '粗體',
  'menu.fmt.italic': '斜體',
  'menu.fmt.underline': '底線',
  'menu.fmt.code': '程式碼',
  'menu.fmt.strike': '刪除線',
  'menu.fmt.comment': '註解',
  'menu.fmt.link': '超連結',
  'menu.fmt.linkActions': '連結操作',
  'menu.fmt.linkOpen': '開啟連結',
  'menu.fmt.linkCopy': '複製連結位址',
  'menu.fmt.linkRemove': '移除連結',
  'menu.fmt.image': '圖像',
  'menu.fmt.imageLocal': '插入本機圖片',
  'menu.fmt.imageRemote': '插入網路圖片',
  'menu.fmt.clear': '清除樣式',

  'menu.view': '檢視',
  'menu.view.outline': '大綱',
  'menu.view.modeInstant': '即時預覽',
  'menu.view.modePreview': '預覽模式',
  'menu.view.modeSource': '原始碼模式',
  'menu.view.zoomIn': '放大',
  'menu.view.zoomOut': '縮小',
  'menu.view.zoomReset': '實際大小',
  'menu.view.fullscreen': '全螢幕',

  'menu.theme': '主題',
  'menu.theme.light': '亮色',
  'menu.theme.dark': '暗色',
  'menu.theme.system': '跟隨系統',

  'menu.language': '語言',
  'menu.language.zhCN': '简体中文',
  'menu.language.zhTW': '繁體中文',
  'menu.language.en': 'English',

  'menu.help': '說明',
  'menu.help.guide': '使用說明',
  'menu.help.shortcuts': '快速鍵',
  'menu.help.about': '關於',

  'status.mode.instant': '即時預覽',
  'status.mode.preview': '預覽模式',
  'status.mode.source': '原始碼模式',
  'status.lineColumn': '行 {line}，列 {column}',
  'status.lines': '{lines} 行',
  'status.words': '{words} 字',

  'outline.title': '大綱',
  'outline.empty': '暫無標題',
  'outline.untitled': '無標題',

  'find.placeholder': '尋找內容',
  'find.replacePlaceholder': '取代為',
  'find.prev': '上一個 (Shift+Enter)',
  'find.next': '下一個 (Enter)',
  'find.close': '關閉 (Esc)',
  'find.replace': '取代',
  'find.replaceAll': '全部取代',
  'find.caseSensitive': '區分大小寫',
  'find.noMatch': '找不到符合項目',
  'find.matchInfo': '共 {count} 處符合，第 {index} 處',
  'find.replacedOne': '已取代 1 處',
  'find.replacedCount': '已取代 {count} 處',

  'editor.placeholder': '在這裡輸入 Markdown 內容…',
  'editor.emptyHint': '點擊此處開始輸入…',
  'code.language': '程式語言',
  'code.chooseLanguage': '選擇語言',
  'code.plainText': '純文字',
  'code.exitHint': '空行再按 Enter 離開程式碼區塊',

  'common.cancel': '取消',
  'common.insert': '插入',
  'common.ok': '確定',
  'common.close': '關閉',

  'dialog.table.title': '插入表格',
  'dialog.table.rows': '列數',
  'dialog.table.cols': '欄數',
  'dialog.table.align': '對齊',
  'dialog.table.alignDefault': '預設',
  'dialog.table.alignLeft': '靠左',
  'dialog.table.alignCenter': '置中',
  'dialog.table.alignRight': '靠右',

  'dialog.link.title': '超連結',
  'dialog.link.text': '文字',
  'dialog.link.textPlaceholder': '連結文字',
  'dialog.link.url': '位址',

  'dialog.image.title': '插入網路圖片',
  'dialog.image.alt': '描述',
  'dialog.image.altPlaceholder': '圖片描述',
  'dialog.image.url': '位址',

  'dialog.about.title': '關於',
  'dialog.about.version': '版本 {version}',
  'dialog.about.description':
    '一款支援 Windows 10 / 11 的 Markdown 編輯器，支援即時預覽、大綱檢視、表格、原生 HTML 與 PDF / HTML 匯出。',
  'dialog.about.tech': '技術棧：Wails v3 · Go · Vue 3.5 · TypeScript',

  'dialog.shortcuts.title': '快速鍵',

  'confirm.unsaved.title': '未儲存的變更',
  'confirm.unsaved.message': '目前文件有未儲存的變更，確定要放棄這些變更嗎？',
  'confirm.unsaved.confirm': '放棄變更',

  'file.untitled': '未命名.md',
  'file.guide': '使用說明.md',

  'toast.switchedInstant': '已切換至即時預覽，請點擊要編輯的段落',
  'toast.clickParagraph': '請先點擊要編輯的段落，再使用此功能',
  'toast.multipleDropped': '一次只能開啟一個檔案，已開啟 {name}',
  'toast.opened': '已開啟 {name}',
  'toast.openFailedNoFile': '開啟失敗：無法讀取該檔案',
  'toast.openFailed': '開啟失敗：{error}',
  'toast.newDoc': '已新增文件',
  'toast.saved': '已儲存',
  'toast.saveFailed': '儲存失敗：{error}',
  'toast.savedAs': '已另存為 {name}',
  'toast.exportedHtml': '已匯出 HTML：{target}',
  'toast.exportHtmlFailed': '匯出 HTML 失敗：{error}',
  'toast.generatingPdf': '正在產生 PDF，請稍候…',
  'toast.exportedPdf': '已匯出 PDF：{target}',
  'toast.exportPdfFailed': '匯出 PDF 失敗：{error}',
  'toast.printFailed': '列印失敗：{error}',
  'toast.linkNotAtCursor': '游標不在連結上',
  'toast.linkCopied': '連結位址已複製',

  'fmt.placeholder.bold': '粗體文字',
  'fmt.placeholder.italic': '斜體文字',
  'fmt.placeholder.underline': '底線文字',
  'fmt.placeholder.code': '程式碼',
  'fmt.placeholder.strike': '刪除線',
  'fmt.placeholder.comment': '註解',
  'fmt.placeholder.image': '圖片',
  'fmt.placeholder.linkRef': '連結文字',
  'fmt.placeholder.footnote': '註腳內容',

  'welcome.tagline': '專注於寫作的 Markdown 編輯器',
  'welcome.start': '開始寫作',
  'welcome.open': '開啟檔案',
  'welcome.guide': '查看使用說明',
  'welcome.dropHint': '也可以把 .md 檔案直接拖入視窗',
  'welcome.f1.title': '即時預覽',
  'welcome.f1.desc': '在渲染頁面直接編輯，輸入 Markdown 標記立即生效',
  'welcome.f2.title': '大綱與表格',
  'welcome.f2.desc': '自動產生大綱，支援表格、公式、程式碼高亮與原生 HTML',
  'welcome.f3.title': '匯出與列印',
  'welcome.f3.desc': '一鍵匯出 PDF / HTML，支援列印',

  'welcome.doc': `# 使用說明

這是 **Markdown 編輯器** 的快速上手文件，按下面的說明幾分鐘就能熟悉全部功能。

## 第一步：開始編輯

- 直接點擊下方任意文字即可編輯，並即時看到渲染效果。
- 按 **Ctrl+N** 新增空白文件，按 **Ctrl+O** 開啟現有檔案，也可以把 \`.md\` 檔案直接拖進視窗。
- 編輯完成後按 **Ctrl+S** 儲存。

## 三種檢視模式

| 模式 | 快速鍵 | 說明 |
| --- | --- | --- |
| 即時預覽 | Ctrl+Alt+1 | 在渲染頁面上直接編輯，輸入 \`# \`、\`- \`、\`> \` 等標記會立刻轉換為對應格式 |
| 預覽模式 | Ctrl+Alt+2 | 唯讀預覽最終效果，適合閱讀、列印和匯出 |
| 原始碼模式 | Ctrl+Alt+3 | 直接編輯原始 Markdown 文字 |

## 選單功能一覽

- **檔案**：新增、開啟、儲存、另存新檔、匯出 PDF、匯出 HTML、列印
- **編輯**：復原、重做、剪下、複製、貼上、尋找（Ctrl+F）、取代（Ctrl+H）
- **段落**：標題 1-6 級、提升/降低標題層級、表格、程式碼區塊、公式區塊、引用、有序/無序/工作清單、分隔線、目錄、YAML 等
- **格式**：粗體、斜體、底線、行內程式碼、刪除線、註解、超連結、圖片、清除樣式
- **檢視**：切換三種模式、顯示/隱藏大綱、縮放、全螢幕
- **主題 / 語言**：亮色、暗色、跟隨系統；简体中文、繁體中文、English

## 常用快速鍵

| 操作 | 快速鍵 |
| --- | --- |
| 粗體 / 斜體 / 底線 | Ctrl+B / Ctrl+I / Ctrl+U |
| 插入連結 / 刪除線 | Ctrl+K / Alt+Shift+5 |
| 一級~六級標題 | Ctrl+1 ~ Ctrl+6 |
| 段落 / 引用 / 程式碼區塊 | Ctrl+0 / Ctrl+Shift+Q / Ctrl+Shift+K |
| 尋找 / 取代 | Ctrl+F / Ctrl+H |
| 匯出 HTML / 列印 | 檔案選單 / Ctrl+P |

## 小提示

- 左側大綱會隨文件標題自動產生，點擊即可跳轉。
- 即時預覽中按 **Esc** 結束目前段落編輯，按 **Enter** 新增下一段。
- 支援表格、工作清單、程式碼高亮、KaTeX 公式和原生 HTML。

> 提示：需要空白文件時按 Ctrl+N，或按 Ctrl+O 開啟你的檔案。
`,
}

const en: Record<MessageKey, string> = {
  'app.name': 'Markdown Editor',

  'menu.file': 'File',
  'menu.file.new': 'New',
  'menu.file.open': 'Open File',
  'menu.file.save': 'Save',
  'menu.file.saveAs': 'Save As',
  'menu.file.exportPdf': 'Export PDF',
  'menu.file.exportHtml': 'Export HTML',
  'menu.file.print': 'Print',

  'menu.edit': 'Edit',
  'menu.edit.undo': 'Undo',
  'menu.edit.redo': 'Redo',
  'menu.edit.cut': 'Cut',
  'menu.edit.copy': 'Copy',
  'menu.edit.paste': 'Paste',
  'menu.edit.find': 'Find',
  'menu.edit.replace': 'Replace',

  'menu.para': 'Paragraph',
  'menu.para.h1': 'Heading 1',
  'menu.para.h2': 'Heading 2',
  'menu.para.h3': 'Heading 3',
  'menu.para.h4': 'Heading 4',
  'menu.para.h5': 'Heading 5',
  'menu.para.h6': 'Heading 6',
  'menu.para.paragraph': 'Paragraph',
  'menu.para.headingUp': 'Promote Heading',
  'menu.para.headingDown': 'Demote Heading',
  'menu.para.table': 'Table',
  'menu.para.table.insert': 'Insert Table…',
  'menu.para.table.row': 'Insert Row Below',
  'menu.para.table.column': 'Insert Column Right',
  'menu.para.table.remove': 'Delete Table',
  'menu.para.codeBlock': 'Code Block',
  'menu.para.mathBlock': 'Math Block',
  'menu.para.quote': 'Quote',
  'menu.para.ol': 'Ordered List',
  'menu.para.ul': 'Unordered List',
  'menu.para.task': 'Task List',
  'menu.para.taskStatus': 'Task Status',
  'menu.para.taskTodo': 'To Do',
  'menu.para.taskDone': 'Done',
  'menu.para.indent': 'List Indent',
  'menu.para.indentIn': 'Increase Indent',
  'menu.para.indentOut': 'Decrease Indent',
  'menu.para.insertParagraph': 'Insert Paragraph Below',
  'menu.para.linkReference': 'Link Reference',
  'menu.para.footnote': 'Footnote',
  'menu.para.hr': 'Horizontal Rule',
  'menu.para.toc': 'Table of Contents',
  'menu.para.yaml': 'YAML Front Matter',

  'menu.fmt': 'Format',
  'menu.fmt.bold': 'Bold',
  'menu.fmt.italic': 'Italic',
  'menu.fmt.underline': 'Underline',
  'menu.fmt.code': 'Code',
  'menu.fmt.strike': 'Strikethrough',
  'menu.fmt.comment': 'Comment',
  'menu.fmt.link': 'Hyperlink',
  'menu.fmt.linkActions': 'Link Actions',
  'menu.fmt.linkOpen': 'Open Link',
  'menu.fmt.linkCopy': 'Copy Link Address',
  'menu.fmt.linkRemove': 'Remove Link',
  'menu.fmt.image': 'Image',
  'menu.fmt.imageLocal': 'Insert Local Image',
  'menu.fmt.imageRemote': 'Insert Remote Image',
  'menu.fmt.clear': 'Clear Formatting',

  'menu.view': 'View',
  'menu.view.outline': 'Outline',
  'menu.view.modeInstant': 'Instant Preview',
  'menu.view.modePreview': 'Preview Mode',
  'menu.view.modeSource': 'Source Code Mode',
  'menu.view.zoomIn': 'Zoom In',
  'menu.view.zoomOut': 'Zoom Out',
  'menu.view.zoomReset': 'Actual Size',
  'menu.view.fullscreen': 'Fullscreen',

  'menu.theme': 'Theme',
  'menu.theme.light': 'Light',
  'menu.theme.dark': 'Dark',
  'menu.theme.system': 'Follow System',

  'menu.language': 'Language',
  'menu.language.zhCN': '简体中文',
  'menu.language.zhTW': '繁體中文',
  'menu.language.en': 'English',

  'menu.help': 'Help',
  'menu.help.guide': 'Getting Started',
  'menu.help.shortcuts': 'Keyboard Shortcuts',
  'menu.help.about': 'About',

  'status.mode.instant': 'Instant Preview',
  'status.mode.preview': 'Preview Mode',
  'status.mode.source': 'Source Code Mode',
  'status.lineColumn': 'Ln {line}, Col {column}',
  'status.lines': '{lines} lines',
  'status.words': '{words} words',

  'outline.title': 'Outline',
  'outline.empty': 'No headings',
  'outline.untitled': 'Untitled',

  'find.placeholder': 'Find',
  'find.replacePlaceholder': 'Replace with',
  'find.prev': 'Previous (Shift+Enter)',
  'find.next': 'Next (Enter)',
  'find.close': 'Close (Esc)',
  'find.replace': 'Replace',
  'find.replaceAll': 'Replace All',
  'find.caseSensitive': 'Match case',
  'find.noMatch': 'No matches',
  'find.matchInfo': '{index} of {count} matches',
  'find.replacedOne': 'Replaced 1 match',
  'find.replacedCount': 'Replaced {count} matches',

  'editor.placeholder': 'Type Markdown here…',
  'editor.emptyHint': 'Click here to start typing…',
  'code.language': 'Language',
  'code.chooseLanguage': 'Choose language',
  'code.plainText': 'Plain Text',
  'code.exitHint': 'Press Enter on an empty line to exit',

  'common.cancel': 'Cancel',
  'common.insert': 'Insert',
  'common.ok': 'OK',
  'common.close': 'Close',

  'dialog.table.title': 'Insert Table',
  'dialog.table.rows': 'Rows',
  'dialog.table.cols': 'Columns',
  'dialog.table.align': 'Align',
  'dialog.table.alignDefault': 'Default',
  'dialog.table.alignLeft': 'Left',
  'dialog.table.alignCenter': 'Center',
  'dialog.table.alignRight': 'Right',

  'dialog.link.title': 'Hyperlink',
  'dialog.link.text': 'Text',
  'dialog.link.textPlaceholder': 'Link text',
  'dialog.link.url': 'URL',

  'dialog.image.title': 'Insert Remote Image',
  'dialog.image.alt': 'Alt',
  'dialog.image.altPlaceholder': 'Image description',
  'dialog.image.url': 'URL',

  'dialog.about.title': 'About',
  'dialog.about.version': 'Version {version}',
  'dialog.about.description':
    'A Markdown editor for Windows 10 / 11 with instant preview, outline view, tables, raw HTML, and PDF / HTML export.',
  'dialog.about.tech': 'Tech stack: Wails v3 · Go · Vue 3.5 · TypeScript',

  'dialog.shortcuts.title': 'Keyboard Shortcuts',

  'confirm.unsaved.title': 'Unsaved Changes',
  'confirm.unsaved.message': 'The current document has unsaved changes. Discard them?',
  'confirm.unsaved.confirm': 'Discard Changes',

  'file.untitled': 'Untitled.md',
  'file.guide': 'Getting Started.md',

  'toast.switchedInstant': 'Switched to Instant Preview. Click a paragraph to edit.',
  'toast.clickParagraph': 'Click a paragraph to edit before using this action',
  'toast.multipleDropped': 'Only one file can be opened at a time. Opened {name}',
  'toast.opened': 'Opened {name}',
  'toast.openFailedNoFile': 'Open failed: unable to read the file',
  'toast.openFailed': 'Open failed: {error}',
  'toast.newDoc': 'New document created',
  'toast.saved': 'Saved',
  'toast.saveFailed': 'Save failed: {error}',
  'toast.savedAs': 'Saved as {name}',
  'toast.exportedHtml': 'Exported HTML: {target}',
  'toast.exportHtmlFailed': 'HTML export failed: {error}',
  'toast.generatingPdf': 'Generating PDF, please wait…',
  'toast.exportedPdf': 'Exported PDF: {target}',
  'toast.exportPdfFailed': 'PDF export failed: {error}',
  'toast.printFailed': 'Print failed: {error}',
  'toast.linkNotAtCursor': 'Cursor is not on a link',
  'toast.linkCopied': 'Link address copied',

  'fmt.placeholder.bold': 'bold text',
  'fmt.placeholder.italic': 'italic text',
  'fmt.placeholder.underline': 'underlined text',
  'fmt.placeholder.code': 'code',
  'fmt.placeholder.strike': 'strikethrough',
  'fmt.placeholder.comment': 'comment',
  'fmt.placeholder.image': 'image',
  'fmt.placeholder.linkRef': 'link text',
  'fmt.placeholder.footnote': 'footnote content',

  'welcome.tagline': 'A Markdown editor focused on writing',
  'welcome.start': 'Start Writing',
  'welcome.open': 'Open File',
  'welcome.guide': 'View Getting Started Guide',
  'welcome.dropHint': 'You can also drag a .md file into the window',
  'welcome.f1.title': 'Instant Preview',
  'welcome.f1.desc': 'Edit directly on the rendered page; Markdown syntax takes effect as you type',
  'welcome.f2.title': 'Outline & Tables',
  'welcome.f2.desc': 'Automatic outline, tables, math, syntax highlighting, and raw HTML',
  'welcome.f3.title': 'Export & Print',
  'welcome.f3.desc': 'One-click PDF / HTML export, plus printing support',

  'welcome.doc': `# Getting Started

This is the quick-start guide for **Markdown Editor**. Follow the steps below to learn all the features in a few minutes.

## Step 1: Start Editing

- Click any text below to edit it directly and see the rendered result in real time.
- Press **Ctrl+N** for a blank document, **Ctrl+O** to open an existing file, or drag a \`.md\` file into the window.
- Press **Ctrl+S** to save when you are done.

## Three View Modes

| Mode | Shortcut | Description |
| --- | --- | --- |
| Instant Preview | Ctrl+Alt+1 | Edit directly on the rendered page; typing \`# \`, \`- \`, \`> \` converts it into the matching format immediately |
| Preview Mode | Ctrl+Alt+2 | Read-only preview of the final result, ideal for reading, printing, and exporting |
| Source Code Mode | Ctrl+Alt+3 | Edit the raw Markdown text directly |

## Menu Overview

- **File**: New, Open, Save, Save As, Export PDF, Export HTML, Print
- **Edit**: Undo, Redo, Cut, Copy, Paste, Find (Ctrl+F), Replace (Ctrl+H)
- **Paragraph**: Headings 1-6, Promote/Demote Heading, Table, Code Block, Math Block, Quote, Ordered/Unordered/Task List, Horizontal Rule, TOC, YAML, and more
- **Format**: Bold, Italic, Underline, Inline Code, Strikethrough, Comment, Hyperlink, Image, Clear Formatting
- **View**: Switch view modes, toggle outline, zoom, fullscreen
- **Theme / Language**: Light, Dark, Follow System; 简体中文, 繁體中文, English

## Common Shortcuts

| Action | Shortcut |
| --- | --- |
| Bold / Italic / Underline | Ctrl+B / Ctrl+I / Ctrl+U |
| Insert Link / Strikethrough | Ctrl+K / Alt+Shift+5 |
| Headings 1-6 | Ctrl+1 ~ Ctrl+6 |
| Paragraph / Quote / Code Block | Ctrl+0 / Ctrl+Shift+Q / Ctrl+Shift+K |
| Find / Replace | Ctrl+F / Ctrl+H |
| Export HTML / Print | File menu / Ctrl+P |

## Tips

- The outline on the left is generated from headings automatically; click an item to jump to it.
- In Instant Preview, press **Esc** to finish editing a paragraph and **Enter** to create a new one.
- Supports tables, task lists, syntax highlighting, KaTeX math, and raw HTML.

> Tip: press Ctrl+N for a blank document, or Ctrl+O to open your own file.
`,
}

const MESSAGES: Record<Locale, Record<MessageKey, string>> = {
  'zh-CN': zhCN,
  'zh-TW': zhTW,
  en,
}

export function detectLocale(): Locale {
  const saved = localStorage.getItem('mdviewer.locale')
  if (saved === 'zh-CN' || saved === 'zh-TW' || saved === 'en') return saved
  const lang = (navigator.language || '').toLowerCase()
  if (lang.startsWith('zh')) {
    return /(tw|hk|mo|hant)/.test(lang) ? 'zh-TW' : 'zh-CN'
  }
  return 'en'
}

export const locale = ref<Locale>(detectLocale())

export function tr(lang: Locale, key: MessageKey, params?: Record<string, string | number>): string {
  const template = MESSAGES[lang][key] ?? zhCN[key] ?? key
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}

export function t(key: MessageKey, params?: Record<string, string | number>): string {
  return tr(locale.value, key, params)
}

export function setLocale(next: Locale): void {
  locale.value = next
  localStorage.setItem('mdviewer.locale', next)
  document.documentElement.lang = next
}

export function initI18n(): void {
  document.documentElement.lang = locale.value
}

/** 获取指定语言的欢迎文档，用于语言切换时替换未修改的初始文档 */
export function welcomeDoc(lang: Locale): string {
  const doc = tr(lang, 'welcome.doc')
  if (!/Mac/i.test(navigator.userAgent)) return doc
  return doc.replace(/Ctrl\+/g, '⌘').replace(/Alt\+/g, '⌥').replace(/Shift\+/g, '⇧')
}
