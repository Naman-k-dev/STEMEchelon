import * as cloud from './cloud'
import { esc, url } from './content'
import { num } from './data'
import {
  isEditMode,
  showInlineControls,
  getSiteOverride,
  openTeamMemberEditor,
  openSiteEditor,
  showToast,
} from './inlineEditor'

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b))

// Verified club statements (lightweight interactive switcher, zero 3D installation)
const CLUB_MISSION =
  'To encourage curiosity, strengthen technical and analytical skills, and create opportunities for students to learn, experiment, collaborate, and build solutions to real-world problems.'
const CLUB_VISION =
  'To develop an active tech community where students can transform their ideas into projects, develop confidence through practical experience, and inspire one another to explore new possibilities.'

// Photo directory convention for real member photographs
export const MEMBER_PHOTO_DIR = 'assets/members/'

const TEAM_SEEDS = {
  1: {
    name: 'Abhijeet Kar',
    role: 'Person of Contact',
    description: 'Professor @ PhysicsWallah Limited',
    unpublished: false,
  },
  2: {
    name: 'Mridul Sikarwar',
    role: 'President',
    description:
      'Myself Mridul Sikarwar and I am a Computer Science Student at PW IOI, Noida. I have a keen interest in Cyber Security, Software Development and upcoming technologies. I am very passionate about problem solving and learning. I love to turn my ideas into reality. I believe in Leadership, Teamwork and providing opportunities for Technical Growth and Innovation.',
    links: {
      LinkedIn: 'https://www.linkedin.com/in/mridul-sikarwar-bab8b2379/',
    },
    unpublished: false,
  },
  3: {
    name: 'Mayank',
    role: 'Vice President',
    description:
      'Hey, I’m Mayank! A B.Tech CSE student at PW Institute of Innovation, into tech and an aspiring software engineer',
    links: {
      LinkedIn: 'https://www.linkedin.com/in/mayank-devrari-b548233b6',
    },
    unpublished: false,
  },
  4: {
    name: 'Naman',
    role: 'Core Member',
    description:
      'Building projects, exploring AI and cybersecurity, and turning ideas into real experiences. Developer of the STEM Echelon website.',
    links: {
      LinkedIn: 'https://www.linkedin.com/in/-naman/',
      GitHub: 'https://github.com/Naman-k-dev',
    },
    unpublished: false,
  },
  5: {
    name: 'Shaurya Goyal',
    role: 'Core Member',
    description:
      'Hey, I’m Shaurya Goyal! A B.Tech CSE student at PW Institute of Innovation, into tech and fitness, and an aspiring software engineer',
    links: {
      LinkedIn: 'https://www.linkedin.com/in/shaurya-goyal-5887473a4',
    },
    unpublished: false,
  },
  6: {
    name: 'Ankush',
    role: 'Core Member',
    description:
      'Hey, I’m Ankush! A B.Tech CSE student at PW Institute of Innovation, into tech and an aspiring software engineer',
    unpublished: false,
  },
  7: {
    name: 'Sneha',
    role: 'Core Member',
    description:
      'Hey, I’m Sneha! A B.Tech CSE student at PW Institute of Innovation, into tech and an aspiring software engineer',
    links: {
      LinkedIn: 'https://www.linkedin.com/in/sneha-kumari-631409350/',
    },
    unpublished: false,
  },
  8: {
    name: 'Aman Kumar',
    role: 'Core Member',
    description:
      'Hey, I’m Aman Kumar! A B.Tech CSE student at PW Institute of Innovation, into tech and an aspiring software engineer',
    unpublished: false,
  },
  9: {
    name: 'Krishna Sahu',
    role: 'Core Member',
    description:
      'Hey, I’m Krishna Sahu! A B.Tech CSE student at PW Institute of Innovation, into tech and an aspiring software engineer',
    unpublished: false,
  },
  10: {
    name: 'Aman Prakash Sharma',
    role: 'Core Member',
    description:
      'A full-stack developer with a keen interest in AI, open source, and scalable backend systems. I enjoy turning ideas into working products and creating opportunities for students to learn, collaborate, and build together.',
    links: {
      LinkedIn:
        'https://www.linkedin.com/in/amanprakashsharma?utm_source=share_via&utm_content=profile&utm_medium=member_android',
      GitHub: 'https://github.com/Trulyapratim',
    },
    unpublished: false,
  },
  11: {
    name: 'Ankita Yadav',
    role: 'Core Member',
    description:
      'Hey, I’m Ankita Yadav! A B.Tech CSE & AI student at PW Institute of Innovation, curious about software development, cybersecurity, and the ideas that drive technology forward.',
    links: {
      LinkedIn: 'https://www.linkedin.com/in/ankita-yadav-499308433/',
    },
    unpublished: false,
  },
}

