import type { CurrencyCode, RateScheduleId, RegionalCostProfile } from '../../types/estimation';
import { roundQty } from '../quantity/measurementRules';

export const REGIONAL_COST_PROFILES: RegionalCostProfile[] = [
  {
    id: 'IN-KA-BLR',
    country: 'India',
    state: 'Karnataka',
    city: 'Bengaluru',
    district: 'Bengaluru Urban',
    scheduleId: 'KPWD-SR-2024',
    scheduleEdition: 'Karnataka PWD Common Schedule of Rates 2024–25 (Bengaluru Zone)',
    effectiveDate: '2024-07-01',
    cpwdBuildingCostIndex: 118,
    materialIndexFactor: 1.04,
    labourIndexFactor: 1.18,
    transportLeadKm: 28,
    transportFactor: 1.03,
    siteAccessibilityFactor: 1.02,
    currency: 'INR',
    exchangeRateFromUsd: 84.5,
    sourceAttribution: 'KPWD SR 2024–25 & CPWD Building Cost Index (Base Delhi 100)',
  },
  {
    id: 'IN-KA-MYS',
    country: 'India',
    state: 'Karnataka',
    city: 'Mysuru',
    district: 'Mysuru',
    scheduleId: 'KPWD-SR-2024',
    scheduleEdition: 'Karnataka PWD Common Schedule of Rates 2024–25 (Mysuru Circle)',
    effectiveDate: '2024-07-01',
    cpwdBuildingCostIndex: 109,
    materialIndexFactor: 1.0,
    labourIndexFactor: 1.06,
    transportLeadKm: 22,
    transportFactor: 1.01,
    siteAccessibilityFactor: 1.0,
    currency: 'INR',
    exchangeRateFromUsd: 84.5,
    sourceAttribution: 'KPWD SR 2024–25 (Mysuru Zone)',
  },
  {
    id: 'IN-DL-DEL',
    country: 'India',
    state: 'Delhi NCR',
    city: 'New Delhi',
    district: 'Central Delhi',
    scheduleId: 'CPWD-DSR-2023',
    scheduleEdition: 'CPWD Delhi Schedule of Rates (DSR) 2023 Vol I & II',
    effectiveDate: '2023-10-01',
    cpwdBuildingCostIndex: 100,
    materialIndexFactor: 1.0,
    labourIndexFactor: 1.0,
    transportLeadKm: 18,
    transportFactor: 1.0,
    siteAccessibilityFactor: 1.02,
    currency: 'INR',
    exchangeRateFromUsd: 84.5,
    sourceAttribution: 'CPWD DSR 2023 & Analysis of Rates 2023 (Base 100)',
  },
  {
    id: 'IN-MH-MUM',
    country: 'India',
    state: 'Maharashtra',
    city: 'Mumbai',
    district: 'Mumbai Suburban',
    scheduleId: 'STATE-PWD-SOR',
    scheduleEdition: 'Maharashtra PWD SSR 2024–25 (Mumbai Division)',
    effectiveDate: '2024-06-01',
    cpwdBuildingCostIndex: 124,
    materialIndexFactor: 1.08,
    labourIndexFactor: 1.22,
    transportLeadKm: 35,
    transportFactor: 1.06,
    siteAccessibilityFactor: 1.05,
    currency: 'INR',
    exchangeRateFromUsd: 84.5,
    sourceAttribution: 'MH PWD SSR 2024–25 & CPWD BCI 124',
  },
  {
    id: 'US-AZ-SCO',
    country: 'United States',
    state: 'Arizona',
    city: 'Scottsdale',
    district: 'Maricopa County',
    scheduleId: 'RSMEANS-LOCAL',
    scheduleEdition: 'US Southwest Architectural & Commercial Cost Baseline 2025',
    effectiveDate: '2025-01-01',
    cpwdBuildingCostIndex: 96,
    materialIndexFactor: 1.02,
    labourIndexFactor: 1.0,
    transportLeadKm: 24,
    transportFactor: 1.02,
    siteAccessibilityFactor: 1.0,
    currency: 'USD',
    exchangeRateFromUsd: 1,
    sourceAttribution: 'Arizona Regional City Cost Baseline (Scottsdale / Maricopa)',
  },
  {
    id: 'CH-ZH-ZUR',
    country: 'Switzerland',
    state: 'Zurich',
    city: 'Zurich',
    district: 'Zurich City',
    scheduleId: 'PROJECT-CUSTOM',
    scheduleEdition: 'Swiss BKP / NPK Construction Baseline 2025',
    effectiveDate: '2025-01-01',
    cpwdBuildingCostIndex: 132,
    materialIndexFactor: 1.18,
    labourIndexFactor: 1.38,
    transportLeadKm: 15,
    transportFactor: 1.03,
    siteAccessibilityFactor: 1.04,
    currency: 'CHF',
    exchangeRateFromUsd: 0.88,
    sourceAttribution: 'Swiss NPK Regional Cost Benchmark',
  },
];

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  CHF: 'CHF ',
  AED: 'AED ',
};

