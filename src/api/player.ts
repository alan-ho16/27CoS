import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase';
import type {
  GameState,
  PlayerDocument,
  PlayerState,
} from '../types/data_structures';
import { createMockInventory } from './equipment';

export const TOTAL_CHAMBERS = 27;
export const FINAL_BOSS_ROOM = 28;
export const TOTAL_GAME_STATE_ROWS = 28;

export interface PlayerProfile extends PlayerDocument {
  uid: string;
  game_states: GameState[];
}

export const DEFAULT_PLAYER_STATE: PlayerState = {
  max_hp: 100,
  current_hp: 100,
  base_attack: 10,
  base_defense: 5,
  flee_penalty: 0,
  artifact_fragments: 0,
};

/**
 * Generates the 28 default GameState rows (rooms 1-27 + room 28 final boss).
 * Pass an optional roomMonsterMap to assign specific monster_ids per room.
 */
export function createInitialGameStates(
  playerId: number | string,
  roomMonsterMap: Record<number, number | null> = {},
): GameState[] {
  return Array.from({ length: TOTAL_GAME_STATE_ROWS }, (_, index) => {
    const roomNumber = index + 1;
    const defaultMonsterId =
      roomNumber in roomMonsterMap ? roomMonsterMap[roomNumber] : roomNumber;

    return {
      player_id: playerId,
      current_room: roomNumber,
      monster_id: defaultMonsterId,
      is_room_cleared: false,
    };
  });
}

function normalizePlayerState(
  raw: Partial<PlayerState> | undefined,
): PlayerState {
  return {
    ...DEFAULT_PLAYER_STATE,
    ...(raw ?? {}),
  };
}

function toAuthEmail(username: string): string {
  const cleaned = username.trim().toLowerCase();
  if (cleaned.includes('@')) return cleaned;
  const safe = cleaned.replace(/[^a-z0-9._-]/g, '');
  return `${safe}@27chambers.local`;
}

/**
 * Fetches all 28 GameState rows from players/{uid}/gameState sorted by current_room (1..28).
 */
export async function fetchPlayerGameStates(
  uid: string,
): Promise<GameState[]> {
  if (!isFirebaseConfigured || !db) {
    return createInitialGameStates(uid);
  }

  const snap = await getDocs(collection(db, 'players', uid, 'gameState'));
  if (snap.empty) {
    return [];
  }

  return snap.docs
    .map((d) => d.data() as GameState)
    .sort((a, b) => a.current_room - b.current_room);
}

/**
 * Fetches a single room's GameState row (1..28).
 */
export async function fetchRoomGameState(
  uid: string,
  roomNumber: number,
): Promise<GameState | null> {
  if (!isFirebaseConfigured || !db) {
    return (
      createInitialGameStates(uid).find(
        (r) => r.current_room === roomNumber,
      ) ?? null
    );
  }

  const roomRef = doc(db, 'players', uid, 'gameState', String(roomNumber));
  const snap = await getDoc(roomRef);
  return snap.exists() ? (snap.data() as GameState) : null;
}

/**
 * Ensures players/{uid} exists with player_state, 28 GameState rows, and starter inventory.
 */
