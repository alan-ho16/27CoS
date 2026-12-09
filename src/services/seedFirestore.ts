import { doc, writeBatch } from 'firebase/firestore';
import rawItemTemplates from '../data/item_templates.json';
import { db } from '../firebase';
import type { ItemTemplate, MonsterTemplate } from '../types/data_structures';

const ITEM_TEMPLATES = rawItemTemplates as ItemTemplate[];

const STARTER_MONSTERS: MonsterTemplate[] = [
  {
    monster_id: 1,
    element_id: 1,
    name: 'Hubbob, Common Goblin',
    description: 'A slightly above-average height goblin.',
    monster_class: 'Minion',
    base_hp: 35,
    base_attack: 6,
    base_defense: 3,
    max_heal_chances: 1,
    definite_drops: [1],
    image_url: '/monster/hubbob_goblin.png',
  },
  {
    monster_id: 2,
    element_id: 1,
    name: 'Cinder Warden',
    description: 'An armored sentinel burning with ember energy.',
    monster_class: 'Elite',
    base_hp: 80,
    base_attack: 14,
    base_defense: 8,
    max_heal_chances: 2,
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