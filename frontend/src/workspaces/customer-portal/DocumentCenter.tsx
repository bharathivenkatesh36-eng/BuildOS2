import React, { useMemo, useState } from 'react';
import { downloadCustomerDocumentSummary } from '../../services/customerPortalService';
import type { CustomerDocumentCategory, CustomerDocumentRecord } from '../../types/customerPortal';
import { useCustomerPortalData } from './customerPortalHooks';

const DOC_CATEGORIES: Array<'ALL' | CustomerDocumentCategory> = [
  'ALL',
  'Approved Architectural Drawings',
  'Approved Structural Drawings',
  'Approved MEP Drawings',
  'Interior Design Drawings',
  'Contract Documents',
  'Specifications',
  'Material Approvals',
  'Invoices & Receipts',
  'Inspection Reports',
  'Progress Reports',
  'Handover Package',
];

export const DocumentCenter: React.FC = () => {
  const { activeProject, authorizedDocuments } = useCustomerPortalData();
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | CustomerDocumentCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewDoc, setPreviewDoc] = useState<CustomerDocumentRecord | null>(null);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return authorizedDocuments.filter((doc) => {
      if (categoryFilter !== 'ALL' && doc.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && doc.status !== statusFilter) return false;
      if (
        q &&
        !doc.title.toLowerCase().includes(q) &&
        !doc.docCode.toLowerCase().includes(q) &&
        !doc.summary.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [authorizedDocuments, categoryFilter, statusFilter, searchQuery]);

  const handleDownload = (doc: CustomerDocumentRecord) => {
    downloadCustomerDocumentSummary(doc, activeProject.name);
    setDownloadNotice(`Downloaded ${doc.docCode} (${doc.revision})`);
    setTimeout(() => setDownloadNotice(null), 3000);
  };

  const statusStyle = (status: CustomerDocumentRecord['status']) => {
    switch (status) {
      case 'Approved':
        return 'bg-success/10 border-success text-success';
      case 'Published':
        return 'bg-ivory-95 border-muted-bronze text-bronze-30';
      case 'Shared':
        return 'bg-soft-stone border-light-outline-variant text-deep-navy';
      case 'Superseded':
        return 'bg-error/10 border-error text-error';
      default:
        return 'bg-soft-stone border-light-outline-variant text-light-outline';
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              CUSTOMER-AUTHORIZED DOCUMENT CONTROL
            </span>
            <h1 className="font-headline text-headline-sm text-deep-navy">
              Authorized Drawings, Specs &amp; Reports
            </h1>
            <p className="font-body text-body-sm text-light-outline mt-1">
              Shows strictly customer-authorized records. Internal engineering drafts and supplier
              rate sheets are excluded.
            </p>
          </div>
          {downloadNotice && (
            <span className="font-mono text-[11px] text-success px-2.5 py-1 border border-success bg-success/10 rounded-xs">
              {downloadNotice}
            </span>
          )}
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
          <div className="md:col-span-5">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by code, drawing title, or keyword..."
              aria-label="Search authorized documents"
              className="w-full px-gutter-sm py-2 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-deep-navy"
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | CustomerDocumentCategory)}
              aria-label="Filter by document category"
              className="w-full px-gutter-sm py-2 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
            >
              {DOC_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'ALL' ? 'All Authorized Categories' : cat}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by document status"
              className="w-full px-gutter-sm py-2 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="Approved">Approved</option>
              <option value="Published">Published</option>
              <option value="Shared">Shared</option>
              <option value="Superseded">Superseded</option>
            </select>
          </div>
        </div>
      </section>

      {/* Document Register Table */}
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-md">
        {filteredDocs.length === 0 ? (
          <div className="py-gutter-xl text-center">
            <p className="font-body text-body-md text-charcoal">
              No authorized documents match your current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('ALL');
                setStatusFilter('ALL');
                setSearchQuery('');
              }}
              className="mt-3 px-gutter-md py-1.5 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-deep-navy cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant font-mono text-[10px] uppercase text-bronze-40">
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-4">Document Title</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-3">Rev</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Issued</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                {filteredDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-soft-stone">
                    <td className="py-2.5 pr-3 font-mono text-[12px] text-bronze-40 whitespace-nowrap">
                      {doc.docCode}
                    </td>
                    <td className="py-2.5 pr-4">
                      <p className="font-medium text-deep-navy">{doc.title}</p>
                      <p className="text-[12px] text-light-outline line-clamp-1">{doc.summary}</p>
                    </td>
                    <td className="py-2.5 pr-4 text-charcoal whitespace-nowrap">{doc.category}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-deep-navy tabular-nums whitespace-nowrap">
                      {doc.revision}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase border ${statusStyle(
                          doc.status
                        )}`}
                      >
                        {doc.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-light-outline tabular-nums whitespace-nowrap">
                      {doc.issuedDate}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="px-2.5 py-1 border border-light-outline-variant bg-white hover:border-deep-navy rounded-xs font-mono text-[10px] uppercase text-deep-navy cursor-pointer"
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(doc)}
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
        )}
      </section>

      {/* Preview & Revision History Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-navy-10/70 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-light-outline-variant rounded-xs max-w-2xl w-full p-gutter-lg shadow-2xl flex flex-col gap-gutter-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2 border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-mono text-[10px] uppercase text-bronze-40">
                  {previewDoc.docCode} · {previewDoc.category}
                </span>
                <h2 className="font-headline text-headline-sm text-deep-navy">
                  {previewDoc.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="text-light-outline hover:text-deep-navy cursor-pointer"
                aria-label="Close document preview"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm bg-soft-stone p-gutter-sm border border-light-outline-variant rounded-xs font-body text-body-sm">
              <div>
                <span className="font-mono text-[10px] uppercase text-light-outline block">
                  Revision
                </span>
                <span className="font-mono text-deep-navy">{previewDoc.revision}</span>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase text-light-outline block">
                  Status
                </span>
                <span className="font-mono text-deep-navy">{previewDoc.status}</span>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase text-light-outline block">
                  Issued By
                </span>
                <span className="text-deep-navy">{previewDoc.issuedBy}</span>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase text-light-outline block">
                  Package Size
                </span>
                <span className="font-mono text-deep-navy">{previewDoc.fileSizeLabel}</span>
              </div>
            </div>

            <div>
              <h3 className="font-label text-label-sm uppercase text-bronze-40 mb-1">
                Document Scope Summary
              </h3>
              <p className="font-body text-body-sm text-charcoal">{previewDoc.summary}</p>
            </div>

            <div>
              <h3 className="font-label text-label-sm uppercase text-bronze-40 mb-2">
                Revision History
              </h3>
              {previewDoc.revisionHistory.length === 0 ? (
                <p className="font-body text-body-sm text-light-outline">Initial release.</p>
              ) : (
                <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-xs">
                  {previewDoc.revisionHistory.map((rev, idx) => (
                    <div
                      key={`${rev.revision}-${idx}`}
                      className="p-gutter-sm flex flex-wrap items-center justify-between gap-2 font-body text-body-sm"
                    >
                      <div>
                        <span className="font-mono text-[11px] font-medium text-deep-navy">
                          {rev.revision}
                        </span>
                        <span className="mx-2 text-light-outline">·</span>
                        <span className="text-charcoal">{rev.note}</span>
                      </div>
                      <span className="font-mono text-[10px] text-light-outline tabular-nums">
                        {rev.date} · {rev.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-gutter-sm border-t border-light-outline-variant flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-gutter-md py-1.5 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-deep-navy cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleDownload(previewDoc)}
                className="px-gutter-md py-1.5 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Download Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
