import type {
  CurrencyCode,
  MaterialCategory,
  MaterialRateRecord,
  MaterialWastageRule,
  RateScheduleId,
  SupplierQuotation,
} from '../../types/estimation';
import { roundQty } from '../quantity/measurementRules';

/**
 * Reference baseline schedules for construction items (explicitly tagged by schedule edition & date).
 * Users can override any rate, import supplier quotations, or mark rates missing.
 * Base values below are expressed in INR (Indian DSR/KPWD benchmark) or USD (RSMeans benchmark).
 */
export function createSeedMaterialRateDatabase(
  currency: CurrencyCode,
  location: string,
  scheduleId: RateScheduleId
): MaterialRateRecord[] {
  const isInr = currency === 'INR';
  const sourceLabel =
    scheduleId === 'KPWD-SR-2024'
      ? 'Karnataka PWD SR'
      : scheduleId === 'CPWD-DSR-2023'
      ? 'CPWD DSR'
      : scheduleId === 'STATE-PWD-SOR'
      ? 'State PWD SOR'
      : 'Market Entry';

  const edition =
    scheduleId === 'KPWD-SR-2024'
      ? 'KPWD SR 2024–25'
      : scheduleId === 'CPWD-DSR-2023'
      ? 'CPWD DSR 2023'
      : 'Regional Baseline 2025';

  const effDate = scheduleId === 'KPWD-SR-2024' ? '2024-07-01' : '2024-01-01';
  const validUntil = '2027-03-31';

  const fx = (inrVal: number, usdVal: number) =>
    isInr ? inrVal : currency === 'CHF' ? roundQty(usdVal * 0.88, 2) : currency === 'EUR' ? roundQty(usdVal * 0.92, 2) : usdVal;

  const make = (
    id: string,
    code: string,
    name: string,
    category: MaterialCategory,
    spec: string,
    brand: string,
    unit: string,
    inrRate: number | null,
    usdRate: number | null,
    composite = false
  ): MaterialRateRecord => ({
    id,
    materialCode: code,
    name,
    category,
    specification: spec,
    brandOrGrade: brand,
    unit,
    unitRate: inrRate === null || usdRate === null ? null : fx(inrRate, usdRate),
    currency,
    supplier: composite ? `${edition} Schedule` : 'Approved Vendor List',
    location,
    source: inrRate === null ? 'Missing Rate' : sourceLabel,
    scheduleEdition: edition,
    effectiveDate: effDate,
    lastUpdatedDate: effDate,
    taxIncluded: false,
    deliveryIncluded: true,
    validUntil,
    isCompositeRate: composite,
  });

  return [
    make('MAT-CEM-OPC53', 'MAT-CEM-01', 'OPC 53 Grade Cement (50kg equivalent / kg)', 'Cement', 'IS 12269 OPC 53 Grade', 'UltraTech / Birla A1', 'kg', 8.4, 0.14),
    make('MAT-SND-MSAND', 'MAT-SND-01', 'Washed Manufactured Plaster/Concrete Sand', 'Sand', 'Zone II Double-Washed M-Sand', 'Local Quarry Certified', 'm³', 1450, 38),
    make('MAT-AGG-20MM', 'MAT-AGG-01', 'Crushed Granite Coarse Aggregate 20mm', 'Aggregate', 'IS 383 Graded 20mm/12mm', 'Local Crusher', 'm³', 1180, 34),
    make('MAT-CONC-M30', 'MAT-CONC-01', 'Ready-Mix Concrete M30 Pumpable', 'Concrete', 'IS 456 M30 w/ Fly Ash Blend', 'RMC Plant Grade', 'm³', 6450, 175, true),
    make('MAT-CONC-FND', 'MAT-CONC-02', 'Foundation RCC M25/M30 (incl. Placement)', 'Concrete', 'IS 456 M30 Foundation Mix', 'RMC Plant Grade', 'm³', 6200, 168, true),
    make('MAT-STL-REBAR', 'MAT-STL-01', 'Fe500D HYSD TMT Reinforcement Steel', 'Steel', 'IS 1786 Fe500D Ductile TMT', 'JSW Neosteel / Tata Tiscon', 'kg', 72, 1.55),
    make('MAT-STL-SEC', 'MAT-STL-02', 'Structural Wide-Flange Steel E250 / A992', 'Steel', 'IS 2062 E250 Rolled Sections', 'SAIL / Jindal', 't', 88500, 2850, true),
    make('MAT-BRK-AAC', 'MAT-BLK-01', 'Solid Concrete / AAC Masonry Wall Assembly', 'Blocks', '200mm Autoclaved Aerated / Travertine Clad Wall', 'Biltech / Masonry Schedule', 'm²', 1950, 138, true),
    make('MAT-BRK-CLAY', 'MAT-BRK-01', 'Kiln Clay Brick Masonry 230mm', 'Bricks', 'Class 7.5 Wire-Cut Brick CM 1:6', 'Regional Kiln', 'm²', 1680, 118, true),
    make('MAT-GLZ-DGU', 'MAT-GLZ-01', 'Low-Iron Double Glazed Curtain System', 'Glass', '6+12+6mm Toughened DGU in Thermal Frame', 'Saint-Gobain / Schuco', 'm²', 8400, 320, true),
    make('MAT-ALU-DR', 'MAT-ALU-01', 'Engineered Pivot & Flush Door Assembly', 'Aluminium', 'Hardwood / Acoustic Core + Bronze Hardware', 'Hormann / Studio Custom', 'Nos', 48000, 1850, true),
    make('MAT-FLR-TRAV', 'MAT-FLR-01', 'Honed Travertine / Vitrified Stone Flooring', 'Flooring', '20mm Honed Travertine over 40mm Screed', 'Italian / Kajaria Eternia', 'm²', 3450, 145, true),
    make('MAT-TIL-CER', 'MAT-TIL-01', 'Matte Porcelain Tile & Skirting', 'Tiles', '10mm Full-Body Rectified Porcelain', 'Nitco / Johnson', 'm²', 1980, 88, true),
    make('MAT-PLST-CM', 'MAT-FIN-01', '12mm/15mm Cement Plaster CM 1:4', 'Finishing materials', 'Internal/External Float Finish', 'Schedule Composite', 'm²', 420, 26, true),
    make('MAT-PNT-EMUL', 'MAT-PNT-01', 'Acrylic Emulsion Paint (Primer + 2 Coats)', 'Paint', 'Low-VOC Washable Matt Emulsion', 'Asian Paints Royale / Dulux', 'm²', 245, 16, true),
    make('MAT-WP-MEMB', 'MAT-WP-01', 'Elastomeric & Crystalline Waterproofing', 'Waterproofing', '2-Coat Polymer Modified Membrane', 'Dr. Fixit / Fosroc', 'm²', 680, 34, true),
    make('MAT-ELC-COND', 'MAT-ELC-01', 'Galvanized EMT Conduit & Cable Tray', 'Electrical materials', '25mm EMT / 150mm Perforated GI Tray', 'Legrand / OBO', 'm', 620, 44, true),
    make('MAT-ELC-CAB', 'MAT-ELC-02', 'FRLS Copper Circuit Wiring', 'Electrical materials', '2.5/4.0 sq.mm IS 694 FRLS Copper', 'Polycab / Havells', 'm', 195, 11),
    make('MAT-ELC-DEV', 'MAT-ELC-03', 'Luminaires, Modular Switches & DB Panels', 'Electrical materials', 'LED Architectural Fixtures & Schneider MCB DB', 'Schneider / Phillips', 'Nos', 6500, 340, true),
    make('MAT-PLM-PIPE', 'MAT-PLM-01', 'CPVC / SWR Plumbing Piping & Fittings', 'Plumbing materials', 'SDR 11 CPVC & SWR Type-B Piping', 'Astral / Supreme', 'm', 920, 58, true),
    make('MAT-PLM-FIX', 'MAT-PLM-02', 'Sanitary Fixtures, Valves & Pump Units', 'Plumbing materials', 'Concealed Cistern WCs, Mixers & Booster Pumps', 'Kohler / Grundfos', 'Nos', 24500, 780, true),
    make('MAT-HVC-DUCT', 'MAT-HVC-01', '22G/24G GI Sheet-Metal HVAC Ducting', 'HVAC materials', 'SMACNA Fabricated GI Duct + Hangers', 'Zeco / Jindal GI', 'm²', 1850, 86, true),
    make('MAT-HVC-EQ', 'MAT-HVC-02', 'VRF / AHU Units & Extruded Diffusers', 'HVAC materials', 'Inverter VRF Condenser + Powder-Coated Diffusers', 'Daikin / Trox', 'Nos', 38500, 1450, true),
    make('MAT-INT-CEIL', 'MAT-FIN-02', 'Gypsum Acoustic False Ceiling', 'Finishing materials', '12.5mm Board on GI Perimeter Grid', 'Saint-Gobain Gyproc', 'm²', 1350, 62, true),
    make('MAT-INT-JOIN', 'MAT-TIM-01', 'Custom Oak Millwork, Kitchen Island & Cabinetry', 'Timber', 'BWP Marine Ply + White Oak Veneer + Stone Top', 'Studio Millwork', 'Nos', 85000, 2650, true),
    make('MAT-EXC-EARTH', 'MAT-EXC-01', 'Mechanical Excavation & Soil Backfill', 'Aggregate', 'Excavation in Ordinary/Hard Soil up to 2.5m', 'Earthwork Schedule', 'm³', 380, 28, true),
    make('MAT-FWK-PLY', 'MAT-TIM-02', 'Centering & Shuttering Formwork', 'Timber', '12mm Film-Faced Plywood + Steel Props', 'Formwork Schedule', 'm²', 560, 42, true),
    make('MAT-ROOF-SYS', 'MAT-WP-02', 'Insulated Roof Slab & Thermal Overburden', 'Waterproofing', '50mm XPS + Screed + UV Roof Coat', 'Schedule Composite', 'm²', 2150, 96, true),
  ];
}

