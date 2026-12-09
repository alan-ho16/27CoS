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
  rooms: [Room];
}

export const TOWER_LEVELS: TowerLevel[] = [
  {
    level: 1,
    title: 'Level 1 — The Endless Chamber',
    points: '60,98 103,223 598,82 750,70 1125,142 1154,86 889,7 251,3 83,54',
    rooms: [
      {
        id: 1,
        name: 'The Endless Chamber',
        description:
          'Battle monsters repeatedly in a single chamber to earn lootboxes and upgrade your equipment.',
      },
    ],
  },
];
