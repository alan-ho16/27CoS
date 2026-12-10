import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase';
import type { PlayerState } from '../types/data_structures';
import { createMockInventory } from './equipment';

/* ---------- Types ---------- */

export interface GameStateRow {
  current_room: number;
  is_room_cleared: boolean;
  monster_id: number | null;
  player_id: number | string;
}

interface PlayerDocument {
  username: string;
  player_state: PlayerState;
}

export interface PlayerProfile {
  uid: string;
  username: string;
  player_state: PlayerState;
  game_states: GameStateRow[];
}

/* ---------- Defaults -- adjust accordingly to whatever initial player stats are ---------- */

const DEFAULT_PLAYER_STATE: PlayerState = {
  max_hp: 100,
  current_hp: 100,
  base_attack: 10,
  base_defense: 5,
  flee_penalty: 0,
  artifact_fragments: 0,
};

function normalizePlayerState(raw?: Partial<PlayerState>): PlayerState {
  return { ...DEFAULT_PLAYER_STATE, ...(raw ?? {}) };
}

// Single endless room, so one row.
function createInitialGameStates(uid: string): GameStateRow[] {
  return [
    {
      current_room: 1,
      is_room_cleared: false,
      monster_id: null,
      player_id: uid,
    },
  ];
}

async function fetchPlayerGameStates(uid: string): Promise<GameStateRow[]> {
  if (!db) return [];
  const snap = await getDocs(collection(db, 'players', uid, 'gameState'));
  return snap.docs.map((d) => d.data() as GameStateRow);
}

/* Profile  */

const inFlightProfiles = new Map<string, Promise<PlayerProfile>>();

export async function fetchOrCreateProfile(
  uid: string,
  fallbackUsername: string,
): Promise<PlayerProfile> {
  const existing = inFlightProfiles.get(uid);
  if (existing) {
    return existing;
  }

  const promise = (async (): Promise<PlayerProfile> => {
    if (!db) {
      return {
        uid,
        username: fallbackUsername,
        player_state: { ...DEFAULT_PLAYER_STATE },
        game_states: createInitialGameStates(uid),
      };
    }

    const database = db;
    const playerRef = doc(database, 'players', uid);
    const snap = await getDoc(playerRef);

    if (snap.exists()) {
      const data = snap.data() as Partial<PlayerDocument>;
      let gameStates = await fetchPlayerGameStates(uid);

      if (gameStates.length === 0) {
        gameStates = createInitialGameStates(uid);
        const batch = writeBatch(database);
        gameStates.forEach((row) => {
          const roomRef = doc(
            database,
            'players',
            uid,
            'gameState',
            String(row.current_room),
          );
          batch.set(roomRef, row);
        });
        await batch.commit();
      }

      return {
        uid,
        username: data.username || fallbackUsername,
        player_state: normalizePlayerState(data.player_state),
        game_states: gameStates,
      };
    }

    const initialDoc: PlayerDocument = {
      username: fallbackUsername,
      player_state: { ...DEFAULT_PLAYER_STATE },
    };
    const initialGameStates = createInitialGameStates(uid);

    const batch = writeBatch(db);
    batch.set(playerRef, initialDoc);

    initialGameStates.forEach((row) => {
      const roomRef = doc(
        database,
        'players',
        uid,
        'gameState',
        String(row.current_room),
      );
      batch.set(roomRef, row);
    });

    createMockInventory(uid).forEach((item) => {
      const invRef = doc(
        database,
        'players',
        uid,
        'inventory',
        item.inventory_id,
      );
      batch.set(invRef, item);
    });

    await batch.commit();

    return {
      uid,
      ...initialDoc,
      game_states: initialGameStates,
    };
  })();

  inFlightProfiles.set(uid, promise);
  try {
    return await promise;
  } finally {
    inFlightProfiles.delete(uid);
  }
}

export async function updatePlayerState(
  uid: string,
  updates: Partial<PlayerState>,
): Promise<void> {
  if (!db || Object.keys(updates).length === 0) return;

  const playerRef = doc(db, 'players', uid);
  const payload = Object.fromEntries(
    Object.entries(updates).map(([key, value]) => [
      `player_state.${key}`,
      value,
    ]),
  );
  await updateDoc(playerRef, payload);
}

/* Auth stuff with an email or fake email */

const EMAIL_DOMAIN = 'chambers.local';

const normalizeInput = (input: string) => input.trim().toLowerCase();

const toEmail = (input: string) => {
  const value = normalizeInput(input);
  return value.includes('@') ? value : `${value}@${EMAIL_DOMAIN}`;
};

const emailToUsername = (email: string | null) =>
  email ? email.split('@')[0] : 'Player';

function requireAuth() {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }
  return getAuth();
}

export async function registerPlayer(
  username: string,
  password: string,
): Promise<PlayerProfile> {
  const auth = requireAuth();
  const email = toEmail(username);
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  return fetchOrCreateProfile(cred.user.uid, emailToUsername(email));
}

export async function loginPlayer(
  username: string,
  password: string,
): Promise<PlayerProfile> {
  const auth = requireAuth();
  const email = toEmail(username);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return fetchOrCreateProfile(cred.user.uid, emailToUsername(email));
}

export async function logoutPlayer(): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  await signOut(getAuth());
}

export function subscribeToPlayerAuth(
  callback: (profile: PlayerProfile | null) => void,
): () => void {
  if (!isFirebaseConfigured || !db) {
    callback(null);
    return () => {};
  }

  return onAuthStateChanged(getAuth(), (user) => {
    if (!user) {
      callback(null);
      return;
    }
    fetchOrCreateProfile(user.uid, emailToUsername(user.email))
      .then(callback)
      .catch(() => callback(null));
  });
}
