export interface StatModifiers {
  hp?: number;
  attack?: number;
  defense?: number;
  heal?: number;
  element_value?: number;
  [key: string]: number | undefined;
}

export interface EquipmentItem {
  inventory_id: string;
  item_id: number;
  player_id: number;
  name: string;
  description: string;
  item_type: string;
  rarity: number;
  element_id: number | null;
  stat_modifiers: StatModifiers;
  turn_duration: number | null;
  is_equipped: boolean;
  quantity: number;
}
