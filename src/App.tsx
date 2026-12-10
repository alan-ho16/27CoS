import './App.css';
import { type FormEvent, useEffect, useState } from 'react';
import { fetchPlayerInventory } from './api/equipment';
import {
  loginPlayer,
  logoutPlayer,
  type PlayerProfile,
  registerPlayer,
  subscribeToPlayerAuth,
} from './api/player';
import { EquipmentScreen } from './components/EquipmentScreen';
import { TowerMap } from './components/TowerMap';
import { TutorialBattle } from './components/TutorialBattle';
import monsterTemplatesJson from './data/monster_templates.json';
import { MAX_EQUIPPED_SLOTS } from './services/combat';
import type {
  EquipmentItem,
  MonsterTemplate,
  PlayerState,
} from './types/data_structures';

const MONSTER_TEMPLATES = monsterTemplatesJson as MonsterTemplate[];

type Screen =
  | 'menu'
  | 'login'
  | 'register'
  | 'tower'
  | 'equipment'
  | 'tutorial';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('menu');
  const [equipmentReturnScreen, setEquipmentReturnScreen] =
    useState<Screen>('menu');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthBusy, setIsAuthBusy] = useState(false);

  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  // null = not loaded yet (the tower waits for it)
  const [inventory, setInventory] = useState<EquipmentItem[] | null>(null);

  useEffect(() => {
    return subscribeToPlayerAuth((profile) => {
      setPlayer(profile);
    });
  }, []);

  const playerUid = player?.uid;
  // Load the inventory (incl. equipped items) whenever the tower is opened
  useEffect(() => {
    if (currentScreen !== 'tower' || !playerUid) return;
    let active = true;
    void fetchPlayerInventory(player.uid).then((items) => {
      if (active) setInventory(items);
    });
    return () => {
      active = false;
    };
  }, [currentScreen, playerUid]); // eslint-disable-line react-hooks/exhaustive-deps

  const goToTower = () => {
    if (!player) {
      setAuthError(null);
      setCurrentScreen('login');
      return;
    }
    setInventory(null); // force a fresh load (equipment may have changed)
    setCurrentScreen('tower');
  };

  const handlePlayerStateChange = (next: PlayerState) => {
    setPlayer((prev) => (prev ? { ...prev, player_state: next } : prev));
  };

  const handleAuthSubmit = async (
    e: FormEvent<HTMLFormElement>,
    mode: 'login' | 'register',
  ) => {
    e.preventDefault();
    const trimmedUsername = username.trim();
    if (!trimmedUsername) return;

    setIsAuthBusy(true);
    setAuthError(null);

    try {
      const profile =
        mode === 'register'
          ? await registerPlayer(trimmedUsername, password)
          : await loginPlayer(trimmedUsername, password);

      setPlayer(profile);
      setUsername('');
      setPassword('');
      setCurrentScreen('menu');
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : 'Authentication failed.',
      );
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await logoutPlayer();
    setPlayer(null);
    setInventory(null);
    if (currentScreen === 'equipment' || currentScreen === 'tower') {
      setCurrentScreen('menu');
    }
  };

  const openEquipment = (from: Screen) => {
    setEquipmentReturnScreen(from);
    setCurrentScreen('equipment');
  };

  const handleEquipmentBack = () => {
    if (equipmentReturnScreen === 'tower') {
      goToTower();
      return;
    }
    setCurrentScreen(equipmentReturnScreen);
  };
  const isMenuScreen =
    currentScreen === 'menu' ||
    currentScreen === 'login' ||
    currentScreen === 'register';

  return (
    <div className={`app-container ${isMenuScreen ? 'menu-view' : ''}`}>
      {/* MAIN MENU */}
      {currentScreen === 'menu' && (
        <div className="screen-stack">
          <h1>27 Chambers of Sin Demo </h1>

          {player && (
            <p className="welcome-message">
              Welcome back, <strong>{player.username}</strong>!
            </p>
          )}

          <button type="button" onClick={goToTower}>
            New Game / Continue Game
          </button>
          {player && (
            <button type="button" onClick={() => openEquipment('menu')}>
              Equipment
            </button>
          )}
          <button type="button" onClick={() => setCurrentScreen('tutorial')}>
            Tutorial
          </button>

          {!player ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setCurrentScreen('login');
                }}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setCurrentScreen('register');
                }}
              >
                Create New Account
              </button>
            </>
          ) : (
            <button type="button" onClick={handleLogout}>
              Logout
            </button>
          )}
        </div>
      )}

      {/* LOGIN SCREEN */}
      {currentScreen === 'login' && (
        <form
          onSubmit={(e) => handleAuthSubmit(e, 'login')}
          className="screen-stack"
        >
          <h2>Login</h2>
          {authError && <p role="alert">{authError}</p>}
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
          <button type="submit" disabled={isAuthBusy}>
            {isAuthBusy ? 'Logging in...' : 'Log In'}
          </button>
          <button type="button" onClick={() => setCurrentScreen('menu')}>
            Back to Menu
          </button>
        </form>
      )}

      {/* CREATE NEW ACCOUNT SCREEN */}
      {currentScreen === 'register' && (
        <form
          onSubmit={(e) => handleAuthSubmit(e, 'register')}
          className="screen-stack"
        >
          <h2>Create New Account</h2>
          {authError && <p role="alert">{authError}</p>}
          <input
            type="text"
            placeholder="Choose a Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Choose a Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
          <button type="submit" disabled={isAuthBusy}>
            {isAuthBusy ? 'Creating account...' : 'Create Account'}
          </button>
          <button type="button" onClick={() => setCurrentScreen('menu')}>
            Back to Menu
          </button>
        </form>
      )}

      {/* THE ENDLESS CHAMBER (single repeatable room) */}
      {currentScreen === 'tower' &&
        player &&
        (inventory ? (
          <TowerMap
            uid={player.uid}
            playerState={player.player_state}
            inventory={inventory}
            monsters={MONSTER_TEMPLATES}
            onPlayerStateChange={handlePlayerStateChange}
            onInventoryChange={setInventory}
            onOpenEquipment={() => openEquipment('tower')}
            onBack={() => setCurrentScreen('menu')}
          />
        ) : (
          <div className="screen-stack">
            <p>Loading chamber...</p>
          </div>
        ))}

      {/* EQUIPMENT & INVENTORY SCREEN */}
      {currentScreen === 'equipment' &&
        (player ? (
          <EquipmentScreen
            playerId={player.uid}
            maxSlots={MAX_EQUIPPED_SLOTS}
            onBack={handleEquipmentBack}
          />
        ) : (
          <div className="screen-stack">
            <p>Sign in or create an account to view equipment.</p>
            <button type="button" onClick={() => setCurrentScreen('login')}>
              Login
            </button>
            <button type="button" onClick={() => setCurrentScreen('menu')}>
              Back to Menu
            </button>
          </div>
        ))}

      {/* TUTORIAL SCREEN */}
      {currentScreen === 'tutorial' && (
        <TutorialBattle onExit={() => setCurrentScreen('menu')} />
      )}
    </div>
  );
}
