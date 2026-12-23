import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  ExternalLink,
  FileCheck2,
  FlaskConical,
  Link2,
  Loader2,
  Lock,
  MessageSquareQuote,
  PlayCircle,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAkrmna } from '../../context/AkrmnaContext';
import {
  QA_CATEGORY_FIELD_SPECS,
  aggregateEntryQaSummary,
  calculateQaMetrics,
} from '../../lib/qaCalculations';
import type {
  QaEvidenceClassification,
  QaResearchEntry,
  QaSubjectOutcome,
} from '../../types/akrmna';

interface QaEntryDetailModalProps {
  entry: QaResearchEntry;
  onBack: () => void;
  onEdit: (entry: QaResearchEntry) => void;
  onNavigateSource: (sourceNumberOrId: string) => void;
}

type DetailTab = 'overview' | 'implementation' | 'qa' | 'verification' | 'ai';

export const QaEntryDetailModal: React.FC<QaEntryDetailModalProps> = ({
  entry,
  onBack,
  onEdit,
  onNavigateSource,
}) => {
  const {
    currentUser,
    isSignedIn,
    currentUserQaRoles,
    qaEntries,
    qaProjects,
    qaSubjects,
    qaSubjectContacts,
    qaResults,
    qaTestimonies,
    qaReviews,
    qaRevisions,
    qaCompletions,
    openProfileModal,
    sharePost,
    submitQaEntryForReview,
    reviewQaEntry,
    runQaAiAssist,
    runQaPatentCheck,
    claimQaEntryPatent,
    createQaTestingProject,
    addQaPreRegisteredSubject,
    lockQaPreRegistration,
    recordQaSubjectOutcome,
    saveQaTestResult,
    submitQaTestimony,
    completeQaResearchStudy,
  } = useAkrmna();

  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [reflectionNote, setReflectionNote] = useState('');
  const [completing, setCompleting] = useState(false);

  // Testing project form state
  const [showNewProject, setShowNewProject] = useState(false);
  const [projTitle, setProjTitle] = useState('');
  const [projMethod, setProjMethod] = useState('');
  const [projPeriod, setProjPeriod] = useState('');
  const [projStart, setProjStart] = useState(new Date().toISOString().slice(0, 10));
  const [projCriteria, setProjCriteria] = useState('');
  const [projProofUrl, setProjProofUrl] = useState('');
  const [projNotes, setProjNotes] = useState('');

  // Pre-registration subject form state
  const [targetProjId, setTargetProjId] = useState<string>('');
  const [subjCode, setSubjCode] = useState('');
  const [subjName, setSubjName] = useState('');
  const [subjContact, setSubjContact] = useState('');
  const [subjConsent, setSubjConsent] = useState(false);

  // Result recording state
  const [resProjId, setResProjId] = useState<string>('');
  const [resRegistered, setResRegistered] = useState<number>(0);
  const [resSucceeded, setResSucceeded] = useState<number>(0);
  const [resFailed, setResFailed] = useState<number>(0);
  const [resInconclusive, setResInconclusive] = useState<number>(0);
  const [resIncomplete, setResIncomplete] = useState<number>(0);
  const [resWithdrawn, setResWithdrawn] = useState<number>(0);
  const [resProofUrl, setResProofUrl] = useState('');
  const [resConclusion, setResConclusion] = useState('');
  const [resRevisionReason, setResRevisionReason] = useState('');

  // Testimony form state
  const [testAuthorType, setTestAuthorType] = useState<'Subject' | 'Tester'>('Subject');
  const [testSubjectCode, setTestSubjectCode] = useState('');
  const [testDisplayLabel, setTestDisplayLabel] = useState('');
  const [testStatement, setTestStatement] = useState('');
  const [testVerifyUrl, setTestVerifyUrl] = useState('');
  const [testConsent, setTestConsent] = useState(true);

  // Reviewer workflow state
  const [reviewDecision, setReviewDecision] = useState<'Approved' | 'ChangesRequested' | 'Rejected'>('Approved');
  const [reviewClass, setReviewClass] = useState<QaEvidenceClassification>('IndependentlyReviewed');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewEthical, setReviewEthical] = useState<boolean>(Boolean(entry.ethicalReviewConfirmed));

  // AI Assistant state
  const [aiMode, setAiMode] = useState<'research' | 'qa_audit' | 'explain'>('explain');
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOutput, setAiOutput] = useState<{
    mode: string;
    headline: string;
    summary: string;
    findings: string[];
    missingOrWeakFields: string[];
    suggestedSourceNumbers: string[];
    guardrailNotice: string;
    generatedAt: string;
  } | null>(null);
  const [patentChecking, setPatentChecking] = useState(false);

  const entryProjects = useMemo(
    () => qaProjects.filter((p) => p.entryId === entry.id),
    [entry.id, qaProjects]
  );
  const entrySubjects = useMemo(
    () => qaSubjects.filter((s) => s.entryId === entry.id),
    [entry.id, qaSubjects]
  );
  const entryResults = useMemo(
    () => qaResults.filter((r) => r.entryId === entry.id),
    [entry.id, qaResults]
  );
  const entryTestimonies = useMemo(
    () => qaTestimonies.filter((t) => t.entryId === entry.id),
    [entry.id, qaTestimonies]
  );
  const entryReviews = useMemo(
    () => qaReviews.filter((r) => r.entryId === entry.id),
    [entry.id, qaReviews]
  );
  const entryRevisions = useMemo(
    () => qaRevisions.filter((r) => r.entryId === entry.id),
    [entry.id, qaRevisions]
  );
  const entryContacts = useMemo(
    () => qaSubjectContacts.filter((c) => c.entryId === entry.id),
    [entry.id, qaSubjectContacts]
  );

  const qaSummary = useMemo(
    () => aggregateEntryQaSummary(entry.id, qaProjects, qaResults, qaSubjects),
    [entry.id, qaProjects, qaResults, qaSubjects]
  );

  const fieldSpecs = QA_CATEGORY_FIELD_SPECS[entry.category];
  const fieldsMap = entry.fields as unknown as Record<string, string>;
  const implFields = fieldSpecs.filter((f) => f.isImplementation);
  const videoUrl = fieldsMap.practicalImplementationVideoUrl || '';

  const connectedEntries = useMemo(() => {
    const nums = new Set(entry.linkedSourceNumbers);
    return qaEntries.filter(
      (e) =>
        e.id !== entry.id &&
        (nums.has(e.sourceNumber) || e.linkedSourceNumbers.includes(entry.sourceNumber))
    );
  }, [entry.id, entry.linkedSourceNumbers, entry.sourceNumber, qaEntries]);

  const hasCompletedStudy = qaCompletions.some(
    (c) => c.entryId === entry.id && c.studentUid === currentUser.uid
  );
  const canReview =
    currentUserQaRoles.includes('Reviewer') || currentUserQaRoles.includes('Administrator');
  const isOwner = entry.authorUid === currentUser.uid || currentUserQaRoles.includes('Administrator');

  const activeProjectForForm = targetProjId || entryProjects[0]?.id || '';
  const activeResultProjId = resProjId || entryProjects[0]?.id || '';

  const handleLoadProjectResult = (pid: string) => {
    setResProjId(pid);
    const existingRes = entryResults.find((r) => r.projectId === pid);
    const projSubs = entrySubjects.filter((s) => s.projectId === pid);
    if (existingRes) {
      setResRegistered(existingRes.registeredCount);
      setResSucceeded(existingRes.successfulCount);
      setResFailed(existingRes.failedCount);
      setResInconclusive(existingRes.inconclusiveCount);
      setResIncomplete(existingRes.incompleteCount);
      setResWithdrawn(existingRes.withdrawnCount);
      setResProofUrl(existingRes.supportingProofUrl || '');
    } else {
      setResRegistered(projSubs.length);
      setResSucceeded(projSubs.filter((s) => s.status === 'Successful').length);
      setResFailed(projSubs.filter((s) => s.status === 'Failed').length);
      setResInconclusive(projSubs.filter((s) => s.status === 'Inconclusive').length);
      setResIncomplete(projSubs.filter((s) => s.status === 'Incomplete').length);
      setResWithdrawn(projSubs.filter((s) => s.status === 'Withdrawn').length);
    }
  };

  const handleRunAi = async (mode: 'research' | 'qa_audit' | 'explain') => {
    setAiMode(mode);
    setAiLoading(true);
    try {
      const out = await runQaAiAssist({
        mode,
        entry,
        testingSummary: {
          testingStatus: qaSummary.testingStatus,
          metrics: qaSummary.metrics,
          projects: entryProjects.map((p) => ({
            title: p.title,
            methodology: p.testingMethodology,
            preRegistrationLocked: p.preRegistrationLocked,
            conclusion: p.overallConclusion,
          })),
        },
        testimonies: entryTestimonies,
        userQuestion: aiQuestion,
      });
      if (out) setAiOutput(out);
    } finally {
      setAiLoading(false);
    }
  };

  const handlePatentRecheck = async () => {
    setPatentChecking(true);
    try {
      const res = await runQaPatentCheck({
        sourceNumber: entry.sourceNumber,
        category: entry.category,
        name: entry.name,
        summary: entry.usageSummary,
        authorName: entry.authorName,
      });
      if (res) {
        // Save updated check if owner
        if (isOwner) {
          await claimQaEntryPatentIfReady(res);
        }
      }
    } finally {
      setPatentChecking(false);
    }
  };

  const claimQaEntryPatentIfReady = async (checked: NonNullable<typeof entry.patentInfo>) => {
    if (!checked.isPatented && isOwner) {
      await claimQaEntryPatent(entry.id);
    }
  };

  const classificationLabel =
    entry.evidenceClassification === 'IndependentlyReviewed'
      ? 'Independently Reviewed Evidence'
      : entry.evidenceClassification === 'SourcedInformation'
        ? 'Sourced Information'
        : 'Unverified Claims';

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--ak-border)]">
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-1.5 rounded-xl border border-[var(--ak-border)] hover:border-[#C5A059] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Library & Dashboard</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              void sharePost({
                section: 'qa_services',
                itemId: entry.id,
                title: `${entry.sourceNumber} · ${entry.name}`,
                summary: entry.usageSummary,
              })
            }
            className="px-3 py-1.5 rounded-xl border border-[var(--ak-border)] hover:border-[#C5A059] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share Entry</span>
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={() => onEdit(entry)}
              className="px-3 py-1.5 rounded-xl border border-[#C5A059] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#C5A059]/10 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Entry</span>
            </button>
          )}
          {isOwner && entry.workflowStatus === 'Draft' && (
            <button
              type="button"
              onClick={() => submitQaEntryForReview(entry.id)}
              className="px-3 py-1.5 rounded-xl ak-gold-container text-xs font-semibold cursor-pointer"
            >
              Submit for Review
            </button>
          )}
        </div>
      </div>

      {/* SECTION A: IDENTIFICATION HEADER */}
      <section className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs ak-text-muted">
              <span className="font-mono-num font-bold text-[#B89246]">{entry.sourceNumber}</span>
              <span>·</span>
              <span className="font-semibold text-[var(--ak-text)]">{entry.category}</span>
              <span>·</span>
              <span>Workflow: <strong>{entry.workflowStatus}</strong></span>
              <span>·</span>
              <span>Evidence: <strong>{classificationLabel}</strong></span>
            </div>
            <h1 className="font-cinzel text-lg sm:text-xl font-bold leading-snug">{entry.name}</h1>
            <p className="text-xs ak-text-muted">{entry.usageSummary}</p>
            <div className="flex flex-wrap items-center gap-3 text-[11px] ak-text-muted pt-1">
              <span>
                Contributor:{' '}
                <button
                  type="button"
                  onClick={() => openProfileModal(entry.authorUid)}
                  className="font-semibold text-[#B89246] hover:underline cursor-pointer"
                >
                  {entry.authorName} ({entry.authorUin})
                </button>
              </span>
              <span>·</span>
              <span>Location: <strong>{entry.location}</strong></span>
              <span>·</span>
              <span>Market Value: <strong className="font-mono-num">{entry.marketValue}</strong></span>
              <span>·</span>
              <span>Updated: <span className="font-mono-num">{new Date(entry.lastUpdated).toLocaleDateString()}</span></span>
            </div>
          </div>

          {/* Student Completion Funding Box */}
          <div className="w-full sm:w-72 p-3.5 rounded-xl border border-[#C5A059]/60 ak-gold-container-soft space-y-2 shrink-0">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold flex items-center gap-1">
                <Award className="w-4 h-4 text-[#B89246]" />
                <span>Research Value Score</span>
              </span>
              <span className="font-mono-num font-bold text-[#B89246]">
                {entry.addedValueScore}/10
              </span>
            </div>
            <div className="text-[11px] ak-text-muted">
              Student Completion Funding: <strong className="font-mono-num text-[var(--ak-text)]">{entry.studentCompletionFeeKaram} Karam</strong> paid to researcher · Completed <strong>{entry.completionCount}</strong> times (<span className="font-mono-num">{entry.totalFundedKaram} K</span> total funded)
            </div>
            {entry.workflowStatus === 'Approved' ? (
              hasCompletedStudy ? (
                <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Study Completed & Researcher Funded</span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={reflectionNote}
                    onChange={(e) => setReflectionNote(e.target.value)}
                    placeholder="Optional study takeaway note..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface text-[11px]"
                  />
                  <button
                    type="button"
                    disabled={completing}
                    onClick={async () => {
                      setCompleting(true);
                      try {
                        await completeQaResearchStudy(entry.id, reflectionNote);
                      } finally {
                        setCompleting(false);
                      }
                    }}
                    className="w-full py-2 rounded-lg ak-gold-container text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {completing
                      ? 'Funding Researcher...'
                      : entry.authorUid === currentUser.uid
                        ? 'Log Self-Completion (0 K)'
                        : `Complete Research & Fund ${entry.studentCompletionFeeKaram} K`}
                  </button>
                </div>
              )
            ) : (
              <div className="text-[11px] ak-text-muted">
                Student Karam funding activates once entry is Approved.
              </div>
            )}
          </div>
        </div>

        {/* Connected Source Numbers + Patent Card */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-[var(--ak-border)]">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-[#B89246]" />
              <span>Section A · Connected Source Numbers</span>
            </div>
            {connectedEntries.length === 0 ? (
              <p className="text-[11px] ak-text-muted">No cross-linked entries yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {connectedEntries.map((ce) => (
                  <button
                    key={ce.id}
                    type="button"
                    onClick={() => onNavigateSource(ce.id)}
                    className="px-2.5 py-1 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] text-[11px] flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="font-mono-num font-bold text-[#B89246]">{ce.sourceNumber}</span>
                    <span>{ce.category}:</span>
                    <span className="truncate max-w-[160px] font-semibold">{ce.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#B89246]" />
                <span>Patent Status & 20% Royalty</span>
              </span>
              {entry.patentInfo ? (
                <span className="font-mono-num text-[11px] font-bold text-[#B89246]">
                  {entry.patentInfo.patentNumberOrRef || 'Checked'} · {entry.patentInfo.isPatented ? '20% Royalty' : 'Unpatented'}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={patentChecking}
                  onClick={handlePatentRecheck}
                  className="text-[11px] font-semibold text-[#B89246] hover:underline cursor-pointer"
                >
                  {patentChecking ? 'Checking...' : 'Check Patent Now'}
                </button>
              )}
            </div>
            {entry.patentInfo ? (
              <>
                <div className="text-[11px] font-semibold">{entry.patentInfo.patentStatusLabel}</div>
                <p className="text-[11px] ak-text-muted">{entry.patentInfo.patentSummary}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span>Owner: <strong>{entry.patentInfo.patentOwnerName}</strong></span>
                  {!entry.patentInfo.isPatented && isOwner && (
                    <button
                      type="button"
                      onClick={() => claimQaEntryPatent(entry.id)}
                      className="px-2.5 py-1 rounded-md ak-gold-container font-semibold cursor-pointer"
                    >
                      Register as My 20% Akrmna Patent
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p className="text-[11px] ak-text-muted">
                Unchecked: Run AI Patent Check to confirm whether an external patent exists or claim it as your 20% Akrmna patent.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Healthcare Safety Notice */}
      {entry.category === 'Healthcare' && (
        <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/5 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-semibold text-amber-700 dark:text-amber-300">
              Clinical Qualification & Medical Privacy Protocol
            </div>
            <p className="text-[11px] ak-text-muted">
              Medical interventions must only be administered by qualified healthcare professionals. Individual subject names, clinical diagnoses, and verification contacts remain encrypted/isolated under anonymized subject codes ({entry.ethicalReviewNote || 'Ethics verification required'}).
            </p>
          </div>
        </div>
      )}

      {/* Navigation Tabs across the 5 Entry Sections + AI */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--ak-border)] pb-2">
        {[
          { id: 'overview' as const, label: `Section B · Research Info (${fieldSpecs.length} Fields)` },
          { id: 'implementation' as const, label: 'Section C · Practical Implementation' },
          { id: 'qa' as const, label: `Section D · Quality Assurance (${qaSummary.metrics.successDisplay})` },
          { id: 'verification' as const, label: 'Section E · Source Verification & Revisions' },
          { id: 'ai' as const, label: 'AI Research, QA & Learning Assistant' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
              activeTab === t.id
                ? 'ak-gold-container border-[#C5A059]'
                : 'border-[var(--ak-border)] hover:border-[#C5A059]/70'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SECTION B: RESEARCH INFORMATION */}
      {activeTab === 'overview' && (
        <section className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-cinzel text-sm sm:text-base font-bold">
              Section B · {entry.category} Research Specification ({fieldSpecs.length} Standardized Fields)
            </h2>
            <span className="font-mono-num text-xs ak-text-muted">{entry.sourceNumber}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {fieldSpecs.map((def) => {
              const rawVal = fieldsMap[def.key];
              return (
                <div
                  key={def.key}
                  className={`p-3 rounded-xl border border-[var(--ak-border)] space-y-1 ${
                    def.multiline ? 'md:col-span-2' : ''
                  }`}
                >
                  <div className="text-[11px] font-semibold ak-text-muted">
                    <span className="font-mono-num text-[#B89246] mr-1.5">{def.no}.</span>
                    {def.label}
                  </div>
                  {def.isUrl && rawVal ? (
                    <a
                      href={rawVal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-[#B89246] hover:underline inline-flex items-center gap-1 break-all"
                    >
                      <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{rawVal}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <div className="text-xs whitespace-pre-wrap leading-relaxed">
                      {rawVal?.trim() ? rawVal : <span className="ak-text-muted italic">Not provided yet</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION C: PRACTICAL IMPLEMENTATION */}
      {activeTab === 'implementation' && (
        <section className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-cinzel text-sm sm:text-base font-bold">
                Section C · Practical Implementation Guide
              </h2>
              <p className="text-xs ak-text-muted">
                Derived directly from verified execution parameters, equipment, measurements, and safety precautions for {entry.sourceNumber}.
              </p>
            </div>
            {videoUrl && (
              <a
                href={videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl ak-gold-container text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Watch Practical Implementation Video</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 text-xs">
            {implFields.map((def, idx) => (
              <div key={def.key} className="p-3.5 rounded-xl border border-[var(--ak-border)] space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#B89246]">
                  <span>Implementation Block #{idx + 1} · Field {def.no}: {def.label}</span>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed">
                  {fieldsMap[def.key]?.trim() || 'No implementation notes documented yet.'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SECTION D: QUALITY ASSURANCE & TESTING ENGINE */}
      {activeTab === 'qa' && (
        <section className="space-y-4">
          {/* Statistical Truth Summary Card */}
          <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-cinzel text-sm sm:text-base font-bold">
                  Section D · Quality Assurance Metrics & Denominator Breakdown
                </h2>
                <p className="text-xs ak-text-muted">
                  Evaluated = Successful + Failed. Incomplete, Inconclusive, and Withdrawn subjects stay fully disclosed without distorting percentages.
                </p>
              </div>
              {isSignedIn && (
                <button
                  type="button"
                  onClick={() => setShowNewProject((v) => !v)}
                  className="px-3 py-1.5 rounded-xl ak-gold-container text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Open Pre-Registered Study</span>
                </button>
              )}
            </div>

            {qaSummary.metrics.reconciliationWarning && (
              <div className="p-3 rounded-xl border border-amber-500/50 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{qaSummary.metrics.reconciliationWarning}</span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
              <div className="p-3 rounded-xl border border-[var(--ak-border)]">
                <div className="text-[11px] ak-text-muted">Registered Subjects</div>
                <div className="text-base font-bold font-mono-num">{qaSummary.metrics.registeredCount}</div>
              </div>
              <div className="p-3 rounded-xl border border-[var(--ak-border)]">
                <div className="text-[11px] ak-text-muted">Evaluated (Ok+Fail)</div>
                <div className="text-base font-bold font-mono-num">{qaSummary.metrics.evaluatedCount}</div>
              </div>
              <div className="p-3 rounded-xl border border-[var(--ak-border)]">
                <div className="text-[11px] ak-text-muted">Successful</div>
                <div className="text-base font-bold font-mono-num text-emerald-600 dark:text-emerald-400">
                  {qaSummary.metrics.successfulCount}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[var(--ak-border)]">
                <div className="text-[11px] ak-text-muted">Failed</div>
                <div className="text-base font-bold font-mono-num text-rose-600 dark:text-rose-400">
                  {qaSummary.metrics.failedCount}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[var(--ak-border)]">
                <div className="text-[11px] ak-text-muted">Inconcl / Incomp / Wd</div>
                <div className="text-base font-bold font-mono-num">
                  {qaSummary.metrics.inconclusiveCount} / {qaSummary.metrics.incompleteCount} / {qaSummary.metrics.withdrawnCount}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[#C5A059]/60 ak-gold-container-soft">
                <div className="text-[11px] ak-text-muted">Testing Status</div>
                <div className="text-sm font-bold">{qaSummary.testingStatus}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-xl border border-[var(--ak-border)]">
                <div className="text-[11px] ak-text-muted">Success Rate (%)</div>
                <div className="font-mono-num font-bold text-sm text-emerald-600 dark:text-emerald-400">
                  {qaSummary.metrics.successDisplay}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[var(--ak-border)]">
                <div className="text-[11px] ak-text-muted">Failure Rate (%)</div>
                <div className="font-mono-num font-bold text-sm text-rose-600 dark:text-rose-400">
                  {qaSummary.metrics.failureDisplay}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[var(--ak-border)]">
                <div className="text-[11px] ak-text-muted">Completion Rate (%)</div>
                <div className="font-mono-num font-bold text-sm">
                  {qaSummary.metrics.completionDisplay}
                </div>
              </div>
            </div>

            {/* New Pre-Registered Study Form */}
            {showNewProject && (
              <div className="p-4 rounded-xl border border-[#C5A059] space-y-3 text-xs">
                <div className="font-semibold text-sm">Create Pre-Registered QA Testing Project</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={projTitle}
                    onChange={(e) => setProjTitle(e.target.value)}
                    placeholder="Testing study title (e.g. Cohort 50 Field Bench Test)"
                    className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                  <input
                    type="text"
                    value={projPeriod}
                    onChange={(e) => setProjPeriod(e.target.value)}
                    placeholder="Examination Period (e.g. 2026-05-01 to 2026-05-21)"
                    className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                  <input
                    type="date"
                    value={projStart}
                    onChange={(e) => setProjStart(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                  <input
                    type="url"
                    value={projProofUrl}
                    onChange={(e) => setProjProofUrl(e.target.value)}
                    placeholder="Supporting proof / protocol URL"
                    className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                  <textarea
                    rows={2}
                    value={projMethod}
                    onChange={(e) => setProjMethod(e.target.value)}
                    placeholder="Testing Methodology (QA Field #1)"
                    className="sm:col-span-2 px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                  <textarea
                    rows={2}
                    value={projCriteria}
                    onChange={(e) => setProjCriteria(e.target.value)}
                    placeholder="Eligibility / Inclusion Criteria defined prior to study start"
                    className="sm:col-span-2 px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                  <input
                    type="text"
                    value={projNotes}
                    onChange={(e) => setProjNotes(e.target.value)}
                    placeholder="Initial tester notes"
                    className="sm:col-span-2 px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewProject(false)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const created = await createQaTestingProject({
                        entryId: entry.id,
                        title: projTitle || `${entry.sourceNumber} QA Verification Trial`,
                        testingMethodology: projMethod || 'Pre-registered protocol execution',
                        examinationPeriod: projPeriod || `${projStart} to Ongoing`,
                        examStartDate: projStart,
                        eligibilityCriteria: projCriteria || 'Standard eligibility criteria',
                        supportingProofUrl: projProofUrl,
                        testerNotes: projNotes,
                      });
                      if (created) {
                        setShowNewProject(false);
                        setProjTitle('');
                        setProjMethod('');
                        setTargetProjId(created.id);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer"
                  >
                    Create Study
                  </button>
                </div>
              </div>
            )}

            {/* 13 QA Study Cards */}
            <div className="space-y-3">
              {entryProjects.length === 0 ? (
                <p className="text-xs ak-text-muted italic">No testing projects recorded yet — status is Not Tested.</p>
              ) : (
                entryProjects.map((proj) => {
                  const pRes = entryResults.find((r) => r.projectId === proj.id);
                  const pSubs = entrySubjects.filter((s) => s.projectId === proj.id);
                  const pCalc = pRes
                    ? calculateQaMetrics(pRes)
                    : calculateQaMetrics({
                        registeredCount: pSubs.length,
                        successfulCount: pSubs.filter((s) => s.status === 'Successful').length,
                        failedCount: pSubs.filter((s) => s.status === 'Failed').length,
                        inconclusiveCount: pSubs.filter((s) => s.status === 'Inconclusive').length,
                        incompleteCount: pSubs.filter((s) => s.status === 'Incomplete').length,
                        withdrawnCount: pSubs.filter((s) => s.status === 'Withdrawn').length,
                      });
                  return (
                    <div key={proj.id} className="p-4 rounded-xl border border-[var(--ak-border)] space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm">{proj.title}</div>
                          <div className="text-[11px] ak-text-muted">
                            1. Methodology · 2. Period: <strong>{proj.examinationPeriod}</strong> · Lead Tester: {proj.testerName} ({proj.testerUin})
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold">
                            {proj.preRegistrationLocked ? (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                <Lock className="w-3 h-3" /> Roster Locked
                              </span>
                            ) : (
                              'Pre-Registration Open'
                            )}
                          </span>
                          {!proj.preRegistrationLocked && isSignedIn && (
                            <button
                              type="button"
                              onClick={() => lockQaPreRegistration(proj.id)}
                              className="px-2.5 py-1 rounded-lg border border-[#C5A059] text-[11px] font-semibold cursor-pointer"
                            >
                              Lock Roster
                            </button>
                          )}
                          {isSignedIn && (
                            <button
                              type="button"
                              onClick={() => handleLoadProjectResult(proj.id)}
                              className="px-2.5 py-1 rounded-lg ak-gold-container-soft border border-[#C5A059]/40 text-[11px] font-semibold cursor-pointer"
                            >
                              Record / Update Counts
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                        <div>
                          <span className="font-semibold ak-text-muted">1. Testing Methodology: </span>
                          <span>{proj.testingMethodology}</span>
                        </div>
                        <div>
                          <span className="font-semibold ak-text-muted">Eligibility Criteria: </span>
                          <span>{proj.eligibilityCriteria}</span>
                        </div>
                        <div>
                          <span className="font-semibold ak-text-muted">Success Rate: </span>
                          <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">{pCalc.successDisplay}</span>
                        </div>
                        <div>
                          <span className="font-semibold ak-text-muted">Failure Rate: </span>
                          <span className="font-mono-num font-bold text-rose-600 dark:text-rose-400">{pCalc.failureDisplay}</span>
                        </div>
                        <div>
                          <span className="font-semibold ak-text-muted">11. Tester Notes: </span>
                          <span>{proj.testerNotes}</span>
                        </div>
                        <div>
                          <span className="font-semibold ak-text-muted">12–13. Reviewer Notes & Conclusion: </span>
                          <span>{proj.reviewerNotes ? `${proj.reviewerNotes} — ` : ''}{proj.overallConclusion}</span>
                        </div>
                      </div>

                      {proj.supportingProofUrl && (
                        <div>
                          <a
                            href={proj.supportingProofUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#B89246] hover:underline font-semibold"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            <span>9. Supporting Proof / Evidence URL</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Coded Pre-Registered Subject Table & Outcome Logger */}
          <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm">Pre-Registered Test Subjects (Coded · Zero Public PII)</h3>
                <p className="text-[11px] ak-text-muted">
                  Only Subject Identification Codes and outcomes appear publicly. Personal/medical contact details are isolated strictly in the private consent vault.
                </p>
              </div>
            </div>

            {entrySubjects.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--ak-border)] text-[11px] ak-text-muted">
                      <th className="py-2 pr-3">Subject Code</th>
                      <th className="py-2 pr-3">Pre-Reg</th>
                      <th className="py-2 pr-3">Outcome</th>
                      <th className="py-2 pr-3">Summary</th>
                      {isSignedIn && <th className="py-2">Update Outcome</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {entrySubjects.map((s) => (
                      <tr key={s.id} className="border-b border-[var(--ak-border)]/50">
                        <td className="py-2 pr-3 font-mono-num font-bold text-[#B89246]">{s.subjectCode}</td>
                        <td className="py-2 pr-3">{s.locked ? 'Locked' : 'Pre-Reg'}</td>
                        <td className="py-2 pr-3 font-semibold">{s.status}</td>
                        <td className="py-2 pr-3 ak-text-muted">{s.outcomeSummary || '—'}</td>
                        {isSignedIn && (
                          <td className="py-2">
                            <select
                              value={s.status}
                              onChange={(e) =>
                                recordQaSubjectOutcome(
                                  s.id,
                                  e.target.value as QaSubjectOutcome,
                                  s.outcomeSummary || `Updated to ${e.target.value}`
                                )
                              }
                              className="px-2 py-1 rounded border border-[var(--ak-border)] ak-surface text-[11px]"
                            >
                              {(['Registered', 'Successful', 'Failed', 'Inconclusive', 'Incomplete', 'Withdrawn'] as QaSubjectOutcome[]).map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Add Coded Subject Form */}
            {isSignedIn && entryProjects.length > 0 && (
              <div className="p-3 rounded-xl border border-[var(--ak-border)] space-y-2">
                <div className="font-semibold">Pre-Register Coded Subject (Private Contact Vault Split)</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <select
                    value={activeProjectForForm}
                    onChange={(e) => setTargetProjId(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface text-xs"
                  >
                    {entryProjects.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={subjCode}
                    onChange={(e) => setSubjCode(e.target.value)}
                    placeholder="Public Code (SUBJ-001)"
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
                  />
                  <input
                    type="text"
                    value={subjName}
                    onChange={(e) => setSubjName(e.target.value)}
                    placeholder="Private Name (Restricted Vault)"
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
                  />
                  <input
                    type="text"
                    value={subjContact}
                    onChange={(e) => setSubjContact(e.target.value)}
                    placeholder="Private Verification Phone/Email"
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={subjConsent}
                      onChange={(e) => setSubjConsent(e.target.checked)}
                      className="accent-[#C5A059]"
                    />
                    <span>Subject granted explicit verification consent (required for private contact access)</span>
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await addQaPreRegisteredSubject({
                        projectId: activeProjectForForm,
                        entryId: entry.id,
                        subjectCode: subjCode,
                        fullName: subjName,
                        contactChannel: subjContact,
                        consentGiven: subjConsent,
                        medicalPrivacyRestricted: entry.category === 'Healthcare',
                      });
                      if (ok) {
                        setSubjCode('');
                        setSubjName('');
                        setSubjContact('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer"
                  >
                    Register Subject
                  </button>
                </div>
              </div>
            )}

            {/* Restricted Contacts Audit Box (only shown when current user has authorized access) */}
            {entryContacts.length > 0 && (
              <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/5 space-y-1.5">
                <div className="font-semibold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                  <span>Authorized Consented Verification Contacts (Restricted View)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {entryContacts.map((c) => (
                    <div key={c.id} className="p-2 rounded-lg border border-[var(--ak-border)] ak-surface text-[11px]">
                      <span className="font-mono-num font-bold">{c.subjectCode}</span> · {c.fullName} · {c.contactChannel} · Consent: <strong>{c.consentGiven ? 'Verified' : 'Pending'}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Record / Publish Result Form */}
            {isSignedIn && entryProjects.length > 0 && activeResultProjId && (
              <div className="p-3.5 rounded-xl border border-[#C5A059]/60 space-y-2.5">
                <div className="font-semibold">Record & Publish Official Study Counts</div>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  {[
                    { label: 'Registered', val: resRegistered, set: setResRegistered },
                    { label: 'Successful', val: resSucceeded, set: setResSucceeded },
                    { label: 'Failed', val: resFailed, set: setResFailed },
                    { label: 'Inconclusive', val: resInconclusive, set: setResInconclusive },
                    { label: 'Incomplete', val: resIncomplete, set: setResIncomplete },
                    { label: 'Withdrawn', val: resWithdrawn, set: setResWithdrawn },
                  ].map((fld) => (
                    <label key={fld.label} className="space-y-1 block">
                      <span className="text-[11px] ak-text-muted block">{fld.label}</span>
                      <input
                        type="number"
                        min={0}
                        value={fld.val}
                        onChange={(e) => fld.set(Number(e.target.value))}
                        className="w-full px-2 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                      />
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="url"
                    value={resProofUrl}
                    onChange={(e) => setResProofUrl(e.target.value)}
                    placeholder="Supporting proof / evidence URL"
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                  <input
                    type="text"
                    value={resConclusion}
                    onChange={(e) => setResConclusion(e.target.value)}
                    placeholder="Overall Study Conclusion (QA Field #13)"
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                </div>
                {entryResults.some((r) => r.projectId === activeResultProjId && r.isPublished) && (
                  <input
                    type="text"
                    value={resRevisionReason}
                    onChange={(e) => setResRevisionReason(e.target.value)}
                    placeholder="Required Revision Reason (published results never overwrite silently)"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-amber-500/50 bg-transparent"
                  />
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      saveQaTestResult(
                        {
                          projectId: activeResultProjId,
                          entryId: entry.id,
                          registeredCount: resRegistered,
                          successfulCount: resSucceeded,
                          failedCount: resFailed,
                          inconclusiveCount: resInconclusive,
                          incompleteCount: resIncomplete,
                          withdrawnCount: resWithdrawn,
                          supportingProofUrl: resProofUrl,
                          overallConclusion: resConclusion,
                          publishNow: false,
                        },
                        resRevisionReason
                      )
                    }
                    className="px-3 py-1.5 rounded-lg border border-[#C5A059] font-semibold cursor-pointer"
                  >
                    Save Draft Counts
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      saveQaTestResult(
                        {
                          projectId: activeResultProjId,
                          entryId: entry.id,
                          registeredCount: resRegistered,
                          successfulCount: resSucceeded,
                          failedCount: resFailed,
                          inconclusiveCount: resInconclusive,
                          incompleteCount: resIncomplete,
                          withdrawnCount: resWithdrawn,
                          supportingProofUrl: resProofUrl,
                          overallConclusion: resConclusion,
                          publishNow: true,
                        },
                        resRevisionReason
                      )
                    }
                    className="px-3 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer"
                  >
                    Publish Official Results (Immutable)
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 10. Testimonies */}
          <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-3 text-xs">
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <MessageSquareQuote className="w-4 h-4 text-[#B89246]" />
              <span>10. Verified Testimonies (Subjects & Testers)</span>
            </h3>
            {entryTestimonies.length === 0 ? (
              <p className="ak-text-muted italic">No testimonies recorded yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {entryTestimonies.map((t) => (
                  <div key={t.id} className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{t.displayLabel}</span>
                      <span className="text-[11px] font-semibold text-[#B89246]">{t.authorType}</span>
                    </div>
                    <p className="text-xs leading-relaxed">&ldquo;{t.statement}&rdquo;</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] ak-text-muted">
                      <span>
                        Consent Verified: <strong>{t.hasConsentedContact ? 'Yes' : 'Anonymous'}</strong>
                      </span>
                      {t.verificationUrl && (
                        <a
                          href={t.verificationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#B89246] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Proof Link</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {isSignedIn && entryProjects.length > 0 && (
              <div className="p-3 rounded-xl border border-[var(--ak-border)] space-y-2">
                <div className="font-semibold">Add Verified Testimony</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <select
                    value={testAuthorType}
                    onChange={(e) => setTestAuthorType(e.target.value as 'Subject' | 'Tester')}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface"
                  >
                    <option value="Subject">Test Subject</option>
                    <option value="Tester">Tester</option>
                  </select>
                  <input
                    type="text"
                    value={testSubjectCode}
                    onChange={(e) => setTestSubjectCode(e.target.value)}
                    placeholder="Subject Code (if Subject)"
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                  <input
                    type="text"
                    value={testDisplayLabel}
                    onChange={(e) => setTestDisplayLabel(e.target.value)}
                    placeholder="Safe Display Label"
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                  <input
                    type="url"
                    value={testVerifyUrl}
                    onChange={(e) => setTestVerifyUrl(e.target.value)}
                    placeholder="Verification URL (optional)"
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                </div>
                <textarea
                  rows={2}
                  value={testStatement}
                  onChange={(e) => setTestStatement(e.target.value)}
                  placeholder="Write direct observation or outcome testimony..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={testConsent}
                      onChange={(e) => setTestConsent(e.target.checked)}
                      className="accent-[#C5A059]"
                    />
                    <span>I confirm consent for verification auditing (private contacts remain confidential)</span>
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await submitQaTestimony({
                        projectId: activeProjectForForm,
                        entryId: entry.id,
                        authorType: testAuthorType,
                        subjectCode: testSubjectCode,
                        displayLabel: testDisplayLabel,
                        statement: testStatement,
                        verificationUrl: testVerifyUrl,
                        hasConsentedContact: testConsent,
                      });
                      if (ok) {
                        setTestStatement('');
                        setTestSubjectCode('');
                        setTestVerifyUrl('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer"
                  >
                    Submit Testimony
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* SECTION E: SOURCE VERIFICATION, INDEPENDENT REVIEWS & REVISION HISTORY */}
      {activeTab === 'verification' && (
        <section className="space-y-4 text-xs">
          <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-3">
            <h2 className="font-cinzel text-sm sm:text-base font-bold">
              Section E · Source Verification & Independent Reviewer Sign-offs
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl border border-[var(--ak-border)]">
                <div className="text-[11px] ak-text-muted">Evidence Classification</div>
                <div className="font-bold text-sm">{classificationLabel}</div>
              </div>
              <div className="p-3 rounded-xl border border-[var(--ak-border)]">
                <div className="text-[11px] ak-text-muted">Workflow Status</div>
                <div className="font-bold text-sm">{entry.workflowStatus}</div>
              </div>
              <div className="p-3 rounded-xl border border-[var(--ak-border)]">
                <div className="text-[11px] ak-text-muted">References & Last Updated</div>
                <div className="font-medium truncate">
                  {fieldsMap.referencesAndLastUpdated || fieldsMap.clinicalReferencesAndLastUpdated || entry.lastUpdated}
                </div>
              </div>
            </div>

            {canReview && (
              <div className="p-4 rounded-xl border border-[#C5A059] space-y-2.5">
                <div className="font-bold flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-[#B89246]" />
                  <span>Independent Reviewer Sign-Off Panel</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={reviewDecision}
                    onChange={(e) =>
                      setReviewDecision(e.target.value as 'Approved' | 'ChangesRequested' | 'Rejected')
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface"
                  >
                    <option value="Approved">Approve & Publish</option>
                    <option value="ChangesRequested">Request Changes</option>
                    <option value="Rejected">Reject Submission</option>
                  </select>
                  <select
                    value={reviewClass}
                    onChange={(e) => setReviewClass(e.target.value as QaEvidenceClassification)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface"
                  >
                    <option value="IndependentlyReviewed">Independently Reviewed Evidence</option>
                    <option value="SourcedInformation">Sourced Information</option>
                    <option value="UnverifiedClaim">Unverified Claims</option>
                  </select>
                </div>
                {entry.category === 'Healthcare' && (
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reviewEthical}
                      onChange={(e) => setReviewEthical(e.target.checked)}
                      className="accent-[#C5A059]"
                    />
                    <span>Confirm Healthcare ethical oversight, contraindications, and coded subject confidentiality</span>
                  </label>
                )}
                <textarea
                  rows={2}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Reviewer evaluation findings and verification checklist notes..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
                <button
                  type="button"
                  onClick={() =>
                    reviewQaEntry(entry.id, reviewDecision, reviewClass, reviewNotes, reviewEthical)
                  }
                  className="px-4 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer"
                >
                  Record Reviewer Decision
                </button>
              </div>
            )}

            <div className="space-y-2 pt-2">
              <div className="font-semibold">Recorded Reviewer Decisions ({entryReviews.length})</div>
              {entryReviews.length === 0 ? (
                <p className="ak-text-muted italic">Pending independent review record.</p>
              ) : (
                entryReviews.map((rv) => (
                  <div key={rv.id} className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {rv.reviewerName} ({rv.reviewerUin}) · <strong>{rv.decision}</strong>
                      </span>
                      <span className="font-mono-num text-[11px] ak-text-muted">
                        {rv.classificationGranted} · {new Date(rv.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p>{rv.notes}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Revision History */}
          <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-2.5">
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-[#B89246]" />
              <span>Transparent Documented Revision History ({entryRevisions.length})</span>
            </h3>
            {entryRevisions.length === 0 ? (
              <p className="ak-text-muted italic">No post-publication revisions recorded.</p>
            ) : (
              entryRevisions.map((rev) => (
                <div key={rev.id} className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{rev.fieldChanged}</span>
                    <span className="font-mono-num text-[11px] ak-text-muted">
                      {rev.editorName} ({rev.editorUin}) · {new Date(rev.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[11px] ak-text-muted">Reason: {rev.reason}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1">
                    <div className="p-2 rounded bg-rose-500/5 border border-rose-500/20">
                      <span className="font-semibold">Original: </span>{rev.previousValue}
                    </div>
                    <div className="p-2 rounded bg-emerald-500/5 border border-emerald-500/20">
                      <span className="font-semibold">Revised: </span>{rev.newValue}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* AI ASSISTANCE PANEL */}
      {activeTab === 'ai' && (
        <section className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-cinzel text-sm sm:text-base font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#B89246]" />
                <span>AI Research, Quality Assurance & Educational Assistant</span>
              </h2>
              <p className="ak-text-muted text-[11px]">
                Strict guardrails active: Never fabricates citations, testimonies, or test outcomes, never alters historical data, and never approves medical treatments.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'research' as const, label: '1. Research Gaps & Source Suggestions' },
              { id: 'qa_audit' as const, label: '2. QA Denominator & Contradiction Audit' },
              { id: 'explain' as const, label: '3. Student Study Explainer' },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                disabled={aiLoading}
                onClick={() => handleRunAi(btn.id)}
                className={`px-3 py-1.5 rounded-xl font-semibold border cursor-pointer flex items-center gap-1.5 ${
                  aiMode === btn.id && aiOutput
                    ? 'ak-gold-container border-[#C5A059]'
                    : 'border-[var(--ak-border)] hover:border-[#C5A059]'
                }`}
              >
                {aiLoading && aiMode === btn.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FlaskConical className="w-3.5 h-3.5" />
                )}
                <span>{btn.label}</span>
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder="Optional focus question about this study, methodology, or implementation..."
              className="flex-1 px-3 py-2 rounded-xl border border-[var(--ak-border)] bg-transparent text-xs"
            />
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => handleRunAi(aiMode)}
              className="px-4 py-2 rounded-xl ak-gold-container font-semibold cursor-pointer disabled:opacity-60"
            >
              {aiLoading ? 'Analyzing...' : 'Ask AI'}
            </button>
          </div>

          {aiOutput && (
            <div className="p-4 rounded-xl border border-[#C5A059]/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-sm">{aiOutput.headline}</h3>
                <span className="font-mono-num text-[11px] ak-text-muted">
                  Mode: {aiOutput.mode}
                </span>
              </div>
              <p className="leading-relaxed whitespace-pre-wrap">{aiOutput.summary}</p>
              {aiOutput.findings.length > 0 && (
                <div className="space-y-1">
                  <div className="font-semibold">Key Audit / Study Points:</div>
                  <ul className="list-disc pl-5 space-y-1">
                    {aiOutput.findings.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}
              {aiOutput.missingOrWeakFields.length > 0 && (
                <div className="space-y-1">
                  <div className="font-semibold text-amber-600 dark:text-amber-400">
                    Missing / Clarification Recommended:
                  </div>
                  <ul className="list-disc pl-5 space-y-1">
                    {aiOutput.missingOrWeakFields.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}
              {aiOutput.suggestedSourceNumbers.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">Verified Catalog Links:</span>
                  {aiOutput.suggestedSourceNumbers.map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => onNavigateSource(src)}
                      className="px-2 py-0.5 rounded border border-[#C5A059] text-[#B89246] font-mono-num font-bold cursor-pointer"
                    >
                      {src}
                    </button>
                  ))}
                </div>
              )}
              <div className="p-2.5 rounded-lg border border-[var(--ak-border)] ak-gold-container-soft text-[11px]">
                {aiOutput.guardrailNotice}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
