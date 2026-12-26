import { cfg, store, signin, logout, save, remove, inbox } from './cloud'
import { esc } from './content'
import { ROLE_LABELS, can, isActiveProfile } from './permissions'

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
  const ms = typeof raw === 'number' ? raw : Date.parse(raw)
  if (!Number.isFinite(ms)) return '—'
  try {
    return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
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
  { id: 'site-home', label: 'Homepage', fields: ['headline', 'intro', 'featuredMessage', 'ctaLabel'] },
  { id: 'site-about', label: 'About STEM Echelon', fields: ['intro', 'mission', 'vision', 'history'] },
  { id: 'site-lab', label: 'The Lab', fields: ['eventsStationDesc', 'stemStationDesc', 'featuredNote'] },
  { id: 'site-library', label: 'Five-Volume Library', fields: ['intro', 'vol01', 'vol02', 'vol03', 'vol04', 'vol05'] },
]

/* -------------------------------------------------------------------------- */
/*  Auth Gate & Shell HTML                                                    */
/* -------------------------------------------------------------------------- */

export function renderAdminHTML() {
  const hasAuth = Boolean(cfg)
  const isSignedIn = Boolean(store?.uid)
  const isVerified = Boolean(store?.emailVerified)
  const access = store?.access || null
  const isSuspended = Boolean(access && access.active === false)
  const isAuthorized = Boolean(isVerified && isActiveProfile(access))

  if (hasAuth && !isSignedIn) {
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

  if (hasAuth && !isVerified) {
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

  if (hasAuth && isSuspended) {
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

  if (hasAuth && !isAuthorized) {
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

  return `<div class="ad-root" id="ad-root">
    <!-- Left narrow navigation sidebar (uses <div> to avoid global <aside> CSS collision) -->
    <div class="ad-side" role="navigation" aria-label="Admin Studio navigation">
      <div class="ad-brand">
        <strong>STEM ECHELON</strong>
        <span class="ad-mono">ADMIN STUDIO</span>
      </div>

      <div class="ad-nav">
        ${NAV_GROUPS.map(
          (g) => `<div class="ad-nav-group">
            ${g.label ? `<span class="ad-nav-label">${g.label}</span>` : ''}
            ${g.items
              .map(
                (it) => `<button type="button" class="${it.id === 'overview' ? 'is-active' : ''}" data-ad-tab="${it.id}">${it.title}</button>`,
              )
              .join('')}
          </div>`,
        ).join('')}
      </div>

      <div class="ad-side-foot">
        <div class="ad-identity">
          <span class="ad-mono">${hasAuth ? esc(ROLE_LABELS[access?.role] || access?.role || 'Authorized') : 'Preview Mode'}</span>
          <small>${hasAuth ? esc(store.email || 'Google account connected') : 'No backend configured'}</small>
        </div>
        ${
          hasAuth
            ? `<button type="button" class="ad-btn ad-btn--line ad-btn--sm" id="ad-signout">Sign Out</button>`
            : `<button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-to="home">← Exit Studio</button>`
        }
      </div>
    </div>

    <!-- Broad main workspace -->
    <section class="ad-main" id="ad-main" aria-live="polite"></section>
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

  const hasAuth = Boolean(cfg && isActiveProfile(store?.access))
  const formUrl = safeHttps(window.ECHELON_CONFIG?.suggestionFormUrl || '')
  let activeTab = 'overview'
  let subTab = 'projects' // for showcase (projects | achievements)
  let stemDisc = 'science'
  let searchQ = ''
  let filterStatus = ''
  let editingId = null
  let editingKind = null // 'team' | 'events' | 'stem' | 'edit' | 'projects' | 'achievements' | 'media' | 'pages' | 'contact'
  let noticeMsg = ''
  let dirtyForm = false

  const recs = () => (Array.isArray(store?.records) ? store.records : [])
  const bySection = (sec) => recs().filter((r) => r && r.section === sec)
  const confirmLeaveDirty = () => !dirtyForm || window.confirm('Discard unsaved changes?')

  const statusBanner = () =>
    !hasAuth
      ? `<div class="ad-banner">Backend authentication and publishing persistence are not configured in <code>config.js</code>. You can inspect all editors and export JSON backups, but changes cannot publish to public visitors yet.</div>`
      : ''

  const msgBar = () => (noticeMsg ? `<p class="ad-notice" role="status">${esc(noticeMsg)}</p>` : '')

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
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Good to see you.</h1>
        <p>Manage every section, team profile, event, publication, and feedback channel from one workspace.</p>
      </div>

      <div class="ad-metrics">
        <div><span>Published</span><strong>${published}</strong></div>
        <div><span>Drafts</span><strong>${drafts}</strong></div>
        <div><span>Upcoming Events</span><strong>${upcoming}</strong></div>
        <div><span>Feedback</span><strong>${esc(fbState)}</strong></div>
      </div>

      <div class="ad-row">
        <button type="button" class="ad-btn ad-btn--prime" data-ad-quick="stem-new">Add Content</button>
        <button type="button" class="ad-btn ad-btn--line" data-ad-quick="event-new">Create Event</button>
        <button type="button" class="ad-btn ad-btn--line" data-ad-go="team">Manage Team</button>
        <button type="button" class="ad-btn ad-btn--line" data-ad-go="feedback">View Feedback</button>
      </div>

      <div class="ad-sec-summary">
        <span class="ad-mono">WEBSITE COVERAGE</span>
        <div class="ad-cov-grid">
          <button type="button" data-ad-go="pages"><strong>Pages &amp; Info</strong><small>Homepage, About, Lab, Library</small></button>
          <button type="button" data-ad-go="team"><strong>Team &amp; Members</strong><small>${bySection('team').length} records</small></button>
          <button type="button" data-ad-go="events"><strong>Events</strong><small>${bySection('events').length} records</small></button>
          <button type="button" data-ad-go="stem"><strong>STEM Universe</strong><small>${['science', 'technology', 'engineering', 'mathematics'].reduce((n, s) => n + bySection(s).length, 0)} records</small></button>
          <button type="button" data-ad-go="edit"><strong>Echelon Edit</strong><small>${bySection('edit').length} editions</small></button>
          <button type="button" data-ad-go="showcase"><strong>Showcase</strong><small>${bySection('projects').length} projects · ${bySection('achievements').length} achievements</small></button>
        </div>
      </div>
    </div>`
  }

  /* -- 2. PAGES & INFO ---------------------------------------------------- */
  const renderPages = () => {
    const pageRec = (id) => recs().find((r) => r.section === 'site' && r.id === id) || {}
    const selected = editingId || PAGE_SLOTS[0].id
    const slot = PAGE_SLOTS.find((p) => p.id === selected) || PAGE_SLOTS[0]
    const data = pageRec(slot.id)

    main.innerHTML = `<div class="ad-view">
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Pages &amp; Information</h1>
        <p>Edit public-facing copy and metadata without modifying site code or breaking the 5-volume library structure.</p>
      </div>

      <div class="ad-subtabs">
        ${PAGE_SLOTS.map((p) => `<button type="button" class="${p.id === slot.id ? 'is-active' : ''}" data-ad-page-slot="${p.id}">${p.label}</button>`).join('')}
      </div>

      <form class="ad-editor" id="ad-form" data-kind="pages" data-id="${slot.id}">
        <div class="ad-editor-head">
          <h2>${esc(slot.label)}</h2>
          <span class="ad-mono">ID: ${slot.id}</span>
        </div>
        ${slot.fields
          .map(
            (f) => `<label>${esc(f.replace(/([A-Z])/g, ' $1'))}
              <textarea name="${f}" rows="${f === 'intro' || f === 'mission' || f === 'vision' || f === 'history' ? 3 : 2}" placeholder="Published ${esc(f)} text…">${esc(data[f] || '')}</textarea>
            </label>`,
          )
          .join('')}
        ${msgBar()}
        <div class="ad-row">
          <button type="button" class="ad-btn ad-btn--line" data-ad-save="draft" ${hasAuth ? '' : 'disabled'}>Save Draft</button>
          <button type="button" class="ad-btn ad-btn--prime" data-ad-save="published" ${hasAuth ? '' : 'disabled'}>Publish</button>
        </div>
      </form>
    </div>`
  }

  /* -- 3. TEAM & MEMBERS -------------------------------------------------- */
  const renderTeam = () => {
    const members = bySection('team').sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99))
    const rec = editingKind === 'team' && editingId && editingId !== '__new__' ? members.find((m) => m.id === editingId) || {} : {}

    main.innerHTML = `<div class="ad-view">
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Team &amp; Members</h1>
        <p>Manage approved member names, roles, biographies, photographs, ordering, and visibility.</p>
      </div>

      ${
        editingKind === 'team'
          ? `<form class="ad-editor" id="ad-form" data-kind="team" data-id="${editingId === '__new__' ? '' : esc(editingId)}">
              <div class="ad-editor-head">
                <h2>${editingId === '__new__' ? 'Add New Member' : 'Edit Member'}</h2>
                <button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-cancel>Close ×</button>
              </div>
              <div class="ad-form-grid">
                <label>Full Name *<input name="name" required value="${esc(rec.name || rec.title || '')}" placeholder="Member full name"></label>
                <label>Role / Position<input name="role" value="${esc(rec.role || '')}" placeholder="e.g. President, Technical Lead"></label>
                <label>Group / Designation<input name="group" value="${esc(rec.group || '')}" placeholder="e.g. Core Team"></label>
                <label>Department / Discipline<input name="department" value="${esc(rec.department || '')}" placeholder="Optional"></label>
                <label>Profile Photo URL<input name="image" type="url" value="${esc(rec.image || rec.coverUrl || '')}" placeholder="https://… or assets/members/…"></label>
                <label>Display Order<input name="order" type="number" min="1" value="${esc(rec.order ?? members.length + 1)}"></label>
                <label>Portfolio / Social URL<input name="socialUrl" type="url" value="${esc(rec.socialUrl || '')}" placeholder="https://…"></label>
                <label>Status
                  <select name="status">
                    <option value="draft" ${rec.status === 'draft' ? 'selected' : ''}>Draft</option>
                    <option value="published" ${!rec.status || rec.status === 'published' ? 'selected' : ''}>Published</option>
                    <option value="hidden" ${rec.status === 'hidden' ? 'selected' : ''}>Hidden</option>
                  </select>
                </label>
              </div>
              <label>Short Biography<textarea name="bio" rows="3" placeholder="Only publish member info with permission.">${esc(rec.bio || rec.description || '')}</textarea></label>
              ${msgBar()}
              <div class="ad-row">
                <button type="button" class="ad-btn ad-btn--line" data-ad-save="draft" ${hasAuth ? '' : 'disabled'}>Save Draft</button>
                <button type="button" class="ad-btn ad-btn--prime" data-ad-save="published" ${hasAuth ? '' : 'disabled'}>Publish Profile</button>
                ${editingId !== '__new__' ? `<button type="button" class="ad-btn ad-btn--danger" data-ad-delete="${esc(editingId)}" ${hasAuth ? '' : 'disabled'}>Remove</button>` : ''}
              </div>
            </form>`
          : ''
      }

      <div class="ad-toolbar">
        <button type="button" class="ad-btn ad-btn--prime ad-btn--sm" data-ad-new="team">+ Add New Member</button>
      </div>

      ${
        members.length
          ? `<div class="ad-table-wrap"><table class="ad-table">
              <thead><tr><th>Order</th><th>Name</th><th>Role</th><th>Group</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>${members
                .map(
                  (m) => `<tr>
                    <td>${esc(m.order ?? '—')}</td>
                    <td><strong>${esc(m.name || m.title || 'Unnamed')}</strong></td>
                    <td>${esc(m.role || '—')}</td>
                    <td>${esc(m.group || '—')}</td>
                    <td><span class="ad-status">${esc(m.hidden ? 'hidden' : m.status || 'published')}</span></td>
                    <td><button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-edit="team:${esc(m.id)}">Edit</button></td>
                  </tr>`,
                )
                .join('')}</tbody>
            </table></div>`
          : `<div class="ad-empty"><strong>No team records stored yet.</strong><span>Add approved member profiles above. Never publish personal photos without permission.</span></div>`
      }
    </div>`
  }

  /* -- 4. EVENTS ---------------------------------------------------------- */
  const renderEvents = () => {
    const list = bySection('events').sort((a, b) => (Date.parse(b.startDate || b.date) || 0) - (Date.parse(a.startDate || a.date) || 0))
    const rec = editingKind === 'events' && editingId && editingId !== '__new__' ? list.find((e) => e.id === editingId) || {} : {}

    main.innerHTML = `<div class="ad-view">
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Events</h1>
        <p>Create and manage schedules, registration links, locations, and cover imagery for the Events page.</p>
      </div>

      ${
        editingKind === 'events'
          ? `<form class="ad-editor" id="ad-form" data-kind="events" data-id="${editingId === '__new__' ? '' : esc(editingId)}">
              <div class="ad-editor-head">
                <h2>${editingId === '__new__' ? 'Create Event' : 'Edit Event'}</h2>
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
              <div class="ad-row">
                <button type="button" class="ad-btn ad-btn--line" data-ad-save="draft" ${hasAuth ? '' : 'disabled'}>Save Draft</button>
                <button type="button" class="ad-btn ad-btn--prime" data-ad-save="published" ${hasAuth ? '' : 'disabled'}>Publish Event</button>
                ${editingId !== '__new__' ? `<button type="button" class="ad-btn ad-btn--danger" data-ad-delete="${esc(editingId)}" ${hasAuth ? '' : 'disabled'}>Delete</button>` : ''}
              </div>
            </form>`
          : ''
      }

      <div class="ad-toolbar">
        <button type="button" class="ad-btn ad-btn--prime ad-btn--sm" data-ad-new="events">+ Create Event</button>
      </div>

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
                    <td><span class="ad-status">${esc(e.status || 'published')}</span></td>
                    <td><button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-edit="events:${esc(e.id)}">Edit</button></td>
                  </tr>`,
                )
                .join('')}</tbody>
            </table></div>`
          : `<div class="ad-empty"><strong>No events created yet.</strong><span>Events published here flow directly to the Annual Event Clock.</span></div>`
      }
    </div>`
  }

  /* -- 5. STEM CONTENT (Progressive Disclosure by Content Type) ----------- */
  const renderStem = () => {
    const list = bySection(stemDisc).filter((r) => {
      if (filterStatus && (r.status || 'published') !== filterStatus) return false
      if (searchQ && !`${r.title || ''} ${r.topic || ''} ${r.contentType || ''}`.toLowerCase().includes(searchQ.toLowerCase())) return false
      return true
    })
    const rec = editingKind === 'stem' && editingId && editingId !== '__new__' ? bySection(stemDisc).find((r) => r.id === editingId) || {} : {}
    const cType = rec.contentType || 'article'

    main.innerHTML = `<div class="ad-view">
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">STEM Universe Content</h1>
        <p>Manage Science, Technology, Engineering, and Mathematics entries with content-type-specific fields.</p>
      </div>

      <div class="ad-subtabs">
        ${STEM_SECTIONS.map(([k, lbl]) => `<button type="button" class="${k === stemDisc ? 'is-active' : ''}" data-ad-stem-disc="${k}">${lbl} (${bySection(k).length})</button>`).join('')}
      </div>

      ${
        editingKind === 'stem'
          ? `<form class="ad-editor" id="ad-form" data-kind="stem" data-id="${editingId === '__new__' ? '' : esc(editingId)}">
              <div class="ad-editor-head">
                <h2>${editingId === '__new__' ? `New ${stemDisc.toUpperCase()} Entry` : 'Edit STEM Entry'}</h2>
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
              <label>Formula (Mathematics / Physics optional)<input name="formula" value="${esc(rec.formula || '')}" placeholder="e.g. n₁ sin θ₁ = n₂ sin θ₂"></label>
              <label>Code Snippet (for Code type)<textarea name="code" rows="4">${esc(rec.code || '')}</textarea></label>
              <label>Prompt Text (for Prompt type)<textarea name="prompt" rows="3">${esc(rec.prompt || '')}</textarea></label>
              <div class="ad-form-grid">
                <label>Question Prompt (for Question type)<textarea name="question" rows="2">${esc(rec.question || '')}</textarea></label>
                <label>Question Format
                  <select name="questionType">
                    ${['conceptual', 'mcq', 'numerical'].map((t) => `<option value="${t}" ${rec.questionType === t ? 'selected' : ''}>${t}</option>`).join('')}
                  </select>
                </label>
                <label>Correct Answer / Index<input name="correctAnswer" value="${esc(rec.correctAnswer ?? '')}" placeholder="Number or MCQ 0-based index"></label>
                <label>Tolerance / Unit<input name="acceptedUnit" value="${esc(rec.acceptedUnit || '')}" placeholder="e.g. m/s, N·m"></label>
              </div>
              <label>Hint (optional)<input name="hint" value="${esc(rec.hint || '')}"></label>
              <label>Published Explanation / Worked Solution<textarea name="explanation" rows="3">${esc(rec.explanation || '')}</textarea></label>
              ${msgBar()}
              <div class="ad-row">
                <button type="button" class="ad-btn ad-btn--line" data-ad-save="draft" ${hasAuth ? '' : 'disabled'}>Save Draft</button>
                <button type="button" class="ad-btn ad-btn--prime" data-ad-save="published" ${hasAuth ? '' : 'disabled'}>Publish</button>
                ${editingId !== '__new__' ? `<button type="button" class="ad-btn ad-btn--danger" data-ad-delete="${esc(editingId)}" ${hasAuth ? '' : 'disabled'}>Delete</button>` : ''}
              </div>
            </form>`
          : ''
      }

      <div class="ad-toolbar">
        <input type="search" id="ad-search" value="${esc(searchQ)}" placeholder="Search ${esc(stemDisc)} entries…">
        <select id="ad-f-status" aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="published" ${filterStatus === 'published' ? 'selected' : ''}>Published</option>
          <option value="draft" ${filterStatus === 'draft' ? 'selected' : ''}>Draft</option>
        </select>
        <button type="button" class="ad-btn ad-btn--prime ad-btn--sm" data-ad-new="stem">+ Add ${esc(stemDisc)} entry</button>
      </div>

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
                    <td><span class="ad-status">${esc(r.status || 'published')}</span></td>
                    <td>${esc(fmtDate(r.updatedAt || r.date))}</td>
                    <td><button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-edit="stem:${esc(r.id)}">Edit</button></td>
                  </tr>`,
                )
                .join('')}</tbody>
            </table></div>`
          : `<div class="ad-empty"><strong>No ${esc(stemDisc)} entries yet.</strong><span>Add articles, explainers, campaigns, code snippets, tools, or questions above.</span></div>`
      }
    </div>`
  }

  /* -- 6. ECHELON EDIT ---------------------------------------------------- */
  const renderEdit = () => {
    const list = bySection('edit')
    const rec = editingKind === 'edit' && editingId && editingId !== '__new__' ? list.find((r) => r.id === editingId) || {} : {}

    main.innerHTML = `<div class="ad-view">
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">The Echelon Edit</h1>
        <p>Manage digital magazine editions, covers, PDF links, contributors, and archives.</p>
      </div>

      ${
        editingKind === 'edit'
          ? `<form class="ad-editor" id="ad-form" data-kind="edit" data-id="${editingId === '__new__' ? '' : esc(editingId)}">
              <div class="ad-editor-head">
                <h2>${editingId === '__new__' ? 'New Edition' : 'Edit Edition'}</h2>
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
              <div class="ad-row">
                <button type="button" class="ad-btn ad-btn--line" data-ad-save="draft" ${hasAuth ? '' : 'disabled'}>Save Draft</button>
                <button type="button" class="ad-btn ad-btn--prime" data-ad-save="published" ${hasAuth ? '' : 'disabled'}>Publish Edition</button>
                <button type="button" class="ad-btn ad-btn--line" data-ad-save="archived" ${hasAuth ? '' : 'disabled'}>Archive</button>
                ${editingId !== '__new__' ? `<button type="button" class="ad-btn ad-btn--danger" data-ad-delete="${esc(editingId)}" ${hasAuth ? '' : 'disabled'}>Delete</button>` : ''}
              </div>
            </form>`
          : ''
      }

      <div class="ad-toolbar">
        <button type="button" class="ad-btn ad-btn--prime ad-btn--sm" data-ad-new="edit">+ New Edition</button>
      </div>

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
                    <td><span class="ad-status">${esc(r.status || 'published')}</span></td>
                    <td><button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-edit="edit:${esc(r.id)}">Edit</button></td>
                  </tr>`,
                )
                .join('')}</tbody>
            </table></div>`
          : `<div class="ad-empty"><strong>No editions published yet.</strong><span>Add real magazine issues with cover images and PDF links here.</span></div>`
      }
    </div>`
  }

  /* -- 7. PROJECTS & ACHIEVEMENTS ----------------------------------------- */
  const renderShowcaseAdmin = () => {
    const isProj = subTab === 'projects'
    const list = bySection(subTab)
    const rec = editingKind === subTab && editingId && editingId !== '__new__' ? list.find((r) => r.id === editingId) || {} : {}
    const oppositeList = bySection(isProj ? 'achievements' : 'projects')

    main.innerHTML = `<div class="ad-view">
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
          ? `<form class="ad-editor" id="ad-form" data-kind="${subTab}" data-id="${editingId === '__new__' ? '' : esc(editingId)}">
              <div class="ad-editor-head">
                <h2>${editingId === '__new__' ? (isProj ? 'New Project' : 'New Achievement') : isProj ? 'Edit Project' : 'Edit Achievement'}</h2>
                <button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-cancel>Close ×</button>
              </div>
              <div class="ad-form-grid">
                <label>Title *<input name="title" required value="${esc(rec.title || '')}"></label>
                <label>Category / Discipline<input name="category" value="${esc(rec.category || rec.discipline || '')}"></label>
                <label>${isProj ? 'Tech Stack' : 'Achievement Date'}<input name="${isProj ? 'technologies' : 'achievementDate'}" type="${isProj ? 'text' : 'date'}" value="${esc(isProj ? (Array.isArray(rec.technologies) ? rec.technologies.join(', ') : rec.technologies || '') : (rec.achievementDate || '').slice(0, 10))}"></label>
                <label>Contributors (approved)<input name="contributors" value="${esc(Array.isArray(rec.creators) ? rec.creators.join(', ') : rec.teamName || rec.contributors || '')}"></label>
                <label>Cover Image URL<input name="coverUrl" type="url" value="${esc(rec.coverUrl || rec.image || '')}" placeholder="https://…"></label>
                <label>${isProj ? 'Live Website URL' : 'Official Result URL'}<input name="${isProj ? 'liveUrl' : 'officialResultUrl'}" type="url" value="${esc(isProj ? rec.liveUrl || '' : rec.officialResultUrl || '')}" placeholder="https://…"></label>
                <label>${isProj ? 'Repository / Docs URL' : 'Certificate URL (authorized)'}<input name="${isProj ? 'repoUrl' : 'certificateUrl'}" type="url" value="${esc(isProj ? rec.repoUrl || '' : rec.certificateUrl || '')}" placeholder="https://…"></label>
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
              <label>Description<textarea name="description" rows="4">${esc(rec.description || rec.body || '')}</textarea></label>
              ${msgBar()}
              <div class="ad-row">
                <button type="button" class="ad-btn ad-btn--line" data-ad-save="draft" ${hasAuth ? '' : 'disabled'}>Save Draft</button>
                <button type="button" class="ad-btn ad-btn--prime" data-ad-save="published" ${hasAuth ? '' : 'disabled'}>Publish</button>
                ${editingId !== '__new__' ? `<button type="button" class="ad-btn ad-btn--danger" data-ad-delete="${esc(editingId)}" ${hasAuth ? '' : 'disabled'}>Delete</button>` : ''}
              </div>
            </form>`
          : ''
      }

      <div class="ad-toolbar">
        <button type="button" class="ad-btn ad-btn--prime ad-btn--sm" data-ad-new="${subTab}">+ Add ${isProj ? 'Project' : 'Achievement'}</button>
      </div>

      ${
        list.length
          ? `<div class="ad-table-wrap"><table class="ad-table">
              <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Updated</th><th>Actions</th></tr></thead>
              <tbody>${list
                .map(
                  (r) => `<tr>
                    <td><strong>${esc(r.title || 'Untitled')}</strong></td>
                    <td>${esc(r.category || r.discipline || '—')}</td>
                    <td><span class="ad-status">${esc(r.status || 'published')}</span></td>
                    <td>${esc(fmtDate(r.updatedAt || r.achievementDate || r.date))}</td>
                    <td><button type="button" class="ad-btn ad-btn--line ad-btn--sm" data-ad-edit="${subTab}:${esc(r.id)}">Edit</button></td>
                  </tr>`,
                )
                .join('')}</tbody>
            </table></div>`
          : `<div class="ad-empty"><strong>No ${subTab} published yet.</strong><span>Demo achievements are kept disabled in production.</span></div>`
      }
    </div>`
  }

  /* -- 8. MEDIA LIBRARY --------------------------------------------------- */
  const renderMedia = () => {
    const mediaList = bySection('media')
    main.innerHTML = `<div class="ad-view">
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Media Library</h1>
        <p>Register approved hosted JPEG, PNG, WebP, and PDF assets. Large raw images are never stored as base64 in localStorage.</p>
      </div>

      <form class="ad-editor" id="ad-form" data-kind="media" data-id="">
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
          <button type="button" class="ad-btn ad-btn--prime" data-ad-save="published" ${hasAuth ? '' : 'disabled'}>Save Media Entry</button>
        </div>
      </form>

      ${
        mediaList.length
          ? `<div class="ad-media-grid">${mediaList
              .map((m) => {
                const src = safeMedia(m.url)
                return `<article class="ad-media-card">
                  ${m.mediaType !== 'pdf' && src ? `<img src="${esc(src)}" alt="${esc(m.alt || m.title)}">` : `<div class="ad-media-pdf">PDF</div>`}
                  <strong>${esc(m.title)}</strong>
                  <small>${esc(m.url)}</small>
                </article>`
              })
              .join('')}</div>`
          : `<div class="ad-empty"><strong>No external media references registered yet.</strong><span>Host approved files on Google Drive or your static deployment and register their public HTTPS URLs here.</span></div>`
      }
    </div>`
  }

  /* -- 9. CONTACT & FEEDBACK ---------------------------------------------- */
  const renderFeedback = async () => {
    main.innerHTML = `<div class="ad-view">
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

      <form class="ad-editor" id="ad-form" data-kind="contact" data-id="site-contact">
        <div class="ad-editor-head"><h2>Public Contact Settings</h2></div>
        <div class="ad-form-grid">
          <label>Club Contact Email<input name="email" type="email" placeholder="Official club email"></label>
          <label>Location (optional)<input name="location" placeholder="Campus / Building"></label>
          <label>Primary Social Link<input name="socialUrl" type="url" placeholder="https://…"></label>
          <label>Website URL<input name="websiteUrl" type="url" placeholder="https://…"></label>
        </div>
        <label>Short Contact Description<textarea name="body" rows="2" placeholder="Public contact instructions…"></textarea></label>
        ${msgBar()}
        <div class="ad-row">
          <button type="button" class="ad-btn ad-btn--prime" data-ad-save="published" ${hasAuth ? '' : 'disabled'}>Save Contact Info</button>
        </div>
      </form>
    </div>`

    if (hasAuth && (can(store.access, 'contact', 'edit') || can(store.access, 'contact', 'delete'))) {
      try {
        const list = await inbox()
        const host = main.querySelector('#ad-inbox-host')
        if (!host) return
        host.innerHTML = list.length
          ? list.map((m) => `<div class="ad-inbox-row"><span class="ad-mono">${esc(m.kind || 'Feedback')}</span><p>${esc(m.message || '')}</p></div>`).join('')
          : '<p>No submissions yet.</p>'
      } catch {
        const host = main.querySelector('#ad-inbox-host')
        if (host) host.textContent = 'Could not load inbox.'
      }
    }
  }

  /* -- 10. PUBLISHING ----------------------------------------------------- */
  const renderPublishing = () => {
    const all = recs()
    const published = all.filter((r) => !r.hidden && (!r.status || r.status === 'published')).length
    const drafts = all.filter((r) => r.status === 'draft').length
    main.innerHTML = `<div class="ad-view">
      ${statusBanner()}
      <div class="ad-head">
        <h1 tabindex="-1">Publishing</h1>
        <p>Workflow: Edit → Save Draft → Preview → Publish → Visible on public website.</p>
      </div>
      <div class="ad-metrics">
        <div><span>Published records</span><strong>${published}</strong></div>
        <div><span>Draft records</span><strong>${drafts}</strong></div>
        <div><span>Persistence backend</span><strong>${hasAuth ? 'Firebase connected' : 'Not configured'}</strong></div>
      </div>
      <div class="ad-fb-card">
        <span class="ad-mono">JSON BACKUP EXPORT</span>
        <p>Export the current records array as JSON for backup or pasting into <code>config.js</code> <code>entries</code> for static deployments.</p>
        <button type="button" class="ad-btn ad-btn--prime" id="ad-export-json">Export JSON Backup ↓</button>
      </div>
    </div>`
  }

  /* -- 11. ADMIN SETTINGS ------------------------------------------------- */
  const renderSettings = () => {
    main.innerHTML = `<div class="ad-view">
      <div class="ad-head">
        <h1 tabindex="-1">Admin Settings</h1>
        <p>Authentication status, timezone defaults, and backend configuration checklist.</p>
      </div>
      <div class="ad-fb-card">
        <span class="ad-mono">AUTHENTICATION &amp; AUTHORIZATION</span>
        <p>${hasAuth ? 'Google Sign-In is active and write access is enforced by backend security rules.' : 'Google Sign-In is not configured yet. Do not rely on frontend email whitelists — configure a trusted service (Google Apps Script / Sheets publishing pipeline or Firebase Auth + Firestore rules) in config.js.'}</p>
        <p>Default site timezone: <code>Asia/Kolkata</code></p>
        <p>Public feedback URL: <code>${formUrl ? esc(formUrl) : 'Not configured'}</code></p>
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
      noticeMsg = ''
      renderActive()
    })
  })

  on(main, 'input', (e) => {
    if (e.target.closest('#ad-form')) dirtyForm = true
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
  })

  on(main, 'change', (e) => {
    if (e.target.id === 'ad-f-status') {
      filterStatus = e.target.value
      renderActive()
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
      noticeMsg = ''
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
      editingId = pageSlot.dataset.adPageSlot
      renderPages()
      return
    }
    const sd = e.target.closest('[data-ad-stem-disc]')
    if (sd) {
      stemDisc = sd.dataset.adStemDisc
      editingId = null; editingKind = null
      renderStem()
      return
    }
    const sh = e.target.closest('[data-ad-sh-tab]')
    if (sh) {
      subTab = sh.dataset.adShTab
      editingId = null; editingKind = null
      renderShowcaseAdmin()
      return
    }
    const nb = e.target.closest('[data-ad-new]')
    if (nb) {
      editingKind = nb.dataset.adNew
      editingId = '__new__'
      noticeMsg = ''
      renderActive()
      return
    }
    const eb = e.target.closest('[data-ad-edit]')
    if (eb) {
      const [k, id] = eb.dataset.adEdit.split(':')
      editingKind = k
      editingId = id
      noticeMsg = ''
      renderActive()
      return
    }
    if (e.target.closest('[data-ad-cancel]')) {
      if (!confirmLeaveDirty()) return
      dirtyForm = false; editingId = null; editingKind = null; noticeMsg = ''
      renderActive()
      return
    }
    if (e.target.closest('#ad-export-json')) {
      const blob = new Blob([JSON.stringify(recs(), null, 2)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'stem-echelon-backup.json'
      a.click()
      URL.revokeObjectURL(a.href)
      return
    }
    const delBtn = e.target.closest('[data-ad-delete]')
    if (delBtn && hasAuth) {
      if (!window.confirm('Permanently delete this record?')) return
      try {
        await remove(delBtn.dataset.adDelete)
        dirtyForm = false; editingId = null; editingKind = null
        noticeMsg = 'Record deleted.'
        renderActive()
      } catch {
        noticeMsg = 'Delete failed — check permissions.'
        renderActive()
      }
      return
    }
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
      data.status = saveBtn.dataset.adSave
      data.updatedAt = Date.now()
      try {
        await save(form.dataset.id || null, data)
        dirtyForm = false
        noticeMsg = data.status === 'published' ? 'Published successfully.' : 'Draft saved.'
        editingId = null; editingKind = null
        renderActive()
      } catch {
        noticeMsg = 'Save failed — check permissions.'
        renderActive()
      }
    }
  })

  renderActive()
}
