/* Owner sign-in. Access is decided by the Firestore rules, not by this file:
   only an owner account can read the waitlist, so a refused read means no access. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.2.0/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'https://www.gstatic.com/firebasejs/12.2.0/firebase-auth.js';
import { getFirestore, doc, collection, getDocs, deleteDoc, query, limit } from 'https://www.gstatic.com/firebasejs/12.2.0/firebase-firestore.js';

const app = initializeApp({ apiKey: 'AIzaSyDGSYIB_YIpbWyUMJ1d-v00-xADnvaWckk', authDomain: 'fynx-c7a28.firebaseapp.com', projectId: 'fynx-c7a28', storageBucket: 'fynx-c7a28.firebasestorage.app', messagingSenderId: '1011050657868', appId: '1:1011050657868:web:2c5ad5a1b275e6c9b05ce9' });
const auth = getAuth(app), db = getFirestore(app);
const SIGN_IN = new URL('../admin-login.html', import.meta.url).href;

export async function isOwner() {
  try { await getDocs(query(collection(db, 'waitlist'), limit(1))); return true; }
  catch (e) { if (e.code === 'permission-denied') return false; throw e; }
}
export function requireOwner(ready) {
  const gate = document.getElementById('gate');
  let done = false;
  onAuthStateChanged(auth, async user => {
    if (!user) { location.replace(SIGN_IN + (location.pathname.includes('/legacy/') ? '?to=legacy' : '')); return; }
    if (done) return;
    try {
      if (!(await isOwner())) { await signOut(auth); return; }
      done = true; ready(user);
    } catch (e) { gate.textContent = 'We could not check your access. Check your connection and reload the page.'; }
  });
}
export const leave = () => signOut(auth);
export const signIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const resetPassword = email => sendPasswordResetEmail(auth, email);
export async function people() {
  const snap = await getDocs(collection(db, 'waitlist'));
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
}
export const removePerson = id => deleteDoc(doc(db, 'waitlist', id));
