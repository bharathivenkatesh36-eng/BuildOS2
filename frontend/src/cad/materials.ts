import { MaterialDefinition, MaterialId } from './types';

export const MATERIAL_PRESETS: Record<MaterialId, MaterialDefinition> = {
  travertine: {
    id: 'travertine',
    name: 'Honed Travertine',
    category: 'Stone',
    colorHex: '#EAE4D8',
    accentHex: '#D5CCB9',
    roughness: 0.72,
    metalness: 0.03,
    opacity: 1,
    textureScale: 1,
  },
  oak: {
    id: 'oak',
    name: 'White Oak Timber',
    category: 'Wood',
    colorHex: '#A87F54',
    accentHex: '#7E5A36',
    roughness: 0.56,
    metalness: 0.04,
    opacity: 1,
    textureScale: 1,
  },
  concrete: {
    id: 'concrete',
    name: 'Board-Formed Concrete',
    category: 'Stone',
    colorHex: '#C6C2B8',
    accentHex: '#9E9B92',
    roughness: 0.86,
    metalness: 0.02,
    opacity: 1,
    textureScale: 1,
  },
  brick: {
    id: 'brick',
    name: 'Kiln Clay Brick',
    category: 'Masonry',
    colorHex: '#9C5944',
    accentHex: '#DCD6CB',
    roughness: 0.84,
    metalness: 0.02,
    opacity: 1,
    textureScale: 1,
  },
  stone: {
    id: 'stone',
    name: 'Desert Basalt Stone',
    category: 'Stone',
    colorHex: '#6F726E',
    accentHex: '#4E514E',
    roughness: 0.8,
    metalness: 0.05,
    opacity: 1,
    textureScale: 1,
  },
  metal: {
    id: 'metal',
    name: 'Architectural Bronze / Steel',
    category: 'Metal',
    colorHex: '#B18B60',
    accentHex: '#172A35',
    roughness: 0.28,
    metalness: 0.88,
    opacity: 1,
    textureScale: 1,
  },
  glass: {
    id: 'glass',
    name: 'Low-Iron Laminated Glass',
    category: 'Glazing',
    colorHex: '#CBE2F0',
    accentHex: '#8FB7CF',
    roughness: 0.08,
    metalness: 0.12,
    opacity: 0.36,
    textureScale: 1,
  },
  ceramic: {
    id: 'ceramic',
    name: 'Matte Limestone Tile',
    category: 'Finish',
    colorHex: '#DFDAD0',
    accentHex: '#BFB8AC',
    roughness: 0.42,
    metalness: 0.04,
    opacity: 1,
    textureScale: 1,
  },
  marble: {
    id: 'marble',
    name: 'Calacatta Vein Marble',
    category: 'Stone',
    colorHex: '#F3F1EC',
    accentHex: '#B9B3A9',
    roughness: 0.24,
    metalness: 0.05,
    opacity: 1,
    textureScale: 1,
  },
  plaster: {
    id: 'plaster',
    name: 'Warm Lime Plaster',
    category: 'Finish',
    colorHex: '#F2EDE3',
    accentHex: '#DDD5C5',
    roughness: 0.82,
    metalness: 0.01,
    opacity: 1,
    textureScale: 1,
  },
};

export const MATERIAL_LIST: MaterialDefinition[] = Object.values(MATERIAL_PRESETS);

export function resolveMaterial(
  id: MaterialId,
  overrides?: Partial<Record<MaterialId, Partial<MaterialDefinition>>>
): MaterialDefinition {
  const base = MATERIAL_PRESETS[id] || MATERIAL_PRESETS.travertine;
  const patch = overrides?.[id];
  return patch ? { ...base, ...patch } : base;
}

/**
 * Maps legacy BuildOS string material labels to canonical MaterialId.
 */
export function materialIdFromLegacyName(label?: string): MaterialId {
  const s = (label || '').toLowerCase();
  if (s.includes('oak') || s.includes('wood') || s.includes('timber')) return 'oak';
  if (s.includes('glass') || s.includes('glazing')) return 'glass';
  if (s.includes('bronze') || s.includes('steel') || s.includes('copper') || s.includes('metal')) {
    return 'metal';
  }
  if (s.includes('concrete')) return 'concrete';
  if (s.includes('brick')) return 'brick';
  if (s.includes('marble')) return 'marble';
  if (s.includes('ceramic') || s.includes('tile')) return 'ceramic';
  if (s.includes('plaster')) return 'plaster';
  if (s.includes('basalt') || s.includes('stone')) return 'stone';
  return 'travertine';
}
