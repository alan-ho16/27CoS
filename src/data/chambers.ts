// src/data/chambers.ts
export interface Room {
  id: number;
  name: string;
  description: string;
}

export interface TowerLevel {
  level: number;
  title: string;
  // Polygon points on a 1200x838 grid (e.g., trapezoid for upper levels, triangle near bottom)
  points: string;
  rooms: [Room, Room, Room];
}

export const TOWER_LEVELS: TowerLevel[] = [
  {
    level: 1,
    title: 'Level 1 — Outer Threshold',
    points: '250,90 950,90 880,180 320,180',
    rooms: [
      {
        id: 1,
        name: 'Chamber I',
        description: 'Watchtower overlook with scattered embers.',
      },
      {
        id: 2,
        name: 'Chamber II',
        description: 'Shattered gatehouse and iron braziers.',
      },
      {
        id: 3,
        name: 'Chamber III',
        description: 'Ash-covered bridge above the lower tier.',
      },
    ],
  },
  {
    level: 2,
    title: 'Level 2 — Sunken Tier',
    points: '320,180 880,180 820,270 380,270',
    rooms: [
      {
        id: 4,
        name: 'Chamber IV',
        description: 'Flooded crypt lined with cracked pillars.',
      },
      {
        id: 5,
        name: 'Chamber V',
        description: 'Vault of rusted chains and cages.',
      },
      {
        id: 6,
        name: 'Chamber VI',
        description: 'Choked stairwell leading deeper.',
      },
    ],
  },
];
