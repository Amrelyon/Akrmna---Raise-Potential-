import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Layers,
  Plus,
  Printer,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAkrmna } from '../context/AkrmnaContext';
import { SectionGuideButton } from '../components/SectionGuideButton';
import { ShareLinkButton } from '../components/ShareLinkButton';
import { ECONOMIC_CATEGORIES_22 } from '../data/seedData';
import { ServiceLogMatcher } from '../components/ServiceLogMatcher';
import { sanitizeHttpUrl } from '../components/MediaBlock';
import {
  computeAvailabilityMatch,
  evaluateRecognitionAntiCheat,
  parseThreeWords,
  resolveAppreciationConfirmation,
} from '../lib/serviceMatcher';
import { AkrmnaPayWidgetModal } from '../components/AkrmnaPayWidgetModal';
import { AkrmnaPayHub } from '../components/AkrmnaPayHub';
import { AkrmnaPayLinksPanel } from '../components/AkrmnaPayLinksPanel';
import type { AreaScope, SavedBatchPayment, WealthSuccessor } from '../types/akrmna';

type BankTab = 'overview' | 'akrmna_pay' | 'p2p' | 'transfer' | 'basket' | 'widget' | 'ledger' | 'successors';

export const BankEconomyView: React.FC = () => {
  const {
    currentUser,
    isSignedIn,
    isAdminUser,
    requireAuth,
    users,
    adminConfig,
    ledger,
    savedBatches,
    setSavedBatches,
    payKaram,
    updateCurrentUser,
    recognitions,
    setRecognitions,
    associations,
    doctorProfiles,
    marketplaceListings,
    mapPins,
    rooms,
    peaceCandidates,
    peaceTasks,
    notifyTaggedUsers,
    unverifiedKaram,
    verifiedUnclaimedKaram,
    voteServiceRecognition,
    tagVerifierLater,
    claimVerifiedKaram,
    reconcilePendingKaram,
    setActiveSection,
    showToast,
    globalSearch,
    p2pOrders,
    createP2POrder,
    respondToP2PDeal,
    attachP2PInvoice,
    confirmP2PRelease,
    reportP2PFraud,
    syncRecordToFirestore,
    qaContributions,
    qaSubjectApplications,
    focusedShareItem,
  } = useAkrmna();

  const [tab, setTab] = useState<BankTab>('overview');
  const [p2pSubTab, setP2pSubTab] = useState<'sell' | 'buy' | 'my_deals'>('sell');

  useEffect(() => {
    if (!focusedShareItem || focusedShareItem.section !== 'bank') return;
    if (
      focusedShareItem.tab === 'overview' ||
      focusedShareItem.tab === 'transfer' ||
      focusedShareItem.tab === 'p2p' ||
      focusedShareItem.tab === 'pay' ||
      focusedShareItem.tab === 'service_log' ||
      focusedShareItem.tab === 'ledger'
    ) {
      setTab(focusedShareItem.tab as BankTab);
    } else if (focusedShareItem.itemId.startsWith('p2p-')) {
      setTab('p2p');
    }
  }, [focusedShareItem]);
  const [p2pSide, setP2pSide] = useState<'sell' | 'buy'>('sell');
  const [p2pKaramAmount, setP2pKaramAmount] = useState(10);
  const [p2pFiatTotal, setP2pFiatTotal] = useState(160);
  const [p2pCurrency, setP2pCurrency] = useState('USD');
  const [p2pPaymentMethod, setP2pPaymentMethod] = useState('Bank Transfer');
  const [p2pPaymentDetails, setP2pPaymentDetails] = useState('');
  const [p2pNotes, setP2pNotes] = useState('');
  const [invoiceDrafts, setInvoiceDrafts] = useState<Record<string, { url: string; note: string }>>({});
  const [fraudOpenId, setFraudOpenId] = useState<string | null>(null);
  const [fraudDrafts, setFraudDrafts] = useState<Record<string, { reason: string; evidenceUrl: string }>>({});

  const firstOtherUser = users.find((u) => u.uid !== currentUser.uid) || users[0];

  // Direct transfer
  const [toUin, setToUin] = useState(firstOtherUser?.uin || '');
  const [amount, setAmount] = useState(25);
  const [txScope, setTxScope] = useState<AreaScope>('City');
  const [txDesc, setTxDesc] = useState('Service compensation');
  const [isObligation, setIsObligation] = useState(false);

  // Service Log Equation & Formula Authentication Matcher
  const [serviceWords, setServiceWords] = useState('City Energy Architecture');
  const [serviceAreaScope, setServiceAreaScope] = useState<AreaScope>('City');
  const [noNeedInArea, setNoNeedInArea] = useState(false);
  const [workHours, setWorkHours] = useState(adminConfig.monthlyBasketDailyHours || 4);
  const [appreciation, setAppreciation] = useState(adminConfig.monthlyBasketAppreciation || 5);
  const [availability, setAvailability] = useState(3);
  const [selectedPersonUid, setSelectedPersonUid] = useState('');
  const [lateTagDrafts, setLateTagDrafts] = useState<Record<string, string>>({});
  const [selectedEntityId, setSelectedEntityId] = useState(associations[0]?.id || '');
  const [selectedFamilyGroup, setSelectedFamilyGroup] = useState(currentUser.familyGroup || '');
  const [selectedDoctorUid, setSelectedDoctorUid] = useState(doctorProfiles[0]?.doctorUid || '');
  const [extraSynonyms, setExtraSynonyms] = useState<string[]>([]);
  const [calcTargetUin, setCalcTargetUin] = useState('');
  const [calcComment, setCalcComment] = useState('Verified 3-word service log & appreciation contribution.');

  // Batch creator
  const [batchTitle, setBatchTitle] = useState('');
  const [batchRecipients, setBatchRecipients] = useState<{ uin: string; name: string; amountKaram: number; role: string }[]>(() =>
    firstOtherUser
      ? [{ uin: firstOtherUser.uin, name: firstOtherUser.displayName, amountKaram: 40, role: 'Contributor' }]
      : []
  );

  // Ledger filters
  const [ledgerScope, setLedgerScope] = useState<'all' | AreaScope>('all');
  const [ledgerUin, setLedgerUin] = useState<string>(isSignedIn ? currentUser.uin : 'all');
  const [ledgerYear, setLedgerYear] = useState<string>('all');
  const [ledgerMonth, setLedgerMonth] = useState<string>('all');

  // Widget preview
  const [widgetReceiver, setWidgetReceiver] = useState('');
  const [widgetAmount, setWidgetAmount] = useState(12);
  const [widgetRef, setWidgetRef] = useState('External Store Order #409');
  const [widgetModalOpen, setWidgetModalOpen] = useState(false);
  const [widgetResponse, setWidgetResponse] = useState<string | null>(null);

  // Successors
  const [inactivityDays, setInactivityDays] = useState(currentUser.inactivityDaysThreshold || 365);
  const [succUin, setSuccUin] = useState(firstOtherUser?.uin || '');
  const [succPct, setSuccPct] = useState(50);

  const basketCategories = useMemo(
    () =>
      adminConfig.basketCategories?.length === 22
        ? adminConfig.basketCategories
        : ECONOMIC_CATEGORIES_22,
    [adminConfig.basketCategories]
  );

  const totalBasketKaram = useMemo(
    () => Number(basketCategories.reduce((s, c) => s + (Number(c.karamPerMonth) || 0), 0).toFixed(2)),
    [basketCategories]
  );

  const basketWorkdays = Math.max(1, adminConfig.monthlyBasketWorkdays || 22);
  const basketDailyHours = Math.min(12, Math.max(0.5, adminConfig.monthlyBasketDailyHours || 4));
  const basketAppreciation = Math.min(10, Math.max(1, adminConfig.monthlyBasketAppreciation || 5));
  const basketAvailability = Math.min(10, Math.max(1, adminConfig.monthlyBasketAvailability || 5));
  const dailyFeasibleKaram = Number(((basketDailyHours * basketAppreciation) / basketAvailability).toFixed(2));
  const monthlyFeasibleKaram = Number((dailyFeasibleKaram * basketWorkdays).toFixed(2));

  const equationResult = useMemo(() => {
    const hrs = Math.min(12, Math.max(0.5, workHours));
    return Number(((hrs * appreciation) / Math.max(1, availability)).toFixed(2));
  }, [workHours, appreciation, availability]);

  const obligationCap = Number((currentUser.monthlyIncomeKaram * 0.5).toFixed(2));
  const obligationPct = Math.min(100, Math.round((currentUser.monthlyObligationsKaram / Math.max(1, obligationCap)) * 100));

  const chartData = useMemo(() => {
    const months: { key: string; label: string }[] = [];
    const now = new Date();
    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleString('en-US', { month: 'short' });
      months.push({ key, label });
    }
    return months.map((m) => {
      const recIncome = recognitions
        .filter(
          (r) =>
            r.toUid === currentUser.uid &&
            r.confirmationStatus === 'Authenticated' &&
            String(r.createdAt || '').startsWith(m.key)
        )
        .reduce((sum, r) => sum + Number(r.karamGenerated || 0), 0);
      const ledgerIn = ledger
        .filter((t) => t.toUin === currentUser.uin && t.fromUin !== currentUser.uin && String(t.createdAt || '').startsWith(m.key))
        .reduce((sum, t) => sum + Number(t.amountKaram || 0), 0);
      const ledgerOut = ledger
        .filter((t) => t.fromUin === currentUser.uin && String(t.createdAt || '').startsWith(m.key))
        .reduce((sum, t) => sum + Number(t.amountKaram || 0), 0);
      const monthIncome = Number((recIncome + ledgerIn).toFixed(2));
      const monthSpending = Number(ledgerOut.toFixed(2));
      const effectiveIncome =
        monthIncome > 0
          ? monthIncome
          : m.key === months[months.length - 1]?.key
            ? Number(currentUser.monthlyIncomeKaram || 0)
            : 0;
      return {
        month: m.label,
        income: effectiveIncome,
        spending: monthSpending,
        cap: Number((effectiveIncome * 0.5).toFixed(2)),
      };
    });
  }, [currentUser.monthlyIncomeKaram, currentUser.uid, currentUser.uin, ledger, recognitions]);

  const qaWalletSummary = useMemo(() => {
    const researcherEarned = qaContributions
      .filter(
        (c) =>
          (c.contributorUid === currentUser.uid || c.contributorUin.toUpperCase() === currentUser.uin.toUpperCase()) &&
          c.status === 'Approved'
      )
      .reduce((s, c) => s + Number(c.rewardKaram || 0), 0);
    const subjectEarned = qaSubjectApplications
      .filter(
        (a) =>
          (a.applicantUid === currentUser.uid || a.applicantUin.toUpperCase() === currentUser.uin.toUpperCase()) &&
          (a.status === 'Approved' || a.status === 'Withdrawn') &&
          Number(a.awardedKaram || 0) > 0
      )
      .reduce((s, a) => s + Number(a.awardedKaram || 0), 0);
    const subjectPending = qaSubjectApplications
      .filter(
        (a) =>
          (a.applicantUid === currentUser.uid || a.applicantUin.toUpperCase() === currentUser.uin.toUpperCase()) &&
          (a.status === 'Approved' || a.status === 'Withdrawn') &&
          !a.rewardClaimed &&
          Number(a.awardedKaram || 0) > 0
      )
      .reduce((s, a) => s + Number(a.awardedKaram || 0), 0);
    return {
      researcherEarned: Number(researcherEarned.toFixed(2)),
      subjectEarned: Number(subjectEarned.toFixed(2)),
      subjectPending: Number(subjectPending.toFixed(2)),
    };
  }, [qaContributions, qaSubjectApplications, currentUser.uid, currentUser.uin]);

  const combinedAuditLedger = useMemo(() => {
    const qaAuditRows = [
      ...qaContributions
        .filter(
          (c) =>
            c.status === 'Approved' &&
            Number(c.rewardKaram || 0) > 0 &&
            !ledger.some((tx) => tx.description?.includes(c.id))
        )
        .map((c) => ({
          id: `qa-contrib-${c.id}`,
          createdAt: c.reviewedAt || c.createdAt,
          type: 'QaContributionReward' as const,
          fromUin: 'AKRMNA-QA-POOL',
          toUin: c.contributorUin,
          amountKaram: Number(c.rewardKaram || 0),
          feeKaram: 0,
          scope: 'Global' as AreaScope,
          description: `[Researcher Reward] ${c.entryName} (${c.entrySourceNumber}) · ${c.rewardClaimed ? 'Claimed' : 'Ready to Claim'}`,
        })),
      ...qaSubjectApplications
        .filter(
          (a) =>
            (a.status === 'Approved' || a.status === 'Withdrawn') &&
            Number(a.awardedKaram || 0) > 0 &&
            !ledger.some((tx) => tx.description?.includes(a.applicationCode))
        )
        .map((a) => ({
          id: `qa-subj-${a.id}`,
          createdAt: a.updatedAt || a.createdAt,
          type: 'QaSubjectReward' as const,
          fromUin: 'AKRMNA-QA-POOL',
          toUin: a.applicantUin,
          amountKaram: Number(a.awardedKaram || 0),
          feeKaram: 0,
          scope: 'Global' as AreaScope,
          description: `[Test Subject Participation] ${a.applicationCode} · ${a.projectTitle} (${a.rewardRuleApplied}) · ${a.rewardClaimed ? 'Credited' : 'Pending Sync'}`,
        })),
    ];

    return [...ledger, ...qaAuditRows]
      .filter((tx) => {
        if (ledgerScope !== 'all' && tx.scope !== ledgerScope) return false;
        if (ledgerUin !== 'all' && tx.fromUin !== ledgerUin && tx.toUin !== ledgerUin) return false;
        const d = new Date(tx.createdAt);
        if (ledgerYear !== 'all' && String(d.getFullYear()) !== ledgerYear) return false;
        if (ledgerMonth !== 'all' && String(d.getMonth() + 1).padStart(2, '0') !== ledgerMonth) return false;
        if (globalSearch.trim()) {
          const hay = `${tx.fromUin} ${tx.toUin} ${tx.description} ${tx.type}`.toLowerCase();
          if (!hay.includes(globalSearch.toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [ledger, qaContributions, qaSubjectApplications, ledgerScope, ledgerUin, ledgerYear, ledgerMonth, globalSearch]);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = users.find((u) => u.uin.toUpperCase() === toUin.trim().toUpperCase());
    await payKaram({
      toUin: toUin.trim().toUpperCase(),
      toName: target?.displayName || toUin.trim().toUpperCase(),
      amountKaram: Number(amount),
      feeKaram: Number((Number(amount) * (adminConfig.monthlyServiceFeePct / 100)).toFixed(2)),
      type: 'Transfer',
      description: txDesc || 'Direct UIN transfer',
      scope: txScope,
      monthlyObligationAdd: isObligation ? Number(amount) : 0,
    });
  };

  const handleMintRecognition = async () => {
    if (!requireAuth('submit a service log for confirmation')) return;
    const parsed = parseThreeWords(serviceWords);
    if (!parsed.isValid || !parsed.hasValidScope || !parsed.hasValidIndustry) {
      showToast('Use 3 words: <Scope: Global/Country/City/District/House> <One-Word Industry> <Action>.', 'error');
      return;
    }
    const trimmedTargetUin = calcTargetUin.trim().toUpperCase();
    const target = trimmedTargetUin
      ? users.find((u) => u.uin.toUpperCase() === trimmedTargetUin)
      : currentUser;
    if (!target) {
      showToast('Target UIN not found. Leave Target UIN blank to log your own provided service with tag verification.', 'error');
      return;
    }
    const availMatch = computeAvailabilityMatch({
      serviceWordsRaw: serviceWords,
      areaScope: serviceAreaScope,
      location: {
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        house: currentUser.familyGroup,
      },
      allPeopleServe: noNeedInArea,
      extraSynonyms,
      users,
      marketplaceListings,
      associations,
      doctorProfiles,
      mapPins,
      recognitions,
      rooms,
    });
    const calculatedAvail = availMatch.computedScore;
    const finalAvail = Math.min(10, Math.max(1, Number(availability || calculatedAvail)));
    const isAvailOverride = finalAvail !== calculatedAvail;
    const clampedHours = Math.min(12, Math.max(0.5, workHours));

    const confirmRes = resolveAppreciationConfirmation({
      appreciationScore: appreciation,
      areaScope: availMatch.areaScope,
      currentUser,
      users,
      associations,
      doctorProfiles,
      peaceCandidates,
      selectedPersonUid,
      selectedEntityId,
      selectedFamilyGroup,
      selectedDoctorUid,
      selectedAvailability: finalAvail,
      calculatedAvailability: calculatedAvail,
    });

    const antiCheat = evaluateRecognitionAntiCheat({
      fromUser: currentUser,
      toUser: target,
      appreciationScore: appreciation,
      workHours: clampedHours,
      availabilityScore: finalAvail,
      sentiment: 'good',
      confirmationRes: confirmRes,
      recognitions,
      peaceTasks,
      users,
      peaceCandidates,
    });
    if (!antiCheat.allowed) {
      showToast(antiCheat.blockReason || 'Anti-cheat policy blocked this submission.', 'error');
      return;
    }

    const finalKaram = antiCheat.karamVal;
    const createdRec = {
      id: `rec-${Date.now()}`,
      fromUid: currentUser.uid,
      fromUin: currentUser.uin,
      fromName: currentUser.displayName,
      toUid: target.uid,
      toUin: target.uin,
      toName: target.displayName,
      sentiment: 'good' as const,
      appreciationScore: appreciation,
      availabilityScore: finalAvail,
      calculatedAvailabilityScore: calculatedAvail,
      availabilityOverrideRequested: isAvailOverride,
      areaLeaderApprovalUid: confirmRes.areaLeaderApprovalUid,
      areaLeaderApprovalLabel: confirmRes.areaLeaderApprovalLabel,
      workHours: clampedHours,
      karamGenerated: finalKaram,
      serviceWords: parsed.normalized,
      serviceIndustry: parsed.industryWord || undefined,
      serviceAction: parsed.actionWord || undefined,
      areaScope: availMatch.areaScope,
      matchedProviderCount: availMatch.scopeCount,
      matchedMeaningTerms: availMatch.matchedMeaningTerms,
      confirmationTargetType: confirmRes.targetType,
      confirmationRuleLabel: confirmRes.ruleLabel,
      taggedConfirmationIds: antiCheat.taggedUids,
      taggedConfirmationLabels: antiCheat.taggedLabels,
      notifiedUids: antiCheat.notifyUids,
      confirmedByUids: [],
      deniedByUids: [],
      requiresMajority: confirmRes.majorityRequired,
      minConfirmationsRequired: antiCheat.minConfirmationsRequired,
      collusionFlagReason: antiCheat.collusionFlagReason,
      recipientCredited: false,
      noConfirmationNeeded: confirmRes.noConfirmationNeeded,
      confirmationStatus: (confirmRes.noConfirmationNeeded
        ? 'Help Requested (No Confirmation Needed)'
        : 'Pending Confirmation') as 'Help Requested (No Confirmation Needed)' | 'Pending Confirmation',
      comment: calcComment,
      createdAt: new Date().toISOString(),
      isMock: false,
    };
    setRecognitions((prev) => [createdRec, ...prev]);
    void syncRecordToFirestore(
      'recognition_record',
      createdRec.id,
      createdRec.serviceWords || createdRec.comment.slice(0, 40),
      createdRec,
      false,
      createdRec.fromUid
    );

    if (antiCheat.notifyUids.length > 0) {
      notifyTaggedUsers(
        antiCheat.notifyUids,
        `Service Log (${parsed.normalized})`,
        `${confirmRes.ruleLabel} · ${finalKaram} Karam (Awaiting Confirmation)`
      );
    }
    showToast(
      confirmRes.noConfirmationNeeded
        ? 'Work help request broadcast to city entities.'
        : `Submitted Service Log (+${finalKaram} K in Unverified Karam) — can't deal with it until tagged verifier confirms.`,
      'success'
    );
  };

  const handleVoteServiceLog = (recId: string, decision: 'confirm' | 'deny') => {
    void voteServiceRecognition(recId, decision);
  };

  const handleSaveBatch = () => {
    if (!requireAuth('save batch payments')) return;
    if (!batchTitle.trim() || batchRecipients.length === 0) return;
    const batch: SavedBatchPayment = {
      id: `batch-${Date.now()}`,
      ownerUid: currentUser.uid,
      title: batchTitle.trim(),
      recipients: batchRecipients,
      createdAt: new Date().toISOString(),
    };
    setSavedBatches((prev) => [batch, ...prev]);
    void syncRecordToFirestore('saved_batch', batch.id, batch.title, batch, false, currentUser.uid);
    setBatchTitle('');
    showToast(`Saved batch "${batch.title}".`, 'success');
  };

  const handleExecuteBatch = async (batch: SavedBatchPayment) => {
    for (const r of batch.recipients) {
      const ok = await payKaram({
        toUin: r.uin,
        toName: r.name,
        amountKaram: r.amountKaram,
        type: 'BatchPay',
        description: `${batch.title} (${r.role})`,
        scope: 'Global',
      });
      if (!ok) break;
    }
  };

  const handleWidgetOpenCheckout = () => {
    setWidgetResponse(null);
    setWidgetModalOpen(true);
  };

  const exportLedgerCsv = () => {
    const header = ['ID', 'Date', 'Type', 'From UIN', 'To UIN', 'Amount Karam', 'Fee Karam', 'Scope', 'Description'];
    const rows = combinedAuditLedger.map((t) => [
      t.id,
      t.createdAt,
      t.type,
      t.fromUin,
      t.toUin,
      t.amountKaram,
      t.feeKaram,
      t.scope,
      `"${t.description.replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `akrmna-ledger-${ledgerUin}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddSuccessor = async () => {
    if (!requireAuth('configure wealth successors')) return;
    const matched = users.find((u) => u.uin.toUpperCase() === succUin.trim().toUpperCase());
    if (!matched) {
      showToast('Successor UIN not found in directory.', 'error');
      return;
    }
    const currentTotal = currentUser.wealthSuccessors.reduce((s, x) => s + x.percentage, 0);
    if (currentTotal + succPct > 100) {
      showToast(`Total allocation cannot exceed 100% (currently ${currentTotal}%).`, 'error');
      return;
    }
    const next: WealthSuccessor[] = [
      ...currentUser.wealthSuccessors.filter((x) => x.uin !== matched.uin),
      { uid: matched.uid, uin: matched.uin, name: matched.displayName, percentage: succPct },
    ];
    await updateCurrentUser({ wealthSuccessors: next, inactivityDaysThreshold: inactivityDays });
    showToast(`Saved wealth successor ${matched.displayName} (${succPct}%).`, 'success');
  };

  const usdVal = (currentUser.balanceKaram * adminConfig.karamToUsd).toLocaleString();
  const sarVal = (currentUser.balanceKaram * adminConfig.karamToUsd * adminConfig.usdToSar).toLocaleString();

  const sdkSnippet = `<!-- Widget 1: PID Checkout Widget + Widget 2: PN Product Widget -->
<div id="akrmna-product-pn1"></div>
<div id="akrmna-pay-button"></div>
<script src="${window.location.origin}/api/widget/sdk.js"></script>
<script>
  const akPay = new AkrmnaBankWidget({
    pid: 'YOUR-PLATFORM-PID', // unique PID registered under your UIN
    ${widgetReceiver.trim() ? `receiverUin: '${widgetReceiver.trim().replace(/'/g, "\\'")}',` : `// receiverUin: 'UIN-MERCHANT',`}
    amountKaram: ${Number(widgetAmount) || 0},
    reference: '${widgetRef.replace(/'/g, "\\'")}',
    onConfirmed: (res) => console.log('Confirmed TID:', res.tid, res.senderUin, '->', res.receiverUin),
    onCancel: () => console.log('Checkout closed')
  });
  // Widget 1: Main PID Checkout Widget
  akPay.renderCheckoutWidget('#akrmna-pay-button');
  // Widget 2: Individual PN Product Widget linked to PID Checkout
  akPay.renderProductWidget('#akrmna-product-pn1', {
    pid: 'YOUR-PLATFORM-PID',
    pn: 'PN-101',
    receiverUin: '${widgetReceiver.trim() ? widgetReceiver.trim().replace(/'/g, "\\'") : 'UIN-1'}',
    productName: 'Sample Product',
    unitPriceKaram: ${Number(widgetAmount) || 10}
  });