// ── Separated Editable Member Data Structure (12 ordered placeholders) ──────
// Replace fields directly or publish `section: "team"` records via Admin Studio.
export const TEAM_PLACEHOLDERS = Array.from({ length: 12 }, (_, i) => {
  const n = num(i + 1)
  const seed = TEAM_SEEDS[i + 1] || {}
  return {
    id: `member-${n}`,
    order: i + 1,
    name: seed.name || '',
    role: seed.role || '',
    group: seed.group || '',
    image: `${MEMBER_PHOTO_DIR}member-${n}.webp`,
    description: seed.description || '',
    responsibilities: seed.responsibilities || [],
    skills: seed.skills || [],
    achievements: seed.achievements || [],
    links: seed.links || {},
    unpublished: seed.unpublished !== undefined ? seed.unpublished : true,
  }
})

function normalizePublished(r, idx) {
  const toArr = (v) =>
    Array.isArray(v)
      ? v.filter(Boolean)
      : typeof v === 'string' && v.trim()
        ? v.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)
        : []
  const links = r.links && typeof r.links === 'object' ? { ...r.links } : {}
  if (r.linkedin) links.LinkedIn = r.linkedin
  if (r.github) links.GitHub = r.github
  if (r.email) links.Email = r.email
  if (r.portfolio || r.socialUrl || r.link) links.Profile = r.portfolio || r.socialUrl || r.link
  return {
    id: r.id || `member-${num(idx + 1)}`,
    order: Number.isFinite(Number(r.order)) ? Number(r.order) : idx + 1,
    name: r.name || r.title || '',
    role: r.role || r.category || '',
    group: r.group || '',
    image: r.image || r.photo || r.coverUrl || `${MEMBER_PHOTO_DIR}member-${num(idx + 1)}.webp`,
    imagePosition: r.imagePosition || 'center top',
    description: r.bio || r.description || r.body || '',
    responsibilities: toArr(r.responsibilities),
    skills: toArr(r.skills || r.tech),
    achievements: toArr(r.achievements || r.result),
    links,
    hidden: Boolean(r.hidden),
    status: r.status || 'published',
    unpublished: false,
  }
}

export function getTeamRoster(options = {}) {
  const includeHidden = Boolean(options.includeHidden)
  const rawTeam = (cloud.store.records || []).filter((r) => r && r.section === 'team')
  // Ignore empty Firestore slot documents so they do not mask populated local seeds or real members.
  const records = rawTeam
    .map((r, i) => normalizePublished(r, i))
    .filter((r) => String(r.name || '').trim() || String(r.role || '').trim())
  const assigned = new Map()
  const usedIds = new Set()

  // 1. Prefer stable placeholder IDs. This remains correct even when a member's
  // name is edited in Admin Studio.
  for (const record of records) {
    const match = /^member-(\d{2})$/.exec(String(record.id))
    const slotIndex = match ? Number(match[1]) - 1 : -1
    if (slotIndex >= 0 && slotIndex < TEAM_PLACEHOLDERS.length) {
      assigned.set(slotIndex, record)
      usedIds.add(String(record.id))
    }
  }

  // 2. Preserve older records that were matched by their original seeded name.
  for (const record of records) {
    if (usedIds.has(String(record.id))) continue
    const slotIndex = TEAM_PLACEHOLDERS.findIndex((slot, i) =>
      !assigned.has(i) &&
      slot.name &&
      slot.name.trim().toLowerCase() === String(record.name || '').trim().toLowerCase()
    )
    if (slotIndex >= 0) {
      assigned.set(slotIndex, record)
      usedIds.add(String(record.id))
    }
  }

  // 3. Records created with auto-generated Firestore IDs are associated by
  // their explicit display order, not by a mutable name.
  for (const record of records) {
    if (usedIds.has(String(record.id))) continue
    const slotIndex = Number(record.order) - 1
    if (Number.isInteger(slotIndex) && slotIndex >= 0 && slotIndex < TEAM_PLACEHOLDERS.length && !assigned.has(slotIndex)) {
      assigned.set(slotIndex, record)
      usedIds.add(String(record.id))
    }
  }

  // 4. Place any remaining records into the next genuinely unassigned slot.
  for (const record of records) {
    if (usedIds.has(String(record.id))) continue
    const slotIndex = TEAM_PLACEHOLDERS.findIndex((_, i) => !assigned.has(i))
    if (slotIndex < 0) break
    assigned.set(slotIndex, record)
    usedIds.add(String(record.id))
  }

  const members = TEAM_PLACEHOLDERS.flatMap((slot, i) => {
    const record = assigned.get(i)
    if (!record) return [{ ...slot, imagePosition: 'center top', hidden: false, status: 'published' }]
    if (record.hidden && !includeHidden) return []
    const isDriveView = /drive\.google\.com\/file\/d\//.test(record.image || '')
    return [
      {
        ...slot,
        ...record,
        image: isDriveView || !record.image ? slot.image : record.image,
        description: record.description || slot.description,
        links: Object.keys(record.links || {}).length ? record.links : slot.links,
        order: slot.order,
      },
    ]
  })

  return {
    hasPublished: rawTeam.length > 0 || members.some((member) => !member.unpublished),
    members: members.sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999)),
  }
}

