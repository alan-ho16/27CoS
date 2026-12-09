import { useState } from 'react';
import {
  type BattleState,
  computePlayerCombatStats,
  createBattleState,
  executeAttackTurn,
  executeConsumableTurn,
  executeFleeTurn,
  persistBattleConsumableUse,
  persistBattleDefeat,
  persistBattleFlee,
  persistBattleVictory,
} from '../services/combat'; // adjust path if your combat file is elsewhere
import type {
  EquipmentItem,
  MonsterTemplate,
  PlayerState,
} from '../types/data_structures';
import { Lootbox, type Prize } from './Lootbox';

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

  const stats = computePlayerCombatStats(playerState, inventory);
  const consumables = inventory.filter(
    (item) => item.item_type === 'consumable' && item.quantity > 0,
  );

  // Pick a random monster (or scale by wins) and start room #1
  const startNextFight = () => {
    if (monsters.length === 0) return;
    const randomMonster = monsters[Math.floor(Math.random() * monsters.length)];

    const freshBattle = createBattleState(
      1, // Single endless room
      randomMonster,
      playerState,
      inventory,
    );

    setLootPrizes(null);
    setBattle(freshBattle);
  };

  const handleAttack = async () => {
    if (!battle || battle.status !== 'active' || isBusy) return;
    setIsBusy(true);

    try {
      const next = executeAttackTurn(battle, playerState, inventory);
      setBattle(next);

      if (next.status === 'victory') {
        const granted = await persistBattleVictory(uid, next);
        setWins((prev) => prev + 1);
        onPlayerStateChange({ ...playerState, current_hp: next.playerHp });

        if (granted.length > 0) {
          // Merge newly granted items into local inventory state
          const updatedInventory = [...inventory];
          for (const drop of granted) {
            const existingIdx = updatedInventory.findIndex(
              (i) => i.item_id === drop.item_id,
            );
            if (existingIdx >= 0) {
              updatedInventory[existingIdx] = drop;
            } else {
              updatedInventory.push(drop);
            }
          }
          onInventoryChange(updatedInventory);

          setLootPrizes(
            granted.map((item) => ({
              rarity:
                item.rarity >= 4
                  ? 'Legendary'
                  : item.rarity === 3
                    ? 'Epic'
                    : item.rarity === 2
                      ? 'Rare'
                      : 'Common',
              icon: item.item_type === 'consumable' ? '🧪' : '⚔️',
              name: item.name,
            })),
          );
        } else {
          // Fallback lootbox prize if monster.definite_drops was empty
          setLootPrizes([
            { rarity: 'Common', icon: '🪙', name: 'Chamber Gold Pouch' },
          ]);
        }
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
      await persistBattleConsumableUse(uid, item.item_id);

      const updatedInventory = inventory
        .map((inv) =>
          inv.item_id === item.item_id
            ? { ...inv, quantity: inv.quantity - 1 }
            : inv,
        )
        .filter((inv) => inv.quantity > 0);

      onInventoryChange(updatedInventory);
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
    <div className="tower-screen">
      <div className="tower-header">
        <button type="button" onClick={onBack}>
          Back to Menu
        </button>
        <h2>The Endless Chamber — Clears: {wins}</h2>
        <button type="button" onClick={onOpenEquipment}>
          Equipment ({stats.equippedItems.length}/20)
        </button>
      </div>

      {/* LOBBY VIEW (Before Entering or After Fleeing/Defeat) */}
      {!battle && (
        <>
          <div className="map-wrapper">
            <img
              src={towerImage}
              alt="Levels of Inferno Tower"
              className="tower-image"
            />
          </div>

          <div className="room-card">
            <h3>Chamber I — Endless Gauntlet</h3>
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

      {/* ACTIVE / FINISHED BATTLE VIEW */}
      {battle && (
        <div className="battle-panel">
          <div className="monster-box">
            <img
              src={battle.monster.image_url}
              alt={battle.monster.name}
              style={{ width: 140, height: 140, objectFit: 'contain' }}
            />
            <h3>{battle.monster.name}</h3>
            <p>
              Monster HP: {battle.monsterHp} / {battle.monsterMaxHp}
            </p>
          </div>

          <div className="player-box">
            <p>
              Your HP: {battle.playerHp} / {stats.maxHp} | ATK:{' '}
              {stats.effectiveAttack} | DEF: {stats.effectiveDefense}
            </p>
            <p className="battle-log">{battle.lastMessage}</p>
          </div>

          {/* ACTIVE COMBAT ACTIONS */}
          {battle.status === 'active' && (
            <div className="battle-actions">
              <button type="button" onClick={handleAttack} disabled={isBusy}>
                Fight
              </button>

              {consumables.map((pot) => (
                <button
                  key={pot.item_id}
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

          {/* VICTORY -> LOOTBOX + INSTANT RE-ENTRY */}
          {battle.status === 'victory' && (
            <div className="victory-panel">
              {lootPrizes && <Lootbox prizes={lootPrizes} />}
              <div className="battle-actions">
                <button type="button" onClick={startNextFight}>
                  Fight Again
                </button>
                <button type="button" onClick={onOpenEquipment}>
                  Equip New Loot
                </button>
              </div>
            </div>
          )}

          {/* DEFEAT OR FLED -> RE-ENTER OR GEAR UP */}
          {(battle.status === 'defeat' || battle.status === 'fled') && (
            <div className="battle-actions">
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
