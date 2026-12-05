import './App.css';
import { useState } from 'react';
import { TutorialBattle } from './components/TutorialBattle';
import { TowerMap } from './components/TowerMap';
import type { Room, TowerLevel } from './data/chambers';
import { EquipmentScreen } from './components/EquipmentScreen';
type Screen =
  | 'menu'
  | 'login'
  | 'register'
  | 'tower'
  | 'battle'
  | 'equipment'
  | 'tutorial';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('menu');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loggedInUser, setLoggedInUser] = useState<string | null>(null);
  const [activeSelection, setActiveSelection] = useState<{
    level: TowerLevel;
    room: Room;
  } | null>(null);
  const [clearedRoomIds, setClearedRoomIds] = useState<number[]>([]);

  const handleAuthSubmit = (e: React.SubmitEvent) => {
    e.preventDefault();
    const trimmedUsername = username.trim();
    if (!trimmedUsername) return;

    setLoggedInUser(trimmedUsername);
    setUsername('');
    setPassword('');
    setCurrentScreen('menu');
  };

  const handleLogout = () => {
    setLoggedInUser(null);
    if (currentScreen === 'equipment') {
      setCurrentScreen('menu');
    }
  };
  // Track which level & room the player is currently inside

  // Source of truth for progression (array of cleared Room IDs, 1–27)

  const markRoomCleared = (roomId: number) => {
    setClearedRoomIds((prev) =>
      prev.includes(roomId) ? prev : [...prev, roomId],
    );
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

          {loggedInUser && (
            <p className="welcome-message">
              Welcome back, <strong>{loggedInUser}</strong>!
            </p>
          )}

          <button type="button" onClick={() => setCurrentScreen('tower')}>
            New Game
          </button>
          {loggedInUser && ( // Only show Equipment button when a player is logged in
            <button type="button" onClick={() => setCurrentScreen('equipment')}>
              Equipment
            </button>
          )}
          <button type="button" onClick={() => setCurrentScreen('tutorial')}>
            Tutorial
          </button>

          {!loggedInUser ? (
            <>
              <button type="button" onClick={() => setCurrentScreen('login')}>
                Login
              </button>
              <button
                type="button"
                onClick={() => setCurrentScreen('register')}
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
        <form onSubmit={handleAuthSubmit} className="screen-stack">
          <h2>Login</h2>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="submit">Log In</button>
          <button type="button" onClick={() => setCurrentScreen('menu')}>
            Back to Menu
          </button>
        </form>
      )}

      {/* CREATE NEW ACCOUNT SCREEN */}
      {currentScreen === 'register' && (
        <form onSubmit={handleAuthSubmit} className="screen-stack">
          <h2>Create New Account</h2>
          <input
            type="text"
            placeholder="Choose a Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Choose a Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="submit">Create Account</button>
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
        (loggedInUser ? (
          <EquipmentScreen
            playerId={1}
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
      {/* NEW GAME / TUTORIAL SCREEN */}
      {currentScreen === 'tutorial' && (
        <TutorialBattle onExit={() => setCurrentScreen('menu')} />
      )}
    </div>
  );
}
