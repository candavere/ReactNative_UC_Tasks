import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from './firebaseConfig';

export async function ensureUserProfile(uid, email) {
  if (!db) {
    throw { code: 'unavailable' };
  }
  const ref = doc(db, 'users', uid);
  const snapshot = await getDoc(ref);
  if (snapshot.exists()) {
    return { id: snapshot.id, ...snapshot.data() };
  }
  const cleanEmail = (email || '').trim().toLowerCase();
  await setDoc(ref, {
    email: cleanEmail,
    createdAt: serverTimestamp(),
  });
  return null;
}

export async function getUserProfile(uid) {
  if (!db) {
    throw { code: 'unavailable' };
  }
  const snapshot = await getDoc(doc(db, 'users', uid));
  if (!snapshot.exists()) {
    return null;
  }
  return { id: snapshot.id, ...snapshot.data() };
}

export function formatFirestoreDate(timestamp) {
  if (!timestamp || typeof timestamp.toDate !== 'function') {
    return null;
  }
  return timestamp.toDate().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
