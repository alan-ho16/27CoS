import { doc, writeBatch } from 'firebase/firestore';
import itemTemplatesJson from '../data/item_templates.json';
import monsterTemplatesJson from '../data/monster_templates.json';
import { db, isFirebaseConfigured } from '../firebase';
import type { ItemTemplate, MonsterTemplate } from '../types/data_structures';

export const ITEM_TEMPLATES = itemTemplatesJson as ItemTemplate[];
export const MONSTER_TEMPLATES = monsterTemplatesJson as MonsterTemplate[];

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

  const batch = writeBatch(db);

  for (const item of ITEM_TEMPLATES) {
    const itemRef = doc(db, 'itemTemplates', String(item.item_id));
    batch.set(itemRef, item);
  }

  for (const monster of MONSTER_TEMPLATES) {
    const monsterRef = doc(db, 'monsterTemplates', String(monster.monster_id));
    batch.set(monsterRef, monster);
  }

  await batch.commit();

  return {
    itemsSeeded: ITEM_TEMPLATES.length,
    monstersSeeded: MONSTER_TEMPLATES.length,
  };
}
