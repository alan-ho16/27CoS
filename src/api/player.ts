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

    const playerRef = doc(db, 'players', uid);
    const snap = await getDoc(playerRef);

    if (snap.exists()) {
      const data = snap.data() as Partial<PlayerDocument>;
      let gameStates = await fetchPlayerGameStates(uid);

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
  })();

  inFlightProfiles.set(uid, promise);
  try {
    return await promise;
  } finally {
    inFlightProfiles.delete(uid);
  }
}