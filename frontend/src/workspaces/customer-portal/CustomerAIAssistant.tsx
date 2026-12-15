import React, { useState } from 'react';
import { queryBuildingAssistant } from '../../api/assistantClient';
import { formatPortalCurrency } from '../../services/customerPortalService';
import type {
  CustomerDocumentRecord,
  ProjectCustomerPortalState,
} from '../../types/customerPortal';
import type { DerivedProgressMetrics } from './customerPortalHooks';
import { useCustomerPortalData } from './customerPortalHooks';

export interface CustomerAssistantAnswer {
  answer: string;
  provenance: 'Confirmed Customer Record' | 'Estimate / Pending Review' | 'Restricted Boundary';
  refs: string[];
}

export function answerCustomerQuestion(params: {
  question: string;
  projectName: string;
  portalState: ProjectCustomerPortalState;
  progressMetrics: DerivedProgressMetrics;
  authorizedDocs: CustomerDocumentRecord[];
  revisedContractValue: number;
  remainingBalance: number;
  currency: 'USD' | 'INR' | 'CHF';
}): CustomerAssistantAnswer {
  const q = params.question.trim().toLowerCase();

  // Confidential boundary check
  if (
    q.includes('profit') ||
    q.includes('margin') ||
    q.includes('supplier') ||
    q.includes('quote') ||
    q.includes('internal note') ||
    q.includes('clash')
  ) {
    return {
      answer:
        'Internal contractor margins, supplier quotations, internal coordination clashes, and unapproved engineering drafts are confidential and not part of the Customer Portal. I can share your contracted owner price, approved variations, payment invoices, or PM-verified site milestones.',
      provenance: 'Restricted Boundary',
      refs: ['Customer Privacy Boundary'],
    };
  }

  if (q.includes('finish') || q.includes('work') || q.includes('complete') || q.includes('when')) {
    const delayed = params.portalState.milestones.find((m) => m.status === 'Delayed');
    return {
      answer: `Your target completion date in the baseline schedule is ${params.portalState.targetCompletionDate} (Estimate — subject to pending approvals).${
        delayed
          ? ` Currently, "${delayed.title}" notes a recorded dependency: ${delayed.delayReason}`
          : ''
      }`,
      provenance: 'Estimate / Pending Review',
      refs: ['Project Timeline', `Target ${params.portalState.targetCompletionDate}`],
    };
  }

  if (q.includes('pay') || q.includes('budget') || q.includes('invoice') || q.includes('cost') || q.includes('balance')) {
    const dueInv = params.portalState.invoices.find(
      (i) => i.status === 'Due' || i.status === 'Overdue'
    );
    return {
      answer: `Revised contracted total is ${formatPortalCurrency(
        params.revisedContractValue,
        params.currency
      )}, with ${formatPortalCurrency(
        params.portalState.budget.paidToDate,
        params.currency
      )} paid and ${formatPortalCurrency(
        params.remainingBalance,
        params.currency
      )} remaining.${
        dueInv
          ? ` Next open invoice: ${dueInv.invoiceNumber} (${formatPortalCurrency(
              dueInv.amount - dueInv.paidAmount,
              params.currency
            )} due ${dueInv.dueDate}).`
          : ' No invoices are currently due.'
      }`,
      provenance: 'Confirmed Customer Record',
      refs: ['Budget & Payments', params.portalState.budget.contractReference],
    };
  }

  if (q.includes('approv') || q.includes('decision') || q.includes('pending')) {
    const pending = params.portalState.approvals.filter(
      (a) =>
        a.status === 'Submitted' ||
        a.status === 'Under Review' ||
        a.status === 'Clarification Required'
    );
    return {
      answer:
        pending.length === 0
          ? 'You currently have 0 pending client approvals.'
          : `You have ${pending.length} approval item(s) awaiting review: ${pending
              .map((p) => `${p.requestCode} (${p.title}, due ${p.deadlineDate})`)
              .join('; ')}.`,
      provenance: 'Confirmed Customer Record',
      refs: pending.map((p) => p.requestCode),
    };
  }

  if (q.includes('progress') || q.includes('stage') || q.includes('site')) {
    return {
      answer: `Confirmed PM-verified physical construction progress is ${params.progressMetrics.pmVerifiedConstructionPct}% (active stage: ${params.portalState.currentConstructionStage}). Contractor-submitted claims sit at ${params.progressMetrics.contractorSubmittedConstructionPct}%, while design readiness is tracked separately at ${params.progressMetrics.designProgressPct}%.`,
      provenance: 'Confirmed Customer Record',
      refs: ['Construction Progress', 'Latest Site Update'],
    };
  }

  if (q.includes('material') || q.includes('floor') || q.includes('kitchen') || q.includes('finish')) {
    const baselines = params.portalState.materialSelections
      .filter((m) => m.isCurrentBaseline)
      .slice(0, 4)
      .map((m) => `${m.category}: ${m.name} (${m.approvalStatus})`);
    return {
      answer: `Confirmed baseline finishes include: ${baselines.join('; ')}. You can compare alternatives in the Design & Material Selection Center.`,
      provenance: 'Confirmed Customer Record',
      refs: ['Design & Material Selection'],
    };
  }

  return {
    answer: `For ${params.projectName}: PM-verified build progress is ${params.progressMetrics.pmVerifiedConstructionPct}%, you have ${params.authorizedDocs.length} authorized document(s), and ${
      params.portalState.approvals.filter(
        (a) => a.status === 'Submitted' || a.status === 'Under Review'
      ).length
    } pending approval(s). Ask about completion timeline, payments, approvals, site progress, or selected materials.`,
    provenance: 'Confirmed Customer Record',
    refs: ['Customer Portal Summary'],
  };
}

