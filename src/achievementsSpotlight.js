import { store } from './cloud'
import { esc } from './content'
import { num } from './data'
import { DEMO_ACHIEVEMENTS, isDemoAchievementsEnabled } from './achievementsDemoData'

/* -------------------------------------------------------------------------- */
/*  Safe Helpers & Data Normalization                                         */
/* -------------------------------------------------------------------------- */

const SLIDE_DURATION_MS = 7000
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))

export function safeUrl(s) {
  if (!s || typeof s !== 'string') return ''
  const t = s.trim()
  if (!t) return ''
  try {
    const u = new URL(t)
    if (u.protocol === 'https:') return u.href
  } catch {}
  return ''
}

export function safeAsset(s) {
  if (!s || typeof s !== 'string') return ''
  const t = s.trim()
  if (!t || t.includes('..') || t.includes('\\')) return ''
  if (t.startsWith('assets/') || t.startsWith('./assets/')) return t
  return safeUrl(t)
}

function parseDriveId(rawUrl) {
  const href = safeUrl(rawUrl)
  if (!href) return ''
  try {
    const u = new URL(href)
    if (!/(^|\.)drive\.google\.com$/i.test(u.hostname)) return ''
    const m = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/)
    if (m) return m[1]
    const idParam = u.searchParams.get('id')
    if (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam)) return idParam
  } catch {}
  return ''
}

