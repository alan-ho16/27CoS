import {
  consumeInventoryItem,
  grantInventoryItem,
} from '../api/equipment';
import {
  updatePlayerState,
  updateRoomCleared,
} from '../api/player';
import {
  getElementMultiplier,
  getElementName,
} from '../data/elements';
import type {
  ElementId,
  EquipmentItem,
  MonsterTemplate,
  PlayerState,
} from '../types/data_structures';

export const MAX_EQUIPPED_SLOTS = 20;
export const FLEE_PENALTY_STEP_PERCENT = 10;
export const MAX_FLEE_PENALTY_PERCENT = 90;
const MONSTER_HEAL_THRESHOLD_RATIO = 0.3;
const MONSTER_HEAL_RESTORE_RATIO = 0.35;

export interface ComputedPlayerCombatStats {
  maxHp: number;
  baseAttack: number;
  effectiveAttack: number;
  effectiveDefense: number;
  bonusHp: number;
  bonusAttack: number;
  bonusDefense: number;
  bonusElementValue: number;
  fleePenaltyPercent: number;
  activeElementId: ElementId | null;
  activeElementName: string;
  equippedItems: EquipmentItem[];
}

export interface DamageBreakdown {
  damage: number;
  multiplier: number;
  attackerElementId: ElementId | null;
  defenderElementId: ElementId | null;
  isImmune: boolean;
  isEffective: boolean;
  isResisted: boolean;
}

export type BattleStatus = 'active' | 'victory' | 'defeat' | 'fled';

export interface BattleState {
  roomNumber: number;
  monster: MonsterTemplate;
  monsterHp: number;
  monsterMaxHp: number;
  monsterRemainingHeals: number;
  playerHp: number;
  status: BattleStatus;
  lastMessage: string;
}

/**
 * Selects the player's attacking/defending element from the equipped item
 * with the highest stat_modifiers.element_value (tie-broken by rarity, then item_id).
 */
export function resolvePlayerActiveElement(
  equippedItems: EquipmentItem[],
): ElementId | null {
  const elementalItems = equippedItems.filter(
    (item): item is EquipmentItem & { element_id: ElementId } =>
      item.element_id !== null,
  );

  if (elementalItems.length === 0) {
    return null;
  }

  elementalItems.sort((a, b) => {
    const aVal = a.stat_modifiers.element_value ?? 0;
    const bVal = b.stat_modifiers.element_value ?? 0;
    if (bVal !== aVal) return bVal - aVal;
    if (b.rarity !== a.rarity) return b.rarity - a.rarity;
    return a.item_id - b.item_id;
  });

  return elementalItems[0].element_id;
}

/**
 * Aggregates player_state stats with all equipped item stat_modifiers
 * and applies the cumulative flee_penalty percentage to attack.
 */
export function computePlayerCombatStats(
  playerState: PlayerState,
  inventory: EquipmentItem[],
): ComputedPlayerCombatStats {
  const equippedItems = inventory.filter((item) => item.is_equipped);

  let bonusHp = 0;
  let bonusAttack = 0;
  let bonusDefense = 0;
  let bonusElementValue = 0;

  for (const item of equippedItems) {
    bonusHp += item.stat_modifiers.hp ?? 0;
    bonusAttack += item.stat_modifiers.attack ?? 0;
    bonusDefense += item.stat_modifiers.def ?? 0;
    bonusElementValue += item.stat_modifiers.element_value ?? 0;
  }

  const maxHp = Math.max(1, playerState.max_hp + bonusHp);
  const rawAttack = Math.max(0, playerState.base_attack + bonusAttack);
  const fleePenaltyPercent = Math.min(
    MAX_FLEE_PENALTY_PERCENT,
    Math.max(0, playerState.flee_penalty ?? 0),
  );
  const fleeMultiplier = Math.max(0.1, 1 - fleePenaltyPercent / 100);
  const effectiveAttack = Math.max(1, Math.round(rawAttack * fleeMultiplier));
  const effectiveDefense = Math.max(0, playerState.base_defense + bonusDefense);

  const activeElementId = resolvePlayerActiveElement(equippedItems);

  return {
    maxHp,
    baseAttack: playerState.base_attack,
    effectiveAttack,
    effectiveDefense,
    bonusHp,
    bonusAttack,
    bonusDefense,
    bonusElementValue,
    fleePenaltyPercent,
    activeElementId,
    activeElementName: getElementName(activeElementId),
    equippedItems,
  };
}

/**
 * Computes elemental damage using the 9x9 matrix.
 * Same-element matchups have a 0 multiplier and deal 0 damage (immunity).
 */
