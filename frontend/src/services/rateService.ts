import {
  compareSupplierQuotations,
  createSeedMaterialRateDatabase,
  createSeedSupplierQuotations,
} from '../engines/costing/materialCost';
import type {
  CurrencyCode,
  MaterialRateRecord,
  RateScheduleId,
  SupplierQuotation,
} from '../types/estimation';

export interface IRateService {
  loadRateDatabase(
    projectId: string,
    currency: CurrencyCode,
    location: string,
    scheduleId: RateScheduleId
  ): Promise<MaterialRateRecord[]>;
  saveRateDatabase(projectId: string, rates: MaterialRateRecord[]): Promise<void>;
  loadSupplierQuotations(projectId: string, currency: CurrencyCode): Promise<SupplierQuotation[]>;
  compareQuotations: typeof compareSupplierQuotations;
}

const RATE_STORAGE_PREFIX = 'buildos_rates_v1_';

export const localRateService: IRateService = {
  async loadRateDatabase(projectId, currency, location, scheduleId) {
    try {
      const raw = localStorage.getItem(`${RATE_STORAGE_PREFIX}${projectId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as MaterialRateRecord[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return createSeedMaterialRateDatabase(currency, location, scheduleId);
  },
  async saveRateDatabase(projectId, rates) {
    try {
      localStorage.setItem(`${RATE_STORAGE_PREFIX}${projectId}`, JSON.stringify(rates));
    } catch {
      // Ignore quota errors
    }
  },
  async loadSupplierQuotations(_projectId, currency) {
    return createSeedSupplierQuotations(currency);
  },
  compareQuotations: compareSupplierQuotations,
};
