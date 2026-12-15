import type {
  MeasurementRuleDefinition,
  MeasurementStandardId,
  UnitSystemId,
} from '../../types/estimation';

export const IS_1200_RULES: Record<string, MeasurementRuleDefinition> = {
  concrete: {
    id: 'RULE-CONC',
    name: 'Plain & Reinforced Cement Concrete',
    category: 'Concrete Works',
    basis: 'volume',
    unit: 'm³',
    formulaDescription: 'Length × Width × Height (gross structural volume; rebar volume not deducted)',
    deductionRule: 'No deduction for reinforcement steel, sleeves, or openings ≤ 0.1 m².',
    inclusionRule: 'Includes footings, pedestals, columns, beams, slabs, and shear walls.',
    exclusionRule: 'Formwork and reinforcement steel measured separately under their respective items.',
    openingDeductionThresholdSqM: 0.1,
    rebarBendDeduction90DegFactor: 2,
    roundingPrecision: 2,
    standard: 'IS-1200',
    standardReference: 'IS 1200 (Part II) · Concrete Works',
  },
  masonry: {
    id: 'RULE-MAS',
    name: 'Brickwork & Block Masonry Walls',
    category: 'Masonry',
    basis: 'area',
    unit: 'm²',
    formulaDescription: '(Wall Length × Wall Height) − Σ(Openings > 0.10 m²)',
    deductionRule: 'IS 1200 Part III: No deduction for openings ≤ 0.10 m²; full deduction for openings > 0.10 m².',
    inclusionRule: 'Includes external load-bearing walls and internal partition assemblies.',
    exclusionRule: 'Lintels, sill bands, and wall plaster measured separately.',
    openingDeductionThresholdSqM: 0.1,
    rebarBendDeduction90DegFactor: 2,
    roundingPrecision: 2,
    standard: 'IS-1200',
    standardReference: 'IS 1200 (Part III) · Brickwork & Masonry',
  },
  plaster: {
    id: 'RULE-PLST',
    name: 'Cement / Lime Plaster (Both Faces)',
    category: 'Plastering',
    basis: 'area',
    unit: 'm²',
    formulaDescription: '2 × (Wall Length × Wall Height) − Opening Deductions per IS 1200 Part XII',
    deductionRule: 'Openings ≤ 0.50 m²: no deduction; 0.50–3.00 m²: deduct one face only; > 3.00 m²: deduct both faces (net jamb reveals compensated).',
    inclusionRule: 'Internal and external wall plaster faces.',
    exclusionRule: 'Special textured cladding or stone veneer.',
    openingDeductionThresholdSqM: 0.5,
    rebarBendDeduction90DegFactor: 2,
    roundingPrecision: 2,
    standard: 'IS-1200',
    standardReference: 'IS 1200 (Part XII) · Plastering & Pointing',
  },
  paint: {
    id: 'RULE-PNT',
    name: 'Interior & Exterior Wall Painting',
    category: 'Painting and Finishes',
    basis: 'area',
    unit: 'm²',
    formulaDescription: 'Net Plaster Surface Area × Coating Coverage Factor (1.0 flat / 1.1 textured)',
    deductionRule: 'Follows IS 1200 Part XIII / XV opening deductions matching substrate plaster area.',
    inclusionRule: 'Primer + 2 finish coats on net wall and soffit surfaces.',
    exclusionRule: 'Timber/metal door & window painting calculated by multiplied glazing/panel factor.',
    openingDeductionThresholdSqM: 0.5,
    rebarBendDeduction90DegFactor: 2,
    roundingPrecision: 2,
    standard: 'IS-1200',
    standardReference: 'IS 1200 (Part XV) · Painting & Polishing',
  },
  flooring: {
    id: 'RULE-FLR',
    name: 'Net Room Floor Finishes & Skirting',
    category: 'Flooring',
    basis: 'area',
    unit: 'm²',
    formulaDescription: 'Enclosed Room Polygon Area (clear internal wall-to-wall net dimensions)',
    deductionRule: 'Columns/walls ≤ 0.10 m² not deducted; larger shafts deducted cleanly.',
    inclusionRule: 'Tiles, stone slabs, timber flooring over enclosed room polygons.',
    exclusionRule: 'Skirting measured in linear meters (room perimeter − door widths).',
    openingDeductionThresholdSqM: 0.1,
    rebarBendDeduction90DegFactor: 2,
    roundingPrecision: 2,
    standard: 'IS-1200',
    standardReference: 'IS 1200 (Part XI) · Paving & Floor Finishes',
  },
  formwork: {
    id: 'RULE-FWK',
    name: 'Centering & Shuttering (Formwork)',
    category: 'Concrete Works',
    basis: 'area',
    unit: 'm²',
    formulaDescription: 'Contact surface area of footings (sides), columns (4 sides), beams (2 sides + soffit), slabs (soffit)',
    deductionRule: 'No deduction for holes ≤ 0.40 m².',
    inclusionRule: 'Props, staging, shuttering boards, and striking.',
    exclusionRule: 'Concrete and reinforcement.',
    openingDeductionThresholdSqM: 0.4,
    rebarBendDeduction90DegFactor: 2,
    roundingPrecision: 2,
    standard: 'IS-1200',
    standardReference: 'IS 1200 (Part V) · Formwork',
  },
  rebar: {
    id: 'RULE-RBR',
    name: 'Reinforcement Steel Bar Schedule',
    category: 'Reinforcement',
    basis: 'weight',
    unit: 'kg',
    formulaDescription: 'Σ [Count × Cutting Length (Span − 2×Cover + Hooks − 2d per 90° bend) × (d² / 162.2)]',
    deductionRule: 'Bend deduction = 2 × bar diameter per 90° bend per IS 2502 / SP 34.',
    inclusionRule: 'Main longitudinal bars and closed stirrups where bar specs are modeled.',
    exclusionRule: 'Rolling margin & binding wire covered in procurement wastage allowance.',
    openingDeductionThresholdSqM: 0,
    rebarBendDeduction90DegFactor: 2,
    roundingPrecision: 1,
    standard: 'IS-1200',
    standardReference: 'IS 1200 (Part VIII) / IS 2502 · Bar Bending',
  },
  steel: {
    id: 'RULE-STL',
    name: 'Structural Steel Sections & Bracing',
    category: 'Structural Steel',
    basis: 'weight',
    unit: 't',
    formulaDescription: 'Member Length × Section Linear Mass (or bounding prism fill factor × 7.85 t/m³)',
    deductionRule: 'Rivet/bolt holes not deducted; gusset/cleat allowance noted separately.',
    inclusionRule: 'Wide-flange steel columns, girders, and lateral bracing.',
    exclusionRule: 'Intumescent paint unless specified.',
    openingDeductionThresholdSqM: 0,
    rebarBendDeduction90DegFactor: 2,
    roundingPrecision: 2,
    standard: 'IS-1200',
    standardReference: 'IS 1200 (Part VIII) · Steelwork',
  },
  piping: {
    id: 'RULE-PIP',
    name: 'Plumbing & Drainage Piping',
    category: 'Plumbing',
    basis: 'length',
    unit: 'm',
    formulaDescription: 'Σ Segment 3D Centerline Lengths (including fittings centerline allowance)',
    deductionRule: 'Measured along pipe centerline over all bends, tees, and reducers per IS 1200 Part XVI.',
    inclusionRule: 'Water supply, hot water, drainage, sewage, and vent networks.',
    exclusionRule: 'Valves, pumps, and sanitary fixtures counted separately in Nos.',
    openingDeductionThresholdSqM: 0,
    rebarBendDeduction90DegFactor: 2,
    roundingPrecision: 2,
    standard: 'IS-1200',
    standardReference: 'IS 1200 (Part XVI) · Water Supply & Drainage',
  },
  ducting: {
    id: 'RULE-DCT',
    name: 'Sheet-Metal HVAC Ductwork',
    category: 'HVAC',
    basis: 'area',
    unit: 'm²',
    formulaDescription: 'Rectangular: 2(W + H) × L; Circular: π × D × L (measured centerline × perimeter)',
    deductionRule: 'Fittings measured along centerline intersection without deducting overlap.',
    inclusionRule: 'Galvanized sheet-metal fabrication, flanges, and hangers.',
    exclusionRule: 'Acoustic/thermal insulation measured separately on outer duct surface.',
    openingDeductionThresholdSqM: 0,
    rebarBendDeduction90DegFactor: 2,
    roundingPrecision: 2,
    standard: 'IS-1200',
    standardReference: 'IS 1200 (Part XXI) / ASHRAE · Sheet Metal Ducting',
  },
  conduit: {
    id: 'RULE-ELC',
    name: 'Electrical Conduits, Cable Trays & Wiring',
    category: 'Electrical',
    basis: 'length',
    unit: 'm',
    formulaDescription: 'Σ 3D Route Centerline Lengths (vertical drops + horizontal runs)',
    deductionRule: 'No deduction for junction boxes along continuous runs.',
    inclusionRule: 'EMT/PVC conduits, perforated cable trays, trunking.',
    exclusionRule: 'Distribution boards, switches, sockets, and luminaires counted per Nos.',
    openingDeductionThresholdSqM: 0,
    rebarBendDeduction90DegFactor: 2,
    roundingPrecision: 2,
    standard: 'IS-1200',
    standardReference: 'IS 1200 (Part XIX) · Electrical Installations',
  },
  glazing: {
    id: 'RULE-GLZ',
    name: 'Doors, Windows & Curtain Glazing',
    category: 'Doors and Windows',
    basis: 'area',
    unit: 'm²',
    formulaDescription: 'Σ (Clear Frame Width × Clear Frame Height) plus unit counts (Nos)',
    deductionRule: 'Measured over outer frame dimensions.',
    inclusionRule: 'Frame, glazing/leaf, ironmongery, and perimeter sealants.',
    exclusionRule: 'Masonry jamb plastering.',
    openingDeductionThresholdSqM: 0,
    rebarBendDeduction90DegFactor: 2,
    roundingPrecision: 2,
    standard: 'IS-1200',
    standardReference: 'IS 1200 (Part XIV) · Glazing & Joinery',
  },
};

