import type { CanonicalBuildingModel } from '../cad/types';
import { runCompleteQuantityTakeoff, type UnifiedQuantityTakeoffResult } from '../engines/quantity/quantityEngine';
import type {
  DrawingTakeoffSheet,
  MeasurementRuleDefinition,
  MeasurementStandardId,
  SiteLandscapeInput,
} from '../types/estimation';

export interface IQuantityService {
  extractTakeoff(
    model: CanonicalBuildingModel,
    options?: {
      standard?: MeasurementStandardId;
      customRules?: Partial<Record<string, Partial<MeasurementRuleDefinition>>>;
      siteInput?: SiteLandscapeInput;
      drawingSheets?: DrawingTakeoffSheet[];
    }
  ): Promise<UnifiedQuantityTakeoffResult>;
}

export const localQuantityService: IQuantityService = {
  async extractTakeoff(model, options) {
    return runCompleteQuantityTakeoff(model, options);
  },
};
