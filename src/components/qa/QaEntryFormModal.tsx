import React, { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Link2, Loader2, ShieldAlert, Sparkles, Trash2, X } from 'lucide-react';
import { useAkrmna } from '../../context/AkrmnaContext';
import {
  QA_CATEGORY_FIELD_SPECS,
  calculateStudentCompletionKaram,
  createEmptyCategoryFields,
  remapCategoryFields,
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
  onDeleted?: (entryId: string) => void;
}

const CATEGORIES: QaCategory[] = ['Materials', 'Engineering', 'Programming', 'Healthcare'];

const categoryPrefix = (cat: QaCategory) =>
  cat === 'Healthcare' ? 'HLT' : cat.slice(0, 3).toUpperCase();

export const QaEntryFormModal: React.FC<QaEntryFormModalProps> = ({
  open,
  initialEntry,
  defaultCategory = 'Materials',
  onClose,
  onSaved,
  onDeleted,
}) => {
  const {
    currentUser,
    isAdminUser,
    currentUserQaRoles,
    qaEntries,
    saveQaResearchEntry,
    deleteQaResearchEntry,
    runQaPatentCheck,
  } = useAkrmna();

  const [category, setCategory] = useState<QaCategory>(initialEntry?.category || defaultCategory);
  const [sourceNumber, setSourceNumber] = useState<string>(
    initialEntry?.sourceNumber ||
      `SRC-${categoryPrefix(initialEntry?.category || defaultCategory)}-${String(qaEntries.length + 101)}`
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
  const [patentError, setPatentError] = useState<string>('');
  const [revisionReason, setRevisionReason] = useState<string>('');
  const [checkingPatent, setCheckingPatent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Sync form state whenever the modal opens or switches target entry/category
  useEffect(() => {
    if (!open) return;
    const nextCat = initialEntry?.category || defaultCategory;
    const nextSrc =
      initialEntry?.sourceNumber ||
      `SRC-${categoryPrefix(nextCat)}-${String(qaEntries.length + 101)}`;
    const nextFields = initialEntry
      ? { ...(initialEntry.fields as unknown as Record<string, string>) }
      : { ...(createEmptyCategoryFields(nextCat, nextSrc) as unknown as Record<string, string>) };

    setCategory(nextCat);
    setSourceNumber(nextSrc);
    setFields(nextFields);
    setLinkedSourceNumbers(initialEntry?.linkedSourceNumbers || []);
    setAddedValueScore(initialEntry?.addedValueScore || 6);
    setEthicalConfirmed(Boolean(initialEntry?.ethicalReviewConfirmed));
    setEthicalNote(initialEntry?.ethicalReviewNote || '');
    setPatentInfo(initialEntry?.patentInfo);
    setPatentError('');
    setRevisionReason('');
    setConfirmDelete(false);
    setDeleting(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialEntry?.id, defaultCategory]);

  const fieldDefs = useMemo(() => QA_CATEGORY_FIELD_SPECS[category], [category]);
  const completionFee = calculateStudentCompletionKaram(addedValueScore);
  const canDeleteInitial = Boolean(
    initialEntry &&
      (initialEntry.authorUid === currentUser.uid ||
        isAdminUser ||
        currentUserQaRoles.includes('Administrator'))
  );
  const isRecategorizing = Boolean(initialEntry && initialEntry.category !== category);

  const handleCategorySwitch = (nextCat: QaCategory) => {
    if (nextCat === category) return;
    const nextSrc = initialEntry
      ? sourceNumber
      : `SRC-${categoryPrefix(nextCat)}-${String(qaEntries.length + 101)}`;
    const remapped = remapCategoryFields(category, nextCat, fields, nextSrc);
    setCategory(nextCat);
    setSourceNumber(nextSrc);
    setFields(remapped);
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
    const primaryName = (
      fields.materialName ||
      fields.productName ||
      fields.programName ||
      fields.conditionName ||
      ''
    ).trim();
    if (primaryName.length < 2) {
      setPatentError('Enter a name/title in Field #2 (at least 2 characters) before running the patent check.');
      return;
    }
    const summaryText = (
      fields.functions ||
      fields.treatmentFunctions ||
      fields.applicationsAndUsage ||
      fields.applicationsAndIndications ||
      fields.availableTreatments ||
      primaryName
    ).trim();
    setPatentError('');
    setCheckingPatent(true);
    try {
      const result = await runQaPatentCheck({
        sourceNumber: sourceNumber.trim(),
        category,
        name: primaryName,
        summary: summaryText,
        authorName: currentUser.displayName,
      });
      if (result) {
        setPatentInfo(result);
      } else {
        setPatentError('Patent check could not complete. Please verify your sign-in and try again.');
      }
    } finally {
      setCheckingPatent(false);
    }
  };

  const handleClaimUnpatentedAsCreatorPatent = () => {
    const patRef = `AKRMNA-PAT-${sourceNumber.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')}`;
    setPatentInfo({
      checkedAt: new Date().toISOString(),
      isPatented: true,
      patentStatusLabel: 'Non-Exclusive 20% Profit-Share Patent (Not Exclusive)',
      patentOwnerName: currentUser.displayName,
      patentOwnerUid: currentUser.uid,
      patentOwnerUin: currentUser.uin,
      patentNumberOrRef: patRef,
      patentSummary: `Non-exclusive Akrmna profit-share record on ${sourceNumber.trim().toUpperCase()}: anyone may still build, use, or commercialize this method, sharing 20% of net profit with ${currentUser.displayName} (${currentUser.uin}).`,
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
        initialEntry?.workflowStatus === 'Approved' || isRecategorizing
          ? revisionReason ||
              (isRecategorizing
                ? `Recategorized from ${initialEntry!.category} to ${category}`
                : undefined)
          : undefined
      );
      if (saved) {
        onSaved(saved);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialEntry) return;
    setDeleting(true);
    try {
      const ok = await deleteQaResearchEntry(initialEntry.id);
      if (ok) {
        onDeleted?.(initialEntry.id);
        onClose();
      }
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5 overflow-y-auto">
      <div className="ak-surface w-full max-w-4xl rounded-2xl border border-[#C5A059]/60 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--ak-border)] ak-gold-container-soft">
          <div>
            <h2 className="font-cinzel text-base sm:text-lg font-bold">
              {initialEntry
                ? `Update / Recategorize Entry · ${initialEntry.sourceNumber}`
                : 'Publish New Research & Hands-On Entry'}
            </h2>
            <p className="text-xs ak-text-muted">
              Structured {fieldDefs.length}-field specification with Source Number cross-linking &amp; AI Patent Verification.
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
          {/* Category Selection (also enabled when editing to recategorize) */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategorySwitch(cat)}
                    className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'ak-gold-container border-[#C5A059] font-semibold'
                        : 'border-[var(--ak-border)] hover:border-[#C5A059]/70'
                    }`}
                  >
                    <div className="text-xs font-bold">{cat}</div>
                    <div className="text-[11px] opacity-80">
                      {QA_CATEGORY_FIELD_SPECS[cat].length} fields
                    </div>
                  </button>
                );
              })}
            </div>
            {isRecategorizing && initialEntry && (
              <div className="px-3 py-2 rounded-xl border border-amber-500/50 bg-amber-500/10 text-[11px] text-amber-800 dark:text-amber-200">
                Recategorizing from <strong>{initialEntry.category}</strong> to <strong>{category}</strong>. Matching fields have been carried over automatically — review them and save to move this entry (its Source Number <span className="font-mono-num font-semibold">{sourceNumber}</span> stays linked).
              </div>
            )}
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
                <span>Research Added Value &amp; Student Completion Karam Funding</span>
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
                  <span>Automated Internal Patent Check — Non-Exclusive 20% Profit-Share</span>
                </div>
                <p className="text-[11px] ak-text-muted">
                  <strong>Not exclusive:</strong> anyone may still build, use, or sell this work. It is a profit-share record only — 20% of commercial net profit goes to the registered owner. Checked automatically inside Akrmna on save.
                </p>
              </div>
              <button
                type="button"
                disabled={checkingPatent}
                onClick={handleRunPatentCheck}
                className="px-3 py-1.5 rounded-lg ak-gold-container font-semibold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {checkingPatent ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{checkingPatent ? 'Scanning Internally...' : 'Preview Automated Check'}</span>
              </button>
            </div>

            {patentError && (
              <div className="p-2.5 rounded-lg border border-red-500/40 bg-red-500/10 text-[11px] text-red-700 dark:text-red-300 font-medium">
                {patentError}
              </div>
            )}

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
                      Register as Non-Exclusive 20% Profit-Share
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
                <span>Healthcare Safety &amp; Ethical Review Notice</span>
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

          {/* Revision Reason if editing approved entry or recategorizing */}
          {initialEntry && (initialEntry.workflowStatus === 'Approved' || isRecategorizing) && (
            <div className="space-y-1">
              <label className="block font-semibold text-xs">
                Documented Revision Reason <span className="text-[#B89246]">(Preserved in Revision History)</span>
              </label>
              <input
                type="text"
                value={revisionReason}
                onChange={(e) => setRevisionReason(e.target.value)}
                placeholder={
                  isRecategorizing
                    ? `e.g. Moved from ${initialEntry.category} to ${category}`
                    : 'Explain why you revised this approved research entry (original version remains logged)'
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--ak-border)] bg-transparent text-xs"
              />
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-2">
          <div>
            {canDeleteInitial && (
              confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-2 rounded-xl border border-[var(--ak-border)] text-xs font-semibold cursor-pointer"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="px-3 py-2 rounded-xl border border-red-500/50 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Entry</span>
                </button>
              )
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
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
              {saving ? 'Saving...' : isRecategorizing ? `Save in ${category}` : 'Save Draft'}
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
    </div>
  );
};
