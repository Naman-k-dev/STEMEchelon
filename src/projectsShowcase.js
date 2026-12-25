import { store } from './cloud'
import { esc } from './content'
import { num } from './data'

/* -------------------------------------------------------------------------- */
/*  Safe helpers & data normalization                                         */
/* -------------------------------------------------------------------------- */

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))

function safeUrl(s) {
  if (!s || typeof s !== 'string') return ''
  const trimmed = s.trim()
  if (!trimmed) return ''
  try {
    const u = new URL(trimmed)
    if (u.protocol === 'https:') return u.href
  } catch {}
  return ''
}

function safeAsset(s) {
  if (!s || typeof s !== 'string') return ''
  const trimmed = s.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('assets/') || trimmed.startsWith('./assets/')) return trimmed
  return safeUrl(trimmed)
}

function toList(val) {
  if (!val) return []
  if (Array.isArray(val)) return val.map((x) => String(x || '').trim()).filter(Boolean)
  return String(val)
    .split(/[,;|]/)
    .map((x) => x.trim())
    .filter(Boolean)
}

function normalizeDateMs(raw) {
  if (!raw) return 0
  const ms = Date.parse(raw)
  return Number.isFinite(ms) ? ms : 0
}

function formatDate(raw) {
  const ms = normalizeDateMs(raw)
  if (!ms) return ''
  try {
    return new Date(ms).toLocaleDateString('en-GB', {
      month: 'short',
      year: 'numeric',
      day: 'numeric',
    })
  } catch {
    return ''
  }
}

function isVideoUrl(s) {
  if (!s) return false
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(s)
}

function extractCreators(r, teamLookup) {
  const names = []
  const push = (n) => {
    const clean = String(n || '').trim()
    if (clean && !names.includes(clean)) names.push(clean)
  }
  toList(r.creators || r.authors || r.credits || r.builtBy).forEach(push)
  if (Array.isArray(r.teamIds)) {
    r.teamIds.forEach((id) => {
      const m = teamLookup.get(String(id))
      if (m && (m.name || m.title)) push(m.name || m.title)
    })
  }
  if (Array.isArray(r.members)) {
    r.members.forEach((m) => {
      if (typeof m === 'string') push(m)
      else if (m && (m.name || m.title)) push(m.name || m.title)
    })
  }
  return names
}

function normalizeProject(r, idx, teamLookup) {
  const title = String(r.title || r.name || '').trim()
  const description = String(r.body || r.description || r.summary || '').trim()
  const shortDesc = String(r.summary || r.excerpt || '').trim() || description
  const category = String(r.category || r.type || 'Project').trim()
  const discipline = String(r.discipline || r.domain || '').trim()
  const technologies = toList(r.technologies || r.tech || r.stack)
  const creators = extractCreators(r, teamLookup)
  const screenshots = []
  const addMedia = (src) => {
    const ok = safeAsset(src)
    if (ok && !screenshots.includes(ok)) screenshots.push(ok)
  }
  addMedia(r.image || r.cover || r.thumbnail)
  if (Array.isArray(r.images)) r.images.forEach(addMedia)
  if (Array.isArray(r.screenshots)) r.screenshots.forEach(addMedia)
  if (Array.isArray(r.gallery)) r.gallery.forEach(addMedia)

  const videoCandidate = safeAsset(r.video || r.previewVideo || '')
  const previewVideo = isVideoUrl(videoCandidate) ? videoCandidate : ''
  const liveUrl = safeUrl(r.liveUrl || r.website || r.url || r.demoSite || '')
  const sourceUrl = safeUrl(r.sourceUrl || r.github || r.repo || r.repository || '')
  const demoUrl = safeUrl(r.demoUrl || (!isVideoUrl(videoCandidate) ? videoCandidate : '') || '')
  const fallbackLink = safeUrl(r.link || '')
  const finalLive =
    liveUrl ||
    (fallbackLink && !/github\.com|gitlab\.com|bitbucket\.org/i.test(fallbackLink) ? fallbackLink : '')
  const finalSource =
    sourceUrl ||
    (fallbackLink && /github\.com|gitlab\.com|bitbucket\.org/i.test(fallbackLink) ? fallbackLink : '')

  const dateRaw = r.date || r.publishedAt || r.createdAt || ''
  const dateMs = normalizeDateMs(dateRaw)

  return {
    id: String(r.id || `proj-${idx + 1}`),
    title,
    description,
    shortDesc,
    category,
    discipline,
    technologies,
    creators,
    screenshots,
    cover: screenshots[0] || '',
    previewVideo,
    liveUrl: finalLive,
    sourceUrl: finalSource,
    demoUrl,
    featured: Boolean(r.featured),
    dateRaw,
    dateMs,
    dateLabel: formatDate(dateRaw),
    result: String(r.result || '').trim(),
  }
}

export function getPublishedProjects(records = store?.records || []) {
  const list = Array.isArray(records) ? records : []
  const teamLookup = new Map()
  list.forEach((r) => {
    if (r && r.section === 'team' && r.id) teamLookup.set(String(r.id), r)
  })
  return list
    .filter((r) => {
      if (!r || r.section !== 'projects') return false
      if (r.hidden) return false
      if (r.status && r.status !== 'published') return false
      return Boolean(String(r.title || r.name || '').trim())
    })
    .map((r, i) => normalizeProject(r, i, teamLookup))
    .sort((a, b) => (b.dateMs || 0) - (a.dateMs || 0))
}