export function getRulesForStandard(
  standard: MeasurementStandardId,
  customOverrides?: Partial<Record<string, Partial<MeasurementRuleDefinition>>>
): Record<string, MeasurementRuleDefinition> {
  const out: Record<string, MeasurementRuleDefinition> = {};
  for (const [k, base] of Object.entries(IS_1200_RULES)) {
    let adjusted: MeasurementRuleDefinition = { ...base, standard };
    if (standard === 'RICS-NRM2') {
      adjusted.standardReference = base.standardReference.replace(/IS 1200 \([^)]+\)/, 'RICS NRM2');
      if (k === 'masonry' || k === 'plaster') {
        adjusted.openingDeductionThresholdSqM = 0.5;
        adjusted.deductionRule =
          'RICS NRM2: Openings ≤ 0.50 m² are not deducted; openings > 0.50 m² deducted in full.';
      }
    }
    const patch = customOverrides?.[k];
    if (patch) {
      adjusted = { ...adjusted, ...patch };
    }
    out[k] = adjusted;
  }
  return out;
}

export function roundQty(val: number, precision = 2): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  const f = Math.pow(10, precision);
  return Math.round(val * f) / f;
}

export function convertQuantityForDisplay(
  metricValue: number,
  metricUnit: string,
  unitSystem: UnitSystemId
): { value: number; unit: string } {
  if (unitSystem === 'SI-Metric') {
    return { value: metricValue, unit: metricUnit };
  }
  switch (metricUnit) {
    case 'm':
      return { value: roundQty(metricValue * 3.28084, 2), unit: 'ft' };
    case 'm²':
      return { value: roundQty(metricValue * 10.7639, 2), unit: 'sq ft' };
    case 'm³':
      return { value: roundQty(metricValue * 35.3147, 2), unit: 'cu ft' };
    case 'kg':
      return { value: roundQty(metricValue * 2.20462, 1), unit: 'lb' };
    case 't':
      return { value: roundQty(metricValue * 1.10231, 2), unit: 'US ton' };
    default:
      return { value: metricValue, unit: metricUnit };
  }
}

/**
 * IS 1200 / RICS plaster opening deduction rule helper:
 * - openingArea <= threshold (0.5 m²): 0 deduction on 2-face plaster
 * - 0.5 < openingArea <= 3.0 m²: deduct 1 face only (1 * area)
 * - openingArea > 3.0 m²: deduct both faces (2 * area)
 */
export function computePlasterOpeningDeductionSqM(
  openingAreaSqM: number,
  thresholdSqM = 0.5,
  standard: MeasurementStandardId = 'IS-1200'
): number {
  if (openingAreaSqM <= thresholdSqM) return 0;
  if (standard === 'RICS-NRM2') {
    return 2 * openingAreaSqM;
  }
  if (openingAreaSqM <= 3.0) {
    return openingAreaSqM; // IS 1200 Part XII: deduct 1 face only for jamb reveals compensation
  }
  return 2 * openingAreaSqM;
}
