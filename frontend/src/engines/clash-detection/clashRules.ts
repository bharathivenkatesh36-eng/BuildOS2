import type {
  ClashRuleConfig,
  ClashRulePresetId,
  DisciplineId,
} from '../../cad/types';

export const ALL_DISCIPLINES: DisciplineId[] = [
  'Architecture',
  'Structural',
  'Electrical',
  'Plumbing',
  'HVAC',
  'Interior',
];

export function makePairKey(a: DisciplineId, b: DisciplineId): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

export const DISCIPLINE_PAIRS: Array<{ key: string; label: string; a: DisciplineId; b: DisciplineId }> = (() => {
  const list: Array<{ key: string; label: string; a: DisciplineId; b: DisciplineId }> = [];
  for (let i = 0; i < ALL_DISCIPLINES.length; i++) {
    for (let j = i + 1; j < ALL_DISCIPLINES.length; j++) {
      const a = ALL_DISCIPLINES[i];
      const b = ALL_DISCIPLINES[j];
      list.push({
        key: makePairKey(a, b),
        label: `${a} vs ${b}`,
        a,
        b,
      });
    }
  }
  return list;
})();

export function createClashRulePreset(
  presetId: ClashRulePresetId,
  defaultClearanceMm = 50
): ClashRuleConfig {
  const allPairsOff: Record<string, boolean> = {};
  for (const p of DISCIPLINE_PAIRS) allPairsOff[p.key] = false;

  const noWithin: Record<DisciplineId, boolean> = {
    Architecture: false,
    Structural: false,
    Electrical: false,
    Plumbing: false,
    HVAC: false,
    Interior: false,
  };

  if (presetId === 'mep-vs-structure') {
    const pairs = { ...allPairsOff };
    pairs[makePairKey('Structural', 'Electrical')] = true;
    pairs[makePairKey('Structural', 'Plumbing')] = true;
    pairs[makePairKey('Structural', 'HVAC')] = true;
    pairs[makePairKey('Electrical', 'Plumbing')] = true;
    pairs[makePairKey('Electrical', 'HVAC')] = true;
    pairs[makePairKey('Plumbing', 'HVAC')] = true;
    return {
      presetId,
      hardClashEnabled: true,
      hardClashToleranceMm: 5,
      clearanceEnabled: true,
      defaultClearanceMm,
      disciplinePairClearanceMm: {
        [makePairKey('Structural', 'HVAC')]: Math.max(defaultClearanceMm, 75),
        [makePairKey('Electrical', 'Plumbing')]: Math.max(defaultClearanceMm, 100),
      },
      enabledPairs: pairs,
      includeWithinDiscipline: noWithin,
      enabledCategories: {
        walls: false,
        openings: false,
        structure: true,
        electrical: true,
        plumbing: true,
        hvac: true,
        interior: false,
      },
      floorFilterIds: [],
      excludedElementIds: [],
      excludedPairs: [],
      ignoreIntentionalContacts: true,
    };
  }

  if (presetId === 'ceiling-plenum') {
    const pairs = { ...allPairsOff };
    pairs[makePairKey('Architecture', 'HVAC')] = true;
    pairs[makePairKey('Architecture', 'Plumbing')] = true;
    pairs[makePairKey('Architecture', 'Electrical')] = true;
    pairs[makePairKey('Structural', 'HVAC')] = true;
    pairs[makePairKey('Structural', 'Plumbing')] = true;
    pairs[makePairKey('Structural', 'Electrical')] = true;
    pairs[makePairKey('HVAC', 'Plumbing')] = true;
    pairs[makePairKey('HVAC', 'Electrical')] = true;
    pairs[makePairKey('Plumbing', 'Electrical')] = true;
    return {
      presetId,
      hardClashEnabled: true,
      hardClashToleranceMm: 5,
      clearanceEnabled: true,
      defaultClearanceMm: Math.max(defaultClearanceMm, 75),
      enabledPairs: pairs,
      includeWithinDiscipline: { ...noWithin, HVAC: true },
      enabledCategories: {
        walls: true,
        openings: false,
        structure: true,
        electrical: true,
        plumbing: true,
        hvac: true,
        interior: false,
      },
      floorFilterIds: [],
      excludedElementIds: [],
      excludedPairs: [],
      ignoreIntentionalContacts: true,
    };
  }

  if (presetId === 'arch-egress') {
    const pairs = { ...allPairsOff };
    pairs[makePairKey('Architecture', 'Structural')] = true;
    pairs[makePairKey('Architecture', 'Interior')] = true;
    pairs[makePairKey('Architecture', 'Plumbing')] = true;
    pairs[makePairKey('Architecture', 'Electrical')] = true;
    pairs[makePairKey('Architecture', 'HVAC')] = true;
    return {
      presetId,
      hardClashEnabled: true,
      hardClashToleranceMm: 5,
      clearanceEnabled: true,
      defaultClearanceMm: Math.max(defaultClearanceMm, 100),
      enabledPairs: pairs,
      includeWithinDiscipline: noWithin,
      enabledCategories: {
        walls: true,
        openings: true,
        structure: true,
        electrical: true,
        plumbing: true,
        hvac: true,
        interior: true,
      },
      floorFilterIds: [],
      excludedElementIds: [],
      excludedPairs: [],
      ignoreIntentionalContacts: true,
    };
  }

  // Default: 'full-6-discipline'
  const allPairsOn: Record<string, boolean> = {};
  for (const p of DISCIPLINE_PAIRS) allPairsOn[p.key] = true;
  return {
    presetId: presetId === 'custom' ? 'custom' : 'full-6-discipline',
    hardClashEnabled: true,
    hardClashToleranceMm: 5,
    clearanceEnabled: true,
    defaultClearanceMm,
    disciplinePairClearanceMm: {
      [makePairKey('Electrical', 'Plumbing')]: Math.max(defaultClearanceMm, 75),
    },
    enabledPairs: allPairsOn,
    includeWithinDiscipline: noWithin,
    enabledCategories: {
      walls: true,
      openings: true,
      structure: true,
      electrical: true,
      plumbing: true,
      hvac: true,
      interior: true,
    },
    floorFilterIds: [],
    excludedElementIds: [],
    excludedPairs: [],
    ignoreIntentionalContacts: true,
  };
}

export function getRequiredClearanceMm(
  rules: ClashRuleConfig,
  a: DisciplineId,
  b: DisciplineId
): number {
  const key = makePairKey(a, b);
  return rules.disciplinePairClearanceMm?.[key] ?? rules.defaultClearanceMm;
}