export const DEFAULT_MATERIAL_WASTAGE_RULES: MaterialWastageRule[] = [
  {
    materialKey: 'concrete',
    label: 'Ready-Mix Concrete (M25/M30)',
    category: 'Concrete',
    unit: 'm³',
    defaultWastagePct: 2.5,
    packSize: 6,
    packLabel: '6 m³ Transit Mixer',
    rationale: 'Pump line residue, chute spillage, and minor formwork bulging allowance.',
  },
  {
    materialKey: 'rebar',
    label: 'HYSD Fe500D Reinforcement Steel',
    category: 'Steel',
    unit: 'kg',
    defaultWastagePct: 3.5,
    packSize: 1000,
    packLabel: '1 MT Bundle',
    rationale: 'Standard bar-cutting offcuts (< 600mm) and rolling weight tolerance per IS 1786.',
  },
  {
    materialKey: 'masonry',
    label: 'Masonry Blocks / Travertine Units',
    category: 'Blocks',
    unit: 'm²',
    defaultWastagePct: 4.5,
    packSize: 10,
    packLabel: '10 m² Pallet',
    rationale: 'Corner cutting, chase chasing for MEP conduits, and transit chipping.',
  },
  {
    materialKey: 'flooring',
    label: 'Stone & Porcelain Floor Tiles',
    category: 'Tiles',
    unit: 'm²',
    defaultWastagePct: 7.5,
    packSize: 1.44,
    packLabel: '1.44 m² Box',
    rationale: 'Perimeter cuts, wet-area slope mitering, and shade-lot attic spare stock.',
  },
  {
    materialKey: 'paint',
    label: 'Interior / Exterior Emulsion Paint',
    category: 'Paint',
    unit: 'm²',
    defaultWastagePct: 5.0,
    packSize: 20,
    packLabel: '20 L Drum (180 m²/drum)',
    rationale: 'Roller retention, substrate suction variation, and touch-up reserve.',
  },
  {
    materialKey: 'cables',
    label: 'Electrical Conduits & Copper Cabling',
    category: 'Electrical materials',
    unit: 'm',
    defaultWastagePct: 4.0,
    packSize: 90,
    packLabel: '90 m Coil',
    rationale: 'DB dressing loops, junction box slack, and conduit offcuts.',
  },
  {
    materialKey: 'plumbing',
    label: 'CPVC / SWR Plumbing Piping',
    category: 'Plumbing materials',
    unit: 'm',
    defaultWastagePct: 4.0,
    packSize: 3,
    packLabel: '3 m Pipe Length',
    rationale: 'Standard 3m/6m stick cut-offs between riser tees and fixture stubs.',
  },
  {
    materialKey: 'ducting',
    label: 'GI HVAC Sheet-Metal Ductwork',
    category: 'HVAC materials',
    unit: 'm²',
    defaultWastagePct: 6.0,
    packSize: 3,
    packLabel: '3 m² GI Sheet',
    rationale: 'Pittsburgh lock seams, flange turn-ups, and elbow gore nesting.',
  },
];

