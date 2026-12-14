import React, { useState } from 'react';
import { Play, RotateCcw, ShieldCheck, Sliders, X } from 'lucide-react';
import {
  ClashRuleConfig,
  ClashRulePresetId,
  DisciplineId,
  FloorLevel,
} from '../../cad/types';
import {
  ALL_DISCIPLINES,
  createClashRulePreset,
  DISCIPLINE_PAIRS,
  makePairKey,
} from '../../engines/clash-detection/clashRules';

interface ClashRulesPanelProps {
  rules: ClashRuleConfig;
  floors: FloorLevel[];
  onSaveAndRun: (rules: ClashRuleConfig) => void;
}

type CategoryKey = keyof ClashRuleConfig['enabledCategories'];

const CATEGORY_OPTIONS: { key: CategoryKey; label: string }[] = [
  { key: 'walls', label: 'Walls' },
  { key: 'openings', label: 'Doors & Windows' },
  { key: 'structure', label: 'Structural' },
  { key: 'electrical', label: 'Electrical' },
  { key: 'plumbing', label: 'Plumbing' },
  { key: 'hvac', label: 'HVAC' },
  { key: 'interior', label: 'Interior' },
];

const PRESETS: { id: ClashRulePresetId; label: string; desc: string }[] = [
  {
    id: 'full-6-discipline',
    label: 'Full 6-Discipline Audit',
    desc: 'All MEP, Structural, Architectural & Interior cross-checks',
  },
  {
    id: 'mep-vs-structure',
    label: 'MEP vs Structure',
    desc: 'Focus on Pipes, Ducts & Trays vs Beams, Columns & Slabs',
  },
  {
    id: 'ceiling-plenum',
    label: 'Ceiling Plenum Check',
    desc: 'Elevated HVAC/Plumbing/Electrical congestion audit (75mm clearance)',
  },
  {
    id: 'arch-egress',
    label: 'Arch & Egress Clearance',
    desc: 'Walls, Doors, Stairs & Furniture egress checks',
  },
];

