import { doc, writeBatch } from 'firebase/firestore';
import rawItemTemplates from '../data/item_templates.json';
import { db } from '../firebase';
import type { ItemTemplate, MonsterTemplate } from '../types/equipment';

const ITEM_TEMPLATES = rawItemTemplates as ItemTemplate[];

const STARTER_MONSTERS: MonsterTemplate[] = [
  {
    monster_id: 1,
    name: 'Hubbob, Common Goblin',
    description: 'A slightly above-average height goblin.',
    base_hp: 35,
    base_def: 3,
    base_int: 2,
    base_speed: 5,
    element_id: 1,
    definite_drops: [1],
    image_url: '/monster/hubbob_goblin.png',
  },
  {
    monster_id: 2,
    name: 'Cinder Warden',
    description: 'An armored sentinel burning with ember energy.',
    base_hp: 80,
    base_def: 8,
    base_int: 6,
    base_speed: 6,
    element_id: 1,
    definite_drops: [4],
    image_url: '/monster/cinder_warden.png',
  },
];

export async function seedTemplatesToFirestore(): Promise<void> {
  if (!db) {
    throw new Error('Firebase is not configured in .env yet.');
  }

  const batch = writeBatch(db);

  for (const item of ITEM_TEMPLATES) {
    batch.set(doc(db, 'itemTemplates', String(item.item_id)), item);
  }

  for (const monster of STARTER_MONSTERS) {
    batch.set(doc(db, 'monsterTemplates', String(monster.monster_id)), monster);
  }

  await batch.commit();
}
