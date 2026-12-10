import { grantInventoryItem } from '../api/equipment';
import itemTemplatesJson from '../data/item_templates.json';
import type { EquipmentItem, ItemTemplate } from '../types/data_structures';

const ITEM_TEMPLATES = itemTemplatesJson as ItemTemplate[];

export const LOOTBOX_SIZE = 5;

// Rarity tiers 1-4 (anything above 4 is treated as 4). Higher = rarer.
const RARITY_WEIGHTS: Record<number, number> = {
  1: 50, // Common
  2: 30, // Rare
  3: 15, // Epic
  4: 5, // Legendary
};

const tierOf = (item: ItemTemplate) => Math.min(4, Math.max(1, item.rarity));

export function rarityLabel(rarity: number): string {
  if (rarity >= 4) return 'Legendary';
  if (rarity === 3) return 'Epic';
  if (rarity === 2) return 'Rare';
  return 'Common';
}

/** Weighted roll, restricted to tiers that actually have items in the templates. */
function rollRarityTier(): number | null {
  const available = Object.entries(RARITY_WEIGHTS)
    .map(([tier, weight]) => ({ tier: Number(tier), weight }))
    .filter(({ tier }) => ITEM_TEMPLATES.some((t) => tierOf(t) === tier));

  const total = available.reduce((sum, entry) => sum + entry.weight, 0);
  if (total === 0) return null;

  let remaining = Math.random() * total;
  const matched = available.find((entry) => {
    remaining -= entry.weight;
    return remaining < 0;
  });

  return matched ? matched.tier : available[available.length - 1].tier;
}

/** Rolls one rarity, then picks LOOTBOX_SIZE items (duplicates allowed) of that rarity. */
export function rollLootbox(): ItemTemplate[] {
  const tier = rollRarityTier();
  if (tier === null) return [];

  const pool = ITEM_TEMPLATES.filter((t) => tierOf(t) === tier);
  if (pool.length === 0) return [];

  return Array.from(
    { length: LOOTBOX_SIZE },
    () => pool[Math.floor(Math.random() * pool.length)],
  );
}

/** Rolls a lootbox and writes the items to players/{uid}/inventory. */
export async function openLootbox(uid: string): Promise<ItemTemplate[]> {
  const items = rollLootbox();

  const counts = new Map<number, number>();
  items.forEach((item) => {
    counts.set(item.item_id, (counts.get(item.item_id) ?? 0) + 1);
  });

  const grants: Promise<unknown>[] = [];
  counts.forEach((amount, itemId) => {
    grants.push(grantInventoryItem(uid, itemId, amount));
  });
  await Promise.all(grants);

  return items;
}

/** Mirrors what grantInventoryItem did in Firestore, for local React state. */
export function mergeGrantedItems(
  inventory: EquipmentItem[],
  granted: ItemTemplate[],
  playerId: number | string,
): EquipmentItem[] {
  const next = [...inventory];

  granted.forEach((template) => {
    const idx = next.findIndex((entry) => entry.item_id === template.item_id);
    if (idx >= 0) {
      next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
    } else {
      next.push({
        ...template,
        inventory_id: `inv-${template.item_id}`,
        player_id: playerId,
        is_equipped: false,
        quantity: 1,
        image_url: template.image_url ?? `/item/item_${template.item_id}.png`,
      });
    }
  });

  return next;
}
