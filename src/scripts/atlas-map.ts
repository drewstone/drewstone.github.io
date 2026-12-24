type DomainMeta = {
  id: string
  name: string
  shortName?: string
  overview: string
  termCount: number
  maxDepth: number
  x: number
  y: number
  r: number
  hue: number
  roots: { id: string; name: string; kids: number }[]
}

type Manifest = {
  version: string
  generatedAt: string
  domainCount: number
  termCount: number
  maxDepth: number
  domains: DomainMeta[]
}

type Packed = {
  ids: string[]
  names: string[]
  x: number[]
  y: number[]
  depth: number[]
  parent: number[]
  kids: number[]
}

type Term = {
  id: string
  name: string
  definition: string
  depth: number
  source?: string
  why?: string
  rule?: string
  fail?: string
  cost?: string
  prompt?: string
  frontier?: string
  children: Term[]
}

type DomainFile = {
  id: string
  name: string
  overview: string
  refs: { title: string; url: string }[]
  termCount: number
  maxDepth: number
  terms: Term[]
}

type Camera = { x: number; y: number; zoom: number }
type Hit = { id: string; x: number; y: number; r: number; kind: 'domain' | 'term' }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const canvas = $<HTMLCanvasElement>('atlas-canvas')
const searchInput = $<HTMLInputElement>('atlas-search')
const searchOut = $<HTMLElement>('atlas-search-out')
const panel = $<HTMLElement>('atlas-panel')
const crumb = $<HTMLElement>('atlas-crumb')
const status = $<HTMLElement>('atlas-status')

let manifest: Manifest
let camera: Camera = { x: 0, y: 0, zoom: 0.22 }
let fitted = true
let hits: Hit[] = []
let hover: string | undefined
let selected: string | undefined
let frame = 0
let travel = 0
const packed = new Map<string, Packed>()
const trees = new Map<string, DomainFile>()
const loading = new Map<string, Promise<void>>()
let searchIndex: [string, string][] | null = null
let stars: { x: number; y: number; a: number; s: number }[] = []

const reduced = matchMedia('(prefers-reduced-motion: reduce)')

function token(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function theme() {
  const dark = document.documentElement.dataset.theme === 'dark'
  return {
    dark,
    bg: token('--bg') || (dark ? '#131120' : '#ffffff'),
    fg: token('--fg') || (dark ? '#ece8f7' : '#111111'),
    muted: token('--fg-muted') || '#4a4a4a',
    faint: token('--fg-faint') || '#7a7a7a',
    border: token('--border') || '#d4d4d4',
    info: token('--c-info') || '#1d4ed8',
    action: token('--c-action') || '#6d28d9',
    run: token('--c-run') || '#b45309',
    ok: token('--c-ok') || '#15803d',
  }
}

function domainColor(domain: DomainMeta, dark: boolean) {
  const sat = dark ? 62 : 48
  const lit = dark ? 68 : 38
  return `hsl(${domain.hue} ${sat}% ${lit}%)`
}

function shortName(name: string) {
  return name.split(',')[0]?.trim() || name
}

function domainLabel(domain: DomainMeta) {
  return domain.shortName || shortName(domain.name)
}

function requestDraw() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    paint()
  })
}

function worldToScreen(x: number, y: number) {
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  return {
    x: w / 2 + (x - camera.x) * camera.zoom,
    y: h / 2 + (y - camera.y) * camera.zoom,
  }
}

function fitCamera(points: { x: number; y: number }[], pad = 72): Camera {
  if (!points.length) return { x: 0, y: 0, zoom: 0.22 }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of points) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  const w = Math.max(1, canvas.clientWidth - pad)
  const h = Math.max(1, canvas.clientHeight - pad)
  const zoom = Math.max(0.04, Math.min(2.4, w / Math.max(1, maxX - minX), h / Math.max(1, maxY - minY)))
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, zoom }
}

function overviewPoints() {
  return manifest.domains.flatMap((d) => [
    { x: d.x - d.r, y: d.y - d.r },
    { x: d.x + d.r, y: d.y + d.r },
  ])
}

function stopTravel() {
  cancelAnimationFrame(travel)
  travel = 0
}

