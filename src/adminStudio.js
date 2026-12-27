import {
  cfg,
  store,
  signin,
  logout,
  save,
  remove,
  inbox,
  listAccess,
  saveAccess,
  deleteAccess,
  listAuditLogs,
  logAudit,
} from './cloud'
import { esc } from './content'
import { TEAM_PLACEHOLDERS } from './aboutTeam'
import {
  MODULES,
  ACTIONS,
  GOVERNANCE_KEYS,
  ROLE_LABELS,
  PRESETS,
  VALID_SECTIONS,
  emptyPermissions,
  buildPresetPermissions,
  normalizeEmail,
  sectionToModule,
  isActiveProfile,
  isMainAdmin,
  can,
  canGov,
} from './permissions'

/* -------------------------------------------------------------------------- */
/*  Safe Helpers & Constants                                                  */
/* -------------------------------------------------------------------------- */

const safeHttps = (s) => {
  if (!s || typeof s !== 'string') return ''
  try {
    const u = new URL(s.trim())
    if (u.protocol === 'https:') return u.href
  } catch {}
  return ''
}

const safeMedia = (s) => {
  if (!s || typeof s !== 'string') return ''
  const t = s.trim()
  if (!t || t.includes('..') || t.includes('\\')) return ''
  if (t.startsWith('assets/') || t.startsWith('./assets/')) return t
  return safeHttps(t)
}

const fmtDate = (raw) => {
  if (!raw) return '—'
  const ms =
    typeof raw === 'number'
      ? raw
      : typeof raw?.toMillis === 'function'
        ? raw.toMillis()
        : typeof raw?.seconds === 'number'
          ? raw.seconds * 1000
          : Date.parse(raw)
  if (!Number.isFinite(ms)) return '—'
  try {
    return new Date(ms).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return '—'
  }
}

const fmtDateTime = (raw) => {
  if (!raw) return '—'
  const ms =
    typeof raw === 'number'
      ? raw
      : typeof raw?.toMillis === 'function'
        ? raw.toMillis()
        : typeof raw?.seconds === 'number'
          ? raw.seconds * 1000
          : Date.parse(raw)
  if (!Number.isFinite(ms)) return '—'
  try {
    return new Date(ms).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return '—'
  }
}

const NAV_GROUPS = [
  {
    label: null,
    items: [{ id: 'overview', title: 'Overview' }],
  },
  {
    label: 'WEBSITE',
    items: [
      { id: 'pages', title: 'Pages & Info' },
      { id: 'team', title: 'Team & Members' },
      { id: 'events', title: 'Events' },
    ],
  },
  {
    label: 'CONTENT',
    items: [
      { id: 'stem', title: 'STEM Content' },
      { id: 'edit', title: 'Echelon Edit' },
      { id: 'showcase', title: 'Projects & Ach.' },
      { id: 'media', title: 'Media Library' },
    ],
  },
  {
    label: 'COMMUNITY',
    items: [{ id: 'feedback', title: 'Contact & Feedback' }],
  },
  {
    label: 'GOVERNANCE',
    items: [
      { id: 'access', title: 'Access & Members' },
      { id: 'audit', title: 'Audit Logs' },
    ],
  },
  {
    label: 'SYSTEM',
    items: [
      { id: 'publishing', title: 'Publishing' },
      { id: 'settings', title: 'Admin Settings' },
    ],
  },
]

const STEM_SECTIONS = [
  ['science', 'Science'],
  ['technology', 'Technology'],
  ['engineering', 'Engineering'],
  ['mathematics', 'Mathematics'],
]

const STEM_TYPES = [
  ['article', 'Article'],
  ['explainer', 'Explainer'],
  ['campaign', 'Campaign'],
  ['code', 'Code Snippet'],
  ['prompt', 'Prompt'],
  ['tool', 'Tool / Resource Link'],
  ['question', 'Question'],
]

const PAGE_SLOTS = [
  { id: 'site-home', module: 'homepage', label: 'Homepage', fields: ['headline', 'intro', 'featuredMessage', 'ctaLabel'] },
  { id: 'site-about', module: 'clubInfo', label: 'About STEM Echelon', fields: ['intro', 'mission', 'vision', 'history'] },
  { id: 'site-lab', module: 'clubInfo', label: 'The Lab', fields: ['eventsStationDesc', 'stemStationDesc', 'featuredNote'] },
  { id: 'site-library', module: 'clubInfo', label: 'Five-Volume Library', fields: ['intro', 'vol01', 'vol02', 'vol03', 'vol04', 'vol05'] },
  { id: 'site-settings', module: 'settings', label: 'Site Settings', fields: ['siteTitle', 'tagline', 'timezone', 'announcement'] },
]

const roleBadgeClass = (role) => {
  if (role === 'main_admin') return 'ad-badge ad-badge--owner'
  if (role === 'admin') return 'ad-badge ad-badge--admin'
  if (role === 'sub_admin') return 'ad-badge ad-badge--sub'
  return 'ad-badge'
}

const shortRoleLabel = (role) => {
  if (role === 'main_admin') return 'Owner (Main Admin)'
  if (role === 'admin') return 'Admin'
  if (role === 'sub_admin') return 'Sub Admin'
  return 'Custom'
}

/* -------------------------------------------------------------------------- */
/*  Auth Gate & Shell HTML                                                    */
/* -------------------------------------------------------------------------- */

export function renderAdminHTML() {
  const isCloud = Boolean(cfg)
  const isSignedIn = Boolean(store?.uid)
  const isVerified = Boolean(store?.emailVerified)
  const access = store?.access || null
  const isSuspended = Boolean(access && access.active === false)
  const isAuthorized = Boolean(isVerified && isActiveProfile(access))

  if (isCloud && !isSignedIn) {
    return `<div class="ad-root ad-root--auth" id="ad-root">
      <div class="ad-auth-box">
        <span class="ad-mono">STEM ECHELON</span>
        <h1 tabindex="-1">ADMIN STUDIO</h1>
        <p>Sign in with your pre-authorized Google account to manage club content.</p>
        <button type="button" class="ad-btn ad-btn--prime" id="ad-signin">Continue with Google</button>
        <button type="button" class="ad-link-back" data-to="home">← Return to website</button>
      </div>
    </div>`
  }

  if (isCloud && !isVerified) {
    return `<div class="ad-root ad-root--auth" id="ad-root">
      <div class="ad-auth-box">
        <span class="ad-mono ad-auth-badge ad-auth-badge--warn">EMAIL VERIFICATION REQUIRED</span>
        <h1 tabindex="-1">ADMIN STUDIO</h1>
        <p>Your Google account email is not verified. Verify your email address before accessing Admin Studio.</p>
        <code class="ad-uid">${esc(store.email || store.uid || '')}</code>
        <div class="ad-row">
          <button type="button" class="ad-btn ad-btn--line" id="ad-signout">Sign Out</button>
          <button type="button" class="ad-btn ad-btn--line" data-to="home">← Return to website</button>
        </div>
      </div>
    </div>`
  }

  if (isCloud && isSuspended) {
    return `<div class="ad-root ad-root--auth" id="ad-root">
      <div class="ad-auth-box">
        <span class="ad-mono ad-auth-badge ad-auth-badge--danger">ACCOUNT SUSPENDED</span>
        <h1 tabindex="-1">ADMIN STUDIO</h1>
        <p>Your Admin Studio access is currently suspended. Contact the Main Admin to reactivate your account.</p>
        <code class="ad-uid">${esc(store.email || '')}</code>
        <div class="ad-row">
          <button type="button" class="ad-btn ad-btn--line" id="ad-signout">Sign Out</button>
          <button type="button" class="ad-btn ad-btn--line" data-to="home">← Return to website</button>
        </div>
      </div>
    </div>`
  }

  if (isCloud && !isAuthorized) {
    return `<div class="ad-root ad-root--auth" id="ad-root">
      <div class="ad-auth-box">
        <span class="ad-mono ad-auth-badge ad-auth-badge--warn">ACCESS DENIED</span>
        <h1 tabindex="-1">ADMIN STUDIO</h1>
        <p>Signed in, but this email is not listed in <code>accessControl</code>. Ask the Main Admin to pre-authorize this email:</p>
        <code class="ad-uid">${esc(store.email || store.uid || '')}</code>
        ${store.authError ? `<p class="ad-auth-error">Lookup error: ${esc(store.authError)}</p>` : ''}
        <div class="ad-row">
          <button type="button" class="ad-btn ad-btn--line" id="ad-signout">Sign Out</button>
          <button type="button" class="ad-btn ad-btn--line" data-to="home">← Return to website</button>
        </div>
      </div>
    </div>`
  }

  const profile = isCloud ? access : null
  const isPreview = !isCloud
  const hasModAny = (mod) =>
    isPreview ||
    can(profile, mod, 'create') ||
    can(profile, mod, 'edit') ||
    can(profile, mod, 'delete') ||
    can(profile, mod, 'publish')
  const isTabAllowed = (id) => {
    if (isPreview) return true
    if (id === 'overview' || id === 'publishing') return true
    if (id === 'pages') return hasModAny('homepage') || hasModAny('clubInfo') || hasModAny('settings')
    if (id === 'team') return hasModAny('team')
    if (id === 'events') return hasModAny('events')
    if (id === 'stem') return hasModAny('stem')
    if (id === 'edit') return hasModAny('editIssues')
    if (id === 'showcase') return hasModAny('showcase')
    if (id === 'media') return hasModAny('media')
    if (id === 'feedback') return hasModAny('contact')
    if (id === 'access') return isMainAdmin(profile) || canGov(profile, 'manageAccess')
    if (id === 'audit') return isMainAdmin(profile) || canGov(profile, 'viewAuditLogs')
    if (id === 'settings') return isMainAdmin(profile) || hasModAny('settings')
    return false
  }

  return `<div class="ad-root" id="ad-root">
    <div class="ad-side" role="navigation" aria-label="Admin Studio navigation">
      <div class="ad-brand">
        <strong>STEM ECHELON</strong>
        <span class="ad-mono">ADMIN STUDIO</span>
      </div>

      <div class="ad-nav">
        ${NAV_GROUPS.map((g) => {
          const visible = g.items.filter((it) => isTabAllowed(it.id))
          if (!visible.length) return ''
          return `<div class="ad-nav-group">
            ${g.label ? `<span class="ad-nav-label">${g.label}</span>` : ''}
            ${visible
              .map(
                (it) => `<button type="button" class="${it.id === 'overview' ? 'is-active' : ''}" data-ad-tab="${it.id}">${it.title}</button>`,
              )
              .join('')}
          </div>`
        }).join('')}
      </div>

      <div class="ad-side-foot">
        <div class="ad-identity">
          <span class="ad-mono">${isCloud ? esc(ROLE_LABELS[access?.role] || access?.role || 'Authorized') : 'Local Preview Mode'}</span>
          <small>${isCloud ? esc(store.email || 'Google account connected') : 'No backend configured'}</small>
        </div>
        ${
          isCloud
            ? `<button type="button" class="ad-btn ad-btn--line ad-btn--sm" id="ad-signout">Sign Out</button>`
            : `<button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-to="home">← Exit Studio</button>`
        }
      </div>
    </div>

    <section class="ad-main" id="ad-main" aria-live="polite"></section>

    <div class="ad-modal" id="ad-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="ad-modal-title" hidden>
      <div class="ad-modal-backdrop" data-ad-modal-cancel></div>
      <div class="ad-modal-card">
        <span class="ad-mono">CONFIRM ACTION</span>
        <h2 id="ad-modal-title">Are you sure?</h2>
        <p id="ad-modal-body">This action cannot be undone.</p>
        <div class="ad-row">
          <button type="button" class="ad-btn ad-btn--line" data-ad-modal-cancel>Cancel</button>
          <button type="button" class="ad-btn ad-btn--danger" id="ad-modal-confirm">Confirm</button>
        </div>
      </div>
    </div>
  </div>`
}

