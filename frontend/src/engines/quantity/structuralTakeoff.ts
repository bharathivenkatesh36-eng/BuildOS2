import type { BuildingObjectComponent, CanonicalBuildingModel } from '../../cad/types';
import type {
  MeasurementRuleDefinition,
  QuantityConfidenceClass,
  QuantityItemRecord,
  RebarScheduleRow,
} from '../../types/estimation';
import { roundQty } from './measurementRules';

export interface StructuralTakeoffResult {
  excavationVolumeM3: number;
  foundationConcreteM3: number;
  columnConcreteM3: number;
  beamConcreteM3: number;
  slabConcreteM3: number;
  stairConcreteM3: number;
  totalConcreteM3: number;
  formworkAreaSqM: number;
  measuredRebarKg: number;
  approximateRebarAllowanceKg: number;
  totalRebarKg: number;
  structuralSteelTons: number;
  structuralComponentCount: number;
  rebarSchedule: RebarScheduleRow[];
  items: QuantityItemRecord[];
}

function isConcreteObject(obj: BuildingObjectComponent): boolean {
  return (
    obj.kind === 'footing' ||
    obj.kind === 'pedestal' ||
    obj.kind === 'slab' ||
    obj.kind === 'shear-wall' ||
    obj.kind === 'retaining-wall' ||
    obj.kind === 'stair' ||
    ((obj.kind === 'column' || obj.kind === 'beam') && obj.materialId === 'concrete')
  );
}

function objectVolumeM3(obj: BuildingObjectComponent): number {
  return (obj.widthMm / 1000) * (obj.depthMm / 1000) * (obj.heightMm / 1000);
}

function objectFormworkSqM(obj: BuildingObjectComponent): number {
  const w = obj.widthMm / 1000;
  const d = obj.depthMm / 1000;
  const h = obj.heightMm / 1000;
  switch (obj.kind) {
    case 'footing':
    case 'pedestal':
      return 2 * (w + d) * h; // vertical sides
    case 'column':
      return 2 * (w + d) * h; // 4 faces
    case 'beam':
      return w * d + 2 * Math.max(w, d) * h; // soffit + 2 sides
    case 'slab':
    case 'balcony':
      return w * d + 2 * (w + d) * h; // soffit + edge shuttering
    case 'shear-wall':
    case 'retaining-wall':
      return 2 * Math.max(w, d) * h;
    case 'stair':
      return w * d * 1.15; // soffit + riser boards
    default:
      return 0;
  }
}

