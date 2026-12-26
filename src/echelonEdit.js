import * as cloud from './cloud'
import { esc, url } from './content'
import { num } from './data'
import { renderInlineSectionBar } from './inlineEditor'

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b))

// ── Google Drive & PDF Source Utilities (Pure, Safe, Zero Auth Bypass) ──────

export function extractDriveFileId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return ''
  try {
    const u = new URL(rawUrl.trim())
    if (u.protocol !== 'https:') return ''
    const host = u.hostname.toLowerCase()
    if (!host.endsWith('drive.google.com') && !host.endsWith('docs.google.com')) return ''
    const mFile = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/)
    if (mFile) return mFile[1]
    const mDoc = u.pathname.match(/\/d\/([a-zA-Z0-9_-]{10,})/)
    if (mDoc) return mDoc[1]
    const qId = u.searchParams.get('id')
    if (qId && /^[a-zA-Z0-9_-]{10,}$/.test(qId)) return qId
  } catch {}
  return ''
}

export function classifyPublicationSource(rawUrl) {
  const clean = typeof rawUrl === 'string' ? rawUrl.trim() : ''
  if (!clean) return { type: 'none', fileId: '', previewUrl: '', originalUrl: '', downloadable: false }
  if (clean.startsWith('assets/') && /\.pdf($|\?)/i.test(clean) && !clean.includes('..')) {
    return { type: 'local', fileId: '', previewUrl: clean, originalUrl: clean, downloadable: true }
  }
  const safeHttps = url(clean)
  if (!safeHttps) return { type: 'none', fileId: '', previewUrl: '', originalUrl: '', downloadable: false }
  const driveId = extractDriveFileId(safeHttps)
  if (driveId) {
    return {
      type: 'drive',
      fileId: driveId,
      previewUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      originalUrl: safeHttps,
      downloadable: false,
    }
  }
  if (/\.pdf($|\?|#)/i.test(safeHttps)) {
    return { type: 'pdf', fileId: '', previewUrl: safeHttps, originalUrl: safeHttps, downloadable: true }
  }
  return { type: 'external', fileId: '', previewUrl: '', originalUrl: safeHttps, downloadable: false }
}

export function resolveCoverPriority(issue) {
  if (issue?.coverUrl) {
    if (issue.coverUrl.startsWith('assets/') && !issue.coverUrl.includes('..')) {
      return { kind: 'manual', src: issue.coverUrl }
    }
    const safe = url(issue.coverUrl)
    if (safe) return { kind: 'manual', src: safe }
  }
  return { kind: 'placeholder', src: '' }
}

// ── Publication Data Adapter (strictly excludes draft/hidden/unpublished) ───

function normalizeIssue(r, idx) {
  const rawDate = r.publishedAt || r.date || ''
  const ts = rawDate ? Date.parse(rawDate) : NaN
  const source = classifyPublicationSource(r.pdfUrl || r.link || '')
  const cover = resolveCoverPriority({ coverUrl: r.coverUrl || r.image || '' })
  const highlights = Array.isArray(r.highlights)
    ? r.highlights.filter(Boolean)
    : typeof r.highlights === 'string' && r.highlights.trim()
      ? r.highlights.split(/\n|;/).map((s) => s.trim()).filter(Boolean)
      : []
  const topics = []
  if (r.topic) topics.push(String(r.topic).toLowerCase())
  if (r.category) topics.push(String(r.category).toLowerCase())
  if (Array.isArray(r.topics)) topics.push(...r.topics.map((t) => String(t).toLowerCase()))

  return {
    id: r.id || `edit-${idx}`,
    title: r.title || 'Untitled Edition',
    issueNumber: r.issueNumber || r.category || '',
    publishedAt: Number.isFinite(ts) ? ts : null,
    description: r.body || r.description || '',
    editorialNote: r.credits || '',
    source,
    cover,
    highlights,
    topics,
    practiceQuestionIds: Array.isArray(r.practiceQuestionIds) ? r.practiceQuestionIds : [],
  }
}

export function getPublishedIssues() {
  return (cloud.store.records || [])
    .filter((r) => r.section === 'edit' && !r.hidden && (!r.status || r.status === 'published'))
    .map(normalizeIssue)
    .sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0))
}

