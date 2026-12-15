import React, { useMemo, useState } from 'react';
import { compareSupplierQuotations, isRateExpired } from '../../engines/costing/materialCost';
import { useEstimationStore } from '../../state/estimationStore';
import type { MaterialCategory, MaterialRateRecord, SupplierQuotation } from '../../types/estimation';
import { useProjectEstimationData } from './estimationWorkspaceHooks';

type RateSubView = 'analysis' | 'database' | 'quotations';

const CATEGORIES: Array<'All' | MaterialCategory> = [
  'All',
  'Cement',
  'Steel',
  'Sand',
  'Aggregate',
  'Concrete',
  'Bricks',
  'Blocks',
  'Timber',
  'Glass',
  'Aluminium',
  'Tiles',
  'Flooring',
  'Paint',
  'Waterproofing',
  'Electrical materials',
  'Plumbing materials',
  'HVAC materials',
  'Finishing materials',
];

export const RateAnalysis: React.FC = () => {
  const { activeProject, estState, formatMoney, formatRate } = useProjectEstimationData();

  const updateRateAnalysisMode = useEstimationStore((s) => s.updateRateAnalysisMode);
  const updateRateAnalysisMargins = useEstimationStore((s) => s.updateRateAnalysisMargins);
  const updateRateAnalysisResource = useEstimationStore((s) => s.updateRateAnalysisResource);
  const upsertMaterialRate = useEstimationStore((s) => s.upsertMaterialRate);
  const addSupplierQuotation = useEstimationStore((s) => s.addSupplierQuotation);
  const applyQuotationRatesToDatabase = useEstimationStore((s) => s.applyQuotationRatesToDatabase);

  const [subView, setSubView] = useState<RateSubView>('analysis');
  const [selectedRaId, setSelectedRaId] = useState<string>(estState.rateAnalyses[0]?.id || '');
  const [catFilter, setCatFilter] = useState<'All' | MaterialCategory>('All');
  const [searchDb, setSearchDb] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  // Add Material Rate form state
  const [showNewRate, setShowNewRate] = useState(false);
  const [newMatName, setNewMatName] = useState('');
  const [newMatCat, setNewMatCat] = useState<MaterialCategory>('Concrete');
  const [newMatUnit, setNewMatUnit] = useState('m³');
  const [newMatRate, setNewMatRate] = useState('');
  const [newMatSupplier, setNewMatSupplier] = useState('');

  // Add Supplier Quote form state
  const [showNewQuote, setShowNewQuote] = useState(false);
  const [qSupplier, setQSupplier] = useState('');
  const [qValidUntil, setQValidUntil] = useState('2027-03-31');
  const [qDeliveryDays, setQDeliveryDays] = useState('5');
  const [qFreight, setQFreight] = useState('0');
  const [qRmcRate, setQRmcRate] = useState('6150');
  const [qSteelRate, setQSteelRate] = useState('70');
  const [qFloorRate, setQFloorRate] = useState('3250');

  const activeRa = useMemo(
    () =>
      estState.rateAnalyses.find((r) => r.id === selectedRaId) || estState.rateAnalyses[0],
    [estState.rateAnalyses, selectedRaId]
  );

  const filteredRates = useMemo(() => {
    const q = searchDb.toLowerCase().trim();
    return estState.rateDb.filter((r) => {
      if (catFilter !== 'All' && r.category !== catFilter) return false;
      if (!q) return true;
      return (
        r.materialCode.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.supplier.toLowerCase().includes(q)
      );
    });
  }, [estState.rateDb, catFilter, searchDb]);

  const quoteComparison = useMemo(
    () => compareSupplierQuotations(estState.supplierQuotations, estState.setup.estimateDate),
    [estState.supplierQuotations, estState.setup.estimateDate]
  );

  function handleSaveNewMaterial(e: React.FormEvent) {
    e.preventDefault();
    if (!newMatName.trim()) return;
    const rateVal = newMatRate.trim() === '' ? null : Math.max(0, parseFloat(newMatRate) || 0);
    const rec: MaterialRateRecord = {
      id: `MAT-USR-${Date.now().toString().slice(-4)}`,
      materialCode: `MAT-USR-${estState.rateDb.length + 1}`,
      name: newMatName.trim(),
      category: newMatCat,
      specification: 'User Entered Specification',
      brandOrGrade: 'Project Specified',
      unit: newMatUnit.trim() || 'Nos',
      unitRate: rateVal,
      currency: estState.setup.currency,
      supplier: newMatSupplier.trim() || 'Direct Market Quote',
      location: `${estState.setup.city}, ${estState.setup.state}`,
      source: rateVal === null ? 'Missing Rate' : 'Market Entry',
      effectiveDate: estState.setup.estimateDate,
      lastUpdatedDate: estState.setup.estimateDate,
      taxIncluded: false,
      deliveryIncluded: true,
      validUntil: '2027-06-30',
      isCompositeRate: false,
    };
    upsertMaterialRate(activeProject.id, rec);
    setShowNewRate(false);
    setNewMatName('');
    setNotice(`Added material rate record ${rec.materialCode}.`);
  }

  function handleAddQuote(e: React.FormEvent) {
    e.preventDefault();
    if (!qSupplier.trim()) return;
    const quote: SupplierQuotation = {
      id: `QT-${Date.now().toString().slice(-4)}`,
      supplierName: qSupplier.trim(),
      quoteNumber: `Q-${Date.now().toString().slice(-5)}`,
      quoteDate: estState.setup.estimateDate,
      validUntil: qValidUntil,
      currency: estState.setup.currency,
      deliveryDays: Math.max(1, parseInt(qDeliveryDays, 10) || 5),
      freightCost: Math.max(0, parseFloat(qFreight) || 0),
      taxRatePct: 18,
      taxIncludedInUnitRates: false,
      exclusions: ['Crane unloading above ground slab'],
      paymentTerms: '30 Days Net',
      items: [
        {
          materialCode: 'MAT-CONC-01',
          materialName: 'Ready-Mix Concrete M30 Pumpable',
          unit: 'm³',
          quotedUnitRate: Math.max(0, parseFloat(qRmcRate) || 0),
          brandOrGrade: 'M30 Certified RMC',
          specCompliant: true,
        },
        {
          materialCode: 'MAT-STL-01',
          materialName: 'Fe500D HYSD TMT Reinforcement Steel',
          unit: 'kg',
          quotedUnitRate: Math.max(0, parseFloat(qSteelRate) || 0),
          brandOrGrade: 'Fe500D Primary Mill',
          specCompliant: true,
        },
        {
          materialCode: 'MAT-FLR-01',
          materialName: 'Honed Travertine / Vitrified Stone Flooring',
          unit: 'm²',
          quotedUnitRate: Math.max(0, parseFloat(qFloorRate) || 0),
          brandOrGrade: '20mm Honed Grade-A',
          specCompliant: true,
        },
      ],
    };
    addSupplierQuotation(activeProject.id, quote);
    setShowNewQuote(false);
    setQSupplier('');
    setNotice(`Added supplier quotation ${quote.quoteNumber} from ${quote.supplierName}.`);
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Sub-view Bar */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap gap-1">
          {(
            [
              { id: 'analysis', label: `Rate Analysis Engine (${estState.rateAnalyses.length})` },
              { id: 'database', label: `Material Rate Database (${estState.rateDb.length})` },
              { id: 'quotations', label: `Supplier Quotation Intelligence (${estState.supplierQuotations.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubView(t.id)}
              className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer border ${
                subView === t.id
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:border-light-secondary'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <span className="font-mono text-mono-sm text-bronze-40">
          Schedule: {estState.setup.rateSchedule} · {estState.setup.currency}
        </span>
      </div>

      {notice && (
        <div className="px-gutter-sm py-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs font-body text-body-sm text-deep-navy">
          {notice}
        </div>
      )}

      {/* 1. Rate Analysis Breakdown */}
      {subView === 'analysis' && activeRa && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
          <div className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-outline">
              Work Item Rate Sheets
            </span>
            {estState.rateAnalyses.map((ra) => (
              <button
                key={ra.id}
                type="button"
                onClick={() => setSelectedRaId(ra.id)}
                className={`w-full text-left p-gutter-sm rounded-xs border cursor-pointer ${
                  ra.id === activeRa.id
                    ? 'bg-ivory-95 border-muted-bronze'
                    : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary'
                }`}
              >
                <div className="flex justify-between font-mono text-mono-sm text-bronze-40">
                  <span>{ra.boqCode}</span>
                  <span>{formatMoney(ra.finalUnitRate)} / {ra.boqUnit}</span>
                </div>
                <div className="font-body text-body-sm text-light-on-surface font-medium">
                  {ra.workItemName}
                </div>
                <div className="font-mono text-[11px] text-light-outline">
                  Mode: {ra.mode === 'composite-schedule' ? 'Composite Schedule' : 'Resource Build-up'}
                </div>
              </button>
            ))}
          </div>

          <div className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-mono text-mono-sm text-bronze-40">
                  {activeRa.boqCode} · {activeRa.scheduleRateSource}
                </span>
                <h3 className="font-headline text-title-lg text-light-on-surface">
                  {activeRa.workItemName} (per {activeRa.boqUnit})
                </h3>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    updateRateAnalysisMode(activeProject.id, activeRa.id, 'resource-buildup')
                  }
                  className={`px-gutter-sm py-1 rounded-xs font-label text-label-sm uppercase cursor-pointer border ${
                    activeRa.mode === 'resource-buildup'
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low border-light-outline-variant'
                  }`}
                >
                  Resource Build-up
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateRateAnalysisMode(activeProject.id, activeRa.id, 'composite-schedule')
                  }
                  className={`px-gutter-sm py-1 rounded-xs font-label text-label-sm uppercase cursor-pointer border ${
                    activeRa.mode === 'composite-schedule'
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low border-light-outline-variant'
                  }`}
                >
                  Composite Schedule
                </button>
              </div>
            </div>

            <div className="p-gutter-sm bg-ivory-95 border border-muted-bronze rounded-xs font-body text-body-sm text-bronze-30">
              Double-Count Guard: {activeRa.doubleCountGuardNote}
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse font-body text-body-sm">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th className="px-2 py-2 font-label text-label-sm uppercase">Type</th>
                    <th className="px-2 py-2 font-label text-label-sm uppercase">Resource</th>
                    <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Net Coeff</th>
                    <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Wastage %</th>
                    <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Gross Coeff</th>
                    <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Unit Rate</th>
                    <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Cost / {activeRa.boqUnit}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {activeRa.resources.map((res) => (
                    <tr key={res.id}>
                      <td className="px-2 py-2 font-mono text-mono-sm text-bronze-40">
                        {res.resourceType}
                      </td>
                      <td className="px-2 py-2">
                        <div>{res.name}</div>
                        <div className="text-[11px] text-light-outline">{res.sourceRef}</div>
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          disabled={activeRa.mode === 'composite-schedule'}
                          value={res.netCoefficient}
                          onChange={(e) =>
                            updateRateAnalysisResource(activeProject.id, activeRa.id, res.id, {
                              netCoefficient: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-20 text-right px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums disabled:opacity-50"
                        />
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          disabled={activeRa.mode === 'composite-schedule'}
                          value={res.wastagePct}
                          onChange={(e) =>
                            updateRateAnalysisResource(activeProject.id, activeRa.id, res.id, {
                              wastagePct: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-16 text-right px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums disabled:opacity-50"
                        />
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                        {res.grossCoefficient} {res.unit}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          step="1"
                          min={0}
                          disabled={activeRa.mode === 'composite-schedule'}
                          value={res.unitRate}
                          onChange={(e) =>
                            updateRateAnalysisResource(activeProject.id, activeRa.id, res.id, {
                              unitRate: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-24 text-right px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums disabled:opacity-50"
                        />
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums font-medium">
                        {formatMoney(res.costPerBoqUnit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant font-body text-body-sm">
              <div>
                <span className="text-light-outline block">Direct Cost</span>
                <span className="font-mono text-title-sm tabular-nums">
                  {formatMoney(activeRa.directUnitCost)}
                </span>
              </div>
              <label>
                <span className="text-light-outline block">Overheads (%)</span>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  disabled={activeRa.mode === 'composite-schedule'}
                  value={activeRa.overheadsPct}
                  onChange={(e) =>
                    updateRateAnalysisMargins(
                      activeProject.id,
                      activeRa.id,
                      Math.max(0, parseFloat(e.target.value) || 0),
                      activeRa.profitPct
                    )
                  }
                  className="w-20 px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums disabled:opacity-50"
                />
              </label>
              <label>
                <span className="text-light-outline block">Profit (%)</span>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  disabled={activeRa.mode === 'composite-schedule'}
                  value={activeRa.profitPct}
                  onChange={(e) =>
                    updateRateAnalysisMargins(
                      activeProject.id,
                      activeRa.id,
                      activeRa.overheadsPct,
                      Math.max(0, parseFloat(e.target.value) || 0)
                    )
                  }
                  className="w-20 px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums disabled:opacity-50"
                />
              </label>
              <div className="bg-light-primary text-light-on-primary rounded-xs p-gutter-xs text-right">
                <span className="font-label text-label-sm uppercase text-bronze-80 block">
                  Final Unit Rate
                </span>
                <span className="font-mono text-title-md tabular-nums">
                  {formatMoney(activeRa.finalUnitRate)} / {activeRa.boqUnit}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Material Rate Database */}
      {subView === 'database' && (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap gap-gutter-sm">
              <input
                type="search"
                value={searchDb}
                onChange={(e) => setSearchDb(e.target.value)}
                placeholder="Search material code, name, supplier..."
                className="w-64 px-gutter-sm py-1.5 border border-light-outline-variant rounded-xs font-body text-body-sm"
              />
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as 'All' | MaterialCategory)}
                className="px-gutter-sm py-1.5 border border-light-outline-variant rounded-xs font-body text-body-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    Category: {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setShowNewRate((v) => !v)}
              className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              + Add Material Rate
            </button>
          </div>

          {showNewRate && (
            <form
              onSubmit={handleSaveNewMaterial}
              className="p-gutter-sm bg-light-surface-container-low border border-muted-bronze rounded-xs grid grid-cols-1 md:grid-cols-6 gap-2 font-body text-body-sm"
            >
              <input
                required
                value={newMatName}
                onChange={(e) => setNewMatName(e.target.value)}
                placeholder="Material Name *"
                className="md:col-span-2 px-2 py-1 border border-light-outline-variant rounded-xs"
              />
              <select
                value={newMatCat}
                onChange={(e) => setNewMatCat(e.target.value as MaterialCategory)}
                className="px-2 py-1 border border-light-outline-variant rounded-xs"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                value={newMatUnit}
                onChange={(e) => setNewMatUnit(e.target.value)}
                placeholder="Unit"
                className="px-2 py-1 border border-light-outline-variant rounded-xs"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                value={newMatRate}
                onChange={(e) => setNewMatRate(e.target.value)}
                placeholder="Rate (empty = Missing)"
                className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
              />
              <button
                type="submit"
                className="px-3 py-1 bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Save Rate
              </button>
            </form>
          )}

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[960px] text-left border-collapse font-body text-body-sm">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Code</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Material &amp; Spec</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Category</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Supplier / Schedule</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Unit Rate</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Valid Until</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filteredRates.map((rec) => {
                  const expired = isRateExpired(rec.validUntil, estState.setup.estimateDate);
                  return (
                    <tr key={rec.id}>
                      <td className="px-2 py-2 font-mono text-mono-sm text-bronze-40 whitespace-nowrap">
                        {rec.materialCode}
                      </td>
                      <td className="px-2 py-2">
                        <div className="font-medium text-light-on-surface">{rec.name}</div>
                        <div className="text-[11px] text-light-outline">
                          {rec.specification} · {rec.brandOrGrade}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-light-outline whitespace-nowrap">{rec.category}</td>
                      <td className="px-2 py-2 text-light-outline">
                        <div>{rec.supplier}</div>
                        <div className="font-mono text-[11px]">{rec.source}</div>
                      </td>
                      <td className="px-2 py-2 text-right whitespace-nowrap">
                        <input
                          type="number"
                          min={0}
                          step="1"
                          value={rec.unitRate ?? ''}
                          placeholder="Missing"
                          onChange={(e) => {
                            const val = e.target.value.trim();
                            upsertMaterialRate(activeProject.id, {
                              ...rec,
                              unitRate: val === '' ? null : Math.max(0, parseFloat(val) || 0),
                              source: val === '' ? 'Missing Rate' : 'Market Entry',
                              lastUpdatedDate: estState.setup.estimateDate,
                            });
                          }}
                          className="w-24 text-right px-2 py-0.5 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                        />
                        <span className="ml-1 font-mono text-[11px] text-light-outline">
                          /{rec.unit}
                        </span>
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm tabular-nums whitespace-nowrap">
                        {rec.validUntil}
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm whitespace-nowrap">
                        {rec.unitRate === null ? (
                          <span className="text-error">Missing Rate</span>
                        ) : expired ? (
                          <span className="text-warning">Expired</span>
                        ) : (
                          <span className="text-success">Active ({formatRate(rec.unitRate)})</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Supplier Quotation Intelligence */}
      {subView === 'quotations' && (
        <div className="flex flex-col gap-gutter-md">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <span className="font-label text-label-sm uppercase text-bronze-40 block">
                Priority Feature · Supplier Quotation Intelligence
              </span>
              <h3 className="font-headline text-title-lg text-light-on-surface">
                Normalized Price, Freight, Tax, Delivery &amp; Spec Compliance Comparison
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowNewQuote((v) => !v)}
              className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              + Log Supplier Quote
            </button>
          </div>

          {showNewQuote && (
            <form
              onSubmit={handleAddQuote}
              className="bg-light-surface-container-lowest border border-muted-bronze rounded-xs p-gutter-md grid grid-cols-1 md:grid-cols-4 gap-gutter-sm font-body text-body-sm"
            >
              <input
                required
                value={qSupplier}
                onChange={(e) => setQSupplier(e.target.value)}
                placeholder="Supplier Name *"
                className="md:col-span-2 px-2 py-1 border border-light-outline-variant rounded-xs"
              />
              <input
                type="date"
                value={qValidUntil}
                onChange={(e) => setQValidUntil(e.target.value)}
                className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
              />
              <input
                type="number"
                value={qDeliveryDays}
                onChange={(e) => setQDeliveryDays(e.target.value)}
                placeholder="Delivery Days"
                className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
              />
              <input
                type="number"
                value={qFreight}
                onChange={(e) => setQFreight(e.target.value)}
                placeholder="Freight Cost"
                className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
              />
              <input
                type="number"
                value={qRmcRate}
                onChange={(e) => setQRmcRate(e.target.value)}
                placeholder="M30 Concrete / m³"
                className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
              />
              <input
                type="number"
                value={qSteelRate}
                onChange={(e) => setQSteelRate(e.target.value)}
                placeholder="Fe500D Steel / kg"
                className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  value={qFloorRate}
                  onChange={(e) => setQFloorRate(e.target.value)}
                  placeholder="Flooring / m²"
                  className="flex-1 px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
                />
                <button
                  type="submit"
                  className="px-3 py-1 bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                >
                  Compare
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md">
            {quoteComparison.map((cmp) => {
              const rawQ = estState.supplierQuotations.find((q) => q.id === cmp.quotationId)!;
              const isBestValid =
                !cmp.isExpired && cmp.nonCompliantCount === 0 && cmp.rank === 1;
              return (
                <div
                  key={cmp.quotationId}
                  className={`bg-light-surface-container-lowest border rounded-xs p-gutter-md flex flex-col gap-gutter-sm ${
                    isBestValid ? 'border-success' : 'border-light-outline-variant'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 border-b border-light-outline-variant pb-gutter-xs">
                    <div>
                      <span className="font-mono text-mono-sm text-bronze-40">
                        RANK #{cmp.rank} · {cmp.quoteNumber}
                      </span>
                      <h4 className="font-headline text-title-md text-light-on-surface">
                        {cmp.supplierName}
                      </h4>
                    </div>
                    <span
                      className={`font-mono text-mono-sm ${
                        cmp.isExpired ? 'text-error' : 'text-success'
                      }`}
                    >
                      {cmp.isExpired ? `Expired (${cmp.validUntil})` : `Valid: ${cmp.validUntil}`}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-gutter-xs bg-light-surface-container-low p-gutter-xs rounded-xs font-mono text-mono-sm tabular-nums">
                    <div>
                      <span className="text-light-outline block text-[11px]">Normalized Basket</span>
                      <span className="text-deep-navy font-medium">
                        {formatMoney(cmp.normalizedLandedTotal)}
                      </span>
                    </div>
                    <div>
                      <span className="text-light-outline block text-[11px]">Lead Time</span>
                      <span className="text-deep-navy font-medium">{cmp.deliveryDays} days</span>
                    </div>
                    <div>
                      <span className="text-light-outline block text-[11px]">Freight + Tax</span>
                      <span>{formatMoney(cmp.freightCost + cmp.taxAmount)}</span>
                    </div>
                    <div>
                      <span className="text-light-outline block text-[11px]">Spec Compliance</span>
                      <span className={cmp.nonCompliantCount > 0 ? 'text-error' : 'text-success'}>
                        {cmp.compliantCount}/{rawQ.items.length} Compliant
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col divide-y divide-light-outline-variant font-body text-body-sm">
                    {rawQ.items.map((it) => (
                      <div key={it.materialCode} className="py-1.5 flex justify-between gap-2">
                        <div>
                          <div className="text-light-on-surface">{it.materialName}</div>
                          <div className="text-[11px] text-light-outline">
                            {it.brandOrGrade} {!it.specCompliant && `· NON-COMPLIANT: ${it.notes}`}
                          </div>
                        </div>
                        <span className="font-mono text-mono-sm tabular-nums whitespace-nowrap">
                          {formatRate(it.quotedUnitRate)}/{it.unit}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="text-[11px] font-body text-light-outline">
                    <strong>Exclusions:</strong> {cmp.exclusions.join('; ')}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const count = applyQuotationRatesToDatabase(
                        activeProject.id,
                        cmp.quotationId
                      );
                      setNotice(
                        `Applied ${count} material rate(s) from ${cmp.supplierName} (${cmp.quoteNumber}) into active Rate Database & BOQ.`
                      );
                    }}
                    className="mt-auto px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase cursor-pointer"
                  >
                    Apply Quote Rates to Estimate
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
