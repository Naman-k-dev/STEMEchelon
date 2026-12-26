export const MODULES = [
  { id: 'homepage', label: 'Homepage' },
  { id: 'clubInfo', label: 'Club Info & Pages' },
  { id: 'team', label: 'Team & Members' },
  { id: 'events', label: 'Events' },
  { id: 'stem', label: 'STEM Universe & Lab' },
  { id: 'editIssues', label: 'Echelon Edit' },
  { id: 'showcase', label: 'Projects & Achievements' },
  { id: 'media', label: 'Media Library' },
  { id: 'contact', label: 'Contact & Feedback' },
  { id: 'settings', label: 'Site Settings' },
]

export const ACTIONS = ['create', 'edit', 'delete', 'publish']

export const GOVERNANCE_KEYS = [
  { id: 'manageAccess', label: 'Manage Custom Authorizers' },
  { id: 'manageAdmins', label: 'Promote / Demote Admins (Owner only)' },
  { id: 'viewAuditLogs', label: 'View Audit Logs' },
  { id: 'backupRestore', label: 'Backup & Restore JSON' },
]

export const ROLES = ['main_admin', 'admin', 'sub_admin', 'custom_authorizer']

export const ROLE_LABELS = {
  main_admin: 'Main Admin (Owner)',
  admin: 'Admin',
  sub_admin: 'Sub Admin',
  custom_authorizer: 'Custom Authorizer',
}

export const SITE_DOC_MODULES = {
  'site-home': 'homepage',
  'site-about': 'clubInfo',
  'site-lab': 'clubInfo',
  'site-library': 'clubInfo',
  'site-settings': 'settings',
}

export const VALID_SECTIONS = [
  'site',
  'team',
  'events',
  'science',
  'technology',
  'engineering',
  'mathematics',
  'edit',
  'projects',
  'achievements',
  'media',
  'contact',
  'settings',
]

export function emptyPermissions() {
  const map = {}
  for (const mod of MODULES) {
    for (const act of ACTIONS) {
      map[`${mod.id}_${act}`] = false
    }
  }
  for (const gov of GOVERNANCE_KEYS) {
    map[gov.id] = false
  }
  return map
}

export function fullPermissions() {
  const map = emptyPermissions()
  for (const key of Object.keys(map)) {
    map[key] = true
  }
  return map
}

export function buildPresetPermissions(presetName) {
  const base = emptyPermissions()
  if (presetName === 'Owner') return fullPermissions()
  if (presetName === 'Full Admin') {
    for (const mod of MODULES) {
      for (const act of ACTIONS) base[`${mod.id}_${act}`] = true
    }
    base.viewAuditLogs = true
    base.backupRestore = true
    return base
  }
  if (presetName === 'Content Manager') {
    for (const modId of ['homepage', 'clubInfo', 'stem', 'editIssues', 'showcase', 'media']) {
      base[`${modId}_create`] = true
      base[`${modId}_edit`] = true
      base[`${modId}_publish`] = true
    }
    return base
  }
  if (presetName === 'Events Lead') {
    for (const act of ACTIONS) base[`events_${act}`] = true
    base.media_create = true
    base.media_edit = true
    return base
  }
  if (presetName === 'Echelon Edit Writer') {
    base.editIssues_create = true
    base.editIssues_edit = true
    base.media_create = true
    base.media_edit = true
    return base
  }
  if (presetName === 'Showcase Moderator') {
    base.showcase_create = true
    base.showcase_edit = true
    base.showcase_publish = true
    base.media_create = true
    base.media_edit = true
    return base
  }
  return base
}

export const PRESETS = [
  'Owner',
  'Full Admin',
  'Content Manager',
  'Events Lead',
  'Echelon Edit Writer',
  'Showcase Moderator',
  'Custom',
]

export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : ''
}

export function sectionToModule(section, docId = '') {
  if (!section || typeof section !== 'string') return null
  if (section === 'site') return SITE_DOC_MODULES[docId] || null
  if (section === 'team') return 'team'
  if (section === 'events') return 'events'
  if (['science', 'technology', 'engineering', 'mathematics'].includes(section)) return 'stem'
  if (section === 'edit') return 'editIssues'
  if (['projects', 'achievements'].includes(section)) return 'showcase'
  if (section === 'media') return 'media'
  if (section === 'contact') return 'contact'
  if (section === 'settings') return 'settings'
  return null
}

export function isActiveProfile(profile) {
  return Boolean(profile && profile.active === true && ROLES.includes(profile.role))
}

export function isMainAdmin(profile) {
  return Boolean(isActiveProfile(profile) && profile.role === 'main_admin')
}

export function can(profile, moduleId, action) {
  if (!isActiveProfile(profile) || !moduleId || !action) return false
  if (profile.role === 'main_admin') return true
  return Boolean(profile.permissions && profile.permissions[`${moduleId}_${action}`] === true)
}

export function canGov(profile, key) {
  if (!isActiveProfile(profile) || !key) return false
  if (profile.role === 'main_admin') return true
  if (key === 'manageAdmins') return false
  return Boolean(profile.permissions && profile.permissions[key] === true)
}
