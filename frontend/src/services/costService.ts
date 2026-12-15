import type { ActualExpenseRecord, CompleteProjectCostPlan, ProjectEstimationSetup } from '../types/estimation';

export interface PersistedEstimationBundle {
  setup: ProjectEstimationSetup;
  actuals: ActualExpenseRecord[];
  savedAt: string;
}

export interface ICostService {
  saveProjectEstimation(projectId: string, bundle: PersistedEstimationBundle): Promise<void>;
  loadProjectEstimation(projectId: string): Promise<PersistedEstimationBundle | null>;
  summarizeCostVariance(costPlan: CompleteProjectCostPlan, actuals: ActualExpenseRecord[], budget: number): {
    committedTotal: number;
    paidTotal: number;
    remainingBudget: number;
    forecastFinalCost: number;
    budgetVariance: number;
  };
}

export const localCostService: ICostService = {
  async saveProjectEstimation(projectId, bundle) {
    try {
      localStorage.setItem(`buildos_est_bundle_${projectId}`, JSON.stringify(bundle));
    } catch {
      // Ignore quota errors
    }
  },
  async loadProjectEstimation(projectId) {
    try {
      const raw = localStorage.getItem(`buildos_est_bundle_${projectId}`);
      return raw ? (JSON.parse(raw) as PersistedEstimationBundle) : null;
    } catch {
      return null;
    }
  },
  summarizeCostVariance(costPlan, actuals, budget) {
    const committedTotal = actuals.reduce((a, e) => a + e.committedAmount, 0);
    const paidTotal = actuals.reduce((a, e) => a + e.paidAmount, 0);
    const remainingBudget = Math.round((budget - committedTotal) * 100) / 100;
    const totalPriceVar = actuals.reduce((a, e) => a + e.materialPriceVariance + e.labourVariance, 0);
    const forecastFinalCost = Math.round((costPlan.totalDevelopmentCost + totalPriceVar) * 100) / 100;
    const budgetVariance = Math.round((budget - forecastFinalCost) * 100) / 100;
    return {
      committedTotal: Math.round(committedTotal * 100) / 100,
      paidTotal: Math.round(paidTotal * 100) / 100,
      remainingBudget,
      forecastFinalCost,
      budgetVariance,
    };
  },
};
