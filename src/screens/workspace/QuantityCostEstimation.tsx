import React, { useMemo, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useBuildOS } from '../../context/BuildOSContext';

type VersionKey = 'rev042' | 'rev041' | 'budget';

interface TakeoffRow {
  id: string;
  comp: string;
  mat: string;
  floor: 'Level 01' | 'Level 02';
  qty: number;
  unit: string;
  rate: number;
  labour: number;
}

const INITIAL_ROWS: TakeoffRow[] = [
  { id: 'T1', comp: 'Foundation & Slabs', mat: 'Concrete', floor: 'Level 01', qty: 185, unit: 'm³', rate: 1120, labour: 134800 },
  { id: 'T2', comp: 'Structural Framing', mat: 'Steel', floor: 'Level 02', qty: 42, unit: 'Tons', rate: 4850, labour: 94700 },
  { id: 'T3', comp: 'Perimeter Walls', mat: 'Bricks', floor: 'Level 01', qty: 6410, unit: 'sq ft', rate: 24, labour: 60960 },
  { id: 'T4', comp: 'Curtain & Punched Glazing', mat: 'Glass', floor: 'Level 01', qty: 24, unit: 'Units', rate: 8400, labour: 62900 },
  { id: 'T5', comp: 'Travertine & Oak Floors', mat: 'Flooring', floor: 'Level 02', qty: 4820, unit: 'sq ft', rate: 22, labour: 52160 },
  { id: 'T6', comp: 'Interior Coating', mat: 'Paint', floor: 'Level 01', qty: 9200, unit: 'sq ft', rate: 4.5, labour: 33200 },
];

const INITIAL_LABOUR_SUM = INITIAL_ROWS.reduce((acc, r) => acc + r.labour, 0);

const VERSION_BASELINES: Record<
  VersionKey,
  { area: string; wall: string; doors: string; windows: string; qty: string; baseCost: number }
> = {
  rev042: {
    area: '4,820 sq ft',
    wall: '6,410 sq ft',
    doors: '18 Units',
    windows: '24 Units',
    qty: '312.4 Tons',
    baseCost: 1842500,
  },
  rev041: {
    area: '4,780 sq ft',
    wall: '6,550 sq ft',
    doors: '18 Units',
    windows: '22 Units',
    qty: '308.0 Tons',
    baseCost: 1812500,
  },
  budget: {
    area: '4,620 sq ft',
    wall: '6,180 sq ft',
    doors: '16 Units',
    windows: '20 Units',
    qty: '294.2 Tons',
    baseCost: 1695000,
  },
};

const MATERIAL_CATEGORIES = [
  { label: 'Concrete (Slabs & Footings)', amount: '$342,000', width: '78%', barClass: 'bg-light-primary' },
  { label: 'Steel (W-Shapes & Rebar)', amount: '$298,400', width: '66%', barClass: 'bg-light-secondary' },
  { label: 'Bricks & Limestone Masonry', amount: '$214,800', width: '52%', barClass: 'bg-bronze-40' },
  { label: 'Glass (Curtain Wall & Windows)', amount: '$264,500', width: '60%', barClass: 'bg-light-primary' },
  { label: 'Flooring (Travertine & Oak)', amount: '$158,200', width: '40%', barClass: 'bg-light-secondary' },
  { label: 'Paint & Interior Finishes', amount: '$74,600', width: '24%', barClass: 'bg-light-outline' },
  { label: 'Other Materials (MEP & Doors)', amount: '$490,000', width: '84%', barClass: 'bg-bronze-30' },
];

function formatUsd(n: number): string {
  return '$' + Math.round(n).toLocaleString('en-US');
}

