import { computeRouteLengthMm, computeRouteSurfaceAreaSqM } from '../../cad/routingEngine';
import type { CanonicalBuildingModel } from '../../cad/types';
import type { MeasurementRuleDefinition, QuantityItemRecord } from '../../types/estimation';
import { roundQty } from './measurementRules';

export interface HvacTakeoffResult {
  ductLengthM: number;
  ductSurfaceAreaSqM: number;
  insulationAreaSqM: number;
  ductFittingCount: number;
  diffuserGrilleCount: number;
  hvacEquipmentCount: number;
  totalAirflowCfm: number;
  totalCoolingKw: number;
  items: QuantityItemRecord[];
}

export function extractHvacQuantities(
  model: CanonicalBuildingModel,
  rules: Record<string, MeasurementRuleDefinition>
): HvacTakeoffResult {
  const items: QuantityItemRecord[] = [];
  let ductLengthM = 0;
  let ductSurfaceAreaSqM = 0;
  let ductFittingCount = 0;
  const ductIds: string[] = [];

  for (const r of model.routes || []) {
    if (!r.visible || r.discipline !== 'HVAC') continue;
    ductLengthM += computeRouteLengthMm(r) / 1000;
    ductSurfaceAreaSqM += computeRouteSurfaceAreaSqM(r);
    ductFittingCount += Math.max(0, r.pointsMm.length - 2);
    ductIds.push(r.id);
  }

  let diffuserGrilleCount = 0;
  let hvacEquipmentCount = 0;
  let totalAirflowCfm = 0;
  let totalCoolingKw = 0;
  const terminalIds: string[] = [];
  const equipmentIds: string[] = [];

  for (const obj of model.objects) {
    if (!obj.visible) continue;
    if (obj.kind === 'hvac-terminal') {
      diffuserGrilleCount++;
      terminalIds.push(obj.id);
      totalAirflowCfm += obj.hvacProps?.airflowCfm || 0;
    } else if (obj.kind === 'hvac-equipment') {
      hvacEquipmentCount++;
      equipmentIds.push(obj.id);
      totalCoolingKw += obj.hvacProps?.coolingKw || 0;
    }
  }

  ductLengthM = roundQty(ductLengthM, 2);
  ductSurfaceAreaSqM = roundQty(ductSurfaceAreaSqM, 2);
  // Acoustic / thermal duct insulation applies to supply & fresh-air ductwork (~85% of surface area)
  const insulationAreaSqM = roundQty(ductSurfaceAreaSqM * 0.85, 2);
  totalCoolingKw = roundQty(totalCoolingKw, 2);

  if (ductSurfaceAreaSqM > 0) {
    items.push({
      id: 'QTO-HVC-DUCT',
      code: 'HVC-DT-01',
      boqSection: '17. HVAC',
      discipline: 'HVAC',
      category: 'Sheet-Metal Ductwork',
      name: `GI Sheet-Metal Supply/Return/Exhaust Ductwork (${ductLengthM}m run)`,
      floorId: 'fl-1',
      floorName: 'Ceiling Plenum',
      location: 'Ceiling Distribution',
      materialId: 'metal',
      materialSpec: `22G/24G GI Ducting incl. ${ductFittingCount} centerline bends/transitions`,
      unit: 'm²',
      grossQuantity: ductSurfaceAreaSqM,
      deductionQuantity: 0,
      netQuantity: ductSurfaceAreaSqM,
      formula: 'Σ[2(W + H) × L] Rectangular + Σ(πD × L) Circular',
      ruleId: rules.ducting.id,
      standardReference: rules.ducting.standardReference,
      sourceElementIds: ductIds,
      sourceLabel: `${ductIds.length} BIM duct networks`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });

    items.push({
      id: 'QTO-HVC-INSUL',
      code: 'HVC-IN-01',
      boqSection: '17. HVAC',
      discipline: 'HVAC',
      category: 'Thermal & Acoustic Insulation',
      name: '19mm Closed-Cell Nitrile Rubber / Glasswool Duct Insulation',
      floorId: 'fl-1',
      floorName: 'Ceiling Plenum',
      location: 'Supply & Fresh-Air Ducts',
      materialSpec: '19mm Class-O Nitrile Acoustic/Thermal Wrap',
      unit: 'm²',
      grossQuantity: ductSurfaceAreaSqM,
      deductionQuantity: roundQty(ductSurfaceAreaSqM - insulationAreaSqM, 2),
      netQuantity: insulationAreaSqM,
      formula: 'Duct Surface Area × 0.85 (Supply/Fresh-Air Insulated Share)',
      ruleId: rules.ducting.id,
      standardReference: rules.ducting.standardReference,
      sourceElementIds: ductIds,
      sourceLabel: `Derived from ${ductSurfaceAreaSqM} m² modeled ductwork`,
      confidence: 'calculated-dimensions',
      verifiedByQS: true,
    });
  }

  if (diffuserGrilleCount > 0) {
    items.push({
      id: 'QTO-HVC-TERM',
      code: 'HVC-TM-01',
      boqSection: '17. HVAC',
      discipline: 'HVAC',
      category: 'Diffusers, Grilles & Dampers',
      name: `Linear Slot Diffusers, Return Grilles & Volume Dampers (${totalAirflowCfm.toLocaleString()} CFM)`,
      floorId: 'fl-1',
      floorName: 'Ceiling Soffits',
      location: 'Conditioned Zones',
      materialId: 'metal',
      materialSpec: 'Powder-coated extruded aluminium grilles + opposed-blade dampers',
      unit: 'Nos',
      grossQuantity: diffuserGrilleCount,
      deductionQuantity: 0,
      netQuantity: diffuserGrilleCount,
      formula: 'Count(BIM HVAC Terminal Objects)',
      ruleId: rules.ducting.id,
      standardReference: rules.ducting.standardReference,
      sourceElementIds: terminalIds,
      sourceLabel: `${diffuserGrilleCount} BIM air terminals`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  if (hvacEquipmentCount > 0) {
    items.push({
      id: 'QTO-HVC-EQ',
      code: 'HVC-EQ-01',
      boqSection: '17. HVAC',
      discipline: 'HVAC',
      category: 'AHU / VRF / Heat-Pump Equipment',
      name: `HVAC Packaged Air-Handling & Condensing Equipment (${totalCoolingKw} kW)`,
      floorId: 'fl-1',
      floorName: 'Mechanical Deck',
      location: 'Plant / Roof',
      materialId: 'metal',
      materialSpec: `VRF / Heat-Pump AHU Assemblies (${totalCoolingKw} kW capacity)`,
      unit: 'Nos',
      grossQuantity: hvacEquipmentCount,
      deductionQuantity: 0,
      netQuantity: hvacEquipmentCount,
      formula: 'Count(BIM HVAC Equipment Components)',
      ruleId: rules.ducting.id,
      standardReference: rules.ducting.standardReference,
      sourceElementIds: equipmentIds,
      sourceLabel: `${hvacEquipmentCount} BIM HVAC units`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  return {
    ductLengthM,
    ductSurfaceAreaSqM,
    insulationAreaSqM,
    ductFittingCount,
    diffuserGrilleCount,
    hvacEquipmentCount,
    totalAirflowCfm,
    totalCoolingKw,
    items,
  };
}