function moveCamera(to: Camera, animate: boolean) {
  stopTravel()
  if (!animate || reduced.matches) {
    camera = to
    requestDraw()
    return
  }
  const from = { ...camera }
  const began = performance.now()
  const step = (now: number) => {
    const t = Math.max(0, Math.min(1, (now - began) / 380))
    const s = t * t * (3 - 2 * t)
    camera = {
      x: from.x + (to.x - from.x) * s,
      y: from.y + (to.y - from.y) * s,
      zoom: from.zoom * Math.pow(to.zoom / from.zoom, s),
    }
    paint()
    if (t < 1) travel = requestAnimationFrame(step)
    else travel = 0
  }
  travel = requestAnimationFrame(step)
}

function zoomAt(factor: number, sx: number, sy: number, animate = false) {
  fitted = false
  const next = Math.max(0.035, Math.min(8, camera.zoom * factor))
  const wx = camera.x + (sx - canvas.clientWidth / 2) / camera.zoom
  const wy = camera.y + (sy - canvas.clientHeight / 2) / camera.zoom
  moveCamera({
    x: wx - (sx - canvas.clientWidth / 2) / next,
    y: wy - (sy - canvas.clientHeight / 2) / next,
    zoom: next,
  }, animate)
}

async function ensureDomain(id: string) {
  if (packed.has(id) && trees.has(id)) return
  const existing = loading.get(id)
  if (existing) return existing
  const job = Promise.all([
    packed.has(id) ? Promise.resolve() : fetch(`/atlas-data/p/${id}.json`).then((r) => r.json()).then((data) => { packed.set(id, data) }),
    trees.has(id) ? Promise.resolve() : fetch(`/atlas-data/d/${id}.json`).then((r) => r.json()).then((data) => { trees.set(id, data) }),
  ]).then(() => { loading.delete(id); requestDraw() })
  loading.set(id, job)
  return job
}

function visibleDomains() {
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  return manifest.domains.filter((d) => {
    const p = worldToScreen(d.x, d.y)
    const r = d.r * camera.zoom
    return p.x + r > -40 && p.y + r > -40 && p.x - r < w + 40 && p.y - r < h + 40
  })
}

function maybeLoadVisible() {
  if (camera.zoom < 0.28) return
  for (const domain of visibleDomains()) {
    if (domain.r * camera.zoom > 46) void ensureDomain(domain.id)
  }
}

function findTerm(id: string): { domain: DomainFile; term: Term; path: Term[] } | null {
  const domainId = id.split('/')[0]
  const domain = trees.get(domainId)
  if (!domain) return null
  const path: Term[] = []
  const walk = (terms: Term[]): Term | null => {
    for (const term of terms) {
      path.push(term)
      if (term.id === id) return term
      const hit = walk(term.children)
      if (hit) return hit
      path.pop()
    }
    return null
  }
  const term = walk(domain.terms)
  return term ? { domain, term, path } : null
}

function locatePacked(id: string) {
  const domainId = id.split('/')[0]
  const data = packed.get(domainId)
  if (!data) return null
  const index = data.ids.indexOf(id)
  if (index < 0) return null
  return { data, index, x: data.x[index], y: data.y[index] }
}

function setUrl(id?: string) {
  const url = new URL(location.href)
  if (id) url.searchParams.set('id', id)
  else url.searchParams.delete('id')
  history.replaceState({}, '', url)
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!))
}