export function isRateExpired(validUntil: string, referenceDate: string): boolean {
  if (!validUntil) return false;
  return validUntil < referenceDate;
}

export interface NormalizedQuotationComparison {
  quotationId: string;
  supplierName: string;
  quoteNumber: string;
  validUntil: string;
  isExpired: boolean;
  deliveryDays: number;
  baseMaterialTotal: number;
  freightCost: number;
  taxAmount: number;
  normalizedLandedTotal: number;
  compliantCount: number;
  nonCompliantCount: number;
  exclusionsCount: number;
  exclusions: string[];
  rank: number;
}

/**
 * Normalizes and ranks multiple supplier quotations accounting for freight, taxes, spec compliance, and exclusions.
 */
export function compareSupplierQuotations(
  quotations: SupplierQuotation[],
  referenceDate: string
): NormalizedQuotationComparison[] {
  const rows = quotations.map((q) => {
    const baseMaterialTotal = q.items.reduce((sum, it) => sum + Math.max(0, it.quotedUnitRate), 0);
    const freightCost = Math.max(0, q.freightCost || 0);
    const taxAmount = q.taxIncludedInUnitRates
      ? 0
      : roundQty((baseMaterialTotal + freightCost) * ((q.taxRatePct || 0) / 100), 2);
    const normalizedLandedTotal = roundQty(baseMaterialTotal + freightCost + taxAmount, 2);
    const compliantCount = q.items.filter((i) => i.specCompliant).length;
    const nonCompliantCount = q.items.length - compliantCount;

    return {
      quotationId: q.id,
      supplierName: q.supplierName,
      quoteNumber: q.quoteNumber,
      validUntil: q.validUntil,
      isExpired: isRateExpired(q.validUntil, referenceDate),
      deliveryDays: q.deliveryDays,
      baseMaterialTotal: roundQty(baseMaterialTotal, 2),
      freightCost: roundQty(freightCost, 2),
      taxAmount,
      normalizedLandedTotal,
      compliantCount,
      nonCompliantCount,
      exclusionsCount: q.exclusions.length,
      exclusions: q.exclusions,
      rank: 0,
    };
  });

  rows.sort((a, b) => a.normalizedLandedTotal - b.normalizedLandedTotal);
  rows.forEach((r, idx) => {
    r.rank = idx + 1;
  });
  return rows;
}

