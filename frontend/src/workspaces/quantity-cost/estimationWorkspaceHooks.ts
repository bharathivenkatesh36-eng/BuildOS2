import { useEffect, useMemo } from 'react';
import { useBuildingStore } from '../../cad/store';
import { useBuildOS } from '../../context/BuildOSContext';
import {
  buildBoqFromTakeoff,
  computeBudgetWarnings,
  computeCompleteProjectCostPlan,
  computeEstimateQuality,
  computeMaterialDemandForecast,
} from '../../engines/costing/costEngine';
import { computeEquipmentAllocations } from '../../engines/costing/equipmentCost';
import { computeLabourAllocations } from '../../engines/costing/labourCost';
import {
  findRegionalProfile,
  formatCurrencyValue,
  formatUnitRateValue,
  REGIONAL_COST_PROFILES,
} from '../../engines/costing/regionalAdjustment';
import { convertQuantityForDisplay } from '../../engines/quantity/measurementRules';
import {
  resolveSingleElementGeometry,
  runCompleteQuantityTakeoff,
} from '../../engines/quantity/quantityEngine';
import { useVersionControlStore } from '../../engines/version-control/vcStore';
import {
  createInitialProjectEstimationState,
  useEstimationStore,
} from '../../state/estimationStore';
import type { ElementClickEstimate } from '../../types/estimation';

