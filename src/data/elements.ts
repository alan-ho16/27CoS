export type ElementId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface ElementDef {
  element_id: ElementId;
  name: string;
}

export const ELEMENTS: Record<ElementId, ElementDef> = {
  1: { element_id: 1, name: 'Fire' },
  2: { element_id: 2, name: 'Water' },
  3: { element_id: 3, name: 'Earth' },
  4: { element_id: 4, name: 'Wood' },
  5: { element_id: 5, name: 'Metal' },
  6: { element_id: 6, name: 'Ice' },
  7: { element_id: 7, name: 'Lightning' },
  8: { element_id: 8, name: 'Wind' },
  9: { element_id: 9, name: 'Spirit' },
};

// [attacker_element_id][defender_element_id] -> damage multiplier
export const ELEMENT_MULTIPLIER_MATRIX: Record<
  ElementId,
  Record<ElementId, number>
> = {
  1: { 1: 0, 2: 0.5, 3: 0.75, 4: 2, 5: 1.33, 6: 1.5, 7: 1, 8: 0.67, 9: 2 },
  2: { 1: 2, 2: 0, 3: 0.5, 4: 0.75, 5: 1.5, 6: 1.33, 7: 0.5, 8: 1, 9: 2 },
  3: { 1: 1.33, 2: 2, 3: 0, 4: 0.67, 5: 0.5, 6: 1, 7: 1.5, 8: 0.75, 9: 2 },
  4: { 1: 0.5, 2: 1.5, 3: 2, 4: 0, 5: 0.67, 6: 0.75, 7: 1.33, 8: 1, 9: 2 },
  5: { 1: 0.75, 2: 0.67, 3: 2, 4: 1.5, 5: 0, 6: 1, 7: 0.5, 8: 1.33, 9: 2 },
  6: { 1: 0.67, 2: 0.75, 3: 1, 4: 1.33, 5: 1, 6: 0, 7: 1, 8: 2, 9: 2 },
  7: { 1: 1, 2: 2, 3: 0.67, 4: 0.75, 5: 2, 6: 1, 7: 0, 8: 1, 9: 2 },
  8: { 1: 1.5, 2: 1, 3: 1.33, 4: 1, 5: 0.75, 6: 0.5, 7: 1, 8: 0, 9: 2 },
  9: { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2, 7: 2, 8: 2, 9: 0 },
};

export function getElementName(elementId: number | null | undefined): string {
  if (!elementId || !(elementId in ELEMENTS)) {
    return 'Neutral';
  }
  return ELEMENTS[elementId as ElementId].name;
}

export function getElementMultiplier(
  attackerElementId: number | null | undefined,
  defenderElementId: number | null | undefined,
): number {
  if (
    !attackerElementId ||
    !defenderElementId ||
    !(attackerElementId in ELEMENT_MULTIPLIER_MATRIX) ||
    !(defenderElementId in ELEMENT_MULTIPLIER_MATRIX)
  ) {
    return 1;
  }

  return ELEMENT_MULTIPLIER_MATRIX[attackerElementId as ElementId][
    defenderElementId as ElementId
  ];
}
