import { initializeApp } from 'firebase/app'
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth'
import {
  getFirestore,
  getDocs,
  getDoc,
  collection,
  doc,
  query,
  where,
  orderBy,
  limit,
  setDoc,
  deleteDoc,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore'
import { isActiveProfile, normalizeEmail } from './permissions'

export const cfg = window.ECHELON_CONFIG?.firebase

let db
let auth

export const store = {
  uid: null,
  email: '',
  emailVerified: false,
  displayName: '',
  access: null,
  role: null,
  authError: '',
  records: Array.isArray(window.ECHELON_CONFIG?.entries) ? [...window.ECHELON_CONFIG.entries] : [],
}

export async function start(refresh) {
  if (!cfg) {
    refresh()
    return
  }
  const app = initializeApp(cfg)
  db = getFirestore(app)
  auth = getAuth(app)

  onAuthStateChanged(auth, async (user) => {
    store.uid = user?.uid || null
    store.email = normalizeEmail(user?.email)
    store.emailVerified = Boolean(user?.emailVerified)
    store.displayName = user?.displayName || ''
    store.access = null
    store.role = null
    store.authError = ''

    if (user && store.emailVerified && store.email) {
      try {
        const snap = await getDoc(doc(db, 'accessControl', store.email))
        if (snap.exists()) {
          store.access = { ...snap.data(), id: snap.id }
          store.role = isActiveProfile(store.access) ? store.access : null
        }
      } catch (err) {
        store.authError = err?.code || 'access-lookup-failed'
      }
    }

    try {
      await sync()
    } catch {}
    refresh()
  })

  await sync()
  refresh()
}

export async function sync() {
  if (!db) return
  const col = collection(db, 'entries')
  const snap = isActiveProfile(store.access)
    ? await getDocs(col)
    : await getDocs(query(col, where('status', '==', 'published'), where('hidden', '==', false)))
  store.records = snap.docs.map((d) => ({ ...d.data(), id: d.id }))
}

export const signin = () => {
  if (!auth) return Promise.reject(new Error('Firebase Auth not configured'))
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  return signInWithPopup(auth, provider)
}

export const logout = () => (auth ? signOut(auth) : Promise.resolve())

export async function logAudit({ action, targetType = 'entry', targetId = '', section = '', summary = '' }) {
  if (!db || !isActiveProfile(store.access) || !store.email) return
  try {
    await addDoc(collection(db, 'auditLogs'), {
      actorEmail: store.email,
      actorUid: store.uid || '',
      actorRole: store.access.role || '',
      action: String(action || 'edit'),
      targetType: String(targetType),
      targetId: String(targetId || ''),
      section: String(section || ''),
      summary: String(summary || '').slice(0, 300),
      createdAt: serverTimestamp(),
    })
  } catch {}
}

export const save = async (id, data) => {
  if (!db) return
  const payload = {
    ...data,
    hidden: Boolean(data.hidden),
    status: data.status === 'draft' ? 'draft' : 'published',
    updatedAt: data.updatedAt || Date.now(),
    updatedByEmail: store.email || '',
  }
  let targetId = id
  if (id) {
    await setDoc(doc(db, 'entries', id), payload, { merge: true })
  } else {
    const ref = await addDoc(collection(db, 'entries'), payload)
    targetId = ref.id
  }
  await logAudit({
    action: payload.status === 'published' ? 'publish' : id ? 'edit' : 'create',
    targetType: 'entry',
    targetId,
    section: payload.section || '',
    summary: `${id ? 'Updated' : 'Created'} ${payload.section || 'entry'}: ${payload.title || targetId}`,
  })
  await sync()
}

export const remove = async (id, section = '') => {
  if (!db || !id) return
  await deleteDoc(doc(db, 'entries', id))
  await logAudit({
    action: 'delete',
    targetType: 'entry',
    targetId: id,
    section,
    summary: `Deleted ${section || 'entry'} (${id})`,
  })
  await sync()
}

export async function listAccess() {
  if (!db) return []
  const snap = await getDocs(collection(db, 'accessControl'))
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }))
}

export async function saveAccess(email, data, isNew = false) {
  if (!db) return
  const normalized = normalizeEmail(email)
  if (!normalized) throw new Error('Valid email is required')
  const payload = {
    ...data,
    email: normalized,
    updatedAt: Date.now(),
    updatedBy: store.email || '',
  }
  await setDoc(doc(db, 'accessControl', normalized), payload)
  await logAudit({
    action: isNew ? 'access_grant' : 'access_update',
    targetType: 'accessControl',
    targetId: normalized,
    summary: `${isNew ? 'Granted' : 'Updated'} ${payload.role} access for ${normalized}`,
  })
}

export async function deleteAccess(email) {
  if (!db) return
  const normalized = normalizeEmail(email)
  if (!normalized) return
  await deleteDoc(doc(db, 'accessControl', normalized))
  await logAudit({
    action: 'access_revoke',
    targetType: 'accessControl',
    targetId: normalized,
    summary: `Revoked access for ${normalized}`,
  })
}

export async function listAuditLogs(maxItems = 100) {
  if (!db) return []
  const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(maxItems))
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }))
}

export const submit = (kind, message, email) =>
  addDoc(collection(db, 'inbox'), { kind, message, email, created: serverTimestamp() })

export const inbox = async () =>
  (await getDocs(collection(db, 'inbox'))).docs
    .map((d) => d.data())
    .sort((a, b) => (b.created?.seconds || 0) - (a.created?.seconds || 0))
