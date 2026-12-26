import { store } from './cloud'
import { esc } from './content'
import { num } from './data'
import { renderInlineSectionBar } from './inlineEditor'

/* -------------------------------------------------------------------------- */
/*  Safe Helpers & Published Record Normalization                             */
/* -------------------------------------------------------------------------- */

function safeUrl(s) {
  if (!s || typeof s !== 'string') return ''
  try {
    const u = new URL(s.trim())
    if (u.protocol === 'https:') return u.href
  } catch {}
  return ''
}

function safeAsset(s) {
  if (!s || typeof s !== 'string') return ''
  const t = s.trim()
  if (!t || t.includes('..') || t.includes('\\')) return ''
  if (t.startsWith('assets/') || t.startsWith('./assets/')) return t
  return safeUrl(t)
}

export function checkNumericalAnswer(rawInput, correctValue, tolerance = 0.05) {
  const str = String(rawInput ?? '').trim()
  if (!str) return { valid: false, correct: false }
  const val = Number(str)
  if (!Number.isFinite(val)) return { valid: false, correct: false }
  const target = Number(correctValue)
  if (!Number.isFinite(target)) return { valid: false, correct: false }
  return { valid: true, correct: Math.abs(val - target) <= Math.max(0, Number(tolerance) || 0) }
}

const isPublished = (r) => Boolean(r && !r.hidden && (!r.status || r.status === 'published'))

export function getDisciplineRecords(section, records = store?.records || []) {
  const list = Array.isArray(records) ? records : []
  return list
    .filter((r) => isPublished(r) && r.section === section && Boolean(String(r.title || r.question || '').trim()))
    .map((r, i) => ({
      id: String(r.id || `${section}-${i + 1}`),
      section,
      contentType: String(r.contentType || 'article').trim().toLowerCase(),
      title: String(r.title || `Entry ${num(i + 1)}`).trim(),
      topic: String(r.topic || r.discipline || r.category || '').trim(),
      difficulty: String(r.difficulty || '').trim(),
      summary: String(r.summary || '').trim(),
      body: String(r.body || r.description || '').trim(),
      formula: String(r.formula || '').trim(),
      code: typeof r.code === 'string' ? r.code : '',
      prompt: typeof r.prompt === 'string' ? r.prompt : '',
      language: String(r.language || '').trim(),
      question: String(r.question || '').trim(),
      questionType: String(r.questionType || 'conceptual').trim().toLowerCase(),
      options: Array.isArray(r.options) ? r.options.map(String) : [],
      correctAnswer: r.correctAnswer ?? null,
      acceptedTolerance: r.acceptedTolerance ?? 0.05,
      acceptedUnit: String(r.acceptedUnit || '').trim(),
      hint: String(r.hint || '').trim(),
      explanation: String(r.explanation || r.solution || '').trim(),
      coverUrl: safeAsset(r.coverUrl || r.image || r.diagramUrl || ''),
      sourceUrl: safeUrl(r.sourceUrl || r.participationUrl || r.link || ''),
      fileUrl: safeUrl(r.fileUrl || r.cadUrl || ''),
      fileLabel: String(r.fileLabel || 'Download File').trim(),
      relatedProjectId: String(r.relatedProjectId || '').trim(),
      relatedEventId: String(r.relatedEventId || '').trim(),
    }))
}

const DISCIPLINES = [
  {
    id: 'science',
    num: '01',
    title: 'SCIENCE',
    intro: 'Explore scientific ideas, student-led initiatives and questions that encourage curiosity.',
    emptyTitle: 'No science entries published yet.',
    emptyText: 'Published campaigns, explainers, and science questions will appear here.',
  },
  {
    id: 'technology',
    num: '02',
    title: 'TECHNOLOGY',
    intro: 'Explore computing, programming tools, digital systems and technical knowledge.',
    emptyTitle: 'No technology entries published yet.',
    emptyText: 'Published articles, copyable code snippets, prompts, tools, and questions will appear here.',
  },
  {
    id: 'engineering',
    num: '03',
    title: 'ENGINEERING',
    intro: 'Understand design, systems, problem-solving and the engineering ideas behind our world.',
    emptyTitle: 'No engineering entries published yet.',
    emptyText: 'Published explainers, design guides, approved files, and engineering questions will appear here.',
  },
  {
    id: 'mathematics',
    num: '04',
    title: 'MATHEMATICS',
    intro: 'Explore mathematical concepts, problem-solving methods and the ideas connecting the STEM disciplines.',
    emptyTitle: 'No mathematics entries published yet.',
    emptyText: 'Published notes, equations, worked examples, and problems will appear here.',
  },
]

