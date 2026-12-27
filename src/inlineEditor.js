import { cfg, store, save, remove, logAudit } from './cloud'
import { esc } from './content'
import { can, isActiveProfile, sectionToModule } from './permissions'

/* -------------------------------------------------------------------------- */
/*  State & Auth Helpers                                                      */
/* -------------------------------------------------------------------------- */

const STORAGE_KEY = 'stem.inlineEditMode'
let editMode = false
try {
  editMode = sessionStorage.getItem(STORAGE_KEY) === '1'
} catch {}

let currentRoute = 'home'
let onRefresh = () => {}
let onRoute = () => {}
let drawerDirty = false
let activeDrawer = null
let toastTimer = 0
let mounted = false

const shortRole = (role) => {
  if (role === 'main_admin') return 'Owner'
  if (role === 'admin') return 'Admin'
  if (role === 'sub_admin') return 'Sub Admin'
  return 'Custom'
}

export function isAuthorizedEditor() {
  return Boolean(cfg && store?.emailVerified && isActiveProfile(store?.access))
}

export function isEditMode() {
  return Boolean(isAuthorizedEditor() && editMode)
}

export function canEdit(moduleId, action) {
  return Boolean(isAuthorizedEditor() && can(store.access, moduleId, action))
}

export function showInlineControls(moduleId, action) {
  return Boolean(isEditMode() && canEdit(moduleId, action))
}

export function getSiteOverride(docId) {
  return (store?.records || []).find((r) => r && r.section === 'site' && r.id === docId) || null
}

export function getContactOverride() {
  return (store?.records || []).find((r) => r && r.section === 'contact' && r.id === 'site-contact') || null
}

export function setEditMode(next) {
  editMode = Boolean(next)
  try {
    sessionStorage.setItem(STORAGE_KEY, editMode ? '1' : '0')
  } catch {}
  document.body.classList.toggle('is-editing-site', isEditMode())
  renderToolbar()
  preserveScrollRefresh()
}

function preserveScrollRefresh() {
  const y = window.scrollY
  onRefresh()
  requestAnimationFrame(() => window.scrollTo(0, y))
}

export function showToast(message, tone = 'info') {
  let el = document.getElementById('ie-toast')
  if (!el) {
    el = document.createElement('div')
    el.id = 'ie-toast'
    el.className = 'ie-toast'
    el.setAttribute('role', 'status')
    document.body.appendChild(el)
  }
  el.textContent = message
  el.dataset.tone = tone
  el.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    el.hidden = true
  }, 3200)
}

/* -------------------------------------------------------------------------- */
/*  Route -> Primary Module for "+ Add to This Page"                          */
/* -------------------------------------------------------------------------- */

function routeAddSpec(routeId) {
  if (routeId === 'about') return { module: 'team', section: 'team', label: 'Team Member' }
  if (routeId === 'events') return { module: 'events', section: 'events', label: 'Event' }
  if (routeId === 'stem') return { module: 'stem', section: 'science', label: 'STEM Entry' }
  if (routeId === 'edit') return { module: 'editIssues', section: 'edit', label: 'Edition' }
  if (routeId === 'showcase') return { module: 'showcase', section: 'projects', label: 'Project / Ach.' }
  if (routeId === 'contact') return { module: 'contact', section: 'contact', label: 'Contact Link' }
  return null
}

/* -------------------------------------------------------------------------- */
/*  Floating Toolbar & Active Editing Bar                                     */
/* -------------------------------------------------------------------------- */

function removeChrome() {
  document.getElementById('ie-toolbar')?.remove()
  document.getElementById('ie-banner')?.remove()
  document.body.classList.remove('is-editing-site')
}

