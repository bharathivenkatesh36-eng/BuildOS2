import type { CostPlanConfig, CurrencyCode } from '../../types/estimation';
import { roundQty } from '../quantity/measurementRules';

export interface TaxCalculationResult {
  taxableBase: number;
  taxPct: number;
  grossTaxAmount: number;
  recoverableInputCreditPct: number;
  recoverableTaxCredit: number;
  netProjectTaxCost: number;
  treatmentLabel: string;
}

export function calculateProjectTaxes(
  taxableBase: number,
  config: CostPlanConfig,
  currency: CurrencyCode
): TaxCalculationResult {
  const safeBase = Math.max(0, taxableBase);
  const taxPct = Math.max(0, config.taxPct);
  const creditPct = Math.max(0, Math.min(100, config.taxRecoverableInputCreditPct));

  const grossTaxAmount = roundQty(safeBase * (taxPct / 100), 2);
  const recoverableTaxCredit = roundQty(grossTaxAmount * (creditPct / 100), 2);
  const netProjectTaxCost = roundQty(Math.max(0, grossTaxAmount - recoverableTaxCredit), 2);

  const treatmentLabel =
    currency === 'INR'
      ? `Works Contract / Construction GST (${taxPct}% gross, ${creditPct}% Input Tax Credit offset)`
      : `Regional Construction Tax / VAT (${taxPct}% gross, ${creditPct}% recoverable)`;

  return {
    taxableBase: roundQty(safeBase, 2),
    taxPct,
    grossTaxAmount,
    recoverableInputCreditPct: creditPct,
    recoverableTaxCredit,
    netProjectTaxCost,
    treatmentLabel,
  };
}
