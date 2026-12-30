import mermaid from 'mermaid'
import { instance as vizInstance } from '@viz-js/viz'
import * as vega from 'vega'
import * as vegaLite from 'vega-lite'

export type DiagramKind = 'mermaid' | 'graphviz' | 'vega' | 'vega-lite'

const LANG_MAP: Record<string, DiagramKind> = {
  mermaid: 'mermaid',
  dot: 'graphviz',
  graphviz: 'graphviz',
  vega: 'vega',
  'vega-lite': 'vega-lite',
  vegalite: 'vega-lite',
  vl: 'vega-lite',
}

/** 判断代码围栏语言是否属于图表语法 */
export function diagramKindForLang(lang: string): DiagramKind | '' {
  return LANG_MAP[(lang ?? '').trim().toLowerCase()] ?? ''
}

type Theme = 'light' | 'dark'

function currentTheme(override?: Theme): Theme {
  if (override) return override
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

let mermaidTheme = ''
let mermaidSeq = 0

function ensureMermaid(theme: Theme): void {
  if (mermaidTheme === theme) return
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: theme === 'dark' ? 'dark' : 'default',
    fontFamily: '"Microsoft YaHei UI", "Segoe UI", "PingFang SC", system-ui, sans-serif',
    flowchart: { useMaxWidth: true },
    sequence: { useMaxWidth: true },
    gantt: { useMaxWidth: true },
  })
  mermaidTheme = theme
}

let vizPromise: Promise<Awaited<ReturnType<typeof vizInstance>>> | null = null

function getViz() {
  if (!vizPromise) vizPromise = vizInstance()
  return vizPromise
}

/** 串行执行渲染，避免 Mermaid 在并发渲染时互相干扰 */
let renderQueue: Promise<unknown> = Promise.resolve()
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const result = renderQueue.then(task, task)
  renderQueue = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

async function renderOne(kind: DiagramKind, source: string, theme: Theme): Promise<string> {
  switch (kind) {
    case 'mermaid': {
      ensureMermaid(theme)
      const id = `mdviewer-mermaid-${++mermaidSeq}`
      try {
        const { svg } = await mermaid.render(id, source)
        return svg
      } finally {
        document.getElementById(id)?.remove()
        document.getElementById(`d${id}`)?.remove()
      }
    }
    case 'graphviz': {
      const viz = await getViz()
      const svg = viz.renderSVGElement(source)
      return svg.outerHTML
    }
    case 'vega':
    case 'vega-lite': {
      const spec = JSON.parse(source)
      const vgSpec = kind === 'vega-lite' ? vegaLite.compile(spec).spec : spec
      const runtime = vega.parse(vgSpec)
      const view = new vega.View(runtime, { renderer: 'none' })
      try {
        return await view.toSVG()
      } finally {
        view.finalize()
      }
    }
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

export interface RenderDiagramOptions {
  theme?: Theme
  force?: boolean
}

/** 渲染容器内所有图表占位块（Mermaid / Graphviz / Vega / Vega-Lite） */
export async function renderDiagramsIn(
  container: HTMLElement,
  options: RenderDiagramOptions = {},
): Promise<void> {
  const nodes = Array.from(container.querySelectorAll<HTMLElement>('.diagram-block'))
  if (nodes.length === 0) return
  const theme = currentTheme(options.theme)
  for (const node of nodes) {
    // 某些净化配置会移除 data-source，因此从 class / 源码节点中兜底读取
    const classKind = /diagram-kind-(mermaid|graphviz|vega|vega-lite)/.exec(node.className)?.[1] ?? ''
    const kind = (node.dataset.diagram || classKind) as DiagramKind
    const source =
      node.dataset.source || node.querySelector('.diagram-source')?.textContent || ''
    if (!kind || !source) continue
    if (!node.dataset.diagram) node.dataset.diagram = kind
    if (!node.dataset.source) node.dataset.source = source
    if (!options.force && node.dataset.rendered === 'true' && node.dataset.renderedTheme === theme) continue
    if (node.dataset.rendering === 'true') continue
    node.dataset.rendering = 'true'
    try {
      const svg = await enqueue(() => renderOne(kind, source, theme))
      node.innerHTML = svg
      node.dataset.rendered = 'true'
      node.dataset.renderedTheme = theme
      node.classList.add('diagram-rendered')
      node.classList.remove('diagram-error')
    } catch (error) {
      node.dataset.rendered = 'error'
      node.dataset.renderedTheme = theme
      node.classList.remove('diagram-rendered')
      node.classList.add('diagram-error')
      node.innerHTML = `<pre class="diagram-source">${escapeHtml(source)}</pre><div class="diagram-error-msg">图表渲染失败：${escapeHtml(errorMessage(error))}</div>`
    } finally {
      delete node.dataset.rendering
    }
  }
}

/** 监听主题切换并重新渲染容器中的图表 */
export function observeDiagramTheme(getContainer: () => HTMLElement | null): () => void {
  if (typeof MutationObserver === 'undefined') return () => {}
  let last = currentTheme()
  const observer = new MutationObserver(() => {
    const theme = currentTheme()
    if (theme === last) return
    last = theme
    const container = getContainer()
    if (container) void renderDiagramsIn(container, { theme })
  })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}