export function renderToolbar() {
  if (!isAuthorizedEditor() || currentRoute === 'admin') {
    removeChrome()
    return
  }

  document.body.classList.toggle('is-editing-site', editMode)
  const profile = store.access
  const displayName = profile.displayName || store.displayName || store.email || 'Member'
  const roleLabel = shortRole(profile.role)
  const addSpec = routeAddSpec(currentRoute)
  const canAddHere = addSpec && canEdit(addSpec.module, 'create')

  // Top indicator bar when Edit Mode is ON
  let banner = document.getElementById('ie-banner')
  if (editMode) {
    if (!banner) {
      banner = document.createElement('div')
      banner.id = 'ie-banner'
      banner.className = 'ie-banner'
      document.body.appendChild(banner)
    }
    banner.innerHTML = `
      <span class="ie-banner-dot"></span>
      <span>Editing as <strong>${esc(displayName)}</strong> · ${esc(roleLabel)}${profile.preset ? ` (${esc(profile.preset)})` : ''}</span>
      <button type="button" class="ie-banner-exit" data-ie-toggle="0">View as Visitor</button>
    `
  } else {
    banner?.remove()
  }

  // Bottom-right floating pill
  let bar = document.getElementById('ie-toolbar')
  if (!bar) {
    bar = document.createElement('div')
    bar.id = 'ie-toolbar'
    bar.className = 'ie-toolbar'
    bar.setAttribute('role', 'region')
    bar.setAttribute('aria-label', 'Inline site editor controls')
    document.body.appendChild(bar)
  }

  bar.innerHTML = `
    <span class="ie-role-pill">${esc(roleLabel)}</span>
    <button type="button" class="ie-btn ${editMode ? 'is-on' : ''}" data-ie-toggle="${editMode ? '0' : '1'}" aria-pressed="${editMode}">
      ${editMode ? 'Edit Mode: ON' : 'Edit Site'}
    </button>
    ${
      editMode && canAddHere
        ? `<button type="button" class="ie-btn ie-btn--prime" data-ie-add="${esc(addSpec.section)}">+ ${esc(addSpec.label)}</button>`
        : ''
    }
    <button type="button" class="ie-btn" data-ie-admin>Admin Studio →</button>
  `
}

/* -------------------------------------------------------------------------- */
/*  Confirm Modal                                                             */
/* -------------------------------------------------------------------------- */

function openConfirmModal({ title, body, confirmLabel = 'Delete', onConfirm }) {
  document.getElementById('ie-confirm')?.remove()
  const el = document.createElement('div')
  el.id = 'ie-confirm'
  el.className = 'ie-modal'
  el.setAttribute('role', 'alertdialog')
  el.setAttribute('aria-modal', 'true')
  el.innerHTML = `
    <div class="ie-modal-bg" data-ie-c-cancel></div>
    <div class="ie-modal-card">
      <span class="ie-mono">CONFIRM ACTION</span>
      <h2>${esc(title || 'Are you sure?')}</h2>
      <p>${esc(body || 'This action cannot be undone.')}</p>
      <div class="ie-row">
        <button type="button" class="ie-btn" data-ie-c-cancel>Cancel</button>
        <button type="button" class="ie-btn ie-btn--danger" data-ie-c-ok>${esc(confirmLabel)}</button>
      </div>
    </div>
  `
  document.body.appendChild(el)
  const close = () => el.remove()
  el.querySelectorAll('[data-ie-c-cancel]').forEach((b) => (b.onclick = close))
  el.querySelector('[data-ie-c-ok]').onclick = async () => {
    close()
    await onConfirm()
  }
}

/* -------------------------------------------------------------------------- */
/*  Slide-Over Editor Drawer                                                  */
/* -------------------------------------------------------------------------- */

function safeImgPreview(src) {
  const t = String(src || '').trim()
  if (!t || t.includes('..') || t.includes('\\')) return ''
  if (t.startsWith('assets/') || t.startsWith('./assets/')) return t
  try {
    const u = new URL(t)
    if (u.protocol === 'https:') return u.href
  } catch {}
  return ''
}

export function closeInlineDrawer(force = false) {
  if (!force && drawerDirty && !window.confirm('Discard unsaved inline edits?')) return false
  document.getElementById('ie-drawer')?.remove()
  drawerDirty = false
  activeDrawer = null
  return true
}

