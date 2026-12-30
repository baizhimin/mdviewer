import { renderMarkdown } from './markdown'
import { locale } from './i18n'
import { renderDiagramsIn } from './diagrams'

const EXPORT_CSS = `
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 32px 40px;
  background: #ffffff;
  color: #24292f;
  font-family: "Microsoft YaHei UI", "Segoe UI", "PingFang SC", system-ui, sans-serif;
  font-size: 15px;
  line-height: 1.75;
  -webkit-font-smoothing: antialiased;
}
.markdown-body { max-width: 900px; margin: 0 auto; word-wrap: break-word; }
.markdown-body h1, .markdown-body h2, .markdown-body h3,
.markdown-body h4, .markdown-body h5, .markdown-body h6 {
  margin: 1.4em 0 .6em; font-weight: 600; line-height: 1.35;
}
.markdown-body h1 { font-size: 2em; padding-bottom: .3em; border-bottom: 1px solid #e1e4e8; }
.markdown-body h2 { font-size: 1.5em; padding-bottom: .25em; border-bottom: 1px solid #e1e4e8; }
.markdown-body h3 { font-size: 1.25em; }
.markdown-body h4 { font-size: 1.1em; }
.markdown-body h5 { font-size: 1em; }
.markdown-body h6 { font-size: .95em; color: #6b7280; }
.markdown-body p { margin: .75em 0; }
.markdown-body a { color: #2f6fed; text-decoration: none; }
.markdown-body ul, .markdown-body ol { padding-left: 1.6em; margin: .65em 0; }
.markdown-body li { margin: .25em 0; }
.markdown-body li.task-list-item { list-style: none; margin-left: -1.3em; }
.markdown-body blockquote {
  margin: .9em 0; padding: .2em 1em; color: #6b7280;
  border-left: 3px solid #d6dae0; background: #f5f6f8;
}
.markdown-body blockquote > *:first-child { margin-top: 0; }
.markdown-body blockquote > *:last-child { margin-bottom: 0; }
.markdown-body code {
  font-family: "Cascadia Code", Consolas, "Courier New", monospace;
  font-size: .88em; background: #f5f6f8; padding: .18em .4em; border-radius: 4px;
}
.markdown-body pre {
  margin: .9em 0; padding: .9em 1em; overflow: auto; background: #f5f6f8;
  border: 1px solid #e1e4e8; border-radius: 6px; line-height: 1.55;
  page-break-inside: avoid;
}
.markdown-body pre code { background: none; padding: 0; font-size: .86em; white-space: pre; }
.markdown-body table { border-collapse: collapse; margin: .9em 0; width: 100%; page-break-inside: avoid; }
.markdown-body th, .markdown-body td { border: 1px solid #cfd4da; padding: .45em .85em; }
.markdown-body th { background: #f5f6f8; font-weight: 600; }
.markdown-body tbody tr:nth-child(2n) td { background: #fafbfc; }
.markdown-body img { max-width: 100%; }
.markdown-body hr { height: 1px; border: none; background: #e1e4e8; margin: 1.8em 0; }
.markdown-body .math-block { margin: .9em 0; text-align: center; overflow-x: auto; }
.markdown-body .diagram-block { margin: .9em 0; text-align: center; overflow-x: auto; page-break-inside: avoid; }
.markdown-body .diagram-block svg { max-width: 100%; height: auto; }
.markdown-body .diagram-block.diagram-error { text-align: left; }
.markdown-body .diagram-error-msg { color: #cf222e; font-size: .85em; margin-top: .4em; }
.markdown-body .toc ul { list-style: none; padding-left: 0; }
.markdown-body .toc-item { margin: .2em 0; }
.markdown-body .toc-level-2 { padding-left: 1em; }
.markdown-body .toc-level-3 { padding-left: 2em; }
.markdown-body .toc-level-4, .markdown-body .toc-level-5, .markdown-body .toc-level-6 { padding-left: 3em; }
.markdown-body .footnotes { font-size: .9em; color: #6b7280; border-top: 1px solid #e1e4e8; margin-top: 2em; }
.markdown-body .hljs-comment, .markdown-body .hljs-quote { color: #8b949e; font-style: italic; }
.markdown-body .hljs-keyword, .markdown-body .hljs-selector-tag,
.markdown-body .hljs-literal, .markdown-body .hljs-section { color: #cf222e; }
.markdown-body .hljs-string, .markdown-body .hljs-attr,
.markdown-body .hljs-addition { color: #0a7d33; }
.markdown-body .hljs-number, .markdown-body .hljs-symbol,
.markdown-body .hljs-bullet { color: #0550ae; }
.markdown-body .hljs-title, .markdown-body .hljs-name,
.markdown-body .hljs-type { color: #8250df; }
@page { margin: 18mm 16mm; }
@media print {
  body { padding: 0; }
  .markdown-body { max-width: none; }
  .markdown-body pre, .markdown-body blockquote, .markdown-body table { page-break-inside: avoid; }
}
`

function escapeTitle(title: string): string {
  return title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** 生成自包含的 HTML 文档，用于「导出 HTML」与「导出 PDF」 */
export async function buildExportHtml(title: string, markdown: string): Promise<string> {
  const { html } = renderMarkdown(markdown, { forExport: true })
  const container = document.createElement('div')
  container.innerHTML = html
  await renderDiagramsIn(container, { theme: 'light' })
  return `<!DOCTYPE html>
<html lang="${locale.value}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeTitle(title)}</title>
<style>${EXPORT_CSS}</style>
</head>
<body>
<article class="markdown-body">
${container.innerHTML}
</article>
</body>
</html>`
}