function renderPanel() {
  if (!selected) {
    panel.hidden = true
    panel.innerHTML = ''
    crumb.innerHTML = `<a href="/atlas">atlas</a>`
    return
  }
  const domainMeta = manifest.domains.find((d) => d.id === selected || selected!.startsWith(d.id + '/') || selected === d.id)
  if (selected && !selected.includes('/')) {
    const domain = trees.get(selected)
    const meta = manifest.domains.find((d) => d.id === selected)!
    crumb.innerHTML = `<a href="/atlas">atlas</a><span>/</span><span>${escapeHtml(shortName(meta.name))}</span>`
    panel.hidden = false
    panel.innerHTML = `
      <div class="atlas-panel-top">
        <p class="atlas-kicker">${meta.termCount.toLocaleString()} terms · depth ${meta.maxDepth}</p>
        <button type="button" class="atlas-close" data-close aria-label="Close details">Close</button>
      </div>
      <h2>${escapeHtml(meta.name)}</h2>
      <p>${escapeHtml(meta.overview)}</p>
      <p class="atlas-panel-links"><a href="/atlas/${meta.id}">Open domain tree</a></p>
      <h3>Branches</h3>
      <ul class="atlas-children">${meta.roots.map((root) => `<li><button type="button" data-focus="${escapeHtml(root.id)}">${escapeHtml(root.name)}</button></li>`).join('')}</ul>
      ${domain ? `<h3>References</h3><ul class="atlas-refs">${domain.refs.map((ref) => `<li><a href="${escapeHtml(ref.url)}" rel="noopener noreferrer" target="_blank">${escapeHtml(ref.title)}</a></li>`).join('')}</ul>` : ''}
    `
    return
  }
  const found = selected ? findTerm(selected) : null
  if (!found) {
    panel.hidden = false
    panel.innerHTML = `<p>Loading term…</p>`
    return
  }
  const { domain, term, path } = found
  crumb.innerHTML = [
    `<a href="/atlas">atlas</a>`,
    `<a href="/atlas/${domain.id}">${escapeHtml(shortName(domain.name))}</a>`,
    ...path.map((step, i) => i === path.length - 1
      ? `<span>${escapeHtml(step.name)}</span>`
      : `<button type="button" data-focus="${escapeHtml(step.id)}">${escapeHtml(step.name)}</button>`),
  ].join('<span>/</span>')
  const extras = (['why', 'rule', 'fail', 'cost', 'prompt', 'frontier'] as const)
    .filter((key) => term[key])
    .map((key) => `<p class="atlas-note"><span>${key}</span>${escapeHtml(term[key]!)}</p>`)
    .join('')
  panel.hidden = false
  panel.innerHTML = `
    <div class="atlas-panel-top">
      <p class="atlas-kicker">${escapeHtml(shortName(domain.name))} · depth ${term.depth}</p>
      <button type="button" class="atlas-close" data-close aria-label="Close details">Close</button>
    </div>
    <h2>${escapeHtml(term.name)}</h2>
    <p>${escapeHtml(term.definition)}</p>
    ${extras}
    ${term.source ? `<p class="atlas-panel-links"><a href="${escapeHtml(term.source)}" rel="noopener noreferrer" target="_blank">Source</a></p>` : ''}
    <p class="atlas-panel-links"><a href="/atlas/${domain.id}#${encodeURIComponent(term.id)}">Domain tree</a> · <a href="/atlas?id=${encodeURIComponent(term.id)}">Permalink</a></p>
    ${term.children.length ? `<h3>Children</h3><ul class="atlas-children">${term.children.map((child) => `<li><button type="button" data-focus="${escapeHtml(child.id)}">${escapeHtml(child.name)}</button></li>`).join('')}</ul>` : '<p class="atlas-kicker">Leaf term</p>'}
  `
}

async function focusId(id: string, animate = true) {
  selected = id
  setUrl(id)
  const domainId = id.includes('/') ? id.split('/')[0] : id
  await ensureDomain(domainId)
  renderPanel()
  if (!id.includes('/')) {
    const data = packed.get(id)
    if (data?.ids.length) {
      fitted = false
      const pts = data.ids.map((_, i) => ({ x: data.x[i], y: data.y[i] }))
      const next = fitCamera(pts, canvas.clientWidth < 520 ? 56 : 120)
      next.zoom = Math.min(2.2, next.zoom * 1.08)
      if (canvas.clientWidth < 520) next.y += (canvas.clientHeight * 0.18) / next.zoom
      moveCamera(next, animate)
    }
    return
  }
  const point = locatePacked(id)
  if (point) {
    fitted = false
    const found = findTerm(id)
    const nearby = found
      ? [found.term, ...found.term.children, ...found.path].flatMap((term) => {
          const loc = locatePacked(term.id)
          return loc ? [{ x: loc.x, y: loc.y }] : []
        })
      : [{ x: point.x, y: point.y }]
    const next = nearby.length > 1 ? fitCamera(nearby, 140) : { x: point.x, y: point.y, zoom: 2.1 }
    next.zoom = Math.max(1.4, Math.min(2.6, next.zoom))
    next.x = point.x
    next.y = point.y
    if (canvas.clientWidth < 520) next.y += (canvas.clientHeight * 0.16) / next.zoom
    moveCamera(next, animate)
  }
}

function closePanel() {
  selected = undefined
  setUrl()
  renderPanel()
  requestDraw()
}

