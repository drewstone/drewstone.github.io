type DomainMeta = {
  id: string
  name: string
  shortName?: string
  overview: string
  termCount: number
  maxDepth: number
  family?: string
  x: number
  y: number
  r: number
  hue: number
  roots: { id: string; name: string; kids: number }[]
}

type FamilyMeta = {
  id: string
  name: string
  hue: number
  x: number
  y: number
  r: number
  domainCount: number
  termCount: number
  domains: string[]
}

type Manifest = {
  version: string
  generatedAt: string
  domainCount: number
  termCount: number
  maxDepth: number
  familyCount?: number
  families?: FamilyMeta[]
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
type Hit = { id: string; x: number; y: number; r: number; kind: 'family' | 'domain' | 'term' }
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
const tip = $<HTMLElement>('atlas-tip')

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
const searchShards = new Map<string, [string, string][]>()
let dust: { x: number; y: number; a: number; s: number; z: number }[] = []
let domainRanges: { start: number; end: number }[] = []
const glowCache = new Map<string, HTMLCanvasElement>()
const labelWidth = new Map<string, number>()
let draggingNow = false
let originStars: { x: Float32Array; y: Float32Array } | null = null
let originDomains: { x: number; y: number }[] = []
let originFamilies: { x: number; y: number }[] = []
let starsComplete = false
let starsLoading = false
const packedOrigin = new Map<string, Packed>()
let layer: HTMLCanvasElement | null = null
let layerZoom = 0
let layerX = 0
let layerY = 0
let layerW = 0
let layerH = 0
let layerDpr = 0
let tipName = ''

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

function fitCamera(points: { x: number; y: number }[], pad = canvas.clientWidth < 520 ? 14 : 22): Camera {
  if (!points.length) return { x: 0, y: 0, zoom: 0.22 }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of points) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  const w = Math.max(1, canvas.clientWidth - pad * 2)
  const h = Math.max(1, canvas.clientHeight - pad * 2)
  const zoom = Math.max(0.04, Math.min(2.4, w / Math.max(1, maxX - minX), h / Math.max(1, maxY - minY)))
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, zoom }
}

function applyAspect() {
  if (!manifest || !stars || !originStars || !originDomains.length) return
  for (let i = 0; i < manifest.domains.length; i++) {
    manifest.domains[i].x = originDomains[i].x
    manifest.domains[i].y = originDomains[i].y
  }
  if (manifest.families) {
    for (let i = 0; i < manifest.families.length; i++) {
      manifest.families[i].x = originFamilies[i].x
      manifest.families[i].y = originFamilies[i].y
    }
  }
  stars.x.set(originStars.x)
  stars.y.set(originStars.y)
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  if (width < 2 || height < 2) return
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  const boxes = (manifest.families?.length ? manifest.families : manifest.domains)
  for (const box of boxes) {
    minX = Math.min(minX, box.x - box.r)
    minY = Math.min(minY, box.y - box.r)
    maxX = Math.max(maxX, box.x + box.r)
    maxY = Math.max(maxY, box.y + box.r)
  }
  const spanX = Math.max(1, maxX - minX)
  const spanY = Math.max(1, maxY - minY)
  const canvasAspect = width / height
  const galaxyAspect = spanX / spanY
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  let sx = 1
  let sy = 1
  if (galaxyAspect < canvasAspect * 0.98) sx = (canvasAspect * 0.98) / galaxyAspect
  else if (galaxyAspect > canvasAspect * 1.02) sy = galaxyAspect / (canvasAspect * 1.02)
  for (let d = 0; d < manifest.domains.length; d++) {
    const domain = manifest.domains[d]
    const nx = cx + (originDomains[d].x - cx) * sx
    const ny = cy + (originDomains[d].y - cy) * sy
    const dx = nx - originDomains[d].x
    const dy = ny - originDomains[d].y
    domain.x = nx
    domain.y = ny
    const range = domainRanges[d]
    if (!range) continue
    for (let i = range.start; i < range.end; i++) {
      stars.x[i] = originStars.x[i] + dx
      stars.y[i] = originStars.y[i] + dy
    }
    const packedNow = packed.get(domain.id)
    const packedBase = packedOrigin.get(domain.id)
    if (packedNow && packedBase) {
      for (let i = 0; i < packedNow.x.length; i++) {
        packedNow.x[i] = packedBase.x[i] + dx
        packedNow.y[i] = packedBase.y[i] + dy
      }
    }
  }
  if (manifest.families) {
    for (let i = 0; i < manifest.families.length; i++) {
      const family = manifest.families[i]
      family.x = cx + (originFamilies[i].x - cx) * sx
      family.y = cy + (originFamilies[i].y - cy) * sy
    }
  }
  layer = null
}

