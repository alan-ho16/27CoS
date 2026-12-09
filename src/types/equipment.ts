export interface StatModifiers {
  hp?: number;
  attack?: number;
  defense?: number;
  heal?: number;
  element_value?: number;
}

export interface EquipmentItem {
  inventory_id: string;
  item_id: number;
  player_id: number | string;
  name: string;
  description: string;
  item_type: string;
  rarity: number;
  element_id: number | null;
  stat_modifiers: StatModifiers;
  is_equipped: boolean;
  quantity: number;
  image_url?: string;
}
