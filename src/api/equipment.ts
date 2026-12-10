import {
  collection,
  doc,
  getDocs,
  query,
  runTransaction,
  updateDoc,
  where,
} from 'firebase/firestore';
import rawItemTemplates from '../data/item_templates.json';
import { db, isFirebaseConfigured } from '../firebase';
import type { EquipmentItem, ItemTemplate } from '../types/data_structures';

const ITEM_TEMPLATES = rawItemTemplates as ItemTemplate[];

export function createMockInventory(
  playerId: number | string,
): EquipmentItem[] {
  return ITEM_TEMPLATES.slice(0, 6).map((template, index) => ({
    ...template,
    inventory_id: `inv-${template.item_id}`,
    player_id: playerId,
    is_equipped: index < 3,
    quantity: template.item_type === 'consumable' ? 3 : 1,
  }));
}

export async function fetchPlayerInventory(
  playerId: number | string,
): Promise<EquipmentItem[]> {
  if (!isFirebaseConfigured || !db) {
    return createMockInventory(playerId);
  }

  try {
    const inventoryRef = collection(
      db,
      'players',
      String(playerId),
      'inventory',
    );
    const q = query(inventoryRef, where('quantity', '>', 0));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return createMockInventory(playerId);
    }

    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data() as Omit<EquipmentItem, 'inventory_id'>;
      return {
        ...data,
        inventory_id: docSnap.id,
        player_id: data.player_id ?? playerId,
        element_id: data.element_id ?? null,
        stat_modifiers: data.stat_modifiers ?? {},
        image_url: data.image_url ?? `/item/item_${data.item_id}.png`,
      };
    });
  } catch {
    return createMockInventory(playerId);
  }
}

export async function setInventoryEquipped(
  playerId: number | string,
  inventoryId: string,
  isEquipped: boolean,
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    return;
  }

  const itemRef = doc(
    db,
    'players',
    String(playerId),
    'inventory',
    inventoryId,
  );
  await updateDoc(itemRef, { is_equipped: isEquipped });
}

export async function consumeInventoryItem(
  playerId: number | string,
  inventoryId: string,
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    return;
  }

  const itemRef = doc(
    db,
    'players',
    String(playerId),
    'inventory',
    inventoryId,
  );
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(itemRef);
    if (!snap.exists()) return;

    const currentQty = Number(snap.data().quantity ?? 0);
    if (currentQty <= 1) {
      tx.delete(itemRef);
    } else {
      tx.update(itemRef, { quantity: currentQty - 1 });
    }
  });
}

export async function grantInventoryItem(
  playerId: number | string,
  itemId: number,
  amount = 1,
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    return;
  }

  const template = ITEM_TEMPLATES.find((t) => t.item_id === itemId);
  if (!template) return;

  const inventoryId = `inv-${itemId}`;
  const itemRef = doc(
    db,
    'players',
    String(playerId),
    'inventory',
    inventoryId,
  );

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(itemRef);
    if (snap.exists()) {
      const currentQty = Number(snap.data().quantity ?? 0);
      tx.update(itemRef, { quantity: currentQty + amount });
    } else {
      tx.set(itemRef, {
        ...template,
        player_id: playerId,
        is_equipped: false,
        quantity: amount,
      });
    }
  });
}