function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return ''
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('')
}

function safePhotoUrl(src) {
  if (!src) return ''
  if (src.startsWith('assets/')) return esc(src)
  return url(src)
}

function portraitPlaceholderSVG(initials, nLabel) {
  if (initials) {
    return `<span class="at-initials" aria-hidden="true">${esc(initials)}</span>`
  }
  return `<div class="at-sil-wrap" aria-hidden="true">
    <svg class="at-silhouette" viewBox="0 0 120 120" fill="none">
      <circle cx="60" cy="43" r="19" stroke="currentColor" stroke-width="1.8" opacity="0.52"/>
      <path d="M24 102c5-22 19-33 36-33s31 11 36 33" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity="0.52"/>
    </svg>
    <span class="at-slot-code">${esc(nLabel)}</span>
  </div>`
}

function droneSVG() {
  return `<svg viewBox="0 0 156 80" fill="none" aria-hidden="true" class="at-drone-svg">
    <!-- Quad arms -->
    <path d="M46 37 L18 24 M110 37 L138 24 M52 43 L24 56 M104 43 L132 56" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity="0.86"/>
    <!-- Rotor guards -->
    <circle cx="18" cy="24" r="12" stroke="currentColor" stroke-width="1.2" opacity="0.24"/>
    <circle cx="138" cy="24" r="12" stroke="currentColor" stroke-width="1.2" opacity="0.24"/>
    <!-- Propellers -->
    <g class="at-prop" transform="translate(18 24)"><ellipse cx="0" cy="0" rx="15" ry="3.2" fill="currentColor" opacity="0.48"/><circle cx="0" cy="0" r="2.6" fill="currentColor"/></g>
    <g class="at-prop" transform="translate(138 24)"><ellipse cx="0" cy="0" rx="15" ry="3.2" fill="currentColor" opacity="0.48"/><circle cx="0" cy="0" r="2.6" fill="currentColor"/></g>
    <g class="at-prop" transform="translate(24 56)"><ellipse cx="0" cy="0" rx="13" ry="2.8" fill="currentColor" opacity="0.4"/><circle cx="0" cy="0" r="2.3" fill="currentColor"/></g>
    <g class="at-prop" transform="translate(132 56)"><ellipse cx="0" cy="0" rx="13" ry="2.8" fill="currentColor" opacity="0.4"/><circle cx="0" cy="0" r="2.3" fill="currentColor"/></g>
    <!-- Machined fuselage -->
    <rect x="44" y="27" width="68" height="22" rx="11" fill="var(--surface)" stroke="currentColor" stroke-width="2"/>
    <rect x="58" y="31" width="40" height="4" rx="2" fill="currentColor" opacity="0.2"/>
    <!-- Stabilized gimbal camera eye -->
    <circle cx="78" cy="45" r="7" fill="var(--bg)" stroke="currentColor" stroke-width="1.8"/>
    <circle cx="78" cy="45" r="3" fill="var(--accent)" class="at-lens-dot"/>
    <!-- Status beacons -->
    <circle cx="53" cy="38" r="2.1" fill="var(--accent)" class="at-beacon"/>
    <circle cx="103" cy="38" r="2.1" fill="currentColor" opacity="0.45"/>
  </svg>`
}

// ── Catmull-Rom Spline Interpolation for Choreographed Drone Trajectory ─────

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t,
    t3 = t2 * t
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  )
}

function sampleSpline(points, u) {
  const n = points.length
  if (n === 0) return { x: 0, y: 0, z: 1, dx: 0, behind: false }
  if (n === 1) return { ...points[0], dx: 0 }
  const scaled = clamp(u, 0, 1) * (n - 1)
  const i = Math.min(n - 2, Math.floor(scaled))
  const lt = scaled - i
  const p0 = points[Math.max(0, i - 1)]
  const p1 = points[i]
  const p2 = points[i + 1]
  const p3 = points[Math.min(n - 1, i + 2)]

  const x = catmullRom(p0.x, p1.x, p2.x, p3.x, lt)
  const y = catmullRom(p0.y, p1.y, p2.y, p3.y, lt)
  const z = catmullRom(p0.z, p1.z, p2.z, p3.z, lt)
  const dx = p2.x - p1.x
  const behind = Boolean(lt < 0.5 ? p1.behind : p2.behind)
  return { x, y, z, dx, behind }
}

// Entrance variations cycling coherently across the 12 members
const VARIANTS = ['var-slide', 'var-rise', 'var-depth', 'var-curtain']

// ── Markup Generator for #/about ────────────────────────────────────────────

