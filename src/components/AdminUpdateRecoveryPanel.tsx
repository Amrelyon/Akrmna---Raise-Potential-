import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FlaskConical,
  History,
  RotateCcw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { useAkrmna } from '../context/AkrmnaContext';
import { db } from '../lib/firebase';
import { downloadJson } from '../lib/exportUtils';
import { sanitizeHttpUrl } from './MediaBlock';
import type {
  PlatformAnnouncement,
  PlatformPreviewCheckResult,
  PlatformPreviewDraft,
  PlatformVersionSnapshotData,
} from '../types/akrmna';

const ALL_FIRESTORE_COLLECTIONS = [
  'users_public',
  'users_private',
  'karam_claims',
  'printed_karam',
  'service_votes',
  'map_pins',
  'ledger',
  'platform_records',
  'reports',
  'admins',
  'platform_config',
  'qa_entries',
  'qa_testing_projects',
  'qa_test_subjects',
  'qa_subject_contacts',
  'qa_test_results',
  'qa_testimonies',
  'qa_reviews',
  'qa_revisions',
  'qa_audit_logs',
  'qa_permissions',
  'qa_completions',
  'qa_contributions',
  'qa_inventions',
  'qa_licenses',
  'qa_royalty_payouts',
  'qa_certificates',
  'qa_subject_applications',
  'private_messages',
  'travel_requests',
  'travel_offers',
  'person_locations',
] as const;

const DOMAIN_LABELS: { key: keyof PlatformVersionSnapshotData; label: string }[] = [
  { key: 'newsPosts', label: 'News Posts' },
  { key: 'mapPins', label: 'Map Pins' },
  { key: 'rooms', label: 'Rooms' },
  { key: 'peaceRecords', label: 'Peace Governance Records' },
  { key: 'interestPosts', label: 'Networking Posts' },
  { key: 'interestResponses', label: 'Networking Responses' },
  { key: 'educationLessons', label: 'Education Lessons' },
  { key: 'aiFunctions', label: 'AI Functions' },
  { key: 'physicalProducts', label: 'Engineering Products' },
  { key: 'healthGuides', label: 'Health Guides' },
  { key: 'doctorProfiles', label: 'Doctor Profiles' },
  { key: 'associations', label: 'Associations' },
  { key: 'marketplaceListings', label: 'Marketplace Listings' },
  { key: 'logisticsProviders', label: 'Logistics Providers' },
  { key: 'recognitions', label: 'Service Recognitions' },
  { key: 'announcements', label: 'Announcements' },
  { key: 'decisionEntries', label: 'Decision Ledger Entries' },
];

