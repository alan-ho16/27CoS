import { useEffect, useState } from 'react';
import {
  consumeInventoryItem,
  createMockInventory,
  fetchPlayerInventory,
  setInventoryEquipped,
} from '../api/equipment';
import type { EquipmentItem } from '../types/data_structures';
import styles from './EquipmentScreen.module.css';

interface EquipmentScreenProps {
  playerId: number | string;
  maxSlots?: number;
  onBack?: () => void;
}

export function EquipmentScreen({
  playerId,
  maxSlots = 40,
  onBack,
}: EquipmentScreenProps) {
  const [items, setItems] = useState<EquipmentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadInventory = async () => {
      setIsLoading(true);
      try {
        const data = await fetchPlayerInventory(playerId);
        if (active) {
          setItems(data);
          setMessage(null);
        }
      } catch (err: unknown) {
        if (active) {
          setMessage(
            err instanceof Error ? err.message : 'Error loading inventory.',
          );
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void loadInventory();

    return () => {
      active = false;
    };
  }, [playerId]);

  const equippedItems = items.filter((item) => item.is_equipped);
  const unequippedItems = items.filter((item) => !item.is_equipped);
  const equippedCount = equippedItems.length;

  const isConsumable = (item: EquipmentItem) => item.item_type === 'consumable';

  const formatEquipmentLabel = (item: EquipmentItem): string => {
    const mods = item.stat_modifiers ?? {};
    const hp = mods.hp ?? 0;
    const atk = mods.attack ?? 0;
    const def = mods.defense ?? mods.defense ?? 0;
    const heal = mods.heal ?? 0;
    const elemVal = mods.element_value ?? 0;

    const stats = [
      hp !== 0 && `${hp > 0 ? `+${hp}` : hp} MaxHP`,
      atk !== 0 && `${atk > 0 ? `+${atk}` : atk}A`,
      def !== 0 && `${def > 0 ? `+${def}` : def}D`,
      heal !== 0 && `${heal > 0 ? `+${heal}` : heal} Heal`,
      elemVal !== 0 &&
        `${elemVal > 0 ? `+${elemVal}` : elemVal} Elem${
          item.element_id != null ? ` #${item.element_id}` : ''
        }`,
    ].filter(Boolean);

    const qty = item.quantity > 1 ? ` x${item.quantity}` : '';
    const suffix = stats.length > 0 ? ` (${stats.join(' / ')})` : '';

    return `${item.name}${qty}${suffix}`;
  };

  const handleToggleEquip = async (item: EquipmentItem) => {
    if (isBusy) return;

    if (item.is_equipped) {
      setIsBusy(true);
      try {
        await setInventoryEquipped(playerId, item.inventory_id, false);
        setItems((prev) =>
          prev.map((entry) =>
            entry.inventory_id === item.inventory_id
              ? { ...entry, is_equipped: false }
              : entry,
          ),
        );
        setMessage(`Unequipped ${item.name}.`);
      } catch (err: unknown) {
        setMessage(
          err instanceof Error ? err.message : 'Could not unequip item.',
        );
      } finally {
        setIsBusy(false);
      }
      return;
    }

    if (equippedCount >= maxSlots) {
      setMessage(`Max ${maxSlots} items equipped! Unequip something first.`);
      return;
    }

    setIsBusy(true);
    try {
      await setInventoryEquipped(playerId, item.inventory_id, true);
      setItems((prev) =>
        prev.map((entry) =>
          entry.inventory_id === item.inventory_id
            ? { ...entry, is_equipped: true }
            : entry,
        ),
      );
      setMessage(`Equipped ${item.name}!`);
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : 'Could not equip item.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleUseEquippedPotion = async (item: EquipmentItem) => {
    if (isBusy || !item.is_equipped || !isConsumable(item)) return;

    setIsBusy(true);
    try {
      await consumeInventoryItem(playerId, item.inventory_id);

      setItems((prev) =>
        prev.flatMap((entry) => {
          if (entry.inventory_id !== item.inventory_id) return [entry];

          const nextQty = entry.quantity - 1;
          if (nextQty <= 0) {
            return [];
          }

          return [{ ...entry, quantity: nextQty }];
        }),
      );

      setMessage(`Used ${item.name}!`);
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : 'Could not use potion.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetMockItems = () => {
    setItems(createMockInventory(playerId));
    setMessage('Reset to mock inventory.');
  };

  const renderItemRow = (
    item: EquipmentItem,
    showEquippedBadgeInList: boolean,
  ) => (
    <li key={item.inventory_id} className={styles.equipmentRow}>
      <div className={styles.itemDetails}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          {item.image_url && (
            <img
              src={item.image_url}
              alt={item.name}
              width={36}
              height={36}
              style={{ objectFit: 'contain', borderRadius: '4px' }}
            />
          )}
          <div>
            <strong>
              {showEquippedBadgeInList && item.is_equipped && (
                <span
                  className={styles.equippedBadge}
                  aria-label="Equipped"
                  title="Equipped"
                >
                  ★{' '}
                </span>
              )}
              {formatEquipmentLabel(item)}
            </strong>
            <p>{item.description}</p>
          </div>
        </div>
      </div>

      <div className={styles.equipmentActions}>
        <button
          type="button"
          className={styles.button}
          disabled={isBusy}
          onClick={() => handleToggleEquip(item)}
        >
          {item.is_equipped ? 'Unequip' : 'Equip'}
        </button>

        {item.is_equipped && isConsumable(item) && (
          <button
            type="button"
            className={`${styles.button} ${styles.useButton}`}
            disabled={isBusy}
            onClick={() => handleUseEquippedPotion(item)}
          >
            Use
          </button>
        )}
      </div>
    </li>
  );

  return (
    <div className={styles.screenStack}>
      <div className={styles.screenHeader}>
        <h2>
          Loadout ({equippedCount}/{maxSlots} Slots)
        </h2>
        <button
          type="button"
          className={styles.button}
          disabled={isBusy}
          onClick={handleResetMockItems}
        >
          Reset Mock Items
        </button>
      </div>

      {message && (
        <p role="status" className={styles.statusMessage}>
          {message}
        </p>
      )}

      {isLoading ? (
        <p className={styles.emptyText}>Loading loadout...</p>
      ) : items.length === 0 ? (
        <p className={styles.emptyText}>No items in inventory.</p>
      ) : (
        <div className={styles.loadoutColumns}>
          <section
            aria-label="Equipped Items"
            className={styles.equippedColumn}
          >
            <h3>Equipped ({equippedCount})</h3>
            {equippedItems.length === 0 ? (
              <p className={styles.emptyText}>No items equipped.</p>
            ) : (
              <ul className={styles.equipmentList}>
                {equippedItems.map((item) => renderItemRow(item, false))}
              </ul>
            )}
          </section>

          <section
            aria-label="Inventory Items"
            className={styles.inventoryColumn}
          >
            <h3>Inventory ({unequippedItems.length} unequipped)</h3>
            {items.length === 0 ? (
              <p className={styles.emptyText}>No items in inventory.</p>
            ) : (
              <ul className={styles.equipmentList}>
                {items.map((item) => renderItemRow(item, true))}
              </ul>
            )}
          </section>
        </div>
      )}

      {onBack && (
        <button
          type="button"
          className={`${styles.button} ${styles.backButton}`}
          onClick={onBack}
        >
          Back
        </button>
      )}
    </div>
  );
}