export function renderAboutHTML() {
  const editing = isEditMode()
  const { hasPublished, members } = getTeamRoster({ includeHidden: editing })
  const total = members.length
  const aboutOv = getSiteOverride('site-about') || {}
  const missionText = aboutOv.mission || CLUB_MISSION
  const visionText = aboutOv.vision || CLUB_VISION
  const leadText =
    aboutOv.intro ||
    'STEM Echelon is a student-led Tech Club driven by curiosity, collaboration, and practical discovery across science, technology, engineering, and mathematics.'
  const canEditAbout = showInlineControls('clubInfo', 'edit')
  const canAddMember = showInlineControls('team', 'create')
  const canEditTeam = showInlineControls('team', 'edit')
  const canPubTeam = showInlineControls('team', 'publish')
  const canDelTeam = showInlineControls('team', 'delete')

  return `
  <div class="at-page" id="at-page">
    <div id="at-scroll-bar" aria-hidden="true"></div>

    <!-- Lightweight choreographed SVG guide drone -->
    <div class="at-drone" id="at-drone" aria-hidden="true">${droneSVG()}</div>

    <header class="at-subnav">
      <div class="at-subnav-left">
        <button class="back" data-back>← Return</button>
        <small>Volume 01 / Team Expedition</small>
      </div>
    </header>

    <!-- Introduction -->
    <section class="at-hero" id="at-intro">
      <div class="at-hero-brand">
        <img src="assets/stem-echelon-emblem.svg" alt="STEM Echelon emblem" class="at-emblem-sm" width="52" height="52" />
        <span class="at-kicker"><i></i>STUDENT-LED TECH COMMUNITY</span>
      </div>
      <h1 tabindex="-1">THE MINDS<br/>BEHIND <em>ECHELON</em></h1>
      <p class="at-subtitle">Meet the people shaping our tech community.</p>
      <p class="at-lead">
        ${esc(leadText)}
      </p>
      ${
        canEditAbout || canAddMember
          ? `<div class="ie-card-bar">
              ${canEditAbout ? `<button type="button" class="ie-mini-btn" data-at-ie-about>Edit About Copy</button>` : ''}
              ${canAddMember ? `<button type="button" class="ie-mini-btn ie-mini-btn--prime" data-at-ie-add>+ Add Team Member</button>` : ''}
            </div>`
          : ''
      }

      <!-- Institutional identity; transparent PNG-free vector artwork for both site themes. -->
      <div class="at-college-id" aria-label="STEM Echelon at PW Institute of Innovation">
        <span class="at-college-logo">
          <img class="at-college-logo--light" src="assets/brands/pw-ioi-light.svg?v=3" alt="" width="260" height="68" loading="lazy" />
          <img class="at-college-logo--dark" src="assets/brands/pw-ioi-dark.svg?v=3" alt="" width="260" height="68" loading="lazy" />
        </span>
        <span class="at-college-caption"><span class="at-college-label">OUR COLLEGE</span><strong>A student-led Tech Club at PW Institute of Innovation.</strong></span>
      </div>

      <!-- Lightweight interactive Mission / Vision switcher -->
      <div class="at-mv-box" aria-label="Club mission and vision">
        <div class="at-mv-tabs" role="tablist">
          <button type="button" role="tab" id="at-tab-mission" class="at-mv-tab is-active" aria-selected="true" data-at-mv="mission">Mission</button>
          <button type="button" role="tab" id="at-tab-vision" class="at-mv-tab" aria-selected="false" data-at-mv="vision">Vision</button>
        </div>
        <p class="at-mv-text" id="at-mv-text">${esc(missionText)}</p>
      </div>

      ${
        !hasPublished
          ? `<p class="at-notice">Displaying ${num(total)} editable placeholder slots while real member photographs and profiles are supplied in <code>assets/members/</code> and Admin Studio. No member names, roles, or biographies have been invented.</p>`
          : ''
      }
      <div class="at-hero-cue">Scroll to begin the expedition ↓</div>
    </section>

    <!-- 12-Member Choreographed Sequence -->
    <section class="at-sequence" id="at-sequence" aria-label="Club team members">
      <div class="at-path-line" aria-hidden="true"></div>
      ${members
        .map((m, i) => {
          const nLabel = `Member ${num(i + 1)}`
          const align = i % 2 === 0 ? 'is-left' : 'is-right'
          const variant = VARIANTS[i % VARIANTS.length]
          const displayName = m.name || nLabel
          const roleText = m.role || (m.unpublished ? 'Editable placeholder' : 'Member')
          const photo = m.unpublished ? '' : safePhotoUrl(m.image)
          const stageTag =
            i < 3 ? 'APPROACH' : i < 6 ? 'ARC' : i < 9 ? 'CROSSING' : 'FINALE'
          return `
        <article class="at-member ${align} ${variant} ${m.unpublished ? 'is-unpublished' : ''}" id="at-m-${i}" data-at-idx="${i}" data-at-id="${esc(m.id)}" data-at-stage="${stageTag}">
          <div class="at-member-media">
            <button type="button" class="at-portrait-btn" data-at-open="${esc(m.id)}" aria-label="Inspect profile for ${esc(displayName)}">
              <div class="at-portrait-frame">
                ${
                  photo
                    ? `<img src="${photo}" alt="${esc(displayName)}" loading="lazy" class="at-photo" style="object-position:${esc(m.imagePosition || 'center top')}" onerror="this.hidden=true;this.nextElementSibling.hidden=false" /><div class="at-placeholder" hidden>${portraitPlaceholderSVG(initialsOf(m.name), nLabel)}</div>`
                    : `<div class="at-placeholder">${portraitPlaceholderSVG(initialsOf(m.name), nLabel)}</div>`
                }
                ${m.unpublished ? `<span class="at-unpub-tag">EDITABLE PLACEHOLDER</span>` : ''}
                ${m.hidden ? `<span class="at-unpub-tag">HIDDEN</span>` : ''}
              </div>
            </button>
          </div>
          <div class="at-member-copy">
            <span class="at-kicker"><i></i>${num(i + 1)} / ${num(total)}${m.group ? ' · ' + esc(m.group.toUpperCase()) : ''}</span>
            <h2>${esc(displayName)}</h2>
            <div class="at-role">${esc(roleText)}</div>
            ${m.description ? `<p class="at-desc">${esc(m.description)}</p>` : m.unpublished ? `<p class="at-desc at-desc-muted">Ready for biography, responsibilities, and links.</p>` : ''}
            <button type="button" class="at-open-link" data-at-open="${esc(m.id)}">Open profile →</button>
            ${
              canEditTeam || canPubTeam || canDelTeam
                ? `<div class="ie-card-bar">
                    ${canEditTeam ? `<button type="button" class="ie-mini-btn" data-at-ie-edit="${esc(m.id)}">Edit</button>` : ''}
                    ${canEditTeam && i > 0 ? `<button type="button" class="ie-mini-btn" data-at-ie-move="${esc(m.id)}:up" aria-label="Move up">↑</button>` : ''}
                    ${canEditTeam && i < members.length - 1 ? `<button type="button" class="ie-mini-btn" data-at-ie-move="${esc(m.id)}:down" aria-label="Move down">↓</button>` : ''}
                    ${canPubTeam ? `<button type="button" class="ie-mini-btn" data-at-ie-hide="${esc(m.id)}">${m.hidden ? 'Show' : 'Hide'}</button>` : ''}
                    ${canDelTeam ? `<button type="button" class="ie-mini-btn ie-mini-btn--danger" data-at-ie-del="${esc(m.id)}">Delete</button>` : ''}
                  </div>`
                : ''
            }
          </div>
        </article>`
        })
        .join('')}
    </section>

    <!-- Closing Conclusion -->
    <section class="at-outro" id="at-outro">
      <img src="assets/stem-echelon-emblem.svg" alt="STEM Echelon emblem" class="at-emblem" width="84" height="84" />
      <h2>Together, we build what’s next.</h2>
      <p class="at-subtitle">Explore club projects, connect with the community, or reach out with an idea.</p>
      <div class="at-actions">
        <button type="button" class="prime" data-page="showcase/projects">Explore Projects ↗</button>
        <button type="button" class="line" data-page="contact">Contact the Club ↗</button>
        <button type="button" class="line" data-to="library">Return to Library ↑</button>
      </div>
    </section>

    <!-- Expanded Member Profile Dialog -->
    <dialog id="at-modal" class="at-modal" aria-labelledby="at-modal-name">
      <div class="at-modal-head">
        <span class="at-kicker" id="at-modal-group"><i></i>PROFILE</span>
        <button type="button" class="line" id="at-modal-close" aria-label="Close profile">Close ×</button>
      </div>
      <div id="at-modal-body"></div>
    </dialog>
  </div>`
}

