import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import * as cloud from './cloud'
import { esc, url } from './content'
import { num } from './data'
import { renderInlineSectionBar } from './inlineEditor'

const pi = Math.PI,
  tau = pi * 2,
  clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b)),
  smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b)

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const MONTH_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

// ── Timezone-aware calendar utilities (defaults to Asia/Kolkata) ────────────

export function getEventTimezone() {
  const tz = typeof window !== 'undefined' ? window.ECHELON_CONFIG?.timezone : undefined
  if (tz) {
    try {
      new Intl.DateTimeFormat('en-GB', { timeZone: tz })
      return tz
    } catch {}
  }
  return 'Asia/Kolkata'
}

export function getDatePartsInTZ(dateObj, tz = getEventTimezone()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(dateObj)
  const map = {}
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = Number(p.value)
  }
  return {
    year: map.year,
    month: map.month - 1, // 0..11
    day: map.day, // 1..31
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  }
}

export function daysInMonth(year, month0) {
  return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate()
}

export function dayKeyFromParts(y, m0, d) {
  return `${y}-${num(m0 + 1)}-${num(d)}`
}

const getEvents = (tz) =>
  (cloud.store.records || [])
    .filter((r) => r.section === 'events')
    .map((r) => {
      const ts = r.date ? Date.parse(r.date) : NaN
      const valid = Number.isFinite(ts)
      const parts = valid ? getDatePartsInTZ(new Date(ts), tz) : null
      return {
        ...r,
        _ts: valid ? ts : null,
        _parts: parts,
        _dayKey: parts ? dayKeyFromParts(parts.year, parts.month, parts.day) : '',
      }
    })

const fmtDate = (ts, tz, opts = { dateStyle: 'medium', timeStyle: 'short' }) =>
  ts != null ? new Date(ts).toLocaleString('en-GB', { ...opts, timeZone: tz }) : 'Date TBA'

const fmtDay = (ts, tz) =>
  ts != null
    ? new Date(ts).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: tz,
      })
    : 'TBA'

const countdownText = (ts) => {
  if (ts == null) return ''
  const s = Math.floor((ts - Date.now()) / 1000)
  if (s < 0) return 'Completed'
  const d = Math.floor(s / 86400),
    h = Math.floor(s / 3600) % 24,
    m = Math.floor(s / 60) % 60,
    sec = s % 60
  return `${d}d ${num(h)}h ${num(m)}m ${num(sec)}s remaining`
}

const EV_THEMES = {
  light: {
    hemiSky: 0xf6f4ef,
    hemiGround: 0xcbc6ba,
    hemiInt: 1.5,
    keyColor: 0xfffdf8,
    keyInt: 2.3,
    rimColor: 0xe6e2d8,
    rimInt: 1.4,
    fillColor: 0x8e918a,
    fillInt: 0.72,
    exposure: 1.02,
    metalDark: 0x3b3e3a,
    metalRim: 0xd0ccc2,
    metalBase: 0x262926,
    metalGear: 0x8e918a,
    railMat: 0x6b6f67,
    accent: 0xb3412a,
    fog: 0xf6f4ef,
    plateBg: '#ffffff',
    plateBg2: '#e6e2d8',
    plateInk: '#181a18',
    plateSub: '#62665f',
    plateAccent: '#b3412a',
    plateRule: '#181a1828',
    segBg: '#ebe7de',
    segSelected: '#b3412a',
    segSelectedInk: '#f6f4ef',
    segToday: '#181a18',
  },
  dark: {
    hemiSky: 0xf4f2ec,
    hemiGround: 0x1a1d1a,
    hemiInt: 1.05,
    keyColor: 0xf7f4ec,
    keyInt: 2.25,
    rimColor: 0xd5d2c8,
    rimInt: 2.05,
    fillColor: 0x62665f,
    fillInt: 0.85,
    exposure: 1.04,
    metalDark: 0x242724,
    metalRim: 0xb9b6ad,
    metalBase: 0x151715,
    metalGear: 0x5c6059,
    railMat: 0x80847b,
    accent: 0xf29b73,
    fog: 0x111311,
    plateBg: '#1b1e1b',
    plateBg2: '#30342e',
    plateInk: '#f4f2ec',
    plateSub: '#b0b2a8',
    plateAccent: '#f29b73',
    plateRule: '#f4f2ec28',
    segBg: '#232622',
    segSelected: '#f29b73',
    segSelectedInk: '#111311',
    segToday: '#f4f2ec',
  },
}

const currentTheme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

// ── Markup Generator for #/events ───────────────────────────────────────────

