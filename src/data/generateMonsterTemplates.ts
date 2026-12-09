//To execute this script run 'npx tsx generateMonsterTemplates'
import { readFileSync, writeFileSync } from 'node:fs';

export interface MonsterTemplate {
  monster_id: number;
  name: string;
  description: string;
  base_hp: number;
  base_def: number;
  base_int: number;
  base_speed: number;
  element_id: number | null;
  definite_drop_item_id: number;
  image_url: string;
}

function parseRequiredInt(
  raw: string | undefined,
  field: string,
  monsterName: string,
): number {
  if (!raw || raw.trim() === '') {
    throw new Error(`Missing "${field}" for monster "${monsterName}".`);
  }
  const value = Number(raw.trim());
  if (!Number.isFinite(value)) {
    throw new Error(
      `Invalid number for "${field}" on monster "${monsterName}": "${raw}".`,
    );
  }
  return Math.trunc(value);
}
function parseDropItemIDInt(
  raw: string | undefined,
  field: string,
  monsterName: string,
): number {
  if (!raw || raw.trim() === '') {
    throw new Error(`Missing "${field}" for monster "${monsterName}".`);
  }
  const value = Number(raw.trim());
  if (!Number.isFinite(value)) {
    throw new Error(
      `Invalid number for "${field}" on monster "${monsterName}": "${raw}".`,
    );
  }
  return Math.trunc(value);
}
function parseNullableInt(
  raw: string | undefined,
  field: string,
  monsterName: string,
): number | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === '' || trimmed === 'null' || trimmed === 'none') {
    return null;
  }
  const value = Number(raw.trim());
  if (!Number.isFinite(value)) {
    throw new Error(
      `Invalid number for "${field}" on monster "${monsterName}": "${raw}".`,
    );
  }
  return Math.trunc(value);
}

/**
 * Supports either:
 * 1) JSON array in `definite_drops`, e.g.:
 *    definite_drops: [{"item_id": 101, "chance": 1.0, "min": 1, "max": 2}]
 * 2) Comma-separated item IDs, e.g.:
 *    definite_drops: 101, 102
 * 3) Empty / "none" / "null" -> []
 */

function createMonsterTemplates(filePath = 'monsters.txt'): MonsterTemplate[] {
  const content = readFileSync(filePath, 'utf8');
  const blocks = content
    .split(/\n\s*---\s*\n/g)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    const fields: Record<string, string> = {};

    for (const rawLine of block.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;

      const colonIndex = line.indexOf(':');
      if (colonIndex === -1) continue;

      const key = line.slice(0, colonIndex).trim().toLowerCase();
      const value = line.slice(colonIndex + 1).trim();
      fields[key] = value;
    }

    const name = fields.name || `Monster ${index + 1}`;
    const monster_id = parseRequiredInt(
      fields.id ?? fields.monster_id,
      'id',
      name,
    );
    const description = fields.description ?? '';
    const base_hp = parseRequiredInt(
      fields.base_hp ?? fields.hp,
      'base_hp',
      name,
    );
    const base_def = parseRequiredInt(
      fields.base_def ?? fields.def,
      'base_def',
      name,
    );
    const base_int = parseRequiredInt(
      fields.base_int ?? fields.int,
      'base_int',
      name,
    );
    const base_speed = parseRequiredInt(
      fields.base_speed ?? fields.speed,
      'base_speed',
      name,
    );
    const element_id = parseNullableInt(fields.element_id, 'element_id', name);
    const definite_drop_item_id = parseDropItemIDInt(
      fields.definite_drop_item_id,
      'drop_item_id',
      name,
    );

    const rawImage = fields.image_url || `/monster/monster_${monster_id}.png`;
    const image_url =
      rawImage.startsWith('/') ||
      rawImage.startsWith('http://') ||
      rawImage.startsWith('https://')
        ? rawImage
        : `/${rawImage}`;

    return {
      monster_id,
      name,
      description,
      base_hp,
      base_def,
      base_int,
      base_speed,
      element_id,
      definite_drop_item_id,
      image_url,
    };
  });
}

const templates = createMonsterTemplates('monsters.txt');
writeFileSync(
  'monster_templates.json',
  `${JSON.stringify(templates, null, 2)}\n`,
  'utf8',
);
console.log(`Wrote ${templates.length} monsters to monster_templates.json`);