// ── Route-Scoped Mount & Cleanup Controller ─────────────────────────────────

let cleanupFn = null

export function destroyAboutTeam() {
  if (cleanupFn) {
    cleanupFn()
    cleanupFn = null
  }
  document.body.classList.remove('on-about')
}

export function mountAboutTeam() {
  destroyAboutTeam()
  const root = document.getElementById('at-page')
  if (!root) return
  document.body.classList.add('on-about')

  const { members } = getTeamRoster({ includeHidden: isEditMode() })
  const total = members.length
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const drone = document.getElementById('at-drone')
  const scrollBar = document.getElementById('at-scroll-bar')
  const railFill = document.getElementById('at-nav-rail-fill')
  const curNumEl = document.getElementById('at-cur-num')
  const selectorPop = document.getElementById('at-selector-pop')
  const selectorToggle = document.getElementById('at-selector-toggle')
  const modal = document.getElementById('at-modal')
  const cards = [...root.querySelectorAll('.at-member')]

  let followDrone = !reduced
  let activeIdx = 0
  let hoveringPortrait = false
  let lastTrigger = null
  let modalOpen = false

  // Build choreographed spline waypoints relative to viewport dimensions
  function buildFlightWaypoints(vw, vh) {
    // 0: distant intro entry -> 1: intro hover -> 2..13: members 01..12 -> 14: closing settle
    return [
      { x: vw * 0.88, y: vh * 0.14, z: 0.58, behind: false }, // distant entrance
      { x: vw * 0.72, y: vh * 0.28, z: 1.0, behind: false }, // intro settle
      // Members 01–03: gentle curved side approaches
      { x: vw * 0.56, y: vh * 0.36, z: 1.02, behind: false },
      { x: vw * 0.32, y: vh * 0.44, z: 0.96, behind: false },
      { x: vw * 0.58, y: vh * 0.4, z: 0.92, behind: true }, // passes behind frame
      // Members 04–06: wider S-shaped arcs & smooth depth pull closer
      { x: vw * 0.24, y: vh * 0.34, z: 1.18, behind: false },
      { x: vw * 0.72, y: vh * 0.46, z: 1.22, behind: false },
      { x: vw * 0.28, y: vh * 0.5, z: 0.9, behind: true },
      // Members 07–09: dynamic sweeping arcs & curved crossings
      { x: vw * 0.68, y: vh * 0.32, z: 1.08, behind: false },
      { x: vw * 0.22, y: vh * 0.54, z: 1.04, behind: false },
      { x: vw * 0.62, y: vh * 0.42, z: 0.9, behind: true },
      // Members 10–12: decelerating approach to final three
      { x: vw * 0.36, y: vh * 0.44, z: 0.98, behind: false },
      { x: vw * 0.56, y: vh * 0.48, z: 0.95, behind: false },
      { x: vw * 0.42, y: vh * 0.42, z: 0.94, behind: false },
      // Ending settle near club identity emblem
      { x: vw * 0.5 - 68, y: vh * 0.32, z: 0.88, behind: false },
    ]
  }

  let raf = 0
  let curX = 0,
    curY = 0,
    curZ = 1,
    curTilt = 0

  function computeState() {
    const vh = innerHeight,
      vw = innerWidth
    const isMobile = vw < 768
    const docMax = Math.max(1, document.documentElement.scrollHeight - vh)
    const p = clamp(scrollY / docMax)

    if (scrollBar) scrollBar.style.transform = `scaleX(${p})`
    if (railFill) railFill.style.width = `${p * 100}%`

    // Determine active member & visibility
    const centerY = vh * 0.48
    let bestIdx = 0
    let bestDist = Infinity
    cards.forEach((card, i) => {
      const r = card.getBoundingClientRect()
      const mid = r.top + r.height * 0.45
      const dist = Math.abs(mid - centerY)
      const visible = r.top < vh * 0.88 && r.bottom > vh * 0.12
      card.classList.toggle('is-visible', visible || reduced)
      if (dist < bestDist) {
        bestDist = dist
        bestIdx = i
      }
    })
    activeIdx = bestIdx
    cards.forEach((c, i) => c.classList.toggle('is-active', i === activeIdx))
    if (curNumEl) curNumEl.textContent = `${num(activeIdx + 1)} / ${num(total)}`
    root.querySelectorAll('.at-sel-btn').forEach((btn, i) => {
      btn.classList.toggle('is-current', i === activeIdx)
    })

    if (!drone) return { x: 0, y: 0, z: 1, dx: 0, behind: false }
    if (!followDrone || reduced) {
      // Parked quietly in corner in Browse Team or Reduced Motion mode
      return { x: vw - (isMobile ? 76 : 140), y: isMobile ? 124 : 118, z: isMobile ? 0.65 : 0.72, dx: 0, behind: false }
    }
    if (isMobile) {
      // Safe right-margin vertical flight path — never covers names, portraits, or buttons
      return {
        x: vw - 72,
        y: clamp(128 + p * (vh - 230), 120, vh - 108),
        z: 0.72 + Math.sin(p * Math.PI * 3) * 0.06,
        dx: 0,
        behind: false,
      }
    }
    return sampleSpline(buildFlightWaypoints(vw, vh), p)
  }

  function tick(now) {
    if (!drone) return
    const tgt = computeState()
    if (!modalOpen) {
      const f = reduced ? 1 : 0.09
      curX += (tgt.x - curX) * f
      curY += (tgt.y - curY) * f
      curZ += (tgt.z - curZ) * f
      const bank = reduced ? 0 : clamp(tgt.dx * 0.028, -11, 11) + (hoveringPortrait ? 4 : 0)
      curTilt += (bank - curTilt) * 0.12
    }
    const bob = reduced || modalOpen ? 0 : Math.sin(now / 600) * 5
    const hoverScale = hoveringPortrait ? 1.07 : 1
    drone.classList.toggle('is-behind', Boolean(tgt.behind))
    drone.classList.toggle('is-hovering', hoveringPortrait)
    drone.style.transform = `translate3d(${curX.toFixed(1)}px, ${(curY + bob).toFixed(1)}px, 0) scale(${(curZ * hoverScale).toFixed(3)}) rotate(${curTilt.toFixed(1)}deg)`
    raf = requestAnimationFrame(tick)
  }

  // Initialize cleanly at frame 0 (no teleport jump from 0,0)
  const initTgt = computeState()
  curX = initTgt.x
  curY = initTgt.y
  curZ = initTgt.z
  if (reduced) cards.forEach((c) => c.classList.add('is-visible'))

  // Hover response on portraits
  const onPointerOver = (e) => {
    if (e.target.closest('.at-portrait-btn')) hoveringPortrait = true
  }
  const onPointerOut = (e) => {
    if (e.target.closest('.at-portrait-btn')) hoveringPortrait = false
  }

  // Smooth member jump via Team Navigator
  const gotoMember = (idx) => {
    const i = clamp(idx, 0, total - 1)
    cards[i]?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
    if (selectorPop) {
      selectorPop.hidden = true
      selectorToggle?.setAttribute('aria-expanded', 'false')
    }
  }

  // Profile Modal
  const openModal = (id) => {
    const m = members.find((x) => x.id === id)
    if (!m || !modal) return
    lastTrigger = document.activeElement
    modalOpen = true
    const idx = members.indexOf(m)
    const displayName = m.name || `Member ${num(idx + 1)}`
    const photo = m.unpublished ? '' : safePhotoUrl(m.image)
    const links = Object.entries(m.links || {}).filter(([, href]) => url(href))

    document.getElementById('at-modal-group').innerHTML =
      `<i></i>${esc(m.unpublished ? `EDITABLE PLACEHOLDER · ${num(idx + 1)} / ${num(total)}` : (m.group || 'TEAM MEMBER').toUpperCase())}`

    document.getElementById('at-modal-body').innerHTML = `
      <div class="at-modal-grid">
        <div class="at-modal-photo">
          ${
            photo
              ? `<img src="${photo}" alt="${esc(displayName)}" class="at-photo" onerror="this.hidden=true;this.nextElementSibling.hidden=false" /><div class="at-placeholder" hidden>${portraitPlaceholderSVG(initialsOf(m.name), displayName)}</div>`
              : `<div class="at-placeholder">${portraitPlaceholderSVG(initialsOf(m.name), displayName)}</div>`
          }
        </div>
        <div class="at-modal-info">
          <h2 id="at-modal-name">${esc(displayName)}</h2>
          <div class="at-role">${esc(m.role || (m.unpublished ? 'Role not yet assigned' : 'Member'))}</div>
          ${m.group ? `<div class="at-team-tag">${esc(m.group)}</div>` : ''}
          ${m.description ? `<p class="pre at-desc">${esc(m.description)}</p>` : `<p class="at-desc at-desc-muted">No biography published yet. Update this profile in Admin Studio or <code>src/aboutTeam.js</code>.</p>`}
          ${m.responsibilities?.length ? `<div class="at-detail-row"><small>Responsibilities</small><ul>${m.responsibilities.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div>` : ''}
          ${m.skills?.length ? `<div class="at-detail-row"><small>Skills</small><div class="at-chips">${m.skills.map((s) => `<span>${esc(s)}</span>`).join('')}</div></div>` : ''}
          ${m.achievements?.length ? `<div class="at-detail-row"><small>Verified Achievements</small><ul>${m.achievements.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
          ${links.length ? `<div class="at-modal-links">${links.map(([lbl, href]) => `<a class="line" target="_blank" rel="noopener noreferrer" href="${url(href)}">${esc(lbl)} ↗</a>`).join('')}</div>` : ''}
        </div>
      </div>`
    if (!modal.open) modal.showModal()
    document.getElementById('at-modal-close')?.focus({ preventScroll: true })
  }

  const closeModal = () => {
    modalOpen = false
    if (modal?.open) modal.close()
    lastTrigger?.focus?.({ preventScroll: true })
  }

  const onClick = (e) => {
    const b = e.target.closest('button')
    if (e.target === modal) {
      closeModal()
      return
    }
    if (!b) return
    if (b.dataset.atOpen) {
      openModal(b.dataset.atOpen)
      return
    }
    if (b.dataset.atGoto !== undefined) {
      gotoMember(Number(b.dataset.atGoto))
      return
    }
    if (b.dataset.atIeAbout !== undefined) {
      openSiteEditor('site-about')
      return
    }
    if (b.dataset.atIeAdd !== undefined) {
      openTeamMemberEditor({ order: members.length + 1 }, true)
      return
    }
    if (b.dataset.atIeEdit) {
      const m = members.find((x) => x.id === b.dataset.atIeEdit)
      if (m) openTeamMemberEditor(m, false)
      return
    }
    if (b.dataset.atIeHide) {
      const m = members.find((x) => x.id === b.dataset.atIeHide)
      if (!m) return
      const payload = {
        section: 'team',
        name: m.name,
        role: m.role,
        group: m.group,
        order: m.order,
        image: m.image,
        imagePosition: m.imagePosition || 'center top',
        description: m.description,
        links: m.links || {},
        status: 'published',
        hidden: !m.hidden,
        updatedAt: Date.now(),
      }
      cloud.save(m.id, payload).then(() => {
        showToast(payload.hidden ? 'Member hidden.' : 'Member visible.', 'success')
        const y = scrollY
        root.closest('#chapter')?.dispatchEvent(new CustomEvent('ie-force-refresh', { bubbles: true }))
        requestAnimationFrame(() => scrollTo(0, y))
      }).catch((err) => showToast(`Failed: ${err?.code || 'error'}`, 'error'))
      return
    }
    if (b.dataset.atIeDel) {
      const m = members.find((x) => x.id === b.dataset.atIeDel)
      if (!m) return
      if (!window.confirm(`Delete or hide "${m.name || m.id}" from Firestore?`)) return
      const hasDoc = (cloud.store.records || []).some((r) => r && r.section === 'team' && r.id === m.id)
      const op = hasDoc
        ? cloud.remove(m.id, 'team')
        : cloud.save(m.id, { section: 'team', name: m.name, role: m.role, order: m.order, status: 'draft', hidden: true, updatedAt: Date.now() })
      op.then(() => {
        showToast(hasDoc ? 'Member deleted.' : 'Default member hidden via override.', 'success')
        root.closest('#chapter')?.dispatchEvent(new CustomEvent('ie-force-refresh', { bubbles: true }))
      }).catch((err) => showToast(`Failed: ${err?.code || 'error'}`, 'error'))
      return
    }
    if (b.dataset.atIeMove) {
      const [id, dir] = b.dataset.atIeMove.split(':')
      const idx = members.findIndex((x) => x.id === id)
      const swapIdx = dir === 'up' ? idx - 1 : idx + 1
      if (idx < 0 || swapIdx < 0 || swapIdx >= members.length) return
      const a = members[idx]
      const c = members[swapIdx]
      const toDoc = (m, order) => ({
        section: 'team',
        name: m.name,
        role: m.role,
        group: m.group,
        order,
        image: m.image,
        imagePosition: m.imagePosition || 'center top',
        description: m.description,
        links: m.links || {},
        status: m.status || 'published',
        hidden: Boolean(m.hidden),
        updatedAt: Date.now(),
      })
      Promise.all([
        cloud.save(a.id, toDoc(a, swapIdx + 1)),
        cloud.save(c.id, toDoc(c, idx + 1)),
      ]).then(() => {
        showToast('Member order updated.', 'success')
        root.closest('#chapter')?.dispatchEvent(new CustomEvent('ie-force-refresh', { bubbles: true }))
      }).catch((err) => showToast(`Reorder failed: ${err?.code || 'error'}`, 'error'))
      return
    }
    if (b.dataset.atMv) {
      const isMission = b.dataset.atMv === 'mission'
      const aboutOv = getSiteOverride('site-about') || {}
      document.getElementById('at-tab-mission')?.classList.toggle('is-active', isMission)
      document.getElementById('at-tab-mission')?.setAttribute('aria-selected', String(isMission))
      document.getElementById('at-tab-vision')?.classList.toggle('is-active', !isMission)
      document.getElementById('at-tab-vision')?.setAttribute('aria-selected', String(!isMission))
      const txt = document.getElementById('at-mv-text')
      if (txt) txt.textContent = isMission ? aboutOv.mission || CLUB_MISSION : aboutOv.vision || CLUB_VISION
      return
    }
    switch (b.id) {
      case 'at-modal-close':
        closeModal()
        break
    }
  }

  const onKey = (e) => {
    if (e.key === 'Escape') {
      if (modal?.open) {
        e.preventDefault()
        closeModal()
      } else if (selectorPop && !selectorPop.hidden) {
        selectorPop.hidden = true
        selectorToggle?.setAttribute('aria-expanded', 'false')
        selectorToggle?.focus()
      }
    }
  }

  root.addEventListener('click', onClick)
  root.addEventListener('pointerover', onPointerOver)
  root.addEventListener('pointerout', onPointerOut)
  addEventListener('keydown', onKey)
  modal?.addEventListener('cancel', (e) => {
    e.preventDefault()
    closeModal()
  })

  raf = requestAnimationFrame(tick)

  cleanupFn = () => {
    cancelAnimationFrame(raf)
    root.removeEventListener('click', onClick)
    root.removeEventListener('pointerover', onPointerOver)
    root.removeEventListener('pointerout', onPointerOut)
    removeEventListener('keydown', onKey)
  }
}