function paint() {
  const ctx = canvas.getContext('2d')
  if (!ctx || !manifest) return
  const colors = theme()
  const dpr = Math.min(devicePixelRatio || 1, 2)
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = colors.dark ? '#0c0a16' : '#f3f0f8'
  ctx.fillRect(0, 0, width, height)

  if (!stars.length) {
    stars = Array.from({ length: 180 }, (_, i) => ({
      x: ((i * 97) % 1000) / 1000,
      y: ((i * 53) % 1000) / 1000,
      a: 0.08 + ((i * 13) % 10) / 40,
      s: 0.6 + ((i * 7) % 5) / 5,
    }))
  }
  ctx.fillStyle = colors.dark ? 'rgba(236,232,247,0.55)' : 'rgba(70,62,98,0.28)'
  for (const star of stars) {
    ctx.globalAlpha = star.a
    ctx.beginPath()
    ctx.arc(star.x * width, star.y * height, star.s, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  hits = []
  const labels: { x: number; y: number; w: number; h: number }[] = []
  const canLabel = (x: number, y: number, w: number, h: number) => {
    const box = { x: x - w / 2, y, w, h }
    if (box.x < 4 || box.y < 4 || box.x + box.w > canvas.clientWidth - 4 || box.y + box.h > canvas.clientHeight - 4) return false
    if (labels.some((other) => box.x < other.x + other.w && box.x + box.w > other.x && box.y < other.y + other.h && box.y + box.h > other.y)) return false
    labels.push(box)
    return true
  }

  maybeLoadVisible()

  for (const domain of manifest.domains) {
    const center = worldToScreen(domain.x, domain.y)
    const radius = Math.max(10, domain.r * camera.zoom)
    if (center.x + radius < -20 || center.y + radius < -20 || center.x - radius > width + 20 || center.y - radius > height + 20) continue
    const tint = domainColor(domain, colors.dark)
    const glow = ctx.createRadialGradient(center.x, center.y, radius * 0.08, center.x, center.y, radius * 0.92)
    glow.addColorStop(0, colors.dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.72)')
    glow.addColorStop(0.55, colors.dark ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.18)')
    glow.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(center.x, center.y, radius * 0.92, 0, Math.PI * 2)
    ctx.fill()

    const data = packed.get(domain.id)
    const showTerms = !!data && radius > 52
    if (showTerms && data) {
      const maxDepth = camera.zoom < 0.45 ? 1 : camera.zoom < 0.9 ? 2 : camera.zoom < 1.6 ? 4 : 13
      ctx.lineWidth = 1
      for (let i = 0; i < data.ids.length; i++) {
        if (data.depth[i] > maxDepth) continue
        const p = worldToScreen(data.x[i], data.y[i])
        if (p.x < -12 || p.y < -12 || p.x > width + 12 || p.y > height + 12) continue
        const parent = data.parent[i]
        if (parent >= 0 && data.depth[parent] <= maxDepth) {
          const q = worldToScreen(data.x[parent], data.y[parent])
          ctx.strokeStyle = colors.dark ? 'rgba(236,232,247,0.12)' : 'rgba(70,62,98,0.16)'
          ctx.beginPath()
          ctx.moveTo(q.x, q.y)
          const mx = (q.x + p.x) / 2
          const my = (q.y + p.y) / 2 - 8
          ctx.quadraticCurveTo(mx, my, p.x, p.y)
          ctx.stroke()
        }
      }
      for (let i = 0; i < data.ids.length; i++) {
        if (data.depth[i] > maxDepth) continue
        const p = worldToScreen(data.x[i], data.y[i])
        if (p.x < -12 || p.y < -12 || p.x > width + 12 || p.y > height + 12) continue
        const id = data.ids[i]
        const active = selected === id || hover === id
        const r = active ? 6.5 : data.depth[i] === 1 ? 4.4 : 2.6
        ctx.fillStyle = tint
        ctx.beginPath()
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
        ctx.fill()
        if (active) {
          ctx.strokeStyle = colors.fg
          ctx.lineWidth = 1.4
          ctx.stroke()
        }
        hits.push({ id, x: p.x, y: p.y, r: Math.max(12, r + 6), kind: 'term' })
        const onPath = !!selected && selected.includes('/') && (selected === id || selected.startsWith(`${id}/`) || id.startsWith(`${selected}/`))
        const showLabel = active || onPath || (data.depth[i] === 1 && camera.zoom > 0.62)
        if (showLabel) {
          ctx.font = `${data.depth[i] === 1 ? 12 : 11}px "Computer Modern Serif", Georgia, serif`
          const text = data.names[i]
          const tw = ctx.measureText(text).width
          if ((tw < 168 || active) && canLabel(p.x, p.y + r + 3, Math.min(tw, 168) + 6, 14)) {
            ctx.fillStyle = active ? colors.fg : colors.muted
            ctx.textAlign = 'center'
            ctx.fillText(text.length > 28 && !active ? `${text.slice(0, 26)}…` : text, p.x, p.y + r + 13)
          }
        }
      }
      hits.push({ id: domain.id, x: center.x, y: center.y, r: Math.max(16, Math.min(28, radius * 0.12)), kind: 'domain' })
      ctx.fillStyle = tint
      ctx.beginPath()
      ctx.arc(center.x, center.y, 5.5, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.fillStyle = tint
      ctx.beginPath()
      ctx.arc(center.x, center.y, Math.max(7, Math.min(16, radius * 0.18)), 0, Math.PI * 2)
      ctx.fill()
      hits.push({ id: domain.id, x: center.x, y: center.y, r: Math.max(18, radius * 0.55), kind: 'domain' })
    }

    const mobile = canvas.clientWidth < 520
    if (!mobile && !showTerms && (radius > 8 || camera.zoom < 0.55)) {
      ctx.font = `${mobile ? 10 : 13}px "Computer Modern Serif", Georgia, serif`
      const label = domainLabel(domain)
      const tw = ctx.measureText(label).width
      const candidates = [center.y + 13, center.y - 24, center.y + 24, center.y - 10]
      for (const ly of candidates) {
        if (canLabel(center.x, ly, tw + 8, 14)) {
          ctx.fillStyle = tint
          ctx.textAlign = 'center'
          ctx.fillText(label, center.x, ly + 11)
          break
        }
      }
    } else if (showTerms) {
      ctx.font = `${mobile ? 11 : 13}px "Computer Modern Serif", Georgia, serif`
      const label = domainLabel(domain)
      const tw = ctx.measureText(label).width
      if (canLabel(center.x, center.y - radius - 6, tw + 8, 14)) {
        ctx.fillStyle = tint
        ctx.textAlign = 'center'
        ctx.fillText(label, center.x, center.y - radius + 6)
      }
    }
  }

  status.textContent = `${manifest.termCount.toLocaleString()} terms · ${manifest.domainCount} domains`
}

function hitAt(x: number, y: number) {
  let best: Hit | undefined
  let dist = Infinity
  for (const hit of hits) {
    const d = Math.hypot(hit.x - x, hit.y - y)
    if (d <= hit.r && d < dist) {
      best = hit
      dist = d
    }
  }
  return best
}

async function ensureSearch() {
  if (searchIndex) return searchIndex
  searchIndex = await fetch('/atlas-data/search.json').then((r) => r.json())
  return searchIndex
}

function rank(query: string, rows: [string, string][]) {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const scored: { id: string; name: string; score: number }[] = []
  for (const [id, name] of rows) {
    const n = name.toLowerCase()
    let score = 0
    if (n === q) score = 100
    else if (n.startsWith(q)) score = 80
    else if (n.includes(q)) score = 50
    else if (id.includes(q.replace(/\s+/g, '-'))) score = 20
    if (score) scored.push({ id, name, score })
    if (scored.length > 400 && score < 50) continue
  }
  return scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, 24)
}

async function runSearch(query: string) {
  if (!query.trim()) {
    searchOut.hidden = true
    searchOut.innerHTML = ''
    return
  }
  const rows = await ensureSearch()
  const results = rank(query, rows)
  searchOut.hidden = false
  if (!results.length) {
    searchOut.innerHTML = `<p class="atlas-empty">No terms match.</p>`
    return
  }
  searchOut.innerHTML = results.map((row) => {
    const domain = row.id.split('/')[0]
    return `<button type="button" data-focus="${escapeHtml(row.id)}"><span>${escapeHtml(row.name)}</span><small>${escapeHtml(domain)}</small></button>`
  }).join('')
}

function bind() {
  const pointers = new Map<number, { x: number; y: number }>()
  let start: { x: number; y: number } | undefined
  let dragging = false

  const local = (event: PointerEvent | WheelEvent) => {
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }
  const gesture = () => {
    const [a, b] = [...pointers.values()]
    if (a && b) return { center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, length: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }
    return { center: a!, length: 1 }
  }

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault()
    const p = local(event)
    zoomAt(Math.exp(-Math.max(-180, Math.min(180, event.deltaY)) * 0.0016), p.x, p.y)
  }, { passive: false })

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button || pointers.size >= 2) return
    stopTravel()
    canvas.setPointerCapture(event.pointerId)
    const p = local(event)
    if (!pointers.size) start = p
    pointers.set(event.pointerId, p)
    dragging = pointers.size > 1
  })
  canvas.addEventListener('pointermove', (event) => {
    const p = local(event)
    if (!pointers.has(event.pointerId)) {
      if (pointers.size || event.pointerType === 'touch') return
      const over = hitAt(p.x, p.y)
      const next = over?.id
      if (hover !== next) {
        hover = next
        canvas.style.cursor = next ? 'pointer' : 'grab'
        requestDraw()
      }
      return
    }
    if (!dragging && start && Math.hypot(p.x - start.x, p.y - start.y) < 5) return
    dragging = true
    fitted = false
    canvas.style.cursor = 'grabbing'
    const old = gesture()
    pointers.set(event.pointerId, p)
    const current = gesture()
    if (pointers.size === 1) {
      camera.x -= (current.center.x - old.center.x) / camera.zoom
      camera.y -= (current.center.y - old.center.y) / camera.zoom
      requestDraw()
    } else {
      zoomAt(current.length / old.length, current.center.x, current.center.y)
      camera.x -= (current.center.x - old.center.x) / camera.zoom
      camera.y -= (current.center.y - old.center.y) / camera.zoom
    }
  })
  const endPointer = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return
    if (!dragging && start) {
      const hit = hitAt(start.x, start.y)
      if (hit) void focusId(hit.id)
      else closePanel()
    }
    if (!pointers.size) {
      dragging = false
      canvas.style.cursor = 'grab'
    }
  }
  canvas.addEventListener('pointerup', endPointer)
  canvas.addEventListener('pointercancel', endPointer)
  canvas.addEventListener('pointerleave', () => { hover = undefined; requestDraw() })

  canvas.addEventListener('keydown', (event) => {
    if (event.key === '+' || event.key === '=') zoomAt(1.25, canvas.clientWidth / 2, canvas.clientHeight / 2, true)
    else if (event.key === '-') zoomAt(0.8, canvas.clientWidth / 2, canvas.clientHeight / 2, true)
    else if (event.key === '0') {
      fitted = true
      moveCamera(fitCamera(overviewPoints()), true)
    } else if (event.key === 'Escape') closePanel()
    else return
    event.preventDefault()
  })

  $('atlas-zoom-in').addEventListener('click', () => zoomAt(1.35, canvas.clientWidth / 2, canvas.clientHeight / 2, true))
  $('atlas-zoom-out').addEventListener('click', () => zoomAt(1 / 1.35, canvas.clientWidth / 2, canvas.clientHeight / 2, true))
  $('atlas-zoom-fit').addEventListener('click', () => {
    fitted = true
    selected = undefined
    setUrl()
    renderPanel()
    moveCamera(fitCamera(overviewPoints()), true)
  })

  searchInput.addEventListener('input', () => { void runSearch(searchInput.value) })
  searchInput.addEventListener('focus', () => { void ensureSearch() })
  searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      const first = searchOut.querySelector<HTMLButtonElement>('button[data-focus]')
      if (first) {
        event.preventDefault()
        void focusId(first.dataset.focus!)
        searchOut.hidden = true
      }
    }
    if (event.key === 'Escape') {
      searchOut.hidden = true
      searchInput.blur()
    }
  })

  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement
    const focus = target.closest<HTMLElement>('[data-focus]')
    if (focus?.dataset.focus) {
      void focusId(focus.dataset.focus)
      searchOut.hidden = true
      searchInput.value = ''
    }
    if (target.closest('[data-close]')) closePanel()
  })

  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && document.activeElement !== searchInput && !(event.target instanceof HTMLInputElement)) {
      event.preventDefault()
      searchInput.focus()
    }
  })

  const resize = new ResizeObserver(() => {
    if (fitted && !selected) camera = fitCamera(overviewPoints())
    requestDraw()
  })
  resize.observe(canvas)
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => requestDraw())
}

async function boot() {
  manifest = await fetch('/atlas-data/manifest.json').then((r) => r.json())
  camera = fitCamera(overviewPoints())
  bind()
  renderPanel()
  paint()
  const id = new URL(location.href).searchParams.get('id')
  if (id) await focusId(id, false)
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback
  const warm = () => { void ensureSearch() }
  if (idle) idle(warm)
  else setTimeout(warm, 1200)
}

void boot()