export function calculateCombatDamage(params: {
  rawAttack: number;
  defenderDefense: number;
  attackerElementId: ElementId | null;
  defenderElementId: ElementId | null;
}): DamageBreakdown {
  const {
    rawAttack,
    defenderDefense,
    attackerElementId,
    defenderElementId,
  } = params;

  const multiplier = getElementMultiplier(attackerElementId, defenderElementId);

  if (multiplier === 0) {
    return {
      damage: 0,
      multiplier,
      attackerElementId,
      defenderElementId,
      isImmune: true,
      isEffective: false,
      isResisted: false,
    };
  }

  const scaledAttack = rawAttack * multiplier;
  const damage = Math.max(1, Math.floor(scaledAttack - defenderDefense));

  return {
    damage,
    multiplier,
    attackerElementId,
    defenderElementId,
    isImmune: false,
    isEffective: multiplier > 1,
    isResisted: multiplier < 1,
  };
}

function formatMultiplierTag(breakdown: DamageBreakdown): string {
  if (breakdown.isImmune) return ' (Immune! 0x)';
  if (breakdown.isEffective) return ` (Super effective! ${breakdown.multiplier}x)`;
  if (breakdown.isResisted) return ` (Resisted ${breakdown.multiplier}x)`;
  return '';
}

/**
 * Initializes a fresh BattleState when the player enters a chamber.
 */
export function createBattleState(
  roomNumber: number,
  monster: MonsterTemplate,
  playerState: PlayerState,
  inventory: EquipmentItem[],
): BattleState {
  const stats = computePlayerCombatStats(playerState, inventory);
  const startingPlayerHp = Math.max(
    1,
    Math.min(stats.maxHp, playerState.current_hp),
  );

  return {
    roomNumber,
    monster,
    monsterHp: monster.base_hp,
    monsterMaxHp: monster.base_hp,
    monsterRemainingHeals: monster.max_heal_chances,
    playerHp: startingPlayerHp,
    status: 'active',
    lastMessage: `A ${getElementName(monster.element_id)}-attuned ${monster.name} blocks Chamber ${roomNumber}!`,
  };
}

/**
 * Resolves the monster's response phase (either healing if low HP with charges remaining,
 * or attacking the player).
 */
function resolveMonsterPhase(
  state: BattleState,
  playerStats: ComputedPlayerCombatStats,
  prefixMessage: string,
): BattleState {
  const { monster, monsterHp, monsterMaxHp, monsterRemainingHeals, playerHp } =
    state;

  const shouldHeal =
    monsterRemainingHeals > 0 &&
    monsterHp > 0 &&
    monsterHp <= Math.ceil(monsterMaxHp * MONSTER_HEAL_THRESHOLD_RATIO);

  if (shouldHeal) {
    const healAmount = Math.max(
      1,
      Math.ceil(monsterMaxHp * MONSTER_HEAL_RESTORE_RATIO),
    );
    const healedHp = Math.min(monsterMaxHp, monsterHp + healAmount);
    const actualRestored = healedHp - monsterHp;

    return {
      ...state,
      monsterHp: healedHp,
      monsterRemainingHeals: monsterRemainingHeals - 1,
      lastMessage: `${prefixMessage} ${monster.name} draws upon its vitality and recovers ${actualRestored} HP!`,
    };
  }

  const enemyHit = calculateCombatDamage({
    rawAttack: monster.base_attack,
    defenderDefense: playerStats.effectiveDefense,
    attackerElementId: monster.element_id,
    defenderElementId: playerStats.activeElementId,
  });

  const nextPlayerHp = Math.max(0, playerHp - enemyHit.damage);
  const enemyTag = formatMultiplierTag(enemyHit);

  if (nextPlayerHp === 0) {
    return {
      ...state,
      playerHp: 0,
      status: 'defeat',
      lastMessage: `${prefixMessage} ${monster.name} strikes for ${enemyHit.damage} dmg${enemyTag}! You collapsed and retreated to the chamber map.`,
    };
  }

  return {
    ...state,
    playerHp: nextPlayerHp,
    lastMessage: `${prefixMessage} ${monster.name} hits back for ${enemyHit.damage} dmg${enemyTag}!`,
  };
}

/**
 * Executes a full FIGHT turn: player attacks first, then surviving monster acts.
 */