export function renderEventsHTML() {
  const tz = getEventTimezone()
  const today = getDatePartsInTZ(new Date(), tz)
  const allEvents = getEvents(tz)
  const now = Date.now()
  const upcoming = allEvents.filter((e) => e._ts != null && e._ts > now).sort((a, b) => a._ts - b._ts)
  const past = allEvents.filter((e) => e._ts != null && e._ts <= now).sort((a, b) => b._ts - a._ts)
  const undated = allEvents.filter((e) => e._ts == null)
  const next = upcoming[0] || null
  const categories = [...new Set(allEvents.map((e) => e.category).filter(Boolean))].sort()
  const years = [...new Set(past.map((e) => e._parts.year))].sort((a, b) => b - a)

  const timelineItems = [...upcoming, ...undated]

  const monthCount = allEvents.filter(
    (e) => e._parts && e._parts.year === today.year && e._parts.month === today.month,
  ).length

  const heroInner = next
    ? `
      <div class="ev-term-header">
        <span class="ev-kicker"><i></i>EVENT TERMINAL · NEXT UPCOMING</span>
        <span class="ev-term-count">${monthCount} in ${esc(MONTHS[today.month])} ${today.year}</span>
      </div>
      <h2 class="ev-hero-title">${esc(next.title)}</h2>
      <div class="ev-hero-meta">
        <span>${esc(fmtDate(next._ts, tz))}</span>
        ${next.category ? `<span class="ev-pill">${esc(next.category)}</span>` : ''}
        ${next.location ? `<span>${esc(next.location)}</span>` : ''}
      </div>
      <div class="ev-countdown" data-ev-clock="${next._ts}">${esc(countdownText(next._ts))}</div>
      <div class="ev-actions">
        <button class="prime" data-ev-open="${esc(next.id)}">View Details →</button>
        ${url(next.link) ? `<a class="line" target="_blank" rel="noopener noreferrer" href="${url(next.link)}">Register ↗</a>` : ''}
      </div>
    `
    : `
      <div class="ev-term-header">
        <span class="ev-kicker"><i></i>EVENT TERMINAL</span>
        <span class="ev-term-count" id="ev-term-count">${esc(MONTH_FULL[today.month])} ${today.year} · ${monthCount} event${monthCount === 1 ? '' : 's'}</span>
      </div>
      <h2 class="ev-hero-title">No upcoming events announced.</h2>
      <p class="ev-hero-empty">
        Interact with the Annual Event Clock on the right or the controls below to inspect any month, year, or date.
      </p>
      <div class="ev-actions">
        <a class="prime" href="#ev-calendar" data-ev-jump="ev-calendar">Explore Calendar</a>
        <a class="line" href="#ev-archive" data-ev-jump="ev-archive">Past Events</a>
        <button class="line" data-page="contact">Suggest an Event</button>
      </div>
    `

  const trackCards = timelineItems.length
    ? timelineItems
        .map(
          (ev, i) => `
      <article class="ev-station-card" data-ev-index="${i}" data-ev-id="${esc(ev.id)}" data-ev-cat="${esc(ev.category || '')}" tabindex="0" role="listitem">
        <div class="ev-station-head">
          <span class="ev-station-num">${num(i + 1)}</span>
          <span class="ev-station-cat">${esc(ev.category || (ev._ts != null ? 'Upcoming' : 'Scheduled'))}</span>
        </div>
        <h3>${esc(ev.title)}</h3>
        <div class="ev-station-date">${esc(ev._ts != null ? fmtDate(ev._ts, tz) : 'Date TBA')}</div>
        ${ev._ts != null && ev._ts > now ? `<div class="ev-station-clock" data-ev-clock="${ev._ts}">${esc(countdownText(ev._ts))}</div>` : ''}
        ${ev.body ? `<p class="ev-station-desc">${esc(ev.body.length > 180 ? ev.body.slice(0, 178) + '…' : ev.body)}</p>` : ''}
        <div class="ev-station-actions">
          <button class="line" data-ev-open="${esc(ev.id)}">View details →</button>
          ${url(ev.link) ? `<a class="ev-text-link" target="_blank" rel="noopener noreferrer" href="${url(ev.link)}">Registration ↗</a>` : ''}
        </div>
      </article>`,
        )
        .join('')
    : `
      <div class="ev-empty-rail">
        <span class="ev-kicker"><i></i>TIMELINE READY</span>
        <h3>Awaiting verified upcoming schedule</h3>
        <p>Events published through Admin Studio will automatically mount as physical stations along the rail track with live countdowns and registration links.</p>
        <div class="ev-actions">
          <button class="line" data-page="admin">Open Admin Studio ↗</button>
          <button class="line" data-page="contact">Suggest an activity</button>
        </div>
      </div>`

  const archiveRows = past.length
    ? past
        .map(
          (ev, i) => `
      <article class="ev-archive-row" data-ev-arch-cat="${esc(ev.category || '')}" data-ev-arch-year="${ev._parts.year}" data-ev-arch-q="${esc((ev.title + ' ' + (ev.body || '') + ' ' + (ev.category || '') + ' ' + (ev.result || '')).toLowerCase())}">
        <button class="ev-archive-btn" data-ev-open="${esc(ev.id)}">
          <span class="ev-arch-num">${num(i + 1)}</span>
          <span class="ev-arch-body">
            <span class="ev-arch-meta">${esc([ev.category, fmtDay(ev._ts, tz)].filter(Boolean).join('  ·  '))}</span>
            <strong>${esc(ev.title)}</strong>
            ${ev.result ? `<span class="ev-arch-result">Results: ${esc(ev.result)}</span>` : ''}
          </span>
          <span class="ev-arch-arrow" aria-hidden="true">↗</span>
        </button>
      </article>`,
        )
        .join('')
    : `<p class="ev-muted-note">No completed events have been recorded in the archive yet.</p>`

  return `
  <div class="ev-engine" id="ev-engine">
    <div id="ev-scroll-bar" aria-hidden="true"></div>

    <header class="ev-subnav">
      <div class="ev-subnav-left">
        <button class="back" data-back>← Return</button>
        <small>Lab station 01 / Annual Event Clock</small>
      </div>
      <div class="ev-subnav-links">
        <a href="#ev-timeline" data-ev-jump="ev-timeline">Timeline</a>
        <a href="#ev-archive" data-ev-jump="ev-archive">Archive</a>
        <a href="#ev-calendar" data-ev-jump="ev-calendar">Calendar</a>
      </div>
    </header>
    ${renderInlineSectionBar(['events'], 'events', 'Events & Annual Event Clock')}

    <section class="ev-stage-wrap" id="ev-top">
      <div class="ev-content-col">
        <div class="ev-hero-panel" id="ev-hero-panel">
          <h1 class="ev-page-title" tabindex="-1">The Echelon<br/><em>Event Engine</em></h1>
          <div class="ev-hero-card ev-terminal" id="ev-terminal">${heroInner}</div>

          <!-- Accessible Annual Event Clock Controls (synced 1:1 with 3D dial & calendar) -->
          <div class="ev-clock-panel" id="ev-clock-panel" aria-label="Annual Event Clock controls">
            <div class="ev-clock-cue">Select month, year, or date — synced with the 3D clock</div>
            <div class="ev-clock-top">
              <div class="ev-year-control">
                <button type="button" class="ev-icon-btn" id="ev-year-prev" aria-label="Previous year">←</button>
                <button type="button" class="ev-year-btn" id="ev-year-btn" aria-expanded="false" aria-controls="ev-year-popover">
                  <span id="ev-year-val">${today.year}</span>
                </button>
                <button type="button" class="ev-icon-btn" id="ev-year-next" aria-label="Next year">→</button>
                <div class="ev-year-popover" id="ev-year-popover" hidden role="dialog" aria-label="Select year">
                  <label for="ev-year-select">Jump to year</label>
                  <select id="ev-year-select"></select>
                </div>
              </div>
              <div class="ev-clock-badges">
                <span class="ev-status-tag" id="ev-date-badge">TODAY</span>
                <button type="button" class="ev-cal-today" id="ev-clock-today">Today</button>
              </div>
            </div>

            <div class="ev-month-grid" id="ev-month-grid" role="group" aria-label="Select month">
              ${MONTHS.map(
                (m, i) =>
                  `<button type="button" class="ev-month-btn" data-ev-month="${i}" aria-pressed="${i === today.month}" aria-label="${MONTH_FULL[i]}">${m}</button>`,
              ).join('')}
            </div>

            <div class="ev-day-row">
              <label for="ev-day-slider" class="ev-day-label">
                <span>Day indicator</span>
                <strong id="ev-day-readout">Day ${today.day} / ${daysInMonth(today.year, today.month)}</strong>
              </label>
              <input type="range" id="ev-day-slider" min="1" max="${daysInMonth(today.year, today.month)}" value="${today.day}" aria-label="Select day of month" />
            </div>

            <div class="ev-clock-feedback" id="ev-clock-feedback" aria-live="polite"></div>
            <div class="ev-selection-results" id="ev-selection-results" aria-live="polite"></div>
          </div>
        </div>

        <div class="ev-timeline-flow" id="ev-timeline">
          <div class="ev-flow-head">
            <span class="ev-kicker"><i></i>01 / KINETIC TIMELINE</span>
            <h2>Upcoming schedule</h2>
            <p>Scroll to advance along the chronological rail. Select any station or carriage to inspect full details, links, and status.</p>
          </div>
          <div class="ev-station-list" role="list" aria-label="Upcoming events timeline">
            ${trackCards}
          </div>
        </div>
      </div>

      <div class="ev-visual-col" aria-label="Interactive 3D Annual Event Clock">
        <div class="ev-stage-sticky">
          <canvas id="ev-canvas" aria-label="3D Annual Event Clock — click a month segment, day ring, center year, or real event carriage"></canvas>
          <div class="ev-hover-tip" id="ev-hover-tip" hidden aria-hidden="true"></div>
          <div class="ev-stage-hud">
            <span id="ev-hud-label">ANNUAL CLOCK · ${esc(MONTHS[today.month])} ${today.day}, ${today.year}</span>
            <div class="ev-hud-bar"><i id="ev-track-progress"></i></div>
          </div>
        </div>
      </div>
    </section>

    <section class="ev-section" id="ev-archive">
      <div class="ev-section-head">
        <div>
          <span class="ev-kicker"><i></i>02 / PAST EVENTS</span>
          <h2>Archive &amp; outcomes</h2>
        </div>
        <div class="ev-filters">
          <input type="search" id="ev-arch-search" placeholder="Search archive…" aria-label="Search past events" />
          <select id="ev-arch-year" aria-label="Filter by year">
            <option value="">All years</option>
            ${years.map((y) => `<option value="${y}">${y}</option>`).join('')}
          </select>
          <select id="ev-arch-cat" aria-label="Filter archive by category">
            <option value="">All categories</option>
            ${categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="ev-archive-list" id="ev-archive-list">
        ${archiveRows}
      </div>
      <p class="ev-muted-note" id="ev-arch-blank" hidden>No archived events match those filters.</p>
    </section>

    <section class="ev-section" id="ev-calendar">
      <div class="ev-section-head">
        <div>
          <span class="ev-kicker"><i></i>03 / CLUB CALENDAR</span>
          <h2>Browse by month</h2>
        </div>
        <div class="ev-filters">
          <select id="ev-cal-cat" aria-label="Filter calendar by category">
            <option value="">All categories</option>
            ${categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="ev-calendar-shell">
        <div class="ev-cal-bar">
          <button class="line" id="ev-cal-prev" aria-label="Previous month">←</button>
          <div class="ev-cal-title">
            <strong id="ev-cal-month"></strong>
            <button class="ev-cal-today" id="ev-cal-today">Today</button>
          </div>
          <button class="line" id="ev-cal-next" aria-label="Next month">→</button>
        </div>
        <div class="ev-cal-legend">
          <span><i class="ev-dot upcoming"></i> Upcoming</span>
          <span><i class="ev-dot past"></i> Past</span>
        </div>
        <div class="ev-cal-grid" id="ev-cal-grid" role="grid" aria-label="Monthly event calendar"></div>
        <div class="ev-cal-day-panel" id="ev-cal-day-panel">
          <span class="ev-kicker"><i></i>SELECTED DATE</span>
          <div id="ev-cal-day-list"><p class="ev-muted-note">Select a date or use the Annual Clock to view scheduled events.</p></div>
        </div>
      </div>

      <div class="ev-footer-actions">
        <button class="line" data-page="stem">STEM Universe ↗</button>
        <button class="line" data-page="contact">Propose an event ↗</button>
        <button class="line" data-back>← Return to lab</button>
      </div>
    </section>

    <dialog id="ev-detail" class="ev-detail-dialog" aria-labelledby="ev-detail-title">
      <div class="ev-detail-head">
        <span class="ev-kicker" id="ev-detail-status"><i></i>EVENT</span>
        <button class="line" id="ev-detail-close" aria-label="Return to timeline">← Return to timeline</button>
      </div>
      <div id="ev-detail-body"></div>
    </dialog>
  </div>`
}

// ── Procedural Canvas Textures for 3D Clock & Rail Stations ─────────────────

