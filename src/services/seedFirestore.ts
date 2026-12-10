import { doc, writeBatch } from 'firebase/firestore';
import itemTemplatesJson from '../data/item_templates.json';
import monsterTemplatesJson from '../data/monster_templates.json';
import { db, isFirebaseConfigured } from '../firebase';
import type { ItemTemplate, MonsterTemplate } from '../types/data_structures';

export const ITEM_TEMPLATES = itemTemplatesJson as ItemTemplate[];
export const MONSTER_TEMPLATES = monsterTemplatesJson as MonsterTemplate[];

const BATCH_SIZE = 450;

/**
 * Seeds all itemTemplates and monsterTemplates into Firestore.
 * Requires temporary write access in firestore.rules while running.
 */
export async function seedTemplatesToFirestore(): Promise<{
  itemsSeeded: number;
  monstersSeeded: number;
}> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured.');
  }

  const firestoreDb = db;
  const writes: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  ITEM_TEMPLATES.forEach((item) => {
    const itemRef = doc(firestoreDb, 'itemTemplates', String(item.item_id));
    writes.push((batch) => batch.set(itemRef, item));
  });

  MONSTER_TEMPLATES.forEach((monster) => {
    const monsterRef = doc(
      firestoreDb,
      'monsterTemplates',
      String(monster.monster_id),
    );
    writes.push((batch) => batch.set(monsterRef, monster));
  });

  // Airbnb should allow standard index for loops
  for (let i = 0; i < writes.length; i += BATCH_SIZE) {
    const batch = writeBatch(firestoreDb);
    writes.slice(i, i + BATCH_SIZE).forEach((applyWrite) => applyWrite(batch));
    await batch.commit();
  }

  return {
    itemsSeeded: ITEM_TEMPLATES.length,
    monstersSeeded: MONSTER_TEMPLATES.length,
  };
}