function isPdf(url) {
  return /\.pdf(\?.*)?(#.*)?$/i.test(String(url || ''))
}

function parseDateMs(raw) {
  if (!raw) return 0
  const ms = Date.parse(raw)
  return Number.isFinite(ms) ? ms : 0
}

function formatDate(ms) {
  if (!ms) return ''
  try {
    return new Date(ms).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

function normalizeContributors(r) {
  const list = []
  const push = (entry) => {
    if (!entry) return
    if (typeof entry === 'string') {
      const name = entry.trim()
      if (name) list.push({ name, role: '', contribution: '' })
    } else if (typeof entry === 'object' && entry.name) {
      list.push({
        name: String(entry.name).trim(),
        role: String(entry.role || '').trim(),
        contribution: String(entry.contribution || '').trim(),
        memberId: String(entry.memberId || '').trim(),
      })
    }
  }
  if (Array.isArray(r.contributors)) r.contributors.forEach(push)
  else if (typeof r.credits === 'string') {
    r.credits
      .split(/[,;|]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach(push)
  }
  return list
}

function normalizeCertificates(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .map((c, i) => {
      const item = typeof c === 'string' ? { url: c, label: `Certificate ${i + 1}` } : c || {}
      const url = safeAsset(item.url || item.href || item.src || '')
      if (!url) return null
      const driveId = parseDriveId(url)
      return {
        label: String(item.label || item.title || `Certificate ${i + 1}`).trim(),
        url,
        drivePreviewUrl: driveId ? `https://drive.google.com/file/d/${driveId}/preview` : '',
        isPdf: isPdf(url),
        isDrive: Boolean(driveId),
      }
    })
    .filter(Boolean)
}

function normalizeAchievement(r, idx) {
  const rawDate = r.achievementDate || r.date || ''
  const dateMs = parseDateMs(rawDate)
  const year = dateMs ? String(new Date(dateMs).getFullYear()) : ''
  const gallery = []
  const addImg = (src) => {
    const ok = safeAsset(src)
    if (ok && !gallery.includes(ok)) gallery.push(ok)
  }
  addImg(r.coverUrl || r.image || r.thumbnailUrl)
  if (Array.isArray(r.gallery)) r.gallery.forEach(addImg)
  if (Array.isArray(r.images)) r.images.forEach(addImg)

  return {
    id: String(r.id || `ach-${idx + 1}`),
    title: String(r.title || r.name || '').trim(),
    description: String(r.description || r.body || r.summary || '').trim(),
    category: String(r.category || r.domain || '').trim(),
    dateMs,
    dateLabel: formatDate(dateMs),
    year,
    result: String(r.result || r.award || '').trim(),
    eventName: String(r.eventName || '').trim(),
    teamName: String(r.teamName || '').trim(),
    contributors: normalizeContributors(r),
    coverUrl: gallery[0] || '',
    gallery,
    certificates: normalizeCertificates(r.certificates),
    officialResultUrl: safeUrl(r.officialResultUrl || r.link || ''),
    relatedEventId: String(r.relatedEventId || '').trim(),
    relatedProjectId: String(r.relatedProjectId || '').trim(),
    featured: Boolean(r.featured),
    demoOnly: Boolean(r.demoOnly),
  }
}

export function getPublishedAchievements(records = store?.records || []) {
  const base = Array.isArray(records) ? records : []
  const list = isDemoAchievementsEnabled() ? [...base, ...DEMO_ACHIEVEMENTS] : base
  return list
    .filter((r) => {
      if (!r || r.section !== 'achievements') return false
      if (r.hidden) return false
      if (r.demoOnly && !isDemoAchievementsEnabled()) return false
      if (r.status && r.status !== 'published') return false
      return Boolean(String(r.title || r.name || '').trim())
    })
    .map((r, i) => normalizeAchievement(r, i))
    .sort((a, b) => (b.dateMs || 0) - (a.dateMs || 0) || a.title.localeCompare(b.title))
}

export function selectFeaturedSlides(achievements, max = 6) {
  if (!Array.isArray(achievements) || !achievements.length) return []
  const explicit = achievements.filter((a) => a.featured)
  const pool = explicit.length ? explicit : achievements
  return pool.slice(0, max)
}

export function getActualYears(achievements) {
  const set = new Set()
  achievements.forEach((a) => {
    if (a.year) set.add(a.year)
  })
  return [...set].sort((a, b) => Number(b) - Number(a))
}

/* -------------------------------------------------------------------------- */
/*  HTML Rendering Helpers                                                    */
/* -------------------------------------------------------------------------- */

function renderVisual(a, cls = 'ac-media') {
  if (a.coverUrl) {
    return `<div class="${cls} ac-media--photo">
      <img src="${esc(a.coverUrl)}" alt="${esc(a.title)}" loading="lazy" decoding="async">
    </div>`
  }
  const tag = a.result || a.category || 'Milestone'
  return `<div class="${cls} ac-media--typo">
    <span class="ac-typo-kicker">${esc(a.year || 'STEM ECHELON')}</span>
    <strong class="ac-typo-title">${esc(a.title)}</strong>
    <span class="ac-typo-tag">${esc(tag)}</span>
  </div>`
}

function renderCinema(slides) {
  if (!slides.length) {
    return `<div class="ac-empty-hero">
      <span class="ac-mono-tag">ARCHIVE STANDBY · 0 PUBLISHED ACHIEVEMENTS</span>
      <h2>EVERY ACHIEVEMENT STARTS SOMEWHERE.</h2>
      <p>This documentary space will showcase STEM Echelon's verified student accomplishments, competition results, and club milestones as they are published.</p>
      <div class="ac-row">
        <button type="button" class="ac-btn ac-btn--prime" data-page="showcase/projects">Explore Projects ↗</button>
        <button type="button" class="ac-btn ac-btn--line" data-page="events">View Events ↗</button>
        <button type="button" class="ac-btn ac-btn--line" data-to="library">Return to Library</button>
      </div>
    </div>`
  }

  const single = slides.length === 1
  return `<div class="ac-cinema" id="ac-cinema" data-single="${single ? '1' : '0'}" role="region" aria-roledescription="carousel" aria-label="Achievement Cinema">
    <div class="ac-stage" id="ac-stage">
      ${slides
        .map((s, i) => {
          const isAct = i === 0
          return `<article class="ac-slide ${isAct ? 'is-active' : ''}" data-slide-idx="${i}" aria-hidden="${!isAct}">
            <div class="ac-slide-media">
              ${renderVisual(s, 'ac-slide-visual')}
            </div>
            <div class="ac-slide-copy">
              <div class="ac-slide-meta">
                ${s.demoOnly ? `<span class="ac-demo-pill">DEMO / TEST ONLY</span>` : ''}
                ${s.dateLabel ? `<span>${esc(s.dateLabel)}</span>` : ''}
                ${s.category ? `<span>${esc(s.category)}</span>` : ''}
                ${s.result ? `<span class="ac-result-pill">${esc(s.result)}</span>` : ''}
              </div>
              <h2>${esc(s.title)}</h2>
              ${s.eventName ? `<p class="ac-slide-event">${esc(s.eventName)}</p>` : ''}
              ${s.description ? `<p class="ac-slide-desc">${esc(s.description)}</p>` : ''}
              ${
                s.contributors.length
                  ? `<p class="ac-slide-by">By ${esc(s.contributors.map((c) => c.name).slice(0, 3).join(', '))}${s.teamName ? ` · ${esc(s.teamName)}` : ''}</p>`
                  : s.teamName
                    ? `<p class="ac-slide-by">${esc(s.teamName)}</p>`
                    : ''
              }
              <div class="ac-row">
                <button type="button" class="ac-btn ac-btn--prime" data-open-ach="${esc(s.id)}">Explore Achievement ↗</button>
              </div>
            </div>
          </article>`
        })
        .join('')}
    </div>

    ${
      !single
        ? `<div class="ac-cinema-bar">
            <div class="ac-cinema-nav">
              <button type="button" class="ac-ctrl" id="ac-prev" aria-label="Previous achievement">← Prev</button>
              <button type="button" class="ac-ctrl" id="ac-pause" aria-pressed="false" aria-label="Pause slideshow">Pause</button>
              <button type="button" class="ac-ctrl" id="ac-next" aria-label="Next achievement">Next →</button>
            </div>
            <div class="ac-cinema-prog" aria-hidden="true">
              <div class="ac-cinema-fill" id="ac-slide-fill"></div>
            </div>
            <div class="ac-cinema-dots" role="tablist" aria-label="Select slide">
              ${slides
                .map(
                  (s, i) =>
                    `<button type="button" role="tab" aria-selected="${i === 0}" class="ac-dot ${i === 0 ? 'is-active' : ''}" data-go-slide="${i}" aria-label="Slide ${i + 1}: ${esc(s.title)}"></button>`,
                )
                .join('')}
            </div>
            <span class="ac-mono-tag" id="ac-counter">01 / ${num(slides.length)}</span>
          </div>`
        : ''
    }
  </div>`
}

function renderTimeline(achievements) {
  if (!achievements.length) return ''
  const years = getActualYears(achievements)

  return `<section class="ac-journey" id="ac-journey" aria-labelledby="ac-journey-title">
    <div class="ac-journey-head">
      <div>
        <span class="ac-mono-tag">ACT 03 / CHRONOLOGICAL ARCHIVE</span>
        <h2 id="ac-journey-title">The Milestone Journey</h2>
      </div>
      ${
        years.length > 1
          ? `<nav class="ac-years" aria-label="Jump to year">
              ${years.map((y, i) => `<button type="button" class="ac-year-btn ${i === 0 ? 'is-active' : ''}" data-jump-year="${esc(y)}">${esc(y)}</button>`).join('')}
            </nav>`
          : ''
      }
    </div>

    <div class="ac-axis-wrap">
      <div class="ac-axis" aria-hidden="true"><div class="ac-axis-fill" id="ac-axis-fill"></div></div>
      <ol class="ac-milestones">
        ${achievements
          .map(
            (a, i) => `<li class="ac-ms ${i % 2 === 1 ? 'is-alt' : ''}" data-ms-id="${esc(a.id)}" data-ms-year="${esc(a.year)}" ${a.year ? `id="ac-year-anchor-${esc(a.year)}-${i}"` : ''}>
              <div class="ac-ms-dot" aria-hidden="true"></div>
              <div class="ac-ms-card">
                <button type="button" class="ac-ms-media-btn" data-open-ach="${esc(a.id)}" aria-label="View story for ${esc(a.title)}">
                  ${renderVisual(a, 'ac-ms-visual')}
                </button>
                <div class="ac-ms-copy">
                  <div class="ac-slide-meta">
                    ${a.demoOnly ? `<span class="ac-demo-pill">DEMO / TEST ONLY</span>` : ''}
                    <span>${esc(a.dateLabel || 'Date not specified')}</span>
                    ${a.category ? `<span>${esc(a.category)}</span>` : ''}
                    ${a.result ? `<span class="ac-result-pill">${esc(a.result)}</span>` : ''}
                  </div>
                  <h3>${esc(a.title)}</h3>
                  ${a.eventName ? `<p class="ac-ms-event">${esc(a.eventName)}</p>` : ''}
                  ${a.description ? `<p class="ac-ms-desc">${esc(a.description)}</p>` : ''}
                  <button type="button" class="ac-btn ac-btn--line ac-btn--sm" data-open-ach="${esc(a.id)}">View Story ↗</button>
                </div>
              </div>
            </li>`,
          )
          .join('')}
      </ol>
    </div>
  </section>`
}

/* -------------------------------------------------------------------------- */
/*  Public HTML Render                                                        */
/* -------------------------------------------------------------------------- */

export function renderAchievementsHTML({ embedded = false } = {}) {
  const achievements = getPublishedAchievements()
  const slides = selectFeaturedSlides(achievements)

  if (embedded && !achievements.length) {
    return `<div class="ac-spotlight ac-spotlight--embedded" id="ac-spotlight">
      <div class="ac-emb-wrap">
        <span class="ac-mono-tag">02 / ACHIEVEMENTS</span>
        <h2 class="ac-emb-title">ECHELON SPOTLIGHT</h2>
        <div class="ac-emb-empty">
          <h3>EVERY ACHIEVEMENT HAS A BEGINNING.</h3>
          <p>Milestones and stories will appear here as they're published.</p>
        </div>
      </div>
      <dialog class="ac-modal" id="ac-modal" aria-modal="true" aria-labelledby="ac-modal-title"></dialog>
      <dialog class="ac-cert-modal" id="ac-cert-modal" aria-modal="true" aria-labelledby="ac-cert-title"></dialog>
    </div>`
  }

  return `<div class="ac-spotlight ${embedded ? 'ac-spotlight--embedded' : ''}" id="ac-spotlight">
    ${embedded ? '' : '<div class="ac-progress" id="ac-progress" aria-hidden="true"></div>'}

    <!-- ACT 01: ACHIEVEMENT CINEMA HERO -->
    <section class="ac-hero" id="ac-hero" aria-labelledby="ac-hero-title">
      ${
        embedded
          ? `<div class="ac-embedded-head">
              <span class="ac-mono-tag">02 / ACHIEVEMENTS · ECHELON SPOTLIGHT</span>
              <h2 id="ac-hero-title">ECHELON SPOTLIGHT</h2>
              <p class="ac-hero-sub">Celebrating the ideas, dedication, discoveries, and accomplishments of STEM Echelon.</p>
            </div>`
          : `<div class="ac-hero-bar">
              <button type="button" class="back" data-back>← Return</button>
              <span class="ac-mono-tag">VOL. 03 · STEM ECHELON / ACHIEVEMENTS</span>
            </div>
            <div class="ac-hero-head">
              <p class="ac-kicker">THE ECHELON SPOTLIGHT</p>
              <h1 id="ac-hero-title" tabindex="-1">EVERY ACHIEVEMENT HAS A STORY.</h1>
              <p class="ac-hero-sub">Celebrating the ideas, dedication, discoveries, and accomplishments of STEM Echelon.</p>
            </div>`
      }

      ${renderCinema(slides)}
    </section>

    <!-- ACT 02 & 03: MILESTONE JOURNEY -->
    ${renderTimeline(achievements)}

    ${
      embedded
        ? ''
        : `<!-- CLOSING -->
    <section class="ac-closing" aria-labelledby="ac-close-title">
      <span class="ac-mono-tag">STEM ECHELON / SPOTLIGHT</span>
      <h2 id="ac-close-title">Keep building what comes next.</h2>
      <div class="ac-row ac-row--center">
        <button type="button" class="ac-btn ac-btn--prime" data-page="showcase/projects">Explore Projects ↗</button>
        <button type="button" class="ac-btn ac-btn--line" data-page="events">View Events ↗</button>
        <button type="button" class="ac-btn ac-btn--line" data-to="library">Return to Library</button>
      </div>
    </section>`
    }

    <!-- BEHIND THE ACHIEVEMENT DIALOG -->
    <dialog class="ac-modal" id="ac-modal" aria-modal="true" aria-labelledby="ac-modal-title"></dialog>

    <!-- CERTIFICATE & EVIDENCE VIEWER -->
    <dialog class="ac-cert-modal" id="ac-cert-modal" aria-modal="true" aria-labelledby="ac-cert-title"></dialog>
  </div>`
}

/* -------------------------------------------------------------------------- */
/*  Lifecycle & Interactions                                                  */
/* -------------------------------------------------------------------------- */

let cleanupFns = []
let rafId = 0

export function destroyAchievementsSpotlight() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
  ['ac-modal', 'ac-cert-modal'].forEach((id) => {
    const d = document.getElementById(id)
    if (d) {
      d.querySelectorAll('iframe').forEach((f) => {
        f.src = 'about:blank'
      })
      if (d.open) {
        try {
          d.close()
        } catch {}
      }
    }
  })
  cleanupFns.forEach((fn) => {
    try {
      fn()
    } catch {}
  })
  cleanupFns = []
  document.body.classList.remove('on-achievements')
}

export function mountAchievementsSpotlight() {
  destroyAchievementsSpotlight()
  const root = document.getElementById('ac-spotlight')
  if (!root) return
  document.body.classList.add('on-achievements')

  const achievements = getPublishedAchievements()
  const achMap = new Map(achievements.map((a) => [a.id, a]))
  const slides = selectFeaturedSlides(achievements)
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

  const progressBar = document.getElementById('ac-progress')
  const cinema = document.getElementById('ac-cinema')
  const stage = document.getElementById('ac-stage')
  const fillEl = document.getElementById('ac-slide-fill')
  const counterEl = document.getElementById('ac-counter')
  const pauseBtn = document.getElementById('ac-pause')
  const axisFill = document.getElementById('ac-axis-fill')
  const modal = document.getElementById('ac-modal')
  const certModal = document.getElementById('ac-cert-modal')

  /* -- Slideshow Controller (time-based) ---------------------------------- */
  let slideIdx = 0
  let elapsed = 0
  let userPaused = false
  let hovered = false
  let focusedInside = false
  const slideEls = stage ? [...stage.querySelectorAll('.ac-slide')] : []
  const dotEls = cinema ? [...cinema.querySelectorAll('.ac-dot')] : []

  function goSlide(idx) {
    if (!slideEls.length) return
    slideIdx = ((idx % slideEls.length) + slideEls.length) % slideEls.length
    elapsed = 0
    slideEls.forEach((el, i) => {
      const act = i === slideIdx
      el.classList.toggle('is-active', act)
      el.setAttribute('aria-hidden', String(!act))
    })
    dotEls.forEach((dot, i) => {
      const act = i === slideIdx
      dot.classList.toggle('is-active', act)
      dot.setAttribute('aria-selected', String(act))
    })
    if (counterEl) counterEl.textContent = `${num(slideIdx + 1)} / ${num(slideEls.length)}`
    if (fillEl) fillEl.style.transform = 'scaleX(0)'
  }

  on(document.getElementById('ac-prev'), 'click', () => goSlide(slideIdx - 1))
  on(document.getElementById('ac-next'), 'click', () => goSlide(slideIdx + 1))
  on(pauseBtn, 'click', () => {
    userPaused = !userPaused
    pauseBtn.setAttribute('aria-pressed', String(userPaused))
    pauseBtn.textContent = userPaused ? 'Play' : 'Pause'
    pauseBtn.setAttribute('aria-label', userPaused ? 'Resume slideshow' : 'Pause slideshow')
  })
  dotEls.forEach((dot) => {
    on(dot, 'click', () => goSlide(Number(dot.dataset.goSlide) || 0))
  })
  if (cinema) {
    on(cinema, 'pointerenter', () => (hovered = true))
    on(cinema, 'pointerleave', () => (hovered = false))
    on(cinema, 'focusin', () => (focusedInside = true))
    on(cinema, 'focusout', () => (focusedInside = false))
  }

  on(window, 'keydown', (e) => {
    if (modal?.open || certModal?.open || slideEls.length < 2) return
    const tag = document.activeElement?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    if (e.key === 'ArrowLeft') goSlide(slideIdx - 1)
    else if (e.key === 'ArrowRight') goSlide(slideIdx + 1)
  })

  let lastT = performance.now()
  function tick(now) {
    const dtMs = Math.min(100, Math.max(0, now - lastT))
    lastT = now
    const canAdvance =
      slideEls.length > 1 &&
      !reduced &&
      !userPaused &&
      !hovered &&
      !focusedInside &&
      !document.hidden &&
      !modal?.open &&
      !certModal?.open
    if (canAdvance) {
      elapsed += dtMs
      if (fillEl) fillEl.style.transform = `scaleX(${clamp(elapsed / SLIDE_DURATION_MS)})`
      if (elapsed >= SLIDE_DURATION_MS) goSlide(slideIdx + 1)
    }
    rafId = requestAnimationFrame(tick)
  }
  rafId = requestAnimationFrame(tick)

  /* -- Scroll Choreography & Timeline Axis -------------------------------- */
  function updateScroll() {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight)
    const pct = clamp(scrollY / max)
    if (progressBar) progressBar.style.transform = `scaleX(${pct})`
    if (cinema) {
      const heroH = Math.max(400, document.getElementById('ac-hero')?.offsetHeight || innerHeight)
      const t = clamp(scrollY / (heroH * 0.9))
      if (!reduced) {
        cinema.style.transform = `translate3d(0, ${(t * -18).toFixed(1)}px, 0) scale(${(1 - t * 0.04).toFixed(3)})`
      } else {
        cinema.style.transform = ''
      }
    }
    const journey = document.getElementById('ac-journey')
    if (journey && axisFill) {
      const rect = journey.getBoundingClientRect()
      const total = Math.max(1, rect.height - innerHeight * 0.35)
      const done = clamp((innerHeight * 0.5 - rect.top) / total)
      axisFill.style.transform = `scaleY(${done})`
    }
  }
  on(window, 'scroll', updateScroll, { passive: true })
  updateScroll()

  // Milestone IntersectionObserver
  const msEls = [...root.querySelectorAll('.ac-ms')]
  const yearBtns = [...root.querySelectorAll('[data-jump-year]')]
  if (msEls.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('is-in')
            const yr = en.target.dataset.msYear
            if (yr) {
              yearBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.jumpYear === yr))
            }
          }
        })
      },
      { threshold: 0.2 },
    )
    msEls.forEach((el) => io.observe(el))
    cleanupFns.push(() => io.disconnect())
  } else {
    msEls.forEach((el) => el.classList.add('is-in'))
  }

  yearBtns.forEach((btn) => {
    on(btn, 'click', () => {
      const yr = btn.dataset.jumpYear
      const target = msEls.find((el) => el.dataset.msYear === yr)
      target?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
    })
  })

  /* -- Story & Certificate Dialogs ---------------------------------------- */
  let lastOpener = null
  let activeAchId = ''

  function openCert(cert) {
    if (!certModal || !cert) return
    const isEmbed = Boolean(cert.drivePreviewUrl || cert.isPdf)
    certModal.innerHTML = `<div class="ac-c-wrap">
      <div class="ac-m-bar">
        <span class="ac-mono-tag" id="ac-cert-title">${esc(cert.label)}</span>
        <div class="ac-row">
          <a class="ac-btn ac-btn--line ac-btn--sm" href="${esc(cert.url)}" target="_blank" rel="noopener noreferrer">${cert.isDrive ? 'Open in Drive ↗' : 'Open Original ↗'}</a>
          ${!cert.isDrive && cert.isPdf ? `<a class="ac-btn ac-btn--line ac-btn--sm" href="${esc(cert.url)}" download>Download ↓</a>` : ''}
          <button type="button" class="ac-btn ac-btn--prime ac-btn--sm" data-ac-cert-close>Close ×</button>
        </div>
      </div>
      ${
        isEmbed
          ? `<iframe class="ac-c-frame" src="${esc(cert.drivePreviewUrl || cert.url)}" title="${esc(cert.label)}" loading="lazy"></iframe>`
          : `<div class="ac-c-img-wrap"><img src="${esc(cert.url)}" alt="${esc(cert.label)}"></div>`
      }
    </div>`
    if (!certModal.open) certModal.showModal()
    certModal.querySelector('[data-ac-cert-close]')?.focus({ preventScroll: true })
  }

  on(certModal, 'close', () => {
    certModal.querySelectorAll('iframe').forEach((f) => (f.src = 'about:blank'))
  })
  on(certModal, 'click', (e) => {
    if (e.target === certModal || e.target.closest('[data-ac-cert-close]')) certModal.close()
  })

  function renderStory(id) {
    const a = achMap.get(id)
    if (!a || !modal) return
    activeAchId = id

    modal.innerHTML = `<div class="ac-m-wrap">
      <div class="ac-m-bar">
        <span class="ac-mono-tag">BEHIND THE ACHIEVEMENT${a.dateLabel ? ` · ${esc(a.dateLabel)}` : ''}</span>
        <div class="ac-row">
          ${
            achievements.length > 1
              ? `<button type="button" class="ac-ctrl" data-ac-m-prev aria-label="Previous achievement">← Prev</button>
                 <button type="button" class="ac-ctrl" data-ac-m-next aria-label="Next achievement">Next →</button>`
              : ''
          }
          <button type="button" class="ac-btn ac-btn--line ac-btn--sm" data-ac-close>Close ×</button>
        </div>
      </div>

      <div class="ac-m-split">
        <div class="ac-m-media">
          ${renderVisual(a, 'ac-m-visual')}
          ${
            a.gallery.length > 1
              ? `<div class="ac-m-thumbs">
                  ${a.gallery
                    .map(
                      (src, i) =>
                        `<button type="button" class="ac-thumb ${i === 0 ? 'is-active' : ''}" data-ac-thumb="${esc(src)}" aria-label="View photo ${i + 1}">
                          <img src="${esc(src)}" alt="" loading="lazy">
                        </button>`,
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>

        <div class="ac-m-body">
          <div class="ac-slide-meta">
            ${a.demoOnly ? `<span class="ac-demo-pill">DEMO / TEST ONLY</span>` : ''}
            ${a.category ? `<span>${esc(a.category)}</span>` : ''}
            ${a.result ? `<span class="ac-result-pill">${esc(a.result)}</span>` : ''}
          </div>
          <h2 id="ac-modal-title">${esc(a.title)}</h2>
          ${a.eventName ? `<p class="ac-slide-event">${esc(a.eventName)}</p>` : ''}
          ${a.description ? `<p class="ac-m-desc">${esc(a.description)}</p>` : ''}

          ${
            a.contributors.length || a.teamName
              ? `<div class="ac-m-block">
                  <small>CONTRIBUTORS</small>
                  ${a.teamName ? `<p class="ac-team-name">${esc(a.teamName)}</p>` : ''}
                  ${
                    a.contributors.length
                      ? `<ul class="ac-contrib-list">
                          ${a.contributors.map((c) => `<li><strong>${esc(c.name)}</strong>${c.role ? ` — ${esc(c.role)}` : ''}${c.contribution ? `<br><span>${esc(c.contribution)}</span>` : ''}</li>`).join('')}
                        </ul>`
                      : ''
                  }
                </div>`
              : ''
          }

          ${
            a.certificates.length
              ? `<div class="ac-m-block">
                  <small>CERTIFICATES &amp; EVIDENCE</small>
                  <div class="ac-row">
                    ${a.certificates.map((c, i) => `<button type="button" class="ac-btn ac-btn--line ac-btn--sm" data-ac-cert="${i}">${esc(c.label)} ↗</button>`).join('')}
                  </div>
                </div>`
              : ''
          }

          <div class="ac-row">
            ${a.officialResultUrl ? `<a class="ac-btn ac-btn--prime ac-btn--sm" href="${esc(a.officialResultUrl)}" target="_blank" rel="noopener noreferrer">Official Result ↗</a>` : ''}
            ${a.relatedProjectId ? `<button type="button" class="ac-btn ac-btn--line ac-btn--sm" data-page="showcase/projects">View Related Project ↗</button>` : ''}
            ${a.relatedEventId ? `<button type="button" class="ac-btn ac-btn--line ac-btn--sm" data-page="events">View Events ↗</button>` : ''}
          </div>
        </div>
      </div>
    </div>`
  }

  function openStory(id, opener) {
    if (!achMap.has(id) || !modal) return
    lastOpener = opener || document.activeElement
    renderStory(id)
    if (!modal.open) modal.showModal()
    modal.scrollTop = 0
    modal.querySelector('[data-ac-close]')?.focus({ preventScroll: true })
  }

  on(modal, 'close', () => {
    activeAchId = ''
    if (lastOpener && typeof lastOpener.focus === 'function') lastOpener.focus({ preventScroll: true })
  })
  on(modal, 'click', (e) => {
    if (e.target === modal || e.target.closest('[data-ac-close]')) {
      modal.close()
      return
    }
    const certBtn = e.target.closest('[data-ac-cert]')
    if (certBtn) {
      const a = achMap.get(activeAchId)
      const cert = a?.certificates[Number(certBtn.dataset.acCert)]
      if (cert) openCert(cert)
      return
    }
    const thumb = e.target.closest('[data-ac-thumb]')
    if (thumb) {
      const img = modal.querySelector('.ac-m-visual img')
      if (img) img.src = thumb.dataset.acThumb
      modal.querySelectorAll('.ac-thumb').forEach((t) => t.classList.toggle('is-active', t === thumb))
      return
    }
    if (e.target.closest('[data-ac-m-prev]') || e.target.closest('[data-ac-m-next]')) {
      const dir = e.target.closest('[data-ac-m-prev]') ? -1 : 1
      const cur = achievements.findIndex((a) => a.id === activeAchId)
      const next = achievements[(cur + dir + achievements.length) % achievements.length]
      if (next) renderStory(next.id)
    }
  })

  on(root, 'click', (e) => {
    if (e.target.closest('#ac-modal') || e.target.closest('#ac-cert-modal')) return
    const openBtn = e.target.closest('[data-open-ach]')
    if (openBtn) {
      e.preventDefault()
      openStory(openBtn.dataset.openAch, openBtn)
    }
  })
}