interface CustomerAIAssistantProps {
  open: boolean;
  onClose: () => void;
}

const SAMPLE_QUESTIONS = [
  'What is my verified construction progress?',
  'Which approvals are waiting on me?',
  'What is due on my budget and invoices?',
  'When will the project finish?',
];

export const CustomerAIAssistant: React.FC<CustomerAIAssistantProps> = ({ open, onClose }) => {
  const {
    activeProject,
    portalState,
    progressMetrics,
    authorizedDocuments,
    safeBudget,
  } = useCustomerPortalData();

  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<
    Array<{
      id: string;
      role: 'user' | 'assistant';
      text: string;
      provenance?: string;
      refs?: string[];
    }>
  >([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hello! I answer questions strictly from your authorized ${activeProject.name} client records and clearly distinguish confirmed records from schedule estimates.`,
      provenance: 'Confirmed Customer Record',
      refs: ['Customer Portal Grounding'],
    },
  ]);
  const [loadingAi, setLoadingAi] = useState(false);

  if (!open) return null;

  const askQuestion = async (text: string, useLiveModel: boolean) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMsg = { id: `U-${Date.now()}`, role: 'user' as const, text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setPrompt('');

    const deterministic = answerCustomerQuestion({
      question: trimmed,
      projectName: activeProject.name,
      portalState,
      progressMetrics,
      authorizedDocs: authorizedDocuments,
      revisedContractValue: safeBudget.revisedContractValue,
      remainingBalance: safeBudget.remainingBalance,
      currency: safeBudget.currency,
    });

    if (!useLiveModel || deterministic.provenance === 'Restricted Boundary') {
      setMessages((prev) => [
        ...prev,
        {
          id: `A-${Date.now()}`,
          role: 'assistant',
          text: deterministic.answer,
          provenance: deterministic.provenance,
          refs: deterministic.refs,
        },
      ]);
      return;
    }

    setLoadingAi(true);
    try {
      const sanitizedContext = JSON.stringify({
        project: activeProject.name,
        pmVerifiedProgressPct: progressMetrics.pmVerifiedConstructionPct,
        targetCompletionEstimate: portalState.targetCompletionDate,
        revisedContractValue: safeBudget.revisedContractValue,
        remainingBalance: safeBudget.remainingBalance,
        pendingApprovals: portalState.approvals
          .filter((a) => a.status === 'Submitted' || a.status === 'Under Review')
          .map((a) => ({ code: a.requestCode, title: a.title, due: a.deadlineDate })),
      });

      const res = await queryBuildingAssistant({
        prompt: `Answer concisely for the homeowner using ONLY this authorized context (do not invent costs or dates; clearly distinguish confirmed facts vs estimates): ${trimmed}`,
        history: [],
        projectContext: sanitizedContext,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `A-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          provenance: res.uncertaintyNote ? 'Estimate / Pending Review' : 'Confirmed Customer Record',
          refs: res.refs,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `A-${Date.now()}`,
          role: 'assistant',
          text: deterministic.answer,
          provenance: deterministic.provenance,
          refs: deterministic.refs,
        },
      ]);
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div
      className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white border-l border-light-outline-variant shadow-2xl flex flex-col"
      role="dialog"
      aria-label="Customer Project Assistant"
    >
      <div className="px-gutter-md py-gutter-sm bg-deep-navy text-warm-ivory flex items-center justify-between border-b border-navy-20">
        <div>
          <span className="font-mono text-[10px] uppercase text-bronze-80 block">
            CLIENT-SAFE PROJECT GUIDE
          </span>
          <h2 className="font-headline text-title-lg text-white">Customer Project Assistant</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-warm-ivory hover:text-white cursor-pointer"
          aria-label="Close assistant"
        >
          <span className="material-symbols-outlined">close</span>
        </button>
      </div>

      <div className="p-gutter-sm bg-ivory-95 border-b border-light-outline-variant flex flex-wrap gap-1.5">
        {SAMPLE_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => askQuestion(q, false)}
            className="px-2 py-1 bg-white border border-light-outline-variant hover:border-muted-bronze rounded-xs font-body text-[11px] text-deep-navy cursor-pointer text-left"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-gutter-md flex flex-col gap-gutter-sm">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`p-gutter-sm border rounded-xs ${
              m.role === 'user'
                ? 'bg-deep-navy text-white border-deep-navy ml-6'
                : 'bg-soft-stone text-deep-navy border-light-outline-variant mr-6'
            }`}
          >
            {m.provenance && (
              <span className="font-mono text-[9px] uppercase text-bronze-40 block mb-1">
                {m.provenance}
              </span>
            )}
            <p className="font-body text-body-sm whitespace-pre-wrap">{m.text}</p>
            {m.refs && m.refs.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {m.refs.map((r) => (
                  <span
                    key={r}
                    className="px-1.5 py-0.5 bg-white border border-light-outline-variant font-mono text-[9px] text-bronze-40 rounded-xs"
                  >
                    {r}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
        {loadingAi && (
          <p className="font-mono text-[11px] text-light-outline">
            Checking authorized project records...
          </p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          askQuestion(prompt, true);
        }}
        className="p-gutter-md border-t border-light-outline-variant bg-soft-stone flex gap-gutter-xs"
      >
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask about progress, approvals, or payments..."
          className="flex-1 px-gutter-sm py-1.5 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-deep-navy"
        />
        <button
          type="submit"
          disabled={loadingAi}
          className="px-gutter-md py-1.5 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
        >
          Ask
        </button>
      </form>
    </div>
  );
};
