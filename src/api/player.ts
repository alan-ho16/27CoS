import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  arrayUnion,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase';
import { createMockInventory } from './equipment';

export interface PlayerProfile {
  uid: string;
  username: string;
  clearedRoomIds: number[];
  current_hp: number;
  max_hp: number;
  defense: number;
  intelligence: number;
  speed: number;
}

const DEFAULT_STATS = {
  clearedRoomIds: [] as number[],
  current_hp: 100,
  max_hp: 100,
  defense: 5,
  intelligence: 5,
  speed: 5,
};

// Allows your existing "Username" login form to work with Firebase Email/Password Auth
function toAuthEmail(username: string): string {
  const cleaned = username.trim().toLowerCase();
  if (cleaned.includes('@')) return cleaned;
  const safe = cleaned.replace(/[^a-z0-9._-]/g, '');
  return `${safe}@27chambers.local`;
}

async function fetchOrCreateProfile(
  uid: string,
  fallbackUsername: string,
): Promise<PlayerProfile> {
  if (!db) {
    return { uid, username: fallbackUsername, ...DEFAULT_STATS };
  }

  const playerRef = doc(db, 'players', uid);
  const snap = await getDoc(playerRef);

  if (snap.exists()) {
    return { uid, ...(snap.data() as Omit<PlayerProfile, 'uid'>) };
  }

  const profile: PlayerProfile = {
    uid,
    username: fallbackUsername,
    ...DEFAULT_STATS,
  };

  await setDoc(playerRef, {
    username: profile.username,
    ...DEFAULT_STATS,
  });

  // Seed starter inventory for a brand-new player
  const batch = writeBatch(db);
  for (const item of createMockInventory(uid)) {
    const invRef = doc(db, 'players', uid, 'inventory', item.inventory_id);
    batch.set(invRef, item);
  }
  await batch.commit();

  return profile;
}

export async function registerPlayer(
  username: string,
  password: string,
): Promise<PlayerProfile> {
  const trimmed = username.trim();
  if (!isFirebaseConfigured || !auth) {
    return { uid: `local-${trimmed}`, username: trimmed, ...DEFAULT_STATS };
  }

  const cred = await createUserWithEmailAndPassword(
    auth,
    toAuthEmail(trimmed),
    password,
  );
  return fetchOrCreateProfile(cred.user.uid, trimmed);
}

export async function loginPlayer(
  username: string,
  password: string,
): Promise<PlayerProfile> {
  const trimmed = username.trim();
  if (!isFirebaseConfigured || !auth) {
    return { uid: `local-${trimmed}`, username: trimmed, ...DEFAULT_STATS };
  }

  const cred = await signInWithEmailAndPassword(
    auth,
    toAuthEmail(trimmed),
    password,
  );
  return fetchOrCreateProfile(cred.user.uid, trimmed);
}

export async function logoutPlayer(): Promise<void> {
  if (isFirebaseConfigured && auth) {
    await signOut(auth);
  }
}

export function subscribeToPlayerAuth(
  onChange: (player: PlayerProfile | null) => void,
): () => void {
  if (!isFirebaseConfigured || !auth) {
    return () => {};
  }

  return onAuthStateChanged(auth, async (user) => {
    if (!user) {
      onChange(null);
      return;
    }
    const fallbackName = user.email?.split('@')[0] ?? 'Player';
    const profile = await fetchOrCreateProfile(user.uid, fallbackName);
    onChange(profile);
  });
}

export async function saveClearedRoom(
  uid: string,
  roomId: number,
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;

  const playerRef = doc(db, 'players', uid);
  await updateDoc(playerRef, {
    clearedRoomIds: arrayUnion(roomId),
  });
}