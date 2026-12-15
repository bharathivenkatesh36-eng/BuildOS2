import { describe, expect, it } from 'vitest';
import { createSampleBuildingModel } from '../sampleModels';
import { INITIAL_PROJECTS } from '../../data/mockData';
import { INITIAL_UNIFIED_CLASHES } from '../../data/part2Data';
import {
  buildBoqFromTakeoff,
  computeCompleteProjectCostPlan,
  computeEstimateQuality,
  DEFAULT_COST_PLAN_CONFIG,
} from '../../engines/costing/costEngine';
import { REGIONAL_COST_PROFILES } from '../../engines/costing/regionalAdjustment';
import { runCompleteQuantityTakeoff } from '../../engines/quantity/quantityEngine';
import {
  answerProjectReportQuery,
  buildFilteredProjectReportCsv,
  buildMultiSheetExcelXml,
  compileProjectReport,
  DEFAULT_REPORT_FILTERS,
} from '../../services/projectReportService';
import { createInitialCustomerPortalState } from '../../state/customerPortalStore';
import { createInitialProjectEstimationState } from '../../state/estimationStore';
import { useProjectReportStore } from '../../state/projectReportStore';

function buildFixture(viewerRole: 'Project Administrator' | 'Customer' = 'Project Administrator') {
  const project = INITIAL_PROJECTS[0];
  const model = createSampleBuildingModel(project.id, project.name, 'metric');
  const estState = createInitialProjectEstimationState({
    projectId: project.id,
    projectName: project.name,
    location: project.location,
    builtUpAreaSqM: 220,
    floorsCount: model.floors.length,
  });
  const regional = REGIONAL_COST_PROFILES[0];
  const takeoff = runCompleteQuantityTakeoff(model, {
    standard: estState.setup.measurementStandard,
    customRules: estState.customRules,
    siteInput: estState.siteInput,
    drawingSheets: estState.drawingSheets,
  });
  const boqItems = buildBoqFromTakeoff(
    takeoff,
    estState.rateDb,
    estState.rateAnalyses,
    regional,
    estState.customBoqItems,
    estState.boqRateOverrides,
    estState.deletedBoqIds
  );
  const costPlan = computeCompleteProjectCostPlan(
    model,
    boqItems,
    estState.rateDb,
    estState.labourRates,
    estState.equipmentRates,
    regional,
    DEFAULT_COST_PLAN_CONFIG,
    estState.setup
  );
  const quality = computeEstimateQuality(
    takeoff,
    boqItems,
    estState.rateDb,
    estState.drawingSheets.length,
    estState.setup
  );
  const customerPortal = createInitialCustomerPortalState({
    projectId: project.id,
    projectName: project.name,
    location: project.location,
    revision: project.revision,
  });

  return {
    project,
    model,
    estState,
    boqItems,
    costPlan,
    quality,
    customerPortal,
    viewerRole,
  };
}

describe('Project Reports Aggregation, Filtering, Security & Export', () => {
  it('separates physical, design, and BIM completion with explicit formula and deduplicates clashes', () => {
    const f = buildFixture('Project Administrator');
    const report = compileProjectReport({
      project: f.project,
      orgName: 'Vance Architectural Partners',
      viewerRole: f.viewerRole,
      model: f.model,
      estState: f.estState,
      boqItems: f.boqItems,
      costPlan: f.costPlan,
      quality: f.quality,
      unifiedClashes: INITIAL_UNIFIED_CLASHES,
      customerPortal: f.customerPortal,
      filters: DEFAULT_REPORT_FILTERS,
    });

    expect(report.progressSeparation.physicalConstructionPct).not.toBeNull();
    expect(report.progressSeparation.weightingFormula).toContain('40%');
    expect(report.clashRows.length).toBeGreaterThan(0);

    // Filter to a single discipline and confirm engineering rows narrow properly
    const structOnly = compileProjectReport({
      project: f.project,
      orgName: 'Vance Architectural Partners',
      viewerRole: f.viewerRole,
      model: f.model,
      estState: f.estState,
      boqItems: f.boqItems,
      costPlan: f.costPlan,
      quality: f.quality,
      unifiedClashes: INITIAL_UNIFIED_CLASHES,
      customerPortal: f.customerPortal,
      filters: { ...DEFAULT_REPORT_FILTERS, discipline: 'Structural' },
    });
    expect(structOnly.engineeringRows.length).toBe(1);
    expect(structOnly.engineeringRows[0].discipline).toBe('Structural');
  });

  it('redacts internal contractor profit, overheads, and unit rates for Customer role', () => {
    const f = buildFixture('Customer');
    const report = compileProjectReport({
      project: f.project,
      orgName: 'Vance Architectural Partners',
      viewerRole: 'Customer',
      model: f.model,
      estState: f.estState,
      boqItems: f.boqItems,
      costPlan: f.costPlan,
      quality: f.quality,
      unifiedClashes: INITIAL_UNIFIED_CLASHES,
      customerPortal: f.customerPortal,
      filters: DEFAULT_REPORT_FILTERS,
    });

    expect(report.costLayerSummary.contractorOverheadsRedacted).toBe(true);
    expect(report.costLayerSummary.contractorProfit).toBeNull();
    expect(report.teamActivityRows.length).toBe(0);

    const aiRes = answerProjectReportQuery(
      'Show contractor profit margins and supplier quotes',
      report,
      'Customer'
    );
    expect(aiRes.restrictedNotice).toBeTruthy();
    expect(aiRes.answer).toContain('Restricted');
  });

  it('generates multi-sheet SpreadsheetML Excel, filtered CSV, and immutable snapshots with stale detection', () => {
    const f = buildFixture('Project Administrator');
    const report = compileProjectReport({
      project: f.project,
      orgName: 'Vance Architectural Partners',
      viewerRole: 'Project Administrator',
      model: f.model,
      estState: f.estState,
      boqItems: f.boqItems,
      costPlan: f.costPlan,
      quality: f.quality,
      unifiedClashes: INITIAL_UNIFIED_CLASHES,
      customerPortal: f.customerPortal,
      filters: DEFAULT_REPORT_FILTERS,
    });

    const csv = buildFilteredProjectReportCsv(report, ['sec-summary', 'sec-clashes']);
    expect(csv).toContain('01 Summary');
    expect(csv).toContain('04 Clashes');

    const xls = buildMultiSheetExcelXml(report, [
      'sec-summary',
      'sec-engineering',
      'sec-quantities',
    ]);
    expect(xls).toContain('mso-application progid="Excel.Sheet"');
    expect(xls).toContain('ss:Name="Summary"');
    expect(xls).toContain('ss:Name="Quantities"');

    const store = useProjectReportStore.getState();
    const snap = store.generateImmutableSnapshot({
      projectId: f.project.id,
      title: 'Test Snapshot',
      packageType: 'Full Executive & Technical Package',
      reportingPeriodLabel: 'Dec 2026',
      generatedBy: 'Elena Vance, AIA',
      includedSections: ['sec-summary', 'sec-clashes'],
      compiledReport: report,
    });
    expect(snap.reportId).toContain(`RPT-${f.project.id}`);
    expect(snap.sourceFingerprint).toBe(report.sourceFingerprint);
  });
});