/* -------------------------------------------------------------------------- */
/*  Lifecycle & Complete Management Views                                     */
/* -------------------------------------------------------------------------- */

let cleanupFns = []

export function destroyAdminStudio() {
  cleanupFns.forEach((fn) => {
    try {
      fn()
    } catch {}
  })
  cleanupFns = []
  document.body.classList.remove('on-admin')
}

export function mountAdminStudio() {
  destroyAdminStudio()
  const root = document.getElementById('ad-root')
  if (!root) return
  document.body.classList.add('on-admin')

  const on = (el, evt, fn) => {
    if (!el) return
    el.addEventListener(evt, fn)
    cleanupFns.push(() => el.removeEventListener(evt, fn))
  }

  on(document.getElementById('ad-signin'), 'click', () => signin().catch(() => {}))
  on(document.getElementById('ad-signout'), 'click', () => logout().catch(() => {}))

  const main = document.getElementById('ad-main')
  if (!main) return

  const isCloud = Boolean(cfg)
  const profile = isCloud ? store.access : null
  const hasAuth = Boolean(isCloud && isActiveProfile(profile))
  const isOwner = Boolean(hasAuth && isMainAdmin(profile))
  const isPreview = !isCloud
  const formUrl = safeHttps(window.ECHELON_CONFIG?.suggestionFormUrl || '')

  const allow = (mod, act) => Boolean(hasAuth && can(profile, mod, act))
  const allowAny = (mod) =>
    isPreview ||
    allow(mod, 'create') ||
    allow(mod, 'edit') ||
    allow(mod, 'delete') ||
    allow(mod, 'publish')
  const allowGov = (key) => (isPreview ? true : Boolean(hasAuth && canGov(profile, key)))

  let activeTab = 'overview'
  let subTab = 'projects'
  let stemDisc = 'science'
  let searchQ = ''
  let filterStatus = ''
  let editingId = null
  let editingKind = null
  let noticeMsg = ''
  let noticeTone = 'info'
  let dirtyForm = false

  // Access & Members state
  let accessRows = []
  let accessLoaded = false
  let accessError = ''
  let accessEditEmail = null // '__new__' | email
  let accessDraftPerms = emptyPermissions()
  let accessDraftRole = 'custom_authorizer'
  let accessDraftPreset = 'Custom'

  // Audit Logs state
  let auditRows = []
  let auditLoaded = false
  let auditError = ''
  let auditSearch = ''
  let auditActionFilter = ''
  let auditSectionFilter = ''

  // Confirm modal state
  let pendingConfirmFn = null
  const modal = document.getElementById('ad-confirm-modal')
  const modalTitle = document.getElementById('ad-modal-title')
  const modalBody = document.getElementById('ad-modal-body')
  const modalConfirm = document.getElementById('ad-modal-confirm')

  const openConfirm = ({ title, body, confirmLabel = 'Confirm', onConfirm }) => {
    if (!modal || !modalTitle || !modalBody || !modalConfirm) {
      if (window.confirm(body)) onConfirm()
      return
    }
    pendingConfirmFn = onConfirm
    modalTitle.textContent = title || 'Confirm action'
    modalBody.textContent = body || 'This action cannot be undone.'
    modalConfirm.textContent = confirmLabel
    modal.hidden = false
    modalConfirm.focus()
  }

  const closeConfirm = () => {
    pendingConfirmFn = null
    if (modal) modal.hidden = true
  }

  on(modal, 'click', (e) => {
    if (e.target.closest('[data-ad-modal-cancel]')) closeConfirm()
  })
  on(modalConfirm, 'click', async () => {
    const fn = pendingConfirmFn
    closeConfirm()
    if (fn) await fn()
  })
  on(document, 'keydown', (e) => {
    if (e.key === 'Escape' && modal && !modal.hidden) closeConfirm()
  })

  const onBeforeUnload = (e) => {
    if (!dirtyForm) return
    e.preventDefault()
    e.returnValue = ''
  }
  window.addEventListener('beforeunload', onBeforeUnload)
  cleanupFns.push(() => window.removeEventListener('beforeunload', onBeforeUnload))

  const recs = () => (Array.isArray(store?.records) ? store.records : [])
  const bySection = (sec) => recs().filter((r) => r && r.section === sec)
  const confirmLeaveDirty = () => !dirtyForm || window.confirm('Discard unsaved changes?')
  const setNotice = (msg, tone = 'info') => {
    noticeMsg = msg
    noticeTone = tone
  }

  const modeBar = () => `
    <div class="ad-topbar">
      <div class="ad-topbar-badges">
        <span class="ad-mode ${hasAuth ? 'ad-mode--cloud' : 'ad-mode--local'}">
          <i></i>${hasAuth ? 'Cloud Sync Active' : 'Local Preview Mode'}
        </span>
        ${
          hasAuth
            ? `<span class="${roleBadgeClass(profile.role)}">${esc(shortRoleLabel(profile.role))}${profile.preset ? ` · ${esc(profile.preset)}` : ''}</span>`
            : `<span class="ad-badge">Read-Only Preview</span>`
        }
      </div>
      ${hasAuth ? `<span class="ad-mono">${esc(store.email)}</span>` : ''}
    </div>
  `

  const statusBanner = () =>
    !hasAuth
      ? `<div class="ad-banner">Backend authentication is not configured in <code>config.js</code> (<code>firebase: null</code>). You are viewing Local Preview Mode: inspect every editor, preview the Access &amp; Audit layouts, and export JSON backups, but changes will not persist to Firestore.</div>`
      : ''

  const msgBar = () =>
    noticeMsg ? `<p class="ad-notice ad-notice--${esc(noticeTone)}" role="status">${esc(noticeMsg)}</p>` : ''

  const matchesSearchAndStatus = (r, extra = '') => {
    const effStatus = r.hidden ? 'hidden' : r.status || 'published'
    if (filterStatus && effStatus !== filterStatus) return false
    if (!searchQ.trim()) return true
    const q = searchQ.trim().toLowerCase()
    const hay = `${r.title || ''} ${r.name || ''} ${r.role || ''} ${r.topic || ''} ${r.category || ''} ${r.issueNumber || ''} ${extra}`.toLowerCase()
    return hay.includes(q)
  }

  const filterBar = (placeholder, newKind, newMod, newLabel) => `
    <div class="ad-toolbar">
      <input type="search" id="ad-search" value="${esc(searchQ)}" placeholder="${esc(placeholder)}">
      <select id="ad-f-status" aria-label="Filter by status">
        <option value="">All statuses</option>
        <option value="published" ${filterStatus === 'published' ? 'selected' : ''}>Published</option>
        <option value="draft" ${filterStatus === 'draft' ? 'selected' : ''}>Draft</option>
        <option value="hidden" ${filterStatus === 'hidden' ? 'selected' : ''}>Hidden</option>
      </select>
      ${
        newKind && allow(newMod, 'create')
          ? `<button type="button" class="ad-btn ad-btn--prime ad-btn--sm" data-ad-new="${newKind}">${esc(newLabel)}</button>`
          : ''
      }
    </div>
  `

  const saveButtons = (mod, isNew, labelPublish = 'Publish', allowArchive = false) => {
    const canDraft = isNew ? allow(mod, 'create') : allow(mod, 'edit')
    const canPub = canDraft && allow(mod, 'publish')
    const canDel = !isNew && allow(mod, 'delete')
    return `
      ${
        canPub
          ? `<label class="ad-check-inline"><input type="checkbox" name="hidden" data-ad-hidden-toggle> Hide from public site (keep hidden)</label>`
          : `<p class="ad-perm-note">Publish / visibility controls require <code>${esc(mod)}_publish</code> permission.</p>`
      }
      <div class="ad-row">
        ${canDraft ? `<button type="button" class="ad-btn ad-btn--line" data-ad-save="draft">Save Draft</button>` : ''}
        ${canPub ? `<button type="button" class="ad-btn ad-btn--prime" data-ad-save="published">${esc(labelPublish)}</button>` : ''}
        ${canPub && allowArchive ? `<button type="button" class="ad-btn ad-btn--line" data-ad-save="archive">Archive (Draft + Hidden)</button>` : ''}
        ${canDel ? `<button type="button" class="ad-btn ad-btn--danger" data-ad-delete="${esc(editingId)}" data-ad-delete-section="${esc(editingKind === 'stem' ? stemDisc : editingKind)}">Delete</button>` : ''}
        ${!canDraft && !canPub && !canDel ? `<span class="ad-perm-note">Read-only access for this module.</span>` : ''}
      </div>
    `
  }

  /* -- 1. OVERVIEW -------------------------------------------------------- */
  const renderOverview = () => {
    const all = recs()
    const published = all.filter((r) => !r.hidden && (!r.status || r.status === 'published')).length
    const drafts = all.filter((r) => r.status === 'draft').length
    const upcoming = bySection('events').filter(
      (r) => !r.hidden && (!r.status || r.status === 'published') && Date.parse(r.startDate || r.date) > Date.now(),
    ).length
    const fbState = formUrl ? 'Google Form linked' : hasAuth ? 'Firestore inbox' : 'Not configured'

    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Good to see you.</h1>
        <p>Manage club content, team profiles, events, publications, access control, and audit logs.</p>
      </div>

      <div class="ad-metrics">
        <div><span>Published</span><strong>${published}</strong></div>
        <div><span>Drafts</span><strong>${drafts}</strong></div>
        <div><span>Upcoming Events</span><strong>${upcoming}</strong></div>
        <div><span>Feedback</span><strong>${esc(fbState)}</strong></div>
      </div>

      <div class="ad-row">
        ${allow('stem', 'create') || isPreview ? `<button type="button" class="ad-btn ad-btn--prime" data-ad-quick="stem-new">Add STEM Content</button>` : ''}
        ${allow('events', 'create') || isPreview ? `<button type="button" class="ad-btn ad-btn--line" data-ad-quick="event-new">Create Event</button>` : ''}
        ${allowAny('team') ? `<button type="button" class="ad-btn ad-btn--line" data-ad-go="team">Manage Team</button>` : ''}
        ${isOwner || allowGov('manageAccess') ? `<button type="button" class="ad-btn ad-btn--line" data-ad-go="access">Access &amp; Members</button>` : ''}
        ${isOwner || allowGov('viewAuditLogs') ? `<button type="button" class="ad-btn ad-btn--line" data-ad-go="audit">Audit Logs</button>` : ''}
      </div>

      <div class="ad-sec-summary">
        <span class="ad-mono">WEBSITE COVERAGE</span>
        <div class="ad-cov-grid">
          ${allowAny('homepage') || allowAny('clubInfo') || allowAny('settings') ? `<button type="button" data-ad-go="pages"><strong>Pages &amp; Info</strong><small>Homepage, About, Lab, Library</small></button>` : ''}
          ${allowAny('team') ? `<button type="button" data-ad-go="team"><strong>Team &amp; Members</strong><small>${bySection('team').length} records</small></button>` : ''}
          ${allowAny('events') ? `<button type="button" data-ad-go="events"><strong>Events</strong><small>${bySection('events').length} records</small></button>` : ''}
          ${allowAny('stem') ? `<button type="button" data-ad-go="stem"><strong>STEM Universe</strong><small>${['science', 'technology', 'engineering', 'mathematics'].reduce((n, s) => n + bySection(s).length, 0)} records</small></button>` : ''}
          ${allowAny('editIssues') ? `<button type="button" data-ad-go="edit"><strong>Echelon Edit</strong><small>${bySection('edit').length} editions</small></button>` : ''}
          ${allowAny('showcase') ? `<button type="button" data-ad-go="showcase"><strong>Showcase</strong><small>${bySection('projects').length} projects · ${bySection('achievements').length} achievements</small></button>` : ''}
        </div>
      </div>
    </div>`
  }

  /* -- 2. PAGES & INFO ---------------------------------------------------- */
  const renderPages = () => {
    const visibleSlots = PAGE_SLOTS.filter((p) => allowAny(p.module))
    if (!visibleSlots.length) {
      main.innerHTML = `<div class="ad-view">${modeBar()}<div class="ad-empty"><strong>No page permissions assigned.</strong></div></div>`
      return
    }
    const pageRec = (id) => recs().find((r) => r.section === 'site' && r.id === id) || {}
    const selected = visibleSlots.some((p) => p.id === editingId) ? editingId : visibleSlots[0].id
    const slot = visibleSlots.find((p) => p.id === selected) || visibleSlots[0]
    const data = pageRec(slot.id)
    const isNew = !recs().some((r) => r.section === 'site' && r.id === slot.id)

    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Pages &amp; Information</h1>
        <p>Edit public-facing copy without touching code. Each slot enforces its own Firestore module permission.</p>
      </div>

      <div class="ad-subtabs">
        ${visibleSlots.map((p) => `<button type="button" class="${p.id === slot.id ? 'is-active' : ''}" data-ad-page-slot="${p.id}">${p.label}</button>`).join('')}
      </div>

      <form class="ad-editor" id="ad-form" data-kind="pages" data-id="${slot.id}" data-module="${slot.module}">
        <div class="ad-editor-head">
          <h2>${esc(slot.label)}</h2>
          <span class="ad-mono">ID: ${slot.id} · Module: ${slot.module}</span>
        </div>
        ${slot.fields
          .map(
            (f) => `<label>${esc(f.replace(/([A-Z])/g, ' $1'))}
              <textarea name="${f}" rows="${f === 'intro' || f === 'mission' || f === 'vision' || f === 'history' ? 3 : 2}" placeholder="Published ${esc(f)} text…">${esc(data[f] || '')}</textarea>
            </label>`,
          )
          .join('')}
        ${msgBar()}
        ${saveButtons(slot.module, isNew, 'Publish Page')}
      </form>
    </div>`

    const ht = main.querySelector('[data-ad-hidden-toggle]')
    if (ht) ht.checked = Boolean(data.hidden)
  }

  /* -- 3. TEAM & MEMBERS -------------------------------------------------- */
  const getMemberSocialLinks = (rec = {}) => {
    const source = rec.links && typeof rec.links === 'object' && !Array.isArray(rec.links) ? rec.links : {}
    const links = Object.entries(source).map(([label, href]) => ({ label: String(label || '').trim(), href: String(href || '').trim() })).filter((item) => item.label && item.href)
    const legacy = [['LinkedIn', rec.linkedin], ['GitHub', rec.github], ['Portfolio', rec.portfolio], ['Profile', rec.socialUrl || rec.link]]
    for (const [label, href] of legacy) if (href && !links.some((item) => item.href === String(href).trim())) links.push({ label, href: String(href).trim() })
    const seedLinks = TEAM_PLACEHOLDERS[Math.max(0, (Number(rec.order) || 1) - 1)]?.links || {}
    for (const [label, href] of Object.entries(seedLinks)) if (href && !links.some((item) => item.href === String(href).trim())) links.push({ label, href: String(href).trim() })
    return links
  }

  const renderSocialLinkRows = (rec = {}) => {
    const links = getMemberSocialLinks(rec)
    const rows = links.length ? links : [{ label: 'LinkedIn', href: '' }]
    return rows.map((item) => `
      <div class="ad-form-grid ad-social-link-row">
        <label>Platform / Label<input name="socialLabel" value="${esc(item.label)}" placeholder="e.g. LinkedIn, GitHub, Instagram"></label>
        <label>Profile URL<input name="socialHref" type="url" value="${esc(item.href)}" placeholder="https://…"></label>
        <button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-social-remove aria-label="Remove social link">Remove</button>
      </div>
    `).join('')
  }

  const renderTeam = () => {
    const members = bySection('team')
      .filter((m) => matchesSearchAndStatus(m, m.group || ''))
      .sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99))
    const isNew = editingId === '__new__'
    const rec = editingKind === 'team' && editingId && !isNew ? bySection('team').find((m) => m.id === editingId) || {} : {}

    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Team &amp; Members</h1>
        <p>Manage approved member names, roles, biographies, photographs, ordering, and visibility.</p>
      </div>

      ${
        editingKind === 'team'
          ? `<form class="ad-editor" id="ad-form" data-kind="team" data-id="${isNew ? '' : esc(editingId)}" data-module="team">
              <div class="ad-editor-head">
                <h2>${isNew ? 'Add New Member' : 'Edit Member'}</h2>
                <button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-cancel>Close ×</button>
              </div>
              <div class="ad-form-grid">
                <label>Full Name *<input name="name" required value="${esc(rec.name || rec.title || '')}" placeholder="Member full name"></label>
                <label>Role / Position<input name="role" value="${esc(rec.role || '')}" placeholder="e.g. President, Technical Lead"></label>
                <label>Group / Designation<input name="group" value="${esc(rec.group || '')}" placeholder="e.g. Core Team"></label>
                <label>Department / Discipline<input name="department" value="${esc(rec.department || '')}" placeholder="Optional"></label>
                <label>Profile Photo URL<input name="image" type="url" value="${esc(rec.image || rec.coverUrl || '')}" placeholder="https://… or assets/members/…"></label>
                <label>Photo Crop / Focal Point
                  <select name="imagePosition">
                    <option value="center top" ${(rec.imagePosition || 'center top') === 'center top' ? 'selected' : ''}>Top (faces / portraits)</option>
                    <option value="center center" ${rec.imagePosition === 'center center' ? 'selected' : ''}>Center</option>
                    <option value="center bottom" ${rec.imagePosition === 'center bottom' ? 'selected' : ''}>Bottom</option>
                  </select>
                </label>
                <label>Display Order<input name="order" type="number" min="1" value="${esc(rec.order ?? bySection('team').length + 1)}"></label>
              </div>
              <section class="ad-social-links" aria-label="Member social media links">
                <div class="ad-editor-head">
                  <h3>Social Media &amp; Portfolio Links</h3>
                  <button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-social-add>+ Add Link</button>
                </div>
                <p class="ad-perm-note">Existing saved links are loaded automatically. Add as many profiles as needed; leave unused rows blank.</p>
                <div id="ad-social-link-list">${renderSocialLinkRows(rec)}</div>
              </section>
              <label>Short Biography<textarea name="bio" rows="3" placeholder="Only publish member info with permission.">${esc(rec.bio || rec.description || rec.body || '')}</textarea></label>
              ${msgBar()}
              ${saveButtons('team', isNew, 'Publish Profile')}
            </form>`
          : ''
      }

      ${filterBar('Search team members…', 'team', 'team', '+ Add New Member')}
      ${hasAuth && allow('team', 'create') ? `<div class="ad-row"><button type="button" class="ad-btn ad-btn--line ad-btn--sm" id="ad-sync-team-defaults">Sync Default Team Slots (01–12) to Firestore</button></div>` : ''}

      ${
        members.length
          ? `<div class="ad-table-wrap"><table class="ad-table">
              <thead><tr><th>Order</th><th>Name</th><th>Role</th><th>Group</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>${members
                .map(
                  (m, idx) => `<tr>
                    <td>${esc(m.order ?? '—')}</td>
                    <td><strong>${esc(m.name || m.title || 'Unnamed')}</strong></td>
                    <td>${esc(m.role || '—')}</td>
                    <td>${esc(m.group || '—')}</td>
                    <td><span class="ad-status">${esc(m.hidden ? 'hidden' : m.status || 'published')}</span></td>
                    <td class="ad-row">
                      ${allow('team', 'edit') && idx > 0 ? `<button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-move="team:${esc(m.id)}:up" aria-label="Move up">↑</button>` : ''}
                      ${allow('team', 'edit') && idx < members.length - 1 ? `<button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-move="team:${esc(m.id)}:down" aria-label="Move down">↓</button>` : ''}
                      <button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-edit="team:${esc(m.id)}">Edit</button>
                    </td>
                  </tr>`,
                )
                .join('')}</tbody>
            </table></div>`
          : `<div class="ad-empty"><strong>No matching team records.</strong><span>Add approved member profiles above or click Sync Default Team Slots.</span></div>`
      }
    </div>`

    const ht = main.querySelector('[data-ad-hidden-toggle]')
    if (ht) ht.checked = Boolean(rec.hidden)
  }

  /* -- 4. EVENTS ---------------------------------------------------------- */
  const renderEvents = () => {
    const list = bySection('events')
      .filter((e) => matchesSearchAndStatus(e, `${e.location || ''} ${e.discipline || ''}`))
      .sort((a, b) => (Date.parse(b.startDate || b.date) || 0) - (Date.parse(a.startDate || a.date) || 0))
    const isNew = editingId === '__new__'
    const rec = editingKind === 'events' && editingId && !isNew ? bySection('events').find((e) => e.id === editingId) || {} : {}

    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Events</h1>
        <p>Create and manage schedules, registration links, locations, and cover imagery for the Events page.</p>
      </div>

      ${
        editingKind === 'events'
          ? `<form class="ad-editor" id="ad-form" data-kind="events" data-id="${isNew ? '' : esc(editingId)}" data-module="events">
              <div class="ad-editor-head">
                <h2>${isNew ? 'Create Event' : 'Edit Event'}</h2>
                <button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-cancel>Close ×</button>
              </div>
              <div class="ad-form-grid">
                <label>Event Title *<input name="title" required value="${esc(rec.title || '')}" placeholder="Workshop or challenge name"></label>
                <label>Event Date<input name="startDate" type="date" value="${esc((rec.startDate || rec.date || '').slice(0, 10))}"></label>
                <label>Start Time<input name="startTime" type="time" value="${esc(rec.startTime || '')}"></label>
                <label>End Time<input name="endTime" type="time" value="${esc(rec.endTime || '')}"></label>
                <label>Timezone<input name="timezone" value="${esc(rec.timezone || 'Asia/Kolkata')}"></label>
                <label>Location / Online Mode<input name="location" value="${esc(rec.location || '')}" placeholder="Room or online link note"></label>
                <label>Organizers<input name="organizers" value="${esc(Array.isArray(rec.organizers) ? rec.organizers.join(', ') : rec.organizers || '')}" placeholder="Comma-separated"></label>
                <label>Related STEM Discipline
                  <select name="discipline">
                    <option value="">General</option>
                    ${STEM_SECTIONS.map(([k, lbl]) => `<option value="${k}" ${rec.discipline === k ? 'selected' : ''}>${lbl}</option>`).join('')}
                  </select>
                </label>
                <label>Event Status
                  <select name="eventStatus">
                    ${['upcoming', 'ongoing', 'completed', 'cancelled'].map((s) => `<option value="${s}" ${rec.eventStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
                  </select>
                </label>
                <label>Capacity (optional)<input name="capacity" type="number" min="0" value="${esc(rec.capacity ?? '')}"></label>
                <label>Registration URL (HTTPS)<input name="registrationUrl" type="url" value="${esc(rec.registrationUrl || '')}" placeholder="https://…"></label>
                <label>Registration Deadline<input name="deadline" type="date" value="${esc((rec.deadline || '').slice(0, 10))}"></label>
                <label>Cover Image URL<input name="coverUrl" type="url" value="${esc(rec.coverUrl || rec.image || '')}" placeholder="https://…"></label>
              </div>
              <label>Short Description<textarea name="summary" rows="2">${esc(rec.summary || '')}</textarea></label>
              <label>Full Description<textarea name="description" rows="4">${esc(rec.description || rec.body || '')}</textarea></label>
              ${msgBar()}
              ${saveButtons('events', isNew, 'Publish Event')}
            </form>`
          : ''
      }

      ${filterBar('Search events…', 'events', 'events', '+ Create Event')}

      ${
        list.length
          ? `<div class="ad-table-wrap"><table class="ad-table">
              <thead><tr><th>Event</th><th>Date</th><th>Status</th><th>Publication</th><th>Actions</th></tr></thead>
              <tbody>${list
                .map(
                  (e) => `<tr>
                    <td><strong>${esc(e.title || 'Untitled')}</strong></td>
                    <td>${esc(fmtDate(e.startDate || e.date))}</td>
                    <td>${esc(e.eventStatus || 'upcoming')}</td>
                    <td><span class="ad-status">${esc(e.hidden ? 'hidden' : e.status || 'published')}</span></td>
                    <td><button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-edit="events:${esc(e.id)}">Edit</button></td>
                  </tr>`,
                )
                .join('')}</tbody>
            </table></div>`
          : `<div class="ad-empty"><strong>No matching events.</strong><span>Events published here flow directly to the Annual Event Clock.</span></div>`
      }
    </div>`

    const ht = main.querySelector('[data-ad-hidden-toggle]')
    if (ht) ht.checked = Boolean(rec.hidden)
  }

  /* -- 5. STEM CONTENT ---------------------------------------------------- */
  const renderStem = () => {
    const list = bySection(stemDisc).filter((r) => matchesSearchAndStatus(r, r.contentType || ''))
    const isNew = editingId === '__new__'
    const rec = editingKind === 'stem' && editingId && !isNew ? bySection(stemDisc).find((r) => r.id === editingId) || {} : {}
    const cType = rec.contentType || 'article'

    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">STEM Universe Content</h1>
        <p>Manage Science, Technology, Engineering, and Mathematics entries.</p>
      </div>

      <div class="ad-subtabs">
        ${STEM_SECTIONS.map(([k, lbl]) => `<button type="button" class="${k === stemDisc ? 'is-active' : ''}" data-ad-stem-disc="${k}">${lbl} (${bySection(k).length})</button>`).join('')}
      </div>

      ${
        editingKind === 'stem'
          ? `<form class="ad-editor" id="ad-form" data-kind="stem" data-id="${isNew ? '' : esc(editingId)}" data-module="stem">
              <div class="ad-editor-head">
                <h2>${isNew ? `New ${stemDisc.toUpperCase()} Entry` : 'Edit STEM Entry'}</h2>
                <button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-cancel>Close ×</button>
              </div>
              <div class="ad-form-grid">
                <label>Title *<input name="title" required value="${esc(rec.title || '')}"></label>
                <label>Discipline
                  <select name="section">
                    ${STEM_SECTIONS.map(([k, lbl]) => `<option value="${k}" ${(rec.section || stemDisc) === k ? 'selected' : ''}>${lbl}</option>`).join('')}
                  </select>
                </label>
                <label>Content Type
                  <select name="contentType" id="ad-stem-type">
                    ${STEM_TYPES.map(([k, lbl]) => `<option value="${k}" ${cType === k ? 'selected' : ''}>${lbl}</option>`).join('')}
                  </select>
                </label>
                <label>Topic<input name="topic" value="${esc(rec.topic || '')}" placeholder="e.g. Optics, Algorithms, Statics"></label>
                <label>Difficulty (optional)<input name="difficulty" value="${esc(rec.difficulty || '')}" placeholder="Intro / Intermediate / Advanced"></label>
                <label>Image / Diagram URL<input name="coverUrl" type="url" value="${esc(rec.coverUrl || rec.diagramUrl || '')}" placeholder="https://…"></label>
                <label>Source / Reference URL<input name="sourceUrl" type="url" value="${esc(rec.sourceUrl || rec.link || '')}" placeholder="https://…"></label>
                <label>File / CAD URL (optional)<input name="fileUrl" type="url" value="${esc(rec.fileUrl || '')}" placeholder="https://…"></label>
              </div>
              <label>Summary<textarea name="summary" rows="2">${esc(rec.summary || '')}</textarea></label>
              <label>Main Content / Body<textarea name="body" rows="4">${esc(rec.body || rec.description || '')}</textarea></label>
              <label>Formula (optional)<input name="formula" value="${esc(rec.formula || '')}" placeholder="e.g. n₁ sin θ₁ = n₂ sin θ₂"></label>
              <label>Code Snippet (optional)<textarea name="code" rows="4">${esc(rec.code || '')}</textarea></label>
              <label>Prompt Text (optional)<textarea name="prompt" rows="3">${esc(rec.prompt || '')}</textarea></label>
              <div class="ad-form-grid">
                <label>Question Prompt<textarea name="question" rows="2">${esc(rec.question || '')}</textarea></label>
                <label>Question Format
                  <select name="questionType">
                    ${['conceptual', 'mcq', 'numerical'].map((t) => `<option value="${t}" ${rec.questionType === t ? 'selected' : ''}>${t}</option>`).join('')}
                  </select>
                </label>
                <label>Correct Answer / Index<input name="correctAnswer" value="${esc(rec.correctAnswer ?? '')}"></label>
                <label>Tolerance / Unit<input name="acceptedUnit" value="${esc(rec.acceptedUnit || '')}"></label>
              </div>
              <label>Hint (optional)<input name="hint" value="${esc(rec.hint || '')}"></label>
              <label>Published Explanation<textarea name="explanation" rows="3">${esc(rec.explanation || '')}</textarea></label>
              ${msgBar()}
              ${saveButtons('stem', isNew, 'Publish Entry')}
            </form>`
          : ''
      }

      ${filterBar(`Search ${stemDisc} entries…`, 'stem', 'stem', `+ Add ${stemDisc} entry`)}

      ${
        list.length
          ? `<div class="ad-table-wrap"><table class="ad-table">
              <thead><tr><th>Title</th><th>Type</th><th>Topic</th><th>Status</th><th>Updated</th><th>Actions</th></tr></thead>
              <tbody>${list
                .map(
                  (r) => `<tr>
                    <td><strong>${esc(r.title)}</strong></td>
                    <td>${esc(r.contentType || 'article')}</td>
                    <td>${esc(r.topic || '—')}</td>
                    <td><span class="ad-status">${esc(r.hidden ? 'hidden' : r.status || 'published')}</span></td>
                    <td>${esc(fmtDate(r.updatedAt || r.date))}</td>
                    <td><button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-edit="stem:${esc(r.id)}">Edit</button></td>
                  </tr>`,
                )
                .join('')}</tbody>
            </table></div>`
          : `<div class="ad-empty"><strong>No matching ${esc(stemDisc)} entries.</strong></div>`
      }
    </div>`

    const ht = main.querySelector('[data-ad-hidden-toggle]')
    if (ht) ht.checked = Boolean(rec.hidden)
  }

  /* -- 6. ECHELON EDIT ---------------------------------------------------- */
  const renderEdit = () => {
    const list = bySection('edit').filter((r) => matchesSearchAndStatus(r, r.contributors || ''))
    const isNew = editingId === '__new__'
    const rec = editingKind === 'edit' && editingId && !isNew ? bySection('edit').find((r) => r.id === editingId) || {} : {}

    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">The Echelon Edit</h1>
        <p>Manage digital magazine editions, covers, PDF links, contributors, and archives.</p>
      </div>

      ${
        editingKind === 'edit'
          ? `<form class="ad-editor" id="ad-form" data-kind="edit" data-id="${isNew ? '' : esc(editingId)}" data-module="editIssues">
              <div class="ad-editor-head">
                <h2>${isNew ? 'New Edition' : 'Edit Edition'}</h2>
                <button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-cancel>Close ×</button>
              </div>
              <div class="ad-form-grid">
                <label>Edition Title *<input name="title" required value="${esc(rec.title || '')}"></label>
                <label>Issue Number<input name="issueNumber" value="${esc(rec.issueNumber || '')}" placeholder="e.g. Issue 01"></label>
                <label>Publication Date<input name="date" type="date" value="${esc((rec.date || '').slice(0, 10))}"></label>
                <label>Contributors<input name="contributors" value="${esc(rec.contributors || '')}" placeholder="Approved names"></label>
                <label>Cover Image URL<input name="coverUrl" type="url" value="${esc(rec.coverUrl || rec.image || '')}" placeholder="https://…"></label>
                <label>PDF / Google Drive URL<input name="pdfUrl" type="url" value="${esc(rec.pdfUrl || rec.link || '')}" placeholder="https://…"></label>
              </div>
              <label>Summary<textarea name="summary" rows="3">${esc(rec.summary || rec.body || '')}</textarea></label>
              ${msgBar()}
              ${saveButtons('editIssues', isNew, 'Publish Edition', true)}
            </form>`
          : ''
      }

      ${filterBar('Search editions…', 'edit', 'editIssues', '+ New Edition')}

      ${
        list.length
          ? `<div class="ad-table-wrap"><table class="ad-table">
              <thead><tr><th>Issue</th><th>Title</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>${list
                .map(
                  (r) => `<tr>
                    <td>${esc(r.issueNumber || '—')}</td>
                    <td><strong>${esc(r.title || 'Untitled')}</strong></td>
                    <td>${esc(fmtDate(r.date))}</td>
                    <td><span class="ad-status">${esc(r.hidden ? 'hidden' : r.status || 'published')}</span></td>
                    <td><button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-edit="edit:${esc(r.id)}">Edit</button></td>
                  </tr>`,
                )
                .join('')}</tbody>
            </table></div>`
          : `<div class="ad-empty"><strong>No matching editions.</strong></div>`
      }
    </div>`

    const ht = main.querySelector('[data-ad-hidden-toggle]')
    if (ht) ht.checked = Boolean(rec.hidden)
  }

  /* -- 7. PROJECTS & ACHIEVEMENTS ----------------------------------------- */
  const renderShowcaseAdmin = () => {
    const isProj = subTab === 'projects'
    const list = bySection(subTab).filter((r) => matchesSearchAndStatus(r, r.discipline || ''))
    const isNew = editingId === '__new__'
    const rec = editingKind === subTab && editingId && !isNew ? bySection(subTab).find((r) => r.id === editingId) || {} : {}
    const oppositeList = bySection(isProj ? 'achievements' : 'projects')

    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Projects &amp; Achievements</h1>
        <p>Manage the unified Showcase and cross-link projects with verified achievements by record ID.</p>
      </div>

      <div class="ad-subtabs">
        <button type="button" class="${isProj ? 'is-active' : ''}" data-ad-sh-tab="projects">Projects (${bySection('projects').length})</button>
        <button type="button" class="${!isProj ? 'is-active' : ''}" data-ad-sh-tab="achievements">Achievements (${bySection('achievements').length})</button>
      </div>

      ${
        editingKind === subTab
          ? `<form class="ad-editor" id="ad-form" data-kind="${subTab}" data-id="${isNew ? '' : esc(editingId)}" data-module="showcase">
              <div class="ad-editor-head">
                <h2>${isNew ? (isProj ? 'New Project' : 'New Achievement') : isProj ? 'Edit Project' : 'Edit Achievement'}</h2>
                <button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-cancel>Close ×</button>
              </div>
              <div class="ad-form-grid">
                <label>Title *<input name="title" required value="${esc(rec.title || '')}"></label>
                <label>Category / Discipline<input name="category" value="${esc(rec.category || rec.discipline || '')}"></label>
                <label>${isProj ? 'Tech Stack' : 'Achievement Date'}<input name="${isProj ? 'technologies' : 'achievementDate'}" type="${isProj ? 'text' : 'date'}" value="${esc(isProj ? (Array.isArray(rec.technologies) ? rec.technologies.join(', ') : rec.technologies || '') : (rec.achievementDate || '').slice(0, 10))}"></label>
                <label>Contributors (approved)<input name="contributors" value="${esc(Array.isArray(rec.creators) ? rec.creators.join(', ') : rec.teamName || rec.contributors || '')}"></label>
                <label>Cover Image URL<input name="coverUrl" type="url" value="${esc(rec.coverUrl || rec.image || '')}" placeholder="https://…"></label>
                <label>${isProj ? 'Live Website URL' : 'Official Result URL'}<input name="${isProj ? 'liveUrl' : 'officialResultUrl'}" type="url" value="${esc(isProj ? rec.liveUrl || '' : rec.officialResultUrl || '')}" placeholder="https://…"></label>
                <label>${isProj ? 'Repository / Docs URL' : 'Certificate URL'}<input name="${isProj ? 'repoUrl' : 'certificateUrl'}" type="url" value="${esc(isProj ? rec.repoUrl || '' : rec.certificateUrl || '')}" placeholder="https://…"></label>
                <label>${isProj ? 'Related Achievement' : 'Related Project'}
                  <select name="${isProj ? 'relatedAchievementId' : 'relatedProjectId'}">
                    <option value="">None</option>
                    ${oppositeList
                      .map((o) => {
                        const selId = isProj ? rec.relatedAchievementId : rec.relatedProjectId
                        return `<option value="${esc(o.id)}" ${selId === o.id ? 'selected' : ''}>${esc(o.title)}</option>`
                      })
                      .join('')}
                  </select>
                </label>
              </div>
              <label>Description / Summary<textarea name="summary" rows="3">${esc(rec.summary || rec.description || '')}</textarea></label>
              ${msgBar()}
              ${saveButtons('showcase', isNew, isProj ? 'Publish Project' : 'Publish Achievement')}
            </form>`
          : ''
      }

      ${filterBar(`Search ${subTab}…`, subTab, 'showcase', isProj ? '+ New Project' : '+ New Achievement')}

      ${
        list.length
          ? `<div class="ad-table-wrap"><table class="ad-table">
              <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead>
              <tbody>${list
                .map(
                  (r) => `<tr>
                    <td><strong>${esc(r.title || 'Untitled')}</strong></td>
                    <td>${esc(r.category || r.discipline || '—')}</td>
                    <td><span class="ad-status">${esc(r.hidden ? 'hidden' : r.status || 'published')}</span></td>
                    <td>${esc(fmtDate(r.updatedAt || r.achievementDate || r.date))}</td>
                    <td><button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-edit="${subTab}:${esc(r.id)}">Edit</button></td>
                  </tr>`,
                )
                .join('')}</tbody>
            </table></div>`
          : `<div class="ad-empty"><strong>No matching ${subTab}.</strong></div>`
      }
    </div>`

    const ht = main.querySelector('[data-ad-hidden-toggle]')
    if (ht) ht.checked = Boolean(rec.hidden)
  }

  /* -- 8. MEDIA LIBRARY --------------------------------------------------- */
  const renderMedia = () => {
    const mediaList = bySection('media').filter((m) => matchesSearchAndStatus(m, m.url || ''))
    const canCreateMedia = allow('media', 'create')
    const canPubMedia = canCreateMedia && allow('media', 'publish')
    const canDelMedia = allow('media', 'delete')

    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Media Library</h1>
        <p>Register approved HTTPS image/PDF URLs or existing <code>assets/</code> files (Spark free-tier friendly — no paid Storage required).</p>
      </div>

      ${
        canCreateMedia || isPreview
          ? `<form class="ad-editor" id="ad-form" data-kind="media" data-id="" data-module="media">
              <div class="ad-editor-head"><h2>Register Media Reference</h2></div>
              <div class="ad-form-grid">
                <label>Display Title *<input name="title" required placeholder="e.g. Lab Workshop Cover"></label>
                <label>Media URL (HTTPS or assets/…) *<input name="url" required placeholder="https://… or assets/…"></label>
                <label>Alt Text<input name="alt" placeholder="Accessible description"></label>
                <label>Type
                  <select name="mediaType"><option value="image">Image (JPEG/PNG/WebP)</option><option value="pdf">PDF Document</option></select>
                </label>
              </div>
              ${msgBar()}
              <div class="ad-row">
                ${canCreateMedia ? `<button type="button" class="ad-btn ad-btn--line" data-ad-save="draft">Save Draft</button>` : ''}
                ${canPubMedia ? `<button type="button" class="ad-btn ad-btn--prime" data-ad-save="published">Publish Media Entry</button>` : ''}
                ${!canCreateMedia ? `<span class="ad-perm-note">Preview mode — configure Firebase to save media entries.</span>` : ''}
              </div>
            </form>`
          : ''
      }

      ${filterBar('Search media references…', '', 'media', '')}

      ${
        mediaList.length
          ? `<div class="ad-media-grid">${mediaList
              .map((m) => {
                const src = safeMedia(m.url)
                return `<article class="ad-media-card">
                  ${m.mediaType !== 'pdf' && src ? `<img src="${esc(src)}" alt="${esc(m.alt || m.title)}">` : `<div class="ad-media-pdf">PDF</div>`}
                  <strong>${esc(m.title)}</strong>
                  <small>${esc(m.url)}</small>
                  <div class="ad-row" style="margin-top:auto;">
                    <span class="ad-status">${esc(m.hidden ? 'hidden' : m.status || 'published')}</span>
                    ${canDelMedia ? `<button type="button" class="ad-btn ad-btn--danger ad-btn--sm" data-ad-delete="${esc(m.id)}" data-ad-delete-section="media">Delete</button>` : ''}
                  </div>
                </article>`
              })
              .join('')}</div>`
          : `<div class="ad-empty"><strong>No matching media references.</strong></div>`
      }
    </div>`
  }

  /* -- 9. CONTACT & FEEDBACK ---------------------------------------------- */
  const renderFeedback = async () => {
    const contactRec = recs().find((r) => r.section === 'contact' && r.id === 'site-contact') || {}
    const isNew = !recs().some((r) => r.section === 'contact' && r.id === 'site-contact')

    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Contact &amp; Feedback</h1>
        <p>Manage official contact information and access visitor feedback submissions.</p>
      </div>

      <div class="ad-fb-card">
        <span class="ad-mono">COMMUNITY FEEDBACK DESTINATION</span>
        ${
          formUrl
            ? `<p>Google Form / Sheet is connected in <code>config.js</code>.</p>
               <a class="ad-btn ad-btn--prime" href="${esc(formUrl)}" target="_blank" rel="noopener noreferrer">Open Feedback Responses ↗</a>`
            : hasAuth
              ? `<div id="ad-inbox-host">Loading feedback inbox…</div>`
              : `<p>No feedback destination configured yet. Paste an HTTPS Google Form URL into <code>window.ECHELON_CONFIG.suggestionFormUrl</code> in <code>config.js</code>.</p>`
        }
      </div>

      <form class="ad-editor" id="ad-form" data-kind="contact" data-id="site-contact" data-module="contact">
        <div class="ad-editor-head"><h2>Public Contact Settings</h2></div>
        <div class="ad-form-grid">
          <label>Club Contact Email<input name="email" type="email" value="${esc(contactRec.email || '')}" placeholder="Official club email"></label>
          <label>Location (optional)<input name="location" value="${esc(contactRec.location || '')}" placeholder="Campus / Building"></label>
          <label>Primary Social Link<input name="socialUrl" type="url" value="${esc(contactRec.socialUrl || '')}" placeholder="https://…"></label>
          <label>Website URL<input name="websiteUrl" type="url" value="${esc(contactRec.websiteUrl || '')}" placeholder="https://…"></label>
        </div>
        <label>Short Contact Description<textarea name="body" rows="2" placeholder="Public contact instructions…">${esc(contactRec.body || '')}</textarea></label>
        ${msgBar()}
        ${saveButtons('contact', isNew, 'Save & Publish Contact')}
      </form>
    </div>`

    const ht = main.querySelector('[data-ad-hidden-toggle]')
    if (ht) ht.checked = Boolean(contactRec.hidden)

    if (hasAuth && (allow('contact', 'edit') || allow('contact', 'delete'))) {
      try {
        const list = await inbox()
        const host = main.querySelector('#ad-inbox-host')
        if (!host) return
        host.innerHTML = list.length
          ? list.map((m) => `<div class="ad-inbox-row"><span class="ad-mono">${esc(m.kind || 'Feedback')}</span><p>${esc(m.message || '')}</p><small>${esc(m.email || '')}</small></div>`).join('')
          : '<p>No submissions yet.</p>'
      } catch {
        const host = main.querySelector('#ad-inbox-host')
        if (host) host.textContent = 'Could not load inbox.'
      }
    }
  }

  /* -- 10. ACCESS & MEMBERS ----------------------------------------------- */
  const loadAccessData = async () => {
    if (!hasAuth) {
      accessLoaded = true
      return
    }
    try {
      accessRows = (await listAccess()).sort((a, b) => (a.role === 'main_admin' ? -1 : b.role === 'main_admin' ? 1 : String(a.email).localeCompare(String(b.email))))
      accessError = ''
    } catch (err) {
      accessError = err?.code || 'Failed to load accessControl collection.'
    }
    accessLoaded = true
  }

  const canCallerEditAccessRow = (row) => {
    if (!hasAuth || !row) return false
    if (normalizeEmail(row.email) === store.email) return false
    if (row.role === 'main_admin') return false
    if (isOwner) return true
    if (allowGov('manageAccess') && row.role === 'custom_authorizer') return true
    return false
  }

  const renderAccess = async () => {
    if (!accessLoaded) {
      main.innerHTML = `<div class="ad-view">${modeBar()}<div class="ad-empty"><strong>Loading access control list…</strong></div></div>`
      await loadAccessData()
    }

    const editRow =
      accessEditEmail && accessEditEmail !== '__new__'
        ? accessRows.find((r) => normalizeEmail(r.email) === accessEditEmail) || null
        : null
    const isNewAccess = accessEditEmail === '__new__'
    const canManage = isOwner || allowGov('manageAccess')
    const allowedRoles = isOwner ? ['admin', 'sub_admin', 'custom_authorizer'] : ['custom_authorizer']
    const allowedPresets = isOwner
      ? PRESETS.filter((p) => p !== 'Owner')
      : ['Events Lead', 'Echelon Edit Writer', 'Showcase Moderator', 'Custom']

    const renderMatrix = () => `
      <div class="ad-perm-wrap">
        <table class="ad-perm-table">
          <thead>
            <tr>
              <th>Module</th>
              ${ACTIONS.map((a) => `<th>${a[0].toUpperCase() + a.slice(1)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${MODULES.map(
              (mod) => `<tr>
                <td><strong>${esc(mod.label)}</strong><small>${esc(mod.id)}</small></td>
                ${ACTIONS.map((act) => {
                  const key = `${mod.id}_${act}`
                  const callerHas = isOwner || Boolean(profile?.permissions?.[key])
                  const checked = Boolean(accessDraftPerms[key])
                  const disabled = !canManage || (!isOwner && !callerHas)
                  return `<td>
                    <label class="ad-check-cell">
                      <input type="checkbox" data-ad-perm="${key}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} aria-label="${esc(mod.label)} ${act}">
                    </label>
                  </td>`
                }).join('')}
              </tr>`,
            ).join('')}
          </tbody>
        </table>
      </div>

      ${
        isOwner
          ? `<div class="ad-gov-box">
              <span class="ad-mono">GOVERNANCE PERMISSIONS (OWNER ONLY TO ASSIGN)</span>
              <div class="ad-gov-grid">
                ${GOVERNANCE_KEYS.map((g) => {
                  const isDisabled = g.id === 'manageAdmins'
                  return `<label class="ad-check-inline">
                    <input type="checkbox" data-ad-perm="${g.id}" ${accessDraftPerms[g.id] ? 'checked' : ''} ${isDisabled ? 'disabled' : ''}>
                    <span>${esc(g.label)}</span>
                  </label>`
                }).join('')}
              </div>
            </div>`
          : `<p class="ad-perm-note">Governance flags are strictly controlled by the Main Admin (Owner).</p>`
      }
    `

    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Access &amp; Members</h1>
        <p>Pre-authorize team members by Google email before their first login, assign presets, and configure granular module permissions.</p>
      </div>
      ${msgBar()}
      ${accessError ? `<p class="ad-notice ad-notice--error">${esc(accessError)}</p>` : ''}

      ${
        isPreview
          ? `<div class="ad-fb-card">
              <span class="ad-mono">LOCAL PREVIEW</span>
              <p>Connect Firebase in <code>config.js</code> and sign in as <code>main_admin</code> to add/edit live <code>accessControl</code> members. Rules strictly enforce email verification, prevent self-escalation, and protect <code>main_admin</code>.</p>
            </div>`
          : ''
      }

      ${
        (isNewAccess || editRow) && canManage
          ? `<form class="ad-editor" id="ad-access-form" data-is-new="${isNewAccess ? '1' : '0'}">
              <div class="ad-editor-head">
                <h2>${isNewAccess ? 'Pre-Authorize Member / Admin' : `Edit Access: ${esc(editRow.email)}`}</h2>
                <button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-access-cancel>Close ×</button>
              </div>
              <div class="ad-form-grid">
                <label>Google Email *<input name="email" type="email" required ${editRow ? 'readonly' : ''} value="${esc(editRow?.email || '')}" placeholder="member@pwioi.com"></label>
                <label>Display Name<input name="displayName" value="${esc(editRow?.displayName || '')}" placeholder="Full Name"></label>
                <label>Role
                  <select name="role" id="ad-access-role">
                    ${allowedRoles.map((r) => `<option value="${r}" ${accessDraftRole === r ? 'selected' : ''}>${esc(shortRoleLabel(r))}</option>`).join('')}
                  </select>
                </label>
                <label>Preset
                  <select name="preset" id="ad-access-preset">
                    ${allowedPresets.map((p) => `<option value="${p}" ${accessDraftPreset === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
                  </select>
                </label>
              </div>
              <label class="ad-check-inline">
                <input type="checkbox" name="active" ${!editRow || editRow.active !== false ? 'checked' : ''}>
                Account Active (uncheck to suspend access immediately)
              </label>

              ${renderMatrix()}

              <div class="ad-row">
                <button type="button" class="ad-btn ad-btn--prime" id="ad-access-save">${isNewAccess ? 'Grant Access' : 'Save Permissions'}</button>
                ${
                  editRow && canCallerEditAccessRow(editRow)
                    ? `<button type="button" class="ad-btn ad-btn--danger" data-ad-access-delete="${esc(editRow.email)}">Revoke &amp; Delete</button>`
                    : ''
                }
              </div>
            </form>`
          : ''
      }

      ${
        hasAuth && canManage
          ? `<div class="ad-toolbar">
              <button type="button" class="ad-btn ad-btn--prime ad-btn--sm" id="ad-access-new">+ Add Member / Admin</button>
              <button type="button" class="ad-btn ad-btn--line ad-btn--sm" id="ad-access-refresh">Refresh List</button>
            </div>`
          : ''
      }

      ${
        hasAuth
          ? accessRows.length
            ? `<div class="ad-table-wrap"><table class="ad-table">
                <thead><tr><th>Member</th><th>Role</th><th>Preset</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>${accessRows
                  .map((r) => {
                    const isSelf = normalizeEmail(r.email) === store.email
                    const editable = canCallerEditAccessRow(r)
                    return `<tr>
                      <td><strong>${esc(r.displayName || '—')}</strong><br><small class="ad-cell-sub">${esc(r.email)}</small></td>
                      <td><span class="${roleBadgeClass(r.role)}">${esc(shortRoleLabel(r.role))}</span></td>
                      <td>${esc(r.preset || 'Custom')}</td>
                      <td><span class="ad-badge ${r.active === false ? 'ad-badge--danger' : 'ad-badge--active'}">${r.active === false ? 'Suspended' : 'Active'}</span></td>
                      <td class="ad-row">
                        ${isSelf ? `<span class="ad-perm-note">You (locked)</span>` : ''}
                        ${editable ? `<button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-access-edit="${esc(r.email)}">Edit</button>` : ''}
                        ${editable ? `<button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-access-toggle="${esc(r.email)}">${r.active === false ? 'Reactivate' : 'Suspend'}</button>` : ''}
                        ${!isSelf && !editable ? `<span class="ad-perm-note">Protected</span>` : ''}
                      </td>
                    </tr>`
                  })
                  .join('')}</tbody>
              </table></div>`
            : `<div class="ad-empty"><strong>No accessControl records found.</strong></div>`
          : ''
      }
    </div>`
  }

  /* -- 11. AUDIT LOGS ----------------------------------------------------- */
  const loadAuditData = async () => {
    if (!hasAuth) {
      auditLoaded = true
      return
    }
    try {
      auditRows = await listAuditLogs(150)
      auditError = ''
    } catch (err) {
      auditError = err?.code || 'Failed to load audit logs.'
    }
    auditLoaded = true
  }

  const renderAudit = async () => {
    if (!auditLoaded) {
      main.innerHTML = `<div class="ad-view">${modeBar()}<div class="ad-empty"><strong>Loading audit logs…</strong></div></div>`
      await loadAuditData()
    }
    const filtered = auditRows.filter((l) => {
      if (auditActionFilter && l.action !== auditActionFilter) return false
      if (auditSectionFilter && (l.section || '') !== auditSectionFilter) return false
      if (auditSearch.trim()) {
        const q = auditSearch.trim().toLowerCase()
        const hay = `${l.actorEmail || ''} ${l.actorRole || ''} ${l.action || ''} ${l.section || ''} ${l.targetId || ''} ${l.summary || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    const actions = [...new Set(auditRows.map((r) => r.action).filter(Boolean))]
    const sections = [...new Set(auditRows.map((r) => r.section).filter(Boolean))]

    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Audit Logs</h1>
        <p>Immutable append-only activity log of content updates, publishing, access changes, and backups.</p>
      </div>
      ${auditError ? `<p class="ad-notice ad-notice--error">${esc(auditError)}</p>` : ''}

      <div class="ad-toolbar">
        <input type="search" id="ad-audit-search" value="${esc(auditSearch)}" placeholder="Search actor, summary, target…">
        <select id="ad-audit-action" aria-label="Filter by action">
          <option value="">All actions</option>
          ${actions.map((a) => `<option value="${esc(a)}" ${auditActionFilter === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}
        </select>
        <select id="ad-audit-section" aria-label="Filter by section">
          <option value="">All sections</option>
          ${sections.map((s) => `<option value="${esc(s)}" ${auditSectionFilter === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
        </select>
        ${hasAuth ? `<button type="button" class="ad-btn ad-btn--line ad-btn--sm" id="ad-audit-refresh">Refresh</button>` : ''}
      </div>

      ${
        isPreview
          ? `<div class="ad-empty"><strong>Preview Mode.</strong><span>Connect Firebase to record and inspect immutable audit logs.</span></div>`
          : filtered.length
            ? `<div class="ad-table-wrap"><table class="ad-table">
                <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Section</th><th>Summary</th></tr></thead>
                <tbody>${filtered
                  .map(
                    (l) => `<tr>
                      <td>${esc(fmtDateTime(l.createdAt))}</td>
                      <td><strong>${esc(l.actorEmail || '—')}</strong><br><small class="ad-cell-sub">${esc(shortRoleLabel(l.actorRole))}</small></td>
                      <td><span class="ad-status">${esc(l.action || '—')}</span></td>
                      <td>${esc(l.section || l.targetType || '—')}</td>
                      <td>${esc(l.summary || '')}</td>
                    </tr>`,
                  )
                  .join('')}</tbody>
              </table></div>`
            : `<div class="ad-empty"><strong>No matching audit events.</strong></div>`
      }
    </div>`
  }

  /* -- 12. PUBLISHING & BACKUP -------------------------------------------- */
  const renderPublishing = () => {
    const all = recs()
    const published = all.filter((r) => !r.hidden && (!r.status || r.status === 'published')).length
    const drafts = all.filter((r) => r.status === 'draft').length
    const canBackup = isPreview || isOwner || allowGov('backupRestore')

    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Publishing &amp; Backups</h1>
        <p>Export or restore JSON backups. Imports normalize <code>hidden</code> and <code>status</code> so public queries stay consistent.</p>
      </div>
      ${msgBar()}
      <div class="ad-metrics">
        <div><span>Published records</span><strong>${published}</strong></div>
        <div><span>Draft records</span><strong>${drafts}</strong></div>
        <div><span>Persistence backend</span><strong>${hasAuth ? 'Firebase connected' : 'Local preview'}</strong></div>
      </div>
      <div class="ad-fb-card">
        <span class="ad-mono">SEED DEFAULTS TO FIRESTORE</span>
        <p>Write all default static site copy (Homepage, About, Lab, Library, Contact) and the 12 team member slots into Firestore so you can edit, hide, or reorder every item live.</p>
        <button type="button" class="ad-btn ad-btn--prime" id="ad-sync-all-defaults" ${hasAuth && (isOwner || allow('team', 'create') || allow('clubInfo', 'create')) ? '' : 'disabled'}>Sync All Defaults to Firestore</button>
      </div>
      <div class="ad-fb-card">
        <span class="ad-mono">JSON BACKUP EXPORT</span>
        <p>Download all loaded records as a JSON file (or paste into <code>config.js</code> <code>entries</code> for static fallback).</p>
        <button type="button" class="ad-btn ad-btn--prime" id="ad-export-json" ${canBackup ? '' : 'disabled'}>Export JSON Backup ↓</button>
      </div>
      <div class="ad-fb-card">
        <span class="ad-mono">JSON IMPORT / RESTORE</span>
        <p>Upload a previously exported JSON array to restore entries into Firestore (requires <code>backupRestore</code>).</p>
        <input type="file" id="ad-import-file" accept="application/json,.json" ${hasAuth && canBackup ? '' : 'disabled'}>
        ${!hasAuth ? `<p class="ad-perm-note">Disabled in Local Preview Mode.</p>` : !canBackup ? `<p class="ad-perm-note">Requires <code>backupRestore</code> permission.</p>` : ''}
      </div>
    </div>`
  }

  /* -- 13. ADMIN SETTINGS ------------------------------------------------- */
  const renderSettings = () => {
    main.innerHTML = `<div class="ad-view">
      ${modeBar()}
      <div class="ad-head">
        <h1 tabindex="-1">Admin Settings</h1>
        <p>Authentication status, timezone defaults, and deployment summary.</p>
      </div>
      <div class="ad-fb-card">
        <span class="ad-mono">AUTHENTICATION &amp; AUTHORIZATION</span>
        <p>${hasAuth ? 'Google Sign-In is active with email-verified RBAC enforced in firestore.rules.' : 'Firebase is not configured yet (firebase: null). Follow ADMIN_SETUP.md to connect your Spark-plan Firebase project.'}</p>
        <p>Default site timezone: <code>Asia/Kolkata</code></p>
        <p>Public feedback URL: <code>${formUrl ? esc(formUrl) : 'Not configured'}</code></p>
        <p>Hosting target: <code>Vercel static (dist/)</code></p>
      </div>
    </div>`
  }

  const renderActive = () => {
    root.querySelectorAll('[data-ad-tab]').forEach((b) => b.classList.toggle('is-active', b.dataset.adTab === activeTab))
    if (activeTab === 'overview') renderOverview()
    else if (activeTab === 'pages') renderPages()
    else if (activeTab === 'team') renderTeam()
    else if (activeTab === 'events') renderEvents()
    else if (activeTab === 'stem') renderStem()
    else if (activeTab === 'edit') renderEdit()
    else if (activeTab === 'showcase') renderShowcaseAdmin()
    else if (activeTab === 'media') renderMedia()
    else if (activeTab === 'feedback') renderFeedback()
    else if (activeTab === 'access') renderAccess()
    else if (activeTab === 'audit') renderAudit()
    else if (activeTab === 'publishing') renderPublishing()
    else renderSettings()
  }

  /* -- Event Wiring ------------------------------------------------------- */
  root.querySelectorAll('[data-ad-tab]').forEach((btn) => {
    on(btn, 'click', () => {
      if (!confirmLeaveDirty()) return
      dirtyForm = false
      activeTab = btn.dataset.adTab
      editingId = null
      editingKind = null
      searchQ = ''
      filterStatus = ''
      setNotice('')
      renderActive()
    })
  })

  on(main, 'input', (e) => {
    if (e.target.closest('#ad-form') || e.target.closest('#ad-access-form')) dirtyForm = true
    if (e.target.id === 'ad-search') {
      searchQ = e.target.value
      const pos = e.target.selectionStart
      renderActive()
      const el = main.querySelector('#ad-search')
      if (el) {
        el.focus()
        el.setSelectionRange(pos, pos)
      }
    }
    if (e.target.id === 'ad-audit-search') {
      auditSearch = e.target.value
      const pos = e.target.selectionStart
      renderAudit()
      const el = main.querySelector('#ad-audit-search')
      if (el) {
        el.focus()
        el.setSelectionRange(pos, pos)
      }
    }
  })

  on(main, 'change', async (e) => {
    if (e.target.id === 'ad-f-status') {
      filterStatus = e.target.value
      renderActive()
      return
    }
    if (e.target.id === 'ad-audit-action') {
      auditActionFilter = e.target.value
      renderAudit()
      return
    }
    if (e.target.id === 'ad-audit-section') {
      auditSectionFilter = e.target.value
      renderAudit()
      return
    }
    if (e.target.id === 'ad-access-role') {
      accessDraftRole = e.target.value
      dirtyForm = true
      return
    }
    if (e.target.id === 'ad-access-preset') {
      accessDraftPreset = e.target.value
      if (accessDraftPreset !== 'Custom') {
        const next = buildPresetPermissions(accessDraftPreset)
        if (!isOwner) {
          for (const g of GOVERNANCE_KEYS) next[g.id] = false
          for (const k of Object.keys(next)) {
            if (!profile?.permissions?.[k]) next[k] = false
          }
        }
        accessDraftPerms = next
      }
      dirtyForm = true
      renderAccess()
      return
    }
    if (e.target.dataset?.adPerm) {
      accessDraftPerms[e.target.dataset.adPerm] = e.target.checked
      accessDraftPreset = 'Custom'
      const presetEl = main.querySelector('#ad-access-preset')
      if (presetEl) presetEl.value = 'Custom'
      dirtyForm = true
      return
    }
    if (e.target.id === 'ad-import-file' && hasAuth) {
      const file = e.target.files?.[0]
      if (!file) return
      try {
        const parsed = JSON.parse(await file.text())
        if (!Array.isArray(parsed)) throw new Error('JSON must be an array of entry objects.')
        let imported = 0
        for (const raw of parsed) {
          if (!raw || !VALID_SECTIONS.includes(raw.section)) continue
          const mod = sectionToModule(raw.section, raw.id || '')
          if (!mod || !allow(mod, 'create')) continue
          const normalized = {
            ...raw,
            status: raw.status === 'draft' ? 'draft' : 'published',
            hidden: Boolean(raw.hidden),
            updatedAt: Date.now(),
          }
          delete normalized.id
          await save(raw.id || null, normalized)
          imported++
        }
        await logAudit({
          action: 'backup_import',
          targetType: 'system',
          targetId: file.name,
          summary: `Imported ${imported} records from ${file.name}`,
        })
        setNotice(`Imported ${imported} records successfully.`, 'success')
      } catch (err) {
        setNotice(`Import failed: ${err?.message || 'Invalid JSON file.'}`, 'error')
      }
      e.target.value = ''
      renderPublishing()
    }
  })

  on(main, 'click', (e) => {
    const addSocial = e.target.closest('[data-ad-social-add]')
    if (addSocial) {
      const host = main.querySelector('#ad-social-link-list')
      if (!host) return
      host.insertAdjacentHTML('beforeend', `
        <div class="ad-form-grid ad-social-link-row">
          <label>Platform / Label<input name="socialLabel" placeholder="e.g. LinkedIn, GitHub, Instagram"></label>
          <label>Profile URL<input name="socialHref" type="url" placeholder="https://…"></label>
          <button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-social-remove aria-label="Remove social link">Remove</button>
        </div>
      `)
      dirtyForm = true
      return
    }
    const removeSocial = e.target.closest('[data-ad-social-remove]')
    if (removeSocial) {
      removeSocial.closest('.ad-social-link-row')?.remove()
      dirtyForm = true
      return
    }
  })

  on(main, 'click', async (e) => {
    const go = e.target.closest('[data-ad-go]')
    if (go) {
      if (!confirmLeaveDirty()) return
      dirtyForm = false
      activeTab = go.dataset.adGo
      editingId = null
      editingKind = null
      setNotice('')
      renderActive()
      return
    }
    const quick = e.target.closest('[data-ad-quick]')
    if (quick) {
      if (!confirmLeaveDirty()) return
      dirtyForm = false
      if (quick.dataset.adQuick === 'stem-new') {
        activeTab = 'stem'; editingKind = 'stem'; editingId = '__new__'
      } else if (quick.dataset.adQuick === 'event-new') {
        activeTab = 'events'; editingKind = 'events'; editingId = '__new__'
      }
      renderActive()
      return
    }
    const pageSlot = e.target.closest('[data-ad-page-slot]')
    if (pageSlot) {
      if (!confirmLeaveDirty()) return
      dirtyForm = false
      editingId = pageSlot.dataset.adPageSlot
      renderPages()
      return
    }
    const sd = e.target.closest('[data-ad-stem-disc]')
    if (sd) {
      if (!confirmLeaveDirty()) return
      dirtyForm = false
      stemDisc = sd.dataset.adStemDisc
      editingId = null; editingKind = null
      renderStem()
      return
    }
    const sh = e.target.closest('[data-ad-sh-tab]')
    if (sh) {
      if (!confirmLeaveDirty()) return
      dirtyForm = false
      subTab = sh.dataset.adShTab
      editingId = null; editingKind = null
      renderShowcaseAdmin()
      return
    }
    const nb = e.target.closest('[data-ad-new]')
    if (nb) {
      editingKind = nb.dataset.adNew
      editingId = '__new__'
      setNotice('')
      renderActive()
      return
    }
    const eb = e.target.closest('[data-ad-edit]')
    if (eb) {
      const [k, id] = eb.dataset.adEdit.split(':')
      editingKind = k
      editingId = id
      setNotice('')
      renderActive()
      return
    }
    if (e.target.closest('[data-ad-cancel]')) {
      if (!confirmLeaveDirty()) return
      dirtyForm = false; editingId = null; editingKind = null; setNotice('')
      renderActive()
      return
    }

    // Sync Default Seed Items into Firestore
    if (e.target.closest('#ad-sync-team-defaults') && hasAuth) {
      let synced = 0
      try {
        for (const slot of TEAM_PLACEHOLDERS) {
          if ((store.records || []).some((r) => r && r.section === 'team' && r.id === slot.id)) continue
          await save(slot.id, {
            section: 'team',
            name: slot.name,
            role: slot.role,
            group: slot.group,
            order: slot.order,
            image: slot.image,
            imagePosition: 'center top',
            bio: slot.description,
            description: slot.description,
            links: slot.links || {},
            status: 'published',
            hidden: false,
            updatedAt: Date.now(),
          })
          synced++
        }
        setNotice(`Synced ${synced} default team records to Firestore.`, 'success')
      } catch (err) {
        setNotice(`Sync failed: ${err?.code || 'check permissions.'}`, 'error')
      }
      renderTeam()
      return
    }
    if (e.target.closest('#ad-sync-all-defaults') && hasAuth) {
      let synced = 0
      try {
        const siteDefaults = [
          { id: 'site-home', section: 'site', mod: 'homepage', data: { headline: 'STEM Echelon', intro: 'We’re a student community exploring science, technology, engineering and mathematics through hands-on projects and challenges.', featuredMessage: 'PW IOI / Student-led Tech Club', ctaLabel: 'Explore the lab ↓' } },
          { id: 'site-about', section: 'site', mod: 'clubInfo', data: { intro: 'STEM Echelon is a student-led Tech Club driven by curiosity, collaboration, and practical discovery across science, technology, engineering, and mathematics.', mission: 'To encourage curiosity, strengthen technical and analytical skills, and create opportunities for students to learn, experiment, collaborate, and build solutions to real-world problems.', vision: 'To develop an active tech community where students can transform their ideas into projects, develop confidence through practical experience, and inspire one another to explore new possibilities.' } },
          { id: 'site-lab', section: 'site', mod: 'clubInfo', data: { featuredNote: 'Discover upcoming events or explore the four STEM disciplines. Choose a station to begin.' } },
          { id: 'site-library', section: 'site', mod: 'clubInfo', data: { intro: 'Choose a book and open the door inside to visit its chapter.' } },
          { id: 'site-contact', section: 'contact', mod: 'contact', data: { heading: 'YOUR VOICE MATTERS.', lead: 'Share an idea, suggestion, or website feedback directly with our team.' } },
        ]
        for (const item of siteDefaults) {
          if (!allow(item.mod, 'create')) continue
          if ((store.records || []).some((r) => r && r.id === item.id)) continue
          await save(item.id, { section: item.section, ...item.data, status: 'published', hidden: false, updatedAt: Date.now() })
          synced++
        }
        if (allow('team', 'create')) {
          for (const slot of TEAM_PLACEHOLDERS) {
            if ((store.records || []).some((r) => r && r.section === 'team' && r.id === slot.id)) continue
            await save(slot.id, {
              section: 'team',
              name: slot.name,
              role: slot.role,
              group: slot.group,
              order: slot.order,
              image: slot.image,
              imagePosition: 'center top',
              bio: slot.description,
              description: slot.description,
              links: slot.links || {},
              status: 'published',
              hidden: false,
              updatedAt: Date.now(),
            })
            synced++
          }
        }
        setNotice(`Synced ${synced} default site & team records to Firestore.`, 'success')
      } catch (err) {
        setNotice(`Sync failed: ${err?.code || 'check permissions.'}`, 'error')
      }
      renderPublishing()
      return
    }

    // Reorder rows (↑ / ↓)
    const moveBtn = e.target.closest('[data-ad-move]')
    if (moveBtn && hasAuth) {
      const [sec, id, dir] = moveBtn.dataset.adMove.split(':')
      const list = bySection(sec).sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999))
      const idx = list.findIndex((x) => x.id === id)
      const swapIdx = dir === 'up' ? idx - 1 : idx + 1
      if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) return
      const a = list[idx]
      const b = list[swapIdx]
      const ordA = Number.isFinite(Number(a.order)) ? Number(a.order) : idx + 1
      const ordB = Number.isFinite(Number(b.order)) ? Number(b.order) : swapIdx + 1
      try {
        await save(a.id, { ...a, order: ordA === ordB ? swapIdx + 1 : ordB, status: a.status || 'published', hidden: Boolean(a.hidden) })
        await save(b.id, { ...b, order: ordA === ordB ? idx + 1 : ordA, status: b.status || 'published', hidden: Boolean(b.hidden) })
        setNotice('Order updated.', 'success')
      } catch (err) {
        setNotice(`Reorder failed: ${err?.code || 'error'}`, 'error')
      }
      renderActive()
      return
    }

    // Export JSON Backup
    if (e.target.closest('#ad-export-json')) {
      const blob = new Blob([JSON.stringify(recs(), null, 2)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'stem-echelon-backup.json'
      a.click()
      URL.revokeObjectURL(a.href)
      if (hasAuth) {
        logAudit({
          action: 'backup_export',
          targetType: 'system',
          targetId: 'stem-echelon-backup.json',
          summary: `Exported ${recs().length} records to JSON`,
        })
      }
      return
    }

    // Content Delete (with Confirm Modal)
    const delBtn = e.target.closest('[data-ad-delete]')
    if (delBtn && hasAuth) {
      const delId = delBtn.dataset.adDelete
      const delSec = delBtn.dataset.adDeleteSection || ''
      openConfirm({
        title: 'Delete record?',
        body: `Permanently delete this ${delSec || 'entry'} (${delId})? This cannot be undone.`,
        confirmLabel: 'Delete Permanently',
        onConfirm: async () => {
          try {
            await remove(delId, delSec)
            dirtyForm = false; editingId = null; editingKind = null
            setNotice('Record deleted.', 'success')
          } catch (err) {
            setNotice(`Delete failed: ${err?.code || 'check permissions.'}`, 'error')
          }
          renderActive()
        },
      })
      return
    }

    // Content Save (Draft / Publish / Archive)
    const saveBtn = e.target.closest('[data-ad-save]')
    if (saveBtn && hasAuth) {
      const form = main.querySelector('#ad-form')
      if (!form) return
      const fd = new FormData(form)
      const data = Object.fromEntries(fd.entries())
      const kind = form.dataset.kind
      if (kind === 'pages') data.section = 'site'
      else if (kind === 'stem') data.section = data.section || stemDisc
      else data.section = kind

      if (data.section === 'team' && Object.prototype.hasOwnProperty.call(data, 'bio')) {
        const bioText = String(data.bio || '').trim()
        data.bio = bioText
        data.description = bioText
        const links = {}
        let invalidSocialUrl = false
        form.querySelectorAll('.ad-social-link-row').forEach((row) => {
          const label = String(row.querySelector('[name="socialLabel"]')?.value || '').trim()
          const href = String(row.querySelector('[name="socialHref"]')?.value || '').trim()
          if (!label || !href) return
          if (!/^https:\/\//i.test(href)) {
            invalidSocialUrl = true
            row.querySelector('[name="socialHref"]')?.focus()
            return
          }
          links[label] = href
        })
        if (invalidSocialUrl) {
          setNotice('Social profile links must use HTTPS. Please correct the highlighted link.', 'error')
          return
        }
        data.links = links
        delete data.socialUrl
      }

      const isArchive = saveBtn.dataset.adSave === 'archive'
      const hiddenEl = form.querySelector('[data-ad-hidden-toggle]')
      data.status = isArchive ? 'draft' : saveBtn.dataset.adSave === 'draft' ? 'draft' : 'published'
      data.hidden = isArchive ? true : Boolean(hiddenEl?.checked)
      data.updatedAt = Date.now()
      try {
        await save(form.dataset.id || null, data)
        dirtyForm = false
        setNotice(
          isArchive
            ? 'Archived (saved as hidden draft).'
            : data.status === 'published'
              ? 'Published successfully.'
              : 'Draft saved.',
          'success',
        )
        editingId = null; editingKind = null
      } catch (err) {
        setNotice(`Save failed: ${err?.code || 'check permissions.'}`, 'error')
      }
      renderActive()
      return
    }

    // Access & Members actions
    if (e.target.closest('#ad-access-new')) {
      accessEditEmail = '__new__'
      accessDraftRole = 'custom_authorizer'
      accessDraftPreset = 'Custom'
      accessDraftPerms = emptyPermissions()
      setNotice('')
      renderAccess()
      return
    }
    if (e.target.closest('#ad-access-refresh')) {
      accessLoaded = false
      renderAccess()
      return
    }
    if (e.target.closest('[data-ad-access-cancel]')) {
      if (!confirmLeaveDirty()) return
      dirtyForm = false
      accessEditEmail = null
      setNotice('')
      renderAccess()
      return
    }
    const ae = e.target.closest('[data-ad-access-edit]')
    if (ae) {
      const target = accessRows.find((r) => normalizeEmail(r.email) === ae.dataset.adAccessEdit)
      if (!target) return
      accessEditEmail = normalizeEmail(target.email)
      accessDraftRole = target.role || 'custom_authorizer'
      accessDraftPreset = target.preset || 'Custom'
      accessDraftPerms = { ...emptyPermissions(), ...(target.permissions || {}) }
      setNotice('')
      renderAccess()
      return
    }
    const at = e.target.closest('[data-ad-access-toggle]')
    if (at && hasAuth) {
      const target = accessRows.find((r) => normalizeEmail(r.email) === at.dataset.adAccessToggle)
      if (!target || !canCallerEditAccessRow(target)) return
      const nextActive = target.active === false
      try {
        await saveAccess(target.email, { ...target, active: nextActive }, false)
        accessLoaded = false
        setNotice(`${target.email} ${nextActive ? 'reactivated' : 'suspended'}.`, 'success')
      } catch (err) {
        setNotice(`Update failed: ${err?.code || 'check permissions.'}`, 'error')
      }
      renderAccess()
      return
    }
    const ad = e.target.closest('[data-ad-access-delete]')
    if (ad && hasAuth) {
      const email = normalizeEmail(ad.dataset.adAccessDelete)
      openConfirm({
        title: 'Revoke access?',
        body: `Remove ${email} from accessControl? They will lose Admin Studio access immediately.`,
        confirmLabel: 'Revoke & Delete',
        onConfirm: async () => {
          try {
            await deleteAccess(email)
            dirtyForm = false
            accessEditEmail = null
            accessLoaded = false
            setNotice(`Revoked access for ${email}.`, 'success')
          } catch (err) {
            setNotice(`Revoke failed: ${err?.code || 'check permissions.'}`, 'error')
          }
          renderAccess()
        },
      })
      return
    }
    if (e.target.closest('#ad-access-save') && hasAuth) {
      const form = main.querySelector('#ad-access-form')
      if (!form) return
      const isNewAccess = form.dataset.isNew === '1'
      const email = normalizeEmail(form.elements.email.value)
      if (!email || !email.includes('@')) {
        setNotice('Enter a valid email address.', 'error')
        renderAccess()
        return
      }
      if (email === store.email) {
        setNotice('You cannot modify your own role or permissions.', 'error')
        renderAccess()
        return
      }
      const role = isOwner ? form.elements.role.value : 'custom_authorizer'
      const perms = { ...emptyPermissions(), ...accessDraftPerms }
      if (!isOwner) {
        for (const g of GOVERNANCE_KEYS) perms[g.id] = false
        for (const k of Object.keys(perms)) {
          if (!profile?.permissions?.[k]) perms[k] = false
        }
      } else {
        perms.manageAdmins = false
      }
      try {
        await saveAccess(
          email,
          {
            email,
            displayName: String(form.elements.displayName.value || '').trim(),
            role,
            preset: form.elements.preset.value || 'Custom',
            active: Boolean(form.elements.active.checked),
            permissions: perms,
          },
          isNewAccess,
        )
        dirtyForm = false
        accessEditEmail = null
        accessLoaded = false
        setNotice(`Access saved for ${email}.`, 'success')
      } catch (err) {
        setNotice(`Save failed: ${err?.code || 'check permissions.'}`, 'error')
      }
      renderAccess()
      return
    }

    if (e.target.closest('#ad-audit-refresh')) {
      auditLoaded = false
      renderAudit()
    }
  })

  renderActive()
}
