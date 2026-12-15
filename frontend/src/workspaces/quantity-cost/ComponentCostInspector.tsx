import React from 'react';
import type { CurrencyCode, ElementClickEstimate, UnitSystemId } from '../../types/estimation';
import { convertQuantityForDisplay } from '../../engines/quantity/measurementRules';
import { formatCurrencyValue, formatUnitRateValue } from '../../engines/costing/regionalAdjustment';

interface ComponentCostInspectorProps {
  estimate: ElementClickEstimate | null;
  currency: CurrencyCode;
  unitSystem: UnitSystemId;
  onFocusIn3D?: (elementId: string) => void;
  onJumpToBoq?: (boqCode?: string) => void;
  onClose?: () => void;
}

export const ComponentCostInspector: React.FC<ComponentCostInspectorProps> = ({
  estimate,
  currency,
  unitSystem,
  onFocusIn3D,
  onJumpToBoq,
  onClose,
}) => {
  if (!estimate) {
    return (
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-sm uppercase text-bronze-40">
            Click-to-Estimate 3D Inspector
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-light-outline hover:text-light-on-surface cursor-pointer"
              aria-label="Close inspector"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          )}
        </div>
        <p className="font-body text-body-sm text-light-outline">
          Click any wall, beam, column, slab, footing, pipe, duct, door, or window in the 3D building model to inspect its measured dimensions, quantity formula, material specification, unit rate, and live estimated cost.
        </p>
      </div>
    );
  }

  const displayQty = convertQuantityForDisplay(
    estimate.measuredQuantity,
    estimate.unit,
    unitSystem
  );

  return (
    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
      <div className="flex items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
        <div>
          <span className="font-mono text-mono-sm text-bronze-40 block">
            {estimate.elementCode} · {estimate.discipline.toUpperCase()}
          </span>
          <h3 className="font-headline text-title-lg text-light-on-surface leading-tight">
            {estimate.elementName}
          </h3>
          <span className="font-body text-body-sm text-light-outline">
            {estimate.elementType} · {estimate.floorName}
          </span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-light-outline hover:text-light-on-surface cursor-pointer"
            aria-label="Close inspector"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        )}
      </div>

      {/* Cost & Quantity Headline */}
      <div className="grid grid-cols-2 gap-gutter-sm bg-ivory-95 border border-muted-bronze rounded-xs p-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Measured Quantity
          </span>
          <span className="font-mono text-title-md text-light-on-surface tabular-nums">
            {displayQty.value.toLocaleString()} {displayQty.unit}
          </span>
        </div>
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Estimated Cost
          </span>
          <span className="font-mono text-title-md text-deep-navy tabular-nums font-medium">
            {estimate.unitRate !== null
              ? formatCurrencyValue(estimate.estimatedAmount, currency)
              : 'Rate Pending'}
          </span>
        </div>
      </div>

      {/* QS Traceability Breakdown */}
      <dl className="flex flex-col gap-gutter-xs font-body text-body-sm">
        <div className="flex justify-between gap-2 py-1 border-b border-light-outline-variant">
          <dt className="text-light-outline">Dimensions</dt>
          <dd className="font-mono text-mono-sm text-right tabular-nums">
            {estimate.dimensionsText}
          </dd>
        </div>
        <div className="flex justify-between gap-2 py-1 border-b border-light-outline-variant">
          <dt className="text-light-outline">Material Spec</dt>
          <dd className="text-right text-light-on-surface">{estimate.materialName}</dd>
        </div>
        <div className="flex justify-between gap-2 py-1 border-b border-light-outline-variant">
          <dt className="text-light-outline">Unit Rate</dt>
          <dd
            className={`font-mono text-mono-sm text-right tabular-nums ${
              estimate.unitRate === null ? 'text-error' : 'text-light-on-surface'
            }`}
          >
            {formatUnitRateValue(estimate.unitRate, currency)} / {estimate.unit}
          </dd>
        </div>
        <div className="flex justify-between gap-2 py-1 border-b border-light-outline-variant">
          <dt className="text-light-outline">Rate Source</dt>
          <dd className="font-mono text-mono-sm text-right text-bronze-40">
            {estimate.rateSource}
          </dd>
        </div>
        <div className="flex justify-between gap-2 py-1 border-b border-light-outline-variant">
          <dt className="text-light-outline">Confidence</dt>
          <dd className="font-mono text-mono-sm text-right text-success">
            {estimate.measurementSource}
          </dd>
        </div>
        <div className="flex justify-between gap-2 py-1 border-b border-light-outline-variant">
          <dt className="text-light-outline">Standard</dt>
          <dd className="font-mono text-mono-sm text-right text-light-outline">
            {estimate.standardReference}
          </dd>
        </div>
      </dl>

      <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xs p-gutter-xs">
        <span className="font-label text-label-sm uppercase text-light-outline block">
          Measurement Formula
        </span>
        <span className="font-mono text-mono-sm text-light-on-surface break-words">
          {estimate.formula}
        </span>
      </div>

      <div className="flex flex-wrap gap-gutter-xs pt-gutter-xs">
        {onFocusIn3D && (
          <button
            type="button"
            onClick={() => onFocusIn3D(estimate.elementId)}
            className="flex-1 inline-flex items-center justify-center gap-1 px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[14px]">center_focus_strong</span>
            <span>Focus in 3D</span>
          </button>
        )}
        {onJumpToBoq && (
          <button
            type="button"
            onClick={() => onJumpToBoq(estimate.linkedBoqCode)}
            className="flex-1 inline-flex items-center justify-center gap-1 px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary text-light-on-surface rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[14px]">receipt_long</span>
            <span>Open BOQ Item</span>
          </button>
        )}
      </div>
    </div>
  );
};
