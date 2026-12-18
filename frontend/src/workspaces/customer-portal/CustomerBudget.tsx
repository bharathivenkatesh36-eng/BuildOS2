import React, { useState } from 'react';
import {
  downloadCustomerInvoiceHtml,
  formatPortalCurrency,
} from '../../services/customerPortalService';
import type { CustomerInvoiceRecord } from '../../types/customerPortal';
import { useCustomerPortalData } from './customerPortalHooks';

export const CustomerBudget: React.FC = () => {
  const { activeProject, portalState, safeBudget, accessCtx } = useCustomerPortalData();
  const [selectedInvoice, setSelectedInvoice] = useState<CustomerInvoiceRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleDownloadInvoice = (inv: CustomerInvoiceRecord) => {
    downloadCustomerInvoiceHtml(
      inv,
      activeProject.name,
      safeBudget.currency,
      accessCtx.userName
    );
    setNotice(`Downloaded ${inv.invoiceNumber} statement.`);
    setTimeout(() => setNotice(null), 3000);
  };

  const invoiceBadge = (status: CustomerInvoiceRecord['status']) => {
    switch (status) {
      case 'Paid':
        return 'bg-success/10 border-success text-success';
      case 'Overdue':
      case 'Disputed':
        return 'bg-error/10 border-error text-error';
      case 'Due':
        return 'bg-ivory-95 border-muted-bronze text-bronze-30';
      default:
        return 'bg-soft-stone border-light-outline-variant text-charcoal';
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header & Financial Confidentiality Notice */}
      <section className="bg-white border border-light-outline-variant border-t-2 border-t-muted-bronze rounded-xs p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              OWNER CONTRACT &amp; PAYMENT LEDGER · {safeBudget.contractReference}
            </span>
            <h1 className="font-headline text-headline-sm text-deep-navy">
              Budget, Milestones &amp; Invoices
            </h1>
            <p className="font-body text-body-sm text-light-outline mt-1">
              {safeBudget.confidentialNotice} No payment card credentials are stored in this
              browser.
            </p>
          </div>
          {notice && (
            <span className="font-mono text-[11px] text-success px-2.5 py-1 border border-success bg-success/10 rounded-xs">
              {notice}
            </span>
          )}
        </div>

        {/* 6 Core Client Financial KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
          <div className="p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              Original Contract Value
            </span>
            <span className="font-mono text-headline-sm text-deep-navy tabular-nums mt-1 block">
              {formatPortalCurrency(safeBudget.originalContractValue, safeBudget.currency)}
            </span>
          </div>
          <div className="p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              Approved Variations
            </span>
            <span className="font-mono text-headline-sm text-deep-navy tabular-nums mt-1 block">
              {safeBudget.approvedVariationsTotal >= 0 ? '+' : ''}
              {formatPortalCurrency(safeBudget.approvedVariationsTotal, safeBudget.currency)}
            </span>
          </div>
          <div className="p-gutter-md bg-ivory-95 border border-muted-bronze rounded-xs">
            <span className="font-label text-label-sm uppercase text-bronze-30 block">
              Revised Contract Value
            </span>
            <span className="font-mono text-headline-sm text-deep-navy tabular-nums mt-1 block">
              {formatPortalCurrency(safeBudget.revisedContractValue, safeBudget.currency)}
            </span>
          </div>
          <div className="p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              Invoiced to Date
            </span>
            <span className="font-mono text-headline-sm text-deep-navy tabular-nums mt-1 block">
              {formatPortalCurrency(safeBudget.invoicedToDate, safeBudget.currency)}
            </span>
          </div>
          <div className="p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              Paid to Date
            </span>
            <span className="font-mono text-headline-sm text-success tabular-nums mt-1 block">
              {formatPortalCurrency(safeBudget.paidToDate, safeBudget.currency)}
            </span>
          </div>
          <div className="p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              Remaining Contract Balance
            </span>
            <span className="font-mono text-headline-sm text-deep-navy tabular-nums mt-1 block">
              {formatPortalCurrency(safeBudget.remainingBalance, safeBudget.currency)}
            </span>
          </div>
        </div>
      </section>

      {/* Payment Milestones */}
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            CONTRACT SCHEDULE OF VALUES
          </span>
          <h2 className="font-headline text-title-lg text-deep-navy">
            Payment Milestone Schedule
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant font-mono text-[10px] uppercase text-bronze-40">
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 pr-4">Milestone</th>
                <th className="py-2 pr-4">Verification Trigger</th>
                <th className="py-2 pr-4">Target Date</th>
                <th className="py-2 pr-4 text-right">Amount</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
              {portalState.paymentMilestones.map((ms) => (
                <tr key={ms.id} className="hover:bg-soft-stone">
                  <td className="py-2.5 pr-3 font-mono text-[12px] text-bronze-40">{ms.code}</td>
                  <td className="py-2.5 pr-4 font-medium text-deep-navy">{ms.title}</td>
                  <td className="py-2.5 pr-4 text-charcoal">{ms.triggerStage}</td>
                  <td className="py-2.5 pr-4 font-mono text-[11px] text-light-outline tabular-nums">
                    {ms.dueDate}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-deep-navy tabular-nums">
                    {formatPortalCurrency(ms.amount, safeBudget.currency)}
                  </td>
                  <td className="py-2.5">
                    <span
                      className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase border ${
                        ms.status === 'Paid'
                          ? 'bg-success/10 border-success text-success'
                          : ms.status === 'Due'
                          ? 'bg-ivory-95 border-muted-bronze text-bronze-30'
                          : 'bg-soft-stone border-light-outline-variant text-light-outline'
                      }`}
                    >
                      {ms.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Invoices & Receipts */}
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              BILLING &amp; RECEIPT STATEMENTS
            </span>
            <h2 className="font-headline text-title-lg text-deep-navy">
              Invoices &amp; Payment Receipts
            </h2>
          </div>
          <span className="font-mono text-[10px] uppercase text-light-outline">
            Payments processed through authorized bank wire / escrow
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant font-mono text-[10px] uppercase text-bronze-40">
                <th className="py-2 pr-3">Invoice #</th>
                <th className="py-2 pr-4">Description</th>
                <th className="py-2 pr-3">Issued</th>
                <th className="py-2 pr-3">Due</th>
                <th className="py-2 pr-4 text-right">Billed</th>
                <th className="py-2 pr-4 text-right">Paid</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Statement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
              {portalState.invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-soft-stone">
                  <td className="py-2.5 pr-3 font-mono text-[12px] text-bronze-40 whitespace-nowrap">
                    {inv.invoiceNumber}
                  </td>
                  <td className="py-2.5 pr-4">
                    <p className="font-medium text-deep-navy">{inv.title}</p>
                    {inv.paymentReference && (
                      <p className="font-mono text-[10px] text-success">
                        Receipt Ref: {inv.paymentReference} ({inv.paidAt})
                      </p>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-light-outline tabular-nums whitespace-nowrap">
                    {inv.issuedDate}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-light-outline tabular-nums whitespace-nowrap">
                    {inv.dueDate}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-deep-navy tabular-nums whitespace-nowrap">
                    {formatPortalCurrency(inv.amount, safeBudget.currency)}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-success tabular-nums whitespace-nowrap">
                    {formatPortalCurrency(inv.paidAmount, safeBudget.currency)}
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase border ${invoiceBadge(
                        inv.status
                      )}`}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedInvoice(inv)}
                        className="px-2.5 py-1 border border-light-outline-variant bg-white hover:border-deep-navy rounded-xs font-mono text-[10px] uppercase text-deep-navy cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadInvoice(inv)}
                        className="px-2.5 py-1 bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                      >
                        Download
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Invoice / Payment Authorization Info Modal */}
      {selectedInvoice && (
        <div
          className="fixed inset-0 z-50 bg-navy-10/70 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-light-outline-variant rounded-xs max-w-lg w-full p-gutter-lg shadow-2xl flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-mono text-[10px] uppercase text-bronze-40">
                  {selectedInvoice.invoiceNumber} · MILESTONE {selectedInvoice.milestoneCode}
                </span>
                <h2 className="font-headline text-headline-sm text-deep-navy">
                  {selectedInvoice.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="text-light-outline hover:text-deep-navy cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <ul className="list-disc pl-5 font-body text-body-sm text-charcoal space-y-1">
              {selectedInvoice.lineSummary.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>

            <div className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[12px] space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span>Billed Amount:</span>
                <span>{formatPortalCurrency(selectedInvoice.amount, safeBudget.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span>Paid to Date:</span>
                <span className="text-success">
                  {formatPortalCurrency(selectedInvoice.paidAmount, safeBudget.currency)}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-deep-navy border-t border-light-outline-variant pt-1">
                <span>Balance Remaining:</span>
                <span>
                  {formatPortalCurrency(
                    Math.max(0, selectedInvoice.amount - selectedInvoice.paidAmount),
                    safeBudget.currency
                  )}
                </span>
              </div>
            </div>

            {selectedInvoice.status !== 'Paid' && (
              <div className="p-gutter-sm bg-ivory-95 border border-muted-bronze rounded-xs font-body text-body-sm text-bronze-30">
                To settle this draw, use your authorized escrow wire instruction reference{' '}
                <strong className="font-mono">{selectedInvoice.invoiceNumber}</strong> or request a
                verified payment link in Messages.
              </div>
            )}

            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="px-gutter-md py-1.5 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-deep-navy cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleDownloadInvoice(selectedInvoice)}
                className="px-gutter-md py-1.5 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Download Statement
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
