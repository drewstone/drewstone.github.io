// Renders a paper's pages with pdf.js for PaperViewer.astro, which imports this module only when the viewer
// nears the screen or the reader taps "Read the paper", so pdf.js and its worker never weigh on the first load.
import { GlobalWorkerOptions, TextLayer, getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { PDFPageProxy, RenderTask } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerSrc

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3]
const ZOOM_MIN = 0.5
const ZOOM_MAX = 4
/** Pages stop growing past this width (CSS px): a wider page reads worse, not better. */
const MAX_PAGE_WIDTH = 900
/** Below this width the margins are cropped to the text block, so phone text is a third larger. */
const NARROW = 640
/** Space kept around the text block when cropping, in PDF points. */
const CROP_PAD = 14
/** Stays under iOS Safari's canvas area limit at high zoom. */
const MAX_PIXELS = 12_000_000

interface Page {
  n: number
  proxy: PDFPageProxy
  width: number
  height: number
  box: HTMLElement
  layer: HTMLElement
  x0: number
  x1: number
  canvas?: HTMLCanvasElement
  rendered: number
  task?: RenderTask
  near: boolean
}

export async function mount(root: HTMLElement): Promise<void> {
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const scroller = find('[data-pages]')
  const first = find('[data-first]')
  const rest = find('[data-rest]')
  const counter = find('[data-counter]')
  const zoomLabel = find('[data-zoom-label]')

  const doc = await getDocument({ url: root.dataset.src!, isEvalSupported: false }).promise
  const proxies = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)))
  const texts = await Promise.all(proxies.map((proxy) => proxy.getTextContent()))

  // The horizontal extent of the text on every page, for cropping the margins on narrow screens.
  let left = Infinity
  let right = -Infinity
  for (const text of texts) {
    for (const item of text.items) {
      if (!('str' in item) || !item.str.trim()) continue
      left = Math.min(left, item.transform[4])
      right = Math.max(right, item.transform[4] + item.width)
    }
  }

  const pages: Page[] = proxies.map((proxy, i) => {
    const { width, height } = proxy.getViewport({ scale: 1 })
    const box = document.createElement('div')
    box.className = 'pv-page'
    box.dataset.page = String(i + 1)
    const layer = document.createElement('div')
    layer.className = 'textLayer'
    box.append(layer)
    ;(i === 0 ? first : rest).append(box)
    return { n: i + 1, proxy, width, height, box, layer, x0: 0, x1: width, rendered: 0, near: false }
  })
  const byBox = new Map(pages.map((page) => [page.box, page]))

  let zoom = 1
  let scale = 1
  let width = 0
  const layout = () => {
    const style = getComputedStyle(scroller)
    width = scroller.clientWidth
    const avail = width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    const crop = avail < NARROW && right > left
    for (const page of pages) {
      page.x0 = crop ? Math.max(0, left - CROP_PAD) : 0
      page.x1 = crop ? Math.min(page.width, right + CROP_PAD) : page.width
    }
    scale = (Math.min(avail, MAX_PAGE_WIDTH) / (pages[0].x1 - pages[0].x0)) * zoom
    for (const page of pages) {
      page.box.style.width = `${(page.x1 - page.x0) * scale}px`
      page.box.style.height = `${page.height * scale}px`
      page.box.style.setProperty('--total-scale-factor', String(scale))
      page.layer.style.left = `${-page.x0 * scale}px`
      page.layer.style.width = `${page.width * scale}px`
      page.layer.style.height = `${page.height * scale}px`
    }
  }

  const render = async (page: Page) => {
    const s = scale
    page.task?.cancel()
    const cssWidth = (page.x1 - page.x0) * s
    const cssHeight = page.height * s
    const output = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(MAX_PIXELS / (cssWidth * cssHeight)))
    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(cssWidth * output)
    canvas.height = Math.floor(cssHeight * output)
    canvas.setAttribute('aria-hidden', 'true')
    const task = page.proxy.render({
      canvasContext: canvas.getContext('2d', { alpha: false })!,
      canvas,
      viewport: page.proxy.getViewport({ scale: s * output }),
      transform: [1, 0, 0, 1, -page.x0 * s * output, 0],
    })
    page.task = task
    try {
      await task.promise
    } catch (error) {
      if ((error as Error)?.name === 'RenderingCancelledException') return
      page.rendered = s
      return
    }
    if (page.task !== task) return
    page.task = undefined
    page.canvas?.remove()
    page.box.prepend(canvas)
    page.canvas = canvas
    page.rendered = s
  }

  // Render the pages near the screen, closest first, one at a time.
  let busy = false
  const pump = async () => {
    if (busy) return
    busy = true
    try {
      for (;;) {
        const middle = window.innerHeight / 2
        const distance = (page: Page) => {
          const rect = page.box.getBoundingClientRect()
          return Math.abs(rect.top + rect.height / 2 - middle)
        }
        const next = pages.filter((page) => page.near && page.rendered !== scale).sort((a, b) => distance(a) - distance(b))[0]
        if (!next) break
        await render(next)
      }
    } finally {
      busy = false
    }
  }

  const release = (page: Page) => {
    page.task?.cancel()
    page.task = undefined
    page.canvas?.remove()
    page.canvas = undefined
    page.rendered = 0
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const page = byBox.get(entry.target as HTMLElement)!
        page.near = entry.isIntersecting
        if (!page.near) release(page)
      }
      void pump()
    },
    { rootMargin: '120% 0px' },
  )

  // The page under a line 40% down the screen, and how far down it that line falls, so zooming keeps the reader's place.
  const anchor = () => {
    const line = window.innerHeight * 0.4
    for (const page of pages) {
      const rect = page.box.getBoundingClientRect()
      if (rect.height && rect.bottom > line) {
        return { page, fraction: Math.max(0, (line - rect.top) / rect.height), across: (scroller.scrollLeft + scroller.clientWidth / 2) / scroller.scrollWidth }
      }
    }
    return undefined
  }
  const restore = (place: ReturnType<typeof anchor>) => {
    if (!place) return
    const rect = place.page.box.getBoundingClientRect()
    window.scrollBy(0, rect.top + place.fraction * rect.height - window.innerHeight * 0.4)
    scroller.scrollLeft = place.across * scroller.scrollWidth - scroller.clientWidth / 2
  }

  const showPage = () => {
    if (root.dataset.open !== 'true') {
      counter.textContent = `${pages.length} pages`
      return
    }
    const line = window.innerHeight * 0.4
    let current = 1
    for (const page of pages) if (page.box.getBoundingClientRect().top <= line) current = page.n
    counter.textContent = `Page ${current} of ${pages.length}`
  }

  let settle = 0
  const setZoom = (next: number) => {
    next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next))
    if (Math.abs(next - zoom) < 0.001) return
    const place = anchor()
    zoom = next
    for (const page of pages) page.task?.cancel()
    layout()
    restore(place)
    zoomLabel.textContent = Math.abs(zoom - 1) < 0.001 ? 'Fit' : `${Math.round(zoom * 100)}%`
    zoomLabel.setAttribute('aria-label', Math.abs(zoom - 1) < 0.001 ? 'Fit to width' : `Zoom ${Math.round(zoom * 100)}%, fit to width`)
    find<HTMLButtonElement>('[data-zoom="-1"]').disabled = zoom <= ZOOM_STEPS[0] + 0.001
    find<HTMLButtonElement>('[data-zoom="1"]').disabled = zoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1] - 0.001
    window.clearTimeout(settle)
    settle = window.setTimeout(() => void pump(), 120)
  }
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-zoom]')) {
    button.disabled = false
    button.addEventListener('click', () => {
      const step = Number(button.dataset.zoom)
      if (step === 0) return setZoom(1)
      const steps = step > 0 ? ZOOM_STEPS.filter((z) => z > zoom + 0.001) : ZOOM_STEPS.filter((z) => z < zoom - 0.001).reverse()
      if (steps.length) setZoom(steps[0])
    })
  }
  // A trackpad pinch arrives as a wheel event with ctrlKey; it zooms the paper instead of the whole page.
  scroller.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey || root.dataset.open !== 'true') return
      event.preventDefault()
      setZoom(zoom * Math.exp(-event.deltaY * 0.01))
    },
    { passive: false },
  )

  const setOpen = (open: boolean) => {
    root.dataset.open = String(open)
    if (open) rest.removeAttribute('hidden')
    else {
      rest.setAttribute('hidden', 'until-found')
      if (zoom !== 1) setZoom(1)
      if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start' })
    }
    showPage()
    void pump()
  }
  find('[data-start]').addEventListener('click', () => setOpen(true))
  find('[data-collapse]').addEventListener('click', () => setOpen(false))
  // Find in page reveals a match in the folded pages where the browser supports hidden="until-found".
  rest.addEventListener('beforematch', () => setOpen(true))

  let ticking = false
  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        ticking = false
        showPage()
      })
    },
    { passive: true },
  )
  new ResizeObserver(() => {
    if (scroller.clientWidth === width) return
    const place = anchor()
    layout()
    restore(place)
    void pump()
  }).observe(scroller)

  layout()
  for (const page of pages) observer.observe(page.box)
  root.dataset.state = 'ready'
  setOpen(root.dataset.open === 'true')

  // Text layers make the pages selectable and searchable; all pages get one, rendered or not.
  for (const [i, page] of pages.entries()) {
    page.box.style.setProperty('--scale-round-x', '1px')
    page.box.style.setProperty('--scale-round-y', '1px')
    await new TextLayer({ textContentSource: texts[i], container: page.layer, viewport: page.proxy.getViewport({ scale: 1 }) }).render()
  }
}
