import React, { useMemo, useRef, useState } from 'react';
import { localBoqService } from '../../services/boqService';
import { exportBoqToXlsx } from '../../services/documentExportService';
import { useEstimationStore } from '../../state/estimationStore';
import { ALL_BOQ_SECTIONS, type BoqLineItem, type BoqWorkSection } from '../../types/estimation';
import { useProjectEstimationData } from './estimationWorkspaceHooks';

type GroupMode = 'workSection' | 'discipline' | 'floorName' | 'packageName';

export const BOQWorkspace: React.FC = () => {
  const {
    activeProject,
    estState,
    boqItems,
    costPlan,
    formatMoney,
    formatRate,
    formatDisplayQty,
  } = useProjectEstimationData();

  const updateBoqOverride = useEstimationStore((s) => s.updateBoqOverride);
  const addCustomBoqItem = useEstimationStore((s) => s.addCustomBoqItem);
  const duplicateBoqItem = useEstimationStore((s) => s.duplicateBoqItem);
  const deleteBoqItem = useEstimationStore((s) => s.deleteBoqItem);
  const reorderCustomBoqItem = useEstimationStore((s) => s.reorderCustomBoqItem);
  const importBoqItems = useEstimationStore((s) => s.importBoqItems);
  const setSelectedBimElementId = useEstimationStore((s) => s.setSelectedBimElementId);

  const [groupBy, setGroupBy] = useState<GroupMode>('workSection');
  const [search, setSearch] = useState('');
  const [onlyMissingRates, setOnlyMissingRates] = useState(false);
  const [inspectedItem, setInspectedItem] = useState<BoqLineItem | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newCode, setNewCode] = useState('CUS-01');
  const [newSection, setNewSection] = useState<BoqWorkSection>('19. Interior Works');
  const [newDesc, setNewDesc] = useState('');
  const [newSpec, setNewSpec] = useState('');
  const [newUnit, setNewUnit] = useState('m²');
  const [newQty, setNewQty] = useState('10');
  const [newRate, setNewRate] = useState('1200');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const csvInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return boqItems.filter((it) => {
      if (onlyMissingRates && it.rate !== null) return false;
      if (!q) return true;
      return (
        it.itemCode.toLowerCase().includes(q) ||
        it.description.toLowerCase().includes(q) ||
        it.workSection.toLowerCase().includes(q) ||
        it.specification.toLowerCase().includes(q)
      );
    });
  }, [boqItems, search, onlyMissingRates]);

  const grouped = useMemo(() => {
    const map = new Map<string, BoqLineItem[]>();
    for (const item of filtered) {
      const key = item[groupBy] || 'General';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered, groupBy]);

  const totalBoqAmount = useMemo(
    () => filtered.reduce((acc, b) => acc + b.amount, 0),
    [filtered]
  );

  function handleExportCsv() {
    const csv = localBoqService.exportBoqCsv(activeProject.name, filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.id.toLowerCase()}-bill-of-quantities.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Exported ${filtered.length} BOQ line items to CSV.`);
  }

  function handleExportXlsx() {
    exportBoqToXlsx({
      projectId: activeProject.id,
      projectName: activeProject.name,
      currency: estState.setup.currency,
      boqItems: filtered,
      costPlan,
    });
    setStatusMsg(`Exported ${filtered.length} BOQ line items to multi-sheet Excel (.XLSX).`);
  }

  function handleImportCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = localBoqService.parseCsvImport(String(reader.result || ''));
      if (parsed.length > 0) {
        importBoqItems(activeProject.id, parsed);
        setStatusMsg(`Imported ${parsed.length} custom BOQ item(s) from ${file.name}.`);
      } else {
        setStatusMsg('No valid rows detected. Format: Code,Description,Specification,Qty,Unit,Rate');
      }
    };
    reader.readAsText(file);
  }

  function handleAddCustom(e: React.FormEvent) {
    e.preventDefault();
    if (!newDesc.trim()) return;
    const rateNum = newRate.trim() === '' ? null : Math.max(0, parseFloat(newRate) || 0);
    addCustomBoqItem(activeProject.id, {
      itemCode: newCode.trim() || 'CUS-01',
      workSection: newSection,
      discipline: 'Architecture',
      packageName: 'Custom QS Package',
      description: newDesc.trim(),
      specification: newSpec.trim() || 'Project specification',
      location: 'Project Wide',
      floorId: 'fl-1',
      floorName: 'All Floors',
      unit: newUnit.trim() || 'Nos',
      quantity: Math.max(0, parseFloat(newQty) || 0),
      rate: rateNum,
      rateSource: rateNum === null ? 'Missing Rate' : 'Market Entry',
      isCompositeRate: true,
      measurementReference: 'Custom BOQ Entry',
      sourceElementIds: [],
      confidence: 'manual-entry',
      isCustomItem: true,
      notes: 'Added by Quantity Surveyor',
    });
    setShowAddForm(false);
    setNewDesc('');
    setStatusMsg('Added custom BOQ item.');
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Toolbar */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search BOQ code, description, work section..."
            className="w-64 px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
          />
          <select
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as GroupMode)}
            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
          >
            <option value="workSection">Group by: 22 Work Sections</option>
            <option value="discipline">Group by: Discipline</option>
            <option value="floorName">Group by: Floor / Level</option>
            <option value="packageName">Group by: Work Package</option>
          </select>
          <label className="inline-flex items-center gap-1 font-body text-body-sm cursor-pointer">
            <input
              type="checkbox"
              checked={onlyMissingRates}
              onChange={(e) => setOnlyMissingRates(e.target.checked)}
            />
            <span>Missing Rates Only</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
          >
            + Add Custom Item
          </button>
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
          >
            Import BOQ CSV
          </button>
          <button
            type="button"
            onClick={handleExportXlsx}
            className="px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
          >
            Export BOQ (.XLSX)
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
          >
            Export BOQ CSV
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-gutter-sm py-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs font-body text-body-sm text-deep-navy">
          {statusMsg}
        </div>
      )}

      {/* Add Custom Item Modal-Inline Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddCustom}
          className="bg-light-surface-container-lowest border border-muted-bronze rounded-xs p-gutter-md grid grid-cols-1 md:grid-cols-6 gap-gutter-sm font-body text-body-sm"
        >
          <input
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="Code"
            className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
          />
          <select
            value={newSection}
            onChange={(e) => setNewSection(e.target.value as BoqWorkSection)}
            className="md:col-span-2 px-2 py-1 border border-light-outline-variant rounded-xs"
          >
            {ALL_BOQ_SECTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Item Description *"
            required
            className="md:col-span-2 px-2 py-1 border border-light-outline-variant rounded-xs"
          />
          <input
            value={newUnit}
            onChange={(e) => setNewUnit(e.target.value)}
            placeholder="Unit"
            className="px-2 py-1 border border-light-outline-variant rounded-xs"
          />
          <input
            value={newSpec}
            onChange={(e) => setNewSpec(e.target.value)}
            placeholder="Specification"
            className="md:col-span-3 px-2 py-1 border border-light-outline-variant rounded-xs"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            value={newQty}
            onChange={(e) => setNewQty(e.target.value)}
            placeholder="Qty"
            className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono tabular-nums"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            value={newRate}
            onChange={(e) => setNewRate(e.target.value)}
            placeholder="Rate (blank = pending)"
            className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono tabular-nums"
          />
          <button
            type="submit"
            className="px-gutter-sm py-1 bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            Save Item
          </button>
        </form>
      )}

      {/* Measurement Evidence Drawer if inspecting a row */}
      {inspectedItem && (
        <div className="bg-ivory-95 border border-muted-bronze rounded-xs p-gutter-md flex flex-wrap items-start justify-between gap-gutter-sm">
          <div>
            <span className="font-mono text-mono-sm text-bronze-40">
              MEASUREMENT EVIDENCE · {inspectedItem.itemCode} · {inspectedItem.workSection}
            </span>
            <h4 className="font-headline text-title-md text-deep-navy">
              {inspectedItem.description}
            </h4>
            <p className="font-mono text-mono-sm text-light-on-surface mt-1">
              {inspectedItem.measurementReference}
            </p>
            <p className="font-body text-body-sm text-light-outline mt-0.5">
              Source BIM Elements: {inspectedItem.sourceElementIds.join(', ') || 'Drawing / Manual Input'} · Mode:{' '}
              {inspectedItem.isCompositeRate ? 'Composite Schedule Rate (Labour/Eq embedded)' : 'Supply Rate (Resource Labour/Eq added separately)'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInspectedItem(null)}
            className="px-2 py-1 border border-light-outline-variant bg-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            Close
          </button>
        </div>
      )}

      {/* Grouped BOQ Tables */}
      <div className="flex flex-col gap-gutter-md">
        {grouped.map(([groupName, rows]) => {
          const sectionSubtotal = rows.reduce((a, b) => a + b.amount, 0);
          return (
            <div
              key={groupName}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs overflow-hidden"
            >
              <div className="bg-light-surface-container-low border-b border-light-outline-variant px-gutter-md py-gutter-xs flex items-center justify-between">
                <span className="font-headline text-title-md text-light-on-surface">
                  {groupName} ({rows.length})
                </span>
                <span className="font-mono text-title-sm text-deep-navy tabular-nums">
                  Subtotal: {formatMoney(sectionSubtotal)}
                </span>
              </div>
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[1000px] text-left border-collapse font-body text-body-sm">
                  <thead className="border-b border-light-outline-variant bg-soft-stone">
                    <tr>
                      <th className="px-2 py-2 font-label text-label-sm uppercase">No / Code</th>
                      <th className="px-2 py-2 font-label text-label-sm uppercase">Description &amp; Spec</th>
                      <th className="px-2 py-2 font-label text-label-sm uppercase">Floor</th>
                      <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Qty</th>
                      <th className="px-2 py-2 font-label text-label-sm uppercase text-right">
                        Unit Rate ({estState.setup.currency})
                      </th>
                      <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Amount</th>
                      <th className="px-2 py-2 font-label text-label-sm uppercase">Source &amp; Confidence</th>
                      <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {rows.map((it) => {
                      const dQty = formatDisplayQty(it.quantity, it.unit);
                      return (
                        <tr
                          key={it.id}
                          onClick={() =>
                            it.sourceElementIds[0] && setSelectedBimElementId(it.sourceElementIds[0])
                          }
                          className="hover:bg-light-surface-container-low cursor-pointer"
                        >
                          <td className="px-2 py-2 font-mono text-mono-sm whitespace-nowrap">
                            <span className="text-light-outline">{it.itemNumber}</span> ·{' '}
                            <span className="text-bronze-40">{it.itemCode}</span>
                          </td>
                          <td className="px-2 py-2">
                            <div className="text-light-on-surface font-medium">{it.description}</div>
                            <div className="text-[11px] text-light-outline">{it.specification}</div>
                          </td>
                          <td className="px-2 py-2 text-light-outline whitespace-nowrap">
                            {it.floorName}
                          </td>
                          <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums whitespace-nowrap">
                            {dQty.value.toLocaleString()} {dQty.unit}
                          </td>
                          <td
                            className="px-2 py-2 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="number"
                              min={0}
                              step="1"
                              value={it.rate ?? ''}
                              placeholder="Pending"
                              onChange={(e) => {
                                const v = e.target.value.trim();
                                updateBoqOverride(
                                  activeProject.id,
                                  it.id,
                                  v === '' ? null : Math.max(0, parseFloat(v) || 0)
                                );
                              }}
                              aria-label={`Rate for ${it.itemCode}`}
                              className={`w-28 text-right px-2 py-1 border rounded-xs font-mono text-mono-sm tabular-nums ${
                                it.rate === null
                                  ? 'border-error text-error bg-white'
                                  : 'border-light-outline-variant bg-light-surface-container-low'
                              }`}
                            />
                          </td>
                          <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums font-medium text-deep-navy whitespace-nowrap">
                            {it.rate === null ? (
                              <span className="text-error">{formatRate(null)}</span>
                            ) : (
                              formatMoney(it.amount)
                            )}
                          </td>
                          <td className="px-2 py-2 font-mono text-mono-sm text-light-outline whitespace-nowrap">
                            {it.rateSource} · {it.isCompositeRate ? 'Composite' : 'Supply'}
                          </td>
                          <td
                            className="px-2 py-2 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => setInspectedItem(it)}
                              className="px-1.5 py-0.5 text-deep-navy hover:text-bronze-40 cursor-pointer"
                              title="Inspect Measurement Sheet"
                            >
                              <span className="material-symbols-outlined text-[15px]">fact_check</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicateBoqItem(activeProject.id, it)}
                              className="px-1.5 py-0.5 text-deep-navy hover:text-bronze-40 cursor-pointer"
                              title="Duplicate BOQ Item"
                            >
                              <span className="material-symbols-outlined text-[15px]">content_copy</span>
                            </button>
                            {it.isCustomItem && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => reorderCustomBoqItem(activeProject.id, it.id, 'up')}
                                  className="px-1 py-0.5 text-light-outline hover:text-deep-navy cursor-pointer"
                                  title="Move Up"
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  onClick={() => reorderCustomBoqItem(activeProject.id, it.id, 'down')}
                                  className="px-1 py-0.5 text-light-outline hover:text-deep-navy cursor-pointer"
                                  title="Move Down"
                                >
                                  ↓
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteBoqItem(activeProject.id, it.id)}
                              className="px-1.5 py-0.5 text-light-outline hover:text-error cursor-pointer"
                              title="Remove BOQ Item"
                            >
                              <span className="material-symbols-outlined text-[15px]">delete</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer BOQ Total */}
      <div className="bg-light-primary text-light-on-primary rounded-xs p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
        <span className="font-body text-body-md">
          Filtered BOQ Summary ({filtered.length} active line items)
        </span>
        <span className="font-mono text-title-lg text-bronze-80 tabular-nums">
          Total Measured BOQ Value: {formatMoney(totalBoqAmount)}
        </span>
      </div>
    </div>
  );
};
