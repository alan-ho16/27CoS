import { useState } from 'react';
import { TOWER_LEVELS, type Room, type TowerLevel } from '../data/chambers';

const towerImage = '/levels_of_inferno.png';

interface TowerMapProps {
  clearedRoomIds: number[];
  onSelectRoom: (level: TowerLevel, room: Room) => void;
  onBack: () => void;
}

export function TowerMap({
  clearedRoomIds,
  onSelectRoom,
  onBack,
}: TowerMapProps) {
  const [hoveredLevel, setHoveredLevel] = useState<TowerLevel | null>(null);
  const [activeLevel, setActiveLevel] = useState<TowerLevel | null>(null);

  return (
    <div className="tower-screen">
      <div className="tower-header">
        <button type="button" onClick={onBack}>
          Back to Menu
        </button>
        <h2>Select a Tower Level</h2>
      </div>

      <div className="map-wrapper">
        <img
          src={towerImage}
          alt="Levels of Inferno Tower"
          className="tower-image"
        />

        <svg
          viewBox="0 0 1200 838"
          preserveAspectRatio="none"
          className="tower-overlay"
          onMouseLeave={() => setHoveredLevel(null)}
        >
          {TOWER_LEVELS.map((lvl) => {
            const isSelected = activeLevel?.level === lvl.level;
            const isLevelCleared = lvl.rooms.every((r) =>
              clearedRoomIds.includes(r.id),
            );

            return (
              <polygon
                key={lvl.level}
                points={lvl.points}
                role="button"
                tabIndex={0}
                aria-label={lvl.title}
                className={`chamber-zone ${isSelected ? 'selected' : ''} ${
                  isLevelCleared ? 'cleared' : ''
                }`}
                onMouseEnter={() => setHoveredLevel(lvl)}
                onClick={() => setActiveLevel(lvl)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveLevel(lvl);
                  }
                }}
              />
            );
          })}
        </svg>
      </div>

      <p className="hover-readout">
        {hoveredLevel
          ? `Hovering: ${hoveredLevel.title}`
          : 'Click a level on the tower to view its 3 rooms.'}
      </p>

      {/* 3-Room Pop-Up */}
      {activeLevel && (
        <div
          className="room-modal-backdrop"
          onClick={() => setActiveLevel(null)}
        >
          <div className="room-modal" onClick={(e) => e.stopPropagation()}>
            <div className="room-modal-header">
              <h3>{activeLevel.title}</h3>
              <button type="button" onClick={() => setActiveLevel(null)}>
                Close
              </button>
            </div>

            <div className="room-list">
              {activeLevel.rooms.map((room) => {
                const isRoomCleared = clearedRoomIds.includes(room.id);

                return (
                  <div key={room.id} className="room-card">
                    <h4>
                      {room.name} {isRoomCleared && <span>(Cleared)</span>}
                    </h4>
                    <p>{room.description}</p>
                    <button
                      type="button"
                      onClick={() => onSelectRoom(activeLevel, room)}
                    >
                      {isRoomCleared ? 'Re-enter Room' : 'Enter Room'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
