import React, { useMemo, useState } from 'react';
import { useBuildingStore } from '../../cad/store';
import { computeModelTakeoff } from '../../cad/takeoffEngine';
import type { DisciplineId } from '../../cad/types';
import { AppShell } from '../../components/AppShell';
import { useBuildOS } from '../../context/BuildOSContext';

const DISCIPLINES: DisciplineId[] = [
  'Architecture',
  'Structural',
  'Electrical',
  'Plumbing',
  'HVAC',
  'Interior',
];

const DISCIPLINE_BAR_CLASS: Record<DisciplineId, string> = {
  Architecture: 'bg-light-primary',
  Structural: 'bg-charcoal',
  Electrical: 'bg-warning',
  Plumbing: 'bg-light-secondary',
  HVAC: 'bg-bronze-40',
  Interior: 'bg-bronze-30',
};

function formatUsd(n: number): string {
  return '$' + Math.round(n).toLocaleString('en-US');
}

export const QuantityCostEstimation: React.FC = () => {
  const { activeProject, activeRole, navigate } = useBuildOS();

  const getActiveModel = useBuildingStore((s) => s.getActiveModel);
  useBuildingStore((s) => s.modelsByProject[s.activeProjectId]);
  const model = getActiveModel();

  const [disciplineFilter, setDisciplineFilter] = useState<'All' | DisciplineId>('All');
  const [labourOverrides, setLabourOverrides] = useState<Record<string, number>>({});
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const isReadOnly = activeRole === 'Reviewer' || activeRole === 'Customer';

  const takeoff = useMemo(
    () => computeModelTakeoff(model, labourOverrides),
    [model, labourOverrides]
  );

  const filteredRows =
    disciplineFilter === 'All'
      ? takeoff.rows
      : takeoff.rows.filter((r) => r.discipline === disciplineFilter);

  const maxDisciplineCost = Math.max(
    1,
    ...DISCIPLINES.map((d) => takeoff.byDisciplineCostUsd[d] || 0)
  );

  const totalMepRunM =
    takeoff.plumbingPipeM +
    takeoff.hvacDuctLengthM +
    takeoff.electricalConduitM +
    takeoff.cableTrayM;

  function handleLabourChange(id: string, value: string) {
    if (isReadOnly) return;
    const parsed = Math.max(0, parseFloat(value) || 0);
    setLabourOverrides((prev) => ({ ...prev, [id]: parsed }));
  }

  function handleExportCsv() {
    const header =
      'ID,Discipline,Category,Item,Quantity,Unit,Unit Rate USD,Material Cost USD,Labour USD,Estimated Total USD,Source';
    const lines = takeoff.rows.map((r) =>
      [
        r.id,
        r.discipline,
        `"${r.category}"`,
        `"${r.item}"`,
        r.quantity,
        r.unit,
        r.unitRateUsd,
        r.materialCostUsd,
        r.labourCostUsd,
        r.totalUsd,
        `"${r.sourceTag}"`,
      ].join(',')
    );
    const csv = [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.id.toLowerCase()}_live_boq.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportNotice(`Exported live BOQ (${takeoff.rows.length} lines)`);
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
              LIVE MODEL QUANTITY &amp; COST ESTIMATION
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('engineering')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              <span className="material-symbols-outlined text-[14px]">engineering</span>
              <span>Edit Model Geometry</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                download
              </span>
              <span>Export Live BOQ</span>
            </button>
          </div>
        </div>

        <div className="bg-ivory-95 border-b border-light-outline-variant px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[16px] text-bronze-40" aria-hidden="true">
              info
            </span>
            <p className="font-body text-body-sm text-light-on-surface text-pretty">
              Preliminary parametric estimate only — quantities update live from the canonical 6-discipline BIM model and remain subject to quantity surveyor verification.
            </p>
          </div>
          <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
            {exportNotice ?? `LIVE SYNC · ${formatUsd(takeoff.costPerSqMUsd)} / m²`}
          </span>
        </div>

        <div className="flex-1 p-gutter-md flex flex-col gap-gutter-md max-w-[1440px] w-full mx-auto">
          <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-gutter-sm">
            <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Gross Floor Area
              </span>
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                {takeoff.grossFloorAreaSqM.toFixed(1)} m²
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Net Wall Area
              </span>
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                {takeoff.wallSurfaceAreaSqM.toFixed(1)} m²
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Concrete &amp; Rebar
              </span>
              <span className="font-mono text-title-md text-light-on-surface tabular-nums block">
                {takeoff.concreteVolumeM3.toFixed(1)} m³
              </span>
              <span className="font-mono text-[11px] text-light-outline tabular-nums">
                {takeoff.rebarWeightKg.toLocaleString()} kg rebar
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Structural Steel
              </span>
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                {takeoff.steelWeightTons.toFixed(2)} t
              </span>
            </div>
            <div className="p-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                MEP Pipe / Duct / Run
              </span>
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                {totalMepRunM.toFixed(1)} m
              </span>
            </div>
            <div className="p-gutter-sm bg-ivory-95 border border-light-secondary rounded-xs">
              <span className="font-label text-label-sm uppercase text-bronze-40 block">
                Preliminary Cost
              </span>
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                {formatUsd(takeoff.totalEstimatedCostUsd)}
              </span>
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
            <section className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
                <div>
                  <h1 className="font-headline text-headline-sm text-light-on-surface">
                    Live BIM Quantity Takeoff &amp; Cost Schedule
                  </h1>
                  <span className="font-body text-body-sm text-light-outline">
                    Computed from {model.walls.length} walls, {model.objects.length} components, and {(model.routes || []).length} MEP runs
                  </span>
                </div>
                <div className="flex items-center gap-gutter-xs">
                  <select
                    value={disciplineFilter}
                    onChange={(e) => setDisciplineFilter(e.target.value as 'All' | DisciplineId)}
                    aria-label="Filter by discipline"
                    className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
                  >
                    <option value="All">All 6 Disciplines</option>
                    {DISCIPLINES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[700px] text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Item &amp; Source
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Discipline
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
                    {filteredRows.map((r) => (
                      <tr key={r.id}>
                        <td className="px-gutter-sm py-gutter-xs text-light-on-surface">
                          <span className="block">{r.item}</span>
                          <span className="font-mono text-[11px] text-light-outline">
                            {r.sourceTag}
                          </span>
                        </td>
                        <td className="px-gutter-sm py-gutter-xs font-mono text-[11px] text-bronze-40">
                          {r.discipline}
                        </td>
                        <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                          {r.quantity.toLocaleString('en-US')} {r.unit}
                        </td>
                        <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                          {formatUsd(r.unitRateUsd)}
                        </td>
                        <td className="px-gutter-sm py-gutter-xs">
                          <input
                            type="number"
                            value={r.labourCostUsd}
                            disabled={isReadOnly}
                            onChange={(e) => handleLabourChange(r.id, e.target.value)}
                            aria-label={`Labour cost for ${r.item}`}
                            className="w-28 px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums focus:outline-none focus:border-light-primary disabled:opacity-60"
                          />
                        </td>
                        <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-on-surface text-right tabular-nums">
                          {formatUsd(r.totalUsd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Discipline Breakdown
                </h2>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                  6 DISCIPLINES
                </span>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                {DISCIPLINES.map((disc) => {
                  const amount = takeoff.byDisciplineCostUsd[disc] || 0;
                  const widthPct = Math.round((amount / maxDisciplineCost) * 100);
                  return (
                    <div key={disc}>
                      <div className="flex justify-between font-body text-body-sm mb-1">
                        <span>{disc}</span>
                        <span className="font-mono tabular-nums">{formatUsd(amount)}</span>
                      </div>
                      <div className="w-full h-2 bg-light-surface-container rounded-xs overflow-hidden">
                        <div
                          className={`h-full ${DISCIPLINE_BAR_CLASS[disc]}`}
                          style={{ width: `${Math.max(4, widthPct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
            <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Floor-wise Area &amp; Cost Allocation
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                {takeoff.byFloorAreaSqM.map((fl) => {
                  const pct =
                    takeoff.grossFloorAreaSqM > 0
                      ? Math.round((fl.areaSqM / takeoff.grossFloorAreaSqM) * 100)
                      : 0;
                  return (
                    <div
                      key={fl.floorId}
                      className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs"
                    >
                      <span className="font-label text-label-sm uppercase text-light-outline block">
                        {fl.name}
                      </span>
                      <span className="font-mono text-title-md text-light-on-surface block tabular-nums">
                        {formatUsd(fl.estimatedCostUsd)}
                      </span>
                      <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                        {fl.areaSqM.toFixed(1)} m² · {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Live Engineering &amp; MEP Quantities
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('studio-2d')}
                  className="font-label text-label-sm uppercase text-bronze-40 hover:underline cursor-pointer"
                >
                  Modify in 2D Studio
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-xs font-mono text-[11px]">
                <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs">
                  <span className="text-light-outline block uppercase">Doors / Windows</span>
                  <span className="text-deep-navy text-body-sm tabular-nums">
                    {takeoff.doorCount} Doors · {takeoff.windowCount} Win
                  </span>
                </div>
                <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs">
                  <span className="text-light-outline block uppercase">Electrical</span>
                  <span className="text-deep-navy text-body-sm tabular-nums">
                    {takeoff.connectedElectricalKw} kW · {(takeoff.electricalConduitM + takeoff.cableTrayM).toFixed(1)} m
                  </span>
                </div>
                <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs">
                  <span className="text-light-outline block uppercase">Plumbing Pipe</span>
                  <span className="text-deep-navy text-body-sm tabular-nums">
                    {takeoff.plumbingPipeM.toFixed(1)} m linear
                  </span>
                </div>
                <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs">
                  <span className="text-light-outline block uppercase">HVAC Ductwork</span>
                  <span className="text-deep-navy text-body-sm tabular-nums">
                    {takeoff.hvacDuctAreaSqM.toFixed(1)} m² · {takeoff.totalAirflowCfm.toLocaleString()} CFM
                  </span>
                </div>
                <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs">
                  <span className="text-light-outline block uppercase">Interior Items</span>
                  <span className="text-deep-navy text-body-sm tabular-nums">
                    {takeoff.interiorFurnitureCount} millwork / fixtures
                  </span>
                </div>
                <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs">
                  <span className="text-light-outline block uppercase">Unit Benchmark</span>
                  <span className="text-deep-navy text-body-sm tabular-nums">
                    {formatUsd(takeoff.costPerSqMUsd)} / m²
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