export function extractStructuralQuantities(
  model: CanonicalBuildingModel,
  rules: Record<string, MeasurementRuleDefinition>
): StructuralTakeoffResult {
  const floorNameMap = new Map(model.floors.map((f) => [f.id, f.name]));
  const items: QuantityItemRecord[] = [];
  const rebarSchedule: RebarScheduleRow[] = [];

  let excavationVolumeM3 = 0;
  let foundationConcreteM3 = 0;
  let columnConcreteM3 = 0;
  let beamConcreteM3 = 0;
  let slabConcreteM3 = 0;
  let stairConcreteM3 = 0;
  let formworkAreaSqM = 0;
  let measuredRebarKg = 0;
  let approximateRebarAllowanceKg = 0;
  let structuralSteelTons = 0;
  let structuralComponentCount = 0;

  const footingObjs: BuildingObjectComponent[] = [];
  const columnConcObjs: BuildingObjectComponent[] = [];
  const beamConcObjs: BuildingObjectComponent[] = [];
  const slabObjs: BuildingObjectComponent[] = [];
  const stairObjs: BuildingObjectComponent[] = [];
  const steelObjs: BuildingObjectComponent[] = [];
  const formworkObjs: BuildingObjectComponent[] = [];
  const measuredRebarElIds: string[] = [];
  const approxRebarElIds: string[] = [];

  for (const obj of model.objects) {
    if (!obj.visible) continue;

    const isStructural =
      obj.discipline === 'Structural' ||
      obj.kind === 'footing' ||
      obj.kind === 'pedestal' ||
      obj.kind === 'column' ||
      obj.kind === 'beam' ||
      obj.kind === 'slab' ||
      obj.kind === 'bracing' ||
      obj.kind === 'shear-wall' ||
      obj.kind === 'retaining-wall';

    if (isStructural) structuralComponentCount++;

    const volM3 = objectVolumeM3(obj);

    if (isConcreteObject(obj)) {
      const fwk = objectFormworkSqM(obj);
      formworkAreaSqM += fwk;
      if (fwk > 0) formworkObjs.push(obj);

      if (obj.kind === 'footing' || obj.kind === 'pedestal') {
        foundationConcreteM3 += volM3;
        footingObjs.push(obj);
        if (obj.kind === 'footing') {
          // Excavation prism: plan + 300mm working clearance each side, depth = footing height + 600mm foundation cover
          const excW = obj.widthMm / 1000 + 0.6;
          const excD = obj.depthMm / 1000 + 0.6;
          const excH = obj.heightMm / 1000 + 0.6;
          excavationVolumeM3 += excW * excD * excH;
        }
      } else if (obj.kind === 'column' || obj.kind === 'shear-wall' || obj.kind === 'retaining-wall') {
        columnConcreteM3 += volM3;
        columnConcObjs.push(obj);
      } else if (obj.kind === 'beam') {
        beamConcreteM3 += volM3;
        beamConcObjs.push(obj);
      } else if (obj.kind === 'slab') {
        slabConcreteM3 += volM3;
        slabObjs.push(obj);
      } else if (obj.kind === 'stair') {
        stairConcreteM3 += volM3 * 0.48; // waist slab + steps net concrete fill factor
        stairObjs.push(obj);
      }

      // Reinforcement: Distinguish detailed measured bar schedule vs approximate allowance!
      const spec = obj.structuralProps?.rebarSpec;
      if (spec && spec.mainBarDiaMm > 0 && spec.mainBarCount > 0) {
        measuredRebarElIds.push(obj.id);
        const spanMm = Math.max(obj.widthMm, obj.depthMm, obj.heightMm);
        const coverMm = spec.coverMm || 40;
        const bendDeductMain = 2 * spec.mainBarDiaMm * 2; // two 90-deg end L-hooks deduction
        const hookAllowanceMm = 2 * 9 * spec.mainBarDiaMm;
        const mainCuttingMm = Math.max(200, spanMm - 2 * coverMm + hookAllowanceMm - bendDeductMain);
        const mainKgPerM = (spec.mainBarDiaMm * spec.mainBarDiaMm) / 162.2;
        const mainTotalKg = roundQty(spec.mainBarCount * (mainCuttingMm / 1000) * mainKgPerM, 2);
        measuredRebarKg += mainTotalKg;

        rebarSchedule.push({
          id: `RBR-${obj.id}-MAIN`,
          elementId: obj.id,
          elementCode: obj.code,
          elementName: obj.name,
          floorId: obj.floorId,
          barMark: `${obj.code}-M1`,
          barDiaMm: spec.mainBarDiaMm,
          barType: 'Main Longitudinal',
          numberOfBars: spec.mainBarCount,
          memberSpanMm: Math.round(spanMm),
          bendCount90Deg: 2,
          hookAllowanceMm: Math.round(hookAllowanceMm),
          cuttingLengthMm: Math.round(mainCuttingMm),
          unitWeightKgPerM: roundQty(mainKgPerM, 3),
          totalWeightKg: mainTotalKg,
          confidence: 'directly-measured-bim',
          note: `Cover ${coverMm}mm, 2×90° bends deducted (${rules.rebar.rebarBendDeduction90DegFactor}d)`,
        });

        // Stirrups / Links
        const spacing = Math.max(80, spec.stirrupSpacingMm || 150);
        const stirrupCount = Math.max(2, Math.floor((spanMm - 2 * coverMm) / spacing) + 1);
        const b1 = Math.max(100, Math.min(obj.widthMm, obj.depthMm) - 2 * coverMm);
        const b2 = Math.max(100, (obj.kind === 'column' ? Math.max(obj.widthMm, obj.depthMm) : obj.heightMm) - 2 * coverMm);
        const stirrupDia = spec.stirrupDiaMm || 8;
        const stirrupCutMm = 2 * (b1 + b2) + 20 * stirrupDia - 3 * 2 * stirrupDia; // 3×90° + 135° hooks
        const stirrupKgPerM = (stirrupDia * stirrupDia) / 162.2;
        const stirrupTotalKg = roundQty(stirrupCount * (stirrupCutMm / 1000) * stirrupKgPerM, 2);
        measuredRebarKg += stirrupTotalKg;

        rebarSchedule.push({
          id: `RBR-${obj.id}-STR`,
          elementId: obj.id,
          elementCode: obj.code,
          elementName: obj.name,
          floorId: obj.floorId,
          barMark: `${obj.code}-S1`,
          barDiaMm: stirrupDia,
          barType: 'Stirrup / Link',
          numberOfBars: stirrupCount,
          memberSpanMm: Math.round(spanMm),
          bendCount90Deg: 3,
          hookAllowanceMm: Math.round(20 * stirrupDia),
          cuttingLengthMm: Math.round(stirrupCutMm),
          unitWeightKgPerM: roundQty(stirrupKgPerM, 3),
          totalWeightKg: stirrupTotalKg,
          confidence: 'directly-measured-bim',
          note: `@ ${spacing}mm c/c closed links`,
        });
      } else {
        // Explicit approximate allowance ONLY — never disguised as measured!
        approxRebarElIds.push(obj.id);
        const steelRatioKgPerM3 =
          obj.kind === 'footing' ? 85 : obj.kind === 'slab' ? 95 : obj.kind === 'beam' ? 140 : 125;
        const approxKg = roundQty(volM3 * steelRatioKgPerM3, 1);
        approximateRebarAllowanceKg += approxKg;
      }
    }

    if (
      (obj.kind === 'column' || obj.kind === 'beam' || obj.kind === 'bracing') &&
      obj.materialId === 'metal'
    ) {
      // Structural W-section hollow fill factor 0.16 of bounding prism × 7.85 t/m³
      structuralSteelTons += volM3 * 0.16 * 7.85;
      steelObjs.push(obj);
    }
  }

  excavationVolumeM3 = roundQty(excavationVolumeM3, 2);
  foundationConcreteM3 = roundQty(foundationConcreteM3, 2);
  columnConcreteM3 = roundQty(columnConcreteM3, 2);
  beamConcreteM3 = roundQty(beamConcreteM3, 2);
  slabConcreteM3 = roundQty(slabConcreteM3, 2);
  stairConcreteM3 = roundQty(stairConcreteM3, 2);
  const totalConcreteM3 = roundQty(
    foundationConcreteM3 + columnConcreteM3 + beamConcreteM3 + slabConcreteM3 + stairConcreteM3,
    2
  );
  formworkAreaSqM = roundQty(formworkAreaSqM, 2);
  measuredRebarKg = roundQty(measuredRebarKg, 1);
  approximateRebarAllowanceKg = roundQty(approximateRebarAllowanceKg, 1);
  const totalRebarKg = roundQty(measuredRebarKg + approximateRebarAllowanceKg, 1);
  structuralSteelTons = roundQty(structuralSteelTons, 2);

  if (excavationVolumeM3 > 0) {
    items.push({
      id: 'QTO-STR-EXC',
      code: 'STR-EX-01',
      boqSection: '03. Earthwork',
      discipline: 'Structural',
      category: 'Foundation Excavation',
      name: 'Foundation Pit Excavation (+300mm Working Clearance)',
      floorId: footingObjs[0]?.floorId || 'fl-1',
      floorName: floorNameMap.get(footingObjs[0]?.floorId || 'fl-1') || 'Substructure',
      location: 'Pad Footing Grid',
      materialSpec: 'Excavation in ordinary soil up to 2.5m depth',
      unit: 'm³',
      grossQuantity: excavationVolumeM3,
      deductionQuantity: 0,
      netQuantity: excavationVolumeM3,
      formula: 'Σ[(W + 0.60m) × (D + 0.60m) × (H + 0.60m)]',
      ruleId: rules.concrete.id,
      standardReference: 'IS 1200 (Part I) · Earthwork in Foundations',
      sourceElementIds: footingObjs.filter((o) => o.kind === 'footing').map((o) => o.id),
      sourceLabel: `${footingObjs.filter((o) => o.kind === 'footing').length} BIM footings`,
      confidence: 'calculated-dimensions',
      verifiedByQS: true,
    });
  }

  if (foundationConcreteM3 > 0) {
    items.push({
      id: 'QTO-STR-FND-CONC',
      code: 'STR-RC-01',
      boqSection: '04. Foundations',
      discipline: 'Structural',
      category: 'Foundation Concrete',
      name: 'RCC Footings & Pedestals Concrete (M25/M30)',
      floorId: footingObjs[0]?.floorId || 'fl-1',
      floorName: floorNameMap.get(footingObjs[0]?.floorId || 'fl-1') || 'Substructure',
      location: 'Foundation Grid',
      materialId: 'concrete',
      materialSpec: footingObjs[0]?.structuralProps?.concreteGrade || 'M30 Ready-Mix Concrete',
      unit: 'm³',
      grossQuantity: foundationConcreteM3,
      deductionQuantity: 0,
      netQuantity: foundationConcreteM3,
      formula: 'Σ(Footing/Pedestal Length × Width × Depth)',
      ruleId: rules.concrete.id,
      standardReference: rules.concrete.standardReference,
      sourceElementIds: footingObjs.map((o) => o.id),
      sourceLabel: `${footingObjs.length} BIM foundation members`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  const superConc = roundQty(columnConcreteM3 + beamConcreteM3 + slabConcreteM3 + stairConcreteM3, 2);
  if (superConc > 0) {
    const superEls = [...columnConcObjs, ...beamConcObjs, ...slabObjs, ...stairObjs];
    items.push({
      id: 'QTO-STR-SUP-CONC',
      code: 'STR-RC-02',
      boqSection: '05. Concrete Works',
      discipline: 'Structural',
      category: 'Superstructure Concrete',
      name: 'RCC Columns, Beams, Suspended Slabs & Stair Waists',
      floorId: superEls[0]?.floorId || 'fl-1',
      floorName: floorNameMap.get(superEls[0]?.floorId || 'fl-1') || 'Superstructure',
      location: 'All Storeys',
      materialId: 'concrete',
      materialSpec: 'M30 Pumpable Ready-Mix Concrete',
      unit: 'm³',
      grossQuantity: superConc,
      deductionQuantity: 0,
      netQuantity: superConc,
      formula: 'Slab + Column + Beam + Stair Waist Concrete Volumes',
      ruleId: rules.concrete.id,
      standardReference: rules.concrete.standardReference,
      sourceElementIds: superEls.map((o) => o.id),
      sourceLabel: `${superEls.length} concrete structural members`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  if (formworkAreaSqM > 0) {
    items.push({
      id: 'QTO-STR-FWK',
      code: 'STR-FW-01',
      boqSection: '05. Concrete Works',
      discipline: 'Structural',
      category: 'Formwork & Shuttering',
      name: 'Centering, Shuttering & Staging Contact Area',
      floorId: formworkObjs[0]?.floorId || 'fl-1',
      floorName: 'All Structural Levels',
      location: 'Footings, Columns, Beams & Slabs',
      materialId: 'oak',
      materialSpec: '12mm Film-Faced Plywood + Steel Props',
      unit: 'm²',
      grossQuantity: formworkAreaSqM,
      deductionQuantity: 0,
      netQuantity: formworkAreaSqM,
      formula: 'Σ(Contact Faces of Footings, Columns, Beams & Slab Soffits)',
      ruleId: rules.formwork.id,
      standardReference: rules.formwork.standardReference,
      sourceElementIds: formworkObjs.map((o) => o.id),
      sourceLabel: `${formworkObjs.length} concrete members`,
      confidence: 'calculated-dimensions',
      verifiedByQS: true,
    });
  }

  if (measuredRebarKg > 0) {
    items.push({
      id: 'QTO-STR-RBR-MEAS',
      code: 'STR-RB-01',
      boqSection: '06. Reinforcement',
      discipline: 'Structural',
      category: 'Detailed Reinforcement (Bar Schedule)',
      name: 'HYSD Fe500D TMT Reinforcement (Measured Bar Schedule)',
      floorId: 'fl-1',
      floorName: 'All Structural Levels',
      location: 'Members with Rebar Specs',
      materialId: 'metal',
      materialSpec: 'Fe500D TMT Bars (Cutting Length + Hook/Bend Schedule)',
      unit: 'kg',
      grossQuantity: measuredRebarKg,
      deductionQuantity: 0,
      netQuantity: measuredRebarKg,
      formula: 'Σ[Bar Count × Cutting Length × (d² / 162.2)]',
      ruleId: rules.rebar.id,
      standardReference: rules.rebar.standardReference,
      sourceElementIds: measuredRebarElIds,
      sourceLabel: `${rebarSchedule.length} bar schedule marks across ${measuredRebarElIds.length} members`,
      confidence: 'directly-measured-bim' as QuantityConfidenceClass,
      verifiedByQS: true,
    });
  }

  if (approximateRebarAllowanceKg > 0) {
    items.push({
      id: 'QTO-STR-RBR-APPROX',
      code: 'STR-RB-02',
      boqSection: '06. Reinforcement',
      discipline: 'Structural',
      category: 'Reinforcement Allowance (Missing Bar Specs)',
      name: 'Reinforcement Steel Preliminary Allowance (Unmodeled Rebar Geometry)',
      floorId: 'fl-1',
      floorName: 'Slabs / Members without Bar Specs',
      location: 'Unreinforced-Spec Concrete Members',
      materialId: 'metal',
      materialSpec: 'Fe500D Allowance (85–140 kg/m³ — subject to structural BBS)',
      unit: 'kg',
      grossQuantity: approximateRebarAllowanceKg,
      deductionQuantity: 0,
      netQuantity: approximateRebarAllowanceKg,
      formula: 'Concrete Volume × Preliminary Steel Ratio (Bar Schedule Missing)',
      ruleId: rules.rebar.id,
      standardReference: 'Preliminary Allowance — NOT a detailed IS 2502 BBS',
      sourceElementIds: approxRebarElIds,
      sourceLabel: `${approxRebarElIds.length} RC members lacking rebarSpec`,
      confidence: 'approximate-allowance',
      verifiedByQS: false,
      notes: 'Add detailed rebarSpec in Structural Properties or upload BBS to convert from allowance to measured.',
    });
  }

  if (structuralSteelTons > 0) {
    items.push({
      id: 'QTO-STR-STEEL',
      code: 'STR-ST-01',
      boqSection: '07. Structural Steel',
      discipline: 'Structural',
      category: 'Structural Steel Frame',
      name: 'Hot-Rolled Wide-Flange Columns, Girders & Bracing',
      floorId: steelObjs[0]?.floorId || 'fl-1',
      floorName: 'Primary Steel Frame',
      location: 'Grid Frames',
      materialId: 'metal',
      materialSpec: steelObjs[0]?.structuralProps?.steelSection || 'E250 / ASTM A992 Wide-Flange Sections',
      unit: 't',
      grossQuantity: structuralSteelTons,
      deductionQuantity: 0,
      netQuantity: structuralSteelTons,
      formula: 'Σ(Bounding Prism × 0.16 Section Factor × 7.85 t/m³)',
      ruleId: rules.steel.id,
      standardReference: rules.steel.standardReference,
      sourceElementIds: steelObjs.map((o) => o.id),
      sourceLabel: `${steelObjs.length} BIM steel members`,
      confidence: 'calculated-dimensions',
      verifiedByQS: true,
    });
  }

  return {
    excavationVolumeM3,
    foundationConcreteM3,
    columnConcreteM3,
    beamConcreteM3,
    slabConcreteM3,
    stairConcreteM3,
    totalConcreteM3,
    formworkAreaSqM,
    measuredRebarKg,
    approximateRebarAllowanceKg,
    totalRebarKg,
    structuralSteelTons,
    structuralComponentCount,
    rebarSchedule,
    items,
  };
}