function familyView() {
  if (!manifest?.families?.length || selected) return false
  const fit = fitCamera(overviewPoints())
  return fitted || camera.zoom <= fit.zoom * 1.42
}

function overviewPoints() {
  const domains = manifest.domains.flatMap((d) => [
    { x: d.x - d.r, y: d.y - d.r },
    { x: d.x + d.r, y: d.y + d.r },
  ])
  const families = (manifest.families || []).flatMap((family) => [
    { x: family.x - family.r, y: family.y - family.r },
    { x: family.x + family.r, y: family.y + family.r },
  ])
  return families.length ? families : domains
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

async function ensureIds() {
  if (starIds) return
  starIds = await fetch('/atlas-data/ids.json').then((r) => r.json())
}

async function ensureFullStars() {
  if (starsComplete || starsLoading || !manifest) return
  starsLoading = true
  try {
    await loadStars('/atlas-data/stars.bin')
    starsComplete = true
    applyAspect()
    requestDraw()
  } finally {
    starsLoading = false
  }
}

function zoomAt(factor: number, sx: number, sy: number, animate = false) {
  fitted = false
  if (factor > 1) void ensureFullStars()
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
    packed.has(id) ? Promise.resolve() : fetch(`/atlas-data/p/${id}.json`).then((r) => r.json()).then((data: Packed) => {
      packedOrigin.set(id, { ...data, x: data.x.slice(), y: data.y.slice() })
      const domain = manifest.domains.find((item) => item.id === id)
      const origin = originDomains[manifest.domains.findIndex((item) => item.id === id)]
      if (domain && origin) {
        const dx = domain.x - origin.x
        const dy = domain.y - origin.y
        for (let i = 0; i < data.x.length; i++) {
          data.x[i] += dx
          data.y[i] += dy
        }
      }
      packed.set(id, data)
    }),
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
  if (selected.startsWith('family:')) {
    const family = manifest.families?.find((item) => item.id === selected.slice(7))
    if (!family) {
      panel.hidden = true
      return
    }
    crumb.innerHTML = `<a href="/atlas">atlas</a><span>/</span><span>${escapeHtml(family.name)}</span>`
    panel.hidden = false
    panel.innerHTML = `
      <div class="atlas-panel-top">
        <p class="atlas-kicker">${family.termCount.toLocaleString()} terms · ${family.domainCount} domains</p>
        <button type="button" class="atlas-close" data-close aria-label="Close details">Close</button>
      </div>
      <h2>${escapeHtml(family.name)}</h2>
      <p>Neighborhood of related domains. Open a cluster to read its tree.</p>
      <h3>Domains</h3>
      <ul class="atlas-children">${family.domains.map((id) => {
        const domain = manifest.domains.find((item) => item.id === id)
        return domain ? `<li><button type="button" data-focus="${escapeHtml(domain.id)}">${escapeHtml(domainLabel(domain))}</button></li>` : ''
      }).join('')}</ul>
    `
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

async function focusFamily(id: string, animate = true) {
  const family = manifest.families?.find((item) => item.id === id)
  if (!family) return
  selected = `family:${id}`
  setUrl(selected)
  renderPanel()
  fitted = false
  const members = manifest.domains.filter((domain) => domain.family === id)
  const pts = members.flatMap((domain) => [
    { x: domain.x - domain.r, y: domain.y - domain.r },
    { x: domain.x + domain.r, y: domain.y + domain.r },
  ])
  const next = fitCamera(pts, canvas.clientWidth < 520 ? 36 : 80)
  if (canvas.clientWidth >= 520) next.x += 150 / next.zoom
  if (canvas.clientWidth < 520) next.y += (canvas.clientHeight * 0.12) / next.zoom
  moveCamera(next, animate)
}

async function focusId(id: string, animate = true) {
  if (id.startsWith('family:')) {
    await focusFamily(id.slice(7), animate)
    return
  }
  selected = id
  setUrl(id)
  const domainId = id.includes('/') ? id.split('/')[0] : id
  await ensureDomain(domainId)
  renderPanel()
  if (!id.includes('/')) {
    const data = packed.get(id)
    fitted = false
    const meta = manifest.domains.find((item) => item.id === id)
    const pts = data?.ids.length
      ? data.ids.map((_, i) => ({ x: data.x[i], y: data.y[i] }))
      : meta
        ? [{ x: meta.x - meta.r, y: meta.y - meta.r }, { x: meta.x + meta.r, y: meta.y + meta.r }]
        : []
    if (pts.length) {
      const next = fitCamera(pts, canvas.clientWidth < 520 ? 48 : 120)
      next.zoom = Math.min(2.2, next.zoom * 1.02)
      if (canvas.clientWidth >= 520) next.x += 170 / next.zoom
      if (canvas.clientWidth < 520) next.y += (canvas.clientHeight * 0.16) / next.zoom
      moveCamera(next, animate)
    }
    return
  }
  const point = locatePacked(id)
  if (point) {
    fitted = false
    const zoom = 2.05
    moveCamera({
      x: point.x + (canvas.clientWidth >= 520 ? 180 / zoom : 0),
      y: point.y + (canvas.clientWidth < 520 ? (canvas.clientHeight * 0.22) / zoom : 40 / zoom),
      zoom,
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

function glowSprite(hue: number, radius: number) {
  const key = `${hue}:${Math.round(radius)}`
  const cached = glowCache.get(key)
  if (cached) return cached
  const size = Math.max(8, Math.ceil(radius * 2.4))
  const sprite = document.createElement('canvas')
  sprite.width = size
  sprite.height = size
  const g = sprite.getContext('2d')
  if (g) {
    const glow = g.createRadialGradient(size / 2, size / 2, radius * 0.05, size / 2, size / 2, radius * 1.15)
    glow.addColorStop(0, `hsla(${hue} 80% 62% / 0.30)`)
    glow.addColorStop(0.45, `hsla(${hue} 70% 48% / 0.11)`)
    glow.addColorStop(1, 'hsla(0 0% 0% / 0)')
    g.fillStyle = glow
    g.fillRect(0, 0, size, size)
  }
  if (glowCache.size > 80) glowCache.clear()
  glowCache.set(key, sprite)
  return sprite
}

function measureLabel(ctx: CanvasRenderingContext2D, text: string, size: number) {
  const face = document.fonts?.check?.(`600 ${size}px "Computer Modern Serif"`) ? 'cm' : 'fb'
  const key = `${face}:${size}:${text}`
  const cached = labelWidth.get(key)
  if (cached != null) return cached
  ctx.font = `600 ${size}px "Computer Modern Serif", Georgia, serif`
  const width = ctx.measureText(text).width
  labelWidth.set(key, width)
  return width
}

function clearLabelCache() {
  labelWidth.clear()
}

function canvasDpr(width: number) {
  return Math.min(devicePixelRatio || 1, width < 520 ? 1.25 : 1.75)
}

function ensureCanvasSize(width: number, height: number, dpr: number) {
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    layer = null
  }
}

function drawDust(ctx: CanvasRenderingContext2D, width: number, height: number) {
  if (!dust.length) {
    dust = Array.from({ length: 140 }, (_, i) => ({
      x: ((i * 97) % 1000) / 1000,
      y: ((i * 53) % 1000) / 1000,
      a: 0.12 + ((i * 13) % 10) / 28,
      s: 0.5 + ((i * 7) % 5) / 4,
      z: 0.25 + ((i * 11) % 10) / 14,
    }))
  }
  const drift = reduced.matches || draggingNow ? 0 : idle
  ctx.fillStyle = '#d9d3f2'
  for (const star of dust) {
    const x = ((star.x + drift * 0.00004 * star.z) % 1) * width
    const y = ((star.y + drift * 0.00002 * star.z) % 1) * height
    ctx.globalAlpha = star.a
    ctx.fillRect(x, y, star.s, star.s)
  }
  ctx.globalAlpha = 1
}

function drawStars(ctx: CanvasRenderingContext2D, width: number, height: number, collectHits: boolean) {
  const zoom = camera.zoom
  const originX = width / 2 - camera.x * zoom
  const originY = height / 2 - camera.y * zoom
  ctx.globalCompositeOperation = 'screen'
  if (familyView() && manifest.families) {
    for (const family of manifest.families) {
      const cx = originX + family.x * zoom
      const cy = originY + family.y * zoom
      const radius = Math.max(22, family.r * zoom * 0.72)
      if (cx + radius < -30 || cy + radius < -30 || cx - radius > width + 30 || cy - radius > height + 30) continue
      const sprite = glowSprite(family.hue, radius)
      ctx.drawImage(sprite, cx - sprite.width / 2, cy - sprite.height / 2)
    }
  }
  for (const domain of manifest.domains) {
    const cx = originX + domain.x * zoom
    const cy = originY + domain.y * zoom
    const radius = Math.max(16, domain.r * zoom)
    if (cx + radius < -30 || cy + radius < -30 || cx - radius > width + 30 || cy - radius > height + 30) continue
    const sprite = glowSprite(domain.hue, radius)
    ctx.drawImage(sprite, cx - sprite.width / 2, cy - sprite.height / 2)
  }
  ctx.globalCompositeOperation = 'source-over'

  const lod = familyView() || zoom < 0.16 ? 2 : zoom < 0.38 ? 1 : 0
  if (!stars) return
  const size = Math.max(1.2, Math.min(3.2, 0.9 + zoom * 1.2))
  for (let d = 0; d < manifest.domains.length; d++) {
    const domain = manifest.domains[d]
    const cx = originX + domain.x * zoom
    const cy = originY + domain.y * zoom
    const radius = domain.r * zoom + 8
    if (cx + radius < 0 || cy + radius < 0 || cx - radius > width || cy - radius > height) continue
    const range = domainRanges[d]
    if (!range) continue
    ctx.fillStyle = hsl(domain.hue, zoom > 0.42)
    for (let i = range.start; i < range.end; i++) {
      if (lod === 2 && stars.depth[i] > 2) continue
      if (lod === 1 && stars.depth[i] > 4 && (i & 1) === 1) continue
      const sx = originX + stars.x[i] * zoom
      const sy = originY + stars.y[i] * zoom
      if (sx < -3 || sy < -3 || sx > width + 3 || sy > height + 3) continue
      const id = starIds?.[i]
      const active = !!id && (selected === id || hover === id)
      const r = active ? 4.6 : stars.depth[i] === 1 ? size + 0.6 : size
      ctx.globalAlpha = active ? 1 : stars.depth[i] === 1 ? 1 : 0.86
      ctx.fillRect(sx - r / 2, sy - r / 2, r, r)
      if (collectHits && id && zoom > 0.55) hits.push({ id, x: sx, y: sy, r: Math.max(9, r + 5), kind: 'term' })
    }
  }
  ctx.globalAlpha = 1
}

function refreshLayer(width: number, height: number, dpr: number) {
  if (!layer) layer = document.createElement('canvas')
  if (layer.width !== Math.round(width * dpr) || layer.height !== Math.round(height * dpr)) {
    layer.width = Math.round(width * dpr)
    layer.height = Math.round(height * dpr)
  }
  const ctx = layer.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = '#07060f'
  ctx.fillRect(0, 0, width, height)
  drawDust(ctx, width, height)
  drawStars(ctx, width, height, false)
  layerZoom = camera.zoom
  layerX = camera.x
  layerY = camera.y
  layerW = width
  layerH = height
  layerDpr = dpr
}

function labelBlocked(box: { x: number; y: number; w: number; h: number }, width: number, height: number) {
  if (box.x < 4 || box.y < 4 || box.x + box.w > width - 4 || box.y + box.h > height - 4) return true
  const zoomBox = canvas.clientWidth < 520
    ? { x: width - 62, y: 36, w: 58, h: 118 }
    : { x: 6, y: height - 118, w: 58, h: 112 }
  if (box.x < zoomBox.x + zoomBox.w && box.x + box.w > zoomBox.x && box.y < zoomBox.y + zoomBox.h && box.y + box.h > zoomBox.y) return true
  if (!panel.hidden && width >= 520 && box.x + box.w > width - panel.offsetWidth - 18) return true
  if (!panel.hidden && width < 520 && box.y > height * 0.5) return true
  return false
}

function hitsCluster(box: { x: number; y: number; w: number; h: number }, cx: number, cy: number, radius: number) {
  const nearestX = Math.max(box.x, Math.min(cx, box.x + box.w))
  const nearestY = Math.max(box.y, Math.min(cy, box.y + box.h))
  return Math.hypot(cx - nearestX, cy - nearestY) < radius
}

function paintLabels(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const zoom = camera.zoom
  const originX = width / 2 - camera.x * zoom
  const originY = height / 2 - camera.y * zoom
  const placed: { x: number; y: number; w: number; h: number }[] = []
  const gapX = width < 520 ? 8 : 6
  const gapY = width < 520 ? 5 : 4
  const overlaps = (box: { x: number; y: number; w: number; h: number }) =>
    placed.some((other) => box.x < other.x + other.w + gapX && box.x + box.w + gapX > other.x && box.y < other.y + other.h + gapY && box.y + box.h + gapY > other.y)

  type LabelJob = { text: string; full: string; x: number; y: number; radius: number; color: string; size: number; priority: number; force: boolean; kind: 'domain' | 'term' }
  const labelJobs: LabelJob[] = []
  const familiesOnly = familyView()
  if (familiesOnly && manifest.families) {
    for (const family of manifest.families) {
      const cx = originX + family.x * zoom
      const cy = originY + family.y * zoom
      const radius = Math.max(28, family.r * zoom)
      hits.push({ id: `family:${family.id}`, x: cx, y: cy, r: Math.max(28, Math.min(90, radius * 0.42)), kind: 'family' })
      if (cx >= -40 && cy >= -40 && cx <= width + 40 && cy <= height + 40) {
        labelJobs.push({
          text: family.name,
          full: family.name,
          x: cx,
          y: cy,
          radius: Math.max(18, radius * 0.28),
          color: hsl(family.hue, true),
          size: width < 520 ? 12 : 16,
          priority: 4000 + family.termCount,
          force: true,
          kind: 'domain',
        })
      }
    }
  }
  const familyFocus = selected?.startsWith('family:') ? selected.slice(7) : null
  for (const domain of manifest.domains) {
    const cx = originX + domain.x * zoom
    const cy = originY + domain.y * zoom
    const radius = Math.max(16, domain.r * zoom)
    if (!familiesOnly) hits.push({ id: domain.id, x: cx, y: cy, r: Math.max(18, Math.min(48, radius * 0.34)), kind: 'domain' })
    const focusedDomain = hover === domain.id || selected === domain.id
    const inFocusedFamily = !familyFocus || domain.family === familyFocus
    if (!familiesOnly && inFocusedFamily && cx >= -40 && cy >= -40 && cx <= width + 40 && cy <= height + 40) {
      labelJobs.push({
        text: domainLabel(domain),
        full: domain.name,
        x: cx,
        y: cy,
        radius: radius * 0.92,
        color: hsl(domain.hue, true),
        size: width < 520 ? 11 : 13,
        priority: (focusedDomain ? 5000 : 1000) + domain.termCount,
        force: focusedDomain,
        kind: 'domain',
      })
    }
    const data = packed.get(domain.id)
    const focused = selected === domain.id || (!!selected && selected.startsWith(`${domain.id}/`))
    if (!data || draggingNow || (zoom < 0.62 && !focused)) continue
    for (let i = 0; i < data.ids.length; i++) {
      const id = data.ids[i]
      const termSelected = !!selected && selected.includes('/')
      const onPath = termSelected && (selected === id || selected!.startsWith(`${id}/`) || id.startsWith(`${selected}/`))
      const hot = hover === id || selected === id
      const branch = data.depth[i] === 1 && (focused || zoom >= 0.62)
      if (!(hot || onPath || branch)) continue
      const sx = originX + data.x[i] * zoom
      const sy = originY + data.y[i] * zoom
      if (sx < -20 || sy < -20 || sx > width + 20 || sy > height + 20) continue
      labelJobs.push({
        text: data.names[i],
        full: data.names[i],
        x: sx,
        y: sy,
        radius: 10,
        color: hot || onPath ? '#f4f0ff' : 'rgba(226,220,245,0.9)',
        size: data.depth[i] === 1 ? 12 : 11,
        priority: hot ? 8000 : onPath ? 4000 : 200 + data.kids[i],
        force: hot || selected === id,
        kind: 'term',
      })
    }
  }
  labelJobs.sort((a, b) => b.priority - a.priority)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  for (const job of labelJobs) {
    const text = job.text
    const tw = measureLabel(ctx, text, job.size)
    const h = job.size + 4
    const spots: [number, number][] = []
    const rings = [job.radius + 8, job.radius + 20, job.radius + 34]
    for (const ring of rings) {
      spots.push([job.x, job.y + ring])
      spots.push([job.x, job.y - ring])
      spots.push([job.x + ring + tw / 2, job.y])
      spots.push([job.x - ring - tw / 2, job.y])
      spots.push([job.x + ring * 0.72 + tw / 2, job.y + ring * 0.72])
      spots.push([job.x - ring * 0.72 - tw / 2, job.y + ring * 0.72])
      spots.push([job.x + ring * 0.72 + tw / 2, job.y - ring * 0.72])
      spots.push([job.x - ring * 0.72 - tw / 2, job.y - ring * 0.72])
    }
    let drawn = false
    const cores = manifest.domains.map((domain) => ({
      x: originX + domain.x * zoom,
      y: originY + domain.y * zoom,
      r: Math.max(10, domain.r * zoom * 0.42),
    }))
    for (const [x, y] of spots) {
      const box = { x: x - tw / 2 - 3, y: y - h / 2, w: tw + 6, h }
      if (labelBlocked(box, width, height) || overlaps(box)) continue
      if (job.kind === 'domain' && !familyView() && cores.some((core) => hitsCluster(box, core.x, core.y, core.r))) continue
      placed.push(box)
      ctx.font = `600 ${job.size}px "Computer Modern Serif", Georgia, serif`
      ctx.strokeStyle = 'rgba(7,6,15,0.88)'
      ctx.lineWidth = 3.2
      ctx.strokeText(text, x, y)
      ctx.fillStyle = job.color
      ctx.fillText(text, x, y)
      drawn = true
      break
    }
    if (!drawn && job.force) {
      ctx.font = `600 ${job.size}px "Computer Modern Serif", Georgia, serif`
      ctx.strokeStyle = 'rgba(7,6,15,0.92)'
      ctx.lineWidth = 3.4
      ctx.strokeText(job.full, job.x, job.y + job.radius + 10)
      ctx.fillStyle = '#f4f0ff'
      ctx.fillText(job.full, job.x, job.y + job.radius + 10)
    }
  }
}

function showTip(name: string | undefined, x: number, y: number) {
  if (!name) {
    tip.hidden = true
    tipName = ''
    return
  }
  if (tipName !== name) {
    tip.textContent = name
    tipName = name
  }
  tip.hidden = false
  const left = Math.min(canvas.clientWidth - tip.offsetWidth - 8, Math.max(8, x + 12))
  const top = Math.min(canvas.clientHeight - tip.offsetHeight - 8, Math.max(8, y + 14))
  tip.style.left = `${left}px`
  tip.style.top = `${top}px`
}

function hoverName(id: string | undefined) {
  if (!id) return undefined
  if (id.startsWith('family:')) {
    return manifest.families?.find((item) => item.id === id.slice(7))?.name
  }
  if (!id.includes('/')) {
    const domain = manifest.domains.find((item) => item.id === id)
    return domain?.name
  }
  const data = packed.get(id.split('/')[0])
  if (data) {
    const index = data.ids.indexOf(id)
    if (index >= 0) return data.names[index]
  }
  return id.split('/').pop()
}

function paint() {
  const ctx = canvas.getContext('2d')
  if (!ctx || !manifest) return
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  const dpr = canvasDpr(width)
  ensureCanvasSize(width, height, dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  const canBlit = draggingNow && layer && layerZoom === camera.zoom && layerW === width && layerH === height && layerDpr === dpr
  if (canBlit && layer) {
    const dx = (layerX - camera.x) * camera.zoom
    const dy = (layerY - camera.y) * camera.zoom
    ctx.fillStyle = '#07060f'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(layer, dx, dy, width, height)
    hits = []
    const originX = width / 2 - camera.x * camera.zoom
    const originY = height / 2 - camera.y * camera.zoom
    if (familyView() && manifest.families) {
      for (const family of manifest.families) {
        const cx = originX + family.x * camera.zoom
        const cy = originY + family.y * camera.zoom
        hits.push({ id: `family:${family.id}`, x: cx, y: cy, r: Math.max(28, Math.min(90, family.r * camera.zoom * 0.42)), kind: 'family' })
      }
    } else {
      for (const domain of manifest.domains) {
        const cx = originX + domain.x * camera.zoom
        const cy = originY + domain.y * camera.zoom
        hits.push({ id: domain.id, x: cx, y: cy, r: Math.max(18, Math.min(48, domain.r * camera.zoom * 0.34)), kind: 'domain' })
      }
    }
    status.textContent = `${manifest.termCount.toLocaleString()} terms · ${manifest.domainCount} domains`
    return
  }

  ctx.fillStyle = '#07060f'
  ctx.fillRect(0, 0, width, height)
  drawDust(ctx, width, height)
  hits = []
  drawStars(ctx, width, height, true)

  const zoom = camera.zoom
  const originX = width / 2 - camera.x * zoom
  const originY = height / 2 - camera.y * zoom
  if (zoom > 0.7 && !draggingNow) {
    for (const domain of manifest.domains) {
      const data = packed.get(domain.id)
      if (!data) {
        if (domain.r * zoom > 80) void ensureDomain(domain.id)
        continue
      }
      ctx.lineWidth = 1
      ctx.strokeStyle = `hsla(${domain.hue} 60% 70% / 0.16)`
      const maxDepth = zoom < 1.2 ? 2 : zoom < 1.8 ? 4 : 13
      for (let i = 0; i < data.ids.length; i++) {
        if (data.depth[i] > maxDepth || data.parent[i] < 0) continue
        const sx = originX + data.x[i] * zoom
        const sy = originY + data.y[i] * zoom
        const qx = originX + data.x[data.parent[i]] * zoom
        const qy = originY + data.y[data.parent[i]] * zoom
        if ((sx < -20 && qx < -20) || (sx > width + 20 && qx > width + 20)) continue
        if ((sy < -20 && qy < -20) || (sy > height + 20 && qy > height + 20)) continue
        ctx.beginPath()
        ctx.moveTo(qx, qy)
        ctx.lineTo(sx, sy)
        ctx.stroke()
      }
    }
  }

  if (!familyView()) void ensureFullStars()
  if (camera.zoom > 0.55) void ensureIds()
  if (!draggingNow) paintLabels(ctx, width, height)
  refreshLayer(width, height, dpr)
  status.textContent = `${manifest.termCount.toLocaleString()} terms · ${manifest.domainCount} domains`
}

function hitAt(x: number, y: number) {
  let best: Hit | undefined
  let dist = Infinity
  for (const hit of hits) {
    const d = Math.hypot(hit.x - x, hit.y - y)
    const bias = hit.kind === 'term' ? 0 : hit.kind === 'family' ? 8 : 4
    if (d <= hit.r && d + bias < dist) {
      best = hit
      dist = d + bias
    }
  }
  return best
}

function searchKeys(query: string) {
  const tokens = query.trim().toLowerCase().match(/[a-z0-9]{1,}/g) || []
  const keys = tokens.map((token) => (token.length === 1 ? token : token.slice(0, 2)))
  return keys.length ? [...new Set(keys)] : []
}

async function ensureSearch(query: string) {
  const keys = searchKeys(query)
  const rows: [string, string][] = []
  const seen = new Set<string>()
  for (const key of keys) {
    let shard = searchShards.get(key)
    if (!shard) {
      shard = await fetch(`/atlas-data/s/${encodeURIComponent(key)}.json`).then((r) => r.ok ? r.json() : [])
      searchShards.set(key, shard || [])
    }
    for (const row of shard || []) {
      if (seen.has(row[0])) continue
      seen.add(row[0])
      rows.push(row)
    }
  }
  return rows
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
  const rows = await ensureSearch(query)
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
      showTip(hoverName(next), p.x, p.y)
      return
    }
    if (!dragging && start && Math.hypot(p.x - start.x, p.y - start.y) < 5) return
    dragging = true
    draggingNow = true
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
      draggingNow = false
      interacting = false
      canvas.style.cursor = 'grab'
      requestDraw()
    }
  }
  canvas.addEventListener('pointerup', endPointer)
  canvas.addEventListener('pointercancel', endPointer)
  canvas.addEventListener('pointerleave', () => { hover = undefined; showTip(undefined, 0, 0); requestDraw() })

  canvas.addEventListener('keydown', (event) => {
    if (event.key === '+' || event.key === '=') zoomAt(1.25, canvas.clientWidth / 2, canvas.clientHeight / 2, true)
    else if (event.key === '-') zoomAt(0.8, canvas.clientWidth / 2, canvas.clientHeight / 2, true)
    else if (event.key === '0') {
    fitted = true
    applyAspect()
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
    applyAspect()
    moveCamera(fitCamera(overviewPoints()), true)
  })

  searchInput.addEventListener('input', () => { void runSearch(searchInput.value) })
  searchInput.addEventListener('focus', () => { if (searchInput.value) void ensureSearch(searchInput.value) })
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
    applyAspect()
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

async function loadStars(url: string) {
  const buf = await fetch(url).then((r) => r.arrayBuffer())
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
  originStars = { x: x.slice(), y: y.slice() }
  domainRanges = []
  let start = 0
  for (let i = 1; i <= count; i++) {
    if (i === count || domain[i] !== domain[start]) {
      domainRanges[domain[start]] = { start, end: i }
      start = i
    }
  }
}

async function boot() {
  const [nextManifest] = await Promise.all([
    fetch('/atlas-data/manifest.json').then((r) => r.json()),
    loadStars('/atlas-data/overview.bin'),
  ])
  manifest = nextManifest
  originDomains = manifest.domains.map((domain) => ({ x: domain.x, y: domain.y }))
  originFamilies = (manifest.families || []).map((family) => ({ x: family.x, y: family.y }))
  applyAspect()
  camera = fitCamera(overviewPoints())
  if (document.fonts?.load) {
    void document.fonts.load('600 13px "Computer Modern Serif"').then(() => {
      clearLabelCache()
      requestDraw()
    })
  }
  bind()
  renderPanel()
  paint()
  const id = new URL(location.href).searchParams.get('id')
  const warm = async () => {
    await ensureFullStars()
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
