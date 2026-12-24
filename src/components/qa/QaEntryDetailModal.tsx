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
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useAkrmna } from '../../context/AkrmnaContext';
import {
  QA_CATEGORY_FIELD_SPECS,
  QA_KARAM_CRITERIA_DEFS,
  aggregateEntryQaSummary,
  calculateContributionKaram,
  calculateEntryCompleteness,
  calculateQaMetrics,
  computeApplicationDashboardStats,
  computeTwentyPercentInnovationShare,
} from '../../lib/qaCalculations';
import type {
  QaCoInventor,
  QaContributionKind,
  QaEvidenceClassification,
  QaKaramEvaluationScores,
  QaPatentStatus,
  QaResearchEntry,
  QaSubjectOutcome,
} from '../../types/akrmna';

interface QaEntryDetailModalProps {
  entry: QaResearchEntry;
  onBack: () => void;
  onEdit: (entry: QaResearchEntry) => void;
  onDeleted?: () => void;
  onNavigateSource: (sourceNumberOrId: string) => void;
}

type DetailTab =
  | 'overview'
  | 'implementation'
  | 'qa'
  | 'applications'
  | 'contributions'
  | 'innovations'
  | 'verification'
  | 'ai';

export const QaEntryDetailModal: React.FC<QaEntryDetailModalProps> = ({
  entry,
  onBack,
  onEdit,
  onDeleted,
  onNavigateSource,
}) => {
  const {
    currentUser,
    isSignedIn,
    isAdminUser,
    currentUserQaRoles,
    qaEntries,
    qaProjects,
    qaSubjects,
    qaSubjectApplications,
    qaSubjectContacts,
    qaResults,
    qaTestimonies,
    qaReviews,
    qaRevisions,
    qaCompletions,
    qaKaramConfig,
    qaContributions,
    qaInventions,
    qaLicenses,
    qaRoyaltyPayouts,
    qaCertificates,
    adminConfig,
    openProfileModal,
    openQaCertificateModal,
    sharePost,
    submitQaEntryForReview,
    deleteQaResearchEntry,
    reviewQaEntry,
    runQaAiAssist,
    runQaPatentCheck,
    saveQaEntryPatentInfo,
    claimQaEntryPatent,
    createQaTestingProject,
    configureQaExamSubjectReward,
    applyAsQaTestSubject,
    reviewQaSubjectApplication,
    withdrawQaSubjectApplication,
    addQaPreRegisteredSubject,
    lockQaPreRegistration,
    recordQaSubjectOutcome,
    saveQaTestResult,
    submitQaTestimony,
    completeQaResearchStudy,
    submitQaContribution,
    evaluateQaContribution,
    submitQaInvention,
    verifyQaInventionStatus,
    createQaLicenseAgreement,
    authorizeQaLicenseAgreement,
    recordQaLicenseRevenueAndPayout,
  } = useAkrmna();

  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [reflectionNote, setReflectionNote] = useState('');
  const [completing, setCompleting] = useState(false);
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState(false);
  const [deletingEntry, setDeletingEntry] = useState(false);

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
  const [subjReqFulfilledMap, setSubjReqFulfilledMap] = useState<Record<string, boolean>>({});

  // Section 21 & 22: Test Subject Application & Karam Reward state
  const [appProjId, setAppProjId] = useState<string>('');
  const [appName, setAppName] = useState<string>(currentUser.uid !== 'guest' ? currentUser.displayName : '');
  const [appContact, setAppContact] = useState<string>(currentUser.uid !== 'guest' ? currentUser.email : '');
  const [appEligibility, setAppEligibility] = useState<string>('');
  const [appConsent, setAppConsent] = useState<boolean>(false);
  const [appHealthcareMinimal, setAppHealthcareMinimal] = useState<boolean>(false);
  const [appSubmitting, setAppSubmitting] = useState<boolean>(false);
  const [rejectReasonMap, setRejectReasonMap] = useState<Record<string, string>>({});
  const [withdrawReasonMap, setWithdrawReasonMap] = useState<Record<string, string>>({});
  const [adminRewardProjId, setAdminRewardProjId] = useState<string>('');
  const [adminRewardOpen, setAdminRewardOpen] = useState<boolean>(true);
  const [adminRewardKaram, setAdminRewardKaram] = useState<number>(10);
  const [adminPartialPct, setAdminPartialPct] = useState<number>(50);
  const [adminWithdrawalPct, setAdminWithdrawalPct] = useState<number>(25);
  const [adminRewardTerms, setAdminRewardTerms] = useState<string>('');
  const [adminRewardEthicalOk, setAdminRewardEthicalOk] = useState<boolean>(true);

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

  // Section 16: Student Contribution form & QA Reviewer evaluation state
  const [contribKind, setContribKind] = useState<QaContributionKind>('Information');
  const [contribFields, setContribFields] = useState<string[]>([]);
  const [contribTitle, setContribTitle] = useState('');
  const [contribContent, setContribContent] = useState('');
  const [contribScience, setContribScience] = useState('');
  const [contribRefs, setContribRefs] = useState('');
  const [contribPractical, setContribPractical] = useState('');
  const [contribEvidenceUrl, setContribEvidenceUrl] = useState('');
  const [contribSubmitting, setContribSubmitting] = useState(false);

  const [evalTargetId, setEvalTargetId] = useState<string | null>(null);
  const [evalScores, setEvalScores] = useState<QaKaramEvaluationScores>({
    accuracy: 8,
    originality: 7,
    completeness: 8,
    practicalValue: 8,
    verification: 7,
    improvement: 8,
    qualityAssurance: 8,
  });
  const [evalPracticalResult, setEvalPracticalResult] = useState<'Passed' | 'NotApplicable' | 'NeedsImprovement'>('NotApplicable');
  const [evalPracticalScore, setEvalPracticalScore] = useState<number>(85);
  const [evalNotes, setEvalNotes] = useState('');
  const [evalApplyToEntry, setEvalApplyToEntry] = useState(true);
  const [evalIssueCert, setEvalIssueCert] = useState(true);

  // Section 17: SAIP Invention submission, Verification & 20% Commercial Licensing state
  const [invTitle, setInvTitle] = useState('');
  const [invSummary, setInvSummary] = useState('');
  const [invClaims, setInvClaims] = useState('');
  const [invConfidential, setInvConfidential] = useState(false);
  const [invLegalNotice, setInvLegalNotice] = useState(false);
  const [invCoInventors, setInvCoInventors] = useState<QaCoInventor[]>([
    { uid: currentUser.uid !== 'guest' ? currentUser.uid : undefined, uin: currentUser.uin, name: currentUser.displayName, sharePct: 100 },
  ]);
  const [invSubmitting, setInvSubmitting] = useState(false);

  const [examTargetId, setExamTargetId] = useState<string | null>(null);
  const [examStatus, setExamStatus] = useState<QaPatentStatus>('Potentially Original');
  const [examRefNum, setExamRefNum] = useState('');
  const [examNotes, setExamNotes] = useState('');
  const [examIssueCert, setExamIssueCert] = useState(true);

  const [licInventionId, setLicInventionId] = useState<string>('');
  const [licLicenseeUin, setLicLicenseeUin] = useState(currentUser.uin !== 'GUEST' ? currentUser.uin : '');
  const [licLicenseeName, setLicLicenseeName] = useState(currentUser.uid !== 'guest' ? currentUser.displayName : '');
  const [licRevDef, setLicRevDef] = useState('Net commercial unit revenue from manufactured sales & institutional licensing');
  const [licAccepted, setLicAccepted] = useState(false);

  const [payoutLicenseId, setPayoutLicenseId] = useState<string | null>(null);
  const [payoutRevKaram, setPayoutRevKaram] = useState<number>(100);
  const [payoutNotes, setPayoutNotes] = useState('');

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
  const entryApplications = useMemo(
    () => qaSubjectApplications.filter((a) => a.entryId === entry.id),
    [entry.id, qaSubjectApplications]
  );
  const openApplicationProjects = useMemo(
    () => entryProjects.filter((p) => p.applicationsOpen !== false && !p.preRegistrationLocked),
    [entryProjects]
  );
  const entryAppStats = useMemo(
    () => computeApplicationDashboardStats({ applications: entryApplications, subjects: entrySubjects }),
    [entryApplications, entrySubjects]
  );
  const entryContributions = useMemo(
    () => qaContributions.filter((c) => c.entryId === entry.id),
    [entry.id, qaContributions]
  );
  const entryInventions = useMemo(
    () => qaInventions.filter((i) => i.entryId === entry.id),
    [entry.id, qaInventions]
  );
  const entryLicenses = useMemo(
    () => qaLicenses.filter((l) => l.entryId === entry.id),
    [entry.id, qaLicenses]
  );
  const entryPayouts = useMemo(
    () => qaRoyaltyPayouts.filter((p) => p.entryId === entry.id),
    [entry.id, qaRoyaltyPayouts]
  );
  const entryCertificates = useMemo(
    () => qaCertificates.filter((c) => c.entryId === entry.id),
    [entry.id, qaCertificates]
  );
  const completeness = useMemo(() => calculateEntryCompleteness(entry), [entry]);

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
  const isOwner =
    entry.authorUid === currentUser.uid ||
    isAdminUser ||
    currentUserQaRoles.includes('Administrator');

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

  const [lastPatentCheckResult, setLastPatentCheckResult] = useState<{
    entryId: string;
    info: NonNullable<typeof entry.patentInfo>;
  } | null>(null);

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
        setLastPatentCheckResult({ entryId: entry.id, info: res });
        if (isOwner || canReview) {
          await saveQaEntryPatentInfo(entry.id, res);
        }
      }
    } finally {
      setPatentChecking(false);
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
          {openApplicationProjects.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setAppProjId(openApplicationProjects[0].id);
                setActiveTab('applications');
              }}
              className="px-3 py-1.5 rounded-xl ak-gold-container text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Apply as Test Subject</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('applications')}
              className="px-3 py-1.5 rounded-xl border border-[var(--ak-border)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Subject Applications ({entryApplications.length})</span>
            </button>
          )}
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
              <span>Edit / Recategorize</span>
            </button>
          )}
          {isOwner && (
            confirmDeleteEntry ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={deletingEntry}
                  onClick={async () => {
                    setDeletingEntry(true);
                    try {
                      const ok = await deleteQaResearchEntry(entry.id);
                      if (ok) {
                        setConfirmDeleteEntry(false);
                        onDeleted ? onDeleted() : onBack();
                      }
                    } finally {
                      setDeletingEntry(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {deletingEntry ? 'Deleting...' : 'Confirm Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteEntry(false)}
                  className="px-2.5 py-1.5 rounded-xl border border-[var(--ak-border)] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteEntry(true)}
                className="px-3 py-1.5 rounded-xl border border-red-500/50 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Entry</span>
              </button>
            )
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

            {/* Completeness Indicator & Student Contribution Prompt */}
            <div className="pt-1.5 flex flex-wrap items-center gap-2.5 text-[11px]">
              <div className="flex items-center gap-2 min-w-[180px]">
                <progress
                  value={completeness.completenessPct}
                  max={100}
                  className="w-24 h-2 rounded-full overflow-hidden accent-[#C5A059]"
                />
                <span className="font-mono-num font-bold">
                  {completeness.filledCount}/{completeness.totalCount} fields ({completeness.completenessPct}%)
                </span>
              </div>
              {completeness.isIncomplete ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('contributions')}
                  className="px-2.5 py-1 rounded-lg border border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold cursor-pointer"
                >
                  {completeness.missingFieldLabels.length} Incomplete Fields · Contribute to Earn Karam
                </button>
              ) : (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  All standardized fields documented
                </span>
              )}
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
            {(() => {
              const shownPatent =
                entry.patentInfo ||
                (lastPatentCheckResult?.entryId === entry.id ? lastPatentCheckResult.info : undefined);
              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#B89246]" />
                      <span>Patent Status · Non-Exclusive 20% Profit-Share</span>
                    </span>
                    <div className="flex items-center gap-2">
                      {shownPatent && (
                        <span className="font-mono-num text-[11px] font-bold text-[#B89246]">
                          {shownPatent.patentNumberOrRef || 'Checked'} · {shownPatent.isPatented ? '20% Profit-Share' : '0% Share'}
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={patentChecking}
                        onClick={handlePatentRecheck}
                        className="text-[11px] font-semibold text-[#B89246] hover:underline cursor-pointer disabled:opacity-60"
                      >
                        {patentChecking ? 'Checking...' : shownPatent ? 'Re-check Internally' : 'Check Now'}
                      </button>
                    </div>
                  </div>
                  {shownPatent ? (
                    <>
                      <div className="text-[11px] font-semibold">{shownPatent.patentStatusLabel}</div>
                      <p className="text-[11px] ak-text-muted">{shownPatent.patentSummary}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span>Owner: <strong>{shownPatent.patentOwnerName}</strong> · <em>Not exclusive (profit-share only)</em></span>
                        {!shownPatent.isPatented && isOwner && (
                          <button
                            type="button"
                            onClick={() => claimQaEntryPatent(entry.id)}
                            className="px-2.5 py-1 rounded-md ak-gold-container font-semibold cursor-pointer"
                          >
                            Register Non-Exclusive 20% Profit-Share
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="text-[11px] ak-text-muted">
                      Not exclusive — profit-share only (20% of commercial net profit). Checks run automatically inside Akrmna on save; click &quot;Check Now&quot; to run immediately.
                    </p>
                  )}
                </>
              );
            })()}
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

      {/* Navigation Tabs across Entry Sections + Applications + Contributions + Patents + AI */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--ak-border)] pb-2">
        {[
          { id: 'overview' as const, label: `Section B · Research Info (${fieldSpecs.length} Fields)` },
          { id: 'implementation' as const, label: 'Section C · Practical Implementation' },
          { id: 'qa' as const, label: `Section D · Quality Assurance (${qaSummary.metrics.successDisplay})` },
          { id: 'applications' as const, label: `Test Subject Applications (${entryApplications.length})` },
          { id: 'contributions' as const, label: `Student Contributions & Karam (${entryContributions.length})` },
          { id: 'innovations' as const, label: `Inventions, Akrmna Patents & 20% (${entryInventions.length})` },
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
                      <th className="py-2 pr-3">Participation Karam</th>
                      <th className="py-2 pr-3">Summary</th>
                      {isSignedIn && <th className="py-2">Update Outcome & Reward</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {entrySubjects.map((s) => {
                      const reqFulfilled = subjReqFulfilledMap[s.id] ?? (s.participationRequirementsFulfilled !== false);
                      return (
                        <tr key={s.id} className="border-b border-[var(--ak-border)]/50">
                          <td className="py-2 pr-3 font-mono-num font-bold text-[#B89246]">{s.subjectCode}</td>
                          <td className="py-2 pr-3">{s.locked ? 'Locked' : 'Pre-Reg'}</td>
                          <td className="py-2 pr-3 font-semibold">{s.status}</td>
                          <td className="py-2 pr-3 font-mono-num text-[11px]">
                            <div>
                              Agreed: <strong>{s.agreedRewardKaram ?? 0} K</strong>
                            </div>
                            <div className="ak-text-muted">
                              Awarded: <strong>{s.awardedKaram ?? 0} K</strong> ({s.rewardStatus || 'Eligible'})
                            </div>
                          </td>
                          <td className="py-2 pr-3 ak-text-muted">{s.outcomeSummary || '—'}</td>
                          {isSignedIn && (
                            <td className="py-2 space-y-1">
                              <select
                                value={s.status}
                                onChange={(e) =>
                                  recordQaSubjectOutcome(
                                    s.id,
                                    e.target.value as QaSubjectOutcome,
                                    s.outcomeSummary || `Updated to ${e.target.value}`,
                                    reqFulfilled
                                  )
                                }
                                className="px-2 py-1 rounded border border-[var(--ak-border)] ak-surface text-[11px]"
                              >
                                {(['Registered', 'Successful', 'Failed', 'Inconclusive', 'Incomplete', 'Withdrawn'] as QaSubjectOutcome[]).map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                              </select>
                              <label className="flex items-center gap-1 text-[10px] ak-text-muted cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={reqFulfilled}
                                  onChange={(e) =>
                                    setSubjReqFulfilledMap((prev) => ({ ...prev, [s.id]: e.target.checked }))
                                  }
                                  className="accent-[#C5A059]"
                                />
                                <span>Participation Req. Fulfilled</span>
                              </label>
                            </td>
                          )}
                        </tr>
                      );
                    })}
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

      {/* SECTION 16 & 18: STUDENT RESEARCH CONTRIBUTIONS, 7-CRITERION KARAM REWARDS & CERTIFICATES */}
      {activeTab === 'contributions' && (
        <section className="space-y-4 text-xs">
          {/* Missing fields highlight + Value-based Policy Card */}
          <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-cinzel text-sm sm:text-base font-bold">
                  Student Research Funding &amp; Multi-Contributor Rewards
                </h2>
                <p className="ak-text-muted text-[11px]">
                  Multiple students can independently contribute information, scientific explanations, references, practical instructions, and testing evidence to the same entry. Each contributor is credited separately and awarded Karam strictly on 7 admin-defined value criteria — never on text length.
                </p>
              </div>
              <span className="font-mono-num text-[11px] font-bold text-[#B89246]">
                Active Karam Scale: {qaKaramConfig.minRewardKaram}–{qaKaramConfig.maxRewardKaram} K (+{qaKaramConfig.practicalCompetencyBonusKaram} K practical bonus)
              </span>
            </div>

            {completeness.isIncomplete && (
              <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/5 space-y-1">
                <div className="font-semibold text-amber-700 dark:text-amber-300">
                  Incomplete Fields Seeking Student Contributions ({completeness.missingFieldLabels.length}):
                </div>
                <p className="text-[11px] ak-text-muted">{completeness.missingFieldLabels.join(' · ')}</p>
              </div>
            )}

            {/* Contribution Form */}
            {isSignedIn && (
              <div className="p-3.5 rounded-xl border border-[#C5A059]/60 space-y-3">
                <div className="font-bold text-sm">Submit Student Research Contribution</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-[11px] ak-text-muted">Contribution Category</span>
                    <select
                      value={contribKind}
                      onChange={(e) => setContribKind(e.target.value as QaContributionKind)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface"
                    >
                      <option value="Information">Added / Completed Information</option>
                      <option value="ScientificExplanation">Scientific Explanation</option>
                      <option value="References">Supporting References &amp; Citations</option>
                      <option value="PracticalInstructions">Practical Instructions</option>
                      <option value="TestingEvidence">Testing Evidence</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] ak-text-muted">Contribution Headline</span>
                    <input
                      type="text"
                      value={contribTitle}
                      onChange={(e) => setContribTitle(e.target.value)}
                      placeholder="Concise title describing your added research value"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                  </label>
                </div>

                {/* Target fields multi-select */}
                <div className="space-y-1">
                  <span className="text-[11px] ak-text-muted block">
                    Target Standardized Fields (missing fields marked *)
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-lg border border-[var(--ak-border)]">
                    {fieldSpecs.map((def) => {
                      const isMissing = !String(fieldsMap[def.key] || '').trim() || String(fieldsMap[def.key] || '').trim().length < 3;
                      const selected = contribFields.includes(def.key);
                      return (
                        <button
                          key={def.key}
                          type="button"
                          onClick={() =>
                            setContribFields((prev) =>
                              prev.includes(def.key) ? prev.filter((k) => k !== def.key) : [...prev, def.key]
                            )
                          }
                          className={`px-2 py-1 rounded-md border text-[11px] cursor-pointer ${
                            selected
                              ? 'ak-gold-container border-[#C5A059] font-semibold'
                              : isMissing
                                ? 'border-amber-500/60 text-amber-700 dark:text-amber-300'
                                : 'border-[var(--ak-border)]'
                          }`}
                        >
                          {def.no}. {def.label}
                          {isMissing ? ' *' : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={contribContent}
                  onChange={(e) => setContribContent(e.target.value)}
                  placeholder="Primary research content, measurements, methodology, or technical improvement..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <textarea
                    rows={2}
                    value={contribScience}
                    onChange={(e) => setContribScience(e.target.value)}
                    placeholder="Scientific principles & underlying explanation (optional)"
                    className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                  <textarea
                    rows={2}
                    value={contribPractical}
                    onChange={(e) => setContribPractical(e.target.value)}
                    placeholder="Practical hands-on instructions & safety tolerances (optional)"
                    className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                  <input
                    type="text"
                    value={contribRefs}
                    onChange={(e) => setContribRefs(e.target.value)}
                    placeholder="Supporting references / standards / DOI (optional)"
                    className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                  <input
                    type="url"
                    value={contribEvidenceUrl}
                    onChange={(e) => setContribEvidenceUrl(e.target.value)}
                    placeholder="Testing evidence or practical demo URL (optional)"
                    className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={contribSubmitting}
                    onClick={async () => {
                      setContribSubmitting(true);
                      try {
                        const created = await submitQaContribution({
                          entryId: entry.id,
                          contributionKind: contribKind,
                          targetFieldKeys: contribFields.length > 0 ? contribFields : [fieldSpecs[2]?.key || fieldSpecs[0].key],
                          title: contribTitle,
                          content: contribContent,
                          scientificExplanation: contribScience,
                          referencesText: contribRefs,
                          practicalInstructions: contribPractical,
                          testingEvidenceUrl: contribEvidenceUrl,
                        });
                        if (created) {
                          setContribTitle('');
                          setContribContent('');
                          setContribScience('');
                          setContribRefs('');
                          setContribPractical('');
                          setContribEvidenceUrl('');
                          setContribFields([]);
                        }
                      } finally {
                        setContribSubmitting(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl ak-gold-container font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {contribSubmitting ? 'Submitting Contribution...' : 'Submit for QA Evaluation'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Recorded Contributions List + Reviewer 7-Criterion Scoring */}
          <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-3">
            <h3 className="font-cinzel text-sm font-bold">
              Recorded Contributor Credit &amp; Value Evaluations ({entryContributions.length})
            </h3>
            {entryContributions.length === 0 ? (
              <p className="ak-text-muted italic">No student research contributions recorded on this entry yet.</p>
            ) : (
              <div className="space-y-3">
                {entryContributions.map((c) => {
                  const previewCalc = calculateContributionKaram(
                    evalScores,
                    qaKaramConfig,
                    evalPracticalResult === 'Passed'
                  );
                  const isEvaluating = evalTargetId === c.id;
                  const relatedCert = entryCertificates.find((cert) => cert.contributionId === c.id);
                  return (
                    <div key={c.id} className="p-3.5 rounded-xl border border-[var(--ak-border)] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="font-bold text-sm">{c.title}</div>
                          <div className="text-[11px] ak-text-muted">
                            Author:{' '}
                            <button
                              type="button"
                              onClick={() => openProfileModal(c.contributorUid)}
                              className="font-semibold text-[#B89246] hover:underline cursor-pointer"
                            >
                              {c.contributorName} ({c.contributorUin})
                            </button>{' '}
                            · Kind: <strong>{c.contributionKind}</strong> · Target Fields:{' '}
                            <span className="font-mono-num">{c.targetFieldKeys.join(', ')}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[#B89246] font-mono-num">
                            {c.status}
                            {c.weightedScore ? ` · ${c.weightedScore}/10` : ''}
                          </div>
                          {c.rewardKaram > 0 && (
                            <div className="text-[11px] font-mono-num text-emerald-600 dark:text-emerald-400 font-bold">
                              +{c.rewardKaram} Karam ({c.rewardClaimed ? 'Claimed' : 'Pending Auto-Claim'})
                            </div>
                          )}
                        </div>
                      </div>

                      <p className="leading-relaxed whitespace-pre-wrap">{c.content}</p>
                      {c.scientificExplanation && (
                        <div className="text-[11px] p-2 rounded-lg border border-[var(--ak-border)]">
                          <strong>Scientific Explanation:</strong> {c.scientificExplanation}
                        </div>
                      )}
                      {c.practicalInstructions && (
                        <div className="text-[11px] p-2 rounded-lg border border-[var(--ak-border)]">
                          <strong>Practical Instructions:</strong> {c.practicalInstructions}
                        </div>
                      )}
                      {c.referencesText && (
                        <div className="text-[11px] ak-text-muted">
                          <strong>References:</strong> {c.referencesText}
                        </div>
                      )}
                      {c.testingEvidenceUrl && (
                        <div>
                          <a
                            href={c.testingEvidenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] text-[#B89246] hover:underline inline-flex items-center gap-1"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            <span>View Testing Evidence</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}

                      {/* 7-criterion scores grid when reviewed */}
                      {c.evaluationScores && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 pt-1 text-[11px]">
                          {QA_KARAM_CRITERIA_DEFS.map((def) => (
                            <div key={def.key} className="p-1.5 rounded-lg border border-[var(--ak-border)] text-center">
                              <div className="ak-text-muted truncate" title={def.purpose}>{def.label}</div>
                              <div className="font-mono-num font-bold text-[#B89246]">
                                {c.evaluationScores?.[def.key] ?? 0}/10
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] border-t border-[var(--ak-border)]/60">
                        <span className="ak-text-muted">
                          {c.reviewerNotes
                            ? `QA Review (${c.reviewerName}): ${c.reviewerNotes}`
                            : 'Awaiting independent QA Review before Karam payout or certificate issuance.'}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {relatedCert && (
                            <button
                              type="button"
                              onClick={() => openQaCertificateModal(relatedCert.certificateNumber)}
                              className="px-2.5 py-1 rounded-lg ak-gold-container-soft border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Award className="w-3.5 h-3.5 text-[#B89246]" />
                              <span>{relatedCert.certificateNumber}</span>
                            </button>
                          )}
                          {canReview && (c.status === 'SubmittedForReview' || c.status === 'ChangesRequested') && (
                            <button
                              type="button"
                              onClick={() => setEvalTargetId(isEvaluating ? null : c.id)}
                              className="px-2.5 py-1 rounded-lg ak-gold-container font-semibold cursor-pointer"
                            >
                              {isEvaluating ? 'Close QA Scoring' : 'Evaluate & Reward Karam'}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Reviewer Evaluation Form (7 Criteria, never text length) */}
                      {isEvaluating && canReview && (
                        <div className="p-3.5 rounded-xl border border-[#C5A059] space-y-3 mt-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold">QA Value Evaluation (7 Weighted Criteria)</span>
                            <span className="font-mono-num font-bold text-[#B89246]">
                              Weighted Score: {previewCalc.weightedScore}/10 · Reward:{' '}
                              {previewCalc.eligible ? `${previewCalc.rewardKaram} Karam` : 'Below Minimum Threshold'}
                            </span>
                          </div>
                          <p className="text-[11px] ak-text-muted">
                            Policy reminder: Evaluate strictly on factual research value added, never word/character count.
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                            {QA_KARAM_CRITERIA_DEFS.map((def) => (
                              <label key={def.key} className="p-2 rounded-lg border border-[var(--ak-border)] space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="font-semibold">{def.label} ({qaKaramConfig.weights[def.key]}%)</span>
                                  <span className="font-mono-num font-bold text-[#B89246]">{evalScores[def.key]}/10</span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={10}
                                  step={0.5}
                                  value={evalScores[def.key]}
                                  onChange={(e) =>
                                    setEvalScores((prev) => ({ ...prev, [def.key]: Number(e.target.value) }))
                                  }
                                  className="w-full accent-[#C5A059]"
                                />
                              </label>
                            ))}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <label className="space-y-1">
                              <span className="text-[11px] ak-text-muted">Practical Competency Assessment</span>
                              <select
                                value={evalPracticalResult}
                                onChange={(e) =>
                                  setEvalPracticalResult(
                                    e.target.value as 'Passed' | 'NotApplicable' | 'NeedsImprovement'
                                  )
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface"
                              >
                                <option value="NotApplicable">Research Verification Only (No Practical Exam)</option>
                                <option value="Passed">Passed Practical Exam (+{qaKaramConfig.practicalCompetencyBonusKaram} K + Practical Cert)</option>
                                <option value="NeedsImprovement">Practical Needs Improvement</option>
                              </select>
                            </label>
                            {evalPracticalResult === 'Passed' && (
                              <label className="space-y-1">
                                <span className="text-[11px] ak-text-muted">Practical Exam Score (%)</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={evalPracticalScore}
                                  onChange={(e) => setEvalPracticalScore(Number(e.target.value))}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                                />
                              </label>
                            )}
                          </div>
                          <input
                            type="text"
                            value={evalNotes}
                            onChange={(e) => setEvalNotes(e.target.value)}
                            placeholder="Reviewer justification notes..."
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                          />
                          <div className="flex flex-wrap items-center gap-4 text-[11px]">
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={evalApplyToEntry}
                                onChange={(e) => setEvalApplyToEntry(e.target.checked)}
                                className="accent-[#C5A059]"
                              />
                              <span>Merge approved contribution into entry fields &amp; revision log</span>
                            </label>
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={evalIssueCert}
                                onChange={(e) => setEvalIssueCert(e.target.checked)}
                                className="accent-[#C5A059]"
                              />
                              <span>Issue verified Akrmna certificate(s)</span>
                            </label>
                          </div>
                          <div className="flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await evaluateQaContribution({
                                  contributionId: c.id,
                                  decision: 'Rejected',
                                  scores: evalScores,
                                  practicalAssessmentResult: evalPracticalResult,
                                  reviewerNotes: evalNotes || 'Rejected after QA review.',
                                });
                                if (ok) setEvalTargetId(null);
                              }}
                              className="px-3 py-1.5 rounded-lg border border-rose-500/60 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                            >
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await evaluateQaContribution({
                                  contributionId: c.id,
                                  decision: 'ChangesRequested',
                                  scores: evalScores,
                                  practicalAssessmentResult: evalPracticalResult,
                                  reviewerNotes: evalNotes || 'Please clarify citations or verification steps.',
                                });
                                if (ok) setEvalTargetId(null);
                              }}
                              className="px-3 py-1.5 rounded-lg border border-amber-500/60 font-semibold cursor-pointer"
                            >
                              Request Changes
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await evaluateQaContribution({
                                  contributionId: c.id,
                                  decision: 'Approved',
                                  scores: evalScores,
                                  practicalAssessmentResult: evalPracticalResult,
                                  practicalExamScore:
                                    evalPracticalResult === 'Passed' ? evalPracticalScore : undefined,
                                  reviewerNotes: evalNotes || 'Verified scientific & practical value added.',
                                  applyChangesToEntry: evalApplyToEntry,
                                  issueCertificateNow: evalIssueCert,
                                });
                                if (ok) setEvalTargetId(null);
                              }}
                              className="px-4 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer"
                            >
                              Approve &amp; Award Karam
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Certificates Issued on this Research Entry */}
          {entryCertificates.length > 0 && (
            <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 space-y-2.5">
              <h3 className="font-cinzel text-sm font-bold flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#B89246]" />
                <span>Verified Certificates Issued for {entry.sourceNumber} ({entryCertificates.length})</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {entryCertificates.map((cert) => (
                  <button
                    key={cert.id}
                    type="button"
                    onClick={() => openQaCertificateModal(cert.certificateNumber)}
                    className="p-3 rounded-xl border border-[var(--ak-border)] hover:border-[#C5A059] text-left space-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num font-bold text-[#B89246]">{cert.certificateNumber}</span>
                      <span className="text-[11px] font-semibold">{cert.distinctionType} · {cert.status}</span>
                    </div>
                    <div className="font-bold">{cert.certificateCategory}</div>
                    <div className="text-[11px] ak-text-muted">
                      {cert.studentName} ({cert.studentUin}) · QA {cert.qaScore}%
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* SECTION 17: INTERNAL AKRMNA PATENT CHECKING, CONFIDENTIALITY & 20% COMMERCIAL LICENSING */}
      {activeTab === 'innovations' && (
        <section className="space-y-4 text-xs">
          {/* Legal vs Contractual 20% Policy Safeguard */}
          <div className="p-3.5 rounded-xl border border-[#C5A059]/60 ak-gold-container-soft flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#B89246] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold">
                Non-Exclusive 20% Profit-Share Patent Policy (Automated Inside Akrmna)
              </div>
              <p className="text-[11px] ak-text-muted">
                <strong>Patents here are NOT exclusive — they are profit-share records only.</strong> Anyone may still build, use, or commercialize a listed idea; when commercial profit is made, 20% of net profit goes to the registered patent owner(s). All checks run automatically inside Akrmna across QA entries, non-confidential inventions, Physical Engineering, and Marketplace listings (no external registries queried).
              </p>
            </div>
          </div>

          {/* Submit Original Invention + Co-Inventors + Pre-Publication Confidentiality */}
          {isSignedIn && (
            <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-3">
              <h2 className="font-cinzel text-sm sm:text-base font-bold">
                Submit Original Invention &amp; Run Internal Akrmna Patent Check
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={invTitle}
                  onChange={(e) => setInvTitle(e.target.value)}
                  placeholder="Invention / Novel Mechanism Title"
                  className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--ak-border)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={invConfidential}
                    onChange={(e) => setInvConfidential(e.target.checked)}
                    className="accent-[#C5A059]"
                  />
                  <span>
                    <Lock className="w-3.5 h-3.5 inline mr-1 text-[#B89246]" />
                    Confidential Pre-Publication (hides from public catalog before filing)
                  </span>
                </label>
              </div>
              <textarea
                rows={2}
                value={invSummary}
                onChange={(e) => setInvSummary(e.target.value)}
                placeholder="Technical summary of how the invention works..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
              />
              <textarea
                rows={2}
                value={invClaims}
                onChange={(e) => setInvClaims(e.target.value)}
                placeholder="Specific novelty claims distinguishing it from existing internal Akrmna records..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
              />

              {/* Multi-inventor ownership shares (must total 100%) */}
              <div className="p-3 rounded-xl border border-[var(--ak-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    Co-Inventor Ownership Shares (Total: {invCoInventors.reduce((a, b) => a + Number(b.sharePct || 0), 0)}%)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setInvCoInventors((prev) => [...prev, { uin: '', name: '', sharePct: 0 }])
                    }
                    className="text-[11px] font-semibold text-[#B89246] hover:underline cursor-pointer"
                  >
                    + Add Co-Inventor
                  </button>
                </div>
                {invCoInventors.map((ci, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={ci.uin}
                      onChange={(e) =>
                        setInvCoInventors((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, uin: e.target.value } : x))
                        )
                      }
                      placeholder="UIN (e.g. UIN-1)"
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                    />
                    <input
                      type="text"
                      value={ci.name}
                      onChange={(e) =>
                        setInvCoInventors((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                        )
                      }
                      placeholder="Inventor Full Name"
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent sm:col-span-2"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={ci.sharePct}
                        onChange={(e) =>
                          setInvCoInventors((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, sharePct: Number(e.target.value) } : x))
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                      />
                      {invCoInventors.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setInvCoInventors((prev) => prev.filter((_, i) => i !== idx))}
                          className="px-2 py-1 text-rose-500 font-bold cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={invLegalNotice}
                    onChange={(e) => setInvLegalNotice(e.target.checked)}
                    className="accent-[#C5A059]"
                  />
                  <span>
                    I understand this patent check compares strictly against internal Akrmna records and is subject to independent Akrmna Reviewer examination.
                  </span>
                </label>
                <button
                  type="button"
                  disabled={invSubmitting}
                  onClick={async () => {
                    setInvSubmitting(true);
                    try {
                      const saved = await submitQaInvention({
                        entryId: entry.id,
                        title: invTitle,
                        technicalSummary: invSummary,
                        noveltyClaims: invClaims,
                        isConfidential: invConfidential,
                        legalNoticeAccepted: invLegalNotice,
                        coInventors: invCoInventors,
                        runAiSaipCheck: true,
                      });
                      if (saved) {
                        setInvTitle('');
                        setInvSummary('');
                        setInvClaims('');
                        setLicInventionId(saved.id);
                      }
                    } finally {
                      setInvSubmitting(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl ak-gold-container font-semibold cursor-pointer disabled:opacity-60"
                >
                  {invSubmitting ? 'Checking Internal Akrmna Registry...' : 'Run Internal Patent Check + Save'}
                </button>
              </div>
            </div>
          )}

          {/* Recorded Inventions for this Entry */}
          <div className="space-y-3">
            {entryInventions.map((inv) => {
              const invLicenses = entryLicenses.filter((l) => l.inventionId === inv.id);
              const invPayouts = entryPayouts.filter((p) => p.inventionId === inv.id);
              const isExamining = examTargetId === inv.id;
              return (
                <div key={inv.id} className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-cinzel text-sm font-bold">{inv.title}</h3>
                        {inv.isConfidential && (
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-semibold inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" /> Confidential Pre-Publication
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] ak-text-muted">
                        Lead Inventor: {inv.inventorName} ({inv.inventorUin}) · Shares:{' '}
                        {inv.coInventors.map((c) => `${c.name} (${c.sharePct}%)`).join(', ')}
                      </div>
                    </div>
                    <div className="text-right space-y-1">
                      <div className="px-2.5 py-1 rounded-lg ak-gold-container font-bold text-[11px]">
                        {inv.patentStatus}
                      </div>
                      {inv.filingOrGrantNumber && (
                        <div className="font-mono-num text-[11px] ak-text-muted">Ref: {inv.filingOrGrantNumber}</div>
                      )}
                    </div>
                  </div>

                  <p className="leading-relaxed">{inv.technicalSummary}</p>
                  <div className="p-2.5 rounded-lg border border-[var(--ak-border)] text-[11px]">
                    <strong>Novelty Claims:</strong> {inv.noveltyClaims}
                  </div>
                  <div className="p-2.5 rounded-lg border border-[var(--ak-border)] text-[11px]">
                    <strong>Internal Akrmna Patent Assessment:</strong> {inv.originalityAssessment}
                  </div>

                  {/* Internal Registry References */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="px-2.5 py-1 rounded-lg border border-[#C5A059] text-[#B89246] font-semibold inline-flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" /> Internal Akrmna Patent Registry Only
                    </span>
                    {inv.supportingReferences.map((ref, rIdx) => (
                      <span
                        key={rIdx}
                        className="px-2.5 py-1 rounded-lg border border-[var(--ak-border)] inline-flex items-center gap-1 ak-text-muted"
                      >
                        {ref.source}: {ref.title}
                      </span>
                    ))}
                  </div>

                  {/* Similar Existing Inventions */}
                  {inv.similarInventions.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-semibold text-[11px]">Identified Similar Inventions &amp; Prior Art ({inv.similarInventions.length}):</div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {inv.similarInventions.map((sim, sIdx) => (
                          <div key={sIdx} className="p-2.5 rounded-lg border border-[var(--ak-border)] text-[11px] space-y-0.5">
                            <div className="font-semibold">{sim.title}</div>
                            <div className="ak-text-muted">
                              {sim.sourceName} · {sim.referenceNumber} · Owner: {sim.ownerOrAssignee}
                            </div>
                            <p>{sim.comparisonNote}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Independent Verification Controls (Reviewers / Admins) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--ak-border)]">
                    <span className="text-[11px] ak-text-muted">
                      {inv.independentVerified
                        ? `Independently Examined by ${inv.independentVerifierName}: ${inv.independentVerificationNotes || 'Verified'}`
                        : 'Pending independent IP/QA examination.'}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {canReview && (
                        <button
                          type="button"
                          onClick={() => {
                            setExamTargetId(isExamining ? null : inv.id);
                            setExamStatus(inv.patentStatus);
                            setExamRefNum(inv.filingOrGrantNumber || '');
                          }}
                          className="px-2.5 py-1 rounded-lg border border-[#C5A059] font-semibold cursor-pointer"
                        >
                          {isExamining ? 'Close Examination' : 'Independent Examination'}
                        </button>
                      )}
                      {isSignedIn && (
                        <button
                          type="button"
                          onClick={() => setLicInventionId(licInventionId === inv.id ? '' : inv.id)}
                          className="px-2.5 py-1 rounded-lg ak-gold-container font-semibold cursor-pointer"
                        >
                          {licInventionId === inv.id ? 'Close 20% License Form' : 'Create 20% Commercial License'}
                        </button>
                      )}
                    </div>
                  </div>

                  {isExamining && canReview && (
                    <div className="p-3 rounded-xl border border-[#C5A059] space-y-2 text-[11px]">
                      <div className="font-bold">Independent Patent Status Examination</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={examStatus}
                          onChange={(e) => setExamStatus(e.target.value as QaPatentStatus)}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface"
                        >
                          <option value="Existing Invention">Existing Invention</option>
                          <option value="Potentially Original">Potentially Original</option>
                          <option value="Requires Examination">Requires Examination</option>
                          <option value="Patent Application Submitted">Patent Application Submitted</option>
                          <option value="Patent Granted">Patent Granted (Requires Filing/Grant Ref)</option>
                        </select>
                        <input
                          type="text"
                          value={examRefNum}
                          onChange={(e) => setExamRefNum(e.target.value)}
                          placeholder="Internal Akrmna Patent / Filing Reference"
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                        />
                      </div>
                      <input
                        type="text"
                        value={examNotes}
                        onChange={(e) => setExamNotes(e.target.value)}
                        placeholder="Examination audit notes..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={examIssueCert}
                            onChange={(e) => setExamIssueCert(e.target.checked)}
                            className="accent-[#C5A059]"
                          />
                          <span>Issue Research Innovation Certificate if original/filed/granted</span>
                        </label>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await verifyQaInventionStatus({
                              inventionId: inv.id,
                              nextStatus: examStatus,
                              filingOrGrantNumber: examRefNum,
                              notes: examNotes || `Examined as ${examStatus}`,
                              markIndependentlyVerified: true,
                              issueInnovationCertificate: examIssueCert,
                            });
                            if (ok) setExamTargetId(null);
                          }}
                          className="px-3 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer"
                        >
                          Save Examination Result
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Create 20% License Agreement Inline Form */}
                  {licInventionId === inv.id && isSignedIn && (
                    <div className="p-3 rounded-xl border border-[#C5A059]/60 space-y-2 text-[11px]">
                      <div className="font-bold">Register 20% Commercial Licensing Agreement</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={licLicenseeUin}
                          onChange={(e) => setLicLicenseeUin(e.target.value)}
                          placeholder="Commercial Licensee UIN"
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                        />
                        <input
                          type="text"
                          value={licLicenseeName}
                          onChange={(e) => setLicLicenseeName(e.target.value)}
                          placeholder="Licensee Organization / Name"
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                        />
                      </div>
                      <input
                        type="text"
                        value={licRevDef}
                        onChange={(e) => setLicRevDef(e.target.value)}
                        placeholder="Explicit Definition of Eligible Commercial Revenue"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={licAccepted}
                          onChange={(e) => setLicAccepted(e.target.checked)}
                          className="accent-[#C5A059]"
                        />
                        <span>
                          Licensee explicitly accepts Akrmna&apos;s 20% commercial revenue sharing rule and acknowledges this is contractual unless covered by legal IP grants.
                        </span>
                      </label>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={async () => {
                            const created = await createQaLicenseAgreement({
                              inventionId: inv.id,
                              licenseeUin: licLicenseeUin,
                              licenseeName: licLicenseeName,
                              eligibleRevenueDefinition: licRevDef,
                              licenseeContractAccepted: licAccepted,
                              activateImmediatelyIfOwnerOrReviewer: true,
                            });
                            if (created) {
                              setLicInventionId('');
                              setLicAccepted(false);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer"
                        >
                          Confirm License Terms
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Active Licenses & 20% Co-Inventor Payouts */}
                  {invLicenses.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[var(--ak-border)]">
                      <div className="font-semibold text-[11px]">Commercial License Agreements ({invLicenses.length})</div>
                      {invLicenses.map((lic) => {
                        const splitPreview = computeTwentyPercentInnovationShare({
                          eligibleRevenueKaram: payoutRevKaram,
                          karamToUsd: adminConfig.karamToUsd || 16,
                          coInventors: inv.coInventors,
                        });
                        const showPayoutForm = payoutLicenseId === lic.id;
                        return (
                          <div key={lic.id} className="p-3 rounded-xl border border-[var(--ak-border)] space-y-2 text-[11px]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-mono-num font-bold text-[#B89246] mr-2">{lic.agreementRef}</span>
                                <strong>{lic.licenseeName} ({lic.licenseeUin})</strong> · Status: <strong>{lic.status}</strong>
                              </div>
                              <div className="font-mono-num">
                                Rev: <strong>{lic.totalEligibleRevenueKaram} K</strong> · 20% Paid:{' '}
                                <strong className="text-emerald-600 dark:text-emerald-400">{lic.totalInventor20PctKaram} K</strong>
                              </div>
                            </div>
                            <p className="ak-text-muted">Eligible Revenue Scope: {lic.eligibleRevenueDefinition}</p>
                            <div className="flex flex-wrap gap-2">
                              {lic.status === 'PendingAuthorization' && (inv.inventorUid === currentUser.uid || canReview) && (
                                <button
                                  type="button"
                                  onClick={() => authorizeQaLicenseAgreement(lic.id, 'Active')}
                                  className="px-2.5 py-1 rounded-lg ak-gold-container font-semibold cursor-pointer"
                                >
                                  Authorize License Active
                                </button>
                              )}
                              {lic.status === 'Active' && isSignedIn && (
                                <button
                                  type="button"
                                  onClick={() => setPayoutLicenseId(showPayoutForm ? null : lic.id)}
                                  className="px-2.5 py-1 rounded-lg border border-[#C5A059] font-semibold cursor-pointer"
                                >
                                  {showPayoutForm ? 'Close Payout Calculator' : 'Report Revenue & Pay 20% Share'}
                                </button>
                              )}
                            </div>

                            {showPayoutForm && (
                              <div className="p-2.5 rounded-lg border border-[#C5A059] space-y-2">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <input
                                    type="number"
                                    min={1}
                                    value={payoutRevKaram}
                                    onChange={(e) => setPayoutRevKaram(Number(e.target.value))}
                                    placeholder="Eligible Commercial Revenue (Karam)"
                                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                                  />
                                  <input
                                    type="text"
                                    value={payoutNotes}
                                    onChange={(e) => setPayoutNotes(e.target.value)}
                                    placeholder="Sales batch / invoice period note"
                                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                                  />
                                </div>
                                <div className="ak-text-muted">
                                  20% Pool: <strong className="font-mono-num text-[#B89246]">{splitPreview.totalInventor20PctKaram} K (${splitPreview.totalInventor20PctUsd})</strong>{' '}
                                  ({splitPreview.splits.map((s) => `${s.name}: ${s.amountKaram} K`).join(' · ')})
                                </div>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const ok = await recordQaLicenseRevenueAndPayout({
                                      licenseId: lic.id,
                                      eligibleRevenueKaram: payoutRevKaram,
                                      notes: payoutNotes,
                                    });
                                    if (ok) {
                                      setPayoutLicenseId(null);
                                      setPayoutNotes('');
                                    }
                                  }}
                                  className="px-3 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer"
                                >
                                  Distribute 20% Karam to Inventors
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {invPayouts.length > 0 && (
                    <div className="space-y-1 pt-1 text-[11px]">
                      <div className="font-semibold">20% Royalty Payout History ({invPayouts.length}):</div>
                      {invPayouts.map((p) => (
                        <div key={p.id} className="flex flex-wrap justify-between gap-2 p-2 rounded-lg border border-[var(--ak-border)]">
                          <span>{p.notes}</span>
                          <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                            +{p.totalInventor20PctKaram} K (20% of {p.eligibleRevenueKaram} K)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION 21 & 22: TEST SUBJECT APPLICATION SYSTEM & PARTICIPATION KARAM REWARDS */}
      {activeTab === 'applications' && (
        <section className="space-y-4 text-xs">
          {/* 7-Metric Application Dashboard */}
          <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-cinzel text-sm sm:text-base font-bold">
                  Test Subject Application Dashboard (No Subject Exclusion)
                </h2>
                <p className="text-[11px] ak-text-muted">
                  Every application remains permanently documented. Participation Karam rewards are decided strictly by participation and predefined terms — never by positive results or favorable testimony.
                </p>
              </div>
              <div className="font-mono-num text-[11px] font-bold text-[#B89246]">
                Agreed Pool: {entryAppStats.totalAgreedKaram} K · Awarded: {entryAppStats.totalAwardedKaram} K
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {[
                { label: 'Total Applications', value: entryAppStats.totalApplications },
                { label: 'Pending Applications', value: entryAppStats.pendingApplications },
                { label: 'Approved Applications', value: entryAppStats.approvedApplications },
                { label: 'Rejected Applications', value: entryAppStats.rejectedApplications },
                { label: 'Withdrawn Applications', value: entryAppStats.withdrawnApplications },
                { label: 'Registered Test Subjects', value: entryAppStats.registeredTestSubjects },
                { label: 'Completed Tests', value: entryAppStats.completedTests },
              ].map((stat) => (
                <div key={stat.label} className="p-2.5 rounded-xl border border-[var(--ak-border)] space-y-0.5">
                  <div className="text-[10px] ak-text-muted leading-tight">{stat.label}</div>
                  <div className="font-mono-num font-bold text-base text-[#B89246]">{stat.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Apply as Test Subject Form */}
          <div className="ak-surface rounded-2xl border border-[#C5A059]/60 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-cinzel text-sm font-bold flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-[#B89246]" />
                <span>Apply as Test Subject ({entry.sourceNumber} · {entry.category})</span>
              </h3>
              <span className="text-[11px] font-semibold">
                {openApplicationProjects.length > 0 ? `${openApplicationProjects.length} Open Cohort(s)` : 'Applications Closed / Locked'}
              </span>
            </div>

            {openApplicationProjects.length === 0 ? (
              <p className="ak-text-muted italic">
                No unlocked examinations on {entry.sourceNumber} currently accept new test subject applications. A Tester or Administrator can open a new study under Section D.
              </p>
            ) : (
              (() => {
                const chosenProj =
                  openApplicationProjects.find((p) => p.id === appProjId) || openApplicationProjects[0];
                return (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl ak-gold-container-soft border border-[#C5A059]/50 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold">Pre-Application Karam &amp; Participation Terms</span>
                        <span className="font-mono-num font-bold text-sm text-[#B89246]">
                          Full Participation Reward: {chosenProj.subjectRewardKaram ?? 0} Karam
                        </span>
                      </div>
                      <p className="text-[11px] ak-text-muted">
                        <strong>Eligibility Criteria:</strong> {chosenProj.eligibilityCriteria}
                      </p>
                      <p className="text-[11px] ak-text-muted">
                        <strong>Participation Rule:</strong> Successful (100%), Failed (100%), Inconclusive w/ fulfilled requirements (100%), Partial Participation ({chosenProj.partialRewardPct ?? 50}%), Withdrawal ({chosenProj.withdrawalRewardPct ?? 0}%). Pending submission alone grants 0 K until approved &amp; participated.
                      </p>
                      {chosenProj.rewardTermsSummary && (
                        <p className="text-[11px]">{chosenProj.rewardTermsSummary}</p>
                      )}
                      {entry.category === 'Healthcare' && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                          Healthcare Ethical Safeguard: Minimal data only ({chosenProj.ethicalApprovalRef || entry.ethicalReviewNote || 'IRB/Oversight verified'}). Participation reward is ethically reviewed ({chosenProj.rewardEthicallyReviewed ? 'Approved' : 'Pending Ethics Approval'}) to prevent undue influence.
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="space-y-1">
                        <span className="text-[11px] ak-text-muted">Research Examination</span>
                        <select
                          value={chosenProj.id}
                          onChange={(e) => setAppProjId(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface"
                        >
                          {openApplicationProjects.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title} ({p.subjectRewardKaram ?? 0} K)
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] ak-text-muted">Applicant ID (Unique Akrmna ID)</span>
                        <input
                          type="text"
                          readOnly
                          value={`${currentUser.uin} (${currentUser.uid})`}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface font-mono-num opacity-80"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] ak-text-muted">Applicant Name (Private Vault)</span>
                        <input
                          type="text"
                          value={appName}
                          onChange={(e) => setAppName(e.target.value)}
                          placeholder="Your full name"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] ak-text-muted">Authorized Contact Info (Private Vault)</span>
                        <input
                          type="text"
                          value={appContact}
                          onChange={(e) => setAppContact(e.target.value)}
                          placeholder={entry.category === 'Healthcare' ? 'Minimal authorized email / channel' : 'Email or authorized phone'}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] ak-text-muted">Research Entry</span>
                        <input
                          type="text"
                          readOnly
                          value={`${entry.sourceNumber} · ${entry.name}`}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface opacity-80"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] ak-text-muted">Application Date</span>
                        <input
                          type="text"
                          readOnly
                          value={new Date().toISOString().slice(0, 10)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface font-mono-num opacity-80"
                        />
                      </label>
                    </div>

                    <label className="space-y-1 block">
                      <span className="text-[11px] ak-text-muted">
                        Eligibility Information {entry.category === 'Healthcare' ? '(Collect ONLY essential eligibility criteria — keep sensitive diagnostics minimal)' : '(Required equipment, setup, or study qualifications)'}
                      </span>
                      <textarea
                        rows={2}
                        value={appEligibility}
                        onChange={(e) => setAppEligibility(e.target.value)}
                        placeholder="Describe how you meet the predefined safety & eligibility requirements..."
                        className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={appConsent}
                          onChange={(e) => setAppConsent(e.target.checked)}
                          className="mt-0.5 accent-[#C5A059]"
                        />
                        <span>
                          <strong>Informed Consent:</strong> I voluntarily agree to participate, understand the eligibility rules and participation reward terms ({chosenProj.subjectRewardKaram ?? 0} K independent of results), and may withdraw at any time.
                        </span>
                      </label>
                      {entry.category === 'Healthcare' && (
                        <label className="flex items-start gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={appHealthcareMinimal}
                            onChange={(e) => setAppHealthcareMinimal(e.target.checked)}
                            className="mt-0.5 accent-[#C5A059]"
                          />
                          <span>
                            <strong>Healthcare Privacy &amp; Qualified Oversight:</strong> I confirm only necessary minimal data is submitted and participation follows qualified professional oversight.
                          </span>
                        </label>
                      )}
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={appSubmitting || !isSignedIn}
                        onClick={async () => {
                          setAppSubmitting(true);
                          try {
                            const created = await applyAsQaTestSubject({
                              projectId: chosenProj.id,
                              entryId: entry.id,
                              applicantName: appName,
                              contactChannel: appContact,
                              eligibilityInfo: appEligibility,
                              consentAgreed: appConsent,
                              healthcareMinimalDataConfirmed: appHealthcareMinimal,
                            });
                            if (created) {
                              setAppEligibility('');
                              setAppConsent(false);
                              setAppHealthcareMinimal(false);
                            }
                          } finally {
                            setAppSubmitting(false);
                          }
                        }}
                        className="px-4 py-2 rounded-xl ak-gold-container font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {appSubmitting ? 'Submitting Application...' : isSignedIn ? 'Submit Test Subject Application' : 'Sign In to Apply'}
                      </button>
                    </div>
                  </div>
                );
              })()
            )}
          </div>

          {/* My Applications & Withdrawals */}
          {entryApplications.some((a) => a.applicantUid === currentUser.uid) && (
            <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 space-y-2.5">
              <h3 className="font-cinzel text-sm font-bold">My Test Subject Applications &amp; Status</h3>
              {entryApplications
                .filter((a) => a.applicantUid === currentUser.uid)
                .map((app) => (
                  <div key={app.id} className="p-3 rounded-xl border border-[var(--ak-border)] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-num font-bold text-[#B89246] mr-2">{app.applicationCode}</span>
                        <strong>{app.projectTitle}</strong>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-lg ak-gold-container-soft border border-[#C5A059]/40 font-semibold">
                        Status: {app.status}
                        {app.assignedSubjectCode ? ` · ID: ${app.assignedSubjectCode}` : ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px] ak-text-muted">
                      <span>Submitted: {app.applicationDate}</span>
                      <span>Agreed Reward: <strong>{app.agreedRewardKaram} K</strong></span>
                      <span>Awarded: <strong className="text-emerald-600 dark:text-emerald-400">{app.awardedKaram} K</strong> ({app.rewardRuleApplied})</span>
                      {app.awardedKaram > 0 && (
                        <span>{app.rewardClaimed ? 'Credited to Karam Balance' : 'Pending Wallet Sync'}</span>
                      )}
                    </div>
                    {app.rejectionReason && (
                      <div className="text-[11px] text-rose-600 dark:text-rose-400">
                        Documented Rejection Reason: {app.rejectionReason}
                      </div>
                    )}
                    {(app.status === 'Pending' || app.status === 'Approved') && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <input
                          type="text"
                          value={withdrawReasonMap[app.id] || ''}
                          onChange={(e) => setWithdrawReasonMap((prev) => ({ ...prev, [app.id]: e.target.value }))}
                          placeholder="Optional withdrawal reason..."
                          className="flex-1 min-w-[200px] px-2.5 py-1 rounded-lg border border-[var(--ak-border)] bg-transparent text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => withdrawQaSubjectApplication(app.id, withdrawReasonMap[app.id])}
                          className="px-3 py-1 rounded-lg border border-rose-500/60 text-rose-600 dark:text-rose-400 font-semibold text-[11px] cursor-pointer"
                        >
                          Withdraw Application
                        </button>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}

          {/* Tester / Reviewer Application Review Queue */}
          {(canReview || isAdminUser || entryProjects.some((p) => p.testerUid === currentUser.uid)) && (
            <div className="ak-surface rounded-2xl border border-[#C5A059]/60 p-4 space-y-2.5">
              <h3 className="font-cinzel text-sm font-bold flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-[#B89246]" />
                <span>Tester &amp; Reviewer Application Review Queue</span>
              </h3>
              {entryApplications.filter((a) => a.status === 'Pending').length === 0 ? (
                <p className="ak-text-muted italic">No pending test subject applications on {entry.sourceNumber}.</p>
              ) : (
                entryApplications
                  .filter((a) => a.status === 'Pending')
                  .map((app) => {
                    const pContact = entryContacts.find((c) => c.applicationId === app.id);
                    return (
                      <div key={app.id} className="p-3 rounded-xl border border-[var(--ak-border)] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-mono-num font-bold text-[#B89246] mr-2">{app.applicationCode}</span>
                            <strong>{app.applicantUin}</strong> · {app.projectTitle}
                          </div>
                          <span className="font-mono-num font-semibold text-[#B89246]">
                            Locked Reward: {app.agreedRewardKaram} K
                          </span>
                        </div>
                        {pContact ? (
                          <div className="p-2.5 rounded-lg border border-amber-500/40 bg-amber-500/5 text-[11px] space-y-0.5">
                            <div>
                              <strong>Private Applicant Info:</strong> {pContact.fullName} · {pContact.contactChannel} · Consent: Verified
                            </div>
                            {pContact.eligibilityInfo && (
                              <div>
                                <strong>Eligibility Info:</strong> {pContact.eligibilityInfo}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-[11px] ak-text-muted italic">Private contact vault restricted to assigned study Tester / Reviewer.</div>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => reviewQaSubjectApplication({ applicationId: app.id, decision: 'Approved' })}
                            className="px-3 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer"
                          >
                            Approve &amp; Assign Unique ID
                          </button>
                          <input
                            type="text"
                            value={rejectReasonMap[app.id] || ''}
                            onChange={(e) => setRejectReasonMap((prev) => ({ ...prev, [app.id]: e.target.value }))}
                            placeholder="Required documented rejection reason (safety/eligibility)..."
                            className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              reviewQaSubjectApplication({
                                applicationId: app.id,
                                decision: 'Rejected',
                                rejectionReason: rejectReasonMap[app.id],
                              })
                            }
                            className="px-3 py-1.5 rounded-lg border border-rose-500/60 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                          >
                            Reject w/ Reason
                          </button>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          )}

          {/* Administrator Exam Reward Configuration Panel */}
          {(isAdminUser || currentUserQaRoles.includes('Administrator')) && entryProjects.length > 0 && (
            <div className="ak-surface rounded-2xl border border-[#C5A059]/60 p-4 space-y-3">
              <h3 className="font-cinzel text-sm font-bold flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#B89246]" />
                <span>Administrator Examination Subject Karam Configuration</span>
              </h3>
              {(() => {
                const targetP = entryProjects.find((p) => p.id === adminRewardProjId) || entryProjects[0];
                return (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <label className="space-y-1">
                        <span className="text-[11px] ak-text-muted">Examination Cohort</span>
                        <select
                          value={targetP.id}
                          onChange={(e) => {
                            const next = entryProjects.find((p) => p.id === e.target.value);
                            setAdminRewardProjId(e.target.value);
                            if (next) {
                              setAdminRewardOpen(next.applicationsOpen !== false);
                              setAdminRewardKaram(next.subjectRewardKaram ?? 10);
                              setAdminPartialPct(next.partialRewardPct ?? 50);
                              setAdminWithdrawalPct(next.withdrawalRewardPct ?? 25);
                              setAdminRewardTerms(next.rewardTermsSummary || '');
                              setAdminRewardEthicalOk(Boolean(next.rewardEthicallyReviewed));
                            }
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface"
                        >
                          {entryProjects.map((p) => (
                            <option key={p.id} value={p.id}>{p.title}</option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] ak-text-muted">Full Reward (Karam)</span>
                        <input
                          type="number"
                          min={0}
                          max={1000}
                          value={adminRewardKaram}
                          onChange={(e) => setAdminRewardKaram(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] ak-text-muted">Partial Participation (%)</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={adminPartialPct}
                          onChange={(e) => setAdminPartialPct(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] ak-text-muted">Withdrawal Terms (%)</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={adminWithdrawalPct}
                          onChange={(e) => setAdminWithdrawalPct(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={adminRewardTerms}
                      onChange={(e) => setAdminRewardTerms(e.target.value)}
                      placeholder="Predefined examination participation reward summary..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-4 text-[11px]">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={adminRewardOpen}
                            onChange={(e) => setAdminRewardOpen(e.target.checked)}
                            className="accent-[#C5A059]"
                          />
                          <span>Applications Open</span>
                        </label>
                        {entry.category === 'Healthcare' && (
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={adminRewardEthicalOk}
                              onChange={(e) => setAdminRewardEthicalOk(e.target.checked)}
                              className="accent-[#C5A059]"
                            />
                            <span>Healthcare Ethical Review Passed (No Undue Risk Influence)</span>
                          </label>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          configureQaExamSubjectReward({
                            projectId: targetP.id,
                            applicationsOpen: adminRewardOpen,
                            subjectRewardKaram: adminRewardKaram,
                            partialRewardPct: adminPartialPct,
                            withdrawalRewardPct: adminWithdrawalPct,
                            rewardTermsSummary: adminRewardTerms,
                            rewardEthicallyReviewed: adminRewardEthicalOk,
                          })
                        }
                        className="px-4 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer"
                      >
                        Save Exam Reward Terms
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Complete Auditable Applications Table (No Subject Exclusion) */}
          <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 space-y-2.5">
            <h3 className="font-bold text-sm">Documented Application Audit Log (Zero Public PII)</h3>
            {entryApplications.length === 0 ? (
              <p className="ak-text-muted italic">No applications recorded for this research entry yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-[var(--ak-border)] ak-text-muted">
                      <th className="py-2 pr-3">App Code</th>
                      <th className="py-2 pr-3">Applicant ID</th>
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Subject ID</th>
                      <th className="py-2 pr-3">Agreed / Awarded</th>
                      <th className="py-2">Documented Notes / Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entryApplications.map((a) => (
                      <tr key={a.id} className="border-b border-[var(--ak-border)]/50">
                        <td className="py-2 pr-3 font-mono-num font-bold text-[#B89246]">{a.applicationCode}</td>
                        <td className="py-2 pr-3 font-mono-num">{a.applicantUin}</td>
                        <td className="py-2 pr-3 font-mono-num">{a.applicationDate}</td>
                        <td className="py-2 pr-3 font-semibold">{a.status}</td>
                        <td className="py-2 pr-3 font-mono-num">{a.assignedSubjectCode || '—'}</td>
                        <td className="py-2 pr-3 font-mono-num">
                          {a.agreedRewardKaram} K → <strong>{a.awardedKaram} K</strong> ({a.rewardRuleApplied})
                        </td>
                        <td className="py-2 ak-text-muted">
                          {a.rejectionReason || a.withdrawalReason || a.outcomeRecorded || 'Consented & Documented'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