function makeTex(w, h, paint) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'), w, h)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function paintStationPlate(ctx, w, h, pal, idx, title, dateLabel, catLabel, isPlaceholder, isHighlighted) {
  ctx.clearRect(0, 0, w, h)
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, pal.plateBg)
  g.addColorStop(1, pal.plateBg2)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  ctx.strokeStyle = isHighlighted ? pal.plateAccent : pal.plateRule
  ctx.lineWidth = isHighlighted ? 6 : 3
  ctx.strokeRect(18, 18, w - 36, h - 36)

  ctx.fillStyle = isPlaceholder ? pal.plateSub : pal.plateAccent
  ctx.fillRect(32, 34, 42, 4)

  ctx.textBaseline = 'middle'
  ctx.fillStyle = pal.plateSub
  ctx.font = '500 20px "Google Sans Code", monospace'
  ctx.textAlign = 'left'
  ctx.fillText(
    `STN ${num(idx + 1)}  /  ${(catLabel || (isPlaceholder ? 'OPEN SLOT' : 'EVENT')).toUpperCase().slice(0, 18)}`,
    32,
    66,
  )

  ctx.fillStyle = pal.plateInk
  ctx.font = '600 40px "Google Sans", Arial, sans-serif'
  const words = String(title || 'Untitled Event').split(' ')
  const lines = []
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (test.length > 18 && line) {
      lines.push(line)
      line = word
    } else line = test
    if (lines.length === 2) break
  }
  if (line && lines.length < 3) lines.push(line)
  lines.forEach((ln, li) => ctx.fillText(ln, 32, 165 + li * 52))

  ctx.fillStyle = pal.plateRule
  ctx.fillRect(32, h - 86, w - 64, 2)

  ctx.fillStyle = isPlaceholder ? pal.plateSub : pal.plateAccent
  ctx.font = '500 20px "Google Sans Code", monospace'
  ctx.fillText(dateLabel || 'DATE TBA', 32, h - 52)

  ctx.textAlign = 'right'
  ctx.fillStyle = pal.plateSub
  ctx.fillText(isPlaceholder ? '—' : 'INSPECT ↗', w - 32, h - 52)
}

function paintAnnualDialBase(c, w, h, pal, state) {
  const cx = w / 2,
    cy = h / 2
  c.clearRect(0, 0, w, h)

  // Matte precision face background
  c.fillStyle = pal.plateBg
  c.beginPath()
  c.arc(cx, cy, w * 0.49, 0, tau)
  c.fill()

  // Outer month ring guide
  c.strokeStyle = pal.plateRule
  c.lineWidth = 2
  c.beginPath()
  c.arc(cx, cy, w * 0.47, 0, tau)
  c.stroke()
  c.beginPath()
  c.arc(cx, cy, w * 0.34, 0, tau)
  c.stroke()

  // Month segment dividers & labels (12 sectors, JAN at 12 o'clock clockwise)
  const segAngle = tau / 12
  for (let m = 0; m < 12; m++) {
    const startA = (m / 12) * tau - pi / 2 - segAngle / 2
    const endA = startA + segAngle
    const isSel = m === state.selMonth
    const isTodayM = m === state.today.month && state.selYear === state.today.year
    const hasEv = state.monthsWithEvents.has(m)

    if (isSel || isTodayM) {
      c.fillStyle = isSel ? pal.segSelected : pal.segBg
      c.beginPath()
      c.arc(cx, cy, w * 0.468, startA + 0.015, endA - 0.015)
      c.arc(cx, cy, w * 0.343, endA - 0.015, startA + 0.015, true)
      c.closePath()
      c.fill()
    }

    // Radial sector divider
    c.strokeStyle = pal.plateRule
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(cx + Math.cos(startA) * (w * 0.34), cy + Math.sin(startA) * (w * 0.34))
    c.lineTo(cx + Math.cos(startA) * (w * 0.47), cy + Math.sin(startA) * (w * 0.47))
    c.stroke()

    const midA = (m / 12) * tau - pi / 2
    const tx = cx + Math.cos(midA) * (w * 0.405)
    const ty = cy + Math.sin(midA) * (w * 0.405)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = isSel ? pal.segSelectedInk : pal.plateInk
    c.font = '600 26px "Google Sans Code", monospace'
    c.fillText(MONTHS[m], tx, ty)

    if (hasEv) {
      c.fillStyle = isSel ? pal.segSelectedInk : pal.plateAccent
      c.beginPath()
      c.arc(cx + Math.cos(midA) * (w * 0.362), cy + Math.sin(midA) * (w * 0.362), 5, 0, tau)
      c.fill()
    }
  }

  // Secondary Day Ring ticks (reflects exact month length including leap-year Feb + event markers)
  const dim = daysInMonth(state.selYear, state.selMonth)
  c.strokeStyle = pal.plateRule
  c.lineWidth = 2
  c.beginPath()
  c.arc(cx, cy, w * 0.29, 0, tau)
  c.stroke()
  for (let d = 1; d <= dim; d++) {
    const a = ((d - 1) / dim) * tau - pi / 2
    const isSelD = d === state.selDay
    const hasDayEv = state.daysWithEvents?.has(d)
    const major = d === 1 || d % 5 === 0 || d === dim
    const r0 = major ? w * 0.246 : w * 0.264
    const r1 = w * 0.29
    c.strokeStyle = isSelD ? pal.plateAccent : major ? pal.plateInk : pal.plateSub
    c.lineWidth = isSelD ? 5 : major ? 2.5 : 1.5
    c.beginPath()
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
    c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
    c.stroke()

    if (hasDayEv) {
      c.fillStyle = isSelD ? pal.plateInk : pal.plateAccent
      c.beginPath()
      c.arc(cx + Math.cos(a) * (w * 0.232), cy + Math.sin(a) * (w * 0.232), 4.2, 0, tau)
      c.fill()
    }
  }

  // Subtle day progress arc
  const progEnd = ((state.selDay - 1) / Math.max(1, dim)) * tau - pi / 2
  c.strokeStyle = pal.plateAccent
  c.lineWidth = 5
  c.beginPath()
  c.arc(cx, cy, w * 0.312, -pi / 2, progEnd + 0.001)
  c.stroke()

  // Center year plate
  c.fillStyle = pal.plateBg2
  c.beginPath()
  c.arc(cx, cy, w * 0.21, 0, tau)
  c.fill()
  c.strokeStyle = pal.plateRule
  c.lineWidth = 2
  c.stroke()

  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = pal.plateSub
  c.font = '500 18px "Google Sans Code", monospace'
  c.fillText(`${MONTHS[state.selMonth]} · ${num(state.selDay)}/${dim}`, cx, cy - 42)

  c.fillStyle = pal.plateInk
  c.font = '600 66px "Google Sans", Arial, sans-serif'
  c.fillText(String(state.selYear), cx, cy + 8)

  c.fillStyle = pal.plateAccent
  c.font = '500 14px "Google Sans Code", monospace'
  const isToday =
    state.selYear === state.today.year &&
    state.selMonth === state.today.month &&
    state.selDay === state.today.day
  c.fillText(isToday ? 'TODAY' : 'VIEWING', cx, cy + 56)
}

function makeGear(radius, teeth, depth, mat) {
  const g = new T.Group()
  const rim = new T.Mesh(new T.CylinderGeometry(radius * 0.88, radius * 0.88, depth, 32), mat)
  rim.rotation.x = pi / 2
  g.add(rim)
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * tau
    const tooth = new T.Mesh(new T.BoxGeometry(radius * 0.14, radius * 0.24, depth * 0.9), mat)
    tooth.position.set(Math.cos(a) * radius * 0.94, Math.sin(a) * radius * 0.94, 0)
    tooth.rotation.z = a - pi / 2
    g.add(tooth)
  }
  return g
}

// ── 3D Annual Event Clock & Kinetic Rail Builder ────────────────────────────