export function openInlineDrawer({
  title,
  docId = '',
  section,
  moduleId,
  isNew = false,
  record = {},
  fields = [],
  supportsPhoto = false,
  photoField = 'image',
  positionField = 'imagePosition',
  onSaved,
}) {
  if (!isAuthorizedEditor()) return
  const resolvedMod = moduleId || sectionToModule(section, docId)
  if (!resolvedMod) return
  const canCreateOrEdit = isNew ? canEdit(resolvedMod, 'create') : canEdit(resolvedMod, 'edit')
  const canPublish = canEdit(resolvedMod, 'publish')
  const canDelete = !isNew && docId && canEdit(resolvedMod, 'delete')
  if (!canCreateOrEdit && !canPublish && !canDelete) {
    showToast('You do not have permission to edit this item.', 'error')
    return
  }

  if (!closeInlineDrawer(false)) return
  activeDrawer = { docId, section, moduleId: resolvedMod }
  drawerDirty = false

  const initialPos = record[positionField] || 'center top'
  const initialPhoto = record[photoField] || record.coverUrl || record.image || ''
  const initialStatus = record.status === 'draft' ? 'draft' : 'published'
  const initialHidden = Boolean(record.hidden)

  const drawer = document.createElement('div')
  drawer.id = 'ie-drawer'
  drawer.className = 'ie-drawer'
  drawer.setAttribute('role', 'dialog')
  drawer.setAttribute('aria-modal', 'true')
  drawer.setAttribute('aria-label', title || 'Edit Item')

  const fieldHtml = fields
    .map((f) => {
      const rawVal = record[f.name] ?? f.defaultValue ?? ''
      const val = Array.isArray(rawVal) ? rawVal.join(', ') : rawVal
      if (f.type === 'textarea') {
        return `<label class="ie-field">
          <span>${esc(f.label)}${f.required ? ' *' : ''}</span>
          <textarea name="${esc(f.name)}" rows="${f.rows || 3}" ${f.required ? 'required' : ''} placeholder="${esc(f.placeholder || '')}">${esc(val)}</textarea>
        </label>`
      }
      if (f.type === 'select') {
        return `<label class="ie-field">
          <span>${esc(f.label)}</span>
          <select name="${esc(f.name)}">
            ${(f.options || []).map(([v, lbl]) => `<option value="${esc(v)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lbl)}</option>`).join('')}
          </select>
        </label>`
      }
      return `<label class="ie-field">
        <span>${esc(f.label)}${f.required ? ' *' : ''}</span>
        <input type="${esc(f.type || 'text')}" name="${esc(f.name)}" value="${esc(val)}" ${f.required ? 'required' : ''} placeholder="${esc(f.placeholder || '')}">
      </label>`
    })
    .join('')

  const photoHtml = supportsPhoto
    ? `<div class="ie-photo-box">
        <span class="ie-mono">PHOTO &amp; FOCAL POINT (FREE-TIER URL / ASSETS)</span>
        <div class="ie-photo-preview">
          <img id="ie-photo-img" src="${esc(safeImgPreview(initialPhoto))}" alt="Preview" style="object-position:${esc(initialPos)}" ${safeImgPreview(initialPhoto) ? '' : 'hidden'} onerror="this.hidden=true;this.nextElementSibling.hidden=false">
          <div class="ie-photo-empty" ${safeImgPreview(initialPhoto) ? 'hidden' : ''}>No image preview</div>
        </div>
        <label class="ie-field">
          <span>Image URL (Drive / Cloudinary / GitHub raw / assets/…)</span>
          <input type="text" name="${esc(photoField)}" id="ie-photo-url" value="${esc(initialPhoto)}" placeholder="https://… or assets/members/member-01.webp">
        </label>
        <div class="ie-focal-row">
          <span class="ie-mono">CROP FOCUS</span>
          <div class="ie-focal-btns">
            ${[
              ['center top', 'Top'],
              ['center center', 'Center'],
              ['center bottom', 'Bottom'],
            ]
              .map(
                ([pos, lbl]) => `<button type="button" class="ie-chip ${initialPos === pos ? 'is-active' : ''}" data-ie-focal="${pos}">${lbl}</button>`,
              )
              .join('')}
          </div>
          <input type="text" name="${esc(positionField)}" id="ie-photo-pos" value="${esc(initialPos)}" placeholder="50% 20%">
        </div>
      </div>`
    : ''

  drawer.innerHTML = `
    <div class="ie-drawer-bg" data-ie-close></div>
    <form class="ie-drawer-panel" id="ie-drawer-form">
      <div class="ie-drawer-head">
        <div>
          <span class="ie-mono">${esc(resolvedMod.toUpperCase())} · ${docId ? esc(docId) : 'NEW RECORD'}</span>
          <h2>${esc(title || 'Edit Content')}</h2>
        </div>
        <button type="button" class="ie-btn" data-ie-close aria-label="Close editor">Close ×</button>
      </div>

      <div class="ie-drawer-body">
        ${fieldHtml}
        ${photoHtml}

        <div class="ie-pub-box">
          <span class="ie-mono">VISIBILITY &amp; PUBLICATION</span>
          ${
            canPublish
              ? `<div class="ie-row">
                  <select name="status" class="ie-select">
                    <option value="published" ${initialStatus === 'published' ? 'selected' : ''}>Published (Live)</option>
                    <option value="draft" ${initialStatus === 'draft' ? 'selected' : ''}>Draft (Internal)</option>
                  </select>
                  <label class="ie-check">
                    <input type="checkbox" name="hidden" ${initialHidden ? 'checked' : ''}>
                    <span>Hidden from visitors</span>
                  </label>
                </div>`
              : `<p class="ie-note">Status &amp; visibility controls require <code>${esc(resolvedMod)}_publish</code> permission. Current: <strong>${esc(initialHidden ? 'Hidden' : initialStatus)}</strong></p>`
          }
        </div>
      </div>

      <div class="ie-drawer-foot">
        <div class="ie-row">
          ${canCreateOrEdit ? `<button type="submit" class="ie-btn ie-btn--prime" id="ie-save-btn">${isNew ? 'Create & Save' : 'Save Changes'}</button>` : ''}
          ${canDelete ? `<button type="button" class="ie-btn ie-btn--danger" id="ie-del-btn">Delete</button>` : ''}
        </div>
        <span class="ie-note" id="ie-form-msg"></span>
      </div>
    </form>
  `

  document.body.appendChild(drawer)

  const form = drawer.querySelector('#ie-drawer-form')
  form.addEventListener('input', () => {
    drawerDirty = true
  })

  // Live photo preview & focal-point controls
  const photoUrlInput = drawer.querySelector('#ie-photo-url')
  const photoPosInput = drawer.querySelector('#ie-photo-pos')
  const photoImg = drawer.querySelector('#ie-photo-img')
  const photoEmpty = drawer.querySelector('.ie-photo-empty')

  const syncPreview = () => {
    if (!photoImg || !photoEmpty) return
    const safe = safeImgPreview(photoUrlInput?.value || '')
    if (safe) {
      photoImg.src = safe
      photoImg.hidden = false
      photoEmpty.hidden = true
      photoImg.style.objectPosition = photoPosInput?.value || 'center top'
    } else {
      photoImg.hidden = true
      photoEmpty.hidden = false
    }
  }
  photoUrlInput?.addEventListener('input', syncPreview)
  photoPosInput?.addEventListener('input', () => {
    if (photoImg) photoImg.style.objectPosition = photoPosInput.value || 'center top'
    drawer.querySelectorAll('[data-ie-focal]').forEach((b) =>
      b.classList.toggle('is-active', b.dataset.ieFocal === photoPosInput.value.trim()),
    )
  })
  drawer.querySelectorAll('[data-ie-focal]').forEach((b) => {
    b.addEventListener('click', () => {
      if (photoPosInput) photoPosInput.value = b.dataset.ieFocal
      drawerDirty = true
      syncPreview()
      drawer.querySelectorAll('[data-ie-focal]').forEach((x) => x.classList.toggle('is-active', x === b))
    })
  })

  drawer.querySelectorAll('[data-ie-close]').forEach((b) => {
    b.addEventListener('click', () => closeInlineDrawer(false))
  })

  const delBtn = drawer.querySelector('#ie-del-btn')
  delBtn?.addEventListener('click', () => {
    openConfirmModal({
      title: 'Delete this item?',
      body: `Permanently delete "${record.title || record.name || docId}" from Firestore?`,
      confirmLabel: 'Delete',
      onConfirm: async () => {
        try {
          await remove(docId, section)
          closeInlineDrawer(true)
          showToast('Deleted from Firestore.', 'success')
          preserveScrollRefresh()
        } catch (err) {
          showToast(`Delete failed: ${err?.code || 'check permissions'}`, 'error')
        }
      },
    })
  })

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const saveBtn = drawer.querySelector('#ie-save-btn')
    if (saveBtn) saveBtn.disabled = true

    const fd = new FormData(form)
    const payload = { ...record, section }
    delete payload.id
    for (const f of fields) {
      let val = fd.get(f.name)
      if (val == null) continue
      val = String(val).trim()
      if (f.type === 'number') payload[f.name] = val === '' ? undefined : Number(val)
      else payload[f.name] = val
    }
    if (supportsPhoto) {
      payload[photoField] = String(fd.get(photoField) || '').trim()
      payload[positionField] = String(fd.get(positionField) || 'center top').trim()
    }
    if (canPublish) {
      payload.status = fd.get('status') === 'draft' ? 'draft' : 'published'
      payload.hidden = Boolean(fd.get('hidden'))
    } else {
      payload.status = record.status === 'published' ? 'published' : 'draft'
      payload.hidden = Boolean(record.hidden)
    }
    if (payload.order !== undefined && !Number.isFinite(Number(payload.order))) {
      delete payload.order
    }
    if (section === 'team' && Object.prototype.hasOwnProperty.call(payload, 'description')) {
      payload.bio = payload.description
    }
    payload.updatedAt = Date.now()

    try {
      await save(docId || null, payload)
      drawerDirty = false
      closeInlineDrawer(true)
      showToast('Saved live to Firestore.', 'success')
      if (typeof onSaved === 'function') onSaved(payload)
      preserveScrollRefresh()
    } catch (err) {
      const msg = drawer.querySelector('#ie-form-msg')
      if (msg) msg.textContent = `Save failed: ${err?.code || err?.message || 'check permissions'}`
      showToast(`Save failed: ${err?.code || 'error'}`, 'error')
      if (saveBtn) saveBtn.disabled = false
    }
  })
}

/* -------------------------------------------------------------------------- */
/*  Pre-built Field Schemas for Site Pages & Content Modules                  */
/* -------------------------------------------------------------------------- */

const SITE_SCHEMAS = {
  'site-home': {
    title: 'Edit Homepage Copy',
    moduleId: 'homepage',
    fields: [
      { name: 'headline', label: 'Hero Headline', placeholder: 'STEM Echelon' },
      { name: 'intro', label: 'Hero Intro Paragraph', type: 'textarea', rows: 3 },
      { name: 'featuredMessage', label: 'Micro / Subtitle Label', placeholder: 'PW IOI / Student-led Tech Club' },
      { name: 'ctaLabel', label: 'Primary CTA Label', placeholder: 'Explore the lab ↓' },
    ],
  },
  'site-about': {
    title: 'Edit About & Club Info',
    moduleId: 'clubInfo',
    fields: [
      { name: 'intro', label: 'About Intro', type: 'textarea', rows: 3 },
      { name: 'mission', label: 'Club Mission', type: 'textarea', rows: 3 },
      { name: 'vision', label: 'Club Vision', type: 'textarea', rows: 3 },
      { name: 'history', label: 'Club History / Story', type: 'textarea', rows: 3 },
    ],
  },
  'site-lab': {
    title: 'Edit The Lab Copy',
    moduleId: 'clubInfo',
    fields: [
      { name: 'eventsStationDesc', label: 'Events Station Description', type: 'textarea', rows: 2 },
      { name: 'stemStationDesc', label: 'STEM Station Description', type: 'textarea', rows: 2 },
      { name: 'featuredNote', label: 'Featured Lab Note', type: 'textarea', rows: 2 },
    ],
  },
  'site-library': {
    title: 'Edit Library Copy',
    moduleId: 'clubInfo',
    fields: [
      { name: 'intro', label: 'Library Intro', type: 'textarea', rows: 2 },
      { name: 'vol01', label: 'Vol 01 Label' },
      { name: 'vol02', label: 'Vol 02 Label' },
      { name: 'vol03', label: 'Vol 03 Label' },
      { name: 'vol04', label: 'Vol 04 Label' },
      { name: 'vol05', label: 'Vol 05 Label' },
    ],
  },
  'site-contact': {
    title: 'Edit Contact Page Info',
    moduleId: 'contact',
    fields: [
      { name: 'heading', label: 'Heading', placeholder: 'YOUR VOICE MATTERS.' },
      { name: 'lead', label: 'Intro Lead', type: 'textarea', rows: 2 },
      { name: 'email', label: 'Public Contact Email', type: 'email' },
      { name: 'socialUrl', label: 'Primary Social URL', type: 'url', placeholder: 'https://…' },
      { name: 'suggestionFormUrl', label: 'Google Form URL (Embed)', type: 'url', placeholder: 'https://docs.google.com/forms/…' },
    ],
  },
}

export function openSiteEditor(docId) {
  const schema = SITE_SCHEMAS[docId]
  if (!schema) return
  const isContact = docId === 'site-contact'
  const existing = isContact ? getContactOverride() : getSiteOverride(docId)
  openInlineDrawer({
    title: schema.title,
    docId,
    section: isContact ? 'contact' : 'site',
    moduleId: schema.moduleId,
    isNew: !existing,
    record: existing || {},
    fields: schema.fields,
  })
}

export function openTeamMemberEditor(member, isNew = false) {
  const rec = member || {}
  const existingInStore = (store?.records || []).some((r) => r && r.section === 'team' && r.id === rec.id)
  const linksObj = rec.links && typeof rec.links === 'object' ? rec.links : {}
  openInlineDrawer({
    title: isNew ? 'Add Team Member' : `Edit ${rec.name || rec.id}`,
    docId: isNew ? '' : rec.id || '',
    section: 'team',
    moduleId: 'team',
    isNew: isNew || !existingInStore,
    record: {
      name: rec.name || rec.title || '',
      role: rec.role || rec.category || '',
      group: rec.group || '',
      order: rec.order ?? 1,
      description: rec.bio || rec.description || rec.body || '',
      responsibilities: Array.isArray(rec.responsibilities) ? rec.responsibilities.join(', ') : rec.responsibilities || '',
      skills: Array.isArray(rec.skills) ? rec.skills.join(', ') : rec.skills || '',
      linkedin: rec.linkedin || linksObj.LinkedIn || '',
      github: rec.github || linksObj.GitHub || '',
      portfolio: rec.portfolio || linksObj.Profile || rec.socialUrl || '',
      email: rec.email || linksObj.Email || '',
      image: rec.image || '',
      imagePosition: rec.imagePosition || 'center top',
      status: rec.status || 'published',
      hidden: Boolean(rec.hidden),
    },
    supportsPhoto: true,
    photoField: 'image',
    positionField: 'imagePosition',
    fields: [
      { name: 'name', label: 'Full Name', required: true },
      { name: 'role', label: 'Role / Designation', placeholder: 'e.g. Core Member, Vice President' },
      { name: 'group', label: 'Group / Team Label', placeholder: 'e.g. Core Team' },
      { name: 'order', label: 'Display Order', type: 'number', defaultValue: 1 },
      { name: 'description', label: 'Short Card Bio / Description', type: 'textarea', rows: 3 },
      { name: 'responsibilities', label: 'Responsibilities (comma-separated)', type: 'textarea', rows: 2 },
      { name: 'skills', label: 'Skills (comma-separated)' },
      { name: 'linkedin', label: 'LinkedIn URL', type: 'url', placeholder: 'https://linkedin.com/in/…' },
      { name: 'github', label: 'GitHub URL', type: 'url', placeholder: 'https://github.com/…' },
      { name: 'portfolio', label: 'Portfolio URL', type: 'url', placeholder: 'https://…' },
      { name: 'email', label: 'Email (optional)', type: 'email' },
    ],
  })
}

export function openContentEditor(section, record = null, isNew = false) {
  const existing = !isNew && record?.id ? (store?.records || []).find((r) => r && r.id === record.id) || record : {}
  const mod = sectionToModule(section, existing.id || '') || 'stem'
  const fields =
    section === 'events'
      ? [
          { name: 'title', label: 'Event Title', required: true },
          { name: 'date', label: 'Date', type: 'date' },
          { name: 'location', label: 'Location / Online Mode' },
          { name: 'eventStatus', label: 'Event Status', type: 'select', options: [['upcoming', 'Upcoming'], ['ongoing', 'Ongoing'], ['completed', 'Completed'], ['cancelled', 'Cancelled']] },
          { name: 'registrationUrl', label: 'Registration URL', type: 'url', placeholder: 'https://…' },
          { name: 'order', label: 'Display Order', type: 'number', defaultValue: 1 },
          { name: 'description', label: 'Description', type: 'textarea', rows: 3 },
        ]
      : section === 'edit'
        ? [
            { name: 'title', label: 'Edition Title', required: true },
            { name: 'issueNumber', label: 'Issue Number', placeholder: '01' },
            { name: 'date', label: 'Publication Date', type: 'date' },
            { name: 'pdfUrl', label: 'PDF / Google Drive URL', type: 'url', placeholder: 'https://…' },
            { name: 'contributors', label: 'Contributors' },
            { name: 'order', label: 'Display Order', type: 'number', defaultValue: 1 },
            { name: 'body', label: 'Summary / Description', type: 'textarea', rows: 3 },
          ]
        : section === 'projects' || section === 'achievements'
          ? [
              { name: 'title', label: 'Title', required: true },
              { name: 'category', label: 'Category / Discipline' },
              { name: 'contributors', label: 'Contributors / Team' },
              { name: 'technologies', label: 'Tags / Tech Stack (comma-separated)' },
              { name: 'liveUrl', label: 'Live / Result URL', type: 'url', placeholder: 'https://…' },
              { name: 'repoUrl', label: 'Repo / Certificate URL', type: 'url', placeholder: 'https://…' },
              { name: 'order', label: 'Display Order', type: 'number', defaultValue: 1 },
              { name: 'summary', label: 'Description / Summary', type: 'textarea', rows: 3 },
            ]
          : section === 'contact'
            ? [
                { name: 'title', label: 'Link Label', required: true, placeholder: 'e.g. Instagram' },
                { name: 'link', label: 'Destination URL', type: 'url', placeholder: 'https://…' },
                { name: 'order', label: 'Display Order', type: 'number', defaultValue: 1 },
              ]
            : [
                { name: 'title', label: 'Title', required: true },
                { name: 'section', label: 'Discipline', type: 'select', options: [['science', 'Science'], ['technology', 'Technology'], ['engineering', 'Engineering'], ['mathematics', 'Mathematics']] },
                { name: 'contentType', label: 'Content Type', type: 'select', options: [['article', 'Article'], ['explainer', 'Explainer'], ['campaign', 'Campaign'], ['code', 'Code'], ['prompt', 'Prompt'], ['tool', 'Tool'], ['question', 'Question']] },
                { name: 'topic', label: 'Topic' },
                { name: 'sourceUrl', label: 'Source / Link URL', type: 'url', placeholder: 'https://…' },
                { name: 'order', label: 'Display Order', type: 'number', defaultValue: 1 },
                { name: 'summary', label: 'Summary', type: 'textarea', rows: 2 },
                { name: 'body', label: 'Full Content', type: 'textarea', rows: 4 },
              ]

  openInlineDrawer({
    title: isNew ? `Add ${section.toUpperCase()} Item` : `Edit ${existing.title || existing.id}`,
    docId: isNew ? '' : existing.id || '',
    section,
    moduleId: mod,
    isNew,
    record: existing,
    supportsPhoto: section !== 'contact',
    photoField: 'coverUrl',
    positionField: 'imagePosition',
    fields,
  })
}

/* -------------------------------------------------------------------------- */
/*  Global Mount & Delegated Listeners                                        */
/* -------------------------------------------------------------------------- */

export function syncInlineEditor(routeId) {
  currentRoute = routeId || 'home'
  renderToolbar()
}

export function initInlineEditor({ refresh, route }) {
  onRefresh = refresh
  onRoute = route
  if (mounted) {
    renderToolbar()
    return
  }
  mounted = true

  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-ie-toggle], [data-ie-admin], [data-ie-add], [data-ie-edit-site], [data-ie-edit-entry], [data-ie-hide-entry], [data-ie-del-entry], [data-ie-move-entry]')
    if (!t) return
    e.stopPropagation()

    if ('ieToggle' in t.dataset) {
      setEditMode(t.dataset.ieToggle === '1')
      return
    }
    if ('ieAdmin' in t.dataset) {
      closeInlineDrawer(true)
      onRoute('admin')
      return
    }
    if ('ieAdd' in t.dataset) {
      const sec = t.dataset.ieAdd
      if (sec === 'team') openTeamMemberEditor({ order: 13 }, true)
      else openContentEditor(sec, { section: sec, order: 1 }, true)
      return
    }
    if ('ieEditSite' in t.dataset) {
      openSiteEditor(t.dataset.ieEditSite)
      return
    }
    if ('ieEditEntry' in t.dataset) {
      const [sec, id] = t.dataset.ieEditEntry.split(':')
      const rec = (store?.records || []).find((r) => r && r.id === id)
      openContentEditor(sec, rec || { id, section: sec }, false)
      return
    }
    if ('ieHideEntry' in t.dataset) {
      const [sec, id] = t.dataset.ieHideEntry.split(':')
      const mod = sectionToModule(sec, id)
      if (!canEdit(mod, 'publish')) return
      const rec = (store?.records || []).find((r) => r && r.id === id)
      if (!rec) return
      try {
        await save(id, { ...rec, section: sec, hidden: !rec.hidden, status: rec.status || 'published', updatedAt: Date.now() })
        showToast(rec.hidden ? 'Item shown publicly.' : 'Item hidden from visitors.', 'success')
        preserveScrollRefresh()
      } catch (err) {
        showToast(`Update failed: ${err?.code || 'error'}`, 'error')
      }
      return
    }
    if ('ieDelEntry' in t.dataset) {
      const [sec, id] = t.dataset.ieDelEntry.split(':')
      const mod = sectionToModule(sec, id)
      if (!canEdit(mod, 'delete')) return
      openConfirmModal({
        title: 'Delete item?',
        body: `Permanently delete ${id} from ${sec}?`,
        onConfirm: async () => {
          try {
            await remove(id, sec)
            showToast('Item deleted.', 'success')
            preserveScrollRefresh()
          } catch (err) {
            showToast(`Delete failed: ${err?.code || 'error'}`, 'error')
          }
        },
      })
      return
    }
    if ('ieMoveEntry' in t.dataset) {
      const [sec, id, dir] = t.dataset.ieMoveEntry.split(':')
      const mod = sectionToModule(sec, id)
      if (!canEdit(mod, 'edit')) return
      const list = (store?.records || [])
        .filter((r) => r && r.section === sec)
        .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999))
      const idx = list.findIndex((r) => r.id === id)
      const swapIdx = dir === 'up' ? idx - 1 : idx + 1
      if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) return
      const a = list[idx]
      const b = list[swapIdx]
      const orderA = Number.isFinite(Number(a.order)) ? Number(a.order) : idx + 1
      const orderB = Number.isFinite(Number(b.order)) ? Number(b.order) : swapIdx + 1
      try {
        await save(a.id, { ...a, order: orderB === orderA ? swapIdx + 1 : orderB, status: a.status || 'published', hidden: Boolean(a.hidden) })
        await save(b.id, { ...b, order: orderB === orderA ? idx + 1 : orderA, status: b.status || 'published', hidden: Boolean(b.hidden) })
        await logAudit({ action: 'edit', targetType: 'entry', targetId: id, section: sec, summary: `Reordered ${id} ${dir}` })
        showToast('Order updated.', 'success')
        preserveScrollRefresh()
      } catch (err) {
        showToast(`Reorder failed: ${err?.code || 'error'}`, 'error')
      }
    }
  })

  renderToolbar()
}


/* -------------------------------------------------------------------------- */
/*  Reusable Inline Section Bar (returns '' when Edit Mode is OFF)            */
/* -------------------------------------------------------------------------- */

export function renderInlineSectionBar(sections, moduleId, label) {
  if (!isEditMode()) return ''
  const secList = Array.isArray(sections) ? sections : [sections]
  const canCreate = canEdit(moduleId, 'create')
  const canEd = canEdit(moduleId, 'edit')
  const canPub = canEdit(moduleId, 'publish')
  const canDel = canEdit(moduleId, 'delete')
  if (!canCreate && !canEd && !canPub && !canDel) return ''

  const items = (store?.records || [])
    .filter((r) => r && secList.includes(r.section) && r.id !== 'site-contact')
    .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999))

  return `<div class="ie-section-bar" data-ie-secbar="${esc(moduleId)}">
    <div class="ie-section-head">
      <span class="ie-mono">INLINE CMS · ${esc(label)}</span>
      <div class="ie-row">
        ${
          canCreate
            ? secList
                .map(
                  (s) =>
                    `<button type="button" class="ie-mini-btn ie-mini-btn--prime" data-ie-add="${esc(s)}">+ Add ${esc(s)}</button>`,
                )
                .join('')
            : ''
        }
      </div>
    </div>
    ${
      items.length
        ? `<div class="ie-item-list">
            ${items
              .map(
                (it, idx) => `<div class="ie-item-row">
                  <span class="ie-item-title">
                    <strong>${esc(it.title || it.name || it.id)}</strong>
                    <small>${esc(it.section)}${it.hidden ? ' · HIDDEN' : it.status === 'draft' ? ' · DRAFT' : ''}</small>
                  </span>
                  <div class="ie-row">
                    ${canEd ? `<button type="button" class="ie-mini-btn" data-ie-edit-entry="${esc(it.section)}:${esc(it.id)}">Edit</button>` : ''}
                    ${canEd && idx > 0 ? `<button type="button" class="ie-mini-btn" data-ie-move-entry="${esc(it.section)}:${esc(it.id)}:up" aria-label="Move up">↑</button>` : ''}
                    ${canEd && idx < items.length - 1 ? `<button type="button" class="ie-mini-btn" data-ie-move-entry="${esc(it.section)}:${esc(it.id)}:down" aria-label="Move down">↓</button>` : ''}
                    ${canPub ? `<button type="button" class="ie-mini-btn" data-ie-hide-entry="${esc(it.section)}:${esc(it.id)}">${it.hidden ? 'Show' : 'Hide'}</button>` : ''}
                    ${canDel ? `<button type="button" class="ie-mini-btn ie-mini-btn--danger" data-ie-del-entry="${esc(it.section)}:${esc(it.id)}">Delete</button>` : ''}
                  </div>
                </div>`,
              )
              .join('')}
          </div>`
        : `<p class="ie-note">No Firestore items yet in ${esc(label)}. Click <strong>+ Add</strong> to publish your first item live.</p>`
    }
  </div>`
}