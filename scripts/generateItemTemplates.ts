import { existsSync, readFileSync, writeFileSync } from 'node:fs';

export interface StatModifiers {
  hp: number;
  attack: number;
  def: number;
  element_value: number;
  heal: number;
}

export type ItemType = 'equipment' | 'consumable';
export type RarityTier = 1 | 2 | 3 | 4;

export interface GeneratedItemTemplate {
  item_id: number;
  name: string;
  description: string;
  item_type: ItemType;
  rarity: RarityTier;
  element_id: number | null;
  stat_modifiers: StatModifiers;
  image_url: string;
}

function computeItemPower(mods: StatModifiers): number {
  return (
    mods.hp / 10 + mods.attack + mods.def + mods.element_value + mods.heal / 5
  );
}

function parseRequiredInt(
  raw: string | undefined,
  field: string,
  itemName: string,
): number {
  if (!raw || raw.trim() === '') {
    throw new Error(`Missing "${field}" for item "${itemName}".`);
  }
  const value = Number(raw.trim());
  if (!Number.isFinite(value)) {
    throw new Error(
      `Invalid number for "${field}" on item "${itemName}": "${raw}".`,
    );
  }
  return Math.trunc(value);
}

function parseNullableInt(
  raw: string | undefined,
  field: string,
  itemName: string,
): number | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === '' || trimmed === 'null' || trimmed === 'none') {
    return null;
  }
  const value = Number(raw.trim());
  if (!Number.isFinite(value)) {
    throw new Error(
      `Invalid number for "${field}" on item "${itemName}": "${raw}".`,
    );
  }
  return Math.trunc(value);
}

function parseItemType(raw: string | undefined, itemName: string): ItemType {
  const normalized = (raw ?? '').trim().toLowerCase();
  if (normalized === 'equipment' || normalized === 'consumable') {
    return normalized;
  }
  throw new Error(
    `Invalid item_type "${raw ?? ''}" for item "${itemName}". Expected "equipment" or "consumable".`,
  );
}

function createItemTemplates(
  filePath: string | URL,
): GeneratedItemTemplate[] {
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

    const name = fields.name || `Item ${index + 1}`;
    const item_id = parseRequiredInt(fields.id ?? fields.item_id, 'id', name);
    const description = fields.description ?? '';
    const item_type = parseItemType(fields.item_type, name);
    const element_id = parseNullableInt(fields.element_id, 'element_id', name);

    const stat_modifiers: StatModifiers = {
      hp: parseRequiredInt(fields.hp ?? '0', 'hp', name),
      attack: parseRequiredInt(fields.attack ?? '0', 'attack', name),
      def: parseRequiredInt(fields.def ?? '0', 'def', name),
      element_value: parseRequiredInt(
        fields.element_value ?? '0',
        'element_value',
        name,
      ),
      heal: parseRequiredInt(fields.heal ?? '0', 'heal', name),
    };

    const actualPower = computeItemPower(stat_modifiers);

    let rarity: 1 | 2 | 3 | 4;
    if (actualPower >= 0 && actualPower <= 9) {
      rarity = 1;
    } else if (actualPower >= 10 && actualPower <= 14) {
      rarity = 2;
    } else if (actualPower >= 15 && actualPower <= 19) {
      rarity = 3;
    } else if (actualPower >= 20 && actualPower <= 30) {
      rarity = 4;
    } else {
      throw new Error(
        `Item "${name}" has IP ${actualPower}, outside valid range (0-30).`,
      );
    }

    const rawImage = fields.image_url || `/item/item_${item_id}.png`;
    const image_url =
      rawImage.startsWith('/') ||
      rawImage.startsWith('http://') ||
      rawImage.startsWith('https://')
        ? rawImage
        : `/${rawImage}`;

    return {
      item_id,
      name,
      description,
      item_type,
      rarity,
      element_id,
      stat_modifiers,
      image_url,
    };
  });
}

const candidateInputs = [
  new URL('../src/data/items.txt', import.meta.url),
  new URL('../items.txt', import.meta.url),
  new URL('./items.txt', import.meta.url),
];

const inputUrl = candidateInputs.find((url) => existsSync(url));
if (!inputUrl) {
  throw new Error(
    'Could not find items.txt in src/data/, project root, or scripts/.',
  );
}

const outputUrl = new URL('../src/data/item_templates.json', import.meta.url);
const templates = createItemTemplates(inputUrl);

writeFileSync(
  outputUrl,
  `${JSON.stringify(templates, null, 2)}\n`,
  'utf8',
);
console.log(`Wrote ${templates.length} items to src/data/item_templates.json`);