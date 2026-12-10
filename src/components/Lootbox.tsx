import { useEffect, useState } from 'react';
import './Lootbox.module.css';

type Screen = 'closed' | 'shaking' | 'opening' | 'reveal' | 'disappear';

export interface Prize {
  rarity: string;
  icon: string;
  name: string;
}

interface LootboxProps {
  prizes: Prize[];
  onClaim?: (claimedPrizes: Prize[]) => void;
}

export function Lootbox({ prizes, onClaim }: LootboxProps) {
  const activePrizes = prizes.slice(0, 5);
  const [screen, setScreen] = useState<Screen>('closed');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [prevPrizes, setPrevPrizes] = useState<Prize[]>(prizes);

  if (prevPrizes !== prizes) {
    setPrevPrizes(prizes);
    setCurrentIndex(0);
    setScreen('closed');
  }

  useEffect(() => {
    if (screen === 'shaking') {
      const timer = setTimeout(() => setScreen('opening'), 600);
      return () => clearTimeout(timer);
    }
    if (screen === 'opening') {
      const timer = setTimeout(() => setScreen('reveal'), 350);
      return () => clearTimeout(timer);
    }
  }, [screen]);

  const handleOpen = () => {
    if (screen === 'closed' && activePrizes.length > 0) {
      setCurrentIndex(0);
      setScreen('shaking');
    }
  };

  const handleNextOrClaim = () => {
    if (screen !== 'reveal') return;

    if (currentIndex + 1 < activePrizes.length) {
      setCurrentIndex((prev) => prev + 1);
      setScreen('opening');
      return;
    }

    setScreen('disappear');
    onClaim?.(activePrizes);
  };

  if (activePrizes.length === 0) {
    return null;
  }

  const currentPrize = activePrizes[currentIndex];
  const isLastPrize = currentIndex >= activePrizes.length - 1;

  return (
    <div className="lootbox" data-state={screen}>
      <div className="box">
        <div className="lid" />
        <div className="body">?</div>
      </div>

      <div className="prize">
        <div className="prize-counter">
          Reward {currentIndex + 1} of {activePrizes.length}
        </div>
        <div className="prize-rarity">{currentPrize.rarity}</div>
        <div className="prize-icon">{currentPrize.icon}</div>
        <div className="prize-name">{currentPrize.name}</div>
      </div>

      {screen === 'closed' && (
        <button type="button" onClick={handleOpen}>
          Open Box ({activePrizes.length}{' '}
          {activePrizes.length === 1 ? 'Prize' : 'Prizes'})
        </button>
      )}

      {screen === 'reveal' && (
        <button type="button" onClick={handleNextOrClaim}>
          {isLastPrize ? 'Claim All' : 'Next Prize'}
        </button>
      )}
    </div>
  );
}