export function executeAttackTurn(
  battle: BattleState,
  playerState: PlayerState,
  inventory: EquipmentItem[],
): BattleState {
  if (battle.status !== 'active') return battle;

  const stats = computePlayerCombatStats(playerState, inventory);
  const playerHit = calculateCombatDamage({
    rawAttack: stats.effectiveAttack + stats.bonusElementValue,
    defenderDefense: battle.monster.base_defense,
    attackerElementId: stats.activeElementId,
    defenderElementId: battle.monster.element_id,
  });

  const nextMonsterHp = Math.max(0, battle.monsterHp - playerHit.damage);
  const hitTag = formatMultiplierTag(playerHit);
  const attackMsg = `You dealt ${playerHit.damage} dmg${hitTag}!`;

  if (nextMonsterHp === 0) {
    return {
      ...battle,
      monsterHp: 0,
      status: 'victory',
      lastMessage: `${attackMsg} ${battle.monster.name} has been defeated!`,
    };
  }

  return resolveMonsterPhase(
    {
      ...battle,
      monsterHp: nextMonsterHp,
    },
    stats,
    attackMsg,
  );
}

/**
 * Executes a consumable item turn: restores player HP from stat_modifiers.heal,
 * then lets the monster act. (Also call consumeInventoryItem in Firestore.)
 */
export function executeConsumableTurn(
  battle: BattleState,
  consumable: EquipmentItem,
  playerState: PlayerState,
  inventory: EquipmentItem[],
): BattleState {
  if (battle.status !== 'active') return battle;

  const stats = computePlayerCombatStats(playerState, inventory);
  const healAmount = consumable.stat_modifiers.heal ?? 0;
  const nextPlayerHp = Math.min(stats.maxHp, battle.playerHp + healAmount);
  const restored = nextPlayerHp - battle.playerHp;

  const healMsg = `Used ${consumable.name} (+${restored} HP).`;

  return resolveMonsterPhase(
    {
      ...battle,
      playerHp: nextPlayerHp,
    },
    stats,
    healMsg,
  );
}

/**
 * Marks battle status as fled and formats the -10% attack penalty message.
 */
export function executeFleeTurn(
  battle: BattleState,
  playerState: PlayerState,
): BattleState {
  if (battle.status !== 'active') return battle;

  const nextPenalty = Math.min(
    MAX_FLEE_PENALTY_PERCENT,
    (playerState.flee_penalty ?? 0) + FLEE_PENALTY_STEP_PERCENT,
  );

  return {
    ...battle,
    status: 'fled',
    lastMessage: `You fled from ${battle.monster.name}! Attack penalty is now -${nextPenalty}%.`,
  };
}

/**
 * Persists victory to Firestore:
 * 1. Saves surviving current_hp
 * 2. Sets is_room_cleared = true on players/{uid}/gameState/{roomNumber}
 * 3. Grants all monster.definite_drops into players/{uid}/inventory
 */
export async function persistBattleVictory(
  uid: string,
  battle: BattleState,
): Promise<EquipmentItem[]> {
  await updatePlayerState(uid, {
    current_hp: battle.playerHp,
  });

  await updateRoomCleared(uid, battle.roomNumber, true);

  const grantedDrops: EquipmentItem[] = [];
  for (const itemId of battle.monster.definite_drops) {
    const item = await grantInventoryItem(uid, itemId, 1);
    if (item) {
      grantedDrops.push(item);
    }
  }

  return grantedDrops;
}

/**
 * Persists defeat without resetting the run: leaves the player at 1 HP
 * so they can return to the chamber map, re-equip, or heal.
 */
export async function persistBattleDefeat(
  uid: string,
  reviveHp = 1,
): Promise<number> {
  const safeHp = Math.max(1, reviveHp);
  await updatePlayerState(uid, {
    current_hp: safeHp,
  });
  return safeHp;
}

/**
 * Persists fleeing to Firestore: saves current battle HP and adds +10%
 * to player_state.flee_penalty.
 */
export async function persistBattleFlee(
  uid: string,
  playerState: PlayerState,
  currentBattleHp: number,
): Promise<PlayerState> {
  const nextPenalty = Math.min(
    MAX_FLEE_PENALTY_PERCENT,
    (playerState.flee_penalty ?? 0) + FLEE_PENALTY_STEP_PERCENT,
  );
  const safeHp = Math.max(1, currentBattleHp);

  await updatePlayerState(uid, {
    current_hp: safeHp,
    flee_penalty: nextPenalty,
  });

  return {
    ...playerState,
    current_hp: safeHp,
    flee_penalty: nextPenalty,
  };
}

/**
 * Persists consumable usage in Firestore when used during combat.
 */
export async function persistBattleConsumableUse(
  uid: string,
  itemId: number,
): Promise<void> {
  await consumeInventoryItem(uid, itemId);
}