export function findRelatedProjects(project, allProjects, max = 3) {
  if (!project || !Array.isArray(allProjects)) return []
  const techSet = new Set(project.technologies.map((t) => t.toLowerCase()))
  const cat = project.category.toLowerCase()
  const disc = project.discipline.toLowerCase()
  return allProjects
    .filter((p) => p.id !== project.id)
    .map((p) => {
      let score = 0
      p.technologies.forEach((t) => {
        if (techSet.has(t.toLowerCase())) score += 2
      })
      if (cat && p.category.toLowerCase() === cat) score += 2
      if (disc && p.discipline.toLowerCase() === disc) score += 1.5
      return { p, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || (b.p.dateMs || 0) - (a.p.dateMs || 0))
    .slice(0, max)
    .map((x) => x.p)
}

/* -------------------------------------------------------------------------- */
/*  Curved 3D Cylindrical Carousel Geometry                                   */
/* -------------------------------------------------------------------------- */

/**
 * Pure curve calculation for a single carousel card.
 * t is the signed horizontal distance from viewport center in px.
 * relax in [0, 1] flattens the arc smoothly during scroll transition (Act 01 -> Act 02).
 */
export function computeCardGeometry(t, viewportWidth, relax = 0) {
  const mobile = viewportWidth <= 760
  const halfWidth = Math.max(220, viewportWidth * 0.5)
  const d = clamp(t / halfWidth, -1.35, 1.35)
  const d2 = d * d
  const arcFactor = 1 - clamp(relax, 0, 1) * 0.82

  const baseWidth = mobile ? Math.min(230, viewportWidth * 0.64) : clamp(viewportWidth * 0.21, 236, 308)
  const baseHeight = baseWidth * (mobile ? 1.18 : 1.16)
  const widthGrowth = (mobile ? 28 : 66) * arcFactor
  const verticalShift = (mobile ? 26 : 56) * arcFactor
  const curvature = (mobile ? 0.14 : 0.22) * arcFactor

  const cardWidth = baseWidth + widthGrowth * d2
  const cardHeight = baseHeight + widthGrowth * 0.92 * d2
  const curvedX = t * (1 + curvature * d2)
  const centerY = -verticalShift * d2
  const rotateY = -clamp(d, -1.25, 1.25) * (mobile ? 18 : 30) * arcFactor
  const translateZ = -d2 * (mobile ? 48 : 95) * arcFactor
  const opacity = clamp(1.18 - Math.abs(d) * 0.42, 0.22, 1)
  const zIndex = Math.round(100 - Math.abs(d) * 35)

  return {
    d,
    curvedX,
    centerY,
    cardWidth,
    cardHeight,
    rotateY,
    translateZ,
    opacity,
    zIndex,
  }
}

/* -------------------------------------------------------------------------- */
/*  Minimal hand-drawn SVG annotations                                        */
/* -------------------------------------------------------------------------- */

const svgArrowCurved = (cls = '') => `
<svg class="pr-hand ${cls}" viewBox="0 0 68 36" fill="none" aria-hidden="true">
  <path d="M4 28C18 10 42 7 61 17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="1.5 0"/>
  <path d="M54 11L62 17.5L53 21.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`

const svgUnderline = (cls = '') => `
<svg class="pr-hand ${cls}" viewBox="0 0 120 14" fill="none" aria-hidden="true">
  <path d="M3 10C34 3 82 2 117 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
</svg>`

const svgArrowDown = (cls = '') => `
<svg class="pr-hand ${cls}" viewBox="0 0 28 46" fill="none" aria-hidden="true">
  <path d="M14 3C16 15 13 28 14 41" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M7 34L14 42L21 34" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`

/* -------------------------------------------------------------------------- */
/*  HTML rendering helpers                                                    */
/* -------------------------------------------------------------------------- */

function renderCardVisual(p, cls = 'pr-card-media') {
  if (p.cover) {
    return `<div class="${cls}">
      <img src="${esc(p.cover)}" alt="${esc(p.title)}" loading="lazy" decoding="async" draggable="false">
      ${p.previewVideo ? `<span class="pr-media-badge">PREVIEW</span>` : ''}
    </div>`
  }
  const initials = p.title
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase()
  return `<div class="${cls} pr-card-media--plain">
    <span class="pr-plain-idx">${esc(p.category.slice(0, 3).toUpperCase())}</span>
    <span class="pr-plain-mono">${esc(initials || 'SE')}</span>
    <span class="pr-plain-foot">STEM ECHELON</span>
  </div>`
}

function renderCarouselCard(p, realIndex, isClone = false) {
  const tabindex = isClone ? '-1' : '0'
  const ariaHidden = isClone ? 'aria-hidden="true"' : ''
  const tech = p.technologies.slice(0, 2).map(esc).join(' · ')
  return `<article class="pr-c-card" data-proj-id="${esc(p.id)}" data-real-index="${realIndex}" data-clone="${isClone ? '1' : '0'}" ${ariaHidden}>
    <button class="pr-c-btn" type="button" tabindex="${tabindex}" data-open-project="${esc(p.id)}" aria-label="View project: ${esc(p.title)}">
      ${renderCardVisual(p, 'pr-c-media')}
      <div class="pr-c-meta">
        <span class="pr-c-cat">${esc(p.category)}${p.discipline ? ` / ${esc(p.discipline)}` : ''}</span>
        <h3 class="pr-c-title">${esc(p.title)}</h3>
        ${tech ? `<span class="pr-c-tech">${tech}</span>` : ''}
      </div>
    </button>
  </article>`
}

function renderSpotlight(p) {
  if (!p) return ''
  const techs = p.technologies.slice(0, 6)
  return `<section class="pr-act pr-spotlight" id="pr-spotlight" aria-labelledby="pr-spot-heading">
    <div class="pr-act-head">
      <div class="pr-act-label">
        <span class="pr-mono-tag">ACT 03 / SPOTLIGHT</span>
        <span class="pr-note-inline">
          ${svgArrowCurved('pr-hand--spot')}
          <em>Built by students</em>
        </span>
      </div>
      <h2 id="pr-spot-heading" class="pr-sec-title">Featured Build</h2>
    </div>
    <div class="pr-spot-grid">
      <button type="button" class="pr-spot-visual" data-open-project="${esc(p.id)}" aria-label="Open featured project ${esc(p.title)}">
        ${renderCardVisual(p, 'pr-spot-media')}
      </button>
      <div class="pr-spot-copy">
        <div class="pr-spot-meta">
          <span>${esc(p.category)}</span>
          ${p.discipline ? `<span>${esc(p.discipline)}</span>` : ''}
          ${p.dateLabel ? `<span>${esc(p.dateLabel)}</span>` : ''}
        </div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.shortDesc || p.description)}</p>
        ${
          p.creators.length
            ? `<div class="pr-spot-creators"><small>BUILT BY</small><span>${esc(p.creators.join(', '))}</span></div>`
            : ''
        }
        ${
          techs.length
            ? `<div class="pr-chip-row">${techs.map((t) => `<span class="pr-chip">${esc(t)}</span>`).join('')}</div>`
            : ''
        }
        <div class="pr-spot-actions">
          <button type="button" class="pr-btn pr-btn--prime" data-open-project="${esc(p.id)}">View Project Details ↗</button>
          ${p.liveUrl ? `<a class="pr-btn pr-btn--line" href="${esc(p.liveUrl)}" target="_blank" rel="noopener noreferrer">View Live Website ↗</a>` : ''}
          ${p.sourceUrl ? `<a class="pr-btn pr-btn--line" href="${esc(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">View Source Code ↗</a>` : ''}
        </div>
      </div>
    </div>
  </section>`
}

function renderGalleryGrid(projects) {
  if (!projects.length) {
    return `<div class="pr-empty-filter">
      <p>No published projects match the current filters.</p>
      <button type="button" class="pr-btn pr-btn--line" data-pr-clear>Clear filters</button>
    </div>`
  }
  return `<div class="pr-grid">
    ${projects
      .map(
        (p, i) => `<article class="pr-card" data-proj-card="${esc(p.id)}">
          <button type="button" class="pr-card-btn" data-open-project="${esc(p.id)}" aria-label="View details for ${esc(p.title)}">
            ${renderCardVisual(p, 'pr-card-media')}
            <div class="pr-card-body">
              <div class="pr-card-top">
                <span class="pr-card-num">${num(i + 1)}</span>
                <span class="pr-card-cat">${esc(p.category)}</span>
              </div>
              <h3>${esc(p.title)}</h3>
              ${p.shortDesc ? `<p>${esc(p.shortDesc.length > 130 ? p.shortDesc.slice(0, 128).trimEnd() + '…' : p.shortDesc)}</p>` : ''}
              ${
                p.technologies.length
                  ? `<div class="pr-card-techs">${p.technologies
                      .slice(0, 4)
                      .map((t) => `<span>${esc(t)}</span>`)
                      .join('')}</div>`
                  : ''
              }
              <div class="pr-card-foot">
                <span>${p.creators.length ? esc(p.creators.slice(0, 2).join(', ')) : esc(p.discipline || 'STEM Echelon')}</span>
                <span class="pr-card-arrow">Inspect ↗</span>
              </div>
            </div>
          </button>
        </article>`,
      )
      .join('')}
  </div>`
}

function buildFilterOptions(projects, key) {
  const set = new Set()
  projects.forEach((p) => {
    if (Array.isArray(p[key])) p[key].forEach((v) => v && set.add(v))
    else if (p[key]) set.add(p[key])
  })
  return [...set].sort((a, b) => a.localeCompare(b))
}

/* -------------------------------------------------------------------------- */
/*  Public HTML render                                                        */
/* -------------------------------------------------------------------------- */

export function renderProjectsHTML({ embedded = false } = {}) {
  const projects = getPublishedProjects()
  const count = projects.length
  const featured = count ? projects.find((p) => p.featured) || projects[0] : null
  const categories = buildFilterOptions(projects, 'category')
  const disciplines = buildFilterOptions(projects, 'discipline')
  const technologies = buildFilterOptions(projects, 'technologies')
  const creators = buildFilterOptions(projects, 'creators')

  let stageMarkup = ''
  if (count === 0) {
    stageMarkup = `<div class="pr-stage-empty">
      <div class="pr-stage-empty-inner">
        <span class="pr-mono-tag">ARCHIVE STANDBY · 0 PUBLISHED</span>
        <h2>Projects will appear here when published.</h2>
        <p>This showcase displays real websites, apps, tools, and engineering builds created by STEM Echelon students and team members. Once projects are published in Admin Studio, they automatically appear in the curved 3D showcase.</p>
        <div class="pr-hero-actions">
          <button type="button" class="pr-btn pr-btn--prime" data-page="contact">Share Your Project ↗</button>
          <button type="button" class="pr-btn pr-btn--line" data-to="library">Return to Library</button>
        </div>
      </div>
    </div>`
  } else if (count === 1) {
    const p = projects[0]
    stageMarkup = `<div class="pr-stage-single">
      <article class="pr-single-card">
        <button type="button" class="pr-single-btn" data-open-project="${esc(p.id)}" aria-label="View project ${esc(p.title)}">
          ${renderCardVisual(p, 'pr-single-media')}
          <div class="pr-single-meta">
            <span class="pr-c-cat">${esc(p.category)}${p.discipline ? ` / ${esc(p.discipline)}` : ''}</span>
            <h2>${esc(p.title)}</h2>
            ${p.shortDesc ? `<p>${esc(p.shortDesc)}</p>` : ''}
            <span class="pr-btn pr-btn--prime">Open Project ↗</span>
          </div>
        </button>
      </article>
    </div>`
  } else {
    const isLoop = count >= 5
    const cards = []
    if (isLoop) {
      // Visual loop clones are marked aria-hidden and removed from tab order
      for (let i = 0; i < count; i++) cards.push(renderCarouselCard(projects[i], i, false))
      for (let i = 0; i < count; i++) cards.push(renderCarouselCard(projects[i], i, true))
    } else {
      for (let i = 0; i < count; i++) cards.push(renderCarouselCard(projects[i], i, false))
    }
    stageMarkup = `<div class="pr-carousel-wrap" data-loop="${isLoop ? '1' : '0'}" data-count="${count}">
      <div class="pr-carousel-cue">
        <span class="pr-mono-tag">DRAG TO EXPLORE</span>
        ${svgArrowCurved('pr-hand--drag')}
        <div class="pr-carousel-controls">
          <button type="button" class="pr-icon-btn" id="pr-prev" aria-label="Previous project">←</button>
          <button type="button" class="pr-icon-btn" id="pr-pause" aria-pressed="false" aria-label="Pause carousel rotation">II</button>
          <button type="button" class="pr-icon-btn" id="pr-next" aria-label="Next project">→</button>
        </div>
      </div>
      <div class="pr-stage" id="pr-stage" role="region" aria-roledescription="carousel" aria-label="Curved 3D project showcase">
        <div class="pr-track" id="pr-track">
          ${cards.join('')}
        </div>
      </div>
      <p class="pr-stage-hint">Drag horizontally or use arrow controls · Click any card to inspect full build</p>
    </div>`
  }

  if (embedded && count === 0) {
    return `<div class="pr-shell pr-shell--embedded" id="pr-shell">
      <div class="pr-emb-wrap">
        <span class="pr-mono-tag">01 / PROJECTS</span>
        <h2 class="pr-emb-title">ECHELON BUILDS</h2>
        <div class="pr-emb-empty">
          <h3>THE NEXT BUILD STARTS HERE.</h3>
          <p>Published STEM Echelon projects will appear here.</p>
          <button type="button" class="pr-btn pr-btn--prime" data-page="contact">Share Your Project ↗</button>
        </div>
      </div>
      <dialog class="pr-modal" id="pr-modal" aria-modal="true" aria-labelledby="pr-modal-title"></dialog>
    </div>`
  }

  return `<div class="pr-shell ${embedded ? 'pr-shell--embedded' : ''}" id="pr-shell">
    ${embedded ? '' : '<div class="pr-progress" id="pr-progress" aria-hidden="true"></div>'}

    <!-- ACT 01: CURVED SHOWCASE HERO -->
    <section class="pr-hero" id="pr-hero" aria-labelledby="pr-hero-title">
      <div class="pr-hero-top">
        ${
          embedded
            ? `<div class="pr-embedded-head">
                <span class="pr-mono-tag">01 / PROJECTS · ECHELON BUILDS</span>
                <h2 id="pr-hero-title">ECHELON BUILDS</h2>
                <p class="pr-hero-sub">Explore websites, applications, experiments, and technical projects built by the minds of STEM Echelon.</p>
                <div class="pr-hero-actions">
                  ${count > 0 ? `<button type="button" class="pr-btn pr-btn--prime" id="pr-jump-all">Explore All Projects ${num(count)}</button>` : ''}
                  <button type="button" class="pr-btn pr-btn--line" data-page="contact">Share Your Project ↗</button>
                </div>
              </div>`
            : `<div class="pr-hero-bar">
                <button type="button" class="back" data-back>← Return</button>
                <span class="pr-mono-tag">VOL. 03 · ECHELON BUILDS</span>
              </div>
              <div class="pr-hero-copy">
                <p class="pr-kicker">STUDENT &amp; TEAM PROJECT SHOWCASE</p>
                <h1 id="pr-hero-title" tabindex="-1">
                  <span>IDEAS</span>
                  <span class="pr-hero-accent">MADE REAL.${svgUnderline('pr-hand--title')}</span>
                </h1>
                <p class="pr-hero-sub">Explore websites, applications, experiments, and technical projects built by the minds of STEM Echelon.</p>
                <div class="pr-hero-actions">
                  ${count > 0 ? `<button type="button" class="pr-btn pr-btn--prime" id="pr-jump-all">Explore All Projects ${num(count)}</button>` : ''}
                  <button type="button" class="pr-btn pr-btn--line" data-page="contact">Share Your Project ↗</button>
                </div>
              </div>`
        }
      </div>
      ${stageMarkup}
      ${embedded ? '' : `<div class="pr-scroll-cue" aria-hidden="true">${svgArrowDown('pr-hand--down')}<span>Scroll</span></div>`}
    </section>

    ${
      embedded
        ? ''
        : `<!-- ACT 02: PROJECTS COME INTO FOCUS -->
    <section class="pr-act pr-focus-band" id="pr-focus" aria-labelledby="pr-focus-title">
      <div class="pr-focus-inner">
        <span class="pr-mono-tag">ACT 02 / IN FOCUS</span>
        <h2 id="pr-focus-title">Real prototypes, software, and experiments — documented cleanly.</h2>
        <p>Every entry in Echelon Builds links to published work: live websites, source repositories, demo clips, creators, and the technologies behind each build.</p>
        <div class="pr-focus-stats" aria-label="Published project counts">
          <div><strong>${num(count)}</strong><span>Published ${count === 1 ? 'project' : 'projects'}</span></div>
          <div><strong>${num(categories.length)}</strong><span>${categories.length === 1 ? 'Category' : 'Categories'}</span></div>
          <div><strong>${num(technologies.length)}</strong><span>${technologies.length === 1 ? 'Technology' : 'Technologies'}</span></div>
        </div>
      </div>
    </section>`
    }

    <!-- ACT 03: FEATURED PROJECT SPOTLIGHT -->
    ${renderSpotlight(featured)}

    <!-- ACT 04: ALL PROJECTS GALLERY -->
    <section class="pr-act pr-gallery" id="pr-all" aria-labelledby="pr-all-heading">
      <div class="pr-act-head">
        <div>
          <span class="pr-mono-tag">ACT 04 / ARCHIVE</span>
          <h2 id="pr-all-heading" class="pr-sec-title">All Projects</h2>
        </div>
        <output class="pr-count" id="pr-count" aria-live="polite">${count} ${count === 1 ? 'project' : 'projects'}</output>
      </div>

      ${
        count > 0
          ? `<div class="pr-filters" role="search" aria-label="Filter projects">
              <label class="pr-search">
                <span class="pr-sr">Search projects</span>
                <input type="search" id="pr-search" placeholder="Search titles, descriptions, tech…" autocomplete="off">
              </label>
              <label class="pr-select">
                <span class="pr-sr">Category</span>
                <select id="pr-f-cat">
                  <option value="">All categories</option>
                  ${categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
                </select>
              </label>
              ${
                disciplines.length
                  ? `<label class="pr-select">
                      <span class="pr-sr">Discipline</span>
                      <select id="pr-f-disc">
                        <option value="">All disciplines</option>
                        ${disciplines.map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join('')}
                      </select>
                    </label>`
                  : ''
              }
              ${
                technologies.length
                  ? `<label class="pr-select">
                      <span class="pr-sr">Technology</span>
                      <select id="pr-f-tech">
                        <option value="">All technologies</option>
                        ${technologies.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}
                      </select>
                    </label>`
                  : ''
              }
              ${
                creators.length
                  ? `<label class="pr-select">
                      <span class="pr-sr">Creator</span>
                      <select id="pr-f-creator">
                        <option value="">All creators</option>
                        ${creators.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
                      </select>
                    </label>`
                  : ''
              }
              <label class="pr-select">
                <span class="pr-sr">Sort</span>
                <select id="pr-sort">
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="title">Title A–Z</option>
                </select>
              </label>
              <button type="button" class="pr-btn pr-btn--line pr-clear-btn" id="pr-clear" hidden>Clear</button>
            </div>`
          : ''
      }

      <div id="pr-grid-host">
        ${
          count > 0
            ? renderGalleryGrid(projects)
            : `<div class="pr-empty-archive">
                <p>No projects are published yet. When student or team projects are added, you can search and filter them here by category, discipline, technology, and creator.</p>
                <button type="button" class="pr-btn pr-btn--line" data-page="contact">Submit a project idea ↗</button>
              </div>`
        }
      </div>
    </section>

    <!-- ACT 05: CLOSING CTA -->
    <section class="pr-act pr-closing" id="pr-closing" aria-labelledby="pr-closing-title">
      <div class="pr-closing-inner">
        <span class="pr-mono-tag">ACT 05 / NEXT BUILD</span>
        <h2 id="pr-closing-title">WHAT WILL YOU BUILD NEXT?</h2>
        <p>Have a prototype, website, research tool, or engineering experiment built with the club? Share it through Contact &amp; Feedback to be featured in Echelon Builds.</p>
        <div class="pr-hero-actions">
          <button type="button" class="pr-btn pr-btn--prime" data-page="contact">Share Your Project ↗</button>
          <button type="button" class="pr-btn pr-btn--line" id="pr-back-top">Back to Projects ↑</button>
          <button type="button" class="pr-btn pr-btn--line" data-to="library">Return to Library</button>
        </div>
      </div>
    </section>

    <!-- IMMERSIVE PROJECT DETAIL DIALOG -->
    <dialog class="pr-modal" id="pr-modal" aria-modal="true" aria-labelledby="pr-modal-title"></dialog>
  </div>`
}

/* -------------------------------------------------------------------------- */
/*  Lifecycle & Interactive Controller                                        */
/* -------------------------------------------------------------------------- */

let cleanupFns = []
let rafId = 0

export function destroyProjectsShowcase() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
  const modal = document.getElementById('pr-modal')
  if (modal) {
    modal.querySelectorAll('video').forEach((v) => {
      try {
        v.pause()
      } catch {}
    })
    if (modal.open) {
      try {
        modal.close()
      } catch {}
    }
  }
  cleanupFns.forEach((fn) => {
    try {
      fn()
    } catch {}
  })
  cleanupFns = []
  document.body.classList.remove('on-projects')
}

export function mountProjectsShowcase() {
  destroyProjectsShowcase()
  const shell = document.getElementById('pr-shell')
  if (!shell) return
  document.body.classList.add('on-projects')

  const projects = getPublishedProjects()
  const projectMap = new Map(projects.map((p) => [p.id, p]))
  const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)')
  let reduced = reducedMQ.matches

  const on = (el, evt, fn, opts) => {
    if (!el) return
    el.addEventListener(evt, fn, opts)
    cleanupFns.push(() => el.removeEventListener(evt, fn, opts))
  }

  on(reducedMQ, 'change', (e) => {
    reduced = e.matches
  })

  /* -- Scroll progress & reveal ------------------------------------------- */
  const progressBar = document.getElementById('pr-progress')
  const heroSection = document.getElementById('pr-hero')
  let scrollRelax = 0

  function updateScroll() {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight)
    const pct = clamp(scrollY / max)
    if (progressBar) progressBar.style.transform = `scaleX(${pct})`
    const heroH = heroSection ? Math.max(320, heroSection.offsetHeight) : innerHeight
    scrollRelax = clamp(scrollY / (heroH * 0.9))
    const acts = shell.querySelectorAll('.pr-act')
    acts.forEach((el) => {
      const rect = el.getBoundingClientRect()
      if (rect.top < innerHeight * 0.92) el.classList.add('is-in')
    })
  }

  on(window, 'scroll', updateScroll, { passive: true })
  updateScroll()

  /* -- Jump buttons ------------------------------------------------------- */
  on(document.getElementById('pr-jump-all'), 'click', () => {
    document.getElementById('pr-all')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
  })
  on(document.getElementById('pr-back-top'), 'click', () => {
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  })

  /* -- Curved 3D Carousel Controller -------------------------------------- */
  const stage = document.getElementById('pr-stage')
  const track = document.getElementById('pr-track')
  const wrap = shell.querySelector('.pr-carousel-wrap')
  const pauseBtn = document.getElementById('pr-pause')
  const prevBtn = document.getElementById('pr-prev')
  const nextBtn = document.getElementById('pr-next')

  if (stage && track && wrap && projects.length >= 2) {
    const isLoop = wrap.dataset.loop === '1'
    const cards = [...track.querySelectorAll('.pr-c-card')]
    const totalCards = cards.length

    let stageW = Math.max(320, stage.clientWidth || innerWidth)
    let spacing = stageW <= 760 ? 250 : clamp(stageW * 0.255, 270, 355)
    let loopSpan = spacing * totalCards
    let offset = 0 // current continuous scroll offset in px
    let velocity = 0 // px/s during drag momentum
    let userPaused = false
    let hovered = false
    let dragging = false
    let dragMoved = false
    let dragStartX = 0
    let dragStartOffset = 0
    let lastPointerX = 0
    let lastPointerTime = 0
    let lastFrameTime = performance.now()
    let suppressClick = false

    const recalc = () => {
      stageW = Math.max(320, stage.clientWidth || innerWidth)
      spacing = stageW <= 760 ? Math.min(256, stageW * 0.68) : clamp(stageW * 0.255, 270, 355)
      loopSpan = spacing * totalCards
      if (!isLoop) {
        const maxOff = ((totalCards - 1) * spacing) / 2
        offset = clamp(offset, -maxOff, maxOff)
      }
      layoutCards()
    }

    const layoutCards = () => {
      const halfSpan = loopSpan / 2
      const centerShift = isLoop ? 0 : ((totalCards - 1) * spacing) / 2
      for (let i = 0; i < totalCards; i++) {
        let t = i * spacing - centerShift - offset
        if (isLoop) {
          t = ((t + halfSpan) % loopSpan + loopSpan) % loopSpan - halfSpan
        }
        const g = computeCardGeometry(t, stageW, scrollRelax)
        const el = cards[i]
        el.style.width = `${g.cardWidth.toFixed(1)}px`
        el.style.height = `${g.cardHeight.toFixed(1)}px`
        el.style.transform =
          `translate3d(${g.curvedX.toFixed(1)}px, ${g.centerY.toFixed(1)}px, ${g.translateZ.toFixed(1)}px) ` +
          `translate(-50%, -50%) rotateY(${g.rotateY.toFixed(2)}deg)`
        el.style.opacity = g.opacity.toFixed(3)
        el.style.zIndex = String(g.zIndex)
      }
    }

    const stepBy = (dir) => {
      offset += dir * spacing
      velocity = 0
      if (!isLoop) {
        const maxOff = ((totalCards - 1) * spacing) / 2
        offset = clamp(offset, -maxOff, maxOff)
      }
      layoutCards()
    }

    on(prevBtn, 'click', () => stepBy(-1))
    on(nextBtn, 'click', () => stepBy(1))
    on(pauseBtn, 'click', () => {
      userPaused = !userPaused
      pauseBtn.setAttribute('aria-pressed', String(userPaused))
      pauseBtn.textContent = userPaused ? 'Play' : 'II'
      pauseBtn.setAttribute('aria-label', userPaused ? 'Resume carousel rotation' : 'Pause carousel rotation')
    })

    on(stage, 'pointerenter', () => {
      hovered = true
    })
    on(stage, 'pointerleave', () => {
      hovered = false
    })
    on(stage, 'focusin', () => {
      hovered = true
    })
    on(stage, 'focusout', () => {
      hovered = false
    })

    on(stage, 'keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        stepBy(-1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        stepBy(1)
      }
    })

    on(stage, 'pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return
      dragging = true
      dragMoved = false
      suppressClick = false
      dragStartX = e.clientX
      dragStartOffset = offset
      lastPointerX = e.clientX
      lastPointerTime = performance.now()
      velocity = 0
      stage.classList.add('is-dragging')
    })

    const onPointerMove = (e) => {
      if (!dragging) return
      const dx = e.clientX - dragStartX
      if (Math.abs(dx) > 6) dragMoved = true
      offset = dragStartOffset - dx
      if (!isLoop) {
        const maxOff = ((totalCards - 1) * spacing) / 2
        offset = clamp(offset, -maxOff - 60, maxOff + 60)
      }
      const now = performance.now()
      const dt = Math.max(8, now - lastPointerTime)
      velocity = ((lastPointerX - e.clientX) / dt) * 1000
      lastPointerX = e.clientX
      lastPointerTime = now
      layoutCards()
    }

    const onPointerUp = () => {
      if (!dragging) return
      dragging = false
      stage.classList.remove('is-dragging')
      if (dragMoved) {
        suppressClick = true
        setTimeout(() => {
          suppressClick = false
        }, 80)
      }
      if (!isLoop) {
        const maxOff = ((totalCards - 1) * spacing) / 2
        offset = clamp(offset, -maxOff, maxOff)
      }
    }

    on(window, 'pointermove', onPointerMove, { passive: true })
    on(window, 'pointerup', onPointerUp, { passive: true })
    on(window, 'pointercancel', onPointerUp, { passive: true })
    on(window, 'resize', recalc, { passive: true })

    // Guard click-vs-drag on carousel cards
    on(
      track,
      'click',
      (e) => {
        if (suppressClick) {
          e.preventDefault()
          e.stopPropagation()
        }
      },
      true,
    )

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000))
      lastFrameTime = now

      if (!document.hidden && !dragging) {
        if (Math.abs(velocity) > 8) {
          offset += velocity * dt
          velocity *= Math.exp(-dt * 4.5)
          if (!isLoop) {
            const maxOff = ((totalCards - 1) * spacing) / 2
            if (offset < -maxOff || offset > maxOff) {
              offset = clamp(offset, -maxOff, maxOff)
              velocity = 0
            }
          }
        } else if (isLoop && !reduced && !userPaused && !hovered) {
          const autoSpeed = stageW <= 760 ? 28 : 42 // design px/sec right-to-left
          offset += autoSpeed * dt
        }
        layoutCards()
      }
      rafId = requestAnimationFrame(tick)
    }

    recalc()
    rafId = requestAnimationFrame(tick)
  }

  /* -- Gallery Search, Filter & Sort -------------------------------------- */
  const searchEl = document.getElementById('pr-search')
  const catEl = document.getElementById('pr-f-cat')
  const discEl = document.getElementById('pr-f-disc')
  const techEl = document.getElementById('pr-f-tech')
  const creatorEl = document.getElementById('pr-f-creator')
  const sortEl = document.getElementById('pr-sort')
  const clearEl = document.getElementById('pr-clear')
  const countEl = document.getElementById('pr-count')
  const gridHost = document.getElementById('pr-grid-host')

  const applyFilters = () => {
    if (!gridHost) return
    const q = (searchEl?.value || '').trim().toLowerCase()
    const cat = catEl?.value || ''
    const disc = discEl?.value || ''
    const tech = techEl?.value || ''
    const creator = creatorEl?.value || ''
    const sort = sortEl?.value || 'newest'

    const filtered = projects.filter((p) => {
      if (cat && p.category !== cat) return false
      if (disc && p.discipline !== disc) return false
      if (tech && !p.technologies.includes(tech)) return false
      if (creator && !p.creators.includes(creator)) return false
      if (q) {
        const hay = [
          p.title,
          p.description,
          p.category,
          p.discipline,
          p.technologies.join(' '),
          p.creators.join(' '),
        ]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    if (sort === 'oldest') filtered.sort((a, b) => (a.dateMs || 0) - (b.dateMs || 0))
    else if (sort === 'title') filtered.sort((a, b) => a.title.localeCompare(b.title))
    else filtered.sort((a, b) => (b.dateMs || 0) - (a.dateMs || 0))

    gridHost.innerHTML = renderGalleryGrid(filtered)
    if (countEl) {
      countEl.textContent = `${filtered.length} of ${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`
    }
    const dirty = Boolean(q || cat || disc || tech || creator || sort !== 'newest')
    if (clearEl) clearEl.hidden = !dirty
  }

  const clearFilters = () => {
    if (searchEl) searchEl.value = ''
    if (catEl) catEl.value = ''
    if (discEl) discEl.value = ''
    if (techEl) techEl.value = ''
    if (creatorEl) creatorEl.value = ''
    if (sortEl) sortEl.value = 'newest'
    applyFilters()
  }

  on(searchEl, 'input', applyFilters)
  on(catEl, 'change', applyFilters)
  on(discEl, 'change', applyFilters)
  on(techEl, 'change', applyFilters)
  on(creatorEl, 'change', applyFilters)
  on(sortEl, 'change', applyFilters)
  on(clearEl, 'click', clearFilters)

  /* -- Immersive Project Detail Dialog ------------------------------------ */
  const modal = document.getElementById('pr-modal')
  let lastOpener = null

  function openProjectModal(id, openerEl) {
    const p = projectMap.get(id)
    if (!p || !modal) return
    lastOpener = openerEl || document.activeElement
    const related = findRelatedProjects(p, projects, 3)

    const mediaStage = p.previewVideo
      ? `<video class="pr-m-video" src="${esc(p.previewVideo)}" ${p.cover ? `poster="${esc(p.cover)}"` : ''} muted loop playsinline controls preload="metadata"></video>`
      : p.cover
        ? `<img class="pr-m-img" id="pr-m-img" src="${esc(p.cover)}" alt="${esc(p.title)}">`
        : renderCardVisual(p, 'pr-m-placeholder')

    const thumbs =
      p.screenshots.length > 1
        ? `<div class="pr-m-thumbs" role="group" aria-label="Project screenshots">
            ${p.screenshots
              .map(
                (src, i) =>
                  `<button type="button" class="pr-m-thumb ${i === 0 ? 'is-active' : ''}" data-thumb="${esc(src)}" aria-label="View screenshot ${i + 1}">
                    <img src="${esc(src)}" alt="" loading="lazy">
                  </button>`,
              )
              .join('')}
          </div>`
        : ''

    modal.innerHTML = `<div class="pr-m-wrap">
      <div class="pr-m-bar">
        <span class="pr-mono-tag">${esc(p.category)}${p.discipline ? ` · ${esc(p.discipline)}` : ''}${p.dateLabel ? ` · ${esc(p.dateLabel)}` : ''}</span>
        <button type="button" class="pr-btn pr-btn--line" data-pr-close>Back to Projects ×</button>
      </div>
      <div class="pr-m-media">${mediaStage}${thumbs}</div>
      <div class="pr-m-content">
        <h2 id="pr-modal-title">${esc(p.title)}</h2>
        ${p.description ? `<p class="pr-m-desc">${esc(p.description)}</p>` : ''}
        <div class="pr-m-details">
          ${
            p.creators.length
              ? `<div><small>BUILT BY</small><p>${esc(p.creators.join(', '))}</p></div>`
              : ''
          }
          ${
            p.technologies.length
              ? `<div><small>TECHNOLOGIES</small><div class="pr-chip-row">${p.technologies.map((t) => `<span class="pr-chip">${esc(t)}</span>`).join('')}</div></div>`
              : ''
          }
          ${
            p.result
              ? `<div><small>OUTCOME</small><p>${esc(p.result)}</p></div>`
              : ''
          }
        </div>
        <div class="pr-m-actions">
          ${
            p.liveUrl
              ? `<a class="pr-btn pr-btn--prime" href="${esc(p.liveUrl)}" target="_blank" rel="noopener noreferrer">VIEW LIVE WEBSITE ↗</a>
                 <span class="pr-note-inline">${svgArrowCurved('pr-hand--live')}<em>See it live</em></span>`
              : ''
          }
          ${p.sourceUrl ? `<a class="pr-btn pr-btn--line" href="${esc(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">VIEW SOURCE CODE ↗</a>` : ''}
          ${p.demoUrl ? `<a class="pr-btn pr-btn--line" href="${esc(p.demoUrl)}" target="_blank" rel="noopener noreferrer">WATCH DEMO ↗</a>` : ''}
          <button type="button" class="pr-btn pr-btn--line" data-pr-close>BACK TO PROJECTS</button>
        </div>
        ${
          related.length
            ? `<div class="pr-m-related">
                <small>RELATED BUILDS</small>
                <div class="pr-m-rel-row">
                  ${related
                    .map(
                      (r) =>
                        `<button type="button" class="pr-rel-btn" data-open-project="${esc(r.id)}">
                          <span>${esc(r.category)}</span>
                          <strong>${esc(r.title)}</strong>
                        </button>`,
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }
      </div>
    </div>`

    if (!modal.open) modal.showModal()
    modal.scrollTop = 0
    const vid = modal.querySelector('video')
    if (vid && !reduced) vid.play().catch(() => {})
    modal.querySelector('[data-pr-close]')?.focus({ preventScroll: true })
  }

  function closeModal() {
    if (!modal || !modal.open) return
    modal.querySelectorAll('video').forEach((v) => {
      try {
        v.pause()
      } catch {}
    })
    modal.close()
  }

  on(modal, 'close', () => {
    modal.querySelectorAll('video').forEach((v) => {
      try {
        v.pause()
      } catch {}
    })
    if (lastOpener && typeof lastOpener.focus === 'function') {
      lastOpener.focus({ preventScroll: true })
    }
  })

  on(modal, 'click', (e) => {
    if (e.target === modal) {
      closeModal()
      return
    }
    if (e.target.closest('[data-pr-close]')) {
      closeModal()
      return
    }
    const thumb = e.target.closest('[data-thumb]')
    if (thumb) {
      const img = document.getElementById('pr-m-img')
      if (img) img.src = thumb.dataset.thumb
      modal.querySelectorAll('.pr-m-thumb').forEach((t) => t.classList.toggle('is-active', t === thumb))
      return
    }
    const rel = e.target.closest('[data-open-project]')
    if (rel) {
      openProjectModal(rel.dataset.openProject, lastOpener)
    }
  })

  // Pause modal video if tab becomes hidden
  on(document, 'visibilitychange', () => {
    if (document.hidden && modal) {
      modal.querySelectorAll('video').forEach((v) => {
        try {
          v.pause()
        } catch {}
      })
    }
  })

  // Delegated click handler inside shell for opening projects & clearing filters
  on(shell, 'click', (e) => {
    if (e.target.closest('[data-pr-clear]')) {
      clearFilters()
      return
    }
    if (e.target.closest('#pr-modal')) return
    const opener = e.target.closest('[data-open-project]')
    if (opener) {
      e.preventDefault()
      openProjectModal(opener.dataset.openProject, opener)
    }
  })
}