/* -------------------------------------------------------------------------- */
/*  Minimal Editorial Row Rendering                                           */
/* -------------------------------------------------------------------------- */

function renderEntryRow(item) {
  const meta = [item.topic, item.contentType !== 'article' ? item.contentType : '', item.difficulty]
    .filter(Boolean)
    .map((m) => m.toUpperCase())
    .join(' · ')
  const desc = item.summary || item.question || (item.body.length > 180 ? item.body.slice(0, 178).trimEnd() + '…' : item.body)
  return `<article class="sm-row">
    <button type="button" class="sm-row-btn" data-sm-open="${esc(item.section)}:${esc(item.id)}">
      <div class="sm-row-main">
        ${meta ? `<span class="sm-mono">${esc(meta)}</span>` : ''}
        <h3>${esc(item.title)}</h3>
        ${item.formula ? `<code class="sm-formula">${esc(item.formula)}</code>` : ''}
        ${desc ? `<p>${esc(desc)}</p>` : ''}
      </div>
      <span class="sm-row-cta">${item.contentType === 'question' ? 'Solve' : item.code ? 'View Code' : item.prompt ? 'View Prompt' : 'Read'} ↗</span>
    </button>
  </article>`
}

function renderSection(def, records) {
  return `<section class="sm-sec" id="stem-${def.id}" aria-labelledby="stem-h-${def.id}">
    <div class="sm-sec-head">
      <span class="sm-mono">${def.num} / ${def.title}</span>
      <h2 id="stem-h-${def.id}">${def.title}</h2>
      <p>${esc(def.intro)}</p>
    </div>
    <div class="sm-sec-body">
      ${
        records.length
          ? `<div class="sm-list">${records.map(renderEntryRow).join('')}</div>`
          : `<div class="sm-empty">
              <strong>${esc(def.emptyTitle)}</strong>
              <span>${esc(def.emptyText)}</span>
            </div>`
      }
    </div>
  </section>`
}

/* -------------------------------------------------------------------------- */
/*  Public HTML Render                                                        */
/* -------------------------------------------------------------------------- */

export function renderStemUniverseHTML() {
  const bySection = Object.fromEntries(DISCIPLINES.map((d) => [d.id, getDisciplineRecords(d.id)]))

  return `<div class="sm-root" id="sm-root">
    <section class="sm-hero" aria-labelledby="sm-title">
      <div class="sm-top">
        <button type="button" class="back" data-back>← Return to Library</button>
        <span class="sm-mono">STEM ECHELON / STEM UNIVERSE / VOL. 04</span>
      </div>
      <h1 id="sm-title" tabindex="-1">FOUR DISCIPLINES.<br>ONE DIRECTION.</h1>
      <p class="sm-sub">Explore science, technology, engineering and mathematics through ideas, questions, knowledge and meaningful work.</p>
      <nav class="sm-anchors" aria-label="Jump to discipline">
        ${DISCIPLINES.map((d) => `<button type="button" data-sm-jump="stem-${d.id}">${d.num} ${d.title}</button>`).join('')}
      </nav>
      ${renderInlineSectionBar(['science', 'technology', 'engineering', 'mathematics'], 'stem', 'STEM Universe')}
    </section>

    <div class="sm-sections">
      ${DISCIPLINES.map((d) => renderSection(d, bySection[d.id])).join('')}
    </div>

    <footer class="sm-foot">
      <div class="sm-foot-copy">
        <span class="sm-mono">CONTINUE EXPLORING</span>
        <p>See what students build and achieve, or reach out with a topic suggestion.</p>
      </div>
      <div class="sm-foot-actions">
        <button type="button" class="sm-btn sm-btn--prime" data-page="showcase">Projects &amp; Achievements ↗</button>
        <button type="button" class="sm-btn sm-btn--line" data-page="contact">Contact &amp; Feedback ↗</button>
        <button type="button" class="sm-btn sm-btn--line" data-to="library">Return to Library</button>
      </div>
    </footer>

    <dialog class="sm-modal" id="sm-modal" aria-modal="true" aria-labelledby="sm-modal-title"></dialog>
  </div>`
}

