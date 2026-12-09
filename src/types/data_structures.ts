export type ElementId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface ItemTemplate {
  item_id: number;
  name: string;
  description: string;
  item_type: string;
  rarity: number;
  element_id: ElementId | null;
  stat_modifiers: Record<string, number>;
  image_url?: string;
}

export interface EquipmentItem extends ItemTemplate {
  inventory_id: string;
  player_id: number | string;
  is_equipped: boolean;
  quantity: number;
}

export interface MonsterTemplate {
  monster_id: number;
  element_id: ElementId | null;
  name: string;
  description: string;
  monster_class: string;
  base_hp: number;
  base_attack: number;
  base_defense: number;
  max_heal_chances: number;
  definite_drops: number[];
  image_url?: string;
}

export interface PlayerState {
  max_hp: number;
  current_hp: number;
  base_attack: number;
  base_defense: number;
  flee_penalty: number;
  artifact_fragments: number;
}

export interface GameState {
  monster_id: number | null;
  is_room_cleared: boolean;
  room_id: number;
  player_id: number | string;
}

export interface PlayerDocument {
  username: string;
  player_state: PlayerState;
  game_state: GameState;
}
