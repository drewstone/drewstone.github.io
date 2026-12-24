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
type StarField = {
  count: number
  x: Float32Array
  y: Float32Array
  domain: Uint8Array
  depth: Uint8Array
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const canvas = $<HTMLCanvasElement>('atlas-canvas')
const searchInput = $<HTMLInputElement>('atlas-search')
const searchOut = $<HTMLElement>('atlas-search-out')
const panel = $<HTMLElement>('atlas-panel')
const crumb = $<HTMLElement>('atlas-crumb')
const status = $<HTMLElement>('atlas-status')

let manifest: Manifest
let stars: StarField | null = null
let starIds: string[] | null = null
let camera: Camera = { x: 0, y: 0, zoom: 0.22 }
let fitted = true
let hits: Hit[] = []
let hover: string | undefined
let selected: string | undefined
let frame = 0
let travel = 0
let idle = 0
let interacting = false
const packed = new Map<string, Packed>()
const trees = new Map<string, DomainFile>()
const loading = new Map<string, Promise<void>>()
let searchIndex: [string, string][] | null = null
let dust: { x: number; y: number; a: number; s: number; z: number }[] = []

const reduced = matchMedia('(prefers-reduced-motion: reduce)')

function token(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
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
  return {
    x: canvas.clientWidth / 2 + (x - camera.x) * camera.zoom,
    y: canvas.clientHeight / 2 + (y - camera.y) * camera.zoom,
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
    const t = Math.max(0, Math.min(1, (now - began) / 520))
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

function findTerm(id: string): { domain: DomainFile; term: Term; path: Term[] } | null {
  const domain = trees.get(id.split('/')[0])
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
  const data = packed.get(id.split('/')[0])
  if (data) {
    const index = data.ids.indexOf(id)
    if (index >= 0) return { x: data.x[index], y: data.y[index] }
  }
  if (stars && starIds) {
    const index = starIds.indexOf(id)
    if (index >= 0) return { x: stars.x[index], y: stars.y[index] }
  }
  return null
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
  if (!selected.includes('/')) {
    const domain = trees.get(selected)
    const meta = manifest.domains.find((d) => d.id === selected)!
    crumb.innerHTML = `<a href="/atlas">atlas</a><span>/</span><span>${escapeHtml(domainLabel(meta))}</span>`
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
  const found = findTerm(selected)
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
      const next = fitCamera(pts, canvas.clientWidth < 520 ? 56 : 140)
      next.zoom = Math.min(2.2, next.zoom * 1.05)
      if (canvas.clientWidth < 520) next.y += (canvas.clientHeight * 0.18) / next.zoom
      moveCamera(next, animate)
    }
    return
  }
  const point = locatePacked(id)
  if (point) {
    fitted = false
    moveCamera({
      x: point.x,
      y: point.y + (canvas.clientWidth < 520 ? (canvas.clientHeight * 0.16) / 2.05 : 0),
      zoom: Math.max(camera.zoom, 2.05),
    }, animate)
  }
}

function closePanel() {
  selected = undefined
  setUrl()
  renderPanel()
  requestDraw()
}

function hsl(hue: number, zoomed: boolean) {
  return `hsl(${hue} 72% ${zoomed ? 68 : 62}%)`
}

function paint() {
  const ctx = canvas.getContext('2d')
  if (!ctx || !manifest) return
  const dpr = Math.min(devicePixelRatio || 1, canvas.clientWidth < 520 ? 1.5 : 2)
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = '#07060f'
  ctx.fillRect(0, 0, width, height)

  if (!dust.length) {
    dust = Array.from({ length: 220 }, (_, i) => ({
      x: ((i * 97) % 1000) / 1000,
      y: ((i * 53) % 1000) / 1000,
      a: 0.12 + ((i * 13) % 10) / 28,
      s: 0.5 + ((i * 7) % 5) / 4,
      z: 0.25 + ((i * 11) % 10) / 14,
    }))
  }
  const drift = reduced.matches ? 0 : idle
  for (const star of dust) {
    const x = ((star.x + drift * 0.00004 * star.z) % 1) * width
    const y = ((star.y + drift * 0.00002 * star.z) % 1) * height
    ctx.globalAlpha = star.a
    ctx.fillStyle = '#d9d3f2'
    ctx.fillRect(x, y, star.s, star.s)
  }
  ctx.globalAlpha = 1

  hits = []
  const labels: { x: number; y: number; w: number; h: number }[] = []
  const canLabel = (x: number, y: number, w: number, h: number) => {
    const box = { x: x - w / 2, y, w, h }
    if (box.x < 6 || box.y < 6 || box.x + box.w > width - 6 || box.y + box.h > height - 6) return false
    const pad = 3
    if (labels.some((other) => box.x - pad < other.x + other.w && box.x + box.w + pad > other.x && box.y - pad < other.y + other.h && box.y + box.h + pad > other.y)) return false
    labels.push(box)
    return true
  }

  ctx.globalCompositeOperation = 'screen'
  for (const domain of manifest.domains) {
    const center = worldToScreen(domain.x, domain.y)
    const radius = Math.max(18, domain.r * camera.zoom)
    if (center.x + radius < -40 || center.y + radius < -40 || center.x - radius > width + 40 || center.y - radius > height + 40) continue
    const glow = ctx.createRadialGradient(center.x, center.y, radius * 0.05, center.x, center.y, radius * 1.15)
    glow.addColorStop(0, `hsla(${domain.hue} 80% 62% / 0.28)`)
    glow.addColorStop(0.45, `hsla(${domain.hue} 70% 48% / 0.10)`)
    glow.addColorStop(1, 'hsla(0 0% 0% / 0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(center.x, center.y, radius * 1.15, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalCompositeOperation = 'source-over'

  const zoomed = camera.zoom > 0.42
  if (stars) {
    const size = Math.max(1.35, Math.min(3.4, 1.05 + camera.zoom * 1.15))
    for (let i = 0; i < stars.count; i++) {
      const p = worldToScreen(stars.x[i], stars.y[i])
      if (p.x < -4 || p.y < -4 || p.x > width + 4 || p.y > height + 4) continue
      const domain = manifest.domains[stars.domain[i]]
      const id = starIds?.[i]
      const active = !!id && (selected === id || hover === id)
      const depth = stars.depth[i]
      const r = active ? 4.8 : depth === 1 ? size + 0.7 : size
      ctx.fillStyle = hsl(domain.hue, zoomed)
      ctx.globalAlpha = active ? 1 : depth === 1 ? 1 : 0.88
      ctx.fillRect(p.x - r / 2, p.y - r / 2, r, r)
      if (active) {
        ctx.globalAlpha = 0.35
        ctx.beginPath()
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2)
        ctx.fill()
      }
      if (id && camera.zoom > 0.7) hits.push({ id, x: p.x, y: p.y, r: Math.max(10, r + 6), kind: 'term' })
    }
    ctx.globalAlpha = 1
  }

  if (zoomed) {
    for (const domain of manifest.domains) {
      const data = packed.get(domain.id)
      if (!data) {
        if (domain.r * camera.zoom > 70) void ensureDomain(domain.id)
        continue
      }
      if (camera.zoom < 0.85) continue
      ctx.lineWidth = 1
      ctx.strokeStyle = `hsla(${domain.hue} 60% 70% / 0.16)`
      const maxDepth = camera.zoom < 1.2 ? 2 : camera.zoom < 1.8 ? 4 : 13
      for (let i = 0; i < data.ids.length; i++) {
        if (data.depth[i] > maxDepth || data.parent[i] < 0) continue
        const p = worldToScreen(data.x[i], data.y[i])
        const q = worldToScreen(data.x[data.parent[i]], data.y[data.parent[i]])
        if ((p.x < -20 && q.x < -20) || (p.x > width + 20 && q.x > width + 20)) continue
        ctx.beginPath()
        ctx.moveTo(q.x, q.y)
        ctx.quadraticCurveTo((q.x + p.x) / 2, (q.y + p.y) / 2 - 10, p.x, p.y)
        ctx.stroke()
      }
    }
  }

  const labelJobs: { text: string; x: number; y: number; color: string; size: number; priority: number }[] = []
  for (const domain of manifest.domains) {
    const center = worldToScreen(domain.x, domain.y)
    const radius = Math.max(18, domain.r * camera.zoom)
    hits.push({ id: domain.id, x: center.x, y: center.y, r: Math.max(16, Math.min(42, radius * 0.28)), kind: 'domain' })
    if (center.x < -40 || center.y < -40 || center.x > width + 40 || center.y > height + 40) continue
    labelJobs.push({
      text: domainLabel(domain),
      x: center.x,
      y: center.y + Math.min(22, radius * 0.18),
      color: hsl(domain.hue, true),
      size: canvas.clientWidth < 520 ? 11 : 13,
      priority: 1000 + domain.termCount,
    })
    const data = packed.get(domain.id)
    const focused = selected === domain.id || (!!selected && selected.startsWith(`${domain.id}/`))
    if (!data || (camera.zoom < 0.72 && !focused)) continue
    const labelDepth = camera.zoom >= 1.85 ? 3 : camera.zoom >= 1.25 || focused ? 1 : 1
    for (let i = 0; i < data.ids.length; i++) {
      const id = data.ids[i]
      const onPath = !!selected && selected.includes('/') && (selected === id || selected.startsWith(`${id}/`) || id.startsWith(`${selected}/`))
      const nearby = !!selected && selected.includes('/') && id.startsWith(`${selected}/`)
      if (selected?.includes('/')) {
        if (!(onPath || nearby)) continue
      } else if (!(onPath || data.depth[i] <= labelDepth)) continue
      const p = worldToScreen(data.x[i], data.y[i])
      labelJobs.push({
        text: data.names[i],
        x: p.x,
        y: p.y + 8,
        color: onPath || selected === id ? '#f4f0ff' : 'rgba(226,220,245,0.86)',
        size: data.depth[i] === 1 ? 12 : 11,
        priority: onPath ? 800 : 100 - data.depth[i],
      })
    }
  }
  labelJobs.sort((a, b) => b.priority - a.priority)
  for (const job of labelJobs) {
    ctx.font = `600 ${job.size}px "Computer Modern Serif", Georgia, serif`
      const text = job.text.length > 28 && job.priority < 800 ? `${job.text.slice(0, 26)}…` : job.text
    const tw = ctx.measureText(text).width
    const spots: [number, number][] = [
      [job.x, job.y],
      [job.x, job.y - 16],
      [job.x, job.y + 16],
      [job.x - tw * 0.55, job.y],
      [job.x + tw * 0.55, job.y],
      [job.x, job.y - 30],
      [job.x - tw * 0.55, job.y - 16],
      [job.x + tw * 0.55, job.y + 16],
    ]
    for (const [x, y] of spots) {
      if (canLabel(x, y, tw + 8, job.size + 4)) {
        ctx.fillStyle = job.color
        ctx.textAlign = 'center'
        ctx.fillText(text, x, y + job.size)
        break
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
    const bias = hit.kind === 'term' ? 0 : 4
    if (d <= hit.r && d + bias < dist) {
      best = hit
      dist = d + bias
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
    interacting = true
    const p = local(event)
    zoomAt(Math.exp(-Math.max(-180, Math.min(180, event.deltaY)) * 0.0016), p.x, p.y)
  }, { passive: false })

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button || pointers.size >= 2) return
    interacting = true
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
      interacting = false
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

  if (!reduced.matches) {
    window.setInterval(() => {
      idle = performance.now()
      if (!interacting && !travel) requestDraw()
    }, 120)
  }
}

async function loadStars() {
  const buf = await fetch('/atlas-data/stars.bin').then((r) => r.arrayBuffer())
  const view = new DataView(buf)
  const count = view.getUint32(4, true)
  const x = new Float32Array(count)
  const y = new Float32Array(count)
  const domain = new Uint8Array(count)
  const depth = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    const o = 8 + i * 10
    x[i] = view.getFloat32(o, true)
    y[i] = view.getFloat32(o + 4, true)
    domain[i] = view.getUint8(o + 8)
    depth[i] = view.getUint8(o + 9)
  }
  stars = { count, x, y, domain, depth }
}

async function boot() {
  const [nextManifest] = await Promise.all([
    fetch('/atlas-data/manifest.json').then((r) => r.json()),
    loadStars(),
  ])
  manifest = nextManifest
  camera = fitCamera(overviewPoints())
  bind()
  renderPanel()
  paint()
  const id = new URL(location.href).searchParams.get('id')
  const warm = async () => {
    starIds = await fetch('/atlas-data/ids.json').then((r) => r.json())
    void ensureSearch()
    if (id) await focusId(id, false)
    requestDraw()
  }
  if (id) await warm()
  else {
    const idleCb = (window as Window & { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback
    if (idleCb) idleCb(() => { void warm() })
    else setTimeout(() => { void warm() }, 400)
  }
}

void boot()