export function formatCurrencyValue(
  amount: number,
  currency: CurrencyCode,
  compact = false
): string {
  const sym = CURRENCY_SYMBOLS[currency] || '$';
  if (!Number.isFinite(amount)) return `${sym}0`;

  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (compact && currency === 'INR') {
    if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
    if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  } else if (compact) {
    if (abs >= 1e6) return `${sign}${sym}${(abs / 1e6).toFixed(2)}M`;
    if (abs >= 1e3) return `${sign}${sym}${(abs / 1e3).toFixed(1)}k`;
  }

  if (currency === 'INR') {
    return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
  }
  return `${sign}${sym}${Math.round(abs).toLocaleString('en-US')}`;
}

export function formatUnitRateValue(rate: number | null, currency: CurrencyCode): string {
  if (rate === null || !Number.isFinite(rate)) return 'Rate Pending';
  const sym = CURRENCY_SYMBOLS[currency] || '$';
  if (currency === 'INR') {
    return `${sym}${rate.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  }
  return `${sym}${rate.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export function findRegionalProfile(
  country: string,
  state: string,
  city: string,
  scheduleId?: RateScheduleId
): RegionalCostProfile {
  const exact = REGIONAL_COST_PROFILES.find(
    (p) =>
      p.country.toLowerCase() === country.toLowerCase() &&
      p.city.toLowerCase() === city.toLowerCase()
  );
  if (exact) return exact;

  const byState = REGIONAL_COST_PROFILES.find(
    (p) => p.state.toLowerCase() === state.toLowerCase()
  );
  if (byState) return byState;

  if (scheduleId) {
    const bySchedule = REGIONAL_COST_PROFILES.find((p) => p.scheduleId === scheduleId);
    if (bySchedule) return bySchedule;
  }
  return REGIONAL_COST_PROFILES[0];
}

/**
 * Computes transparent regional composite multiplier relative to schedule baseline (1.00 = baseline).
 * Does not blindly mix Delhi rates into Bengaluru without showing exact CPWD/KPWD index split.
 */
export function computeRegionalAdjustmentFactor(profile: RegionalCostProfile): {
  compositeFactor: number;
  materialShareFactor: number;
  labourShareFactor: number;
  logisticsFactor: number;
} {
  const materialShareFactor = roundQty(profile.materialIndexFactor, 3);
  const labourShareFactor = roundQty(profile.labourIndexFactor, 3);
  const logisticsFactor = roundQty(
    profile.transportFactor * profile.siteAccessibilityFactor,
    3
  );
  // Weighted 62% material, 28% labour, 10% transport/site accessibility
  const compositeFactor = roundQty(
    (0.62 * materialShareFactor + 0.28 * labourShareFactor) * (0.9 + 0.1 * logisticsFactor),
    3
  );
  return {
    compositeFactor,
    materialShareFactor,
    labourShareFactor,
    logisticsFactor,
  };
}
