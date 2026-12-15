import React, { useRef, useState } from 'react';
import type { DisciplineId } from '../../cad/types';
import { useEstimationStore } from '../../state/estimationStore';
import type { ActualExpenseRecord } from '../../types/estimation';
import { useProjectEstimationData } from './estimationWorkspaceHooks';

export const ActualVsEstimated: React.FC = () => {
  const { activeProject, model, estState, costPlan, formatMoney } =
    useProjectEstimationData();

  const addActualExpense = useEstimationStore((s) => s.addActualExpense);
  const deleteActualExpense = useEstimationStore((s) => s.deleteActualExpense);

  const [showAdd, setShowAdd] = useState(false);
  const [recType, setRecType] = useState<ActualExpenseRecord['recordType']>('Purchase Order');
  const [status, setStatus] = useState<ActualExpenseRecord['status']>('Committed');
  const [refNo, setRefNo] = useState('');
  const [vendor, setVendor] = useState('');
  const [disc, setDisc] = useState<DisciplineId | 'Site & External'>('Structural');
  const [workPkg, setWorkPkg] = useState('');
  const [committedAmt, setCommittedAmt] = useState('');
  const [paidAmt, setPaidAmt] = useState('');
  const [matVar, setMatVar] = useState('0');
  const [labVar, setLabVar] = useState('0');
  const [notice, setNotice] = useState<string | null>(null);

  const csvRef = useRef<HTMLInputElement>(null);

  const originalBudget = estState.setup.approvedBudgetBase;
  const approvedEstimate = costPlan.totalDevelopmentCost;
  const committedTotal = estState.actualExpenses.reduce((a, e) => a + e.committedAmount, 0);
  const paidTotal = estState.actualExpenses.reduce((a, e) => a + e.paidAmount, 0);
  const matVarianceTotal = estState.actualExpenses.reduce((a, e) => a + e.materialPriceVariance, 0);
  const labVarianceTotal = estState.actualExpenses.reduce((a, e) => a + e.labourVariance, 0);

  const remainingBudget = Math.max(0, originalBudget - committedTotal);
  const forecastFinalCost = Math.max(
    approvedEstimate + matVarianceTotal + labVarianceTotal,
    committedTotal
  );
  const eacVariance = forecastFinalCost - originalBudget;

  function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!vendor.trim() || !refNo.trim()) return;
    addActualExpense(activeProject.id, {
      date: estState.setup.estimateDate,
      recordType: recType,
      status,
      referenceNo: refNo.trim(),
      vendorOrPayee: vendor.trim(),
      floorId: model.floors[0]?.id || 'fl-1',
      discipline: disc,
      workPackage: workPkg.trim() || 'General Site Package',
      committedAmount: Math.max(0, parseFloat(committedAmt) || 0),
      paidAmount: Math.max(0, parseFloat(paidAmt) || 0),
      materialPriceVariance: parseFloat(matVar) || 0,
      labourVariance: parseFloat(labVar) || 0,
    });
    setShowAdd(false);
    setRefNo('');
    setVendor('');
    setCommittedAmt('');
    setPaidAmt('');
    setNotice('Recorded procurement commitment / actual expenditure.');
  }

  function handleCsvImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      let added = 0;
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        if (cols.length < 4) continue;
        addActualExpense(activeProject.id, {
          date: cols[0] || estState.setup.estimateDate,
          recordType: 'Supplier Invoice',
          status: 'Committed',
          referenceNo: cols[1] || `IMP-${i}`,
          vendorOrPayee: cols[2] || 'Imported Vendor',
          floorId: model.floors[0]?.id || 'fl-1',
          discipline: 'Architecture',
          workPackage: cols[3] || 'Imported Expense',
          committedAmount: Math.max(0, parseFloat(cols[4]) || 0),
          paidAmount: Math.max(0, parseFloat(cols[5]) || 0),
          materialPriceVariance: parseFloat(cols[6]) || 0,
          labourVariance: 0,
        });
        added++;
      }
      setNotice(`Imported ${added} expense record(s) from ${file.name}.`);
    };
    reader.readAsText(file);
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Financial Control KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-gutter-sm">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Original Budget
          </span>
          <span className="font-mono text-title-md text-light-on-surface tabular-nums">
            {formatMoney(originalBudget)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Approved Estimate
          </span>
          <span className="font-mono text-title-md text-deep-navy tabular-nums">
            {formatMoney(approvedEstimate)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Committed Cost (PO)
          </span>
          <span className="font-mono text-title-md text-deep-navy tabular-nums">
            {formatMoney(committedTotal)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Paid Actuals
          </span>
          <span className="font-mono text-title-md text-success tabular-nums">
            {formatMoney(paidTotal)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Remaining Budget
          </span>
          <span className="font-mono text-title-md text-light-on-surface tabular-nums">
            {formatMoney(remainingBudget)}
          </span>
        </div>
        <div className="bg-ivory-95 border border-muted-bronze rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Forecast Final (EAC)
          </span>
          <span
            className={`font-mono text-title-md tabular-nums font-medium ${
              eacVariance > 0 ? 'text-error' : 'text-success'
            }`}
          >
            {formatMoney(forecastFinalCost)}
          </span>
          <span className="font-mono text-[11px] text-light-outline block tabular-nums">
            Var: {eacVariance >= 0 ? '+' : ''}
            {formatMoney(eacVariance)}
          </span>
        </div>
      </div>

      {/* Variance Strip & Controls */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap gap-gutter-md font-mono text-mono-sm tabular-nums">
          <span>
            Material Price Variance:{' '}
            <strong className={matVarianceTotal > 0 ? 'text-error' : 'text-success'}>
              {formatMoney(matVarianceTotal)}
            </strong>
          </span>
          <span>
            Labour Productivity Variance:{' '}
            <strong className={labVarianceTotal > 0 ? 'text-error' : 'text-success'}>
              {formatMoney(labVarianceTotal)}
            </strong>
          </span>
        </div>

        <div className="flex gap-gutter-xs">
          <input
            ref={csvRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => csvRef.current?.click()}
            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            Import PO/Invoice CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            + Record PO / Actual Bill
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-gutter-sm py-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs font-body text-body-sm text-deep-navy">
          {notice}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleAddExpense}
          className="bg-light-surface-container-lowest border border-muted-bronze rounded-xs p-gutter-md grid grid-cols-1 md:grid-cols-5 gap-gutter-sm font-body text-body-sm"
        >
          <select
            value={recType}
            onChange={(e) => setRecType(e.target.value as ActualExpenseRecord['recordType'])}
            className="px-2 py-1 border border-light-outline-variant rounded-xs"
          >
            <option value="Purchase Order">Purchase Order</option>
            <option value="Supplier Invoice">Supplier Invoice</option>
            <option value="Contractor Bill">Contractor Bill</option>
            <option value="Labour Expense">Labour Expense</option>
            <option value="Equipment Expense">Equipment Expense</option>
            <option value="Subcontractor Payment">Subcontractor Payment</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ActualExpenseRecord['status'])}
            className="px-2 py-1 border border-light-outline-variant rounded-xs"
          >
            <option value="Committed">Committed</option>
            <option value="Paid">Paid</option>
          </select>
          <input
            required
            value={refNo}
            onChange={(e) => setRefNo(e.target.value)}
            placeholder="PO / Bill Ref *"
            className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
          />
          <input
            required
            value={vendor}
            onChange={(e) => setVendor(e.target.value)}
            placeholder="Vendor / Contractor *"
            className="md:col-span-2 px-2 py-1 border border-light-outline-variant rounded-xs"
          />
          <select
            value={disc}
            onChange={(e) => setDisc(e.target.value as DisciplineId | 'Site & External')}
            className="px-2 py-1 border border-light-outline-variant rounded-xs"
          >
            <option value="Architecture">Architecture</option>
            <option value="Structural">Structural</option>
            <option value="Electrical">Electrical</option>
            <option value="Plumbing">Plumbing</option>
            <option value="HVAC">HVAC</option>
            <option value="Interior">Interior</option>
            <option value="Site & External">Site &amp; External</option>
          </select>
          <input
            value={workPkg}
            onChange={(e) => setWorkPkg(e.target.value)}
            placeholder="Work Package"
            className="px-2 py-1 border border-light-outline-variant rounded-xs"
          />
          <input
            type="number"
            min={0}
            value={committedAmt}
            onChange={(e) => setCommittedAmt(e.target.value)}
            placeholder="Committed Amount"
            className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
          />
          <input
            type="number"
            min={0}
            value={paidAmt}
            onChange={(e) => setPaidAmt(e.target.value)}
            placeholder="Paid Amount"
            className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
          />
          <div className="flex gap-1">
            <input
              type="number"
              value={matVar}
              onChange={(e) => setMatVar(e.target.value)}
              placeholder="Price Var"
              className="w-20 px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
            />
            <input
              type="number"
              value={labVar}
              onChange={(e) => setLabVar(e.target.value)}
              placeholder="Lab Var"
              className="w-20 px-2 py-1 border border-light-outline-variant rounded-xs font-mono"
            />
            <button
              type="submit"
              className="flex-1 px-2 py-1 bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {/* Ledger Table */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs overflow-hidden">
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[960px] text-left border-collapse font-body text-body-sm">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-2 py-2 font-label text-label-sm uppercase">Date &amp; Ref</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase">Type / Status</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase">Vendor &amp; Package</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Committed</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Paid</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Price / Lab Variance</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {estState.actualExpenses.map((ex) => (
                <tr key={ex.id}>
                  <td className="px-2 py-2 font-mono text-mono-sm whitespace-nowrap">
                    <span className="text-light-outline">{ex.date}</span> ·{' '}
                    <span className="text-bronze-40">{ex.referenceNo}</span>
                  </td>
                  <td className="px-2 py-2 whitespace-nowrap">
                    <span>{ex.recordType}</span> ·{' '}
                    <span className={ex.status === 'Paid' ? 'text-success' : 'text-bronze-40'}>
                      {ex.status}
                    </span>
                  </td>
                  <td className="px-2 py-2">
                    <div className="font-medium">{ex.vendorOrPayee}</div>
                    <div className="text-[11px] text-light-outline">
                      {ex.discipline} · {ex.workPackage}
                    </div>
                  </td>
                  <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                    {formatMoney(ex.committedAmount)}
                  </td>
                  <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums text-success">
                    {formatMoney(ex.paidAmount)}
                  </td>
                  <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums text-error">
                    {formatMoney(ex.materialPriceVariance + ex.labourVariance)}
                  </td>
                  <td className="px-2 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => deleteActualExpense(activeProject.id, ex.id)}
                      className="text-light-outline hover:text-error cursor-pointer"
                      aria-label={`Delete ${ex.referenceNo}`}
                    >
                      <span className="material-symbols-outlined text-[16px]">delete</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
