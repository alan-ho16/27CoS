import '@testing-library/jest-dom/vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  consumeInventoryItem,
  fetchPlayerInventory,
  setInventoryEquipped,
} from '../../api/equipment';
import { EquipmentScreen } from '../../components/EquipmentScreen';

vi.mock('../../api/equipment', () => ({
  consumeInventoryItem: vi.fn(),
  createMockInventory: vi.fn(),
  fetchPlayerInventory: vi.fn(),
  setInventoryEquipped: vi.fn(),
}));

const sword = {
  inventory_id: 1,
  name: 'Ember Blade',
  item_type: 'weapon',
  description: 'A warm sword.',
  quantity: 1,
  is_equipped: false,
  stat_modifiers: { attack: 5 },
};

const potion = {
  inventory_id: 2,
  name: 'Crimson Draught',
  item_type: 'consumable',
  description: 'Restores health.',
  quantity: 2,
  is_equipped: true,
  stat_modifiers: { heal: 10 },
};

async function renderScreen(maxSlots?: number) {
  vi.mocked(fetchPlayerInventory).mockResolvedValue([sword, potion] as never);
  render(<EquipmentScreen playerId={7} maxSlots={maxSlots} />);
  const equipped = await screen.findByRole('region', {
    name: 'Equipped Items',
  });
  return within(equipped);
}

describe('EquipmentScreen', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('equips an item', async () => {
    await renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Equip' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Equipped Ember Blade!',
    );
    expect(setInventoryEquipped).toHaveBeenCalledWith(7, 1, true);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Loadout (2/20 Slots)',
    );
  });

  it('blocks equipping when all slots are full', async () => {
    await renderScreen(1);

    fireEvent.click(screen.getByRole('button', { name: 'Equip' }));

    expect(screen.getByRole('status')).toHaveTextContent(
      'Max 1 items equipped!',
    );
    expect(setInventoryEquipped).not.toHaveBeenCalled();
  });

  it('uses an equipped potion and lowers its quantity', async () => {
    const equipped = await renderScreen();
    expect(
      equipped.getByText('Crimson Draught x2 (+10 Heal)'),
    ).toBeInTheDocument();

    fireEvent.click(equipped.getByRole('button', { name: 'Use' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Used Crimson Draught!',
    );
    expect(consumeInventoryItem).toHaveBeenCalledWith(7, 2);
    expect(
      equipped.getByText('Crimson Draught (+10 Heal)'),
    ).toBeInTheDocument();
  });
});
