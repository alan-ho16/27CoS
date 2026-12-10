import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Lootbox, type Prize } from '../../components/Lootbox';

const samplePrizes: Prize[] = [
  { rarity: 'Rare', icon: '⚔️', name: 'Ember Blade' },
  { rarity: 'Epic', icon: '🧪', name: 'Crimson Draught' },
];

describe('Lootbox', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reveals prizes across timers and calls onClaim on the final prize', () => {
    const onClaim = vi.fn();
    render(<Lootbox prizes={samplePrizes} onClaim={onClaim} />);

    fireEvent.click(screen.getByRole('button', { name: /open box/i }));

    act(() => {
      vi.advanceTimersByTime(600); // shaking -> opening
    });
    act(() => {
      vi.advanceTimersByTime(350); // opening -> reveal
    });

    expect(screen.getByText('Ember Blade')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /next prize/i }));

    act(() => {
      vi.advanceTimersByTime(350); // opening -> reveal (2nd prize)
    });

    expect(screen.getByText('Crimson Draught')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /claim all/i }));

    expect(onClaim).toHaveBeenCalledWith(samplePrizes);
  });
});
