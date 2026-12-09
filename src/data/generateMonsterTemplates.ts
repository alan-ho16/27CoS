// To execute this script run 'npx tsx generateMonsterTemplates.ts'
import { readFileSync, writeFileSync } from 'node:fs';

export type MonsterClass = 'Minion' | 'Elite' | 'Boss';

export interface MonsterTemplate {
  monster_id: number;
  monster_class: MonsterClass;
  name: string;
  description: string;
  base_hp: number;
  base_attack: number;
  base_def: number;
  element_id: number | null;
  max_heal_chances: number;
  image_url: string;
}

const DEFAULT_HEAL_CHANCES: Record<MonsterClass, number> = {
  Minion: 1,
  Elite: 2,
  Boss: 3,
};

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

function calculateCombatPower(
  baseHp: number,
  baseAttack: number,
  baseDef: number,
): number {
  return Math.floor(baseHp / 10) + baseAttack + baseDef;
}

function classifyByCombatPower(
  combatPower: number,
  monsterName: string,
): MonsterClass {
  if (combatPower >= 60 && combatPower <= 100) {
    return 'Minion';
  }
  if (combatPower >= 250 && combatPower <= 400) {
    return 'Elite';
  }
  if (combatPower >= 450 && combatPower <= 650) {
    return 'Boss';
  }

  throw new Error(
    `Combat power ${combatPower} for monster "${monsterName}" does not match any class range (Minion: 60-100, Elite: 250-400, Boss: 450-650).`,
  );
}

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
    const base_attack = parseRequiredInt(
      fields.base_attack ?? fields.attack ?? fields.atk,
      'base_attack',
      name,
    );
    const base_def = parseRequiredInt(
      fields.base_def ?? fields.def,
      'base_def',
      name,
    );
    const element_id = parseNullableInt(fields.element_id, 'element_id', name);

    const combatPower = calculateCombatPower(base_hp, base_attack, base_def);
    const monster_class = classifyByCombatPower(combatPower, name);
    const max_heal_chances = DEFAULT_HEAL_CHANCES[monster_class];

    const rawImage = fields.image_url || `/monster/monster_${monster_id}.png`;
    const image_url =
      rawImage.startsWith('/') ||
      rawImage.startsWith('http://') ||
      rawImage.startsWith('https://')
        ? rawImage
        : `/${rawImage}`;

    return {
      monster_id,
      monster_class,
      name,
      description,
      base_hp,
      base_attack,
      base_def,
      element_id,
      max_heal_chances,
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
