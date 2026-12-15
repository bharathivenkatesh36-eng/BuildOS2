import type { CanonicalBuildingModel } from '../../cad/types';
import type { MeasurementRuleDefinition, QuantityItemRecord } from '../../types/estimation';
import { roundQty } from './measurementRules';

export interface InteriorTakeoffResult {
  interiorCeilingAreaSqM: number;
  cabinetryAndJoineryCount: number;
  furnitureAndFixtureCount: number;
  totalInteriorPieces: number;
  items: QuantityItemRecord[];
}

export function extractInteriorQuantities(
  model: CanonicalBuildingModel,
  rules: Record<string, MeasurementRuleDefinition>
): InteriorTakeoffResult {
  const items: QuantityItemRecord[] = [];
  const visibleRooms = model.rooms.filter((r) => r.visible);
  const interiorCeilingAreaSqM = roundQty(
    visibleRooms.reduce((acc, r) => acc + r.areaSqM, 0),
    2
  );

  const joineryIds: string[] = [];
  const furnitureIds: string[] = [];

  for (const obj of model.objects) {
    if (!obj.visible) continue;
    if (obj.kind === 'furniture') {
      const fType = obj.furnitureType || '';
      if (
        fType === 'island' ||
        fType === 'kitchen-cabinet' ||
        fType === 'wardrobe' ||
        fType === 'vanity'
      ) {
        joineryIds.push(obj.id);
      } else {
        furnitureIds.push(obj.id);
      }
    }
  }

  if (interiorCeilingAreaSqM > 0) {
    items.push({
      id: 'QTO-INT-CEIL',
      code: 'INT-CL-01',
      boqSection: '19. Interior Works',
      discipline: 'Interior',
      category: 'False Ceiling & Bulkheads',
      name: 'Acoustic Gypsum & Timber Soffit False Ceiling',
      floorId: 'fl-1',
      floorName: 'All Active Floors',
      location: 'Interior Rooms',
      materialId: 'plaster',
      materialSpec: '12.5mm MR/Acoustic Gypsum Board on GI framing',
      unit: 'm²',
      grossQuantity: interiorCeilingAreaSqM,
      deductionQuantity: 0,
      netQuantity: interiorCeilingAreaSqM,
      formula: 'Σ(Enclosed Room Ceiling Area)',
      ruleId: rules.flooring.id,
      standardReference: 'IS 1200 (Part XII) · False Ceilings',
      sourceElementIds: visibleRooms.map((r) => r.id),
      sourceLabel: `${visibleRooms.length} room ceilings`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  if (joineryIds.length > 0) {
    items.push({
      id: 'QTO-INT-JOIN',
      code: 'INT-JN-01',
      boqSection: '19. Interior Works',
      discipline: 'Interior',
      category: 'Custom Joinery, Cabinetry & Countertops',
      name: 'Bespoke Kitchen Islands, Wardrobes, Vanities & Millwork',
      floorId: 'fl-1',
      floorName: 'Interior Suites',
      location: 'Kitchen, Bedrooms & Baths',
      materialId: 'oak',
      materialSpec: 'Marine plywood carcass + white oak veneer + stone countertop',
      unit: 'Nos',
      grossQuantity: joineryIds.length,
      deductionQuantity: 0,
      netQuantity: joineryIds.length,
      formula: 'Count(BIM Joinery & Casework Objects)',
      ruleId: rules.glazing.id,
      standardReference: 'RICS NRM2 / IS 1200 (Part XXI) · Joinery',
      sourceElementIds: joineryIds,
      sourceLabel: `${joineryIds.length} BIM casework items`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  if (furnitureIds.length > 0) {
    items.push({
      id: 'QTO-INT-FURN',
      code: 'INT-FN-01',
      boqSection: '19. Interior Works',
      discipline: 'Interior',
      category: 'Loose Furniture & Interior Fixtures',
      name: 'Architectural Furniture, Seating & Statement Fixtures',
      floorId: 'fl-1',
      floorName: 'Interior Rooms',
      location: 'Living, Dining & Suites',
      materialId: 'oak',
      materialSpec: 'Custom studio furniture schedule',
      unit: 'Nos',
      grossQuantity: furnitureIds.length,
      deductionQuantity: 0,
      netQuantity: furnitureIds.length,
      formula: 'Count(BIM Interior Furniture Objects)',
      ruleId: rules.glazing.id,
      standardReference: 'Studio FF&E Schedule',
      sourceElementIds: furnitureIds,
      sourceLabel: `${furnitureIds.length} BIM furniture elements`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  return {
    interiorCeilingAreaSqM,
    cabinetryAndJoineryCount: joineryIds.length,
    furnitureAndFixtureCount: furnitureIds.length,
    totalInteriorPieces: joineryIds.length + furnitureIds.length,
    items,
  };
}