function buildEngine3D(canvas, timelineEvents, initialState, tz, callbacks) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping

  const scene = new T.Scene()
  const cam = new T.PerspectiveCamera(34, 1, 0.1, 140)
  const pm = new T.PMREMGenerator(renderer)
  const env = new RoomEnvironment(renderer)
  const envRT = pm.fromScene(env, 0.04)
  scene.environment = envRT.texture
  env.dispose()
  pm.dispose()

  const hemi = new T.HemisphereLight(0xf4f2ec, 0x1a1d1a, 1.1)
  scene.add(hemi)
  const key = new T.DirectionalLight(0xf7f4ec, 2.2)
  key.position.set(6, 9, 7)
  scene.add(key)
  const rim = new T.DirectionalLight(0xd5d2c8, 1.9)
  rim.position.set(-7, 3, -6)
  scene.add(rim)
  const fill = new T.DirectionalLight(0x62665f, 0.8)
  fill.position.set(-3, -2, 6)
  scene.add(fill)

  const matDark = new T.MeshStandardMaterial({ metalness: 0.58, roughness: 0.34 })
  const matRim = new T.MeshStandardMaterial({ metalness: 0.86, roughness: 0.28 })
  const matBase = new T.MeshStandardMaterial({ metalness: 0.34, roughness: 0.54 })
  const matGear = new T.MeshStandardMaterial({ metalness: 0.72, roughness: 0.32 })
  const matRail = new T.MeshStandardMaterial({ metalness: 0.78, roughness: 0.28 })
  const matAccent = new T.MeshStandardMaterial({ metalness: 0.36, roughness: 0.34 })

  // ── Physical Mechanical Annual Event Clock ──────────────────────────────
  const dialGroup = new T.Group()
  dialGroup.position.set(0, 0.18, 0)
  scene.add(dialGroup)

  let clockState = { ...initialState }
  const dialMap = makeTex(768, 768, (c, w, h) =>
    paintAnnualDialBase(c, w, h, EV_THEMES[currentTheme()], clockState),
  )
  const dialFace = new T.Mesh(
    new T.CircleGeometry(1.94, 96),
    new T.MeshStandardMaterial({ map: dialMap, roughness: 0.52, metalness: 0.08 }),
  )
  dialFace.position.z = 0.08
  dialGroup.add(dialFace)

  // Invisible precision raycast targets for all 12 month segments + center year hub
  const hitables = []
  const segArc = tau / 12
  for (let m = 0; m < 12; m++) {
    // Circle angle: 0 at +X, counterclockwise. JAN (m=0) is at 12 o'clock (+Y = pi/2).
    const thetaStart = pi / 2 - (m + 0.5) * segArc
    const segGeo = new T.RingGeometry(1.32, 1.9, 12, 1, thetaStart, segArc)
    const segMat = new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    const segMesh = new T.Mesh(segGeo, segMat)
    segMesh.position.z = 0.1
    segMesh.userData = { kind: 'month', month: m }
    dialGroup.add(segMesh)
    hitables.push(segMesh)
  }
  // Clickable 3D Day Ring hit target (maps polar angle directly to day 1..daysInMonth)
  const dayRingHit = new T.Mesh(
    new T.RingGeometry(0.84, 1.28, 48),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  )
  dayRingHit.position.z = 0.105
  dayRingHit.userData = { kind: 'day' }
  dialGroup.add(dayRingHit)
  hitables.push(dayRingHit)

  const yearHit = new T.Mesh(
    new T.CircleGeometry(0.8, 36),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  )
  yearHit.position.z = 0.115
  yearHit.userData = { kind: 'year' }
  dialGroup.add(yearHit)
  hitables.push(yearHit)

  // Outer machined bezel & precision ticks
  const bezel = new T.Mesh(new T.TorusGeometry(2.02, 0.12, 18, 96), matRim)
  dialGroup.add(bezel)
  const innerRing = new T.Mesh(new T.TorusGeometry(1.32, 0.025, 12, 80), matDark)
  innerRing.position.z = 0.095
  dialGroup.add(innerRing)
  const backDrum = new T.Mesh(new T.CylinderGeometry(2.06, 2.06, 0.36, 72), matDark)
  backDrum.rotation.x = pi / 2
  backDrum.position.z = -0.15
  dialGroup.add(backDrum)

  // Background machined counter-rotating gears
  const gearA = makeGear(0.76, 18, 0.09, matGear)
  gearA.position.set(-0.62, 0.5, -0.38)
  dialGroup.add(gearA)
  const gearB = makeGear(0.54, 14, 0.09, matGear)
  gearB.position.set(0.56, -0.46, -0.38)
  dialGroup.add(gearB)

  // 36 structural perimeter teeth
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * tau
    const tooth = new T.Mesh(
      new T.BoxGeometry(i % 3 === 0 ? 0.06 : 0.03, i % 3 === 0 ? 0.22 : 0.12, 0.18),
      i % 3 === 0 ? matRim : matDark,
    )
    tooth.position.set(Math.cos(a) * 2.2, Math.sin(a) * 2.2, -0.02)
    tooth.rotation.z = a - pi / 2
    dialGroup.add(tooth)
  }

  // Primary physical MONTH indicator hand (smoothly tracks selected month)
  const monthHandGroup = new T.Group()
  monthHandGroup.position.z = 0.145
  dialGroup.add(monthHandGroup)
  const monthTip = new T.Mesh(new RoundedBoxGeometry(0.068, 0.42, 0.048, 2, 0.012), matAccent)
  monthTip.position.y = 1.62
  monthHandGroup.add(monthTip)
  const monthPointerStem = new T.Mesh(new T.BoxGeometry(0.024, 0.34, 0.025), matDark)
  monthPointerStem.position.y = 1.32
  monthHandGroup.add(monthPointerStem)

  // Secondary physical DAY indicator hand (points to day / daysInMonth)
  const dayHandGroup = new T.Group()
  dayHandGroup.position.z = 0.135
  dialGroup.add(dayHandGroup)
  const dayMarker = new T.Mesh(new RoundedBoxGeometry(0.044, 0.22, 0.04, 2, 0.01), matRim)
  dayMarker.position.y = 1.07
  dayHandGroup.add(dayMarker)

  // Structural support yoke + plinth + rear rail junction bracket
  const standLeft = new T.Mesh(new RoundedBoxGeometry(0.18, 2.52, 0.36, 2, 0.03), matDark)
  standLeft.position.set(-2.34, -1.06, -0.1)
  dialGroup.add(standLeft)
  const standRight = standLeft.clone()
  standRight.position.x = 2.34
  dialGroup.add(standRight)
  const plinth = new T.Mesh(new RoundedBoxGeometry(5.3, 0.28, 1.3, 2, 0.04), matBase)
  plinth.position.set(0, -2.35, -0.1)
  dialGroup.add(plinth)
  const junction = new T.Mesh(new RoundedBoxGeometry(2.75, 0.22, 1.15, 2, 0.03), matDark)
  junction.position.set(0, -2.32, -1.15)
  dialGroup.add(junction)

  // ── Curved Mechanical Twin-Rail Event Track (real event carriages only!) ─
  const hasRealEvents = timelineEvents.length > 0
  const count = timelineEvents.length
  const curvePts = [
    new T.Vector3(0, -2.14, -1.4),
    new T.Vector3(0.28, -2.14, -6.2),
    new T.Vector3(-0.22, -2.14, -12.0),
  ]
  if (hasRealEvents) {
    for (let i = 0; i < count; i++) {
      const z = -15.8 - i * 6.0
      const x = Math.sin(i * 0.85) * 1.15
      curvePts.push(new T.Vector3(x, -2.14, z))
    }
    const trackLen = curvePts[curvePts.length - 1].z
    curvePts.push(new T.Vector3(0, -2.14, trackLen - 5.2))
  } else {
    // Compact architectural rail extension when no events exist — no fake stations!
    curvePts.push(new T.Vector3(0, -2.14, -17.5))
  }

  const curve = new T.CatmullRomCurve3(curvePts)
  const trackGroup = new T.Group()
  scene.add(trackGroup)

  for (const offset of [-1.15, 1.15]) {
    const pts = curve.getPoints(100).map((p) => p.clone().add(new T.Vector3(offset, 0, 0)))
    trackGroup.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 100, 0.065, 10, false), matRail))
  }

  const sleeperGeo = new RoundedBoxGeometry(2.7, 0.1, 0.24, 2, 0.02)
  const sleepers = hasRealEvents ? Math.max(24, count * 6) : 14
  for (let i = 0; i <= sleepers; i++) {
    const u = i / sleepers
    const pt = curve.getPointAt(u)
    const tan = curve.getTangentAt(u)
    const sl = new T.Mesh(sleeperGeo, matDark)
    sl.position.set(pt.x, pt.y - 0.09, pt.z)
    sl.lookAt(pt.clone().add(tan))
    trackGroup.add(sl)
  }

  const stationMeshes = []
  timelineEvents.forEach((ev, i) => {
    const u = clamp(0.32 + (i / Math.max(1, count)) * 0.58)
    const pt = curve.getPointAt(u)
    const st = new T.Group()
    st.position.copy(pt)

    const clampBase = new T.Mesh(new RoundedBoxGeometry(2.55, 0.2, 0.85, 2, 0.03), matDark)
    clampBase.position.y = 0.08
    st.add(clampBase)

    for (const sx of [-0.95, 0.95]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.85, 20), matRim)
      post.position.set(sx, 1.0, 0)
      st.add(post)
    }

    const indicator = new T.Mesh(new T.BoxGeometry(0.9, 0.07, 0.08), matAccent)
    indicator.position.set(0, 3.06, 0.06)
    st.add(indicator)

    const housing = new T.Mesh(new RoundedBoxGeometry(2.85, 1.9, 0.14, 2, 0.04), matDark)
    housing.position.set(0, 2.04, 0)
    st.add(housing)

    const map = makeTex(640, 420, (ctx, w, h) =>
      paintStationPlate(
        ctx,
        w,
        h,
        EV_THEMES[currentTheme()],
        i,
        ev.title,
        ev._ts != null ? fmtDay(ev._ts, tz) : 'DATE TBA',
        ev.category,
        false,
        false,
      ),
    )
    const plate = new T.Mesh(new T.PlaneGeometry(2.68, 1.74), new T.MeshBasicMaterial({ map }))
    plate.position.set(0, 2.04, 0.078)
    plate.userData = { kind: 'event', id: ev.id, title: ev.title, date: ev._ts != null ? fmtDay(ev._ts, tz) : 'Date TBA' }
    hitables.push(plate)
    st.add(plate)

    trackGroup.add(st)
    stationMeshes.push({ group: st, u, pt, plate, map, ev, i, indicator, hovered: false })
  })

  // Animation interpolation targets for smooth clock hand & gear rotation
  let curMonthAngle = -((clockState.selMonth / 12) * tau)
  let curDayAngle = -(((clockState.selDay - 1) / Math.max(1, daysInMonth(clockState.selYear, clockState.selMonth))) * tau)
  let gearImpulse = 0

  function repaintAll() {
    const pal = EV_THEMES[currentTheme()]
    paintAnnualDialBase(dialMap.image.getContext('2d'), dialMap.image.width, dialMap.image.height, pal, clockState)
    dialMap.needsUpdate = true

    stationMeshes.forEach(({ map, ev, i }) => {
      const matchesMonth =
        !ev._placeholder &&
        ev._parts &&
        ev._parts.year === clockState.selYear &&
        ev._parts.month === clockState.selMonth
      paintStationPlate(
        map.image.getContext('2d'),
        map.image.width,
        map.image.height,
        pal,
        i,
        ev.title,
        ev._ts != null ? fmtDay(ev._ts, tz) : ev._placeholder ? 'STANDBY' : 'DATE TBA',
        ev.category,
        !!ev._placeholder,
        matchesMonth,
      )
      map.needsUpdate = true
    })
  }

  function applyTheme(mode) {
    const pal = EV_THEMES[mode === 'light' ? 'light' : 'dark']
    renderer.toneMappingExposure = pal.exposure
    scene.fog = new T.Fog(pal.fog, 14, 48)
    hemi.color.setHex(pal.hemiSky)
    hemi.groundColor.setHex(pal.hemiGround)
    hemi.intensity = pal.hemiInt
    key.color.setHex(pal.keyColor)
    key.intensity = pal.keyInt
    rim.color.setHex(pal.rimColor)
    rim.intensity = pal.rimInt
    fill.color.setHex(pal.fillColor)
    fill.intensity = pal.fillInt
    matDark.color.setHex(pal.metalDark)
    matRim.color.setHex(pal.metalRim)
    matBase.color.setHex(pal.metalBase)
    matGear.color.setHex(pal.metalGear)
    matRail.color.setHex(pal.railMat)
    matAccent.color.setHex(pal.accent)
    repaintAll()
  }
  applyTheme(currentTheme())

  function setClockState(nextState) {
    if (nextState.selYear !== clockState.selYear || nextState.selMonth !== clockState.selMonth) {
      gearImpulse += nextState.selYear !== clockState.selYear ? 1.4 : 0.45
    }
    clockState = { ...nextState }
    repaintAll()
  }

  // ── Raycasting for interactive 3D months, day ring, year hub, and real event carriages ─
  const raycaster = new T.Raycaster()
  const ndc = new T.Vector2()
  const dayFromHitPoint = (pointWorld) => {
    const local = dialGroup.worldToLocal(pointWorld.clone())
    // Clockwise from 12 o'clock (+Y): atan2(x, y) normalized 0..tau
    let a = Math.atan2(local.x, local.y)
    if (a < 0) a += tau
    const dim = daysInMonth(clockState.selYear, clockState.selMonth)
    return clamp(Math.floor((a / tau) * dim) + 1, 1, dim)
  }
  const pick = (e) => {
    const r = canvas.getBoundingClientRect()
    ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1
    ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1
    raycaster.setFromCamera(ndc, cam)
    const hits = raycaster.intersectObjects(hitables, false)
    if (!hits.length) return null
    return { data: hits[0].object.userData, point: hits[0].point }
  }
  const onCanvasClick = (e) => {
    const hit = pick(e)
    if (!hit) return
    const u = hit.data
    if (u.kind === 'month') callbacks.onSelectMonth?.(u.month)
    else if (u.kind === 'day') callbacks.onSelectDay?.(dayFromHitPoint(hit.point))
    else if (u.kind === 'year') callbacks.onToggleYear?.()
    else if (u.kind === 'event') callbacks.onOpenEvent?.(u.id)
  }
  const onCanvasMove = (e) => {
    const hit = pick(e)
    canvas.style.cursor = hit ? 'pointer' : 'default'
    stationMeshes.forEach((st) => {
      st.hovered = !!(hit && hit.data.kind === 'event' && hit.data.id === st.ev.id)
    })
    if (!hit) {
      callbacks.onHoverTip?.('', 0, 0)
      return
    }
    const r = canvas.getBoundingClientRect()
    const lx = e.clientX - r.left
    const ly = e.clientY - r.top
    const u = hit.data
    if (u.kind === 'month') {
      callbacks.onHoverTip?.(`Select ${MONTH_FULL[u.month]} ${clockState.selYear}`, lx, ly)
    } else if (u.kind === 'day') {
      const d = dayFromHitPoint(hit.point)
      callbacks.onHoverTip?.(`Select ${MONTHS[clockState.selMonth]} ${d}, ${clockState.selYear}`, lx, ly)
    } else if (u.kind === 'year') {
      callbacks.onHoverTip?.(`${clockState.selYear} · Click to change year`, lx, ly)
    } else if (u.kind === 'event') {
      callbacks.onHoverTip?.(`${u.title} · ${u.date}`, lx, ly)
    }
  }
  const onCanvasLeave = () => {
    canvas.style.cursor = 'default'
    stationMeshes.forEach((st) => (st.hovered = false))
    callbacks.onHoverTip?.('', 0, 0)
  }
  canvas.addEventListener('click', onCanvasClick)
  canvas.addEventListener('pointermove', onCanvasMove)
  canvas.addEventListener('pointerleave', onCanvasLeave)

  let prevW = 0,
    prevH = 0

  function render({ p, t, px, py, reduced }) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    if (w !== prevW || h !== prevH) {
      prevW = w
      prevH = h
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.65))
      renderer.setSize(w, h, false)
      cam.aspect = w / h
      cam.updateProjectionMatrix()
    }

    const isDesktop = innerWidth >= 1200
    const isTablet = innerWidth >= 768 && innerWidth < 1200
    const aspect = w / h
    const fitDist = Math.max(7.8, 6.2 / Math.max(0.55, aspect * 0.88))

    // When no real events exist, keep camera focused elegantly on the Annual Clock
    const dialPhase = hasRealEvents ? smooth(p, 0, 0.26) : 0
    const railU = hasRealEvents ? clamp(dialPhase * 0.24 + smooth(p, 0.22, 1) * 0.64) : 0
    const pt = curve.getPointAt(railU)
    const lookPt = curve.getPointAt(clamp(railU + 0.085))

    const travelScale = isDesktop ? 1.0 : isTablet ? 0.88 : 0.72
    const heroCamX = (isDesktop ? 0.15 : 0) + px * 0.24 * travelScale
    const heroCamY = (isDesktop ? 0.55 : isTablet ? 0.5 : 0.4) - py * 0.16 * travelScale
    const heroCamZ = isDesktop ? Math.max(9.2, fitDist) : isTablet ? Math.max(9.8, fitDist) : Math.max(10.6, fitDist)

    const railCamX = pt.x + px * 0.34 * travelScale
    const railCamY = pt.y + (isDesktop ? 3.2 : 3.0) - py * 0.18 * travelScale
    const railCamZ = pt.z + (isDesktop ? 7.2 : isTablet ? 7.8 : 8.6)

    cam.position.set(
      T.MathUtils.lerp(heroCamX, railCamX, dialPhase),
      T.MathUtils.lerp(heroCamY, railCamY, dialPhase),
      T.MathUtils.lerp(heroCamZ, railCamZ, dialPhase),
    )
    cam.lookAt(
      T.MathUtils.lerp(0, lookPt.x, dialPhase),
      T.MathUtils.lerp(0.1, lookPt.y + 1.85, dialPhase),
      T.MathUtils.lerp(0, lookPt.z - 2.2, dialPhase),
    )

    // Smooth physical rotation of month hand, day hand, and background gears
    const targetMonthAngle = -((clockState.selMonth / 12) * tau)
    const dim = daysInMonth(clockState.selYear, clockState.selMonth)
    const targetDayAngle = -(((clockState.selDay - 1) / Math.max(1, dim)) * tau)

    // Shortest-path angular lerp so DEC -> JAN turns smoothly forward!
    const lerpAngle = (a, b, f) => {
      let d = ((b - a + pi) % tau) - pi
      if (d < -pi) d += tau
      return a + d * f
    }
    curMonthAngle = reduced ? targetMonthAngle : lerpAngle(curMonthAngle, targetMonthAngle, 0.14)
    curDayAngle = reduced ? targetDayAngle : lerpAngle(curDayAngle, targetDayAngle, 0.16)
    monthHandGroup.rotation.z = curMonthAngle
    dayHandGroup.rotation.z = curDayAngle

    gearImpulse *= 0.92
    const gearBase = reduced ? 0 : t * 0.08
    gearA.rotation.z = gearBase + gearImpulse
    gearB.rotation.z = -(gearBase + gearImpulse) * (18 / 14)

    dialGroup.rotation.y = (reduced ? 0 : Math.sin(t * 0.18) * 0.03) + px * 0.045 * travelScale

    stationMeshes.forEach((st) => {
      const dist = Math.abs(st.u - (railU + 0.075))
      const focus = clamp(1 - dist / 0.16)
      st.group.position.y = st.pt.y + focus * 0.2 + (st.hovered ? 0.12 : 0)
      st.indicator.scale.x = 0.5 + focus * 0.85 + (st.hovered ? 0.25 : 0)
    })

    renderer.render(scene, cam)
  }

  function dispose() {
    canvas.removeEventListener('click', onCanvasClick)
    canvas.removeEventListener('pointermove', onCanvasMove)
    canvas.removeEventListener('pointerleave', onCanvasLeave)
    scene.traverse((obj) => {
      obj.geometry?.dispose()
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        mats.forEach((m) => {
          m.map?.dispose()
          m.dispose()
        })
      }
    })
    envRT.dispose()
    renderer.dispose()
  }

  return { render, applyTheme, setClockState, dispose }
}