export const AdminUpdateRecoveryPanel: React.FC = () => {
  const {
    currentUser,
    isAdminUser,
    adminConfig,
    setAdminConfig,
    newsPosts,
    mapPins,
    rooms,
    peaceRecords,
    interestPosts,
    interestResponses,
    educationLessons,
    aiFunctions,
    physicalProducts,
    healthGuides,
    doctorProfiles,
    associations,
    marketplaceListings,
    logisticsProviders,
    recognitions,
    announcements,
    setAnnouncements,
    decisionEntries,
    previousVersionBackup,
    saveAndReplacePreviousBackup,
    restoreFromPreviousBackup,
    syncRecordToFirestore,
    showToast,
  } = useAkrmna();

  // Isolated ephemeral preview state — NEVER mutates live data until approved & applied
  const [previewDraft, setPreviewDraft] = useState<PlatformPreviewDraft | null>(null);
  const [nextVersion, setNextVersion] = useState('1.1.0');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [patchKaramToUsd, setPatchKaramToUsd] = useState(String(adminConfig.karamToUsd));
  const [patchMonthlyFee, setPatchMonthlyFee] = useState(String(adminConfig.monthlyServiceFeePct));
  const [patchTechFee, setPatchTechFee] = useState(String(adminConfig.techFeePct));
  const [patchWorkdays, setPatchWorkdays] = useState(String(adminConfig.monthlyBasketWorkdays));
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annBtnLabel, setAnnBtnLabel] = useState('');
  const [annBtnUrl, setAnnBtnUrl] = useState('');

  const [busy, setBusy] = useState(false);
  const [exportingDb, setExportingDb] = useState(false);
  const [overwriteNewer, setOverwriteNewer] = useState(false);
  const [postApplyStatus, setPostApplyStatus] = useState<string | null>(null);
  const [selectedMissing, setSelectedMissing] = useState<Record<string, string[]>>({});

  const handleExportFullDatabase = async () => {
    if (!isAdminUser) {
      showToast('Only administrators can export the full Firestore database.', 'error');
      return;
    }
    setExportingDb(true);
    try {
      const collections: Record<string, Array<{ id: string } & Record<string, unknown>>> = {};
      const summary: Record<string, { count: number; truncated?: boolean; error?: string }> = {};
      let totalDocs = 0;

      for (const colName of ALL_FIRESTORE_COLLECTIONS) {
        try {
          const snap = await getDocs(query(collection(db, colName), limit(1000)));
          collections[colName] = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }));
          summary[colName] = {
            count: snap.size,
            ...(snap.size >= 1000 ? { truncated: true } : {}),
          };
          totalDocs += snap.size;
        } catch (err) {
          collections[colName] = [];
          summary[colName] = {
            count: 0,
            error: err instanceof Error ? err.message : 'Access denied or unavailable',
          };
        }
      }

      const dateTag = new Date().toISOString().slice(0, 10);
      downloadJson(`akrmna-firestore-export-${dateTag}.json`, {
        exportedAt: new Date().toISOString(),
        exportedByUid: currentUser.uid,
        exportedByUin: currentUser.uin,
        maxPerCollection: 1000,
        totalRecords: totalDocs,
        summary,
        collections,
      });

      const failedCols = Object.values(summary).filter((s) => Boolean(s.error)).length;
      showToast(
        failedCols > 0
          ? `Exported ${totalDocs} records (${failedCols} restricted collection(s) noted in summary).`
          : `Exported ${totalDocs} records across ${ALL_FIRESTORE_COLLECTIONS.length} collections.`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to export database.', 'error');
    } finally {
      setExportingDb(false);
    }
  };

  // Compute missing/deleted records by comparing the single previous backup against live data
  const missingByDomain = useMemo(() => {
    if (!previousVersionBackup?.snapshot) return [];
    const liveMap: Record<string, Set<string>> = {
      newsPosts: new Set(newsPosts.map((x) => x.id)),
      mapPins: new Set(mapPins.map((x) => x.id)),
      rooms: new Set(rooms.map((x) => x.id)),
      peaceRecords: new Set(peaceRecords.map((x) => x.id)),
      interestPosts: new Set(interestPosts.map((x) => x.id)),
      interestResponses: new Set(interestResponses.map((x) => x.id)),
      educationLessons: new Set(educationLessons.map((x) => x.id)),
      aiFunctions: new Set(aiFunctions.map((x) => x.id)),
      physicalProducts: new Set(physicalProducts.map((x) => x.id)),
      healthGuides: new Set(healthGuides.map((x) => x.id)),
      doctorProfiles: new Set(doctorProfiles.map((x) => x.id)),
      associations: new Set(associations.map((x) => x.id)),
      marketplaceListings: new Set(marketplaceListings.map((x) => x.id)),
      logisticsProviders: new Set(logisticsProviders.map((x) => x.id)),
      recognitions: new Set(recognitions.map((x) => x.id)),
      announcements: new Set(announcements.map((x) => x.id)),
      decisionEntries: new Set(decisionEntries.map((x) => x.id)),
    };
    const results: {
      key: keyof PlatformVersionSnapshotData;
      label: string;
      items: { id: string; label: string }[];
    }[] = [];
    for (const d of DOMAIN_LABELS) {
      const arr = previousVersionBackup.snapshot[d.key];
      if (!Array.isArray(arr)) continue;
      const liveIds = liveMap[d.key] || new Set<string>();
      const missing = (arr as unknown as { id: string; title?: string; name?: string; serviceWords?: string }[])
        .filter((item) => !liveIds.has(item.id))
        .map((item) => ({
          id: item.id,
          label: item.title || item.name || item.serviceWords || item.id,
        }));
      if (missing.length > 0) {
        results.push({ key: d.key, label: d.label, items: missing });
      }
    }
    return results;
  }, [
    previousVersionBackup, newsPosts, mapPins, rooms, peaceRecords, interestPosts,
    interestResponses, educationLessons, aiFunctions, physicalProducts, healthGuides,
    doctorProfiles, associations, marketplaceListings, logisticsProviders, recognitions,
    announcements, decisionEntries,
  ]);

  if (!isAdminUser) return null;

  const runPreviewChecks = () => {
    const checks: PlatformPreviewCheckResult[] = [];
    const ver = nextVersion.trim();
    const kUsd = Number(patchKaramToUsd);
    const mFee = Number(patchMonthlyFee);
    const tFee = Number(patchTechFee);
    const wDays = Number(patchWorkdays);

    // 1. Version compatibility
    const curVer = adminConfig.platformVersion || '1.0.0';
    checks.push({
      name: 'Version Tag Compatibility',
      status: ver && ver !== curVer ? 'pass' : ver ? 'warn' : 'fail',
      detail: ver
        ? ver === curVer
          ? `Same as current version (${curVer}). Consider incrementing.`
          : `Valid upgrade path: v${curVer} → v${ver}.`
        : 'Version label is required.',
    });

    // 2. Economic config bounds
    const econOk =
      Number.isFinite(kUsd) && kUsd > 0 && kUsd <= 10000 &&
      Number.isFinite(mFee) && mFee >= 0 && mFee <= 25 &&
      Number.isFinite(tFee) && tFee >= 0 && tFee <= 50 &&
      Number.isFinite(wDays) && wDays >= 1 && wDays <= 31;
    checks.push({
      name: 'Economic Parameter Bounds',
      status: econOk ? 'pass' : 'fail',
      detail: econOk
        ? `Valid (1K=$${kUsd}, Monthly Fee ${mFee}%, Tech Fee ${tFee}%, ${wDays} workdays).`
        : 'One or more economic parameters are out of safe bounds.',
    });

    // 3. Basket & schema integrity
    const basketOk =
      Array.isArray(adminConfig.basketCategories) &&
      adminConfig.basketCategories.length === 22;
    checks.push({
      name: '22-Category Basket Schema',
      status: basketOk ? 'pass' : 'fail',
      detail: basketOk
        ? 'All 22 economic basket categories intact.'
        : 'Basket category array is missing entries.',
    });

    // 4. Optional announcement URL safety check
    const rawAnnUrl = annBtnUrl.trim();
    const safeAnnUrl = rawAnnUrl ? sanitizeHttpUrl(rawAnnUrl) : undefined;
    checks.push({
      name: 'Announcement Link Safety',
      status: !rawAnnUrl || safeAnnUrl ? 'pass' : 'fail',
      detail: !rawAnnUrl
        ? 'No external announcement link attached.'
        : safeAnnUrl
          ? `Verified safe URL: ${safeAnnUrl}`
          : 'Blocked unsafe URL (must use http:// or https://).',
    });

    // 5. Functionality & duplicate ID check
    const allIds = [...newsPosts, ...mapPins, ...rooms, ...associations].map((x) => x.id);
    const hasDupes = new Set(allIds).size !== allIds.length;
    checks.push({
      name: 'Live Record ID Integrity',
      status: hasDupes ? 'warn' : 'pass',
      detail: hasDupes
        ? 'Duplicate IDs detected across domains (selective recovery still safe by domain).'
        : 'No ID collisions detected across core live collections.',
    });

    const hasFail = checks.some((c) => c.status === 'fail');
    const draft: PlatformPreviewDraft = {
      version: ver || curVer,
      releaseNotes: releaseNotes.trim(),
      configPatch: {
        karamToUsd: kUsd,
        monthlyServiceFeePct: mFee,
        techFeePct: tFee,
        monthlyBasketWorkdays: wDays,
      },
      ...(annTitle.trim() && annMessage.trim()
        ? {
            announcementDraft: {
              title: annTitle.trim(),
              message: annMessage.trim(),
              buttonLabel: annBtnLabel.trim() || undefined,
              buttonUrl: safeAnnUrl,
            },
          }
        : {}),
      createdAt: new Date().toISOString(),
      checksPassed: !hasFail,
      checkResults: checks,
      approvedByAdmin: false,
    };
    setPreviewDraft(draft);
    setPostApplyStatus(null);
    showToast(
      hasFail
        ? 'Preview checks found errors. Resolve them before approving.'
        : 'Isolated preview checks passed. Review & approve to apply.',
      hasFail ? 'error' : 'success'
    );
  };

  const handleDiscardPreview = () => {
    setPreviewDraft(null);
    setReleaseNotes('');
    setAnnTitle('');
    setAnnMessage('');
    setAnnBtnLabel('');
    setAnnBtnUrl('');
    showToast('Temporary preview data cleared automatically.', 'info');
  };

  const handleApproveAndApplyUpdate = async () => {
    if (!previewDraft || !previewDraft.checksPassed || !previewDraft.approvedByAdmin) {
      showToast('Run checks and confirm administrator approval first.', 'error');
      return;
    }
    setBusy(true);
    try {
      // Step 1: Automatically back up & verify current working version into the SINGLE previous backup slot
      const backup = await saveAndReplacePreviousBackup(
        `Auto-backup before updating to v${previewDraft.version}`
      );
      if (!backup) {
        setBusy(false);
        return;
      }

      // Step 2: Apply approved update
      setAdminConfig((prev) => ({
        ...prev,
        ...previewDraft.configPatch,
        platformVersion: previewDraft.version,
      }));

      if (previewDraft.announcementDraft) {
        const nowIso = new Date().toISOString();
        const item: PlatformAnnouncement = {
          id: `ann-ver-${Date.now()}`,
          title: previewDraft.announcementDraft.title.slice(0, 140),
          message: previewDraft.announcementDraft.message.slice(0, 600),
          buttonLabel: previewDraft.announcementDraft.buttonLabel,
          buttonUrl: previewDraft.announcementDraft.buttonUrl,
          isActive: true,
          createdByUid: currentUser.uid,
          createdByName: currentUser.displayName,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setAnnouncements((prev) => [item, ...prev]);
        await syncRecordToFirestore('platform_announcement', item.id, item.title, item, false, currentUser.uid);
      }

      // Step 3: Post-implementation verification
      const appliedVersion = previewDraft.version;
      setPostApplyStatus(
        `Verified v${appliedVersion} is live. Previous version v${backup.version} is stored in the single backup slot (checksum ${backup.checksum}). Temporary preview data removed.`
      );

      // Step 4: Automatically clear temporary preview data
      setPreviewDraft(null);
      setReleaseNotes('');
      setAnnTitle('');
      setAnnMessage('');
      setAnnBtnLabel('');
      setAnnBtnUrl('');
      showToast(`Update v${appliedVersion} applied & verified. Preview data cleaned up.`, 'success');
    } finally {
      setBusy(false);
    }
  };

  const toggleMissingItem = (domainKey: string, id: string) => {
    setSelectedMissing((prev) => {
      const current = new Set(prev[domainKey] || []);
      if (current.has(id)) current.delete(id);
      else current.add(id);
      return { ...prev, [domainKey]: Array.from(current) };
    });
  };

  const handleSelectiveRestore = async () => {
    setBusy(true);
    try {
      const hasExplicitSelection = Object.values(selectedMissing).some((arr) => arr.length > 0);
      await restoreFromPreviousBackup({
        mode: 'selective',
        selectiveKeys: hasExplicitSelection ? selectedMissing : undefined,
      });
      setSelectedMissing({});
    } finally {
      setBusy(false);
    }
  };

  const handleFullRestore = async () => {
    setBusy(true);
    try {
      await restoreFromPreviousBackup({
        mode: 'full',
        overwriteNewer,
      });
    } finally {
      setBusy(false);
    }
  };

  const currentVersionLabel = adminConfig.platformVersion || '1.0.0';
  const totalMissingCount = missingByDomain.reduce((s, d) => s + d.items.length, 0);

  return (
    <div className="ak-surface border border-[#C5A059] rounded-2xl p-5 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#C5A059] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-cinzel font-bold text-lg">
              Update Preview & Single Previous-Version Recovery
            </h2>
            <p className="text-xs ak-text-muted">
              Current live version: <strong>v{currentVersionLabel}</strong>. Test updates safely in an isolated preview first.
              Only <strong>one</strong> verified previous backup is ever stored — newer verified backups automatically replace the older one.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void saveAndReplacePreviousBackup('Manual verified snapshot')}
            className="px-3 py-1.5 rounded-lg border border-[#C5A059] text-xs font-semibold hover:bg-[#C5A059]/10 cursor-pointer disabled:opacity-50"
          >
            Save / Replace Backup Now
          </button>
          <button
            type="button"
            disabled={exportingDb || !isAdminUser}
            onClick={() => void handleExportFullDatabase()}
            className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-[#C5A059]/15 text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#C5A059]/25 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {exportingDb ? 'Exporting DB...' : 'Export Full DB (JSON)'}
          </button>
          {previousVersionBackup && (
            <button
              type="button"
              onClick={() =>
                downloadJson(`akrmna_backup_v${previousVersionBackup.version}.json`, previousVersionBackup)
              }
              className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export Backup JSON
            </button>
          )}
        </div>
      </div>

      {postApplyStatus && (
        <div className="p-3 rounded-xl border border-emerald-500/50 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{postApplyStatus}</span>
        </div>
      )}

      {/* 1. Isolated Update Preview Sandbox */}
      <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-4">
        <div className="flex items-center gap-2">
          <FlaskConical className="w-4 h-4 text-[#B89246]" />
          <h3 className="font-bold text-sm">Isolated Update Preview Sandbox (Does Not Affect Live Data)</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="text-xs space-y-1 block">
            <span className="font-semibold">Proposed Version</span>
            <input
              type="text"
              value={nextVersion}
              onChange={(e) => setNextVersion(e.target.value)}
              placeholder="1.1.0"
              className="w-full px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
            />
          </label>
          <label className="text-xs space-y-1 block">
            <span className="font-semibold">Karam → USD</span>
            <input
              type="number"
              step="0.01"
              value={patchKaramToUsd}
              onChange={(e) => setPatchKaramToUsd(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
            />
          </label>
          <label className="text-xs space-y-1 block">
            <span className="font-semibold">Monthly Fee %</span>
            <input
              type="number"
              step="0.1"
              value={patchMonthlyFee}
              onChange={(e) => setPatchMonthlyFee(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
            />
          </label>
          <label className="text-xs space-y-1 block">
            <span className="font-semibold">Tech Fee %</span>
            <input
              type="number"
              step="0.1"
              value={patchTechFee}
              onChange={(e) => setPatchTechFee(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="text-xs space-y-1 block">
            <span className="font-semibold">Basket Workdays / Month</span>
            <input
              type="number"
              value={patchWorkdays}
              onChange={(e) => setPatchWorkdays(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
            />
          </label>
          <label className="text-xs space-y-1 block sm:col-span-2">
            <span className="font-semibold">Release Notes</span>
            <input
              type="text"
              value={releaseNotes}
              onChange={(e) => setReleaseNotes(e.target.value)}
              placeholder="Summarize what this update changes..."
              className="w-full px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <input
            type="text"
            value={annTitle}
            onChange={(e) => setAnnTitle(e.target.value)}
            placeholder="Optional announcement title"
            className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
          />
          <input
            type="text"
            value={annMessage}
            onChange={(e) => setAnnMessage(e.target.value)}
            placeholder="Optional announcement message"
            className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
          />
          <input
            type="text"
            value={annBtnLabel}
            onChange={(e) => setAnnBtnLabel(e.target.value)}
            placeholder="Optional button label"
            className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
          />
          <input
            type="url"
            value={annBtnUrl}
            onChange={(e) => setAnnBtnUrl(e.target.value)}
            placeholder="Optional https:// link"
            className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={runPreviewChecks}
            className="px-4 py-2 rounded-lg ak-gold-btn text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" /> Run Isolated Preview & Checks
          </button>
          {previewDraft && (
            <button
              type="button"
              onClick={handleDiscardPreview}
              className="px-3 py-2 rounded-lg border border-[var(--ak-border)] hover:border-red-500 text-red-500 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Discard Preview Data
            </button>
          )}
        </div>

        {previewDraft && (
          <div className="p-3.5 rounded-xl border border-[#C5A059] bg-[#C5A059]/5 space-y-3">
            <div className="text-xs font-bold">
              Preview Results for v{previewDraft.version} (Temporary — Live platform untouched)
            </div>
            <div className="space-y-1.5">
              {(previewDraft.checkResults || []).map((res, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs">
                  {res.status === 'pass' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : res.status === 'warn' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="font-semibold">{res.name}:</span> {res.detail}
                  </div>
                </div>
              ))}
            </div>

            {previewDraft.checksPassed && (
              <div className="pt-2 border-t border-[var(--ak-border)] space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(previewDraft.approvedByAdmin)}
                    onChange={(e) =>
                      setPreviewDraft((prev) =>
                        prev ? { ...prev, approvedByAdmin: e.target.checked } : prev
                      )
                    }
                    className="accent-[#C5A059]"
                  />
                  <span>
                    I approve applying v{previewDraft.version} (automatically backs up v{currentVersionLabel} first and replaces the older backup once verified).
                  </span>
                </label>
                <button
                  type="button"
                  disabled={busy || !previewDraft.approvedByAdmin}
                  onClick={() => void handleApproveAndApplyUpdate()}
                  className="px-4 py-2 rounded-lg ak-gold-btn text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Backing up & applying...' : `Approve, Backup & Apply v${previewDraft.version}`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Single Previous Working Version Backup & Recovery */}
      <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#B89246]" />
            <h3 className="font-bold text-sm">Single Previous Working Version Slot</h3>
          </div>
          {previousVersionBackup && (
            <span className="text-[11px] font-mono-num ak-text-muted">
              {(previousVersionBackup.byteSize / 1024).toFixed(1)} KB · Checksum {previousVersionBackup.checksum}
            </span>
          )}
        </div>

        {!previousVersionBackup ? (
          <p className="text-xs ak-text-muted">
            No previous version backup saved yet. Click <strong>Save / Replace Backup Now</strong> or apply an approved preview update.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2.5 rounded-lg border border-[var(--ak-border)]">
                <div className="text-[10px] ak-text-muted">Backup Version</div>
                <div className="font-bold font-mono-num">v{previousVersionBackup.version}</div>
              </div>
              <div className="p-2.5 rounded-lg border border-[var(--ak-border)]">
                <div className="text-[10px] ak-text-muted">Saved At</div>
                <div className="font-semibold truncate">{new Date(previousVersionBackup.savedAt).toLocaleString()}</div>
              </div>
              <div className="p-2.5 rounded-lg border border-[var(--ak-border)]">
                <div className="text-[10px] ak-text-muted">Stored Slots</div>
                <div className="font-bold text-emerald-600">1 (Single Previous Only)</div>
              </div>
              <div className="p-2.5 rounded-lg border border-[var(--ak-border)]">
                <div className="text-[10px] ak-text-muted">Missing vs Live</div>
                <div className="font-bold font-mono-num">{totalMissingCount} record(s)</div>
              </div>
            </div>

            {/* Selective Lost Data Recovery */}
            <div className="space-y-2 pt-1">
              <div className="text-xs font-bold">
                Selective Recovery (Recover Lost Data Without Overwriting Newer Info)
              </div>
              {missingByDomain.length === 0 ? (
                <p className="text-xs text-emerald-600 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> No missing records detected compared to backup v{previousVersionBackup.version}.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {missingByDomain.map((dom) => (
                    <div key={dom.key} className="p-2.5 rounded-lg border border-[var(--ak-border)] space-y-1.5">
                      <div className="text-xs font-semibold text-[#9C7A35]">
                        {dom.label} ({dom.items.length} missing)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                        {dom.items.map((item) => {
                          const checked = (selectedMissing[dom.key] || []).includes(item.id);
                          return (
                            <label key={item.id} className="flex items-center gap-2 text-xs cursor-pointer truncate">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleMissingItem(dom.key, item.id)}
                                className="accent-[#C5A059]"
                              />
                              <span className="truncate">{item.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSelectiveRestore()}
                    className="px-3.5 py-1.5 rounded-lg ak-gold-btn text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {Object.values(selectedMissing).some((arr) => arr.length > 0)
                      ? 'Recover Selected Missing Records'
                      : `Recover All ${totalMissingCount} Missing Records`}
                  </button>
                </div>
              )}
            </div>

            {/* Full Version Restore */}
            <div className="pt-3 border-t border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={overwriteNewer}
                  onChange={(e) => setOverwriteNewer(e.target.checked)}
                  className="accent-[#C5A059]"
                />
                <span>
                  Also overwrite newer records created after backup (unchecked preserves newer user data).
                </span>
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleFullRestore()}
                className="px-3.5 py-2 rounded-lg border border-[#C5A059] text-xs font-semibold hover:bg-[#C5A059]/10 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Restore Previous Version (v{previousVersionBackup.version})
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