export function useProjectEstimationData() {
  const { activeProject } = useBuildOS();
  const getActiveModel = useBuildingStore((s) => s.getActiveModel);
  useBuildingStore((s) => s.modelsByProject[s.activeProjectId]);
  const model = getActiveModel();

  const storedState = useEstimationStore((s) => s.byProject[activeProject.id]);
  const ensureProjectEstimation = useEstimationStore((s) => s.ensureProjectEstimation);
  const vcState = useVersionControlStore((s) => s.statesByProject[activeProject.id]);

  const builtUpAreaSqM = useMemo(() => {
    const roomsArea = model.rooms
      .filter((r) => r.visible)
      .reduce((acc, r) => acc + r.areaSqM, 0);
    return roomsArea > 0 ? roomsArea : Math.max(80, activeProject.areaSqFt * 0.092903);
  }, [model.rooms, activeProject.areaSqFt]);

  useEffect(() => {
    if (!storedState) {
      ensureProjectEstimation({
        projectId: activeProject.id,
        projectName: activeProject.name,
        location: activeProject.location,
        builtUpAreaSqM,
        floorsCount: model.floors.length,
      });
    }
  }, [
    storedState,
    ensureProjectEstimation,
    activeProject.id,
    activeProject.name,
    activeProject.location,
    builtUpAreaSqM,
    model.floors.length,
  ]);

  const estState = useMemo(
    () =>
      storedState ||
      createInitialProjectEstimationState({
        projectId: activeProject.id,
        projectName: activeProject.name,
        location: activeProject.location,
        builtUpAreaSqM,
        floorsCount: model.floors.length,
      }),
    [
      storedState,
      activeProject.id,
      activeProject.name,
      activeProject.location,
      builtUpAreaSqM,
      model.floors.length,
    ]
  );

  const regionalProfile = useMemo(
    () =>
      REGIONAL_COST_PROFILES.find((p) => p.id === estState.regionalProfileId) ||
      findRegionalProfile(
        estState.setup.country,
        estState.setup.state,
        estState.setup.city,
        estState.setup.rateSchedule
      ),
    [estState.regionalProfileId, estState.setup]
  );

  const takeoff = useMemo(() => {
    const raw = runCompleteQuantityTakeoff(model, {
      standard: estState.setup.measurementStandard,
      customRules: estState.customRules,
      siteInput: estState.siteInput,
      drawingSheets: estState.drawingSheets,
    });
    // Overlay persistent QS verification flags
    raw.allItems = raw.allItems.map((item) => ({
      ...item,
      verifiedByQS:
        estState.verifiedQuantityIds[item.id] !== undefined
          ? estState.verifiedQuantityIds[item.id]
          : item.verifiedByQS,
    }));
    return raw;
  }, [
    model,
    estState.setup.measurementStandard,
    estState.customRules,
    estState.siteInput,
    estState.drawingSheets,
    estState.verifiedQuantityIds,
  ]);

  const boqItems = useMemo(
    () =>
      buildBoqFromTakeoff(
        takeoff,
        estState.rateDb,
        estState.rateAnalyses,
        regionalProfile,
        estState.customBoqItems,
        estState.boqRateOverrides,
        estState.deletedBoqIds
      ),
    [
      takeoff,
      estState.rateDb,
      estState.rateAnalyses,
      regionalProfile,
      estState.customBoqItems,
      estState.boqRateOverrides,
      estState.deletedBoqIds,
    ]
  );

  const costPlan = useMemo(
    () =>
      computeCompleteProjectCostPlan(
        model,
        boqItems,
        estState.rateDb,
        estState.labourRates,
        estState.equipmentRates,
        regionalProfile,
        estState.costConfig,
        estState.setup
      ),
    [
      model,
      boqItems,
      estState.rateDb,
      estState.labourRates,
      estState.equipmentRates,
      regionalProfile,
      estState.costConfig,
      estState.setup,
    ]
  );

  const labourSummary = useMemo(
    () =>
      computeLabourAllocations(
        boqItems,
        estState.labourRates,
        regionalProfile.labourIndexFactor
      ),
    [boqItems, estState.labourRates, regionalProfile.labourIndexFactor]
  );

  const equipmentSummary = useMemo(
    () => computeEquipmentAllocations(boqItems, estState.equipmentRates),
    [boqItems, estState.equipmentRates]
  );

  const procurementRows = useMemo(
    () =>
      computeMaterialDemandForecast(
        boqItems,
        estState.wastageRules,
        estState.stockByBoqId,
        estState.setup.startDate
      ),
    [boqItems, estState.wastageRules, estState.stockByBoqId, estState.setup.startDate]
  );

  const quality = useMemo(
    () =>
      computeEstimateQuality(
        takeoff,
        boqItems,
        estState.rateDb,
        estState.drawingSheets.length,
        estState.setup
      ),
    [takeoff, boqItems, estState.rateDb, estState.drawingSheets.length, estState.setup]
  );

  const warnings = useMemo(
    () =>
      computeBudgetWarnings(
        costPlan,
        estState.setup,
        estState.actualExpenses,
        quality
      ),
    [costPlan, estState.setup, estState.actualExpenses, quality]
  );

  const formatMoney = (n: number, compact = false) =>
    formatCurrencyValue(n, estState.setup.currency, compact);

  const formatRate = (r: number | null) =>
    formatUnitRateValue(r, estState.setup.currency);

  const formatDisplayQty = (val: number, unit: string) =>
    convertQuantityForDisplay(val, unit, estState.setup.unitSystem);

  const resolveClickedElement = (elementId: string | null): ElementClickEstimate | null => {
    if (!elementId) return null;
    const geom = resolveSingleElementGeometry(
      model,
      elementId,
      estState.setup.measurementStandard
    );
    if (!geom) return null;
    const matchedBoq =
      boqItems.find((b) => b.sourceElementIds.includes(elementId)) ||
      boqItems.find((b) => b.itemCode.startsWith(geom.boqMatchCodePrefix));

    const unitRate = matchedBoq?.rate ?? null;
    const estimatedAmount =
      unitRate !== null ? Math.round(geom.measuredQuantity * unitRate * 100) / 100 : 0;

    return {
      elementId: geom.elementId,
      elementCode: geom.elementCode,
      elementName: geom.elementName,
      elementType: geom.elementType,
      discipline: geom.discipline,
      floorId: geom.floorId,
      floorName: geom.floorName,
      dimensionsText: geom.dimensionsText,
      materialId: geom.materialId,
      materialName: geom.materialName,
      measuredQuantity: geom.measuredQuantity,
      unit: geom.unit,
      formula: geom.formula,
      measurementSource: geom.measurementSource,
      standardReference: geom.standardReference,
      linkedBoqCode: matchedBoq?.itemCode,
      unitRate,
      rateSource: matchedBoq?.rateSource || 'Missing Rate',
      estimatedAmount,
      notes: geom.notes,
    };
  };

  return {
    activeProject,
    model,
    vcState,
    estState,
    regionalProfile,
    takeoff,
    boqItems,
    costPlan,
    labourSummary,
    equipmentSummary,
    procurementRows,
    quality,
    warnings,
    formatMoney,
    formatRate,
    formatDisplayQty,
    resolveClickedElement,
  };
}