export function createSeedSupplierQuotations(currency: CurrencyCode): SupplierQuotation[] {
  const fx = (inr: number, usd: number) =>
    currency === 'INR' ? inr : currency === 'CHF' ? roundQty(usd * 0.88, 2) : usd;
  return [
    {
      id: 'QT-SUP-A',
      supplierName: 'Deccan BuildMart & Infra Supplies',
      quoteNumber: 'DBM/2026/Q-418',
      quoteDate: '2026-11-28',
      validUntil: '2027-01-31',
      currency,
      deliveryDays: 4,
      freightCost: fx(14500, 260),
      taxRatePct: 18,
      taxIncludedInUnitRates: false,
      exclusions: ['Unloading crane beyond ground level', 'Night-shift pump surcharge'],
      paymentTerms: '30% Advance, 70% within 15 days of GRN',
      items: [
        { materialCode: 'MAT-CONC-01', materialName: 'Ready-Mix Concrete M30 Pumpable', unit: 'm³', quotedUnitRate: fx(6250, 169), brandOrGrade: 'ACC / UltraTech M30', specCompliant: true },
        { materialCode: 'MAT-STL-01', materialName: 'Fe500D HYSD TMT Reinforcement Steel', unit: 'kg', quotedUnitRate: fx(70.5, 1.51), brandOrGrade: 'JSW Neosteel Fe500D', specCompliant: true },
        { materialCode: 'MAT-FLR-01', materialName: 'Honed Travertine / Vitrified Stone Flooring', unit: 'm²', quotedUnitRate: fx(3290, 139), brandOrGrade: '20mm Italian Honed', specCompliant: true },
      ],
    },
    {
      id: 'QT-SUP-B',
      supplierName: 'Apex Structural & Stone Traders',
      quoteNumber: 'AXS-26-904',
      quoteDate: '2026-12-01',
      validUntil: '2027-02-15',
      currency,
      deliveryDays: 7,
      freightCost: 0,
      taxRatePct: 18,
      taxIncludedInUnitRates: true,
      exclusions: ['Concrete boom pump mobilization', 'Custom edge profiling on travertine'],
      paymentTerms: '100% Letter of Credit / 30 days',
      items: [
        { materialCode: 'MAT-CONC-01', materialName: 'Ready-Mix Concrete M30 Pumpable', unit: 'm³', quotedUnitRate: fx(7280, 198), brandOrGrade: 'RMC M30 Standard', specCompliant: true },
        { materialCode: 'MAT-STL-01', materialName: 'Fe500D HYSD TMT Reinforcement Steel', unit: 'kg', quotedUnitRate: fx(81.5, 1.78), brandOrGrade: 'Tata Tiscon 500D', specCompliant: true },
        { materialCode: 'MAT-FLR-01', materialName: 'Honed Travertine / Vitrified Stone Flooring', unit: 'm²', quotedUnitRate: fx(3880, 162), brandOrGrade: 'Honed Travertine 18mm', specCompliant: false, notes: '18mm thickness instead of 20mm spec' },
      ],
    },
    {
      id: 'QT-SUP-C',
      supplierName: 'Vanguard Core Materials Co.',
      quoteNumber: 'VCM-Q8821',
      quoteDate: '2026-10-15',
      validUntil: '2026-12-05', // Intentionally expired to test expiry detection!
      currency,
      deliveryDays: 2,
      freightCost: fx(9800, 180),
      taxRatePct: 18,
      taxIncludedInUnitRates: false,
      exclusions: ['GST extra at 18%', 'Minimum order 20 MT steel'],
      paymentTerms: '100% Proforma Advance',
      items: [
        { materialCode: 'MAT-CONC-01', materialName: 'Ready-Mix Concrete M30 Pumpable', unit: 'm³', quotedUnitRate: fx(6180, 166), brandOrGrade: 'M30 Non-Flyash', specCompliant: true },
        { materialCode: 'MAT-STL-01', materialName: 'Fe500D HYSD TMT Reinforcement Steel', unit: 'kg', quotedUnitRate: fx(69.0, 1.48), brandOrGrade: 'Regional Mill Fe500', specCompliant: false, notes: 'Fe500 instead of Fe500D ductile' },
        { materialCode: 'MAT-FLR-01', materialName: 'Honed Travertine / Vitrified Stone Flooring', unit: 'm²', quotedUnitRate: fx(3400, 144), brandOrGrade: '20mm Travertine', specCompliant: true },
      ],
    },
  ];
}
