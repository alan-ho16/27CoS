import './App.css';
import { type FormEvent, useEffect, useState } from 'react';
import {
  loginPlayer,
  logoutPlayer,
  type PlayerProfile,
  registerPlayer,
  subscribeToPlayerAuth,
  updateRoomCleared,
} from './api/player';
import { EquipmentScreen } from './components/EquipmentScreen';
import { TowerMap } from './components/TowerMap';
import { TutorialBattle } from './components/TutorialBattle';
import type { Room, TowerLevel } from './data/chambers';

type Screen =
  | 'menu'
  | 'login'
  | 'register'
  | 'tower'
  | 'battle'
  | 'equipment'
  | 'tutorial';

function getClearedRoomIds(profile: PlayerProfile | null): number[] {
  if (!profile) return [];
  return profile.game_states
    .filter((room) => room.is_room_cleared)
    .map((room) => room.current_room);
}

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('menu');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthBusy, setIsAuthBusy] = useState(false);

  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [activeSelection, setActiveSelection] = useState<{
    level: TowerLevel;
    room: Room;
  } | null>(null);
  const [clearedRoomIds, setClearedRoomIds] = useState<number[]>([]);

  useEffect(() => {
    return subscribeToPlayerAuth((profile) => {
      setPlayer(profile);
      setClearedRoomIds(getClearedRoomIds(profile));
    });
  }, []);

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
      setClearedRoomIds(getClearedRoomIds(profile));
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
    setClearedRoomIds([]);
    if (currentScreen === 'equipment') {
      setCurrentScreen('menu');
    }
  };

  const markRoomCleared = (roomId: number) => {
    setClearedRoomIds((prev) =>
      prev.includes(roomId) ? prev : [...prev, roomId],
    );
    if (player) {
      setPlayer((prev) =>
        prev
          ? {
              ...prev,
              game_states: prev.game_states.map((row) =>
                row.current_room === roomId
                  ? { ...row, is_room_cleared: true }
                  : row,
              ),
            }
          : null,
      );
      void updateRoomCleared(player.uid, roomId, true);
    }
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
          <h1>27 Chambers of Sin</h1>

          {player && (
            <p className="welcome-message">
              Welcome back, <strong>{player.username}</strong>!
            </p>
          )}

          <button type="button" onClick={() => setCurrentScreen('tower')}>
            New Game
          </button>
          {player && (
            <button type="button" onClick={() => setCurrentScreen('equipment')}>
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

      {/* TOWER MAP SCREEN */}
      {currentScreen === 'tower' && (
        <TowerMap
          clearedRoomIds={clearedRoomIds}
          onBack={() => setCurrentScreen('menu')}
          onSelectRoom={(level, room) => {
            setActiveSelection({ level, room });
            setCurrentScreen('battle');
          }}
        />
      )}

      {/* EQUIPMENT & INVENTORY SCREEN */}
      {currentScreen === 'equipment' &&
        (player ? (
          <EquipmentScreen
            playerId={player.uid}
            maxSlots={40}
            onBack={() => setCurrentScreen('menu')}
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

      {/* ROOM BATTLE SCREEN */}
      {currentScreen === 'battle' && activeSelection && (
        <div className="screen-stack">
          <h2>
            {activeSelection.level.title} — {activeSelection.room.name}
          </h2>
          <p>{activeSelection.room.description}</p>

          <button
            type="button"
            onClick={() => {
              markRoomCleared(activeSelection.room.id);
              setCurrentScreen('tower');
            }}
          >
            Complete Room (Test Clear)
          </button>

          <button type="button" onClick={() => setCurrentScreen('tower')}>
            Retreat to Tower
          </button>
        </div>
      )}

      {/* TUTORIAL SCREEN */}
      {currentScreen === 'tutorial' && (
        <TutorialBattle onExit={() => setCurrentScreen('menu')} />
      )}
    </div>
  );
}