export const QuantityCostEstimation: React.FC = () => {
  const { activeProject, activeRole } = useBuildOS();

  const [version, setVersion] = useState<VersionKey>('rev042');
  const [floorFilter, setFloorFilter] = useState<'All' | 'Level 01' | 'Level 02'>('All');
  const [rows, setRows] = useState<TakeoffRow[]>(INITIAL_ROWS);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const isReadOnly = activeRole === 'Reviewer';
  const baseline = VERSION_BASELINES[version];

  const labourDelta = useMemo(() => {
    const currentSum = rows.reduce((acc, r) => acc + r.labour, 0);
    return currentSum - INITIAL_LABOUR_SUM;
  }, [rows]);

  const preliminaryTotal = baseline.baseCost + labourDelta;

  const filteredRows =
    floorFilter === 'All' ? rows : rows.filter((r) => r.floor === floorFilter);

  function handleLabourChange(id: string, value: string) {
    if (isReadOnly) return;
    const parsed = Math.max(0, parseFloat(value) || 0);
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, labour: parsed } : r)));
  }

  function handleExportCsv() {
    const header = 'Component,Material,Floor,Quantity,Unit,Unit Rate USD,Labour USD,Estimated Total USD';
    const lines = rows.map((r) => {
      const total = Math.round(r.qty * r.rate + r.labour);
      return [
        `"${r.comp}"`,
        r.mat,
        r.floor,
        r.qty,
        r.unit,
        r.rate,
        r.labour,
        total,
      ].join(',');
    });
    const csv = [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.id.toLowerCase()}_takeoff_${version}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportNotice(`Exported takeoff (${version.toUpperCase()})`);
    setTimeout(() => setExportNotice(null), 3000);
  }

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Sub-header toolbar */}
        <div className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">{activeProject.name}</span>
            <span className="font-mono text-mono-sm text-bronze-80">
              QUANTITY &amp; COST ESTIMATION
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select
              value={version}
              onChange={(e) => setVersion(e.target.value as VersionKey)}
              aria-label="Selected building version"
              className="px-gutter-sm py-gutter-xs bg-navy-20 border border-muted-bronze text-white rounded-xs font-mono text-mono-sm focus:outline-none cursor-pointer"
            >
              <option value="rev042">REV 04.2 — Main Design</option>
              <option value="rev041">REV 04.1 — Baseline</option>
              <option value="budget">Budget Optimized Layout</option>
            </select>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                download
              </span>
              <span>Export Report</span>
            </button>
          </div>
        </div>

        <div className="bg-ivory-95 border-b border-light-outline-variant px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[16px] text-bronze-40" aria-hidden="true">
              info
            </span>
            <p className="font-body text-body-sm text-light-on-surface text-pretty">
              Preliminary estimate only — quantities and unit rates are derived from the active BIM
              model and remain subject to professional quantity surveyor and engineering verification.
            </p>
          </div>
          <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
            {exportNotice ?? 'PRELIMINARY · USD'}
          </span>
        </div>

        <div className="flex-1 p-gutter-md flex flex-col gap-gutter-md max-w-[1440px] w-full mx-auto">
          <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-gutter-sm">
            <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Total Floor Area
              </span>
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                {baseline.area}
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Wall Area
              </span>
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                {baseline.wall}
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Door Count
              </span>
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                {baseline.doors}
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Window Count
              </span>
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                {baseline.windows}
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Material Quantity
              </span>
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                {baseline.qty}
              </span>
            </div>
            <div className="p-gutter-sm bg-ivory-95 border border-light-secondary rounded-xs">
              <span className="font-label text-label-sm uppercase text-bronze-40 block">
                Preliminary Cost
              </span>
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                {formatUsd(preliminaryTotal)}
              </span>
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
            <section className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
                <div>
                  <h1 className="font-headline text-headline-sm text-light-on-surface">
                    Quantity Takeoff &amp; Cost Planning
                  </h1>
                  <span className="font-body text-body-sm text-light-outline">
                    Adjust labour cost inputs to preview preliminary totals
                  </span>
                </div>
                <div className="flex items-center gap-gutter-xs">
                  <select
                    value={floorFilter}
                    onChange={(e) =>
                      setFloorFilter(e.target.value as 'All' | 'Level 01' | 'Level 02')
                    }
                    aria-label="Filter by floor"
                    className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
                  >
                    <option value="All">All Floors</option>
                    <option value="Level 01">Level 01</option>
                    <option value="Level 02">Level 02</option>
                  </select>
                </div>
              </div>

              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[680px] text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Component
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Material
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Quantity
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Unit Rate
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Labour Input
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant text-right"
                      >
                        Estimated Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                    {filteredRows.map((r) => {
                      const rowTotal = r.qty * r.rate + r.labour;
                      return (
                        <tr key={r.id}>
                          <td className="px-gutter-sm py-gutter-xs text-light-on-surface">
                            {r.comp}
                          </td>
                          <td className="px-gutter-sm py-gutter-xs text-light-outline">{r.mat}</td>
                          <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                            {r.qty.toLocaleString('en-US')} {r.unit}
                          </td>
                          <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                            {formatUsd(r.rate)}
                          </td>
                          <td className="px-gutter-sm py-gutter-xs">
                            <input
                              type="number"
                              value={r.labour}
                              disabled={isReadOnly}
                              onChange={(e) => handleLabourChange(r.id, e.target.value)}
                              aria-label={`Labour cost for ${r.comp}`}
                              className="w-28 px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums focus:outline-none focus:border-light-primary disabled:opacity-60"
                            />
                          </td>
                          <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-on-surface text-right tabular-nums">
                            {formatUsd(rowTotal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Material Breakdown
                </h2>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                  7 CATEGORIES
                </span>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                {MATERIAL_CATEGORIES.map((cat) => (
                  <div key={cat.label}>
                    <div className="flex justify-between font-body text-body-sm mb-1">
                      <span>{cat.label}</span>
                      <span className="font-mono tabular-nums">{cat.amount}</span>
                    </div>
                    <div className="w-full h-2 bg-light-surface-container rounded-xs overflow-hidden">
                      <div
                        className={`h-full ${cat.barClass}`}
                        style={{ width: cat.width }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
            <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Floor-wise Cost Breakdown
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Level 01 · Main
                  </span>
                  <span className="font-mono text-title-md text-light-on-surface block tabular-nums">
                    $1,012,400
                  </span>
                  <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                    2,840 SQ FT · 55%
                  </span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Level 02 · Wing
                  </span>
                  <span className="font-mono text-title-md text-light-on-surface block tabular-nums">
                    $648,100
                  </span>
                  <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                    1,980 SQ FT · 35%
                  </span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Site &amp; Terrace
                  </span>
                  <span className="font-mono text-title-md text-light-on-surface block tabular-nums">
                    $182,000
                  </span>
                  <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                    EXTERIOR · 10%
                  </span>
                </div>
              </div>
            </section>

            <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Version Cost Comparison
                </h2>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                  REV 04.1 → REV 04.2
                </span>
              </div>
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[460px] text-left border-collapse font-body text-body-sm">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Revision Change
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Qty Delta
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant text-right"
                      >
                        Cost Delta
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    <tr>
                      <td className="px-gutter-sm py-gutter-xs">South Curtain Wall Mullion 150 mm</td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                        +2 Windows
                      </td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-bronze-40 text-right tabular-nums">
                        +$24,800
                      </td>
                    </tr>
                    <tr>
                      <td className="px-gutter-sm py-gutter-xs">Remove Kitchen Partition W-112</td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                        -140 sq ft
                      </td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-success text-right tabular-nums">
                        -$6,200
                      </td>
                    </tr>
                    <tr>
                      <td className="px-gutter-sm py-gutter-xs">Honed Travertine Flooring Upgrade</td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                        680 sq ft
                      </td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-bronze-40 text-right tabular-nums">
                        +$11,400
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
