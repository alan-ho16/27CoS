// Run with: npx tsx generateMonsterTemplates.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { type MonsterTemplate } from '../types/data_structures';
export type ElementId = number | null;
export type MonsterClass = 'Minion' | 'Elite' | 'Boss';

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

function parseElementId(
  raw: string | undefined,
  monsterName: string,
): ElementId {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === '' || trimmed === 'null' || trimmed === 'none') {
    return null;
  }
  const value = Number(raw.trim());
  if (!Number.isFinite(value)) {
    throw new Error(
      `Invalid number for "element_id" on monster "${monsterName}": "${raw}".`,
    );
  }
  return Math.trunc(value);
}

function parseDefiniteDrops(
  raw: string | undefined,
  monsterName: string,
): number[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower === '' ||
    lower === 'null' ||
    lower === 'none' ||
    trimmed === '[]'
  ) {
    return [];
  }

  const inner =
    trimmed.startsWith('[') && trimmed.endsWith(']')
      ? trimmed.slice(1, -1).trim()
      : trimmed;

  if (!inner) return [];

  return inner.split(',').map((part) => {
    const token = part.trim();
    const value = Number(token);
    if (!token || !Number.isFinite(value)) {
      throw new Error(
        `Invalid item ID in "definite_drops" for monster "${monsterName}": "${raw}".`,
      );
    }
    return Math.trunc(value);
  });
}

function calculateCombatPower(
  baseHp: number,
  baseAttack: number,
  baseDefense: number,
): number {
  return Math.floor(baseHp / 10) + baseAttack + baseDefense;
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

function normalizeImageUrl(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed;
  }
  return `/${trimmed}`;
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
    const element_id = parseElementId(fields.element_id, name);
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
    const base_defense = parseRequiredInt(
      fields.base_defense ?? fields.base_def ?? fields.def,
      'base_defense',
      name,
    );

    const combatPower = calculateCombatPower(
      base_hp,
      base_attack,
      base_defense,
    );
    const monster_class = classifyByCombatPower(combatPower, name);
    const max_heal_chances = DEFAULT_HEAL_CHANCES[monster_class];
    const definite_drops = parseDefiniteDrops(
      fields.definite_drops ?? fields.definite_drop_item_id,
      name,
    );
    const image_url = normalizeImageUrl(fields.image_url);

    return {
      monster_id,
      element_id,
      name,
      description,
      monster_class,
      base_hp,
      base_attack,
      base_defense,
      max_heal_chances,
      definite_drops,
      ...(image_url !== undefined ? { image_url } : {}),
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
