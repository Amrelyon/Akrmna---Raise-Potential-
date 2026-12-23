import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Cpu,
  FlaskConical,
  HeartPulse,
  Layers,
  Link2,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { SectionGuideButton } from '../components/SectionGuideButton';
import { QaEntryFormModal } from '../components/qa/QaEntryFormModal';
import { QaEntryDetailModal } from '../components/qa/QaEntryDetailModal';
import {
  QA_CATEGORY_DESCRIPTIONS,
  aggregateEntryQaSummary,
  calculateQaMetrics,
  computeDashboardMetrics,
} from '../lib/qaCalculations';
import type {
  QaCategory,
  QaResearchEntry,
  QaRole,
  QaTestingStatus,
} from '../types/akrmna';

type QaSubTab =
  | 'dashboard'
  | 'library'
  | 'implementation'
  | 'testing'
  | 'search'
  | 'references'
  | 'admin';

const CATEGORIES: QaCategory[] = ['Materials', 'Engineering', 'Programming', 'Healthcare'];

const CATEGORY_ICON_MAP: Record<QaCategory, React.ComponentType<{ className?: string }>> = {
  Materials: Layers,
  Engineering: Cpu,
  Programming: Code2,
  Healthcare: HeartPulse,
};

export const QualityAssuranceView: React.FC = () => {
  const {
    currentUser,
    isAdminUser,
    currentUserQaRoles,
    users,
    qaEntries,
    qaProjects,
    qaSubjects,
    qaResults,
    qaTestimonies,
    qaRevisions,
    qaAuditLogs,
    qaPermissions,
    qaCompletions,
    qaFocusEntryId,
    setQaFocusEntryId,
    assignQaRoles,
    openProfileModal,
  } = useAkrmna();

  const [subTab, setSubTab] = useState<QaSubTab>('dashboard');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<QaResearchEntry | null>(null);
  const [defaultFormCat, setDefaultFormCat] = useState<QaCategory>('Materials');

  // Library quick filter
  const [libCategory, setLibCategory] = useState<QaCategory | 'All'>('All');
  const [libStatusFilter, setLibStatusFilter] = useState<'All' | 'Tested' | 'Untested' | 'PendingReview' | 'Recent'>('All');

  // Search Research (all 11 required filters)
  const [fCategory, setFCategory] = useState<QaCategory | ''>('');
  const [fName, setFName] = useState('');
  const [fSourceNumber, setFSourceNumber] = useState('');
  const [fUsage, setFUsage] = useState('');
  const [fLocation, setFLocation] = useState('');
  const [fMarketValue, setFMarketValue] = useState('');
  const [fMinSuccessPct, setFMinSuccessPct] = useState('');
  const [fMaxFailurePct, setFMaxFailurePct] = useState('');
  const [fTestingStatus, setFTestingStatus] = useState<QaTestingStatus | ''>('');
  const [fExamPeriod, setFExamPeriod] = useState('');
  const [fLastUpdatedAfter, setFLastUpdatedAfter] = useState('');

  // Role editor state (Admin)
  const [roleTargetUid, setRoleTargetUid] = useState<string>('');
  const [roleSelection, setRoleSelection] = useState<QaRole[]>(['Contributor', 'Tester']);

  useEffect(() => {
    if (qaFocusEntryId) {
      const target = qaEntries.find(
        (e) =>
          e.id === qaFocusEntryId ||
          e.sourceNumber.toLowerCase() === qaFocusEntryId.toLowerCase()
      );
      if (target) {
        setSelectedEntryId(target.id);
      }
    }
  }, [qaEntries, qaFocusEntryId]);

  const selectedEntry = useMemo(
    () => (selectedEntryId ? qaEntries.find((e) => e.id === selectedEntryId) || null : null),
    [qaEntries, selectedEntryId]
  );

  const dashboard = useMemo(
    () =>
      computeDashboardMetrics({
        entries: qaEntries,
        projects: qaProjects,
        results: qaResults,
        subjects: qaSubjects,
        testimonies: qaTestimonies,
      }),
    [qaEntries, qaProjects, qaResults, qaSubjects, qaTestimonies]
  );

  const summaryByEntryId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof aggregateEntryQaSummary>>();
    for (const e of qaEntries) {
      map.set(e.id, aggregateEntryQaSummary(e.id, qaProjects, qaResults, qaSubjects));
    }
    return map;
  }, [qaEntries, qaProjects, qaResults, qaSubjects]);

  const visibleEntries = useMemo(() => {
    return qaEntries.filter((e) => {
      const isApproved = e.workflowStatus === 'Approved';
      const isMineOrReviewer =
        e.authorUid === currentUser.uid ||
        currentUserQaRoles.includes('Reviewer') ||
        currentUserQaRoles.includes('Administrator');
      if (!isApproved && !isMineOrReviewer) return false;

      if (libCategory !== 'All' && e.category !== libCategory) return false;
      const sum = summaryByEntryId.get(e.id);
      if (libStatusFilter === 'Tested' && (!sum || (sum.metrics.evaluatedCount === 0 && sum.metrics.registeredCount === 0))) {
        return false;
      }
      if (libStatusFilter === 'Untested' && sum && (sum.metrics.evaluatedCount > 0 || sum.metrics.registeredCount > 0)) {
        return false;
      }
      if (
        libStatusFilter === 'PendingReview' &&
        e.workflowStatus !== 'SubmittedForReview' &&
        e.workflowStatus !== 'ChangesRequested'
      ) {
        return false;
      }
      if (libStatusFilter === 'Recent') {
        const thirtyAgo = Date.now() - 30 * 86400 * 1000;
        if (new Date(e.lastUpdated).getTime() < thirtyAgo) return false;
      }
      return true;
    });
  }, [currentUser.uid, currentUserQaRoles, libCategory, libStatusFilter, qaEntries, summaryByEntryId]);

  const searchResults = useMemo(() => {
    return qaEntries.filter((e) => {
      const isApproved = e.workflowStatus === 'Approved';
      const isMineOrReviewer =
        e.authorUid === currentUser.uid ||
        currentUserQaRoles.includes('Reviewer') ||
        currentUserQaRoles.includes('Administrator');
      if (!isApproved && !isMineOrReviewer) return false;

      const sum = summaryByEntryId.get(e.id);
      if (fCategory && e.category !== fCategory) return false;
      if (fName.trim() && !e.name.toLowerCase().includes(fName.trim().toLowerCase())) return false;
      if (fSourceNumber.trim() && !e.sourceNumber.toLowerCase().includes(fSourceNumber.trim().toLowerCase())) {
        return false;
      }
      if (fUsage.trim() && !e.usageSummary.toLowerCase().includes(fUsage.trim().toLowerCase())) return false;
      if (fLocation.trim() && !e.location.toLowerCase().includes(fLocation.trim().toLowerCase())) return false;
      if (fMarketValue.trim() && !e.marketValue.toLowerCase().includes(fMarketValue.trim().toLowerCase())) {
        return false;
      }
      if (fTestingStatus && sum?.testingStatus !== fTestingStatus) return false;
      if (fExamPeriod.trim() && !sum?.latestExamPeriod.toLowerCase().includes(fExamPeriod.trim().toLowerCase())) {
        return false;
      }
      if (fLastUpdatedAfter && new Date(e.lastUpdated).getTime() < new Date(fLastUpdatedAfter).getTime()) {
        return false;
      }
      if (fMinSuccessPct !== '') {
        const threshold = Number(fMinSuccessPct);
        if (Number.isFinite(threshold)) {
          if (!sum || sum.metrics.successRatePct === null || sum.metrics.successRatePct < threshold) {
            return false;
          }
        }
      }
      if (fMaxFailurePct !== '') {
        const threshold = Number(fMaxFailurePct);
        if (Number.isFinite(threshold)) {
          if (!sum || sum.metrics.failureRatePct === null || sum.metrics.failureRatePct > threshold) {
            return false;
          }
        }
      }
      return true;
    });
  }, [
    currentUser.uid,
    currentUserQaRoles,
    fCategory,
    fExamPeriod,
    fLastUpdatedAfter,
    fLocation,
    fMarketValue,
    fMaxFailurePct,
    fMinSuccessPct,
    fName,
    fSourceNumber,
    fTestingStatus,
    fUsage,
    qaEntries,
    summaryByEntryId,
  ]);

  const handleOpenEntry = (idOrSource: string) => {
    const match = qaEntries.find(
      (e) => e.id === idOrSource || e.sourceNumber.toLowerCase() === idOrSource.toLowerCase()
    );
    if (match) {
      setSelectedEntryId(match.id);
      setQaFocusEntryId(match.id);
    }
  };

  const drillToLibrary = (cat: QaCategory | 'All', status: typeof libStatusFilter) => {
    setLibCategory(cat);
    setLibStatusFilter(status);
    setSelectedEntryId(null);
    setSubTab('library');
  };

  const totalKaramFundedAcrossPlatform = useMemo(
    () => Number(qaEntries.reduce((acc, e) => acc + (e.totalFundedKaram || 0), 0).toFixed(2)),
    [qaEntries]
  );

  // If viewing dedicated 5-section Research Entry Page
  if (selectedEntry) {
    return (
      <div className="space-y-4">
        <QaEntryDetailModal
          entry={selectedEntry}
          onBack={() => {
            setSelectedEntryId(null);
            setQaFocusEntryId(null);
          }}
          onEdit={(entry) => {
            setEditingEntry(entry);
            setDefaultFormCat(entry.category);
            setFormOpen(true);
          }}
          onNavigateSource={(srcOrId) => handleOpenEntry(srcOrId)}
        />
        <QaEntryFormModal
          open={formOpen}
          initialEntry={editingEntry}
          defaultCategory={defaultFormCat}
          onClose={() => {
            setFormOpen(false);
            setEditingEntry(null);
          }}
          onSaved={(saved) => setSelectedEntryId(saved.id)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <header className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <FlaskConical className="w-5 h-5 text-[#B89246]" />
            <h1 className="font-cinzel text-lg sm:text-xl font-bold">
              Akrmna Quality Assurance & Hands-On Services
            </h1>
          </div>
          <p className="text-xs ak-text-muted max-w-3xl">
            Interconnected practical knowledge library across Materials, Engineering, Programming & Healthcare paired with transparent, pre-registered Quality Assurance outcomes, AI auditing, 20% Patent Verification, and Student Completion Karam funding.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SectionGuideButton section="qa_services" />
          <button
            type="button"
            onClick={() => {
              setEditingEntry(null);
              setDefaultFormCat('Materials');
              setFormOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl ak-gold-container text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Research Entry</span>
          </button>
        </div>
      </header>

      {/* Sub-Navigation Bar */}
      <nav className="flex flex-wrap gap-1.5">
        {[
          { id: 'dashboard' as const, label: 'Home & 14-Metric Dashboard', icon: Activity },
          { id: 'library' as const, label: `Knowledge Library (${visibleEntries.length})`, icon: BookOpen },
          { id: 'implementation' as const, label: 'Practical Implementation', icon: Wrench },
          { id: 'testing' as const, label: `QA Testing Records (${qaProjects.length})`, icon: ClipboardCheck },
          { id: 'search' as const, label: 'Search Research (11 Filters)', icon: Search },
          { id: 'references' as const, label: 'Source Number Registry', icon: Link2 },
          { id: 'admin' as const, label: 'Workflow, Roles & Audit', icon: ShieldCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'ak-gold-container border-[#C5A059]'
                  : 'ak-surface border-[var(--ak-border)] hover:border-[#C5A059]/70'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB 1: HOME & 14-METRIC QUALITY ASSURANCE DASHBOARD */}
      {subTab === 'dashboard' && (
        <div className="space-y-4">
          {/* 4 Main Category Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICON_MAP[cat];
              return (
                <div
                  key={cat}
                  className="ak-surface rounded-2xl border border-[var(--ak-border)] hover:border-[#C5A059] p-4 flex flex-col justify-between gap-3 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="w-8 h-8 rounded-xl ak-gold-container-soft flex items-center justify-center text-[#B89246]">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="font-mono-num text-sm font-bold text-[#B89246]">
                        {dashboard.entriesByCategory[cat]} entries
                      </span>
                    </div>
                    <h2 className="font-cinzel text-sm font-bold">{cat}</h2>
                    <p className="text-[11px] ak-text-muted leading-relaxed">
                      {QA_CATEGORY_DESCRIPTIONS[cat]}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => drillToLibrary(cat, 'All')}
                      className="flex-1 py-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] text-xs font-semibold cursor-pointer"
                    >
                      Explore {cat}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEntry(null);
                        setDefaultFormCat(cat);
                        setFormOpen(true);
                      }}
                      className="px-2.5 py-1.5 rounded-lg ak-gold-container text-xs font-semibold cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 14-Metric Quality Assurance Dashboard (Every Metric Clickable) */}
          <section className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-cinzel text-base font-bold">Quality Assurance Live Dashboard (14 Auditable Metrics)</h2>
                <p className="text-xs ak-text-muted">
                  Click any metric card to inspect the underlying entries or testing cohorts. Study outcomes keep explicit numerators/denominators without blindly merging distinct trials.
                </p>
              </div>
              <div className="text-xs font-mono-num text-[#B89246] font-bold">
                {qaCompletions.length} Student Completions · {totalKaramFundedAcrossPlatform} Karam Funded
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
              {[
                { label: '1. Total Research Entries', value: String(dashboard.totalResearchEntries), onClick: () => drillToLibrary('All', 'All') },
                { label: '2a. Materials Entries', value: String(dashboard.entriesByCategory.Materials), onClick: () => drillToLibrary('Materials', 'All') },
                { label: '2b. Engineering Entries', value: String(dashboard.entriesByCategory.Engineering), onClick: () => drillToLibrary('Engineering', 'All') },
                { label: '2c. Programming Entries', value: String(dashboard.entriesByCategory.Programming), onClick: () => drillToLibrary('Programming', 'All') },
                { label: '2d. Healthcare Entries', value: String(dashboard.entriesByCategory.Healthcare), onClick: () => drillToLibrary('Healthcare', 'All') },
                { label: '3. Tested Research Entries', value: String(dashboard.testedEntriesCount), onClick: () => drillToLibrary('All', 'Tested') },
                { label: '4. Untested Entries', value: String(dashboard.untestedEntriesCount), onClick: () => drillToLibrary('All', 'Untested') },
                { label: '5. Total Testing Projects', value: String(dashboard.totalTestingProjects), onClick: () => setSubTab('testing') },
                { label: '6. Total Registered Subjects', value: String(dashboard.totalRegisteredSubjects), onClick: () => setSubTab('testing') },
                { label: '7. Total Evaluated Subjects', value: String(dashboard.totalEvaluatedSubjects), onClick: () => setSubTab('testing') },
                { label: '8. Successful Outcomes', value: String(dashboard.totalSuccessfulOutcomes), tone: 'emerald', onClick: () => setSubTab('testing') },
                { label: '9. Failed Outcomes', value: String(dashboard.totalFailedOutcomes), tone: 'rose', onClick: () => setSubTab('testing') },
                { label: '10. Inconcl / Incomp / Wd', value: String(dashboard.totalInconclusiveIncompleteWithdrawn), onClick: () => setSubTab('testing') },
                {
                  label: '11. Pooled Evaluated Success*',
                  value:
                    dashboard.studyLevelSuccessPct !== null
                      ? `${dashboard.totalSuccessfulOutcomes}/${dashboard.totalEvaluatedSubjects} (${dashboard.studyLevelSuccessPct}%)`
                      : 'Insufficient Data',
                  tone: 'emerald',
                  onClick: () => setSubTab('testing'),
                },
                {
                  label: '12. Pooled Evaluated Failure*',
                  value:
                    dashboard.studyLevelFailurePct !== null
                      ? `${dashboard.totalFailedOutcomes}/${dashboard.totalEvaluatedSubjects} (${dashboard.studyLevelFailurePct}%)`
                      : 'Insufficient Data',
                  tone: 'rose',
                  onClick: () => setSubTab('testing'),
                },
                { label: '13. Submitted Testimonies', value: String(dashboard.totalSubmittedTestimonies), onClick: () => setSubTab('testing') },
                { label: '14a. Pending Review Entries', value: String(dashboard.entriesPendingReview), onClick: () => setSubTab('admin') },
                { label: '14b. Recently Updated (30d)', value: String(dashboard.recentlyUpdatedCount), onClick: () => drillToLibrary('All', 'Recent') },
              ].map((m) => (
                <button
                  key={m.label}
                  type="button"
                  onClick={m.onClick}
                  className="p-3 rounded-xl border border-[var(--ak-border)] hover:border-[#C5A059] text-left transition-colors cursor-pointer space-y-1"
                >
                  <div className="text-[11px] ak-text-muted">{m.label}</div>
                  <div
                    className={`font-mono-num font-bold text-sm ${
                      m.tone === 'emerald'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : m.tone === 'rose'
                          ? 'text-rose-600 dark:text-rose-400'
                          : ''
                    }`}
                  >
                    {m.value}
                  </div>
                </button>
              ))}
            </div>
            <p className="text-[11px] ak-text-muted">
              *Footnote: Cross-study ratios summarize evaluated counts strictly for high-level navigation; always evaluate individual methodologies and cohorts inside each Research Entry before drawing conclusions.
            </p>
          </section>
        </div>
      )}

      {/* TAB 2: KNOWLEDGE LIBRARY */}
      {subTab === 'library' && (
        <div className="space-y-3">
          <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {(['All', ...CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setLibCategory(cat)}
                  className={`px-3 py-1 rounded-lg border font-semibold cursor-pointer ${
                    libCategory === cat ? 'ak-gold-container border-[#C5A059]' : 'border-[var(--ak-border)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['All', 'Tested', 'Untested', 'PendingReview', 'Recent'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setLibStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                    libStatusFilter === st ? 'border-[#C5A059] text-[#B89246] font-bold' : 'border-[var(--ak-border)]'
                  }`}
                >
                  {st === 'PendingReview' ? 'Pending Review' : st}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleEntries.map((entry) => {
              const sum = summaryByEntryId.get(entry.id);
              return (
                <article
                  key={entry.id}
                  onClick={() => handleOpenEntry(entry.id)}
                  className="ak-surface rounded-2xl border border-[var(--ak-border)] hover:border-[#C5A059] p-4 space-y-2.5 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 font-mono-num">
                      <span className="font-bold text-[#B89246]">{entry.sourceNumber}</span>
                      <span>·</span>
                      <span>{entry.category}</span>
                      <span>·</span>
                      <span>{entry.workflowStatus}</span>
                    </div>
                    <span className="font-semibold text-[var(--ak-text)]">
                      {entry.evidenceClassification === 'IndependentlyReviewed'
                        ? 'Independently Reviewed'
                        : entry.evidenceClassification === 'SourcedInformation'
                          ? 'Sourced Info'
                          : 'Unverified Claim'}
                    </span>
                  </div>
                  <h3 className="font-cinzel text-sm font-bold leading-snug">{entry.name}</h3>
                  <p className="text-xs ak-text-muted line-clamp-2">{entry.usageSummary}</p>
                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] border-t border-[var(--ak-border)]">
                    <div>
                      <span className="ak-text-muted">Success Rate: </span>
                      <span className="font-mono-num font-bold">{sum?.metrics.successDisplay || 'Not Tested'}</span>
                    </div>
                    <div>
                      <span className="ak-text-muted">Funding Value: </span>
                      <span className="font-mono-num font-bold text-[#B89246]">
                        {entry.studentCompletionFeeKaram} K (Score {entry.addedValueScore}/10)
                      </span>
                    </div>
                    <div>
                      <span className="ak-text-muted">Location: </span>
                      <span>{entry.location}</span>
                    </div>
                    <div>
                      <span className="ak-text-muted">Patent: </span>
                      <span>{entry.patentInfo?.isPatented ? `20% (${entry.patentInfo.patentOwnerName})` : 'Unpatented'}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PRACTICAL IMPLEMENTATION */}
      {subTab === 'implementation' && (
        <div className="space-y-3">
          {qaEntries
            .filter((e) => e.workflowStatus === 'Approved' || e.authorUid === currentUser.uid)
            .map((entry) => {
              const fields = entry.fields as unknown as Record<string, string>;
              const method =
                fields.extractionOrProductionMethod ||
                fields.assemblyAndManufacturingMethod ||
                fields.installationAndConfiguration ||
                fields.treatmentImplementationByQualifiedProfessionals ||
                '';
              const equipment =
                fields.requirementsAndEquipment ||
                fields.systemRequirements ||
                fields.requirementsAndMedicalEquipment ||
                '';
              const specs =
                fields.measurementsAndSpecifications ||
                fields.parametersAndSpecifications ||
                fields.measurementsAndClinicalParameters ||
                '';
              return (
                <div
                  key={entry.id}
                  className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono-num font-bold text-[#B89246] mr-2">{entry.sourceNumber}</span>
                      <span className="font-cinzel font-bold text-sm">{entry.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenEntry(entry.id)}
                      className="px-3 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer"
                    >
                      Open Execution & Fund Study ({entry.studentCompletionFeeKaram} K)
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <div className="p-2.5 rounded-xl border border-[var(--ak-border)]">
                      <div className="text-[11px] font-semibold text-[#B89246]">Execution Method</div>
                      <p className="mt-1 line-clamp-3">{method || 'Not recorded yet'}</p>
                    </div>
                    <div className="p-2.5 rounded-xl border border-[var(--ak-border)]">
                      <div className="text-[11px] font-semibold text-[#B89246]">Requirements & Equipment</div>
                      <p className="mt-1 line-clamp-3">{equipment || 'Not recorded yet'}</p>
                    </div>
                    <div className="p-2.5 rounded-xl border border-[var(--ak-border)]">
                      <div className="text-[11px] font-semibold text-[#B89246]">Parameters & Measurements</div>
                      <p className="mt-1 line-clamp-3">{specs || 'Not recorded yet'}</p>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {/* TAB 4: QUALITY ASSURANCE TESTING RECORDS */}
      {subTab === 'testing' && (
        <div className="space-y-3">
          {qaProjects.map((proj) => {
            const pRes = qaResults.find((r) => r.projectId === proj.id);
            const pSubs = qaSubjects.filter((s) => s.projectId === proj.id);
            const calc = pRes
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
              <div
                key={proj.id}
                onClick={() => handleOpenEntry(proj.entryId)}
                className="ak-surface rounded-2xl border border-[var(--ak-border)] hover:border-[#C5A059] p-4 space-y-2 text-xs cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-num font-bold text-[#B89246] mr-2">{proj.entrySourceNumber}</span>
                    <span className="font-bold text-sm">{proj.title}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono-num text-[11px]">
                    {proj.preRegistrationLocked && <Lock className="w-3.5 h-3.5 text-emerald-600" />}
                    <span>{proj.examinationPeriod}</span>
                  </div>
                </div>
                <p className="ak-text-muted">{proj.testingMethodology}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                  <div>
                    <span className="ak-text-muted">Success: </span>
                    <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">{calc.successDisplay}</span>
                  </div>
                  <div>
                    <span className="ak-text-muted">Failure: </span>
                    <span className="font-mono-num font-bold text-rose-600 dark:text-rose-400">{calc.failureDisplay}</span>
                  </div>
                  <div>
                    <span className="ak-text-muted">Completion: </span>
                    <span className="font-mono-num font-bold">{calc.completionDisplay}</span>
                  </div>
                  <div>
                    <span className="ak-text-muted">Status: </span>
                    <span className="font-bold">{proj.testingStatus}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 5: RESEARCH SEARCH SYSTEM (ALL 11 FILTERS) */}
      {subTab === 'search' && (
        <div className="space-y-4">
          <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-cinzel text-sm font-bold">Research Search System (11 Precision Filters)</h2>
              <button
                type="button"
                onClick={() => {
                  setFCategory('');
                  setFName('');
                  setFSourceNumber('');
                  setFUsage('');
                  setFLocation('');
                  setFMarketValue('');
                  setFMinSuccessPct('');
                  setFMaxFailurePct('');
                  setFTestingStatus('');
                  setFExamPeriod('');
                  setFLastUpdatedAfter('');
                }}
                className="text-[11px] font-semibold text-[#B89246] hover:underline cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] ak-text-muted">1. Category</span>
                <select
                  value={fCategory}
                  onChange={(e) => setFCategory(e.target.value as QaCategory | '')}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface"
                >
                  <option value="">All Categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] ak-text-muted">2. Name</span>
                <input
                  type="text"
                  value={fName}
                  onChange={(e) => setFName(e.target.value)}
                  placeholder="Material, product, program, condition"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] ak-text-muted">3. Source Number</span>
                <input
                  type="text"
                  value={fSourceNumber}
                  onChange={(e) => setFSourceNumber(e.target.value)}
                  placeholder="SRC-MAT-001"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] ak-text-muted">4. Usage / Indication</span>
                <input
                  type="text"
                  value={fUsage}
                  onChange={(e) => setFUsage(e.target.value)}
                  placeholder="Water purification, triage..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] ak-text-muted">5. Location</span>
                <input
                  type="text"
                  value={fLocation}
                  onChange={(e) => setFLocation(e.target.value)}
                  placeholder="City or Country"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] ak-text-muted">6. Market Value</span>
                <input
                  type="text"
                  value={fMarketValue}
                  onChange={(e) => setFMarketValue(e.target.value)}
                  placeholder="e.g. 14 Karam or Free"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] ak-text-muted">7. Min Success Score (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={fMinSuccessPct}
                  onChange={(e) => setFMinSuccessPct(e.target.value)}
                  placeholder="e.g. 80"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] ak-text-muted">8. Max Failure Score (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={fMaxFailurePct}
                  onChange={(e) => setFMaxFailurePct(e.target.value)}
                  placeholder="e.g. 20"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] ak-text-muted">9. Testing Status</span>
                <select
                  value={fTestingStatus}
                  onChange={(e) => setFTestingStatus(e.target.value as QaTestingStatus | '')}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] ak-surface"
                >
                  <option value="">Any Status</option>
                  <option value="Completed">Completed</option>
                  <option value="InProgress">In Progress</option>
                  <option value="InsufficientData">Insufficient Data</option>
                  <option value="NotTested">Not Tested</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] ak-text-muted">10. Examination Period</span>
                <input
                  type="text"
                  value={fExamPeriod}
                  onChange={(e) => setFExamPeriod(e.target.value)}
                  placeholder="e.g. 2026-03 or Ongoing"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] ak-text-muted">11. Last Updated After</span>
                <input
                  type="date"
                  value={fLastUpdatedAfter}
                  onChange={(e) => setFLastUpdatedAfter(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold">Matching Research Entries: {searchResults.length}</div>
            {searchResults.map((e) => {
              const sum = summaryByEntryId.get(e.id);
              return (
                <div
                  key={e.id}
                  onClick={() => handleOpenEntry(e.id)}
                  className="ak-surface rounded-xl border border-[var(--ak-border)] hover:border-[#C5A059] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs cursor-pointer"
                >
                  <div>
                    <div className="font-bold">
                      <span className="font-mono-num text-[#B89246] mr-2">{e.sourceNumber}</span>
                      {e.name}
                    </div>
                    <div className="text-[11px] ak-text-muted">
                      {e.category} · {e.location} · Market: {e.marketValue} · Updated {new Date(e.lastUpdated).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="text-right font-mono-num text-[11px]">
                    <div className="font-bold">{sum?.metrics.successDisplay || 'Not Tested'}</div>
                    <div className="ak-text-muted">{sum?.testingStatus || 'NotTested'}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 6: SOURCE NUMBER CROSS-CATEGORY REFERENCES */}
      {subTab === 'references' && (
        <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-3 text-xs">
          <h2 className="font-cinzel text-base font-bold">Source Number Registry & Cross-Category Interconnections</h2>
          <p className="ak-text-muted">
            Every entry maintains an immutable unique Source Number. Cross-links connect dependent Materials, Engineering hardware, Programming firmware, and Healthcare protocols cleanly without overwriting or duplicating any record.
          </p>
          <div className="space-y-2.5">
            {qaEntries.map((e) => (
              <div key={e.id} className="p-3.5 rounded-xl border border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div>
                    <button
                      type="button"
                      onClick={() => handleOpenEntry(e.id)}
                      className="font-mono-num font-bold text-[#B89246] hover:underline mr-2 cursor-pointer"
                    >
                      {e.sourceNumber}
                    </button>
                    <span className="font-bold">{e.name}</span>
                    <span className="ml-2 text-[11px] ak-text-muted">({e.category})</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="ak-text-muted">Linked Sources:</span>
                    {e.linkedSourceNumbers.length === 0 ? (
                      <span className="italic ak-text-muted">None</span>
                    ) : (
                      e.linkedSourceNumbers.map((src) => (
                        <button
                          key={src}
                          type="button"
                          onClick={() => handleOpenEntry(src)}
                          className="px-2 py-0.5 rounded border border-[#C5A059]/60 font-mono-num font-semibold text-[#B89246] cursor-pointer"
                        >
                          {src}
                        </button>
                      ))
                    )}
                  </div>
                </div>
                <span className="text-[11px] font-semibold">
                  {e.evidenceClassification}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: WORKFLOW, ROLES & IMMUTABLE AUDIT LOGS */}
      {subTab === 'admin' && (
        <div className="space-y-4 text-xs">
          {/* Pending Review Queue */}
          <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 space-y-2.5">
            <h2 className="font-cinzel text-sm font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#B89246]" />
              <span>Pending Independent Review Queue ({dashboard.entriesPendingReview})</span>
            </h2>
            {qaEntries.filter((e) => e.workflowStatus === 'SubmittedForReview' || e.workflowStatus === 'ChangesRequested').length === 0 ? (
              <p className="ak-text-muted italic">No research entries currently awaiting review.</p>
            ) : (
              qaEntries
                .filter((e) => e.workflowStatus === 'SubmittedForReview' || e.workflowStatus === 'ChangesRequested')
                .map((e) => (
                  <div
                    key={e.id}
                    onClick={() => handleOpenEntry(e.id)}
                    className="p-3 rounded-xl border border-[var(--ak-border)] hover:border-[#C5A059] flex items-center justify-between cursor-pointer"
                  >
                    <div>
                      <span className="font-mono-num font-bold text-[#B89246] mr-2">{e.sourceNumber}</span>
                      <span className="font-semibold">{e.name}</span>
                      <span className="ml-2 ak-text-muted">by {e.authorName} ({e.authorUin})</span>
                    </div>
                    <span className="font-semibold text-[#B89246]">{e.workflowStatus}</span>
                  </div>
                ))
            )}
          </div>

          {/* Administrator Role Assignment */}
          {isAdminUser && (
            <div className="ak-surface rounded-2xl border border-[#C5A059]/60 p-4 space-y-3">
              <h3 className="font-cinzel text-sm font-bold flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#B89246]" />
                <span>Administrator Role Assignment (All 7 Governance Roles)</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <select
                  value={roleTargetUid}
                  onChange={(e) => {
                    const uid = e.target.value;
                    setRoleTargetUid(uid);
                    const existing = qaPermissions.find((p) => p.uid === uid);
                    setRoleSelection(existing?.roles || ['RegisteredUser', 'Contributor', 'Tester']);
                  }}
                  className="px-3 py-2 rounded-lg border border-[var(--ak-border)] ak-surface"
                >
                  <option value="">Select Verified Akrmna Member...</option>
                  {users
                    .filter((u) => !u.isBlocked && u.uid !== 'guest')
                    .map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName} ({u.uin})
                      </option>
                    ))}
                </select>
                <div className="flex flex-wrap gap-2 items-center">
                  {(['Contributor', 'Tester', 'TestSubject', 'Reviewer', 'Administrator'] as QaRole[]).map((r) => {
                    const active = roleSelection.includes(r);
                    return (
                      <label key={r} className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() =>
                            setRoleSelection((prev) =>
                              prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
                            )
                          }
                          className="accent-[#C5A059]"
                        />
                        <span>{r}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                disabled={!roleTargetUid}
                onClick={() => assignQaRoles(roleTargetUid, roleSelection)}
                className="px-4 py-1.5 rounded-lg ak-gold-container font-semibold cursor-pointer disabled:opacity-50"
              >
                Save QA Roles
              </button>
            </div>
          )}

          {/* Revisions & Immutable Audit Log */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 space-y-2">
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-[#B89246]" />
                <span>Documented Revisions ({qaRevisions.length})</span>
              </h3>
              <div className="max-h-72 overflow-y-auto space-y-2">
                {qaRevisions.map((rev) => (
                  <div key={rev.id} className="p-2.5 rounded-xl border border-[var(--ak-border)] space-y-0.5">
                    <div className="font-semibold">{rev.fieldChanged} · {rev.editorName}</div>
                    <div className="text-[11px] ak-text-muted">{rev.reason}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="ak-surface rounded-2xl border border-[var(--ak-border)] p-4 space-y-2">
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#B89246]" />
                <span>Append-Only QA Audit Log ({qaAuditLogs.length})</span>
              </h3>
              <div className="max-h-72 overflow-y-auto space-y-2">
                {qaAuditLogs.map((log) => (
                  <div key={log.id} className="p-2.5 rounded-xl border border-[var(--ak-border)] space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num font-bold text-[11px] text-[#B89246]">{log.action}</span>
                      <button
                        type="button"
                        onClick={() => openProfileModal(log.actorUid)}
                        className="text-[11px] ak-text-muted hover:underline cursor-pointer"
                      >
                        {log.actorName} ({log.actorUin})
                      </button>
                    </div>
                    <div className="text-[11px]">{log.summary}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Creation / Edit Modal */}
      <QaEntryFormModal
        open={formOpen}
        initialEntry={editingEntry}
        defaultCategory={defaultFormCat}
        onClose={() => {
          setFormOpen(false);
          setEditingEntry(null);
        }}
        onSaved={(saved) => handleOpenEntry(saved.id)}
      />
    </div>
  );
};