</script>`;

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ak-border)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest opacity-60">22-Category Karam Economy & Cross-Platform Treasury</p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">Akrmna Bank</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['overview', 'Balance & Equation'],
              ['akrmna_pay', 'Akrmna Pay (PID · PN · Print)'],
              ['p2p', `P2P Exchange (${p2pOrders.filter((o) => o.status === 'Open').length})`],
              ['transfer', 'Send & Batch Pay'],
              ['basket', '22-Category Basket'],
              ['widget', 'Embeddable Widgets'],
              ['ledger', 'Printable Ledger'],
              ['successors', 'Wealth Successors'],
            ] as [BankTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-medium cursor-pointer transition ${
                tab === id
                  ? 'ak-gold-btn'
                  : 'border border-[var(--ak-border)] hover:border-[#C5A059]'
              }`}
            >
              {label}
            </button>
          ))}
          <SectionGuideButton section="bank" />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ak-gold-container rounded-2xl p-4">
          <p className="text-xs uppercase tracking-wider opacity-70">Verified Spendable Balance</p>
          <p className="text-3xl font-bold font-mono-num mt-1">{currentUser.balanceKaram.toLocaleString()} K</p>
          <p className="text-xs font-mono-num opacity-75 mt-1">${usdVal} USD · {sarVal} SAR</p>
          <div className="mt-2 pt-2 border-t border-[#C5A059]/40 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-950 dark:text-amber-200 font-semibold">
                Unverified: {unverifiedKaram.toLocaleString()} K (Can&apos;t Deal Until Verified)
              </span>
              {verifiedUnclaimedKaram > 0 && (
                <span className="px-2 py-0.5 rounded bg-emerald-600/20 text-emerald-900 dark:text-emerald-200 font-semibold">
                  Verified Ready: {verifiedUnclaimedKaram.toLocaleString()} K
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
              <span>
                Researcher QA: <strong>{qaWalletSummary.researcherEarned.toLocaleString()} K</strong> · Subject Participation:{' '}
                <strong>{qaWalletSummary.subjectEarned.toLocaleString()} K</strong>
                {qaWalletSummary.subjectPending > 0 ? ` (${qaWalletSummary.subjectPending} K Ready)` : ''}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono-num opacity-80">
                Locked Trial: <strong>{(currentUser.lockedTrialKaram || 0).toLocaleString()} K</strong> (Fees Only)
              </span>
              {isSignedIn && (
                <button
                  type="button"
                  onClick={() => void reconcilePendingKaram()}
                  className="px-2 py-1 rounded-md ak-gold-btn text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Sync &amp; Claim Payouts
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4">
          <p className="text-xs uppercase tracking-wider opacity-60">Reference Rate</p>
          <p className="text-xl font-bold font-mono-num mt-1">1 Karam = ${adminConfig.karamToUsd} USD</p>
          <p className="text-xs font-mono-num opacity-70 mt-1">
            {(adminConfig.karamToUsd * adminConfig.usdToSar).toFixed(2)} SAR · {totalBasketKaram} K / Mo Basket
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4">
          <p className="text-xs uppercase tracking-wider opacity-60">50% Monthly Obligation Cap</p>
          <p className="text-xl font-bold font-mono-num mt-1">
            {currentUser.monthlyObligationsKaram} / {obligationCap} K
          </p>
          <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 mt-2 overflow-hidden">
            <div className="h-full bg-[#C5A059]" style={{ width: `${obligationPct}%` }} />
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4">
          <p className="text-xs uppercase tracking-wider opacity-60">Platform Service Fee</p>
          <p className="text-xl font-bold font-mono-num mt-1">{adminConfig.monthlyServiceFeePct}% Monthly · {adminConfig.techFeePct}% Tech</p>
          <p className="text-xs opacity-70 mt-1">Account UIN: <span className="font-mono-num font-semibold">{currentUser.uin}</span></p>
        </div>
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Service Log Equation & Authentication Matcher */}
            <div className="lg:col-span-5 ak-gold-container rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-[#9C7A35]" />
                <h2 className="text-lg font-bold">Service Log Equation & Authentication</h2>
              </div>
              <p className="text-xs opacity-80 font-mono-num">
                Karam = Work Hours (≤12h) × Appreciation (1–10) ÷ Matched Availability (1–10)
              </p>

              <div className="space-y-3 text-sm">
                <div>
                  <div className="flex justify-between text-xs font-medium mb-1">
                    <span>Verified Work Hours (capped at 12)</span>
                    <span className="font-mono-num font-bold">{Math.min(12, workHours)} h</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={12}
                    step={0.5}
                    value={workHours}
                    onChange={(e) => setWorkHours(Number(e.target.value))}
                    className="w-full accent-[#9C7A35]"
                  />
                </div>

                <ServiceLogMatcher
                  compact
                  serviceWords={serviceWords}
                  onServiceWordsChange={setServiceWords}
                  areaScope={serviceAreaScope}
                  onAreaScopeChange={setServiceAreaScope}
                  noNeedInArea={noNeedInArea}
                  onNoNeedInAreaChange={setNoNeedInArea}
                  availability={availability}
                  onAvailabilityChange={setAvailability}
                  appreciation={appreciation}
                  onAppreciationChange={setAppreciation}
                  selectedPersonUid={selectedPersonUid}
                  onSelectedPersonUidChange={setSelectedPersonUid}
                  selectedEntityId={selectedEntityId}
                  onSelectedEntityIdChange={setSelectedEntityId}
                  selectedFamilyGroup={selectedFamilyGroup}
                  onSelectedFamilyGroupChange={setSelectedFamilyGroup}
                  selectedDoctorUid={selectedDoctorUid}
                  onSelectedDoctorUidChange={setSelectedDoctorUid}
                  extraSynonyms={extraSynonyms}
                  onExtraSynonymsChange={setExtraSynonyms}
                />

                <div className="p-3 rounded-xl bg-white/75 border border-[#C5A059] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide">Computed Daily Karam</span>
                    <span className="text-2xl font-bold font-mono-num text-[#8A6826]">
                      {equationResult} K
                    </span>
                  </div>
                  <p className="text-[11px] font-mono-num text-[#1A1610]/75">
                    ({Math.min(12, workHours)}h × {appreciation} ÷ {availability}) · Monthly ({basketWorkdays}d):{' '}
                    <strong>{(equationResult * basketWorkdays).toFixed(1)} K/Mo</strong> = $
                    {(equationResult * basketWorkdays * adminConfig.karamToUsd).toLocaleString()} USD
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <input
                    type="text"
                    value={calcTargetUin}
                    onChange={(e) => setCalcTargetUin(e.target.value)}
                    placeholder="Optional Target UIN (blank = your service)"
                    title="Leave blank to provide a service yourself using only the tagged verifier"
                    className="px-2.5 py-2 rounded-lg bg-white/90 text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
                  />
                  <input
                    type="text"
                    value={calcComment}
                    onChange={(e) => setCalcComment(e.target.value)}
                    placeholder="Service log note"
                    className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-white/90 text-[#1A1610] border border-[#C5A059] text-xs"
                  />
                </div>
                <p className="text-[11px] opacity-80">
                  Target UID/UIN is optional — only the tagged verifier is needed to verify or deny. Earned Karam stays in <strong>Unverified Karam</strong> (cannot deal with it) until verified.
                </p>

                <button
                  type="button"
                  onClick={() => void handleMintRecognition()}
                  className="w-full ak-gold-btn py-2.5 rounded-lg text-sm cursor-pointer flex items-center justify-center gap-2"
                >
                  <ArrowUpRight className="w-4 h-4" /> Submit Service Log (Tag Verifies)
                </button>
              </div>
            </div>

            {/* Monthly Income vs Spending Chart + Authenticated Service Logs */}
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-bold">Monthly Karam Cashflow & 50% Safety Ceiling</h2>
                    <p className="text-xs opacity-65">Monthly obligations remain bounded below 50% of earned Karam income</p>
                  </div>
                  <Wallet className="w-5 h-5 text-[#C5A059]" />
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="karamGold" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#C5A059" stopOpacity={0.55} />
                          <stop offset="95%" stopColor="#C5A059" stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="income" name="Monthly Income (K)" stroke="#C5A059" fill="url(#karamGold)" strokeWidth={2.5} />
                      <Area type="monotone" dataKey="spending" name="Spending (K)" stroke="#2563EB" fill="transparent" strokeWidth={2} />
                      <Area type="monotone" dataKey="cap" name="50% Obligation Cap (K)" stroke="#DC2626" fill="transparent" strokeDasharray="4 4" strokeWidth={1.5} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#C5A059]" /> Service Log Feed ({recognitions.length})
                  </h2>
                  {(() => {
                    const pendingCount = recognitions.filter((x) => x.confirmationStatus === 'Pending Confirmation').length;
                    return pendingCount > 0 ? (
                      <span className="text-[11px] font-semibold text-amber-600">
                        {pendingCount} Unverified (Stays until confirmed or denied)
                      </span>
                    ) : null;
                  })()}
                </div>
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {recognitions.map((r) => {
                    const isTaggedVoter = r.taggedConfirmationIds
                      ? r.taggedConfirmationIds.includes(currentUser.uid)
                      : r.toUid === currentUser.uid;
                    const canVoteNow =
                      !r.noConfirmationNeeded &&
                      isTaggedVoter &&
                      r.fromUid !== currentUser.uid &&
                      r.confirmationStatus === 'Pending Confirmation';
                    const hasConfirmed = r.confirmedByUids?.includes(currentUser.uid);
                    const hasDenied = r.deniedByUids?.includes(currentUser.uid);
                    const totalVoters = Math.max(1, r.taggedConfirmationIds?.length || 1);
                    const majorityNeeded =
                      r.minConfirmationsRequired || (r.requiresMajority ? Math.floor(totalVoters / 2) + 1 : 1);
                    return (
                      <div key={r.id} className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold">{r.fromName} → {r.toName}</span>
                            {r.serviceWords && (
                              <span className="px-2 py-0.5 rounded bg-[#C5A059]/20 border border-[#C5A059] font-semibold">
                                {r.serviceWords}
                              </span>
                            )}
                          </div>
                          <span
                            className={`font-bold px-2 py-0.5 rounded ${
                              r.confirmationStatus === 'Authenticated'
                                ? 'bg-emerald-600/15 text-emerald-600'
                                : r.confirmationStatus === 'Denied'
                                  ? 'bg-red-600/15 text-red-600'
                                  : r.confirmationStatus === 'Help Requested (No Confirmation Needed)'
                                    ? 'bg-sky-600/15 text-sky-600'
                                    : 'bg-amber-500/15 text-amber-600'
                            }`}
                          >
                            {r.confirmationStatus === 'Pending Confirmation'
                              ? (r.taggedConfirmationIds?.length || 0) === 0
                                ? 'Unverified (Pending Tag) — Stays Until Verified or Denied'
                                : 'Pending Confirmation — Awaiting Verifier'
                              : r.confirmationStatus || 'Authenticated'}{' '}
                            · +{r.karamGenerated} K
                          </span>
                        </div>
                        <p className="opacity-85">{r.comment}</p>
                        {r.workFocus && (
                          <p className="text-[11px] opacity-80">
                            <strong>Work Focus:</strong> {r.workFocus}
                            {r.dailyHourLogs && r.dailyHourLogs.length > 0 && (
                              <span> · {r.dailyHourLogs.length} daily log{r.dailyHourLogs.length === 1 ? '' : 's'} ({r.workHours}h total)</span>
                            )}
                          </p>
                        )}
                        {r.collusionFlagReason && (
                          <div className="p-2 rounded border border-amber-500/50 bg-amber-500/10 text-[11px] flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                            <span>{r.collusionFlagReason}</span>
                          </div>
                        )}
                        {r.matchedMeaningTerms && r.matchedMeaningTerms.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 text-[10px] opacity-75">
                            <span>Same-meaning match:</span>
                            {r.matchedMeaningTerms.slice(0, 6).map((t) => (
                              <span key={t} className="px-1.5 py-0.5 rounded border border-[var(--ak-border)]">
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 opacity-75 font-mono-num">
                          <span>
                            {r.workHours}h × App {r.appreciationScore} ÷ Avail {r.availabilityScore}
                            {r.availabilityOverrideRequested && r.calculatedAvailabilityScore
                              ? ` (Calc ${r.calculatedAvailabilityScore} · Area Leader Approval)`
                              : ''}
                            {r.areaScope ? ` (${r.areaScope}: ${r.matchedProviderCount ?? 0} matched)` : ''}
                          </span>
                          {((r.taggedConfirmationIds?.length || 0) > 0 && !r.noConfirmationNeeded) && (
                            <span>
                              {r.confirmationTargetType === 'area' || r.confirmationTargetType === 'entity'
                                ? 'Leader Verification'
                                : r.confirmationTargetType === 'beneficiary'
                                  ? 'Beneficiary Vote'
                                  : 'Vote'}
                              : {(r.confirmedByUids?.length || 0)} Confirm / {(r.deniedByUids?.length || 0)} Deny (Need {majorityNeeded}/{totalVoters})
                            </span>
                          )}
                        </div>
                        {r.taggedConfirmationLabels && r.taggedConfirmationLabels.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="opacity-70">{r.noConfirmationNeeded ? 'Help Tagged:' : 'Tagged Voters:'}</span>
                            {r.taggedConfirmationLabels.map((lbl, i) => (
                              <span key={`${lbl}-${i}`} className="px-1.5 py-0.5 rounded border border-[var(--ak-border)]">
                                {lbl}
                              </span>
                            ))}
                          </div>
                        )}
                        {(canVoteNow || (r.toUid === currentUser.uid && r.confirmationStatus === 'Authenticated' && r.karamGenerated > 0)) && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {canVoteNow && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleVoteServiceLog(r.id, 'confirm')}
                                  className={`px-2 py-1 rounded inline-flex items-center gap-1 cursor-pointer ${
                                    hasConfirmed ? 'bg-emerald-600 text-white font-semibold' : 'ak-gold-btn'
                                  }`}
                                >
                                  <CheckCircle2 className="w-3 h-3" /> {hasConfirmed ? 'Confirmed' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleVoteServiceLog(r.id, 'deny')}
                                  className={`px-2 py-1 rounded inline-flex items-center gap-1 cursor-pointer border ${
                                    hasDenied ? 'bg-red-600 text-white border-red-600 font-semibold' : 'border-red-400 text-red-500'
                                  }`}
                                >
                                  {hasDenied ? 'Denied' : 'Deny'}
                                </button>
                              </div>
                            )}
                            {r.toUid === currentUser.uid && r.confirmationStatus === 'Authenticated' && r.karamGenerated > 0 && (
                              <div className="ml-auto flex items-center gap-1.5">
                                {r.recipientCredited ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                                    <CheckCircle2 className="w-3 h-3" /> Claimed +{r.karamGenerated} K
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => void claimVerifiedKaram(r.id)}
                                    className="px-2.5 py-1 rounded text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <ShieldCheck className="w-3 h-3" /> Claim +{r.karamGenerated} K
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                          {r.fromUid === currentUser.uid &&
                            !r.noConfirmationNeeded &&
                            r.confirmationStatus === 'Pending Confirmation' &&
                            (r.confirmedByUids?.length || 0) === 0 &&
                            (r.deniedByUids?.length || 0) === 0 && (() => {
                              const eligibleMembers = users.filter(
                                (u) => u.uid !== currentUser.uid && u.uid !== r.fromUid && !u.isBlocked && !u.isMock
                              );
                              const chosenUid = lateTagDrafts[r.id] || eligibleMembers[0]?.uid || '';
                              return (
                                <div className="w-full pt-1.5 mt-1 border-t border-[var(--ak-border)] flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-semibold text-amber-600">
                                    {(r.taggedConfirmationIds?.length || 0) === 0
                                      ? 'Tag Verifier Later:'
                                      : 'Update Tagged Verifier:'}
                                  </span>
                                  {eligibleMembers.length === 0 ? (
                                    <span className="text-[11px] opacity-70">
                                      No other members joined yet — tag them once they join to verify.
                                    </span>
                                  ) : (
                                    <>
                                      <select
                                        value={chosenUid}
                                        onChange={(e) =>
                                          setLateTagDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                                        }
                                        className="px-2 py-1 rounded border border-[var(--ak-border)] bg-white text-neutral-900 text-[11px]"
                                      >
                                        {eligibleMembers.map((u) => (
                                          <option key={u.uid} value={u.uid}>
                                            {u.displayName} ({u.uin})
                                          </option>
                                        ))}
                                      </select>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (chosenUid) void tagVerifierLater(r.id, [chosenUid]);
                                        }}
                                        className="px-2.5 py-1 rounded ak-gold-btn text-[11px] cursor-pointer"
                                      >
                                        Tag to Verify
                                      </button>
                                    </>
                                  )}
                                </div>
                              );
                            })()}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'p2p' && (() => {
        const sellBook = p2pOrders.filter((o) => o.side === 'sell' && o.status === 'Open');
        const buyBook = p2pOrders.filter((o) => o.side === 'buy' && o.status === 'Open');
        const myDeals = p2pOrders.filter(
          (o) =>
            o.ownerUid === currentUser.uid ||
            o.buyerUid === currentUser.uid ||
            o.sellerUid === currentUser.uid
        );

        const handlePostP2P = async (e: React.FormEvent) => {
          e.preventDefault();
          const created = await createP2POrder({
            side: p2pSide,
            karamAmount: Number(p2pKaramAmount),
            fiatPriceTotal: Number(p2pFiatTotal),
            fiatCurrency: p2pCurrency,
            paymentMethod: p2pPaymentMethod,
            paymentDetails: p2pPaymentDetails,
            notes: p2pNotes,
          });
          if (created) {
            setP2pPaymentDetails('');
            setP2pNotes('');
            setP2pSubTab(created.side);
          }
        };

        return (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    <ArrowLeftRight className="w-5 h-5 text-[#C5A059]" /> Peer-to-Peer (P2P) Karam Currency Exchange
                  </h2>
                  <p className="text-xs opacity-75">
                    Sell or buy Karam directly with peers. Respond by Deal locks Karam in escrow while the Buyer pays and attaches the invoice for Seller confirmation, with Admin dispute settlement if fraud or theft occurs.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setP2pSubTab('sell');
                      setP2pSide('sell');
                    }}
                    className={`px-3 py-2 rounded-lg font-semibold cursor-pointer ${
                      p2pSubTab === 'sell' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                    }`}
                  >
                    Sell Karam ({sellBook.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setP2pSubTab('buy');
                      setP2pSide('buy');
                    }}
                    className={`px-3 py-2 rounded-lg font-semibold cursor-pointer ${
                      p2pSubTab === 'buy' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                    }`}
                  >
                    Buy Karam ({buyBook.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setP2pSubTab('my_deals')}
                    className={`px-3 py-2 rounded-lg font-semibold cursor-pointer ${
                      p2pSubTab === 'my_deals' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                    }`}
                  >
                    My Deals & Disputes ({myDeals.length})
                  </button>
                </div>
              </div>

              {/* Create P2P Request Form */}
              <form onSubmit={(e) => void handlePostP2P(e)} className="ak-gold-container rounded-2xl p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-sm">
                    {p2pSide === 'sell' ? 'Create Sell Karam Offer (Escrow Locked)' : 'Create Buy Karam Request'}
                  </p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setP2pSide('sell')}
                      className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                        p2pSide === 'sell' ? 'ak-gold-btn' : 'bg-white/80 text-[#1A1610] border border-[#C5A059]'
                      }`}
                    >
                      I Want to Sell Karam
                    </button>
                    <button
                      type="button"
                      onClick={() => setP2pSide('buy')}
                      className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                        p2pSide === 'buy' ? 'ak-gold-btn' : 'bg-white/80 text-[#1A1610] border border-[#C5A059]'
                      }`}
                    >
                      I Want to Buy Karam
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                  <div>
                    <label className="font-semibold block mb-1">Karam Amount</label>
                    <input
                      type="number"
                      min={1}
                      step={0.5}
                      required
                      value={p2pKaramAmount}
                      onChange={(e) => {
                        const k = Number(e.target.value);
                        setP2pKaramAmount(k);
                        setP2pFiatTotal(Number((k * adminConfig.karamToUsd).toFixed(2)));
                      }}
                      className="w-full px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Total Exchange Price</label>
                    <input
                      type="number"
                      min={0.1}
                      step={0.5}
                      required
                      value={p2pFiatTotal}
                      onChange={(e) => setP2pFiatTotal(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Currency</label>
                    <select
                      value={p2pCurrency}
                      onChange={(e) => setP2pCurrency(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    >
                      <option value="USD">USD</option>
                      <option value="SAR">SAR</option>
                      <option value="EUR">EUR</option>
                      <option value="AED">AED</option>
                      <option value="GBP">GBP</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Payment / Exchange Method</label>
                    <select
                      value={p2pPaymentMethod}
                      onChange={(e) => setP2pPaymentMethod(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    >
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="STC Pay / Digital Wallet">STC Pay / Digital Wallet</option>
                      <option value="IBAN / Wire">IBAN / Wire</option>
                      <option value="PayPal / Instant">PayPal / Instant</option>
                      <option value="In-Person Exchange">In-Person Exchange</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Payment Account / Handle *</label>
                    <input
                      type="text"
                      required
                      value={p2pPaymentDetails}
                      onChange={(e) => setP2pPaymentDetails(e.target.value)}
                      placeholder="IBAN / Wallet / Handle"
                      className="w-full px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={p2pNotes}
                    onChange={(e) => setP2pNotes(e.target.value)}
                    placeholder="Optional trade terms, bank branch, or release instructions..."
                    className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                  />
                  <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg font-bold cursor-pointer">
                    {p2pSide === 'sell' ? `Post Sell Offer (Escrow ${p2pKaramAmount} K)` : `Post Buy Request (${p2pKaramAmount} K)`}
                  </button>
                </div>
              </form>
            </div>

            {/* Open Sell or Buy Order Book */}
            {p2pSubTab !== 'my_deals' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(p2pSubTab === 'sell' ? sellBook : buyBook).length === 0 ? (
                  <div className="md:col-span-2 rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-8 text-center text-sm opacity-70">
                    No open {p2pSubTab === 'sell' ? 'Sell' : 'Buy'} Karam offers right now. Post one above to start an exchange!
                  </div>
                ) : (
                  (p2pSubTab === 'sell' ? sellBook : buyBook).map((order) => {
                    const isMine = order.ownerUid === currentUser.uid;
                    const unitRate = (order.fiatPriceTotal / Math.max(0.1, order.karamAmount)).toFixed(2);
                    return (
                      <div
                        key={order.id}
                        data-share-id={order.id}
                        className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-bold uppercase tracking-wider text-[#C5A059]">
                              {order.side === 'sell' ? 'Selling Karam' : 'Buying Karam'} · {order.paymentMethod}
                            </span>
                            <h3 className="text-lg font-bold font-mono-num mt-0.5">
                              {order.karamAmount} Karam ⇄ {order.fiatPriceTotal} {order.fiatCurrency}
                            </h3>
                            <p className="opacity-70 font-mono-num">
                              Rate: {unitRate} {order.fiatCurrency} / K · Posted by {order.ownerName} ({order.ownerUin})
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {order.karamEscrowed && (
                              <span className="px-2 py-1 rounded border border-emerald-500/40 text-emerald-600 font-semibold">
                                Escrowed
                              </span>
                            )}
                            <ShareLinkButton
                              section="bank"
                              tab="p2p"
                              itemId={order.id}
                              title={`P2P ${order.karamAmount} K ⇄ ${order.fiatPriceTotal} ${order.fiatCurrency}`}
                              iconOnly
                              compact
                            />
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl border border-[var(--ak-border)] bg-[var(--ak-bg)]/40 space-y-1">
                          <p><strong>Payment Method Details:</strong> {order.paymentDetails}</p>
                          {order.notes && <p className="opacity-80"><strong>Notes:</strong> {order.notes}</p>}
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="opacity-65">{new Date(order.createdAt).toLocaleString()}</span>
                          {isMine ? (
                            <span className="font-semibold text-[#C5A059]">Your Open Listing</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                void respondToP2PDeal(order.id).then((ok) => {
                                  if (ok) setP2pSubTab('my_deals');
                                })
                              }
                              className="ak-gold-btn px-4 py-2 rounded-lg font-bold cursor-pointer"
                            >
                              Respond by Deal
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* My Deals, Invoice Attachment, Seller Release & Fraud/Theft Reporting */}
            {p2pSubTab === 'my_deals' && (
              <div className="space-y-4">
                {myDeals.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-8 text-center text-sm opacity-70">
                    You have not opened or responded to any P2P Karam deals yet.
                  </div>
                ) : (
                  myDeals.map((order) => {
                    const isBuyer = order.buyerUid === currentUser.uid;
                    const isSeller = order.sellerUid === currentUser.uid;
                    const canActOnDeal = order.status === 'DealActive' || order.status === 'InvoiceAttached';
                    const invDraft = invoiceDrafts[order.id] || { url: order.invoiceUrl || '', note: order.invoiceNote || '' };
                    const frDraft = fraudDrafts[order.id] || { reason: '', evidenceUrl: '' };
                    const safeInvoiceUrl = sanitizeHttpUrl(order.invoiceUrl);
                    const safeEvidenceUrl = sanitizeHttpUrl(order.disputeEvidenceUrl);

                    return (
                      <div
                        key={order.id}
                        data-share-id={order.id}
                        className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--ak-border)] pb-3">
                          <div>
                            <span className="font-bold uppercase tracking-wider text-[#C5A059]">
                              {order.side.toUpperCase()} ORDER · {order.paymentMethod} · ID: {order.id}
                            </span>
                            <h3 className="text-lg font-bold font-mono-num mt-0.5">
                              {order.karamAmount} Karam ⇄ {order.fiatPriceTotal} {order.fiatCurrency}
                            </h3>
                            <p className="opacity-80 mt-0.5">
                              Seller: <strong>{order.sellerName || 'Pending'} ({order.sellerUin || '—'})</strong> · Buyer:{' '}
                              <strong>{order.buyerName || 'Pending'} ({order.buyerUin || '—'})</strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                          <ShareLinkButton
                            section="bank"
                            tab="p2p"
                            itemId={order.id}
                            title={`P2P Order ${order.id}`}
                            iconOnly
                            compact
                          />
                          <span
                            className={`px-2.5 py-1 rounded-lg font-bold ${
                              order.status === 'Completed' || order.status === 'SettledReleaseBuyer' || order.status === 'SettledRefundSeller'
                                ? 'bg-emerald-600/15 text-emerald-600'
                                : order.status === 'Disputed'
                                  ? 'bg-red-600/15 text-red-600'
                                  : 'ak-gold-container text-[#9C7A35]'
                            }`}
                          >
                            {order.status} {order.karamEscrowed ? '· Karam Escrowed' : ''}
                          </span>
                          </div>
                        </div>

                        <div className="p-3 rounded-xl border border-[var(--ak-border)] bg-[var(--ak-bg)]/40 space-y-1">
                          <p><strong>Payment Method Details:</strong> {order.paymentDetails}</p>
                          {order.notes && <p className="opacity-80"><strong>Terms:</strong> {order.notes}</p>}
                          {(order.invoiceUrl || order.invoiceNote) && (
                            <div className="pt-2 mt-2 border-t border-[var(--ak-border)] space-y-1">
                              <p className="font-bold text-[#9C7A35] flex items-center gap-1">
                                <FileCheck2 className="w-3.5 h-3.5" /> Buyer Payment Invoice Attached
                              </p>
                              {order.invoiceNote && <p><strong>Reference Note:</strong> {order.invoiceNote}</p>}
                              {safeInvoiceUrl && (
                                <a
                                  href={safeInvoiceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#C5A059] underline font-semibold inline-flex items-center gap-1"
                                >
                                  Open Invoice Proof <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Buyer: Attach Payment Invoice */}
                        {isBuyer && canActOnDeal && (
                          <div className="ak-gold-container rounded-xl p-3 space-y-2">
                            <p className="font-bold">Step 2 (Buyer): Pay {order.fiatPriceTotal} {order.fiatCurrency} & Attach Invoice for Seller Confirmation</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="url"
                                value={invDraft.url}
                                onChange={(e) =>
                                  setInvoiceDrafts((p) => ({ ...p, [order.id]: { ...invDraft, url: e.target.value } }))
                                }
                                placeholder="Invoice / Receipt image or PDF URL (https://...)"
                                className="px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                              />
                              <input
                                type="text"
                                value={invDraft.note}
                                onChange={(e) =>
                                  setInvoiceDrafts((p) => ({ ...p, [order.id]: { ...invDraft, note: e.target.value } }))
                                }
                                placeholder="Transfer receipt ID / reference note"
                                className="px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => void attachP2PInvoice(order.id, invDraft.url, invDraft.note)}
                              className="ak-gold-btn px-4 py-2 rounded-lg font-bold cursor-pointer"
                            >
                              {order.status === 'InvoiceAttached' ? 'Update Attached Invoice' : 'Submit Payment Invoice'}
                            </button>
                          </div>
                        )}

                        {/* Seller: Confirm Payment & Release Karam */}
                        {isSeller && canActOnDeal && (
                          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/5">
                            <p className="font-semibold">
                              Step 3 (Seller): Once you verify the Buyer&apos;s payment & invoice, confirm to transfer {order.karamAmount} Karam to {order.buyerName}.
                            </p>
                            <button
                              type="button"
                              onClick={() => void confirmP2PRelease(order.id)}
                              className="ak-gold-btn px-4 py-2 rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" /> Confirm Payment & Release {order.karamAmount} K
                            </button>
                          </div>
                        )}

                        {/* Report Fraud / Theft */}
                        {(isBuyer || isSeller) && canActOnDeal && (
                          <div className="space-y-2">
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => setFraudOpenId((cur) => (cur === order.id ? null : order.id))}
                                className="px-3 py-1.5 rounded-lg border border-red-500/60 text-red-500 font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <AlertTriangle className="w-3.5 h-3.5" /> Report Fraud or Theft to Admin
                              </button>
                            </div>
                            {fraudOpenId === order.id && (
                              <div className="p-3 rounded-xl border border-red-500/50 bg-red-500/5 space-y-2">
                                <p className="font-bold text-red-500">Escalate P2P Fraud / Theft Dispute to Admin Settlement</p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <input
                                    type="text"
                                    value={frDraft.reason}
                                    onChange={(e) =>
                                      setFraudDrafts((p) => ({ ...p, [order.id]: { ...frDraft, reason: e.target.value } }))
                                    }
                                    placeholder="Describe fraud / non-payment / forged receipt..."
                                    className="px-2.5 py-2 rounded-lg border border-red-400/50 bg-transparent"
                                  />
                                  <input
                                    type="url"
                                    value={frDraft.evidenceUrl}
                                    onChange={(e) =>
                                      setFraudDrafts((p) => ({ ...p, [order.id]: { ...frDraft, evidenceUrl: e.target.value } }))
                                    }
                                    placeholder="Evidence URL (statement / chat screenshot, optional)"
                                    className="px-2.5 py-2 rounded-lg border border-red-400/50 bg-transparent"
                                  />
                                </div>
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setFraudOpenId(null)}
                                    className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void reportP2PFraud(order.id, frDraft.reason, frDraft.evidenceUrl).then((ok) => {
                                        if (ok) setFraudOpenId(null);
                                      })
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                                  >
                                    Freeze Escrow & Submit Dispute
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Disputed / Settled Status */}
                        {order.status === 'Disputed' && (
                          <div className="p-3 rounded-xl border border-red-500/50 bg-red-500/10 space-y-1">
                            <p className="font-bold text-red-500 flex items-center gap-1.5">
                              <AlertTriangle className="w-4 h-4" /> Disputed — Frozen in Escrow Pending Admin Settlement
                            </p>
                            <p>
                              Reported by <strong>{order.disputeReportedByName} ({order.disputeReportedByUin})</strong>: {order.disputeReason}
                            </p>
                            {safeEvidenceUrl && (
                              <a href={safeEvidenceUrl} target="_blank" rel="noopener noreferrer" className="underline text-[#C5A059] inline-flex items-center gap-1">
                                View Dispute Evidence <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        )}

                        {(order.status === 'SettledReleaseBuyer' || order.status === 'SettledRefundSeller') && (
                          <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 space-y-1">
                            <p className="font-bold text-emerald-600">
                              Settled by Admin ({order.resolvedByEmail || 'Admin'}):{' '}
                              {order.status === 'SettledReleaseBuyer'
                                ? `Released ${order.karamAmount} Karam to Buyer (${order.buyerUin})`
                                : `Refunded ${order.karamAmount} Karam to Seller (${order.sellerUin})`}
                            </p>
                            {order.adminResolutionNote && <p><strong>Admin Note:</strong> {order.adminResolutionNote}</p>}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        );
      })()}

      {tab === 'transfer' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleTransfer} className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Send className="w-4 h-4 text-[#C5A059]" /> Direct UIN Transfer
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="text-xs opacity-70 block mb-1">Recipient UIN</label>
                <input
                  type="text"
                  required
                  value={toUin}
                  onChange={(e) => setToUin(e.target.value)}
                  placeholder="UIN-2"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                />
              </div>
              <div>
                <label className="text-xs opacity-70 block mb-1">Amount (Karam)</label>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  required
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                />
              </div>
              <div>
                <label className="text-xs opacity-70 block mb-1">Area Scope</label>
                <select
                  value={txScope}
                  onChange={(e) => setTxScope(e.target.value as AreaScope)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                >
                  <option value="District">District</option>
                  <option value="City">City</option>
                  <option value="Country">Country</option>
                  <option value="Global">Global</option>
                </select>
              </div>
              <div>
                <label className="text-xs opacity-70 block mb-1">Description</label>
                <input
                  type="text"
                  value={txDesc}
                  onChange={(e) => setTxDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={isObligation} onChange={(e) => setIsObligation(e.target.checked)} />
              Count as recurring monthly obligation (enforces 50% monthly income safety cap)
            </label>

            <div className="text-xs opacity-75">
              Service fee ({adminConfig.monthlyServiceFeePct}%): <span className="font-mono-num font-semibold">{(amount * (adminConfig.monthlyServiceFeePct / 100)).toFixed(2)} K</span> · Total: <span className="font-mono-num font-bold">{(amount * (1 + adminConfig.monthlyServiceFeePct / 100)).toFixed(2)} K</span>
            </div>

            <button type="submit" className="ak-gold-btn px-5 py-2.5 rounded-lg text-sm cursor-pointer">
              Confirm Karam Transfer
            </button>
          </form>

          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#C5A059]" /> Saved Batch Payments
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={batchTitle}
                onChange={(e) => setBatchTitle(e.target.value)}
                placeholder="New batch name (e.g. Monthly Team Payroll)"
                className="flex-1 px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-sm"
              />
              <button type="button" onClick={handleSaveBatch} className="ak-gold-btn px-3 py-2 rounded-lg text-xs flex items-center gap-1 cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Save
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {batchRecipients.map((r, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={r.uin}
                    onChange={(e) =>
                      setBatchRecipients((prev) => prev.map((x, i) => (i === idx ? { ...x, uin: e.target.value } : x)))
                    }
                    className="w-24 px-2 py-1.5 rounded border border-[var(--ak-border)] bg-transparent font-mono-num"
                    placeholder="UIN"
                  />
                  <input
                    type="text"
                    value={r.role}
                    onChange={(e) =>
                      setBatchRecipients((prev) => prev.map((x, i) => (i === idx ? { ...x, role: e.target.value } : x)))
                    }
                    className="flex-1 px-2 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
                    placeholder="Role"
                  />
                  <input
                    type="number"
                    value={r.amountKaram}
                    onChange={(e) =>
                      setBatchRecipients((prev) => prev.map((x, i) => (i === idx ? { ...x, amountKaram: Number(e.target.value) } : x)))
                    }
                    className="w-20 px-2 py-1.5 rounded border border-[var(--ak-border)] bg-transparent font-mono-num"
                  />
                  <button
                    type="button"
                    onClick={() => setBatchRecipients((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded border border-[var(--ak-border)] text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setBatchRecipients((prev) => [...prev, { uin: 'UIN-1', name: 'Member', amountKaram: 20, role: 'Contributor' }])
                }
                className="text-xs underline opacity-75 cursor-pointer"
              >
                + Add recipient row
              </button>
            </div>

            <div className="space-y-2 pt-2 border-t border-[var(--ak-border)]">
              {savedBatches.map((b) => (
                <div key={b.id} className="ak-gold-container rounded-xl p-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm">{b.title}</p>
                    <p className="text-xs opacity-75 font-mono-num">
                      {b.recipients.length} recipients · {b.recipients.reduce((s, r) => s + r.amountKaram, 0)} K total
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleExecuteBatch(b)}
                    className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                  >
                    Execute Batch
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'basket' && (
        <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">
                22-Category Monthly Living Basket ({totalBasketKaram} Karam Reference)
              </h2>
              <p className="text-xs opacity-75 font-mono-num">
                {totalBasketKaram} Karam = ${(totalBasketKaram * adminConfig.karamToUsd).toLocaleString()} USD ={' '}
                {(totalBasketKaram * adminConfig.karamToUsd * adminConfig.usdToSar).toLocaleString()} SAR (at 1 Karam = ${adminConfig.karamToUsd} USD)
              </p>
            </div>
            {isAdminUser && (
              <button
                type="button"
                onClick={() => setActiveSection('admin')}
                className="ak-gold-btn px-3 py-2 rounded-lg text-xs cursor-pointer"
              >
                Adjust Basket & USD Rate in Admin
              </button>
            )}
          </div>

          <div className="ak-gold-container rounded-xl p-4 text-xs space-y-1.5">
            <p className="font-bold uppercase tracking-wider">Feasible Monthly Calculation</p>
            <p className="font-mono-num">
              Daily Service Earning = {basketDailyHours}h × Appreciation {basketAppreciation} ÷ Availability {basketAvailability} ={' '}
              <strong>{dailyFeasibleKaram} Karam/Day</strong>
            </p>
            <p className="font-mono-num">
              Monthly Earning ({basketWorkdays} workdays, 2 rest days/wk) = {dailyFeasibleKaram} K × {basketWorkdays} ={' '}
              <strong>{monthlyFeasibleKaram} Karam/Month</strong> ($
              {(monthlyFeasibleKaram * adminConfig.karamToUsd).toLocaleString()} USD) · Basket Cost:{' '}
              <strong>{totalBasketKaram} K/Mo</strong> · 50% Obligation Cap: <strong>{(monthlyFeasibleKaram * 0.5).toFixed(1)} K/Mo</strong>
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--ak-border)] text-xs uppercase opacity-70">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Economic Category</th>
                  <th className="py-2 pr-3">Share</th>
                  <th className="py-2 pr-3">Karam / Mo</th>
                  <th className="py-2 pr-3">USD / Mo</th>
                  <th className="py-2 pr-3">SAR / Mo</th>
                  <th className="py-2 pr-3">Time Covered</th>
                  <th className="py-2 pr-3">Payment Type</th>
                  <th className="py-2">Examples</th>
                </tr>
              </thead>
              <tbody>
                {basketCategories.map((cat) => (
                  <tr key={cat.id} className="border-b border-[var(--ak-border)]/60 hover:bg-black/5 dark:hover:bg-white/5">
                    <td className="py-2.5 pr-3 font-mono-num opacity-65">{cat.id}</td>
                    <td className="py-2.5 pr-3 font-semibold">{cat.name}</td>
                    <td className="py-2.5 pr-3 font-mono-num">{cat.pct}%</td>
                    <td className="py-2.5 pr-3 font-mono-num font-bold text-[#B38834]">{cat.karamPerMonth} K</td>
                    <td className="py-2.5 pr-3 font-mono-num">${(cat.karamPerMonth * adminConfig.karamToUsd).toLocaleString()}</td>
                    <td className="py-2.5 pr-3 font-mono-num">
                      {(cat.karamPerMonth * adminConfig.karamToUsd * adminConfig.usdToSar).toLocaleString()} SAR
                    </td>
                    <td className="py-2.5 pr-3 opacity-80">{cat.typicalTimeCovered}</td>
                    <td className="py-2.5 pr-3 opacity-80">{cat.paymentType}</td>
                    <td className="py-2.5 opacity-75">{cat.example}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#C5A059] font-bold font-mono-num">
                  <td className="py-2.5 pr-3" colSpan={2}>Total Monthly Living Basket</td>
                  <td className="py-2.5 pr-3">{basketCategories.reduce((s, c) => s + c.pct, 0).toFixed(1)}%</td>
                  <td className="py-2.5 pr-3 text-[#B38834]">{totalBasketKaram} K</td>
                  <td className="py-2.5 pr-3">${(totalBasketKaram * adminConfig.karamToUsd).toLocaleString()}</td>
                  <td className="py-2.5 pr-3">
                    {(totalBasketKaram * adminConfig.karamToUsd * adminConfig.usdToSar).toLocaleString()} SAR
                  </td>
                  <td className="py-2.5" colSpan={3}>Admin-Adjustable Benchmark</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {tab === 'widget' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="ak-gold-container rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Code2 className="w-5 h-5 text-[#9C7A35]" />
              <h2 className="text-lg font-bold">Cross-Platform Karam Payment Widget</h2>
            </div>
            <p className="text-xs opacity-80">
              Any external website, SaaS, or mobile app can embed the Akrmna Bank SDK to accept Karam and receive real-time confirmation callbacks.
            </p>
            <div className="space-y-3 text-sm bg-white/80 rounded-xl p-4 border border-[#C5A059]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9C7A35]">Live Checkout Preview</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={widgetReceiver}
                  onChange={(e) => setWidgetReceiver(e.target.value)}
                  className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs font-mono-num"
                  placeholder="Receiver UIN (blank = open)"
                />
                <input
                  type="number"
                  value={widgetAmount}
                  onChange={(e) => setWidgetAmount(Number(e.target.value))}
                  className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs font-mono-num"
                  placeholder="Amount (Karam)"
                />
              </div>
              <input
                type="text"
                value={widgetRef}
                onChange={(e) => setWidgetRef(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs"
                placeholder="Order reference"
              />
              <button
                type="button"
                onClick={handleWidgetOpenCheckout}
                className="w-full ak-gold-btn py-2.5 rounded-lg text-sm cursor-pointer"
              >
                Pay {widgetAmount} Karam with Akrmna
              </button>
              <p className="text-[11px] text-[#5A4B2E] text-center">
                {isSignedIn
                  ? `Signed in as ${currentUser.uin} — click to review your UIN & confirm (or switch account).`
                  : 'Click the widget button to open Akrmna Sign-In and complete payment with your UIN.'}
              </p>
              {widgetResponse && (
                <pre className="p-2.5 rounded-lg bg-[#1A1610] text-[#F5EFE1] text-[11px] overflow-x-auto font-mono-num">
                  {widgetResponse}
                </pre>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold">JavaScript SDK &amp; Embedded Checkout</h3>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(sdkSnippet);
                  showToast('Embed snippet copied to clipboard.', 'success');
                }}
                className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] text-xs flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Code
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-black/90 text-amber-100 text-xs overflow-x-auto font-mono-num">
              {sdkSnippet}
            </pre>
            <div className="text-xs space-y-1 opacity-80">
              <p><strong>Checkout Flow:</strong> Click button → Sign in to Akrmna → Review your UIN &amp; balance → Confirm &amp; pay</p>
              <p><strong>SDK Script:</strong> <span className="font-mono-num">GET /api/widget/sdk.js</span></p>
              <p><strong>Standalone Checkout URL:</strong> <span className="font-mono-num">/?widgetCheckout=1</span></p>
              <p><strong>Authorization Endpoint:</strong> <span className="font-mono-num">POST /api/widget/pay</span></p>
            </div>
          </div>

          <AkrmnaPayWidgetModal
            open={widgetModalOpen}
            receiverUin={widgetReceiver}
            amountKaram={Number(widgetAmount)}
            reference={widgetRef}
            feePct={adminConfig.monthlyServiceFeePct || 1}
            onClose={() => setWidgetModalOpen(false)}
            onConfirmed={(res) => {
              setWidgetResponse(JSON.stringify(res, null, 2));
            }}
          />

          <div className="lg:col-span-2 pt-2">
            <AkrmnaPayLinksPanel />
          </div>
        </div>
      )}

      {tab === 'akrmna_pay' && <AkrmnaPayHub />}

      {tab === 'ledger' && (
        <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Akrmna Bank Ledger & Audit Trail</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={exportLedgerCsv}
                className="px-3 py-2 rounded-lg border border-[var(--ak-border)] text-xs flex items-center gap-1.5 cursor-pointer hover:border-[#C5A059]"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="ak-gold-btn px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print Statement
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="opacity-70 block mb-1">UIN Filter</label>
              <select
                value={ledgerUin}
                onChange={(e) => setLedgerUin(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] font-mono-num"
              >
                <option value={currentUser.uin}>My UIN ({currentUser.uin})</option>
                <option value="all">All UINs</option>
                {users.map((u) => (
                  <option key={u.uid} value={u.uin}>
                    {u.uin} · {u.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="opacity-70 block mb-1">Area Scope</label>
              <select
                value={ledgerScope}
                onChange={(e) => setLedgerScope(e.target.value as 'all' | AreaScope)}
                className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
              >
                <option value="all">All Scopes</option>
                <option value="District">District</option>
                <option value="City">City</option>
                <option value="Country">Country</option>
                <option value="Global">Global</option>
              </select>
            </div>
            <div>
              <label className="opacity-70 block mb-1">Year</label>
              <select
                value={ledgerYear}
                onChange={(e) => setLedgerYear(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
              >
                <option value="all">All Years</option>
                <option value="2026">2026</option>
                <option value="2025">2025</option>
              </select>
            </div>
            <div>
              <label className="opacity-70 block mb-1">Month</label>
              <select
                value={ledgerMonth}
                onChange={(e) => setLedgerMonth(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
              >
                <option value="all">All Months</option>
                {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => (
                  <option key={m} value={m}>
                    Month {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--ak-border)] text-xs uppercase opacity-65">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">From → To</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Fee</th>
                  <th className="py-2 pr-3">Scope</th>
                  <th className="py-2">Description</th>
                </tr>
              </thead>
              <tbody>
                {combinedAuditLedger.map((t) => (
                  <tr key={t.id} className="border-b border-[var(--ak-border)]/60">
                    <td className="py-2.5 pr-3 font-mono-num text-xs opacity-70">{new Date(t.createdAt).toLocaleDateString()}</td>
                    <td className="py-2.5 pr-3 font-medium">
                      <span>{t.type}</span>
                      {t.type === 'QaSubjectReward' && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-600/15 text-emerald-700 text-[10px] font-semibold">
                          Subject Participation
                        </span>
                      )}
                      {(t.type === 'QaContributionReward' || t.type === 'QaStudentCompletion') && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#C5A059]/20 text-[#96722D] text-[10px] font-semibold">
                          Researcher
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-mono-num text-xs">{t.fromUin} → {t.toUin}</td>
                    <td className="py-2.5 pr-3 font-mono-num font-bold">{t.amountKaram} K</td>
                    <td className="py-2.5 pr-3 font-mono-num text-xs opacity-70">{t.feeKaram} K</td>
                    <td className="py-2.5 pr-3 text-xs">{t.scope}</td>
                    <td className="py-2.5 text-xs opacity-85">{t.description}</td>
                  </tr>
                ))}
                {combinedAuditLedger.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center opacity-60">
                      No transactions match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'successors' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="ak-gold-container rounded-2xl p-5 space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#9C7A35]" /> Wealth Preservation & Inactivity Inheritance
            </h2>
            <p className="text-xs opacity-85">
              Designate trusted UIN successors and an inactivity threshold. If your account remains inactive beyond the threshold without biometric or sign-in confirmation, your Karam treasury distributes by percentage.
            </p>
            <div>
              <label className="text-xs font-semibold block mb-1">Account Inactivity Threshold (Days)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={30}
                  max={3650}
                  value={inactivityDays}
                  onChange={(e) => setInactivityDays(Number(e.target.value))}
                  className="w-32 px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num text-sm"
                />
                <button
                  type="button"
                  onClick={() => void updateCurrentUser({ inactivityDaysThreshold: inactivityDays }).then(() => showToast('Inactivity threshold updated.', 'success'))}
                  className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer"
                >
                  Save Threshold
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2">
              <input
                type="text"
                value={succUin}
                onChange={(e) => setSuccUin(e.target.value)}
                placeholder="Successor UIN"
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
              />
              <input
                type="number"
                min={1}
                max={100}
                value={succPct}
                onChange={(e) => setSuccPct(Number(e.target.value))}
                placeholder="% Share"
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
              />
              <button
                type="button"
                onClick={() => void handleAddSuccessor()}
                className="ak-gold-btn px-3 py-2 rounded-lg text-xs cursor-pointer"
              >
                Add Successor
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3">
            <h3 className="font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-[#C5A059]" /> Designated Successors
            </h3>
            {currentUser.wealthSuccessors.length === 0 ? (
              <p className="text-xs opacity-65">No wealth successors designated yet.</p>
            ) : (
              currentUser.wealthSuccessors.map((s) => (
                <div key={s.uin} className="flex items-center justify-between p-3 rounded-xl border border-[var(--ak-border)]">
                  <div>
                    <p className="font-semibold text-sm">{s.name}</p>
                    <p className="text-xs opacity-70 font-mono-num">{s.uin} · UID: {s.uid}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-num font-bold text-[#C5A059]">{s.percentage}%</span>
                    <button
                      type="button"
                      onClick={() =>
                        void updateCurrentUser({
                          wealthSuccessors: currentUser.wealthSuccessors.filter((x) => x.uin !== s.uin),
                        })
                      }
                      className="text-red-500 text-xs underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