export async function fetchOrCreateProfile(
  uid: string,
  fallbackUsername: string,
): Promise<PlayerProfile> {
  if (!db) {
    return {
      uid,
      username: fallbackUsername,
      player_state: { ...DEFAULT_PLAYER_STATE },
      game_states: createInitialGameStates(uid),
    };
  }

  const playerRef = doc(db, 'players', uid);
  const snap = await getDoc(playerRef);

  if (snap.exists()) {
    const data = snap.data() as Partial<PlayerDocument>;
    let gameStates = await fetchPlayerGameStates(uid);

    // Backfill 28 GameState rows if an existing test user predates the 28-row schema
    if (gameStates.length === 0) {
      gameStates = createInitialGameStates(uid);
      const batch = writeBatch(db);
      for (const row of gameStates) {
        const roomRef = doc(
          db,
          'players',
          uid,
          'gameState',
          String(row.current_room),
        );
        batch.set(roomRef, row);
      }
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

  for (const row of initialGameStates) {
    const roomRef = doc(
      db,
      'players',
      uid,
      'gameState',
      String(row.current_room),
    );
    batch.set(roomRef, row);
  }

  for (const item of createMockInventory(uid)) {
    const invRef = doc(db, 'players', uid, 'inventory', item.inventory_id);
    batch.set(invRef, item);
  }

  await batch.commit();

  return {
    uid,
    ...initialDoc,
    game_states: initialGameStates,
  };
}

export async function registerPlayer(
  username: string,
  password: string,
): Promise<PlayerProfile> {
  const trimmed = username.trim();
  if (!isFirebaseConfigured || !auth) {
    return {
      uid: `local-${trimmed}`,
      username: trimmed,
      player_state: { ...DEFAULT_PLAYER_STATE },
      game_states: createInitialGameStates(`local-${trimmed}`),
    };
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
    return {
      uid: `local-${trimmed}`,
      username: trimmed,
      player_state: { ...DEFAULT_PLAYER_STATE },
      game_states: createInitialGameStates(`local-${trimmed}`),
    };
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

/**
 * Updates is_room_cleared on players/{uid}/gameState/{roomNumber}
 * so other features can check whether a chamber or the final boss is cleared.
 */
export async function updateRoomCleared(
  uid: string,
  roomNumber: number,
  isRoomCleared = true,
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;

  const roomRef = doc(db, 'players', uid, 'gameState', String(roomNumber));
  await updateDoc(roomRef, {
    is_room_cleared: isRoomCleared,
  });
}

/**
 * Updates the active monster_id assigned to a specific room row.
 */
export async function updateRoomMonster(
  uid: string,
  roomNumber: number,
  monsterId: number | null,
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;

  const roomRef = doc(db, 'players', uid, 'gameState', String(roomNumber));
  await updateDoc(roomRef, {
    monster_id: monsterId,
  });
}

/**
 * Returns true when all 27 regular chambers have is_room_cleared === true,
 * unlocking room 28 (Final Boss).
 */
export function isFinalBossUnlocked(gameStates: GameState[]): boolean {
  const chambers = gameStates.filter(
    (row) => row.current_room >= 1 && row.current_room <= TOTAL_CHAMBERS,
  );
  return (
    chambers.length === TOTAL_CHAMBERS &&
    chambers.every((row) => row.is_room_cleared)
  );
}

/**
 * Partially updates nested fields under players/{uid}.player_state.
 */
export async function updatePlayerState(
  uid: string,
  patch: Partial<PlayerState>,
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;

  const updates: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) {
      updates[`player_state.${key}`] = value;
    }
  }

  if (Object.keys(updates).length === 0) return;

  const playerRef = doc(db, 'players', uid);
  await updateDoc(playerRef, updates);
}

/**
 * Atomically applies an HP delta clamped between 0 and player_state.max_hp.
 */
export async function adjustPlayerHp(
  uid: string,
  delta: number,
): Promise<PlayerState> {
  if (!isFirebaseConfigured || !db) {
    const nextHp = Math.max(
      0,
      Math.min(
        DEFAULT_PLAYER_STATE.max_hp,
        DEFAULT_PLAYER_STATE.current_hp + delta,
      ),
    );
    return { ...DEFAULT_PLAYER_STATE, current_hp: nextHp };
  }

  const playerRef = doc(db, 'players', uid);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(playerRef);
    const data = snap.exists()
      ? (snap.data() as Partial<PlayerDocument>)
      : undefined;
    const current = normalizePlayerState(data?.player_state);

    const nextHp = Math.max(
      0,
      Math.min(current.max_hp, current.current_hp + delta),
    );

    tx.update(playerRef, { 'player_state.current_hp': nextHp });
    return {
      ...current,
      current_hp: nextHp,
    };
  });
}

/**
 * Resets player_state and resets all 28 GameState rows to is_room_cleared: false.
 */
export async function resetPlayerRun(
  uid: string,
  preserveFragments = false,
): Promise<PlayerProfile> {
  if (!isFirebaseConfigured || !db) {
    return {
      uid,
      username: 'Adventurer',
      player_state: { ...DEFAULT_PLAYER_STATE },
      game_states: createInitialGameStates(uid),
    };
  }

  const playerRef = doc(db, 'players', uid);
  const snap = await getDoc(playerRef);
  const data = snap.exists()
    ? (snap.data() as Partial<PlayerDocument>)
    : undefined;
  const currentState = normalizePlayerState(data?.player_state);

  const nextPlayerState: PlayerState = {
    ...DEFAULT_PLAYER_STATE,
    artifact_fragments: preserveFragments ? currentState.artifact_fragments : 0,
  };
  const nextGameStates = createInitialGameStates(uid);

  const batch = writeBatch(db);
  batch.update(playerRef, { player_state: nextPlayerState });

  for (const row of nextGameStates) {
    const roomRef = doc(
      db,
      'players',
      uid,
      'gameState',
      String(row.current_room),
    );
    batch.set(roomRef, row);
  }

  await batch.commit();

  return {
    uid,
    username: data?.username || 'Adventurer',
    player_state: nextPlayerState,
    game_states: nextGameStates,
  };
}