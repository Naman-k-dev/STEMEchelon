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
  setDoc,
  deleteDoc,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore'
export const cfg = window.ECHELON_CONFIG?.firebase
let db, auth
export const store = { role: null, uid: null, records: [] }
export async function start(refresh) {
  if (!cfg) return
  const app = initializeApp(cfg)
  db = getFirestore(app)
  auth = getAuth(app)
  onAuthStateChanged(auth, async (user) => {
    store.uid = user?.uid
    store.role = null
    if (user)
      try {
        store.role = (await getDoc(doc(db, 'roles', user.uid))).data() || null
      } catch {}
    refresh()
  })
  await sync()
  refresh()
}
export async function sync() {
  store.records = (await getDocs(collection(db, 'entries'))).docs.map((d) => ({
    ...d.data(),
    id: d.id,
  }))
}
export const signin = () => signInWithPopup(auth, new GoogleAuthProvider())
export const logout = () => signOut(auth)
export const save = async (id, data) => {
  if (id) await setDoc(doc(db, 'entries', id), data)
  else await addDoc(collection(db, 'entries'), data)
  await sync()
}
export const remove = async (id) => {
  await deleteDoc(doc(db, 'entries', id))
  await sync()
}
export const grant = (uid, role, sections) =>
  role ? setDoc(doc(db, 'roles', uid), { role, sections }) : deleteDoc(doc(db, 'roles', uid))
export const submit = (kind, message, email) =>
  addDoc(collection(db, 'inbox'), { kind, message, email, created: serverTimestamp() })
export const inbox = async () =>
  (await getDocs(collection(db, 'inbox'))).docs
    .map((d) => d.data())
    .sort((a, b) => b.created - a.created)