export const ClashRulesPanel: React.FC<ClashRulesPanelProps> = ({
  rules,
  floors,
  onSaveAndRun,
}) => {
  const [draft, setDraft] = useState<ClashRuleConfig>(() => JSON.parse(JSON.stringify(rules)));
  const [excludeInput, setExcludeInput] = useState('');

  const applyPreset = (presetId: ClashRulePresetId) => {
    setDraft(createClashRulePreset(presetId, draft.defaultClearanceMm));
  };

  const togglePair = (a: DisciplineId, b: DisciplineId) => {
    const key = makePairKey(a, b);
    setDraft((prev) => ({
      ...prev,
      presetId: 'custom',
      enabledPairs: { ...prev.enabledPairs, [key]: !prev.enabledPairs[key] },
    }));
  };

  const toggleSelf = (d: DisciplineId) => {
    setDraft((prev) => ({
      ...prev,
      presetId: 'custom',
      includeWithinDiscipline: {
        ...prev.includeWithinDiscipline,
        [d]: !prev.includeWithinDiscipline[d],
      },
    }));
  };

  const toggleCategory = (cat: CategoryKey) => {
    setDraft((prev) => ({
      ...prev,
      enabledCategories: {
        ...prev.enabledCategories,
        [cat]: !prev.enabledCategories[cat],
      },
    }));
  };

  const toggleFloor = (floorId: string) => {
    setDraft((prev) => {
      const exists = prev.floorFilterIds.includes(floorId);
      return {
        ...prev,
        floorFilterIds: exists
          ? prev.floorFilterIds.filter((f) => f !== floorId)
          : [...prev.floorFilterIds, floorId],
      };
    });
  };

  const addExcludedId = () => {
    const id = excludeInput.trim();
    if (!id) return;
    setDraft((prev) => ({
      ...prev,
      excludedElementIds: prev.excludedElementIds.includes(id)
        ? prev.excludedElementIds
        : [...prev.excludedElementIds, id],
    }));
    setExcludeInput('');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-soft-stone p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header Bar */}
        <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-lg text-deep-navy flex items-center gap-2">
              <Sliders className="w-4 h-4 text-muted-bronze" />
              Clash Rules Configuration Matrix
            </h2>
            <p className="text-xs text-charcoal/70 mt-0.5">
              Configure discipline collision pairs, within-discipline rules, per-pair clearance tolerances, scope filters, and intentional contact suppression.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDraft(createClashRulePreset('full-6-discipline', 50))}
              className="px-3 py-1.5 bg-white border border-[#C6BDB0] rounded-[2px] text-xs font-medium text-deep-navy hover:border-muted-bronze flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Default
            </button>
            <button
              onClick={() => onSaveAndRun(draft)}
              className="px-4 py-1.5 bg-deep-navy text-white rounded-[2px] text-xs font-semibold hover:bg-deep-navy/90 flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 text-muted-bronze" /> Save Rules & Run Check
            </button>
          </div>
        </div>

        {/* Presets */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p.id)}
              className={`text-left p-3 border rounded-[2px] transition-colors ${
                draft.presetId === p.id
                  ? 'bg-deep-navy text-white border-deep-navy'
                  : 'bg-white text-deep-navy border-[#C6BDB0] hover:border-muted-bronze'
              }`}
            >
              <div className="text-xs font-semibold">{p.label}</div>
              <div
                className={`text-[10px] mt-1 ${
                  draft.presetId === p.id ? 'text-warm-ivory/80' : 'text-charcoal/65'
                }`}
              >
                {p.desc}
              </div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Discipline Pair Matrix */}
          <div className="lg:col-span-2 bg-white border border-[#C6BDB0] rounded-[2px] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-deep-navy">
                Discipline Pair & Within-Discipline Checks
              </h3>
              <span className="text-[10px] font-mono text-charcoal/60">
                15 Cross-Discipline Pairs · 6 Within-Discipline
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="border-b border-[#C6BDB0]">
                    <th className="py-1.5 px-2 text-left font-mono text-[10px] text-charcoal/65">
                      Discipline
                    </th>
                    {ALL_DISCIPLINES.map((d) => (
                      <th
                        key={d}
                        className="py-1.5 px-2 text-center font-mono text-[10px] text-deep-navy"
                      >
                        {d.slice(0, 4)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ALL_DISCIPLINES.map((rowDisc, rIdx) => (
                    <tr key={rowDisc} className="border-b border-[#C6BDB0]/45">
                      <td className="py-1.5 px-2 font-semibold text-deep-navy">{rowDisc}</td>
                      {ALL_DISCIPLINES.map((colDisc, cIdx) => {
                        if (cIdx < rIdx) {
                          return (
                            <td
                              key={colDisc}
                              className="py-1.5 px-2 text-center text-charcoal/25"
                            >
                              ·
                            </td>
                          );
                        }
                        if (cIdx === rIdx) {
                          const enabled = draft.includeWithinDiscipline[rowDisc];
                          return (
                            <td key={colDisc} className="py-1.5 px-2 text-center">
                              <button
                                onClick={() => toggleSelf(rowDisc)}
                                title={`Within ${rowDisc}`}
                                className={`w-7 h-6 text-[10px] font-mono rounded-[2px] border ${
                                  enabled
                                    ? 'bg-muted-bronze text-white border-muted-bronze'
                                    : 'bg-soft-stone text-charcoal/50 border-[#C6BDB0]'
                                }`}
                              >
                                {enabled ? 'SELF' : 'OFF'}
                              </button>
                            </td>
                          );
                        }
                        const key = makePairKey(rowDisc, colDisc);
                        const enabled = draft.enabledPairs[key] ?? true;
                        return (
                          <td key={colDisc} className="py-1.5 px-2 text-center">
                            <button
                              onClick={() => togglePair(rowDisc, colDisc)}
                              className={`w-7 h-6 text-[10px] font-mono rounded-[2px] border ${
                                enabled
                                  ? 'bg-deep-navy text-white border-deep-navy'
                                  : 'bg-white text-charcoal/40 border-[#C6BDB0]'
                              }`}
                            >
                              {enabled ? 'ON' : 'OFF'}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Per-Pair Custom Clearances */}
            <div className="pt-3 border-t border-[#C6BDB0]/60 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-deep-navy">
                Enabled Pair Minimum Clearance Overrides (mm)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                {DISCIPLINE_PAIRS.filter((p) => draft.enabledPairs[p.key]).map((p) => {
                  const val =
                    draft.disciplinePairClearanceMm?.[p.key] ?? draft.defaultClearanceMm;
                  return (
                    <div
                      key={p.key}
                      className="flex items-center justify-between gap-2 px-2 py-1 bg-soft-stone border border-[#C6BDB0] rounded-[2px] text-[10px]"
                    >
                      <span className="font-medium text-deep-navy truncate">
                        {p.a.slice(0, 5)} × {p.b.slice(0, 5)}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        step={5}
                        value={val}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            disciplinePairClearanceMm: {
                              ...(prev.disciplinePairClearanceMm || {}),
                              [p.key]: Math.max(0, Number(e.target.value) || 0),
                            },
                          }))
                        }
                        className="w-16 h-6 px-1.5 bg-white border border-[#C6BDB0] rounded-[2px] font-mono text-right"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Tolerances, Scope & Exclusions */}
          <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-4 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-deep-navy flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-muted-bronze" />
              Tolerances & Scope
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] text-charcoal/70 block mb-1">
                  Default Clearance (mm)
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  step={5}
                  value={draft.defaultClearanceMm}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      defaultClearanceMm: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full h-8 px-2 border border-[#C6BDB0] rounded-[2px] font-mono text-xs"
                />
              </div>
              <div>
                <label className="text-[10px] text-charcoal/70 block mb-1">
                  Hard Clash Tol. (mm)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={1}
                  value={draft.hardClashToleranceMm}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      hardClashToleranceMm: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full h-8 px-2 border border-[#C6BDB0] rounded-[2px] font-mono text-xs"
                />
              </div>
            </div>

            <label className="flex items-start gap-2 p-2.5 bg-soft-stone border border-[#C6BDB0] rounded-[2px] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.ignoreIntentionalContacts}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, ignoreIntentionalContacts: e.target.checked }))
                }
                className="mt-0.5 accent-deep-navy"
              />
              <div>
                <div className="text-[11px] font-semibold text-deep-navy">
                  Suppress Intentional Contacts
                </div>
                <div className="text-[10px] text-charcoal/65">
                  Ignore doors/windows hosted in walls, joined wall corners, beams bearing on columns, and explicitly connected MEP terminals.
                </div>
              </div>
            </label>

            {/* Floor Scope */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-deep-navy mb-1.5">
                Floor Scope (empty = all)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {floors.map((f) => {
                  const active = draft.floorFilterIds.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      onClick={() => toggleFloor(f.id)}
                      className={`px-2 py-1 text-[10px] rounded-[2px] border ${
                        active
                          ? 'bg-deep-navy text-white border-deep-navy'
                          : 'bg-soft-stone text-deep-navy border-[#C6BDB0]'
                      }`}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category Scope */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-deep-navy mb-1.5">
                Included Categories
              </div>
              <div className="flex flex-wrap gap-1">
                {CATEGORY_OPTIONS.map((cat) => {
                  const active = draft.enabledCategories[cat.key];
                  return (
                    <button
                      key={cat.key}
                      onClick={() => toggleCategory(cat.key)}
                      className={`px-2 py-0.5 text-[10px] rounded-[2px] border ${
                        active
                          ? 'bg-muted-bronze text-white border-muted-bronze'
                          : 'bg-white text-charcoal/75 border-[#C6BDB0]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Excluded Elements */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-deep-navy mb-1.5">
                Excluded Component IDs
              </div>
              <div className="flex gap-1.5 mb-2">
                <input
                  value={excludeInput}
                  onChange={(e) => setExcludeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addExcludedId();
                  }}
                  placeholder="e.g. RT-304 or W-101"
                  className="flex-1 h-7 px-2 border border-[#C6BDB0] rounded-[2px] font-mono text-[10px]"
                />
                <button
                  onClick={addExcludedId}
                  className="px-2.5 h-7 bg-deep-navy text-white rounded-[2px] text-[10px]"
                >
                  Exclude
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {draft.excludedElementIds.map((id) => (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-soft-stone border border-[#C6BDB0] rounded-[2px] font-mono text-[10px]"
                  >
                    {id}
                    <button
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          excludedElementIds: p.excludedElementIds.filter((x) => x !== id),
                        }))
                      }
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
                {draft.excludedElementIds.length === 0 && (
                  <span className="text-[10px] text-charcoal/55">
                    No components excluded.
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