/* -------------------------------------------------------------------------- */
/*  Lifecycle                                                                 */
/* -------------------------------------------------------------------------- */

let cleanupFns = []

export function destroyStemUniverse() {
  const m = document.getElementById('sm-modal')
  if (m && m.open) {
    try {
      m.close()
    } catch {}
  }
  cleanupFns.forEach((fn) => {
    try {
      fn()
    } catch {}
  })
  cleanupFns = []
  document.body.classList.remove('on-stem')
}

export function mountStemUniverse(initialDiscipline = '') {
  destroyStemUniverse()
  const root = document.getElementById('sm-root')
  if (!root) return
  document.body.classList.add('on-stem')

  const modal = document.getElementById('sm-modal')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  const on = (el, evt, fn, opts) => {
    if (!el) return
    el.addEventListener(evt, fn, opts)
    cleanupFns.push(() => el.removeEventListener(evt, fn, opts))
  }

  // Index all published records across the four disciplines
  const recordMap = new Map()
  for (const d of DISCIPLINES) {
    for (const r of getDisciplineRecords(d.id)) {
      recordMap.set(`${d.id}:${r.id}`, r)
    }
  }

  // Subtle single-pass reveal on scroll (first section always immediately visible)
  if (!reduced && 'IntersectionObserver' in window) {
    const secs = [...root.querySelectorAll('.sm-sec')]
    secs.forEach((s, i) => {
      if (i > 0) s.classList.add('is-reveal')
    })
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-in')
            io.unobserve(e.target)
          }
        })
      },
      { threshold: 0.02 },
    )
    secs.forEach((s, i) => {
      if (i > 0) io.observe(s)
    })
    cleanupFns.push(() => io.disconnect())
  }

  // Section anchor jumps (updates hash cleanly without remounting)
  root.querySelectorAll('[data-sm-jump]').forEach((btn) => {
    on(btn, 'click', () => {
      const targetId = btn.dataset.smJump
      const disc = targetId.replace('stem-', '')
      history.replaceState(history.state, '', `#/stem/${disc}`)
      document.getElementById(targetId)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
    })
  })

  // Deep-link initial scroll (e.g. #/stem/technology)
  if (initialDiscipline && DISCIPLINES.some((d) => d.id === initialDiscipline)) {
    const t = setTimeout(() => {
      document.getElementById(`stem-${initialDiscipline}`)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
    }, 60)
    cleanupFns.push(() => clearTimeout(t))
  }

  // Unified editorial reader & question solver dialog
  let lastOpener = null
  const openItem = (key, opener) => {
    const item = recordMap.get(key)
    if (!item || !modal) return
    lastOpener = opener || document.activeElement
    const codeBlock = item.code
      ? `<pre class="sm-code"><code>${esc(item.code)}</code></pre><button type="button" class="sm-btn sm-btn--prime sm-btn--sm" id="sm-copy-btn">Copy Code</button>`
      : item.prompt
        ? `<pre class="sm-code"><code>${esc(item.prompt)}</code></pre><button type="button" class="sm-btn sm-btn--prime sm-btn--sm" id="sm-copy-btn">Copy Prompt</button>`
        : ''

    const qBlock =
      item.contentType === 'question'
        ? item.questionType === 'numerical'
          ? `<div class="sm-q-row"><input type="number" step="any" id="sm-q-num" placeholder="Enter value ${item.acceptedUnit ? '(' + esc(item.acceptedUnit) + ')' : ''}"><button type="button" class="sm-btn sm-btn--prime sm-btn--sm" id="sm-q-check">Check Answer</button><button type="button" class="sm-btn sm-btn--line sm-btn--sm" id="sm-q-reset">Reset</button></div>`
          : item.questionType === 'mcq' && item.options.length
            ? `<div class="sm-q-opts">${item.options.map((o, i) => `<label><input type="radio" name="sm-mcq" value="${i}"> <span>${esc(o)}</span></label>`).join('')}<div class="sm-q-row"><button type="button" class="sm-btn sm-btn--prime sm-btn--sm" id="sm-q-check">Check Answer</button><button type="button" class="sm-btn sm-btn--line sm-btn--sm" id="sm-q-reset">Reset</button></div></div>`
            : `<textarea rows="4" id="sm-q-text" placeholder="Draft your explanation (compare with the published solution below)."></textarea>`
        : ''

    modal.innerHTML = `<div class="sm-m-bar">
        <span class="sm-mono" id="sm-modal-title">${esc(item.section.toUpperCase())}${item.topic ? ` · ${esc(item.topic.toUpperCase())}` : ''}</span>
        <button type="button" class="sm-btn sm-btn--line sm-btn--sm" data-sm-close>Close ×</button>
      </div>
      ${item.coverUrl ? `<div class="sm-m-photo"><img src="${esc(item.coverUrl)}" alt="${esc(item.title)}"></div>` : ''}
      <div class="sm-m-body">
        <h2>${esc(item.title)}</h2>
        ${item.formula ? `<div class="sm-formula-box"><code>${esc(item.formula)}</code></div>` : ''}
        ${item.question ? `<p class="sm-m-text">${esc(item.question)}</p>` : ''}
        ${item.body ? `<p class="sm-m-text">${esc(item.body)}</p>` : ''}
        ${codeBlock}
        ${qBlock}
        <p id="sm-q-fb" class="sm-mono" role="status"></p>
        ${item.hint ? `<details class="sm-fold"><summary>Show Hint</summary><p>${esc(item.hint)}</p></details>` : ''}
        ${item.explanation ? `<details class="sm-fold"><summary>Published Explanation</summary><p>${esc(item.explanation)}</p></details>` : ''}
        <div class="sm-q-row">
          ${item.sourceUrl ? `<a class="sm-btn sm-btn--prime sm-btn--sm" href="${esc(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">Open Reference ↗</a>` : ''}
          ${item.fileUrl ? `<a class="sm-btn sm-btn--line sm-btn--sm" href="${esc(item.fileUrl)}" target="_blank" rel="noopener noreferrer">${esc(item.fileLabel)} ↓</a>` : ''}
          ${item.relatedProjectId ? `<button type="button" class="sm-btn sm-btn--line sm-btn--sm" data-page="showcase/projects">Related Project ↗</button>` : ''}
          ${item.relatedEventId ? `<button type="button" class="sm-btn sm-btn--line sm-btn--sm" data-page="events">Related Event ↗</button>` : ''}
        </div>
      </div>`

    if (!modal.open) modal.showModal()

    modal.querySelector('#sm-copy-btn')?.addEventListener('click', (e) => {
      navigator.clipboard?.writeText(item.code || item.prompt).catch(() => {})
      e.target.textContent = 'Copied ✓'
      setTimeout(() => (e.target.textContent = item.code ? 'Copy Code' : 'Copy Prompt'), 1400)
    })

    const fb = modal.querySelector('#sm-q-fb')
    modal.querySelector('#sm-q-check')?.addEventListener('click', () => {
      if (!fb) return
      if (item.questionType === 'numerical') {
        const res = checkNumericalAnswer(modal.querySelector('#sm-q-num')?.value, item.correctAnswer, item.acceptedTolerance)
        fb.textContent = !res.valid ? 'Enter a valid number.' : res.correct ? 'Correct within tolerance.' : 'Not quite — check units or review the hint.'
      } else if (item.questionType === 'mcq') {
        const sel = modal.querySelector('input[name="sm-mcq"]:checked')
        fb.textContent = !sel ? 'Select an option first.' : Number(sel.value) === Number(item.correctAnswer) ? 'Correct.' : 'Incorrect — review the explanation.'
      }
    })
    modal.querySelector('#sm-q-reset')?.addEventListener('click', () => {
      const nEl = modal.querySelector('#sm-q-num')
      if (nEl) nEl.value = ''
      modal.querySelectorAll('input[name="sm-mcq"]').forEach((r) => (r.checked = false))
      if (fb) fb.textContent = ''
    })
  }

  on(modal, 'close', () => lastOpener?.focus?.({ preventScroll: true }))
  on(modal, 'click', (e) => {
    if (e.target === modal || e.target.closest('[data-sm-close]')) modal.close()
  })

  on(root, 'click', (e) => {
    if (e.target.closest('#sm-modal')) return
    const btn = e.target.closest('[data-sm-open]')
    if (btn) openItem(btn.dataset.smOpen, btn)
  })
}
