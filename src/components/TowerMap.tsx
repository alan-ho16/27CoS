import { useState } from 'react';
import {
  type BattleState,
  computePlayerCombatStats,
  createBattleState,
  executeAttackTurn,
  executeConsumableTurn,
  executeFleeTurn,
  MAX_EQUIPPED_SLOTS,
  persistBattleConsumableUse,
  persistBattleDefeat,
  persistBattleFlee,
  persistBattleVictory,
} from '../services/combat';
import { mergeGrantedItems, openLootbox, rarityLabel } from '../services/loot';
import type {
  EquipmentItem,
  MonsterTemplate,
  PlayerState,
} from '../types/data_structures';
import { Lootbox, type Prize } from './Lootbox';
import styles from './TowerMap.module.css';
const towerImage = '/levels_of_inferno.png';

interface TowerMapProps {
  uid: string;
  playerState: PlayerState;
  inventory: EquipmentItem[];
  monsters: MonsterTemplate[];
  onPlayerStateChange: (next: PlayerState) => void;
  onInventoryChange: (next: EquipmentItem[]) => void;
  onOpenEquipment: () => void;
  onBack: () => void;
}

export function TowerMap({
  uid,
  playerState,
  inventory,
  monsters,
  onPlayerStateChange,
  onInventoryChange,
  onOpenEquipment,
  onBack,
}: TowerMapProps) {
  const [wins, setWins] = useState(0);
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [lootPrizes, setLootPrizes] = useState<Prize[] | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // Derived from playerState + equipped items in inventory
  const stats = computePlayerCombatStats(playerState, inventory);
  const consumables = inventory.filter(
    (item) => item.item_type === 'consumable' && item.quantity > 0,
  );

  const startNextFight = () => {
    if (monsters.length === 0) return;
    const monster = monsters[Math.floor(Math.random() * monsters.length)];

    setLootPrizes(null);
    setBattle(createBattleState(1, monster, playerState, inventory));
  };

  const handleAttack = async () => {
    if (!battle || battle.status !== 'active' || isBusy) return;
    setIsBusy(true);

    try {
      const next = executeAttackTurn(battle, playerState, inventory);
      setBattle(next);

      if (next.status === 'victory') {
        await persistBattleVictory(uid, next);
        onPlayerStateChange({
          ...playerState,
          current_hp: next.playerHp,
          flee_penalty: 0,
        });
        setWins((prev) => prev + 1);

        // Lootbox: random rarity, 5 items of that rarity, saved to inventory
        const items = await openLootbox(uid);
        onInventoryChange(mergeGrantedItems(inventory, items, uid));
        setLootPrizes(
          items.map((item) => ({
            rarity: rarityLabel(item.rarity),
            icon: item.item_type === 'consumable' ? '🧪' : '⚔️',
            name: item.name,
          })),
        );
      } else if (next.status === 'defeat') {
        const revivedHp = await persistBattleDefeat(uid, 1);
        onPlayerStateChange({ ...playerState, current_hp: revivedHp });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleUseConsumable = async (item: EquipmentItem) => {
    if (!battle || battle.status !== 'active' || isBusy) return;
    setIsBusy(true);

    try {
      const next = executeConsumableTurn(battle, item, playerState, inventory);
      await persistBattleConsumableUse(uid, item.inventory_id);

      onInventoryChange(
        inventory
          .map((inv) =>
            inv.inventory_id === item.inventory_id
              ? { ...inv, quantity: inv.quantity - 1 }
              : inv,
          )
          .filter((inv) => inv.quantity > 0),
      );
      setBattle(next);

      if (next.status === 'defeat') {
        const revivedHp = await persistBattleDefeat(uid, 1);
        onPlayerStateChange({ ...playerState, current_hp: revivedHp });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleFlee = async () => {
    if (!battle || battle.status !== 'active' || isBusy) return;
    setIsBusy(true);

    try {
      const next = executeFleeTurn(battle, playerState);
      const updatedState = await persistBattleFlee(
        uid,
        playerState,
        next.playerHp,
      );
      onPlayerStateChange(updatedState);
      setBattle(next);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className={styles.towerScreen}>
      <div className={styles.towerHeader}>
        <button type="button" onClick={onBack}>
          Back to Menu
        </button>
        <h2>The Endless Chamber — Clears: {wins}</h2>
        <button type="button" onClick={onOpenEquipment}>
          Equipment ({stats.equippedItems.length}/{MAX_EQUIPPED_SLOTS})
        </button>
      </div>

      {!battle && (
        <>
          <div className={styles.mapWrapper}>
            <img
              src={towerImage}
              alt="Levels of Inferno Tower"
              className={styles.towerImage}
            />
          </div>

          <div className={styles.roomCard}>
            <h3>The Endless Chamber</h3>
            <p>
              HP: {playerState.current_hp}/{stats.maxHp} | ATK:{' '}
              {stats.effectiveAttack} | DEF: {stats.effectiveDefense} | Element:{' '}
              {stats.activeElementName}
            </p>
            <button type="button" onClick={startNextFight}>
              {wins > 0 ? 'Fight Next Monster' : 'Enter Chamber'}
            </button>
          </div>
        </>
      )}

      {battle && (
        <div className={styles.battlePanel}>
          <div className={styles.monsterBox}>
            {battle.monster.image_url && (
              <img
                src={battle.monster.image_url}
                alt={battle.monster.name}
                style={{ width: 140, height: 140, objectFit: 'contain' }}
              />
            )}
            <h3>{battle.monster.name}</h3>
            <p>
              Monster HP: {battle.monsterHp} / {battle.monsterMaxHp}
            </p>
          </div>

          <div className={styles.playerBox}>
            <p>
              Your HP: {battle.playerHp} / {stats.maxHp} | ATK:{' '}
              {stats.effectiveAttack} | DEF: {stats.effectiveDefense}
            </p>
            <p className={styles.battleLog}>{battle.lastMessage}</p>
          </div>

          {battle.status === 'active' && (
            <div className={styles.battleActions}>
              <button type="button" onClick={handleAttack} disabled={isBusy}>
                Fight
              </button>

              {consumables.map((pot) => (
                <button
                  key={pot.inventory_id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleUseConsumable(pot)}
                >
                  Use {pot.name} ({pot.quantity})
                </button>
              ))}

              <button type="button" onClick={handleFlee} disabled={isBusy}>
                Flee (-10% ATK)
              </button>
            </div>
          )}

          {battle.status === 'victory' && (
            <div className={styles.victoryPanel}>
              {lootPrizes && <Lootbox prizes={lootPrizes} />}
              <div className={styles.battleActions}>
                <button
                  type="button"
                  onClick={startNextFight}
                  disabled={isBusy}
                >
                  Fight Again
                </button>
                <button type="button" onClick={onOpenEquipment}>
                  Equip New Loot
                </button>
              </div>
            </div>
          )}

          {(battle.status === 'defeat' || battle.status === 'fled') && (
            <div className={styles.battleActions}>
              <button type="button" onClick={startNextFight}>
                Re-enter Chamber
              </button>
              <button type="button" onClick={onOpenEquipment}>
                Manage Equipment / Heal
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