function getLinkedPracticeChallenges(issue) {
  if (!issue?.practiceQuestionIds?.length) return []
  const ids = new Set(issue.practiceQuestionIds)
  return (cloud.store.records || []).filter((r) => r.section === 'practice' && !r.hidden && ids.has(r.id))
}

const fmtDate = (ts) =>
  ts != null ? new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }) : ''

// ── Markup Generator for #/edit (The Living Front Page) ─────────────────────

export function renderEditHTML() {
  const issues = getPublishedIssues()
  const latest = issues[0] || null
  const years = [...new Set(issues.filter((i) => i.publishedAt != null).map((i) => new Date(i.publishedAt).getFullYear()))].sort((a, b) => b - a)
  const linkedChallenges = latest ? getLinkedPracticeChallenges(latest) : []

  const latestMarkup = latest
    ? `
      <div class="ee-feature-grid">
        <div class="ee-feature-cover" data-ee-tilt>
          <button type="button" class="ee-feature-cover-btn" data-ee-read="${esc(latest.id)}" aria-label="Read ${esc(latest.title)}">
            ${
              latest.cover.kind === 'manual'
                ? `<img src="${esc(latest.cover.src)}" alt="${esc(latest.title)}" class="ee-cover-img" />`
                : `<div class="ee-cover-ph"><span>${esc(latest.issueNumber || '01')}</span><small>AWAITING COVER ARTWORK</small></div>`
            }
          </button>
        </div>
        <div class="ee-feature-copy">
          <span class="ee-kicker"><i></i>LATEST EDITION${latest.issueNumber ? ' · ISSUE ' + esc(latest.issueNumber) : ''}</span>
          <h2>${esc(latest.title)}</h2>
          ${latest.publishedAt ? `<div class="ee-meta">${esc(fmtDate(latest.publishedAt))}</div>` : ''}
          ${latest.description ? `<p class="ee-desc">${esc(latest.description)}</p>` : ''}
          ${latest.editorialNote ? `<p class="ee-note">${esc(latest.editorialNote)}</p>` : ''}
          ${
            latest.highlights.length
              ? `<div class="ee-highlights"><small>Inside this issue</small><ul>${latest.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul></div>`
              : ''
          }
          <div class="ee-actions">
            ${latest.source.type !== 'none' ? `<button type="button" class="prime" data-ee-read="${esc(latest.id)}">Read Issue</button>` : ''}
            ${latest.source.originalUrl ? `<a class="line" target="_blank" rel="noopener noreferrer" href="${esc(latest.source.originalUrl)}">${latest.source.type === 'drive' ? 'Open in Google Drive ↗' : 'Open Original PDF ↗'}</a>` : ''}
          </div>
          ${
            linkedChallenges.length
              ? `<div class="ee-chal-box">
                  <span class="ee-kicker"><i></i>TRY THIS ISSUE’S CHALLENGE</span>
                  ${linkedChallenges
                    .map(
                      (q) => `<div class="ee-chal-row">
                        <div><strong>${esc(q.title)}</strong>${q.category ? `<small>${esc(q.category)}</small>` : ''}</div>
                        <button type="button" class="line" data-page="stem">STEM Universe ↗</button>
                      </div>`,
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>
      </div>`
    : `
      <div class="ee-zero-feature">
        <div class="ee-zero-meta">
          <span class="ee-kicker"><i></i>EDITION STATUS</span>
          <h2>No editions published yet.</h2>
          <p class="ee-desc">
            The Echelon Edit is STEM Echelon’s home for scientific curiosity, technical insight, engineering breakdowns, mathematical ideas, and student perspectives. Future issues will appear here automatically once published through Admin Studio.
          </p>
          <div class="ee-actions">
            <a class="prime" href="#ee-contribute" data-ee-jump="ee-contribute">Suggest a topic ↓</a>
            <button type="button" class="line" data-page="contact">Contact the club</button>
          </div>
        </div>
      </div>`

  const archiveMarkup =
    issues.length === 0
      ? `<div class="ee-empty-arch">
          <p>No archived editions are published yet. Official issues will appear here automatically as they are released.</p>
          <a class="ee-link" href="#ee-contribute" data-ee-jump="ee-contribute">Suggest an idea for an upcoming issue ↓</a>
        </div>`
      : `
        <div class="ee-arch-controls">
          <input type="search" id="ee-search" placeholder="Search editions…" aria-label="Search published editions" />
          <select id="ee-year" aria-label="Filter by year">
            <option value="">All years</option>
            ${years.map((y) => `<option value="${y}">${y}</option>`).join('')}
          </select>
          <button type="button" class="line" id="ee-latest-jump">Latest Edition</button>
        </div>
        <div class="ee-stream-wrap">
          <div class="ee-stream" id="ee-stream">
            ${issues
              .map(
                (iss, i) => `
              <article class="ee-stream-card ${i === 0 ? 'is-active' : ''}" data-ee-idx="${i}" data-ee-year="${iss.publishedAt ? new Date(iss.publishedAt).getFullYear() : ''}" data-ee-q="${esc((iss.title + ' ' + iss.issueNumber + ' ' + iss.description).toLowerCase())}">
                <button type="button" class="ee-stream-btn" data-ee-select="${i}" aria-label="Select ${esc(iss.title)}">
                  <div class="ee-stream-cover">
                    ${
                      iss.cover.kind === 'manual'
                        ? `<img src="${esc(iss.cover.src)}" alt="${esc(iss.title)}" loading="lazy" class="ee-cover-img" />`
                        : `<div class="ee-cover-ph"><span>${esc(iss.issueNumber || num(i + 1))}</span><small>AWAITING COVER</small></div>`
                    }
                  </div>
                  <div class="ee-stream-meta">
                    <small>${esc([iss.issueNumber ? 'Issue ' + iss.issueNumber : num(i + 1), fmtDate(iss.publishedAt)].filter(Boolean).join(' · '))}</small>
                    <strong>${esc(iss.title)}</strong>
                  </div>
                </button>
              </article>`,
              )
              .join('')}
          </div>
          ${
            issues.length > 1
              ? `<div class="ee-stream-bar">
                  <button type="button" class="line" id="ee-stream-prev">← Previous Edition</button>
                  <span id="ee-stream-count">01 / ${num(issues.length)}</span>
                  <button type="button" class="line" id="ee-stream-next">Next Edition →</button>
                  <button type="button" class="prime" id="ee-stream-read">Read Selected Issue</button>
                </div>`
              : `<div class="ee-stream-bar">
                  <button type="button" class="prime" id="ee-stream-read">Read Selected Issue</button>
                </div>`
          }
        </div>
        <p class="ee-muted" id="ee-arch-blank" hidden>No editions match those filters.</p>`

  return `
  <div class="ee-front" id="ee-front">
    <div id="ee-scroll-bar" aria-hidden="true"></div>

    <header class="ee-subnav">
      <div class="ee-subnav-left">
        <button class="back" data-back>← Return</button>
        <small>The Echelon Edit</small>
      </div>
      <nav class="ee-nav-links" aria-label="Publication sections">
        <a href="#ee-hero" data-ee-jump="ee-hero">Front Page</a>
        <a href="#ee-latest" data-ee-jump="ee-latest">Latest</a>
        <a href="#ee-archive" data-ee-jump="ee-archive">Archive</a>
        <a href="#ee-contribute" data-ee-jump="ee-contribute">Contribute</a>
      </nav>
    </header>
    ${renderInlineSectionBar(['edit'], 'editIssues', 'The Echelon Edit')}

    <!-- 1. Signature Hero: The Living Front Page (Multi-layered kinetic typography) -->
    <section class="ee-hero" id="ee-hero">
      <div class="ee-ghost-type" id="ee-ghost-type" aria-hidden="true">EDIT</div>
      <div class="ee-hero-inner" id="ee-hero-inner">
        <div class="ee-masthead-top">
          <img src="assets/stem-echelon-emblem.svg" alt="STEM Echelon emblem" class="ee-badge" width="44" height="44" />
          <span class="ee-kicker"><i></i>AN INITIATIVE OF STEM ECHELON</span>
        </div>

        <h1 tabindex="-1" class="ee-masthead">
          <span class="ee-m-line"><span>THE</span></span>
          <span class="ee-m-line"><span>ECHELON</span></span>
          <span class="ee-m-line"><span><em>EDIT</em></span></span>
        </h1>

        <div class="ee-hero-grid">
          <p class="ee-statement">Ideas worth exploring. Knowledge worth sharing.</p>
          <p class="ee-desc">
            STEM Echelon’s digital publication — bringing together curiosity, technology, discoveries and student perspectives.
          </p>
        </div>
      </div>
    </section>

    <!-- 2. Latest Edition (2.5D presentation or compact zero-issue layout) -->
    <section class="ee-sec ee-latest" id="ee-latest">
      ${latestMarkup}
    </section>

    <!-- 3. Publication Archive — The Edition Stream -->
    <section class="ee-sec ee-archive" id="ee-archive">
      <div class="ee-sec-head">
        <div>
          <span class="ee-kicker"><i></i>EDITION STREAM</span>
          <h2>Publication archive</h2>
        </div>
      </div>
      ${archiveMarkup}
    </section>

    <!-- 4. Editorial Contribution -->
    <section class="ee-sec ee-contribute" id="ee-contribute">
      <span class="ee-kicker"><i></i>CONTRIBUTE</span>
      <h2>Have an idea worth sharing?</h2>
      <p class="ee-desc">
        Have a scientific question, technical insight, project idea or topic you would like The Echelon Edit to explore?
      </p>
      <div class="ee-actions">
        <button type="button" class="prime" data-page="contact">Suggest a Topic ↗</button>
        <button type="button" class="line" data-page="contact">Contact the Club ↗</button>
        <button type="button" class="line" data-page="stem">Explore STEM Universe ↗</button>
      </div>
    </section>

    <!-- 6. Immersive Reader Dialog (Drive / Direct PDF / Local PDF) -->
    <dialog id="ee-reader" class="ee-reader" aria-labelledby="ee-reader-title">
      <div class="ee-reader-head">
        <div>
          <span class="ee-kicker" id="ee-reader-meta"><i></i>EDITION</span>
          <h2 id="ee-reader-title"></h2>
        </div>
        <div class="ee-reader-tools">
          <button type="button" class="line" id="ee-fullscreen">Fullscreen</button>
          <a class="line" id="ee-open-orig" target="_blank" rel="noopener noreferrer" hidden>Open Original ↗</a>
          <a class="line" id="ee-download" download hidden>Download ↓</a>
          <button type="button" class="line" id="ee-reader-close">Close ×</button>
        </div>
      </div>
      <div class="ee-reader-body" id="ee-reader-body"></div>
    </dialog>
  </div>`
}

// ── Route-Scoped Mount & Cleanup Controller (Zero WebGL Magazine) ───────────

let cleanupFn = null

export function destroyEchelonEdit() {
  if (cleanupFn) {
    cleanupFn()
    cleanupFn = null
  }
  document.body.classList.remove('on-edit')
}

export function mountEchelonEdit() {
  destroyEchelonEdit()
  const root = document.getElementById('ee-front')
  if (!root) return
  document.body.classList.add('on-edit')

  const issues = getPublishedIssues()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const scrollBar = document.getElementById('ee-scroll-bar')
  const ghostType = document.getElementById('ee-ghost-type')
  const heroInner = document.getElementById('ee-hero-inner')
  const reader = document.getElementById('ee-reader')

  let activeStreamIdx = 0
  let lastTrigger = null

  function updateStreamUI() {
    const cards = [...root.querySelectorAll('.ee-stream-card')]
    if (!cards.length) return
    activeStreamIdx = clamp(activeStreamIdx, 0, cards.length - 1)
    cards.forEach((c, i) => {
      c.classList.toggle('is-active', i === activeStreamIdx)
      c.classList.toggle('is-prev', i === activeStreamIdx - 1)
      c.classList.toggle('is-next', i === activeStreamIdx + 1)
    })
    const count = document.getElementById('ee-stream-count')
    if (count) count.textContent = `${num(activeStreamIdx + 1)} / ${num(cards.length)}`
    cards[activeStreamIdx]?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', inline: 'center', block: 'nearest' })
  }

  function openReader(id) {
    const idx = issues.findIndex((x) => x.id === id)
    if (idx < 0 || !reader) return
    const iss = issues[idx]
    activeStreamIdx = idx
    lastTrigger = document.activeElement

    document.getElementById('ee-reader-meta').innerHTML =
      `<i></i>${esc(iss.issueNumber ? 'ISSUE ' + iss.issueNumber : 'EDITION')}${iss.publishedAt ? ' · ' + esc(fmtDate(iss.publishedAt)) : ''}`
    document.getElementById('ee-reader-title').textContent = iss.title

    const orig = document.getElementById('ee-open-orig')
    if (orig) {
      if (iss.source.originalUrl) {
        orig.href = iss.source.originalUrl
        orig.textContent = iss.source.type === 'drive' ? 'Open in Google Drive ↗' : 'Open Original ↗'
        orig.hidden = false
      } else orig.hidden = true
    }
    const dl = document.getElementById('ee-download')
    if (dl) {
      if (iss.source.downloadable && iss.source.originalUrl) {
        dl.href = iss.source.originalUrl
        dl.hidden = false
      } else dl.hidden = true
    }

    const bodyEl = document.getElementById('ee-reader-body')
    if (bodyEl) {
      if (iss.source.type === 'drive') {
        bodyEl.innerHTML = `
          <p class="ee-reader-note">Embedded Google Drive preview. Sharing restrictions may block inline viewing — use <strong>Open in Google Drive ↗</strong> if needed.</p>
          <iframe class="ee-iframe" src="${esc(iss.source.previewUrl)}" title="${esc(iss.title)} preview" allow="autoplay"></iframe>`
      } else if (iss.source.type === 'pdf' || iss.source.type === 'local') {
        bodyEl.innerHTML = `<iframe class="ee-iframe" src="${esc(iss.source.previewUrl)}#toolbar=1" title="${esc(iss.title)} PDF"></iframe>`
      } else if (iss.source.originalUrl) {
        bodyEl.innerHTML = `<div class="ee-empty-arch"><p>This edition opens externally.</p><a class="prime" target="_blank" rel="noopener noreferrer" href="${esc(iss.source.originalUrl)}">Open Edition ↗</a></div>`
      } else {
        bodyEl.innerHTML = `<div class="ee-empty-arch"><p>No PDF or Google Drive link is attached to this edition yet.</p></div>`
      }
    }
    if (!reader.open) reader.showModal()
    document.getElementById('ee-reader-close')?.focus({ preventScroll: true })
  }

  function closeReader() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    const bodyEl = document.getElementById('ee-reader-body')
    if (bodyEl) bodyEl.innerHTML = ''
    if (reader?.open) reader.close()
    lastTrigger?.focus?.({ preventScroll: true })
  }

  function applyArchiveFilters() {
    const q = (document.getElementById('ee-search')?.value || '').toLowerCase().trim()
    const yr = document.getElementById('ee-year')?.value || ''
    let shown = 0
    root.querySelectorAll('.ee-stream-card').forEach((card) => {
      const ok = (!q || card.dataset.eeQ.includes(q)) && (!yr || card.dataset.eeYear === yr)
      card.hidden = !ok
      if (ok) shown++
    })
    const blank = document.getElementById('ee-arch-blank')
    if (blank) blank.hidden = shown > 0 || !issues.length
  }

  // Reversible scroll-driven perspective & depth choreography
  const revealEls = [...root.querySelectorAll('.ee-sec')]
  const onScroll = () => {
    const vh = innerHeight
    const docMax = Math.max(1, document.documentElement.scrollHeight - vh)
    const p = clamp(scrollY / docMax)
    if (scrollBar) scrollBar.style.transform = `scaleX(${p})`
    if (!reduced) {
      const hp = clamp(scrollY / (vh * 0.9))
      if (ghostType) {
        ghostType.style.transform = `translate3d(${(-hp * 80).toFixed(1)}px, ${(hp * 90).toFixed(1)}px, 0) scale(${(1 + hp * 0.08).toFixed(3)})`
      }
      if (heroInner) {
        heroInner.style.transform = `translate3d(0, ${(-hp * 36).toFixed(1)}px, 0)`
      }
    }
    revealEls.forEach((sec) => {
      const r = sec.getBoundingClientRect()
      if (reduced || (r.top < vh * 0.88 && r.bottom > 0)) sec.classList.add('is-in')
    })
  }

  // Subtle 2.5D tilt on Latest Edition cover
  const onTiltMove = (e) => {
    if (reduced) return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    const rx = ((e.clientY - r.top) / r.height - 0.5) * -7
    const ry = ((e.clientX - r.left) / r.width - 0.5) * 9
    el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`
  }
  const onTiltLeave = (e) => (e.currentTarget.style.transform = '')
  const tiltEl = root.querySelector('[data-ee-tilt]')
  tiltEl?.addEventListener('pointermove', onTiltMove)
  tiltEl?.addEventListener('pointerleave', onTiltLeave)

  const onClick = (e) => {
    if (e.target === reader) {
      closeReader()
      return
    }
    const b = e.target.closest('button, a[data-ee-jump]')
    if (!b) return
    if (b.dataset.eeJump) {
      e.preventDefault()
      document.getElementById(b.dataset.eeJump)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
      return
    }
    if (b.dataset.eeSelect !== undefined) {
      activeStreamIdx = Number(b.dataset.eeSelect)
      updateStreamUI()
      return
    }
    if (b.dataset.eeRead) {
      openReader(b.dataset.eeRead)
      return
    }
    switch (b.id) {
      case 'ee-reader-close':
        closeReader()
        break
      case 'ee-fullscreen':
        if (reader?.requestFullscreen) {
          if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
          else reader.requestFullscreen().catch(() => {})
        }
        break
      case 'ee-stream-prev':
        activeStreamIdx = Math.max(0, activeStreamIdx - 1)
        updateStreamUI()
        break
      case 'ee-stream-next':
        activeStreamIdx = Math.min(issues.length - 1, activeStreamIdx + 1)
        updateStreamUI()
        break
      case 'ee-stream-read':
        if (issues[activeStreamIdx]) openReader(issues[activeStreamIdx].id)
        break
      case 'ee-latest-jump':
        activeStreamIdx = 0
        updateStreamUI()
        document.getElementById('ee-latest')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
        break
    }
  }

  const onKey = (e) => {
    if (e.key === 'Escape' && reader?.open) {
      e.preventDefault()
      closeReader()
    }
  }

  root.addEventListener('click', onClick)
  document.getElementById('ee-search')?.addEventListener('input', applyArchiveFilters)
  document.getElementById('ee-year')?.addEventListener('change', applyArchiveFilters)
  addEventListener('scroll', onScroll, { passive: true })
  addEventListener('resize', onScroll, { passive: true })
  addEventListener('keydown', onKey)
  reader?.addEventListener('cancel', (e) => {
    e.preventDefault()
    closeReader()
  })

  requestAnimationFrame(() => root.classList.add('is-ready'))
  onScroll()

  cleanupFn = () => {
    tiltEl?.removeEventListener('pointermove', onTiltMove)
    tiltEl?.removeEventListener('pointerleave', onTiltLeave)
    root.removeEventListener('click', onClick)
    removeEventListener('scroll', onScroll)
    removeEventListener('resize', onScroll)
    removeEventListener('keydown', onKey)
    const bodyEl = document.getElementById('ee-reader-body')
    if (bodyEl) bodyEl.innerHTML = ''
  }
}
