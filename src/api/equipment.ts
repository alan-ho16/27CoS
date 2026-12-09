import { collection, getDocs, query, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../firebase';
import type { EquipmentItem } from '../types/inventory_changes';

interface SetInventoryEquippedInput {
  playerId: number;
  inventoryId: string;
  isEquipped: boolean;
}

interface ConsumeInventoryItemInput {
  playerId: number;
  inventoryId: string;
}

export function createMockInventory(playerId: number): EquipmentItem[] {
  return [
    {
      inventory_id: 'inv-1',
      item_id: 101,
      player_id: playerId,
      name: 'Sunfire Blade',
      description: 'A warm longsword etched with solar runes.',
      item_type: 'equipment',
      rarity: 3,
      element_id: 1,
      stat_modifiers: {
        attack: 14,
        element_value: 8,
      },
      is_equipped: true,
      quantity: 1,
    },
    {
      inventory_id: 'inv-2',
      item_id: 102,
      player_id: playerId,
      name: 'Aegis Wardplate',
      description: 'Reinforced chestplate that absorbs heavy blows.',
      item_type: 'equipment',
      rarity: 3,
      element_id: 4,
      stat_modifiers: {
        hp: 30,
        defense: 11,
        element_value: 5,
      },
      is_equipped: true,
      quantity: 1,
    },
    {
      inventory_id: 'inv-3',
      item_id: 201,
      player_id: playerId,
      name: 'Crimson Draught',
      description: 'Restores HP immediately when consumed.',
      item_type: 'consumable',
      rarity: 1,
      element_id: null,
      stat_modifiers: {
        heal: 45,
      },
      is_equipped: true,
      quantity: 3,
    },
    {
      inventory_id: 'inv-4',
      item_id: 202,
      player_id: playerId,
      name: 'Stormsurge Tonic',
      description: 'Boosts attack and shock power for 3 turns.',
      item_type: 'consumable',
      rarity: 2,
      element_id: 3,
      stat_modifiers: {
        attack: 6,
        element_value: 12,
      },
      is_equipped: false,
      quantity: 2,
    },
    {
      inventory_id: 'inv-5',
      item_id: 105,
      player_id: playerId,
      name: 'Whispering Ring',
      description: 'Light band that sharpens strikes and vitality.',
      item_type: 'equipment',
      rarity: 2,
      element_id: null,
      stat_modifiers: {
        hp: 15,
        attack: 4,
      },
      is_equipped: false,
      quantity: 1,
    },
    {
      inventory_id: 'inv-6',
      item_id: 203,
      player_id: playerId,
      name: 'Vitality Vial',
      description: 'A small flask of restorative essence.',
      item_type: 'consumable',
      rarity: 1,
      element_id: null,
      stat_modifiers: {
        heal: 25,
      },
      is_equipped: false,
      quantity: 1,
    },
  ];
}

function hasFirebaseProjectConfig(): boolean {
  return Boolean(import.meta.env.VITE_FIREBASE_PROJECT_ID);
}

export async function fetchPlayerInventory(
  playerId: number,
): Promise<EquipmentItem[]> {
  if (!hasFirebaseProjectConfig()) {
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
      };
    });
  } catch {
    return createMockInventory(playerId);
  }
}

export async function setInventoryEquipped(
  playerId: number,
  inventoryId: string,
  isEquipped: boolean,
): Promise<void> {
  if (!hasFirebaseProjectConfig()) {
    return;
  }

  try {
    const callSetEquipped = httpsCallable<SetInventoryEquippedInput, void>(
      functions,
      'setInventoryEquipped',
    );
    await callSetEquipped({ playerId, inventoryId, isEquipped });
  } catch {
    // Allow local UI interaction to proceed when running without deployed callable functions
  }
}

export async function consumeInventoryItem(
  playerId: number,
  inventoryId: string,
): Promise<void> {
  if (!hasFirebaseProjectConfig()) {
    return;
  }

  try {
    const callConsumeItem = httpsCallable<ConsumeInventoryItemInput, void>(
      functions,
      'consumeInventoryItem',
    );
    await callConsumeItem({ playerId, inventoryId });
  } catch {
    // Allow local UI interaction to proceed when running without deployed callable functions
  }
}
