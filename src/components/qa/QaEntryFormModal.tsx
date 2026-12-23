import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Link2, Loader2, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useAkrmna } from '../../context/AkrmnaContext';
import {
  QA_CATEGORY_FIELD_SPECS,
  calculateStudentCompletionKaram,
  createEmptyCategoryFields,
} from '../../lib/qaCalculations';
import type {
  QaCategory,
  QaCategoryFieldsUnion,
  QaPatentRecord,
  QaResearchEntry,
} from '../../types/akrmna';

interface QaEntryFormModalProps {
  open: boolean;
  initialEntry?: QaResearchEntry | null;
  defaultCategory?: QaCategory;
  onClose: () => void;
  onSaved: (entry: QaResearchEntry) => void;
}

const CATEGORIES: QaCategory[] = ['Materials', 'Engineering', 'Programming', 'Healthcare'];

export const QaEntryFormModal: React.FC<QaEntryFormModalProps> = ({
  open,
  initialEntry,
  defaultCategory = 'Materials',
  onClose,
  onSaved,
}) => {
  const {
    currentUser,
    qaEntries,
    saveQaResearchEntry,
    runQaPatentCheck,
  } = useAkrmna();

  const [category, setCategory] = useState<QaCategory>(initialEntry?.category || defaultCategory);
  const [sourceNumber, setSourceNumber] = useState<string>(
    initialEntry?.sourceNumber ||
      `SRC-${(initialEntry?.category || defaultCategory).slice(0, 3).toUpperCase()}-${String(qaEntries.length + 101)}`
  );
  const [fields, setFields] = useState<Record<string, string>>(() => {
    const base = initialEntry
      ? (initialEntry.fields as unknown as Record<string, string>)
      : (createEmptyCategoryFields(defaultCategory, '') as unknown as Record<string, string>);
    return { ...base };
  });
  const [linkedSourceNumbers, setLinkedSourceNumbers] = useState<string[]>(
    initialEntry?.linkedSourceNumbers || []
  );
  const [addedValueScore, setAddedValueScore] = useState<number>(initialEntry?.addedValueScore || 6);
  const [ethicalConfirmed, setEthicalConfirmed] = useState<boolean>(
    Boolean(initialEntry?.ethicalReviewConfirmed)
  );
  const [ethicalNote, setEthicalNote] = useState<string>(initialEntry?.ethicalReviewNote || '');
  const [patentInfo, setPatentInfo] = useState<QaPatentRecord | undefined>(initialEntry?.patentInfo);
  const [revisionReason, setRevisionReason] = useState<string>('');
  const [checkingPatent, setCheckingPatent] = useState(false);
  const [saving, setSaving] = useState(false);

  const fieldDefs = useMemo(() => QA_CATEGORY_FIELD_SPECS[category], [category]);
  const completionFee = calculateStudentCompletionKaram(addedValueScore);

  const handleCategorySwitch = (nextCat: QaCategory) => {
    if (initialEntry) return;
    setCategory(nextCat);
    const prefix = nextCat === 'Healthcare' ? 'HLT' : nextCat.slice(0, 3).toUpperCase();
    const nextSrc = `SRC-${prefix}-${String(qaEntries.length + 101)}`;
    setSourceNumber(nextSrc);
    setFields(createEmptyCategoryFields(nextCat, nextSrc) as unknown as Record<string, string>);
  };

  const handleFieldChange = (key: string, val: string) => {
    if (key === 'sourceNumber') {
      setSourceNumber(val);
    }
    setFields((prev) => ({ ...prev, [key]: val }));
  };

  const toggleLinkedSource = (src: string) => {
    setLinkedSourceNumbers((prev) =>
      prev.includes(src) ? prev.filter((x) => x !== src) : [...prev, src]
    );
  };

  const handleRunPatentCheck = async () => {
    const primaryName =
      fields.materialName || fields.productName || fields.programName || fields.conditionName || '';
    const summaryText =
      fields.functions ||
      fields.treatmentFunctions ||
      fields.applicationsAndUsage ||
      fields.applicationsAndIndications ||
      primaryName;
    setCheckingPatent(true);
    try {
      const result = await runQaPatentCheck({
        sourceNumber: sourceNumber.trim(),
        category,
        name: primaryName.trim(),
        summary: summaryText.trim(),
        authorName: currentUser.displayName,
      });
      if (result) setPatentInfo(result);
    } finally {
      setCheckingPatent(false);
    }
  };

  const handleClaimUnpatentedAsCreatorPatent = () => {
    const patRef = `AKRMNA-PAT-${sourceNumber.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')}`;
    setPatentInfo({
      checkedAt: new Date().toISOString(),
      isPatented: true,
      patentStatusLabel: 'Akrmna Creator Patent (20% Commercial Share)',
      patentOwnerName: currentUser.displayName,
      patentOwnerUid: currentUser.uid,
      patentOwnerUin: currentUser.uin,
      patentNumberOrRef: patRef,
      patentSummary: `Creator-registered Akrmna Patent on ${sourceNumber.trim().toUpperCase()}: entitles ${currentUser.displayName} (${currentUser.uin}) to 20% share of net profits from anyone using or commercializing this method.`,
      royaltySharePct: 20,
      patentSource: 'creator_claimed',
      claimedByAuthor: true,
    });
  };

  const handleSubmit = async (submitForReview: boolean) => {
    setSaving(true);
    try {
      const saved = await saveQaResearchEntry(
        {
          id: initialEntry?.id,
          sourceNumber,
          category,
          fields: { ...fields, sourceNumber: sourceNumber.trim().toUpperCase() } as unknown as QaCategoryFieldsUnion,
          linkedSourceNumbers,
          addedValueScore,
          ethicalReviewConfirmed: category === 'Healthcare' ? ethicalConfirmed : undefined,
          ethicalReviewNote: category === 'Healthcare' ? ethicalNote : undefined,
          patentInfo,
          submitForReview,
        },
        initialEntry?.workflowStatus === 'Approved' ? revisionReason : undefined
      );
      if (saved) {
        onSaved(saved);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5 overflow-y-auto">
      <div className="ak-surface w-full max-w-4xl rounded-2xl border border-[#C5A059]/60 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--ak-border)] ak-gold-container-soft">
          <div>
            <h2 className="font-cinzel text-base sm:text-lg font-bold">
              {initialEntry ? `Update Research Entry · ${initialEntry.sourceNumber}` : 'Publish New Research & Hands-On Entry'}
            </h2>
            <p className="text-xs ak-text-muted">
              Structured {fieldDefs.length}-field specification with Source Number cross-linking & AI Patent Verification.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg hover:bg-[#C5A059]/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {/* Category Selection */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  disabled={Boolean(initialEntry)}
                  onClick={() => handleCategorySwitch(cat)}
                  className={`px-3 py-2 rounded-xl border text-left transition-colors ${
                    active
                      ? 'ak-gold-container border-[#C5A059] font-semibold'
                      : 'border-[var(--ak-border)] hover:border-[#C5A059]/70'
                  } ${initialEntry ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <div className="text-xs font-bold">{cat}</div>
                  <div className="text-[11px] opacity-80">
                    {QA_CATEGORY_FIELD_SPECS[cat].length} fields
                  </div>
                </button>
              );
            })}
          </div>

          {/* All Numbered Category Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {fieldDefs.map((def) => {
              const val = def.key === 'sourceNumber' ? sourceNumber : (fields[def.key] || '');
              return (
                <div
                  key={def.key}
                  className={def.multiline ? 'md:col-span-2 space-y-1' : 'space-y-1'}
                >
                  <label className="block font-semibold text-xs">
                    <span className="font-mono-num text-[#B89246] mr-1.5">{def.no}.</span>
                    {def.label}
                    {def.key === 'sourceNumber' && (
                      <span className="ml-1.5 text-[11px] font-normal ak-text-muted">(Unique Record ID)</span>
                    )}
                  </label>
                  {def.multiline ? (
                    <textarea
                      rows={2}
                      value={val}
                      onChange={(e) => handleFieldChange(def.key, e.target.value)}
                      placeholder={def.placeholder}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--ak-border)] bg-transparent focus:border-[#C5A059] outline-none text-xs"
                    />
                  ) : (
                    <input
                      type={def.isUrl ? 'url' : 'text'}
                      value={val}
                      disabled={def.key === 'sourceNumber' && Boolean(initialEntry)}
                      onChange={(e) => handleFieldChange(def.key, e.target.value)}
                      placeholder={def.placeholder}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--ak-border)] bg-transparent focus:border-[#C5A059] outline-none text-xs disabled:opacity-60"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Interconnected Source Numbers */}
          <div className="p-3.5 rounded-xl border border-[var(--ak-border)] space-y-2">
            <div className="flex items-center justify-between">
              <div className="font-semibold flex items-center gap-1.5">
                <Link2 className="w-4 h-4 text-[#B89246]" />
                <span>Connected Source Numbers (Cross-Category Knowledge Links)</span>
              </div>
              <span className="text-[11px] ak-text-muted">
                {linkedSourceNumbers.length} linked
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {qaEntries
                .filter((e) => e.sourceNumber !== sourceNumber.trim().toUpperCase())
                .map((e) => {
                  const selected = linkedSourceNumbers.includes(e.sourceNumber);
                  return (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => toggleLinkedSource(e.sourceNumber)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                        selected
                          ? 'ak-gold-container border-[#C5A059] font-semibold'
                          : 'border-[var(--ak-border)] hover:border-[#C5A059]/70'
                      }`}
                    >
                      <span className="font-mono-num">{e.sourceNumber}</span> · {e.name}
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Added Value Score & Student Completion Funding */}
          <div className="p-3.5 rounded-xl border border-[var(--ak-border)] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#B89246]" />
                <span>Research Added Value & Student Completion Karam Funding</span>
              </div>
              <span className="font-mono-num font-bold text-[#B89246]">
                Value {addedValueScore}/10 · {completionFee} Karam / Student Completion
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={addedValueScore}
              onChange={(e) => setAddedValueScore(Number(e.target.value))}
              className="w-full accent-[#C5A059]"
            />
            <p className="text-[11px] ak-text-muted">
              Students who complete this verified research entry fund <strong>{completionFee} Karam</strong> directly to your UIN ({currentUser.uin}) based on this added value score.
            </p>
          </div>

          {/* AI Patent Check & 20% Royalty Rule */}
          <div className="p-3.5 rounded-xl border border-[var(--ak-border)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#B89246]" />
                  <span>AI Patent Check & 20% Creator Commercial Royalty</span>
                </div>
                <p className="text-[11px] ak-text-muted">
                  Checks active patents. If already patented, owner receives 20% profit share; if unpatented, register as your 20% Akrmna Patent.
                </p>
              </div>
              <button
                type="button"
                disabled={checkingPatent}
                onClick={handleRunPatentCheck}
                className="px-3 py-1.5 rounded-lg ak-gold-container font-semibold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {checkingPatent ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{checkingPatent ? 'Scanning Patents...' : 'Run AI Patent Check'}</span>
              </button>
            </div>

            {patentInfo && (
              <div className="p-3 rounded-lg border border-[#C5A059]/40 bg-[#C5A059]/5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-xs">{patentInfo.patentStatusLabel}</span>
                  <span className="font-mono-num text-[11px] font-bold text-[#B89246]">
                    {patentInfo.patentNumberOrRef || 'UNPATENTED'} · {patentInfo.isPatented ? `${patentInfo.royaltySharePct}% Share` : '0% Royalty'}
                  </span>
                </div>
                <p className="text-[11px] opacity-90">{patentInfo.patentSummary}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span>Patent Owner: <strong>{patentInfo.patentOwnerName}</strong></span>
                  {(!patentInfo.isPatented || patentInfo.patentSource === 'unpatented') && (
                    <button
                      type="button"
                      onClick={handleClaimUnpatentedAsCreatorPatent}
                      className="px-2.5 py-1 rounded-md border border-[#C5A059] text-[#B89246] hover:bg-[#C5A059]/15 font-semibold cursor-pointer"
                    >
                      Register Unpatented Discovery as My 20% Patent
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Healthcare Ethics Requirement */}
          {category === 'Healthcare' && (
            <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/5 space-y-2">
              <div className="font-semibold flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                <ShieldAlert className="w-4 h-4" />
                <span>Healthcare Safety & Ethical Review Notice</span>
              </div>
              <label className="flex items-start gap-2 cursor-pointer text-[11px]">
                <input
                  type="checkbox"
                  checked={ethicalConfirmed}
                  onChange={(e) => setEthicalConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#C5A059]"
                />
                <span>
                  I confirm all clinical procedures specify qualified healthcare professional execution, contraindications, and anonymized subject coding (no public patient PII).
                </span>
              </label>
              <input
                type="text"
                value={ethicalNote}
                onChange={(e) => setEthicalNote(e.target.value)}
                placeholder="Ethical board / clinical oversight reference note (optional)"
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
              />
            </div>
          )}

          {/* Revision Reason if editing approved entry */}
          {initialEntry && initialEntry.workflowStatus === 'Approved' && (
            <div className="space-y-1">
              <label className="block font-semibold text-xs">
                Documented Revision Reason <span className="text-[#B89246]">(Preserved in Revision History)</span>
              </label>
              <input
                type="text"
                value={revisionReason}
                onChange={(e) => setRevisionReason(e.target.value)}
                placeholder="Explain why you revised this approved research entry (original version remains logged)"
                className="w-full px-3 py-2 rounded-xl border border-[var(--ak-border)] bg-transparent text-xs"
              />
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--ak-border)] flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[var(--ak-border)] hover:border-[#C5A059] text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit(false)}
            className="px-4 py-2 rounded-xl border border-[#C5A059] text-xs font-semibold hover:bg-[#C5A059]/10 cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Draft'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit(true)}
            className="px-4 py-2 rounded-xl ak-gold-container text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{saving ? 'Submitting...' : 'Save & Submit for Review'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