// ── Route-Scoped Mount & Cleanup Controller ─────────────────────────────────

let cleanupFn = null

export function destroyEventEngine() {
  if (cleanupFn) {
    cleanupFn()
    cleanupFn = null
  }
  document.body.classList.remove('on-events')
}

export function mountEventEngine() {
  destroyEventEngine()
  const root = document.getElementById('ev-engine')
  if (!root) return

  document.body.classList.add('on-events')
  const tz = getEventTimezone()
  let today = getDatePartsInTZ(new Date(), tz)
  let todayKey = dayKeyFromParts(today.year, today.month, today.day)

  const allEvents = getEvents(tz)
  const now = Date.now()
  const upcoming = allEvents.filter((e) => e._ts != null && e._ts > now).sort((a, b) => a._ts - b._ts)
  const undated = allEvents.filter((e) => e._ts == null)
  const timelineEvents = [...upcoming, ...undated]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  // Interactive Annual Clock state (initializes to real current date in tz)
  let selYear = today.year
  let selMonth = today.month
  let selDay = today.day

  const monthsWithEventsForYear = (yr) => {
    const s = new Set()
    allEvents.forEach((e) => {
      if (e._parts && e._parts.year === yr) s.add(e._parts.month)
    })
    return s
  }

  const canvas = document.getElementById('ev-canvas')
  const bar = document.getElementById('ev-scroll-bar')
  const hudBar = document.getElementById('ev-track-progress')
  const hudLabel = document.getElementById('ev-hud-label')
  const wrap = document.getElementById('ev-top')
  const dialog = document.getElementById('ev-detail')
  const yearPopover = document.getElementById('ev-year-popover')
  const yearSelect = document.getElementById('ev-year-select')
  const yearBtn = document.getElementById('ev-year-btn')
  const daySlider = document.getElementById('ev-day-slider')

  // Populate accessible year selector dropdown centered on real current year
  const eventYears = allEvents.filter((e) => e._parts).map((e) => e._parts.year)
  const minYear = Math.min(today.year - 3, ...eventYears)
  const maxYear = Math.max(today.year + 5, ...eventYears)
  if (yearSelect) {
    yearSelect.innerHTML = Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i)
      .map((y) => `<option value="${y}">${y}</option>`)
      .join('')
    yearSelect.value = String(selYear)
  }

  let engine = null
  let raf = 0
  let px = 0,
    py = 0,
    targetP = 0,
    smoothP = 0,
    startTime = performance.now()
  let lastTriggerEl = null

  const daysWithEventsForYearMonth = (yr, m0) => {
    const s = new Set()
    allEvents.forEach((e) => {
      if (e._parts && e._parts.year === yr && e._parts.month === m0) s.add(e._parts.day)
    })
    return s
  }

  let manualSelection = false
  let feedbackTimer = null
  const hoverTip = document.getElementById('ev-hover-tip')
  const feedbackEl = document.getElementById('ev-clock-feedback')

  const showFeedback = (msg) => {
    if (!feedbackEl) return
    clearTimeout(feedbackTimer)
    feedbackEl.textContent = msg
    feedbackEl.classList.add('is-visible')
    feedbackTimer = setTimeout(() => feedbackEl.classList.remove('is-visible'), 3200)
  }

  const getClockPayload = () => ({
    today,
    selYear,
    selMonth,
    selDay,
    monthsWithEvents: monthsWithEventsForYear(selYear),
    daysWithEvents: daysWithEventsForYearMonth(selYear, selMonth),
  })

  // Init 3D Annual Event Clock with graceful WebGL fallback
  if (canvas) {
    try {
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
      if (gl) {
        engine = buildEngine3D(canvas, timelineEvents, getClockPayload(), tz, {
          onSelectMonth: (m) => {
            manualSelection = true
            selMonth = m
            selDay = clamp(selDay, 1, daysInMonth(selYear, selMonth))
            syncClockUI()
            const mc = allEvents.filter((e) => e._parts && e._parts.year === selYear && e._parts.month === selMonth).length
            showFeedback(`Showing ${MONTH_FULL[selMonth]} ${selYear} · ${mc} event${mc === 1 ? '' : 's'}`)
          },
          onSelectDay: (d) => {
            manualSelection = true
            selDay = clamp(d, 1, daysInMonth(selYear, selMonth))
            syncClockUI()
            showFeedback(`Selected ${MONTH_FULL[selMonth]} ${selDay}, ${selYear}`)
          },
          onToggleYear: () => toggleYearPopover(),
          onOpenEvent: (id) => openDetail(id),
          onHoverTip: (text, x, y) => {
            if (!hoverTip) return
            if (!text) {
              hoverTip.hidden = true
              return
            }
            hoverTip.hidden = false
            hoverTip.textContent = text
            hoverTip.style.left = `${Math.min(Math.max(12, x + 14), Math.max(12, canvas.clientWidth - 220))}px`
            hoverTip.style.top = `${Math.max(12, y - 34)}px`
          },
        })
      } else {
        root.classList.add('ev-flat')
      }
    } catch {
      root.classList.add('ev-flat')
    }
  }

  function toggleYearPopover(force) {
    if (!yearPopover || !yearBtn) return
    const show = force !== undefined ? force : yearPopover.hidden
    yearPopover.hidden = !show
    yearBtn.setAttribute('aria-expanded', String(show))
    if (show && yearSelect) {
      yearSelect.value = String(selYear)
      yearSelect.focus({ preventScroll: true })
    }
  }

  // Central synchronization function (Clock 3D ↔ Accessible Controls ↔ Left Event Readout ↔ Monthly Calendar)
  function syncClockUI() {
    const dim = daysInMonth(selYear, selMonth)
    if (selDay > dim) selDay = dim

    const yearVal = document.getElementById('ev-year-val')
    if (yearVal) yearVal.textContent = String(selYear)
    if (yearSelect) yearSelect.value = String(selYear)

    const isToday = selYear === today.year && selMonth === today.month && selDay === today.day
    const badge = document.getElementById('ev-date-badge')
    if (badge) {
      badge.textContent = isToday
        ? 'TODAY'
        : selYear < today.year ||
            (selYear === today.year && selMonth < today.month) ||
            (selYear === today.year && selMonth === today.month && selDay < today.day)
          ? 'PAST'
          : 'FUTURE'
      badge.classList.toggle('is-today', isToday)
    }

    const monthsWithEv = monthsWithEventsForYear(selYear)
    root.querySelectorAll('.ev-month-btn').forEach((btn) => {
      const m = Number(btn.dataset.evMonth)
      btn.setAttribute('aria-pressed', String(m === selMonth))
      btn.classList.toggle('is-active', m === selMonth)
      btn.classList.toggle('is-real-month', selYear === today.year && m === today.month)
      btn.classList.toggle('has-event', monthsWithEv.has(m))
    })

    if (daySlider) {
      daySlider.max = String(dim)
      daySlider.value = String(selDay)
    }
    const dayReadout = document.getElementById('ev-day-readout')
    if (dayReadout) dayReadout.textContent = `Day ${selDay} / ${dim}`

    if (hudLabel) {
      hudLabel.textContent = `ANNUAL CLOCK · ${MONTHS[selMonth]} ${selDay}, ${selYear}${isToday ? ' (TODAY)' : ''}`
    }

    const termCount = document.getElementById('ev-term-count')
    if (termCount) {
      const mc = allEvents.filter((e) => e._parts && e._parts.year === selYear && e._parts.month === selMonth).length
      termCount.textContent = `${MONTH_FULL[selMonth]} ${selYear} · ${mc} event${mc === 1 ? '' : 's'}`
    }

    // Update adjacent matching events readout
    const selBox = document.getElementById('ev-selection-results')
    if (selBox) {
      const monthMatches = allEvents
        .filter((e) => e._parts && e._parts.year === selYear && e._parts.month === selMonth)
        .sort((a, b) => a._ts - b._ts)
      const dayMatches = monthMatches.filter((e) => e._parts.day === selDay)

      if (!monthMatches.length) {
        selBox.innerHTML = `<p class="ev-sel-empty">No events announced for this month.</p>`
      } else {
        const list = dayMatches.length ? dayMatches : monthMatches
        const heading = dayMatches.length
          ? `${dayMatches.length} event${dayMatches.length > 1 ? 's' : ''} on ${MONTH_FULL[selMonth]} ${selDay}, ${selYear}`
          : `${monthMatches.length} event${monthMatches.length > 1 ? 's' : ''} in ${MONTH_FULL[selMonth]} ${selYear}`
        selBox.innerHTML =
          `<div class="ev-sel-heading">${esc(heading)}</div>` +
          list
            .map(
              (ev) => `<button type="button" class="ev-sel-item" data-ev-open="${esc(ev.id)}">
                <span>
                  <small>${esc(fmtDay(ev._ts, tz))}${ev.category ? ' · ' + esc(ev.category) : ''}</small>
                  <strong>${esc(ev.title)}</strong>
                </span>
                <span aria-hidden="true">→</span>
              </button>`,
            )
            .join('')
      }
    }

    engine?.setClockState(getClockPayload())
    renderCalendar()
  }

  const updateScroll = () => {
    const docMax = Math.max(1, document.documentElement.scrollHeight - innerHeight)
    if (bar) bar.style.transform = `scaleX(${clamp(scrollY / docMax)})`
    if (wrap) {
      const span = Math.max(1, wrap.offsetHeight - innerHeight)
      targetP = clamp(-wrap.getBoundingClientRect().top / span)
    }
    if (hudBar) hudBar.style.width = `${targetP * 100}%`

    if (timelineEvents.length && !manualSelection) {
      const idx = clamp(Math.floor(targetP * timelineEvents.length), 0, timelineEvents.length - 1)
      root.querySelectorAll('.ev-station-card').forEach((card, i) => {
        card.classList.toggle('is-active', i === idx)
      })
    }
  }

  const loop = (tNow) => {
    const t = (tNow - startTime) / 1000
    smoothP = reduced ? targetP : smoothP + (targetP - smoothP) * 0.14
    engine?.render({ p: smoothP, t, px, py, reduced })
    raf = requestAnimationFrame(loop)
  }

  const onPointerMove = (e) => {
    if (e.pointerType !== 'mouse' || reduced) return
    px = (e.clientX / innerWidth - 0.5) * 2
    py = (e.clientY / innerHeight - 0.5) * 2
  }
  const onTheme = (e) => engine?.applyTheme(e.detail)
  const onWebglLost = () => {
    root.classList.add('ev-flat')
    engine = null
  }

  // Live countdown ticker + automatic midnight / New Year's Day date rollover
  const clockTimer = setInterval(() => {
    root.querySelectorAll('[data-ev-clock]').forEach((el) => {
      el.textContent = countdownText(Number(el.dataset.evClock))
    })
    const nowParts = getDatePartsInTZ(new Date(), tz)
    const nowKey = dayKeyFromParts(nowParts.year, nowParts.month, nowParts.day)
    if (nowKey !== todayKey) {
      const wasFollowingToday =
        selYear === today.year && selMonth === today.month && selDay === today.day
      today = nowParts
      todayKey = nowKey
      if (wasFollowingToday) {
        selYear = today.year
        selMonth = today.month
        selDay = today.day
      }
      syncClockUI()
    }
  }, 1000)

  // ── Detail Dialog ─────────────────────────────────────────────────────────
  const openDetail = (id) => {
    const ev = allEvents.find((e) => e.id === id)
    if (!ev || !dialog) return
    lastTriggerEl = document.activeElement
    const isUpcoming = ev._ts != null && ev._ts > Date.now()
    document.getElementById('ev-detail-status').innerHTML =
      `<i></i>${isUpcoming ? 'UPCOMING EVENT' : ev._ts != null ? 'COMPLETED EVENT' : 'SCHEDULED EVENT'}`

    const imgUrl = url(ev.image)
    const regUrl = url(ev.link)
    const fbUrl = url(ev.feedback)
    document.getElementById('ev-detail-body').innerHTML = `
      ${imgUrl ? `<div class="ev-detail-poster"><img src="${imgUrl}" alt="${esc(ev.title)}" /></div>` : ''}
      <div class="ev-detail-meta">
        ${ev.category ? `<span class="ev-pill">${esc(ev.category)}</span>` : ''}
        <span>${esc(ev._ts != null ? fmtDate(ev._ts, tz) : 'Date TBA')}</span>
        ${ev.location ? `<span>${esc(ev.location)}</span>` : ''}
      </div>
      <h2 id="ev-detail-title">${esc(ev.title)}</h2>
      ${isUpcoming ? `<div class="ev-countdown" data-ev-clock="${ev._ts}">${esc(countdownText(ev._ts))}</div>` : ''}
      ${ev.deadline ? `<p class="ev-detail-note"><strong>Registration deadline:</strong> ${esc(fmtDate(Date.parse(ev.deadline), tz))}</p>` : ''}
      ${ev.body ? `<p class="pre ev-detail-desc">${esc(ev.body)}</p>` : ''}
      ${ev.schedule ? `<div class="ev-detail-block"><small>Schedule</small><p class="pre">${esc(ev.schedule)}</p></div>` : ''}
      ${ev.eligibility ? `<div class="ev-detail-block"><small>Eligibility</small><p>${esc(ev.eligibility)}</p></div>` : ''}
      ${ev.credits ? `<div class="ev-detail-block"><small>Contributors</small><p>${esc(ev.credits)}</p></div>` : ''}
      ${ev.tech ? `<div class="ev-detail-block"><small>Focus &amp; tools</small><p>${esc(ev.tech)}</p></div>` : ''}
      ${ev.result ? `<div class="ev-detail-block ev-result-box"><small>Verified results</small><p>${esc(ev.result)}</p></div>` : ''}
      <div class="ev-actions">
        ${regUrl ? `<a class="prime" target="_blank" rel="noopener noreferrer" href="${regUrl}">${isUpcoming ? 'Register via link ↗' : 'Event link ↗'}</a>` : ''}
        ${fbUrl ? `<a class="line" target="_blank" rel="noopener noreferrer" href="${fbUrl}">Post-event feedback ↗</a>` : ''}
        <button class="line" data-ev-close-btn>Back to timeline</button>
      </div>
    `
    if (!dialog.open) dialog.showModal()
    document.getElementById('ev-detail-close')?.focus({ preventScroll: true })
  }

  const closeDetail = () => {
    if (dialog?.open) dialog.close()
    lastTriggerEl?.focus?.({ preventScroll: true })
  }

  // ── Archive Filters ───────────────────────────────────────────────────────
  const applyArchiveFilters = () => {
    const q = (document.getElementById('ev-arch-search')?.value || '').toLowerCase().trim()
    const yr = document.getElementById('ev-arch-year')?.value || ''
    const cat = document.getElementById('ev-arch-cat')?.value || ''
    let shown = 0
    root.querySelectorAll('.ev-archive-row').forEach((row) => {
      const ok =
        (!q || row.dataset.evArchQ.includes(q)) &&
        (!yr || row.dataset.evArchYear === yr) &&
        (!cat || row.dataset.evArchCat === cat)
      row.hidden = !ok
      if (ok) shown++
    })
    const blank = document.getElementById('ev-arch-blank')
    if (blank) blank.hidden = shown > 0 || !root.querySelectorAll('.ev-archive-row').length
  }

  // ── Synchronized Monthly Calendar ─────────────────────────────────────────
  function renderCalendar() {
    const grid = document.getElementById('ev-cal-grid')
    const title = document.getElementById('ev-cal-month')
    if (!grid || !title) return
    const cat = document.getElementById('ev-cal-cat')?.value || ''
    const filtered = allEvents.filter((e) => e._ts != null && (!cat || e.category === cat))

    const byDay = new Map()
    filtered.forEach((ev) => {
      if (!byDay.has(ev._dayKey)) byDay.set(ev._dayKey, [])
      byDay.get(ev._dayKey).push(ev)
    })

    const first = new Date(Date.UTC(selYear, selMonth, 1))
    title.textContent = `${MONTH_FULL[selMonth]} ${selYear}`
    const startOffset = (first.getUTCDay() + 6) % 7
    const dim = daysInMonth(selYear, selMonth)
    const selKey = dayKeyFromParts(selYear, selMonth, selDay)

    const headers = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      .map((d) => `<div class="ev-cal-dow">${d}</div>`)
      .join('')
    let cells = ''
    for (let i = 0; i < startOffset; i++) cells += `<div class="ev-cal-empty"></div>`
    for (let d = 1; d <= dim; d++) {
      const k = dayKeyFromParts(selYear, selMonth, d)
      const list = byDay.get(k) || []
      const hasUp = list.some((e) => e._ts > Date.now())
      const hasPast = list.some((e) => e._ts <= Date.now())
      const cls = [
        'ev-cal-cell',
        k === todayKey ? 'is-today' : '',
        list.length ? 'has-event' : '',
        k === selKey ? 'is-selected' : '',
      ]
        .filter(Boolean)
        .join(' ')
      cells += `<button type="button" class="${cls}" data-ev-day="${d}" aria-label="${d} ${title.textContent}${list.length ? `, ${list.length} event${list.length > 1 ? 's' : ''}` : ''}">
        <span>${d}</span>
        ${list.length ? `<span class="ev-cal-dots">${hasUp ? '<i class="ev-dot upcoming"></i>' : ''}${hasPast ? '<i class="ev-dot past"></i>' : ''}</span>` : ''}
      </button>`
    }
    grid.innerHTML = headers + cells

    const dayList = document.getElementById('ev-cal-day-list')
    if (dayList) {
      const sel = byDay.get(selKey) || []
      if (!sel.length) {
        dayList.innerHTML = `<p class="ev-muted-note">No events scheduled on ${esc(MONTH_FULL[selMonth])} ${selDay}, ${selYear}.</p>`
      } else {
        dayList.innerHTML = sel
          .map(
            (ev) => `<div class="ev-cal-event">
              <div>
                <small>${esc(ev.category || (ev._ts > Date.now() ? 'Upcoming' : 'Past'))} · ${esc(fmtDate(ev._ts, tz))}</small>
                <strong>${esc(ev.title)}</strong>
              </div>
              <button class="line" data-ev-open="${esc(ev.id)}">Details →</button>
            </div>`,
          )
          .join('')
      }
    }
  }

  const jumpToday = () => {
    today = getDatePartsInTZ(new Date(), tz)
    todayKey = dayKeyFromParts(today.year, today.month, today.day)
    selYear = today.year
    selMonth = today.month
    selDay = today.day
    toggleYearPopover(false)
    syncClockUI()
  }

  const onClick = (e) => {
    const openBtn = e.target.closest('[data-ev-open]')
    if (openBtn) {
      openDetail(openBtn.dataset.evOpen)
      return
    }
    if (e.target.closest('[data-ev-close-btn]') || e.target.id === 'ev-detail-close') {
      closeDetail()
      return
    }
    const jump = e.target.closest('[data-ev-jump]')
    if (jump) {
      e.preventDefault()
      document.getElementById(jump.dataset.evJump)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
      return
    }
    const monthBtn = e.target.closest('[data-ev-month]')
    if (monthBtn) {
      manualSelection = true
      selMonth = Number(monthBtn.dataset.evMonth)
      selDay = clamp(selDay, 1, daysInMonth(selYear, selMonth))
      syncClockUI()
      const mc = allEvents.filter((ev) => ev._parts && ev._parts.year === selYear && ev._parts.month === selMonth).length
      showFeedback(`Showing ${MONTH_FULL[selMonth]} ${selYear} · ${mc} event${mc === 1 ? '' : 's'}`)
      return
    }
    const dayBtn = e.target.closest('[data-ev-day]')
    if (dayBtn) {
      manualSelection = true
      selDay = Number(dayBtn.dataset.evDay)
      syncClockUI()
      showFeedback(`Selected ${MONTH_FULL[selMonth]} ${selDay}, ${selYear}`)
      return
    }
    switch (e.target.closest('button')?.id) {
      case 'ev-year-prev':
        manualSelection = true
        selYear--
        selDay = clamp(selDay, 1, daysInMonth(selYear, selMonth))
        syncClockUI()
        showFeedback(`Year set to ${selYear}`)
        break
      case 'ev-year-next':
        manualSelection = true
        selYear++
        selDay = clamp(selDay, 1, daysInMonth(selYear, selMonth))
        syncClockUI()
        showFeedback(`Year set to ${selYear}`)
        break
      case 'ev-year-btn':
        toggleYearPopover()
        break
      case 'ev-clock-today':
      case 'ev-cal-today':
        jumpToday()
        break
      case 'ev-cal-prev':
        selMonth--
        if (selMonth < 0) {
          selMonth = 11
          selYear--
        }
        selDay = clamp(selDay, 1, daysInMonth(selYear, selMonth))
        syncClockUI()
        break
      case 'ev-cal-next':
        selMonth++
        if (selMonth > 11) {
          selMonth = 0
          selYear++
        }
        selDay = clamp(selDay, 1, daysInMonth(selYear, selMonth))
        syncClockUI()
        break
    }
  }

  const onKeydown = (e) => {
    if (e.key === 'Escape') {
      if (dialog?.open) {
        e.preventDefault()
        closeDetail()
        return
      }
      if (yearPopover && !yearPopover.hidden) {
        e.preventDefault()
        toggleYearPopover(false)
        yearBtn?.focus({ preventScroll: true })
        return
      }
    }
    const mBtn = document.activeElement?.closest?.('.ev-month-btn')
    if (mBtn && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault()
      const nextM = (Number(mBtn.dataset.evMonth) + (e.key === 'ArrowRight' ? 1 : 11)) % 12
      selMonth = nextM
      selDay = clamp(selDay, 1, daysInMonth(selYear, selMonth))
      syncClockUI()
      root.querySelector(`[data-ev-month="${nextM}"]`)?.focus()
      return
    }
    const card = document.activeElement?.closest?.('.ev-station-card')
    if (!card) return
    const cards = [...root.querySelectorAll('.ev-station-card')]
    const i = cards.indexOf(card)
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      openDetail(card.dataset.evId)
    } else if (e.key === 'ArrowDown' && i < cards.length - 1) {
      e.preventDefault()
      cards[i + 1].focus()
    } else if (e.key === 'ArrowUp' && i > 0) {
      e.preventDefault()
      cards[i - 1].focus()
    }
  }

  const onDaySlider = (e) => {
    selDay = Number(e.target.value)
    syncClockUI()
  }
  const onYearSelect = (e) => {
    selYear = Number(e.target.value)
    selDay = clamp(selDay, 1, daysInMonth(selYear, selMonth))
    toggleYearPopover(false)
    syncClockUI()
  }

  root.addEventListener('click', onClick)
  root.addEventListener('keydown', onKeydown)
  dialog?.addEventListener('cancel', (e) => {
    e.preventDefault()
    closeDetail()
  })
  daySlider?.addEventListener('input', onDaySlider)
  yearSelect?.addEventListener('change', onYearSelect)
  document.getElementById('ev-arch-search')?.addEventListener('input', applyArchiveFilters)
  document.getElementById('ev-arch-year')?.addEventListener('change', applyArchiveFilters)
  document.getElementById('ev-arch-cat')?.addEventListener('change', applyArchiveFilters)
  document.getElementById('ev-cal-cat')?.addEventListener('change', renderCalendar)

  addEventListener('scroll', updateScroll, { passive: true })
  addEventListener('resize', updateScroll, { passive: true })
  addEventListener('pointermove', onPointerMove, { passive: true })
  addEventListener('stem-theme-change', onTheme)
  canvas?.addEventListener('webglcontextlost', onWebglLost)

  syncClockUI()
  applyArchiveFilters()
  updateScroll()
  raf = requestAnimationFrame(loop)

  cleanupFn = () => {
    cancelAnimationFrame(raf)
    clearInterval(clockTimer)
    clearTimeout(feedbackTimer)
    root.removeEventListener('click', onClick)
    root.removeEventListener('keydown', onKeydown)
    daySlider?.removeEventListener('input', onDaySlider)
    yearSelect?.removeEventListener('change', onYearSelect)
    removeEventListener('scroll', updateScroll)
    removeEventListener('resize', updateScroll)
    removeEventListener('pointermove', onPointerMove)
    removeEventListener('stem-theme-change', onTheme)
    canvas?.removeEventListener('webglcontextlost', onWebglLost)
    engine?.dispose()
    engine = null
  }
}
