import React, { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  Coins,
  ExternalLink,
  FolderKanban,
  Lock,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TrendingUp,
  Users,
  Vote,
  Wrench,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getAssociationBin, useAkrmna } from '../context/AkrmnaContext';
import { SectionGuideButton } from '../components/SectionGuideButton';
import { authFetch } from '../lib/firebase';
import { runLocalInternalPatentScan } from '../lib/qaCalculations';
import { UserBadge } from '../components/UserBadge';
import { MediaAttachmentFields, MediaBlock, sanitizeHttpUrl } from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';
import { buildEditLogEntry, buildSnapshot, normalizeRestoredSteps } from '../lib/editHistory';
import { PostShareBookmarkActions } from '../components/PostShareBookmarkActions';
import { DecisionLedgerPanel } from '../components/DecisionLedgerPanel';
import type {
  Association,
  AssociationBinPermission,
  AssociationProfitDistribution,
  AssociationProfitDistributionEntry,
  MediaAttachment,
  PatentAnalysis,
  StepGuideItem,
} from '../types/akrmna';

interface GuideShoppingLinkDraft {
  id: string;
  label: string;
  url: string;
}

interface GuideStepDraft {
  id: string;
  title: string;
  text: string;
  estimatedCost: number;
  showMedia: boolean;
  media: MediaAttachment;
  shoppingLinks: GuideShoppingLinkDraft[];
}

interface ProjectGuideBuilderDraft {
  open: boolean;
  targetFnId: string;
  fnName: string;
  guideTitle: string;
  showGuideMedia: boolean;
  guideMedia: MediaAttachment;
  steps: GuideStepDraft[];
}

const createEmptyStepDraft = (): GuideStepDraft => ({
  id: `gst-draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  title: '',
  text: '',
  estimatedCost: 25,
  showMedia: false,
  media: {},
  shoppingLinks: [],
});

const createEmptyBuilderDraft = (): ProjectGuideBuilderDraft => ({
  open: false,
  targetFnId: 'new',
  fnName: '',
  guideTitle: '',
  showGuideMedia: false,
  guideMedia: {},
  steps: [createEmptyStepDraft()],
});

export const AssociationsView: React.FC = () => {
  const {
    currentUser,
    isAdminUser,
    requireAuth,
    users,
    associations,
    setAssociations,
    physicalProducts,
    qaEntries,
    qaInventions,
    marketplaceListings,
    payKaram,
    addOrUpdateMapPin,
    submitReport,
    showToast,
    syncRecordToFirestore,
    globalSearch,
  } = useAkrmna();

  const [selectedId, setSelectedId] = useState<string>(associations[0]?.id || '');
  const [viewMode, setViewMode] = useState<'associations' | 'investments'>('associations');
  const [showCreateAssoc, setShowCreateAssoc] = useState(false);
  const [newAssocName, setNewAssocName] = useState('');
  const [newAssocCat, setNewAssocCat] = useState<Association['entityCategory']>('Work');
  const [travelPhone, setTravelPhone] = useState('');
  const [travelEmail, setTravelEmail] = useState('');
  const [travelAddress, setTravelAddress] = useState('');
  const [travelWebsite, setTravelWebsite] = useState('');
  const [travelServices, setTravelServices] = useState('');
  const [travelRegions, setTravelRegions] = useState('');
  const [travelLicenseRef, setTravelLicenseRef] = useState('');

  // Create Project / Function / Multi-Step Guide / Investment / Expense states
  const [showNewProj, setShowNewProj] = useState(false);
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [newProjMedia, setNewProjMedia] = useState<MediaAttachment>({});
  const [guideBuilders, setGuideBuilders] = useState<Record<string, ProjectGuideBuilderDraft>>({});
  const [newInvInputs, setNewInvInputs] = useState<Record<string, { goal: number; sharePct: number; videoUrl: string; studyUrl: string }>>({});
  const [assocExpenseTitle, setAssocExpenseTitle] = useState('');
  const [assocExpenseCost, setAssocExpenseCost] = useState(50);
  const [assocExpenseProjectId, setAssocExpenseProjectId] = useState('');

  // Profit Allocation & BIN Distribution state
  const [showProfitDialog, setShowProfitDialog] = useState(false);
  const [distProjectId, setDistProjectId] = useState<string>('all');
  const [allocatedIncomeKaram, setAllocatedIncomeKaram] = useState<number>(0);
  const [distProjectCostKaram, setDistProjectCostKaram] = useState<number>(0);
  const [distInvestorsPct, setDistInvestorsPct] = useState<number>(30);
  const [distSustainabilityPct, setDistSustainabilityPct] = useState<number>(10);
  const [distLinkedProductId, setDistLinkedProductId] = useState<string>('');
  const [distPatentInfo, setDistPatentInfo] = useState<PatentAnalysis | null>(null);
  const [distCheckingPatent, setDistCheckingPatent] = useState(false);

  // Investment & chat inputs
  const [investAmount, setInvestAmount] = useState(100);
  const [scopeChatMsg, setScopeChatMsg] = useState('');
  const [scopeChatMedia, setScopeChatMedia] = useState<MediaAttachment>({});
  const [showScopeChatMedia, setShowScopeChatMedia] = useState(false);
  const [execLogInput, setExecLogInput] = useState<Record<string, string>>({});
  const [execLogMedia, setExecLogMedia] = useState<Record<string, MediaAttachment>>({});
  const [showExecMedia, setShowExecMedia] = useState<Record<string, boolean>>({});
  const [guideCommentInput, setGuideCommentInput] = useState<Record<string, string>>({});
  const [guideCommentMedia, setGuideCommentMedia] = useState<Record<string, MediaAttachment>>({});
  const [showGuideCommentMedia, setShowGuideCommentMedia] = useState<Record<string, boolean>>({});
  const [invGroupChat, setInvGroupChat] = useState<Record<string, string>>({});
  const [invGroupChatMedia, setInvGroupChatMedia] = useState<Record<string, MediaAttachment>>({});
  const [showInvGroupMedia, setShowInvGroupMedia] = useState<Record<string, boolean>>({});
  const [invPrivateChat, setInvPrivateChat] = useState<Record<string, string>>({});
  const [invPrivateChatMedia, setInvPrivateChatMedia] = useState<Record<string, MediaAttachment>>({});
  const [showInvPrivateMedia, setShowInvPrivateMedia] = useState<Record<string, boolean>>({});

  const filteredAssociations = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return associations;
    return associations.filter((a) =>
      `${a.name} ${a.entityCategory} ${a.leaderName} ${a.leaderUin} ${a.city} ${a.country} ${a.projects.map((p) => `${p.title} ${p.description}`).join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [associations, globalSearch]);

  const selected = useMemo(
    () =>
      filteredAssociations.find((a) => a.id === selectedId) ||
      filteredAssociations[0] ||
      associations.find((a) => a.id === selectedId) ||
      associations[0],
    [filteredAssociations, associations, selectedId]
  );

  const updateSelectedAssoc = (updater: (assoc: Association) => Association) => {
    if (!selected) return;
    const updated = updater(selected);
    setAssociations((prev) => prev.map((a) => (a.id === selected.id ? updated : a)));
    void syncRecordToFirestore('association', updated.id, updated.name, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
  };

  const getBuilder = (projId: string): ProjectGuideBuilderDraft => guideBuilders[projId] || createEmptyBuilderDraft();
  const patchBuilder = (projId: string, updater: (draft: ProjectGuideBuilderDraft) => ProjectGuideBuilderDraft) => {
    setGuideBuilders((prev) => ({
      ...prev,
      [projId]: updater(prev[projId] || createEmptyBuilderDraft()),
    }));
  };

  const handleCreateAssociation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('create an Association')) return;
    if (!newAssocName.trim()) return;
    const id = `assoc-${Date.now()}`;
    const lat = 21.56 + (Math.random() - 0.5) * 0.05;
    const lng = 39.18 + (Math.random() - 0.5) * 0.05;
    const nowIso = new Date().toISOString();
    const binCode = `BIN-${101 + associations.length}`;
    const created: Association = {
      id,
      bin: binCode,
      name: newAssocName.trim(),
      entityCategory: newAssocCat,
      ...(newAssocCat === 'Travel Agency'
        ? {
            travelAgencyInfo: {
              contactPhone: travelPhone.trim(),
              contactEmail: travelEmail.trim() || currentUser.email || '',
              officeAddress: travelAddress.trim() || `${currentUser.district}, ${currentUser.city}, ${currentUser.country}`,
              websiteOrLink: travelWebsite.trim() || undefined,
              servicesOffered: travelServices.trim() || 'Flight booking, hotels, visas, ground transfers & itinerary planning',
              operatingRegions: travelRegions.trim() || `${currentUser.country} & International`,
              licenseRef: travelLicenseRef.trim() || undefined,
            },
          }
        : {}),
      country: currentUser.country,
      city: currentUser.city,
      district: currentUser.district,
      lat,
      lng,
      creatorUid: currentUser.uid,
      creatorUin: currentUser.uin,
      creatorName: currentUser.displayName,
      leaderUid: currentUser.uid,
      leaderUin: currentUser.uin,
      leaderName: currentUser.displayName,
      memberUids: [currentUser.uid],
      pendingRequestUids: [],
      leaderVotes: { [currentUser.uid]: currentUser.uid },
      binPermissions: [
        {
          uid: currentUser.uid,
          uin: currentUser.uin,
          name: currentUser.displayName,
          canPurchase: true,
          canSell: true,
          grantedByUid: currentUser.uid,
          grantedByName: currentUser.displayName,
          updatedAt: nowIso,
        },
      ],
      memberStaffRoles: { [currentUser.uid]: 'Leader' },
      profitDistributions: [],
      areaScopes: [
        {
          scopeName: `${currentUser.district} Hub`,
          country: currentUser.country,
          city: currentUser.city,
          district: currentUser.district,
          scopeLeaderUid: currentUser.uid,
          scopeLeaderName: currentUser.displayName,
        },
      ],
      scopeChat: [],
      projects: [],
      totalIncomeKaram: 0,
      totalSpendingKaram: 0,
      isMock: false,
    };
    setAssociations((prev) => [created, ...prev]);
    setSelectedId(id);
    await syncRecordToFirestore('association', created.id, created.name, created, false, currentUser.uid);
    await addOrUpdateMapPin({
      id: `pin-${id}`,
      ownerUid: currentUser.uid,
      ownerUin: currentUser.uin,
      ownerName: currentUser.displayName,
      ownerAvatar: currentUser.avatarUrl,
      kind: 'entity',
      category: 'Business',
      title: created.name,
      description: `${created.entityCategory} Association Entity (${binCode}) in ${created.city}`,
      lat,
      lng,
      scope: 'City',
      country: created.country,
      city: created.city,
      district: created.district,
      expiresAt: new Date(Date.now() + 365 * 86400000).toISOString(),
      createdAt: nowIso,
      isMock: false,
      linkedEntityId: id,
    });
    setNewAssocName('');
    setTravelPhone('');
    setTravelEmail('');
    setTravelAddress('');
    setTravelWebsite('');
    setTravelServices('');
    setTravelRegions('');
    setTravelLicenseRef('');
    setShowCreateAssoc(false);
    showToast(`Created Association "${created.name}" (${binCode}) & pinned as Entity on Front Map.`, 'success');
  };

  const handleVoteLeader = (candidateUid: string) => {
    if (!selected || !requireAuth('vote for an Association leader')) return;
    updateSelectedAssoc((a) => {
      const nextVotes = { ...a.leaderVotes, [currentUser.uid]: candidateUid };
      const counts: Record<string, number> = {};
      Object.values(nextVotes).forEach((c) => {
        counts[c] = (counts[c] || 0) + 1;
      });
      const topUid = Object.entries(counts).sort((x, y) => y[1] - x[1])[0]?.[0] || a.leaderUid;
      const topUser = users.find((u) => u.uid === topUid);
      return {
        ...a,
        leaderVotes: nextVotes,
        leaderUid: topUid,
        leaderUin: topUser?.uin || a.leaderUin,
        leaderName: topUser?.displayName || a.leaderName,
      };
    });
    showToast('Updated your 1 changeable Association CEO/Leader vote.', 'success');
  };

  const selectedCreatorUid = selected ? selected.creatorUid || selected.leaderUid : '';
  const canManageAssocBin = Boolean(
    selected &&
      (currentUser.uid === selectedCreatorUid ||
        currentUser.uid === selected.leaderUid ||
        isAdminUser)
  );

  const getStaffRole = (assoc: Association, uid: string): 'Leader' | 'Employee' => {
    const explicit = assoc.memberStaffRoles?.[uid];
    if (explicit === 'Leader' || explicit === 'Employee') return explicit;
    if (
      uid === assoc.creatorUid ||
      uid === assoc.leaderUid ||
      assoc.areaScopes.some((s) => s.scopeLeaderUid === uid)
    ) {
      return 'Leader';
    }
    return 'Employee';
  };

  const handleToggleBinPermission = (uid: string, field: 'canPurchase' | 'canSell') => {
    if (!selected || !canManageAssocBin) {
      showToast('Only the Association Creator or Elected CEO can grant or remove BIN authorization.', 'error');
      return;
    }
    const targetUser = users.find((u) => u.uid === uid);
    updateSelectedAssoc((a) => {
      const existingList = a.binPermissions || [];
      const cur = existingList.find((p) => p.uid === uid);
      const nextCanPurchase = field === 'canPurchase' ? !(cur?.canPurchase ?? false) : Boolean(cur?.canPurchase);
      const nextCanSell = field === 'canSell' ? !(cur?.canSell ?? false) : Boolean(cur?.canSell);
      const filtered = existingList.filter((p) => p.uid !== uid);
      const updatedEntry: AssociationBinPermission | null =
        nextCanPurchase || nextCanSell
          ? {
              uid,
              uin: targetUser?.uin || uid,
              name: targetUser?.displayName || uid,
              canPurchase: nextCanPurchase,
              canSell: nextCanSell,
              grantedByUid: currentUser.uid,
              grantedByName: currentUser.displayName,
              updatedAt: new Date().toISOString(),
            }
          : null;
      return {
        ...a,
        binPermissions: updatedEntry ? [...filtered, updatedEntry] : filtered,
      };
    });
    showToast(`Updated BIN ${field === 'canPurchase' ? 'Purchase' : 'Sell'} authorization.`, 'success');
  };

  const handleSetMemberStaffRole = (uid: string, role: 'Leader' | 'Employee') => {
    if (!selected || !canManageAssocBin) {
      showToast('Only the Creator or Elected CEO can change Leader / Employee status.', 'error');
      return;
    }
    updateSelectedAssoc((a) => ({
      ...a,
      memberStaffRoles: {
        ...(a.memberStaffRoles || {}),
        [uid]: role,
      },
    }));
    showToast(`Assigned ${role} role (${role === 'Leader' ? '2x' : '1x'} profit share weight).`, 'success');
  };

  const runAssociationPatentCheck = async (targetTitle: string, targetDescription: string) => {
    if (!selected) return;
    setDistCheckingPatent(true);
    try {
      const platformPatents = [
        ...physicalProducts
          .filter((p) => p.patentInfo?.isPatented)
          .map((p) => ({
            title: p.title,
            description: p.description,
            patentOwnerName: p.patentInfo?.patentOwnerName || p.engineerName,
            patentOwnerUid: p.patentInfo?.patentOwnerUid || p.engineerUid,
            patentOwnerUin: p.patentInfo?.patentOwnerUin || p.engineerUin,
            patentNumberOrRef: p.patentInfo?.patentNumberOrRef || p.id,
            isPatented: true,
          })),
        ...qaEntries
          .filter((q) => q.patentInfo?.isPatented)
          .map((q) => ({
            title: q.name,
            description: q.usageSummary,
            patentOwnerName: q.patentInfo?.patentOwnerName || q.authorName,
            patentOwnerUid: q.patentInfo?.patentOwnerUid || q.authorUid,
            patentOwnerUin: q.patentInfo?.patentOwnerUin || q.authorUin,
            patentNumberOrRef: q.patentInfo?.patentNumberOrRef || q.sourceNumber,
            isPatented: true,
          })),
        ...qaInventions
          .filter((inv) => !inv.isConfidential)
          .map((inv) => ({
            title: inv.title,
            description: inv.technicalSummary,
            patentOwnerName: inv.inventorName,
            patentOwnerUid: inv.inventorUid,
            patentOwnerUin: inv.inventorUin,
            patentNumberOrRef: inv.filingOrGrantNumber || inv.id,
            isPatented: true,
          })),
        ...marketplaceListings
          .filter((l) => l.patentInfo?.isPatented)
          .map((l) => ({
            title: l.title,
            description: l.description,
            patentOwnerName: l.patentInfo?.patentOwnerName || l.ownerName,
            patentOwnerUid: l.patentInfo?.patentOwnerUid || l.ownerUid,
            patentOwnerUin: l.patentInfo?.patentOwnerUin || l.ownerUin,
            patentNumberOrRef: l.patentInfo?.patentNumberOrRef || l.id,
            isPatented: true,
          })),
      ];
      const fallbackScan = () => {
        const scan = runLocalInternalPatentScan({
          title: targetTitle,
          summary: targetDescription,
          authorName: selected.name,
          platformPatents: platformPatents.map((p) => ({
            title: p.title,
            description: p.description,
            patentOwnerName: p.patentOwnerName,
            patentOwnerUid: p.patentOwnerUid,
            patentOwnerUin: p.patentOwnerUin,
            patentNumberOrRef: p.patentNumberOrRef,
          })),
          mode: 'marketplace',
        });
        return {
          isPatented: scan.isPatented,
          patentStatusLabel: scan.patentStatusLabel,
          patentOwnerName: scan.patentOwnerName,
          patentOwnerUid: scan.patentOwnerUid,
          patentOwnerUin: scan.patentOwnerUin,
          patentNumberOrRef: scan.patentNumberOrRef,
          patentSummary: scan.patentSummary,
          royaltySharePct: scan.royaltySharePct,
          patentSource: scan.patentSource,
          checkedAt: scan.checkedAt,
        } satisfies PatentAnalysis;
      };

      let resultPatent: PatentAnalysis;
      try {
        const res = await authFetch('/api/marketplace/patent-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: targetTitle,
            description: targetDescription,
            category: selected.entityCategory,
            listingType: 'AssociationProject',
            sellerUid: selected.leaderUid,
            sellerName: selected.name,
            platformPatents,
          }),
        });
        const data = (await res.json()) as { patentInfo?: PatentAnalysis; error?: string };
        resultPatent = res.ok && data.patentInfo ? data.patentInfo : fallbackScan();
      } catch {
        resultPatent = fallbackScan();
      }
      setDistPatentInfo(resultPatent);
      showToast(`Automated internal check complete: ${resultPatent.patentStatusLabel}`, 'info');
    } finally {
      setDistCheckingPatent(false);
    }
  };

  const openProfitAllocationModal = () => {
    if (!selected) return;
    const totalBinCost = selected.projects.reduce((s, p) => s + Number(p.binSpentCostKaram || 0), 0);
    setDistProjectId('all');
    setAllocatedIncomeKaram(Number(selected.totalIncomeKaram || 0));
    setDistProjectCostKaram(Number(totalBinCost.toFixed(2)));
    setDistInvestorsPct(selected.projects.find((p) => p.investmentRequest)?.investmentRequest?.investorsSharePct ?? 30);
    setDistSustainabilityPct(10);
    setDistLinkedProductId('');
    setDistPatentInfo(null);
    setShowProfitDialog(true);
  };

  const profitAllocationPreview = useMemo(() => {
    if (!selected) {
      return {
        grossIncome: 0,
        projectCostRecovered: 0,
        distributableAfterCost: 0,
        patentRoyaltyKaram: 0,
        patentOwnerName: '',
        patentOwnerUin: '',
        patentOwnerUid: '',
        isSelfOwnedPatent: false,
        netProfitAfterPatent: 0,
        investorsPct: 0,
        investorsPool: 0,
        sustainabilityPct: 0,
        sustainabilityPool: 0,
        staffPool: 0,
        investorEntries: [] as AssociationProfitDistributionEntry[],
        staffEntries: [] as AssociationProfitDistributionEntry[],
        totalInvestedPool: 0,
        pctSumValid: true,
      };
    }
    const grossIncome = Math.max(0, Number(allocatedIncomeKaram || 0));
    const projectCostRecovered = Math.min(grossIncome, Math.max(0, Number(distProjectCostKaram || 0)));
    const distributableAfterCost = Math.max(0, Number((grossIncome - projectCostRecovered).toFixed(2)));

    const isSelfOwnedPatent = Boolean(
      distPatentInfo?.isPatented &&
        (distPatentInfo.patentOwnerUid === currentUser.uid ||
          distPatentInfo.patentOwnerUid === selected.leaderUid ||
          distPatentInfo.patentOwnerUid === selectedCreatorUid ||
          (distPatentInfo.patentOwnerUin && distPatentInfo.patentOwnerUin === selected.leaderUin))
    );
    const hasExternalPatentRoyalty = Boolean(distPatentInfo?.isPatented && !isSelfOwnedPatent);
    const royaltyPct = hasExternalPatentRoyalty ? Math.max(0, Math.min(100, distPatentInfo?.royaltySharePct ?? 20)) : 0;
    const patentRoyaltyKaram = hasExternalPatentRoyalty
      ? Number(((distributableAfterCost * royaltyPct) / 100).toFixed(2))
      : 0;
    const netProfitAfterPatent = Math.max(0, Number((distributableAfterCost - patentRoyaltyKaram).toFixed(2)));

    const investorsPct = Math.max(0, Math.min(100, Number(distInvestorsPct || 0)));
    const sustainabilityPct = Math.max(0, Math.min(100 - investorsPct, Number(distSustainabilityPct || 0)));
    const pctSumValid = Number(distInvestorsPct || 0) + Number(distSustainabilityPct || 0) <= 100;

    const investorsPool = Number(((netProfitAfterPatent * investorsPct) / 100).toFixed(2));
    const sustainabilityPool = Number(((netProfitAfterPatent * sustainabilityPct) / 100).toFixed(2));
    const staffPool = Math.max(0, Number((netProfitAfterPatent - investorsPool - sustainabilityPool).toFixed(2)));

    // 2. Investors Pool auto-calculated from recorded investments proportional to investment pool share
    const relevantProjects =
      distProjectId === 'all'
        ? selected.projects
        : selected.projects.filter((p) => p.id === distProjectId);
    const invMap: Record<string, { uid: string; uin: string; name: string; amount: number }> = {};
    relevantProjects.forEach((p) => {
      (p.investmentRequest?.investors || []).forEach((inv) => {
        if (!invMap[inv.uid]) {
          invMap[inv.uid] = { uid: inv.uid, uin: inv.uin, name: inv.name, amount: 0 };
        }
        invMap[inv.uid].amount += Number(inv.amountKaram || 0);
      });
    });
    const invList = Object.values(invMap);
    const totalInvestedPool = invList.reduce((s, x) => s + x.amount, 0);
    const investorEntries: AssociationProfitDistributionEntry[] =
      totalInvestedPool > 0 && investorsPool > 0
        ? invList.map((inv) => {
            const shareRatio = inv.amount / totalInvestedPool;
            return {
              recipientUid: inv.uid,
              recipientUin: inv.uin,
              recipientName: inv.name,
              bucket: 'Investor',
              shareLabel: `${(shareRatio * 100).toFixed(1)}% of ${totalInvestedPool} K pool`,
              amountKaram: Number((investorsPool * shareRatio).toFixed(2)),
            };
          })
        : [];

    // 4. Remainder to Staff: Leaders get 2x what Employees get
    const effectiveStaffPool =
      totalInvestedPool === 0 && investorsPool > 0
        ? Number((staffPool + investorsPool).toFixed(2))
        : staffPool;
    const weights = selected.memberUids.map((uid) => {
      const u = users.find((x) => x.uid === uid);
      const role = getStaffRole(selected, uid);
      return {
        uid,
        uin: u?.uin || uid,
        name: u?.displayName || uid,
        role,
        weight: role === 'Leader' ? 2 : 1,
      };
    });
    const totalWeight = weights.reduce((s, w) => s + w.weight, 0) || 1;
    const staffEntries: AssociationProfitDistributionEntry[] = weights.map((w) => ({
      recipientUid: w.uid,
      recipientUin: w.uin,
      recipientName: w.name,
      bucket: w.role === 'Leader' ? 'StaffLeader' : 'StaffEmployee',
      shareLabel: w.role === 'Leader' ? 'Leader (2x)' : 'Employee (1x)',
      amountKaram: Number(((effectiveStaffPool * w.weight) / totalWeight).toFixed(2)),
    }));

    return {
      grossIncome,
      projectCostRecovered,
      distributableAfterCost,
      patentRoyaltyKaram,
      patentOwnerName: distPatentInfo?.patentOwnerName || '',
      patentOwnerUin: distPatentInfo?.patentOwnerUin || '',
      patentOwnerUid: distPatentInfo?.patentOwnerUid || '',
      isSelfOwnedPatent,
      netProfitAfterPatent,
      investorsPct,
      investorsPool,
      sustainabilityPct,
      sustainabilityPool,
      staffPool: effectiveStaffPool,
      investorEntries,
      staffEntries,
      totalInvestedPool,
      pctSumValid,
    };
  }, [
    selected,
    selectedCreatorUid,
    currentUser.uid,
    users,
    distProjectId,
    allocatedIncomeKaram,
    distProjectCostKaram,
    distInvestorsPct,
    distSustainabilityPct,
    distPatentInfo,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDistributeProfits = async () => {
    if (!selected || !canManageAssocBin) {
      showToast('Only the Association Creator or Elected CEO can execute profit distributions.', 'error');
      return;
    }
    if (!profitAllocationPreview.pctSumValid) {
      showToast('Investor % + Sustainability % cannot exceed 100%.', 'error');
      return;
    }

    const binCode = getAssociationBin(selected);
    const projTitle =
      distProjectId === 'all'
        ? undefined
        : selected.projects.find((p) => p.id === distProjectId)?.title;

    const patentEntries: AssociationProfitDistributionEntry[] = [];
    if (profitAllocationPreview.patentRoyaltyKaram > 0 && profitAllocationPreview.patentOwnerName) {
      const royaltyUin = profitAllocationPreview.patentOwnerUin || 'AKRMNA-PATENT-ESCROW';
      const royaltyOk = await payKaram({
        toUin: royaltyUin,
        toName: profitAllocationPreview.patentOwnerName,
        amountKaram: profitAllocationPreview.patentRoyaltyKaram,
        type: 'PatentRoyalty',
        description: `${selected.name} (${binCode}) Patent Royalty (20% Net Profit): ${projTitle || selected.name} (${distPatentInfo?.patentNumberOrRef || 'Patent'})`,
        scope: 'City',
      });
      if (!royaltyOk) return;
      patentEntries.push({
        recipientUid: profitAllocationPreview.patentOwnerUid || royaltyUin,
        recipientUin: royaltyUin,
        recipientName: profitAllocationPreview.patentOwnerName,
        bucket: 'PatentRoyalty',
        shareLabel: `20% Net Profit Patent Royalty (${distPatentInfo?.patentNumberOrRef || 'Verified Patent'})`,
        amountKaram: profitAllocationPreview.patentRoyaltyKaram,
      });
    }

    const allRecipients = [
      ...profitAllocationPreview.investorEntries,
      ...profitAllocationPreview.staffEntries,
    ].filter((e) => e.amountKaram > 0);

    for (const entry of allRecipients) {
      if (entry.recipientUin === currentUser.uin) continue;
      const ok = await payKaram({
        toUin: entry.recipientUin,
        toName: entry.recipientName,
        amountKaram: entry.amountKaram,
        type: 'BatchPay',
        description: `${selected.name} (${binCode}) Profit: ${entry.bucket} · ${entry.shareLabel}`,
        scope: 'City',
      });
      if (!ok) return;
    }

    const distRecord: AssociationProfitDistribution = {
      id: `dist-${Date.now()}`,
      projectId: distProjectId === 'all' ? undefined : distProjectId,
      projectTitle: projTitle,
      totalIncomeAllocatedKaram: profitAllocationPreview.grossIncome,
      projectCostKaram: profitAllocationPreview.projectCostRecovered,
      patentRoyaltyKaram: profitAllocationPreview.patentRoyaltyKaram > 0 ? profitAllocationPreview.patentRoyaltyKaram : undefined,
      patentOwnerName: profitAllocationPreview.patentRoyaltyKaram > 0 ? profitAllocationPreview.patentOwnerName : undefined,
      patentOwnerUin: profitAllocationPreview.patentRoyaltyKaram > 0 ? (profitAllocationPreview.patentOwnerUin || 'AKRMNA-PATENT-ESCROW') : undefined,
      investorsAllocationPct: profitAllocationPreview.investorsPct,
      investorsPoolKaram: profitAllocationPreview.investorsPool,
      developmentSustainabilityPct: profitAllocationPreview.sustainabilityPct,
      developmentSustainabilityKaram: profitAllocationPreview.sustainabilityPool,
      staffRemainderKaram: profitAllocationPreview.staffPool,
      entries: [...patentEntries, ...allRecipients],
      executedByUid: currentUser.uid,
      executedByName: currentUser.displayName,
      executedAt: new Date().toISOString(),
    };

    updateSelectedAssoc((a) => ({
      ...a,
      profitDistributions: [distRecord, ...(a.profitDistributions || [])],
    }));

    setShowProfitDialog(false);
    showToast(
      `Executed ${binCode} Profit Distribution (Cost ${profitAllocationPreview.projectCostRecovered} K${
        profitAllocationPreview.patentRoyaltyKaram > 0 ? `, Patent 20% ${profitAllocationPreview.patentRoyaltyKaram} K` : ''
      }, Investors ${profitAllocationPreview.investorsPool} K, Dev ${profitAllocationPreview.sustainabilityPool} K, Staff ${profitAllocationPreview.staffPool} K).`,
      'success'
    );
  };

  const handleInvest = async (projectId: string) => {
    if (!selected) return;
    const proj = selected.projects.find((p) => p.id === projectId);
    const inv = proj?.investmentRequest;
    if (!proj || !inv || inv.closed) return;

    const remaining = Math.max(0, inv.goalKaram - inv.raisedKaram);
    const actualAmount = Math.min(remaining, Number(investAmount));
    if (actualAmount <= 0) {
      showToast('Investment goal already reached.', 'info');
      return;
    }

    const ok = await payKaram({
      toUin: selected.leaderUin,
      toName: selected.name,
      amountKaram: actualAmount,
      type: 'Investment',
      description: `Investment in ${proj.title}`,
      scope: 'City',
    });
    if (!ok) return;

    const newRaised = inv.raisedKaram + actualAmount;
    const nowClosed = newRaised >= inv.goalKaram;

    updateSelectedAssoc((a) => ({
      ...a,
      totalIncomeKaram: a.totalIncomeKaram + actualAmount,
      projects: a.projects.map((p) =>
        p.id !== projectId || !p.investmentRequest
          ? p
          : {
              ...p,
              investmentRequest: {
                ...p.investmentRequest,
                raisedKaram: newRaised,
                closed: nowClosed,
                investors: [
                  ...p.investmentRequest.investors,
                  {
                    uid: currentUser.uid,
                    uin: currentUser.uin,
                    name: currentUser.displayName,
                    amountKaram: actualAmount,
                    date: new Date().toISOString().slice(0, 10),
                  },
                ],
              },
            }
      ),
    }));
    if (nowClosed) {
      showToast(`Goal ${inv.goalKaram} K reached! Investment request automatically closed.`, 'success');
    }
  };

  const handleVoteGuide = (projectId: string, fnId: string, guideId: string, like: boolean) => {
    if (!selected || !requireAuth('vote on an Association guide')) return;
    updateSelectedAssoc((a) => ({
      ...a,
      projects: a.projects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              functions: p.functions.map((f) =>
                f.id !== fnId
                  ? f
                  : {
                      ...f,
                      guides: f.guides.map((g) => {
                        if (g.id !== guideId) return g;
                        const likes = like
                          ? Array.from(new Set([...g.likes, currentUser.uid]))
                          : g.likes.filter((u) => u !== currentUser.uid);
                        const dislikes = !like
                          ? Array.from(new Set([...g.dislikes, currentUser.uid]))
                          : g.dislikes.filter((u) => u !== currentUser.uid);
                        return { ...g, likes, dislikes };
                      }),
                    }
              ),
            }
      ),
    }));
  };

  const handleAddExecutionLog = (projectId: string, fnId: string, guideId: string, completed: boolean) => {
    if (!requireAuth('log guide execution progress')) return;
    const text = (execLogInput[guideId] || '').trim();
    const em = execLogMedia[guideId];
    const hasM = Boolean(em && (em.videoUrl || em.imageUrl || em.documentUrl || em.linkUrl));
    if ((!text && !hasM) || !selected) return;
    updateSelectedAssoc((a) => ({
      ...a,
      projects: a.projects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              functions: p.functions.map((f) =>
                f.id !== fnId
                  ? f
                  : {
                      ...f,
                      guides: f.guides.map((g) =>
                        g.id !== guideId
                          ? g
                          : {
                              ...g,
                              status: completed ? 'Completed' : g.status,
                              executionLogs: [
                                ...g.executionLogs,
                                {
                                  id: `ex-${Date.now()}`,
                                  authorUid: currentUser.uid,
                                  authorName: currentUser.displayName,
                                  text: text || 'Media execution update',
                                  media: hasM ? em : undefined,
                                  editLog: [],
                                  completed,
                                  timestamp: new Date().toISOString(),
                                },
                              ],
                            }
                      ),
                    }
              ),
            }
      ),
    }));
    setExecLogInput((prev) => ({ ...prev, [guideId]: '' }));
    setExecLogMedia((prev) => ({ ...prev, [guideId]: {} }));
    setShowExecMedia((prev) => ({ ...prev, [guideId]: false }));
    showToast('Execution log updated.', 'success');
  };

  const allInvestments = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return associations.flatMap((a) =>
      a.projects
        .filter((p) => Boolean(p.investmentRequest))
        .filter((p) => {
          if (!q) return true;
          return `${a.name} ${a.entityCategory} ${a.leaderName} ${a.city} ${p.title} ${p.description}`
            .toLowerCase()
            .includes(q);
        })
        .map((p) => ({ assoc: a, proj: p, inv: p.investmentRequest! }))
    );
  }, [associations, globalSearch]);

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ak-border)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest opacity-60">Entities · Scope Leaders · Projects · Auto-Closing Investments</p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">Associations & Investments</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setViewMode('associations')}
            className={`px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${
              viewMode === 'associations' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
            }`}
          >
            Associations & Projects
          </button>
          <button
            type="button"
            onClick={() => setViewMode('investments')}
            className={`px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${
              viewMode === 'investments' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
            }`}
          >
            All Investment Requests ({allInvestments.length})
          </button>
          {viewMode === 'associations' && (
            <>
              <select
                value={selected?.id || ''}
                onChange={(e) => setSelectedId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] text-sm font-medium"
              >
                {(filteredAssociations.length > 0 ? filteredAssociations : associations).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.entityCategory})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowCreateAssoc((s) => !s)}
                className="ak-gold-btn px-3 py-2 rounded-lg text-xs flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> New Association
              </button>
            </>
          )}
          <SectionGuideButton section="associations" />
        </div>
      </div>

      {viewMode === 'investments' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {allInvestments.map(({ assoc, proj, inv }) => {
            const pct = Math.min(100, Math.round((inv.raisedKaram / Math.max(1, inv.goalKaram)) * 100));
            return (
              <div key={inv.id} className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#C5A059]">{assoc.name}</span>
                    <h3 className="text-lg font-bold">{proj.title}</h3>
                    <p className="text-xs opacity-75">{proj.description}</p>
                  </div>
                  <span className="font-mono-num text-xs font-bold ak-gold-container px-2.5 py-1 rounded">
                    {inv.investorsSharePct}% Profit Share
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono-num">
                  <span>{inv.raisedKaram} / {inv.goalKaram} Karam ({pct}%)</span>
                  <span>{inv.closed ? 'Closed (Goal Reached)' : 'Open for Investment'}</span>
                </div>
                <div className="h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div className="h-full bg-[#C5A059]" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex flex-wrap gap-3 text-xs">
                  {sanitizeHttpUrl(inv.videoUrl) && (
                    <a href={sanitizeHttpUrl(inv.videoUrl)} target="_blank" rel="noopener noreferrer" className="underline text-[#C5A059] font-semibold">
                      Watch Pitch Video
                    </a>
                  )}
                  {sanitizeHttpUrl(inv.financialStudyUrl) && (
                    <a href={sanitizeHttpUrl(inv.financialStudyUrl)} target="_blank" rel="noopener noreferrer" className="underline text-[#C5A059] font-semibold">
                      Open Financial Study
                    </a>
                  )}
                </div>
                <div className="pt-2 border-t border-[var(--ak-border)] flex items-center justify-between">
                  <UserBadge uid={assoc.leaderUid} name={assoc.leaderName} uin={assoc.leaderUin} compact />
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(assoc.id);
                      setViewMode('associations');
                    }}
                    className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                  >
                    Open Project & Invest
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreateAssoc && (
        <form onSubmit={handleCreateAssociation} className="ak-gold-container rounded-2xl p-5 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs font-semibold block mb-1">Association Name (Pinned as Peace Entity)</label>
            <input
              type="text"
              required
              value={newAssocName}
              onChange={(e) => setNewAssocName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Department Category</label>
            <select
              value={newAssocCat}
              onChange={(e) => setNewAssocCat(e.target.value as Association['entityCategory'])}
              className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-sm"
            >
              <option value="Work">Work</option>
              <option value="Govern">Govern</option>
              <option value="Educate">Educate</option>
              <option value="Social">Social</option>
              <option value="Travel Agency">Travel Agency</option>
            </select>
          </div>
          {newAssocCat === 'Travel Agency' && (
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-[#C5A059]/40">
              <input
                type="text"
                required
                value={travelPhone}
                onChange={(e) => setTravelPhone(e.target.value)}
                placeholder="Agency Contact Phone *"
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
              />
              <input
                type="email"
                value={travelEmail}
                onChange={(e) => setTravelEmail(e.target.value)}
                placeholder="Agency Contact Email"
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
              />
              <input
                type="text"
                value={travelAddress}
                onChange={(e) => setTravelAddress(e.target.value)}
                placeholder="Office Address"
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
              />
              <input
                type="text"
                value={travelRegions}
                onChange={(e) => setTravelRegions(e.target.value)}
                placeholder="Operating Regions (e.g. MENA, Europe, Global)"
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
              />
              <input
                type="text"
                value={travelWebsite}
                onChange={(e) => setTravelWebsite(e.target.value)}
                placeholder="Website or Social Link (optional)"
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
              />
              <input
                type="text"
                value={travelLicenseRef}
                onChange={(e) => setTravelLicenseRef(e.target.value)}
                placeholder="License / Registration Ref (optional)"
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
              />
              <input
                type="text"
                value={travelServices}
                onChange={(e) => setTravelServices(e.target.value)}
                placeholder="Services Offered (flights, hotels, visas, tours, transfers...)"
                className="sm:col-span-2 lg:col-span-3 px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
              />
            </div>
          )}
          <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer">
            Launch & Pin Entity
          </button>
        </form>
      )}

      {viewMode === 'associations' && selected && (
        <div className="space-y-6">
          {/* Header Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div data-share-id={selected.id} className="lg:col-span-2 ak-gold-container rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#9C7A35]">
                      {selected.entityCategory} Entity · {selected.city}, {selected.country}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white/80 text-[#1A1610] border border-[#C5A059] font-mono-num text-[11px] font-bold">
                      {getAssociationBin(selected)}
                    </span>
                  </div>
                  <h2 className="text-2xl font-bold mt-0.5">{selected.name}</h2>
                  <p className="text-xs opacity-80 mt-1">
                    Creator: <strong>{selected.creatorName || selected.leaderName} ({selected.creatorUin || selected.leaderUin})</strong> · Elected CEO:{' '}
                    <strong>{selected.leaderName} ({selected.leaderUin})</strong> · {selected.memberUids.length} Members
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <PostShareBookmarkActions
                    section="associations"
                    itemId={selected.id}
                    title={selected.name}
                    summary={`${selected.entityCategory} Entity · ${selected.city}, ${selected.country} · ${selected.memberUids.length} members`}
                  />
                  <button
                    type="button"
                    onClick={openProfitAllocationModal}
                    className="ak-gold-btn px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Coins className="w-4 h-4" /> Allocate &amp; Distribute Profit
                  </button>
                </div>
              </div>

              {/* 1 Changeable Leader Vote + BIN Permissions & Staff Roles (Leader 2x / Employee 1x) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#C5A059]/40">
                <div className="bg-white/75 rounded-xl p-3 space-y-2">
                  <p className="text-xs font-bold flex items-center gap-1.5">
                    <Vote className="w-3.5 h-3.5 text-[#9C7A35]" /> CEO Election (1 Changeable Vote)
                  </p>
                  {selected.memberUids.map((uid) => {
                    const u = users.find((x) => x.uid === uid);
                    const count = Object.values(selected.leaderVotes).filter((v) => v === uid).length;
                    const voted = selected.leaderVotes[currentUser.uid] === uid;
                    return (
                      <div key={uid} className="flex items-center justify-between text-xs">
                        <span>{u?.displayName || uid} ({count} votes)</span>
                        <button
                          type="button"
                          onClick={() => handleVoteLeader(uid)}
                          className={`px-2.5 py-1 rounded cursor-pointer ${
                            voted ? 'ak-gold-btn' : 'border border-[#C5A059]'
                          }`}
                        >
                          {voted ? 'Voted' : 'Vote'}
                        </button>
                      </div>
                    );
                  })}
                  <div className="pt-2 border-t border-[#C5A059]/30 space-y-1">
                    <p className="text-xs font-bold flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-[#9C7A35]" /> Area Scopes
                    </p>
                    {selected.areaScopes.map((sc, i) => (
                      <div key={i} className="text-[11px]">
                        <strong>{sc.scopeName}:</strong> {sc.scopeLeaderName} ({sc.city})
                      </div>
                    ))}
                    {!selected.memberUids.includes(currentUser.uid) && (
                      <button
                        type="button"
                        onClick={() => {
                          updateSelectedAssoc((a) => ({
                            ...a,
                            memberUids: [...a.memberUids, currentUser.uid],
                            memberStaffRoles: {
                              ...(a.memberStaffRoles || {}),
                              [currentUser.uid]: 'Employee',
                            },
                          }));
                          showToast(`Joined ${selected.name}.`, 'success');
                        }}
                        className="ak-gold-btn px-3 py-1 rounded text-xs cursor-pointer mt-1"
                      >
                        Join Association
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-white/75 rounded-xl p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#9C7A35]" /> BIN Access &amp; Staff Roles
                    </p>
                    <span className="text-[10px] opacity-75">Creator &amp; Elected CEO Only</span>
                  </div>
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {selected.memberUids.map((uid) => {
                      const u = users.find((x) => x.uid === uid);
                      const perm = selected.binPermissions?.find((p) => p.uid === uid);
                      const isCreatorOrCeo = uid === selectedCreatorUid || uid === selected.leaderUid;
                      const canBuy = isCreatorOrCeo || Boolean(perm?.canPurchase);
                      const canSell = isCreatorOrCeo || Boolean(perm?.canSell);
                      const staffRole = getStaffRole(selected, uid);
                      return (
                        <div key={uid} className="p-2 rounded-lg border border-[#C5A059]/40 bg-white/90 text-[#1A1610] space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold truncate">
                              {u?.displayName || uid} ({u?.uin || uid})
                            </span>
                            {canManageAssocBin ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleSetMemberStaffRole(uid, staffRole === 'Leader' ? 'Employee' : 'Leader')
                                }
                                className={`px-2 py-0.5 rounded font-bold text-[10px] cursor-pointer ${
                                  staffRole === 'Leader'
                                    ? 'ak-gold-btn'
                                    : 'border border-[#C5A059] bg-white'
                                }`}
                                title="Click to toggle Leader (2x) vs Employee (1x)"
                              >
                                {staffRole === 'Leader' ? 'Leader (2x)' : 'Employee (1x)'}
                              </button>
                            ) : (
                              <span className="font-mono-num text-[10px] font-bold">
                                {staffRole} ({staffRole === 'Leader' ? '2x' : '1x'})
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                            <button
                              type="button"
                              disabled={!canManageAssocBin || isCreatorOrCeo}
                              onClick={() => handleToggleBinPermission(uid, 'canPurchase')}
                              className={`px-2 py-0.5 rounded border cursor-pointer disabled:opacity-70 ${
                                canBuy
                                  ? 'bg-emerald-600/15 border-emerald-600 text-emerald-800 font-semibold'
                                  : 'border-neutral-300 text-neutral-600'
                              }`}
                            >
                              {canBuy ? '✓ BIN Purchase' : 'No Purchase'}
                            </button>
                            <button
                              type="button"
                              disabled={!canManageAssocBin || isCreatorOrCeo}
                              onClick={() => handleToggleBinPermission(uid, 'canSell')}
                              className={`px-2 py-0.5 rounded border cursor-pointer disabled:opacity-70 ${
                                canSell
                                  ? 'bg-emerald-600/15 border-emerald-600 text-emerald-800 font-semibold'
                                  : 'border-neutral-300 text-neutral-600'
                              }`}
                            >
                              {canSell ? '✓ BIN Sell' : 'No Sell'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Automated BIN Income vs Market Cost & Spending Chart */}
            {(() => {
              const binProjectCostTotal = Number(
                selected.projects.reduce((s, p) => s + Number(p.binSpentCostKaram || 0), 0).toFixed(2)
              );
              return (
                <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-bold text-sm flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-[#C5A059]" /> {getAssociationBin(selected)} Financial Chart (K)
                    </h3>
                    <span className="font-mono-num text-xs font-bold text-emerald-500">
                      Net {(selected.totalIncomeKaram - selected.totalSpendingKaram).toFixed(2)} K
                    </span>
                  </div>
                  <p className="text-[11px] opacity-70 mb-2 font-mono-num">
                    BIN Market Project Cost Logged: <strong>{binProjectCostTotal} K</strong>
                  </p>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          { name: 'Income', value: selected.totalIncomeKaram },
                          { name: 'BIN Cost', value: binProjectCostTotal },
                          { name: 'Spending', value: selected.totalSpendingKaram },
                          { name: 'Net Profit', value: Math.max(0, selected.totalIncomeKaram - selected.totalSpendingKaram) },
                        ]}
                      >
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="value" fill="#C5A059" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Association BIN Purchase / Expense Logger + New Project Button */}
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <span className="font-bold">Record {getAssociationBin(selected)} Purchase / Cost:</span>
              <input
                type="text"
                value={assocExpenseTitle}
                onChange={(e) => setAssocExpenseTitle(e.target.value)}
                placeholder="Equipment / Material purchase..."
                className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
              />
              <select
                value={assocExpenseProjectId}
                onChange={(e) => setAssocExpenseProjectId(e.target.value)}
                className="px-2.5 py-1.5 rounded border border-[var(--ak-border)] bg-[var(--ak-surface)]"
              >
                <option value="">Entity-Wide Spending</option>
                {selected.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    Project: {p.title}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={assocExpenseCost}
                onChange={(e) => setAssocExpenseCost(Number(e.target.value))}
                className="w-24 px-2.5 py-1.5 rounded border border-[var(--ak-border)] bg-transparent font-mono-num"
              />
              <button
                type="button"
                onClick={async () => {
                  const hasPurchasePerm =
                    canManageAssocBin ||
                    Boolean(selected.binPermissions?.find((p) => p.uid === currentUser.uid)?.canPurchase);
                  if (!hasPurchasePerm) {
                    showToast(`You lack ${getAssociationBin(selected)} Purchase authorization.`, 'error');
                    return;
                  }
                  if (!assocExpenseTitle.trim()) return;
                  const ok = await payKaram({
                    toUin: 'AKRMNA-MARKETPLACE',
                    toName: assocExpenseTitle.trim(),
                    amountKaram: Number(assocExpenseCost),
                    type: 'MarketplaceOrder',
                    description: `${getAssociationBin(selected)} Purchase (${selected.name}): ${assocExpenseTitle.trim()}`,
                    scope: 'City',
                  });
                  if (!ok) return;
                  updateSelectedAssoc((a) => ({
                    ...a,
                    totalSpendingKaram: a.totalSpendingKaram + Number(assocExpenseCost),
                    projects: assocExpenseProjectId
                      ? a.projects.map((p) =>
                          p.id === assocExpenseProjectId
                            ? { ...p, binSpentCostKaram: Number(((p.binSpentCostKaram || 0) + Number(assocExpenseCost)).toFixed(2)) }
                            : p
                        )
                      : a.projects,
                  }));
                  setAssocExpenseTitle('');
                }}
                className="ak-gold-btn px-3 py-1.5 rounded cursor-pointer"
              >
                Log BIN Purchase
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowNewProj((s) => !s)}
              className="ak-gold-btn px-3 py-1.5 rounded inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Project
            </button>
          </div>

          {showNewProj && (
            <div className="ak-gold-container rounded-2xl p-4 space-y-2 text-xs">
              <p className="font-bold text-sm">Launch New Association Project</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newProjTitle}
                  onChange={(e) => setNewProjTitle(e.target.value)}
                  placeholder="Project Title"
                  className="px-3 py-2 rounded bg-white text-[#1A1610] border border-[#C5A059]"
                />
                <input
                  type="text"
                  value={newProjDesc}
                  onChange={(e) => setNewProjDesc(e.target.value)}
                  placeholder="Project Description"
                  className="sm:col-span-2 px-3 py-2 rounded bg-white text-[#1A1610] border border-[#C5A059]"
                />
              </div>
              <MediaAttachmentFields compact value={newProjMedia} onChange={setNewProjMedia} />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowNewProj(false)} className="px-3 py-1.5 rounded border border-[#C5A059] cursor-pointer">
                  Cancel
                </button>
                <button
                  type="button"
                onClick={() => {
                  if (!requireAuth('create an Association project')) return;
                  if (!newProjTitle.trim()) return;
                  const hasM = Boolean(newProjMedia.videoUrl || newProjMedia.imageUrl || newProjMedia.documentUrl || newProjMedia.linkUrl);
                  updateSelectedAssoc((a) => ({
                    ...a,
                    projects: [
                      {
                        id: `proj-${Date.now()}`,
                        title: newProjTitle.trim(),
                        description: newProjDesc.trim(),
                        media: hasM ? newProjMedia : undefined,
                        editLog: [],
                        functions: [],
                      },
                      ...a.projects,
                    ],
                  }));
                  setNewProjTitle('');
                  setNewProjDesc('');
                  setNewProjMedia({});
                  setShowNewProj(false);
                  showToast('Created new Association Project.', 'success');
                }}
                className="ak-gold-btn px-3 py-1.5 rounded cursor-pointer"
              >
                Create Project
              </button>
            </div>
          </div>
        )}

        {/* Projects -> Functions -> Step Guides + Investments */}
        {selected.projects.map((proj) => {
          const builder = getBuilder(proj.id);
          const builderTotalCost = builder.steps.reduce((sum, st) => sum + Math.max(0, Number(st.estimatedCost || 0)), 0);
          const invDraft = newInvInputs[proj.id] || { goal: 500, sharePct: 30, videoUrl: '', studyUrl: '' };
            return (
            <div key={proj.id} data-share-id={proj.id} className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#C5A059] font-semibold flex items-center gap-1">
                      <FolderKanban className="w-3.5 h-3.5" /> Association Project
                    </span>
                    <h3 className="text-xl font-bold mt-0.5">{proj.title}</h3>
                    <p className="text-sm opacity-80">{proj.description}</p>
                  </div>
                  <div className="text-xs font-mono-num ak-gold-container-soft px-3 py-1.5 rounded-lg">
                    Market Project Cost ({getAssociationBin(selected)}): <strong>{proj.binSpentCostKaram || 0} K</strong>
                  </div>
                </div>
                <MediaBlock media={proj.media} compact />
                <ParticipationControls
                  compact
                  shareSection="associations"
                  shareItemId={proj.id}
                  shareTitle={`${selected.name} — ${proj.title}`}
                  shareSummary={proj.description}
                  isOwner={selected.leaderUid === currentUser.uid}
                  isAdmin={isAdminUser}
                  hasChildParticipation={proj.functions.length > 0 || Boolean(proj.investmentRequest)}
                  editLog={proj.editLog}
                  initialTitle={proj.title}
                  titleLabel="Project Title"
                  textLabel="Project Description & Attachments / Video"
                  initialMedia={{ text: proj.description, ...(proj.media || {}) }}
                  initialExtraFields={[
                    {
                      key: 'binSpentCostKaram',
                      label: 'Market Project Cost (Karam)',
                      type: 'number',
                      min: 0,
                      step: 'any',
                      value: proj.binSpentCostKaram || 0,
                    },
                  ]}
                  onSaveFullEdit={({ title, media, extraFields, summary }) => {
                    updateSelectedAssoc((a) => ({
                      ...a,
                      projects: a.projects.map((p) => {
                        if (p.id !== proj.id) return p;
                        const nextTitle = title || p.title;
                        const nextDesc = media.text || p.description;
                        const nextCost = Number(extraFields?.binSpentCostKaram ?? p.binSpentCostKaram ?? 0);
                        const prevSnap = buildSnapshot({
                          title: p.title,
                          text: p.description,
                          media: { ...(p.media || {}), text: p.description },
                          metadata: { binSpentCostKaram: p.binSpentCostKaram || 0 },
                        });
                        const nextSnap = buildSnapshot({
                          title: nextTitle,
                          text: nextDesc,
                          media: { ...media, text: nextDesc },
                          metadata: { binSpentCostKaram: Number.isNaN(nextCost) ? (p.binSpentCostKaram || 0) : nextCost },
                        });
                        return {
                          ...p,
                          title: nextTitle,
                          description: nextDesc,
                          binSpentCostKaram: Number.isNaN(nextCost) ? (p.binSpentCostKaram || 0) : nextCost,
                          media: { ...media, text: undefined },
                          editLog: [
                            ...(p.editLog || []),
                            buildEditLogEntry({
                              editorName: currentUser.displayName,
                              editorUin: currentUser.uin,
                              summary,
                              previousSnapshot: prevSnap,
                              nextSnapshot: nextSnap,
                            }),
                          ],
                        };
                      }),
                    }));
                    showToast('Project updated & previous version saved.', 'success');
                  }}
                  onRestoreVersion={(entry, idx) => {
                    const snap = entry.previousSnapshot;
                    if (!snap) return;
                    updateSelectedAssoc((a) => ({
                      ...a,
                      projects: a.projects.map((p) => {
                        if (p.id !== proj.id) return p;
                        const currentSnap = buildSnapshot({
                          title: p.title,
                          text: p.description,
                          media: { ...(p.media || {}), text: p.description },
                          metadata: { binSpentCostKaram: p.binSpentCostKaram || 0 },
                        });
                        return {
                          ...p,
                          title: snap.title ?? p.title,
                          description: snap.text ?? snap.media?.text ?? p.description,
                          binSpentCostKaram:
                            typeof snap.metadata?.binSpentCostKaram === 'number'
                              ? snap.metadata.binSpentCostKaram
                              : p.binSpentCostKaram,
                          media: {
                            videoUrl: snap.media?.videoUrl,
                            imageUrl: snap.media?.imageUrl,
                            documentUrl: snap.media?.documentUrl,
                            linkUrl: snap.media?.linkUrl,
                          },
                          editLog: [
                            ...(p.editLog || []),
                            buildEditLogEntry({
                              editorName: currentUser.displayName,
                              editorUin: currentUser.uin,
                              summary: `Restored version from before edit #${idx + 1}`,
                              previousSnapshot: currentSnap,
                              nextSnapshot: snap,
                            }),
                          ],
                        };
                      }),
                    }));
                    showToast('Restored previous project version.', 'success');
                  }}
                  onDelete={() => {
                    updateSelectedAssoc((a) => ({
                      ...a,
                      projects: a.projects.filter((p) => p.id !== proj.id),
                    }));
                    showToast(`Deleted project "${proj.title}".`, 'info');
                  }}
                  onReport={(reason) => submitReport('AssociationProject', `${selected.id}::${proj.id}`, proj.title, reason)}
                />
              </div>

              {/* Project -> Function -> Multi-Step Guide Builder */}
              <div className="rounded-xl border border-dashed border-[#C5A059] p-3.5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm flex items-center gap-1.5">
                      <Wrench className="w-4 h-4 text-[#C5A059]" /> Functions & Step-by-Step Guides ({proj.functions.length} Functions)
                    </p>
                    <p className="opacity-70">
                      Build a Function under this Project and attach a detailed multi-step Guide with optional media, step costs, shopping links, and automatic total guide cost.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => patchBuilder(proj.id, (b) => ({ ...b, open: !b.open }))}
                    className="ak-gold-btn px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> {builder.open ? 'Close Builder' : 'Add Function / Step Guide'}
                  </button>
                </div>

                {builder.open && (
                  <div className="space-y-3 pt-3 border-t border-[#C5A059]/40">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {proj.functions.length > 0 && (
                        <div>
                          <label className="font-semibold block mb-1">Target Function</label>
                          <select
                            value={builder.targetFnId}
                            onChange={(e) => patchBuilder(proj.id, (b) => ({ ...b, targetFnId: e.target.value }))}
                            className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                          >
                            <option value="new">+ Create New Function</option>
                            {proj.functions.map((f) => (
                              <option key={f.id} value={f.id}>
                                Under Existing: {f.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      {builder.targetFnId === 'new' && (
                        <div>
                          <label className="font-semibold block mb-1">New Function Name *</label>
                          <input
                            type="text"
                            value={builder.fnName}
                            onChange={(e) => patchBuilder(proj.id, (b) => ({ ...b, fnName: e.target.value }))}
                            placeholder="e.g., Solar Inverter Wiring"
                            className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                          />
                        </div>
                      )}
                      <div className={proj.functions.length > 0 && builder.targetFnId !== 'new' ? 'sm:col-span-2' : ''}>
                        <label className="font-semibold block mb-1">Guide Title *</label>
                        <input
                          type="text"
                          value={builder.guideTitle}
                          onChange={(e) => patchBuilder(proj.id, (b) => ({ ...b, guideTitle: e.target.value }))}
                          placeholder="e.g., Hybrid Battery & Breaker Commissioning"
                          className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => patchBuilder(proj.id, (b) => ({ ...b, showGuideMedia: !b.showGuideMedia }))}
                        className="px-2.5 py-1 rounded border border-[var(--ak-border)] cursor-pointer"
                      >
                        {builder.showGuideMedia ? 'Hide Guide Overview Media' : '+ Optional Guide Overview Media'}
                      </button>
                      <span className="font-mono-num font-bold text-[#9C7A35] ak-gold-container px-2.5 py-1 rounded">
                        Total Guide Cost: {builderTotalCost} K
                      </span>
                    </div>

                    {builder.showGuideMedia && (
                      <MediaAttachmentFields
                        compact
                        value={builder.guideMedia}
                        onChange={(m) => patchBuilder(proj.id, (b) => ({ ...b, guideMedia: m }))}
                      />
                    )}

                    {/* Multi-Step List */}
                    <div className="space-y-3">
                      {builder.steps.map((st, sIdx) => (
                        <div key={st.id} className="rounded-xl border border-[var(--ak-border)] bg-[var(--ak-bg)]/40 p-3 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#9C7A35]">Step {sIdx + 1}</span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  patchBuilder(proj.id, (b) => ({
                                    ...b,
                                    steps: b.steps.map((item) => (item.id === st.id ? { ...item, showMedia: !item.showMedia } : item)),
                                  }))
                                }
                                className="px-2 py-1 rounded border border-[var(--ak-border)] cursor-pointer"
                              >
                                {st.showMedia ? 'Hide Step Media' : '+ Step Media (Video/Img/Doc/Link)'}
                              </button>
                              {builder.steps.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    patchBuilder(proj.id, (b) => ({
                                      ...b,
                                      steps: b.steps.filter((item) => item.id !== st.id),
                                    }))
                                  }
                                  className="px-2 py-1 rounded border border-red-400/50 text-red-600 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" /> Remove Step
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                            <input
                              type="text"
                              value={st.title}
                              onChange={(e) =>
                                patchBuilder(proj.id, (b) => ({
                                  ...b,
                                  steps: b.steps.map((item) => (item.id === st.id ? { ...item, title: e.target.value } : item)),
                                }))
                              }
                              placeholder={`Step ${sIdx + 1} Title *`}
                              className="sm:col-span-3 px-2.5 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
                            />
                            <div>
                              <input
                                type="number"
                                min={0}
                                value={st.estimatedCost}
                                onChange={(e) =>
                                  patchBuilder(proj.id, (b) => ({
                                    ...b,
                                    steps: b.steps.map((item) =>
                                      item.id === st.id ? { ...item, estimatedCost: Math.max(0, Number(e.target.value)) } : item
                                    ),
                                  }))
                                }
                                placeholder="Est. Cost (K)"
                                className="w-full px-2.5 py-1.5 rounded border border-[var(--ak-border)] bg-transparent font-mono-num"
                              />
                            </div>
                          </div>

                          <textarea
                            rows={2}
                            value={st.text}
                            onChange={(e) =>
                              patchBuilder(proj.id, (b) => ({
                                ...b,
                                steps: b.steps.map((item) => (item.id === st.id ? { ...item, text: e.target.value } : item)),
                              }))
                            }
                            placeholder="Step instructions & execution notes..."
                            className="w-full px-2.5 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
                          />

                          {st.showMedia && (
                            <MediaAttachmentFields
                              compact
                              value={st.media}
                              onChange={(m) =>
                                patchBuilder(proj.id, (b) => ({
                                  ...b,
                                  steps: b.steps.map((item) => (item.id === st.id ? { ...item, media: m } : item)),
                                }))
                              }
                            />
                          )}

                          {/* Shopping Links per Step */}
                          <div className="space-y-1.5 pt-1">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold opacity-80 flex items-center gap-1">
                                <ShoppingBag className="w-3 h-3 text-[#C5A059]" /> Optional Shopping Links ({st.shoppingLinks.length})
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  patchBuilder(proj.id, (b) => ({
                                    ...b,
                                    steps: b.steps.map((item) =>
                                      item.id === st.id
                                        ? {
                                            ...item,
                                            shoppingLinks: [
                                              ...item.shoppingLinks,
                                              { id: `sl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, label: '', url: '' },
                                            ],
                                          }
                                        : item
                                    ),
                                  }))
                                }
                                className="px-2 py-0.5 rounded border border-[var(--ak-border)] cursor-pointer"
                              >
                                + Add Shopping Link
                              </button>
                            </div>
                            {st.shoppingLinks.map((sl) => (
                              <div key={sl.id} className="grid grid-cols-1 sm:grid-cols-12 gap-1.5">
                                <input
                                  type="text"
                                  value={sl.label}
                                  onChange={(e) =>
                                    patchBuilder(proj.id, (b) => ({
                                      ...b,
                                      steps: b.steps.map((item) =>
                                        item.id === st.id
                                          ? {
                                              ...item,
                                              shoppingLinks: item.shoppingLinks.map((x) =>
                                                x.id === sl.id ? { ...x, label: e.target.value } : x
                                              ),
                                            }
                                          : item
                                      ),
                                    }))
                                  }
                                  placeholder="Supplier / Material label"
                                  className="sm:col-span-4 px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent"
                                />
                                <input
                                  type="url"
                                  value={sl.url}
                                  onChange={(e) =>
                                    patchBuilder(proj.id, (b) => ({
                                      ...b,
                                      steps: b.steps.map((item) =>
                                        item.id === st.id
                                          ? {
                                              ...item,
                                              shoppingLinks: item.shoppingLinks.map((x) =>
                                                x.id === sl.id ? { ...x, url: e.target.value } : x
                                              ),
                                            }
                                          : item
                                      ),
                                    }))
                                  }
                                  placeholder="https://akrmna.com/suppliers/..."
                                  className="sm:col-span-7 px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    patchBuilder(proj.id, (b) => ({
                                      ...b,
                                      steps: b.steps.map((item) =>
                                        item.id === st.id
                                          ? { ...item, shoppingLinks: item.shoppingLinks.filter((x) => x.id !== sl.id) }
                                          : item
                                      ),
                                    }))
                                  }
                                  className="sm:col-span-1 px-2 py-1 rounded border border-red-400/50 text-red-600 cursor-pointer"
                                  aria-label="Remove shopping link"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          patchBuilder(proj.id, (b) => ({
                            ...b,
                            steps: [...b.steps, createEmptyStepDraft()],
                          }))
                        }
                        className="px-3 py-1.5 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Another Step
                      </button>

                      <div className="flex items-center gap-3">
                        <span className="font-mono-num font-bold text-sm">
                          Total Guide Cost: <span className="text-[#C5A059]">{builderTotalCost} K</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (!requireAuth('publish a Project Function & Guide')) return;
                            const creatingNewFn = builder.targetFnId === 'new';
                            if (creatingNewFn && !builder.fnName.trim()) {
                              showToast('Please enter a Function name.', 'error');
                              return;
                            }
                            if (!builder.guideTitle.trim()) {
                              showToast('Please enter a Guide title.', 'error');
                              return;
                            }
                            const validSteps: StepGuideItem[] = builder.steps
                              .filter((st) => st.title.trim() || st.text.trim())
                              .map((st, idx) => {
                                const cleanedLinks = st.shoppingLinks
                                  .filter((sl) => sanitizeHttpUrl(sl.url))
                                  .map((sl) => ({
                                    label: sl.label.trim() || 'Supplier Link',
                                    url: sanitizeHttpUrl(sl.url)!,
                                  }));
                                return {
                                  id: `gst-${Date.now()}-${idx}`,
                                  stepNumber: idx + 1,
                                  title: st.title.trim() || `Step ${idx + 1}`,
                                  text: st.text.trim() || 'Execute technical requirement.',
                                  videoUrl: st.media.videoUrl?.trim() || undefined,
                                  imageUrl: st.media.imageUrl?.trim() || undefined,
                                  documentUrl: st.media.documentUrl?.trim() || undefined,
                                  linkUrl: st.media.linkUrl?.trim() || undefined,
                                  estimatedCost: Math.max(0, Number(st.estimatedCost || 0)),
                                  shoppingLinks: cleanedLinks.length > 0 ? cleanedLinks : undefined,
                                };
                              });
                            if (validSteps.length === 0) {
                              showToast('Add at least one step with a title or instructions.', 'error');
                              return;
                            }
                            const totalCost = validSteps.reduce((s, st) => s + Number(st.estimatedCost || 0), 0);
                            const gm = builder.guideMedia;
                            const hasGuideM = Boolean(gm.videoUrl || gm.imageUrl || gm.documentUrl || gm.linkUrl);
                            const newGuide = {
                              id: `gd-${Date.now()}`,
                              title: builder.guideTitle.trim(),
                              authorUid: currentUser.uid,
                              media: hasGuideM ? gm : undefined,
                              editLog: [],
                              steps: validSteps,
                              totalCostKaram: totalCost,
                              likes: [currentUser.uid],
                              dislikes: [],
                              status: 'Pending' as const,
                              assignedMemberUins: [currentUser.uin],
                              executionLogs: [],
                              comments: [],
                            };

                            updateSelectedAssoc((a) => ({
                              ...a,
                              projects: a.projects.map((p) => {
                                if (p.id !== proj.id) return p;
                                if (creatingNewFn) {
                                  return {
                                    ...p,
                                    functions: [
                                      ...p.functions,
                                      {
                                        id: `fn-${Date.now()}`,
                                        name: builder.fnName.trim(),
                                        guides: [newGuide],
                                      },
                                    ],
                                  };
                                }
                                return {
                                  ...p,
                                  functions: p.functions.map((f) =>
                                    f.id !== builder.targetFnId ? f : { ...f, guides: [...f.guides, newGuide] }
                                  ),
                                };
                              }),
                            }));
                            setGuideBuilders((prev) => ({ ...prev, [proj.id]: createEmptyBuilderDraft() }));
                            showToast(`Published Guide "${newGuide.title}" (Total Cost: ${totalCost} K).`, 'success');
                          }}
                          className="ak-gold-btn px-4 py-2 rounded-lg font-semibold cursor-pointer"
                        >
                          Publish Step-by-Step Guide
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {proj.functions.map((fn) => (
                <div key={fn.id} className="space-y-3 rounded-xl border border-[var(--ak-border)] bg-[var(--ak-bg)]/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-bold text-sm uppercase tracking-wider opacity-85">
                      Function: {fn.name} ({fn.guides.length} {fn.guides.length === 1 ? 'Guide' : 'Guides'})
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        patchBuilder(proj.id, (b) => ({
                          ...b,
                          open: true,
                          targetFnId: fn.id,
                        }))
                      }
                      className="px-2.5 py-1 rounded border border-[#C5A059] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Guide to Function
                    </button>
                  </div>
                  {fn.guides.map((g) => {
                    const computedTotal = g.steps.reduce((s, st) => s + Number(st.estimatedCost || 0), 0) || g.totalCostKaram;
                    return (
                    <div key={g.id} className="ak-gold-container rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold uppercase text-[#9C7A35]">{g.status}</span>
                          <h5 className="font-bold text-base">{g.title}</h5>
                          <p className="text-xs opacity-80 font-mono-num">
                            Total Guide Cost: <strong>{computedTotal} K</strong> · {g.steps.length} {g.steps.length === 1 ? 'Step' : 'Steps'} · Assigned: {g.assignedMemberUins.join(', ')}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {selected.leaderUid === currentUser.uid && g.status !== 'Approved' && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!requireAuth('approve guide')) return;
                                updateSelectedAssoc((a) => ({
                                  ...a,
                                  projects: a.projects.map((p) =>
                                    p.id !== proj.id
                                      ? p
                                      : {
                                          ...p,
                                          functions: p.functions.map((f) =>
                                            f.id !== fn.id
                                              ? f
                                              : {
                                                  ...f,
                                                  guides: f.guides.map((gd) =>
                                                    gd.id === g.id ? { ...gd, status: 'Approved' } : gd
                                                  ),
                                                }
                                          ),
                                        }
                                  ),
                                }));
                                showToast(`Leader approved guide "${g.title}".`, 'success');
                              }}
                              className="ak-gold-btn px-2.5 py-1 rounded cursor-pointer"
                            >
                              Leader Approve
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleVoteGuide(proj.id, fn.id, g.id, true)}
                            className="px-2.5 py-1 rounded bg-white/85 border border-[#C5A059] flex items-center gap-1 cursor-pointer"
                          >
                            <ThumbsUp className="w-3.5 h-3.5 text-emerald-600" /> {g.likes.length}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVoteGuide(proj.id, fn.id, g.id, false)}
                            className="px-2.5 py-1 rounded bg-white/85 border border-[#C5A059] flex items-center gap-1 cursor-pointer"
                          >
                            <ThumbsDown className="w-3.5 h-3.5 text-red-600" /> {g.dislikes.length}
                          </button>
                        </div>
                      </div>

                      <MediaBlock media={g.media} compact />

                      <div className="space-y-2">
                        {g.steps.map((st) => {
                          const hasStepMedia = Boolean(st.videoUrl || st.imageUrl || st.documentUrl || st.linkUrl);
                          return (
                            <div key={st.id} className="bg-white/80 rounded-xl border border-[#C5A059]/30 p-3 text-xs space-y-2">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <p className="font-bold text-sm">
                                  Step {st.stepNumber}: {st.title}
                                </p>
                                {typeof st.estimatedCost === 'number' && (
                                  <span className="font-mono-num font-bold text-[#9C7A35]">
                                    Est. Cost: {st.estimatedCost} K
                                  </span>
                                )}
                              </div>
                              {st.text && <p className="opacity-90 leading-relaxed">{st.text}</p>}
                              {hasStepMedia && (
                                <MediaBlock
                                  media={{
                                    videoUrl: st.videoUrl,
                                    imageUrl: st.imageUrl,
                                    documentUrl: st.documentUrl,
                                    linkUrl: st.linkUrl,
                                  }}
                                  compact
                                />
                              )}
                              {st.shoppingLinks && st.shoppingLinks.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#C5A059]/20">
                                  <span className="font-semibold opacity-75 inline-flex items-center gap-1">
                                    <ShoppingBag className="w-3 h-3 text-[#9C7A35]" /> Shopping Links:
                                  </span>
                                  {st.shoppingLinks.map((sl, slIdx) => {
                                    const rawUrl = typeof sl === 'string' ? sl : sl.url;
                                    const label = typeof sl === 'string' ? `Supplier ${slIdx + 1}` : sl.label || `Supplier ${slIdx + 1}`;
                                    const safeUrl = sanitizeHttpUrl(rawUrl);
                                    if (!safeUrl) return null;
                                    return (
                                      <a
                                        key={`${st.id}-sl-${slIdx}`}
                                        href={safeUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#C5A059]/60 bg-white text-[#9C7A35] font-semibold hover:underline"
                                      >
                                        {label} <ExternalLink className="w-3 h-3" />
                                      </a>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                        <div className="flex justify-end pt-1">
                          <span className="font-mono-num text-xs font-bold bg-white/85 border border-[#C5A059] px-3 py-1 rounded-lg text-[#9C7A35]">
                            Total Guide Cost: {computedTotal} K
                          </span>
                        </div>
                      </div>

                      <ParticipationControls
                        compact
                        isOwner={g.authorUid ? g.authorUid === currentUser.uid : (g.assignedMemberUins.includes(currentUser.uin) || selected.leaderUid === currentUser.uid)}
                        isAdmin={isAdminUser}
                        hasChildParticipation={g.executionLogs.length > 0 || g.comments.length > 0 || g.likes.length > 1 || g.dislikes.length > 0 || g.status !== 'Pending'}
                        editLog={g.editLog}
                        initialTitle={g.title}
                        titleLabel="Guide Title"
                        textLabel="Guide Notes & Main Media / Video"
                        initialMedia={{ ...(g.media || {}) }}
                        initialSteps={g.steps}
                        showStepsCost
                        onSaveFullEdit={({ title, media, steps, summary }) => {
                          updateSelectedAssoc((a) => ({
                            ...a,
                            projects: a.projects.map((p) =>
                              p.id !== proj.id
                                ? p
                                : {
                                    ...p,
                                    functions: p.functions.map((f) =>
                                      f.id !== fn.id
                                        ? f
                                        : {
                                            ...f,
                                            guides: f.guides.map((gd) => {
                                              if (gd.id !== g.id) return gd;
                                              const nextSteps = steps !== undefined ? steps : gd.steps;
                                              const nextTitle = title || gd.title;
                                              const prevSnap = buildSnapshot({
                                                title: gd.title,
                                                media: gd.media,
                                                steps: gd.steps,
                                              });
                                              const nextSnap = buildSnapshot({
                                                title: nextTitle,
                                                media,
                                                steps: nextSteps,
                                              });
                                              return {
                                                ...gd,
                                                title: nextTitle,
                                                media,
                                                steps: nextSteps,
                                                editLog: [
                                                  ...(gd.editLog || []),
                                                  buildEditLogEntry({
                                                    editorName: currentUser.displayName,
                                                    editorUin: currentUser.uin,
                                                    summary,
                                                    previousSnapshot: prevSnap,
                                                    nextSnapshot: nextSnap,
                                                  }),
                                                ],
                                              };
                                            }),
                                          }
                                    ),
                                  }
                            ),
                          }));
                          showToast('Guide (details, media, steps & costs) updated & logged.', 'success');
                        }}
                        onRestoreVersion={(entry, idx) => {
                          const snap = entry.previousSnapshot;
                          if (!snap) return;
                          updateSelectedAssoc((a) => ({
                            ...a,
                            projects: a.projects.map((p) =>
                              p.id !== proj.id
                                ? p
                                : {
                                    ...p,
                                    functions: p.functions.map((f) =>
                                      f.id !== fn.id
                                        ? f
                                        : {
                                            ...f,
                                            guides: f.guides.map((gd) => {
                                              if (gd.id !== g.id) return gd;
                                              const currentSnap = buildSnapshot({
                                                title: gd.title,
                                                media: gd.media,
                                                steps: gd.steps,
                                              });
                                              return {
                                                ...gd,
                                                title: snap.title ?? gd.title,
                                                media: snap.media ?? gd.media,
                                                steps: snap.steps ? normalizeRestoredSteps(snap.steps) : gd.steps,
                                                editLog: [
                                                  ...(gd.editLog || []),
                                                  buildEditLogEntry({
                                                    editorName: currentUser.displayName,
                                                    editorUin: currentUser.uin,
                                                    summary: `Restored version from before edit #${idx + 1}`,
                                                    previousSnapshot: currentSnap,
                                                    nextSnapshot: snap,
                                                  }),
                                                ],
                                              };
                                            }),
                                          }
                                    ),
                                  }
                            ),
                          }));
                          showToast('Restored previous guide version.', 'success');
                        }}
                        onDelete={() => {
                          updateSelectedAssoc((a) => ({
                            ...a,
                            projects: a.projects.map((p) =>
                              p.id !== proj.id
                                ? p
                                : {
                                    ...p,
                                    functions: p.functions.map((f) =>
                                      f.id !== fn.id
                                        ? f
                                        : { ...f, guides: f.guides.filter((gd) => gd.id !== g.id) }
                                    ),
                                  }
                            ),
                          }));
                          showToast(`Deleted guide "${g.title}".`, 'info');
                        }}
                        onReport={(reason) => submitReport('AssociationGuide', `${selected.id}::${proj.id}::${fn.id}::${g.id}`, g.title, reason)}
                      />

                      <div className="space-y-1.5 text-xs">
                        <p className="font-semibold">Execution Logs:</p>
                        {g.executionLogs.map((l, idx) => (
                          <div key={l.id || idx} className="bg-white/65 rounded-lg p-2 space-y-1">
                            <p className="opacity-85">
                              • <strong>{l.authorName}</strong> ({new Date(l.timestamp).toLocaleDateString()}): {l.text}
                              {l.completed && ' [COMPLETED]'}
                            </p>
                            <MediaBlock media={l.media} compact />
                            <ParticipationControls
                              compact
                              isOwner={l.authorUid ? l.authorUid === currentUser.uid : l.authorName === currentUser.displayName}
                              isAdmin={isAdminUser}
                              hasChildParticipation={false}
                              editLog={l.editLog}
                              initialMedia={{ text: l.text, ...(l.media || {}) }}
                              onSaveEdit={(nextMedia, summary) => {
                                updateSelectedAssoc((a) => ({
                                  ...a,
                                  projects: a.projects.map((p) =>
                                    p.id !== proj.id
                                      ? p
                                      : {
                                          ...p,
                                          functions: p.functions.map((f) =>
                                            f.id !== fn.id
                                              ? f
                                              : {
                                                  ...f,
                                                  guides: f.guides.map((gd) =>
                                                    gd.id !== g.id
                                                      ? gd
                                                      : {
                                                          ...gd,
                                                          executionLogs: gd.executionLogs.map((el, i) =>
                                                            i !== idx
                                                              ? el
                                                              : {
                                                                  ...el,
                                                                  text: nextMedia.text || el.text,
                                                                  media: { ...nextMedia, text: undefined },
                                                                  editLog: [
                                                                    ...(el.editLog || []),
                                                                    {
                                                                      editedAt: new Date().toISOString(),
                                                                      editorName: currentUser.displayName,
                                                                      editorUin: currentUser.uin,
                                                                      summary,
                                                                      previousText: el.text,
                                                                    },
                                                                  ],
                                                                }
                                                          ),
                                                        }
                                                  ),
                                                }
                                          ),
                                        }
                                  ),
                                }));
                                showToast('Execution log updated.', 'success');
                              }}
                              onDelete={() => {
                                updateSelectedAssoc((a) => ({
                                  ...a,
                                  projects: a.projects.map((p) =>
                                    p.id !== proj.id
                                      ? p
                                      : {
                                          ...p,
                                          functions: p.functions.map((f) =>
                                            f.id !== fn.id
                                              ? f
                                              : {
                                                  ...f,
                                                  guides: f.guides.map((gd) =>
                                                    gd.id !== g.id
                                                      ? gd
                                                      : {
                                                          ...gd,
                                                          executionLogs: gd.executionLogs.filter((_, i) => i !== idx),
                                                        }
                                                  ),
                                                }
                                          ),
                                        }
                                  ),
                                }));
                                showToast('Deleted execution log.', 'info');
                              }}
                              onReport={(reason) => submitReport('AssociationExecLog', `${selected.id}::${proj.id}::${fn.id}::${g.id}::${idx}`, l.text, reason)}
                            />
                          </div>
                        ))}
                        {showExecMedia[g.id] && (
                          <MediaAttachmentFields
                            compact
                            value={execLogMedia[g.id] || {}}
                            onChange={(m) => setExecLogMedia((p) => ({ ...p, [g.id]: m }))}
                          />
                        )}
                        <div className="flex flex-wrap gap-2 pt-1">
                          <input
                            type="text"
                            value={execLogInput[g.id] || ''}
                            onChange={(e) => setExecLogInput((prev) => ({ ...prev, [g.id]: e.target.value }))}
                            placeholder="Record execution progress..."
                            className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowExecMedia((p) => ({ ...p, [g.id]: !p[g.id] }))}
                            className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white/80 cursor-pointer"
                          >
                            {showExecMedia[g.id] ? 'Hide Media' : '+ Media'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddExecutionLog(proj.id, fn.id, g.id, false)}
                            className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white/80 cursor-pointer"
                          >
                            Log Progress
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddExecutionLog(proj.id, fn.id, g.id, true)}
                            className="ak-gold-btn px-3 py-1.5 rounded-lg cursor-pointer"
                          >
                            Mark Completed
                          </button>
                        </div>
                      </div>

                      {/* Guide Comments */}
                      <div className="space-y-1.5 text-xs pt-2 border-t border-[#C5A059]/30">
                        <p className="font-semibold">Guide Discussion ({g.comments.length}):</p>
                        {g.comments.map((cm, cIdx) => (
                          <div key={cm.id || cIdx} className="bg-white/65 rounded-lg p-2 space-y-1">
                            <p>
                              <strong>{cm.authorName}:</strong> {cm.text}
                            </p>
                            <MediaBlock media={cm.media} compact />
                            <ParticipationControls
                              compact
                              isOwner={cm.authorUid ? cm.authorUid === currentUser.uid : cm.authorName === currentUser.displayName}
                              isAdmin={isAdminUser}
                              hasChildParticipation={cIdx < g.comments.length - 1}
                              editLog={cm.editLog}
                              initialMedia={{ text: cm.text, ...(cm.media || {}) }}
                              onSaveEdit={(nextMedia, summary) => {
                                updateSelectedAssoc((a) => ({
                                  ...a,
                                  projects: a.projects.map((p) =>
                                    p.id !== proj.id
                                      ? p
                                      : {
                                          ...p,
                                          functions: p.functions.map((f) =>
                                            f.id !== fn.id
                                              ? f
                                              : {
                                                  ...f,
                                                  guides: f.guides.map((gd) =>
                                                    gd.id !== g.id
                                                      ? gd
                                                      : {
                                                          ...gd,
                                                          comments: gd.comments.map((c, i) =>
                                                            i !== cIdx
                                                              ? c
                                                              : {
                                                                  ...c,
                                                                  text: nextMedia.text || c.text,
                                                                  media: { ...nextMedia, text: undefined },
                                                                  editLog: [
                                                                    ...(c.editLog || []),
                                                                    {
                                                                      editedAt: new Date().toISOString(),
                                                                      editorName: currentUser.displayName,
                                                                      editorUin: currentUser.uin,
                                                                      summary,
                                                                      previousText: c.text,
                                                                    },
                                                                  ],
                                                                }
                                                          ),
                                                        }
                                                  ),
                                                }
                                          ),
                                        }
                                  ),
                                }));
                                showToast('Guide comment updated & logged.', 'success');
                              }}
                              onDelete={() => {
                                updateSelectedAssoc((a) => ({
                                  ...a,
                                  projects: a.projects.map((p) =>
                                    p.id !== proj.id
                                      ? p
                                      : {
                                          ...p,
                                          functions: p.functions.map((f) =>
                                            f.id !== fn.id
                                              ? f
                                              : {
                                                  ...f,
                                                  guides: f.guides.map((gd) =>
                                                    gd.id !== g.id
                                                      ? gd
                                                      : { ...gd, comments: gd.comments.filter((_, i) => i !== cIdx) }
                                                  ),
                                                }
                                          ),
                                        }
                                  ),
                                }));
                                showToast('Deleted guide comment.', 'info');
                              }}
                              onReport={(reason) => submitReport('AssociationGuideComment', `${selected.id}::${proj.id}::${fn.id}::${g.id}::${cIdx}`, cm.text, reason)}
                            />
                          </div>
                        ))}
                        {showGuideCommentMedia[g.id] && (
                          <MediaAttachmentFields
                            compact
                            value={guideCommentMedia[g.id] || {}}
                            onChange={(m) => setGuideCommentMedia((p) => ({ ...p, [g.id]: m }))}
                          />
                        )}
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={guideCommentInput[g.id] || ''}
                            onChange={(e) => setGuideCommentInput((p) => ({ ...p, [g.id]: e.target.value }))}
                            placeholder="Add guide comment or proof..."
                            className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowGuideCommentMedia((p) => ({ ...p, [g.id]: !p[g.id] }))}
                            className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white/80 cursor-pointer"
                          >
                            {showGuideCommentMedia[g.id] ? 'Hide Media' : '+ Media'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const txt = (guideCommentInput[g.id] || '').trim();
                              const gm = guideCommentMedia[g.id];
                              const hasM = Boolean(gm && (gm.videoUrl || gm.imageUrl || gm.documentUrl || gm.linkUrl));
                              if (!txt && !hasM) return;
                              updateSelectedAssoc((a) => ({
                                ...a,
                                projects: a.projects.map((p) =>
                                  p.id !== proj.id
                                    ? p
                                    : {
                                        ...p,
                                        functions: p.functions.map((f) =>
                                          f.id !== fn.id
                                            ? f
                                            : {
                                                ...f,
                                                guides: f.guides.map((gd) =>
                                                  gd.id !== g.id
                                                    ? gd
                                                    : {
                                                        ...gd,
                                                        comments: [
                                                          ...gd.comments,
                                                          {
                                                            id: `gc-${Date.now()}`,
                                                            authorUid: currentUser.uid,
                                                            authorName: currentUser.displayName,
                                                            text: txt || 'Media attachment',
                                                            media: hasM ? gm : undefined,
                                                            editLog: [],
                                                            createdAt: new Date().toISOString(),
                                                          },
                                                        ],
                                                      }
                                                ),
                                              }
                                        ),
                                      }
                                ),
                              }));
                              setGuideCommentInput((p) => ({ ...p, [g.id]: '' }));
                              setGuideCommentMedia((p) => ({ ...p, [g.id]: {} }));
                              setShowGuideCommentMedia((p) => ({ ...p, [g.id]: false }));
                            }}
                            className="ak-gold-btn px-3 py-1.5 rounded-lg cursor-pointer"
                          >
                            Post Comment
                          </button>
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              ))}

              {/* Auto-Closing Investment Request OR Launch New Investment */}
              {proj.investmentRequest ? (
                <div className="rounded-xl border border-[#C5A059] p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#C5A059]">
                        Investment Request · {proj.investmentRequest.investorsSharePct}% Investor Profit Share
                      </p>
                      <p className="text-lg font-bold font-mono-num mt-0.5">
                        {proj.investmentRequest.raisedKaram} / {proj.investmentRequest.goalKaram} Karam Raised
                      </p>
                      <div className="flex gap-3 text-xs mt-1">
                        {sanitizeHttpUrl(proj.investmentRequest.videoUrl) && (
                          <a href={sanitizeHttpUrl(proj.investmentRequest.videoUrl)} target="_blank" rel="noopener noreferrer" className="underline text-[#C5A059]">
                            Pitch Video
                          </a>
                        )}
                        {sanitizeHttpUrl(proj.investmentRequest.financialStudyUrl) && (
                          <a href={sanitizeHttpUrl(proj.investmentRequest.financialStudyUrl)} target="_blank" rel="noopener noreferrer" className="underline text-[#C5A059]">
                            Financial Study
                          </a>
                        )}
                      </div>
                    </div>
                    {proj.investmentRequest.closed ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
                        <Lock className="w-4 h-4" /> Goal Reached — Closed Automatically
                      </span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={10}
                          value={investAmount}
                          onChange={(e) => setInvestAmount(Number(e.target.value))}
                          className="w-24 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleInvest(proj.id)}
                          className="ak-gold-btn px-4 py-1.5 rounded-lg text-xs cursor-pointer"
                        >
                          Invest Karam
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#C5A059]"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((proj.investmentRequest.raisedKaram / proj.investmentRequest.goalKaram) * 100)
                        )}%`,
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1.5">
                      <p className="font-bold">Investors Ownership Record ({proj.investmentRequest.investors.length})</p>
                      {proj.investmentRequest.investors.map((inv, idx) => {
                        const pct = ((inv.amountKaram / proj.investmentRequest!.goalKaram) * proj.investmentRequest!.investorsSharePct).toFixed(1);
                        return (
                          <div key={idx} className="flex items-center justify-between p-2 rounded-lg border border-[var(--ak-border)]">
                            <span>{inv.name} ({inv.uin})</span>
                            <span className="font-mono-num font-bold">{inv.amountKaram} K ({pct}% profit share)</span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="space-y-2">
                      <p className="font-bold">Investor Polls & Group Chat</p>
                      {proj.investmentRequest.investorPolls.map((poll) => (
                        <div key={poll.id} className="p-2.5 rounded-lg border border-[var(--ak-border)] space-y-1">
                          <p className="font-semibold">{poll.question}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {poll.options.map((opt, oi) => (
                              <button
                                key={oi}
                                type="button"
                                onClick={() =>
                                  updateSelectedAssoc((a) => ({
                                    ...a,
                                    projects: a.projects.map((p) =>
                                      p.id !== proj.id || !p.investmentRequest
                                        ? p
                                        : {
                                            ...p,
                                            investmentRequest: {
                                              ...p.investmentRequest,
                                              investorPolls: p.investmentRequest.investorPolls.map((pl) =>
                                                pl.id !== poll.id
                                                  ? pl
                                                  : {
                                                      ...pl,
                                                      options: pl.options.map((op, idx) => ({
                                                        ...op,
                                                        votes:
                                                          idx === oi
                                                            ? Array.from(new Set([...op.votes, currentUser.uid]))
                                                            : op.votes.filter((v) => v !== currentUser.uid),
                                                      })),
                                                    }
                                              ),
                                            },
                                          }
                                    ),
                                  }))
                                }
                                className="px-2 py-1 rounded border border-[#C5A059] font-mono-num cursor-pointer"
                              >
                                {opt.label}: {opt.votes.length}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}

                      <div className="p-2.5 rounded-lg border border-[var(--ak-border)] space-y-1.5">
                        <p className="font-semibold">All Investors Group Chat</p>
                        {proj.investmentRequest.investorChat.map((ch, chIdx) => (
                          <div key={ch.id} className="p-2 rounded border border-[var(--ak-border)] space-y-1">
                            <div>
                              <strong>{ch.senderName}:</strong> {ch.text}
                            </div>
                            <MediaBlock media={ch.media} compact />
                            <ParticipationControls
                              compact
                              isOwner={ch.senderUid ? ch.senderUid === currentUser.uid : ch.senderName === currentUser.displayName}
                              isAdmin={isAdminUser}
                              hasChildParticipation={chIdx < proj.investmentRequest!.investorChat.length - 1}
                              editLog={ch.editLog}
                              initialMedia={{ text: ch.text, ...(ch.media || {}) }}
                              onSaveEdit={(nextMedia, summary) => {
                                updateSelectedAssoc((a) => ({
                                  ...a,
                                  projects: a.projects.map((p) =>
                                    p.id !== proj.id || !p.investmentRequest
                                      ? p
                                      : {
                                          ...p,
                                          investmentRequest: {
                                            ...p.investmentRequest,
                                            investorChat: p.investmentRequest.investorChat.map((c) =>
                                              c.id !== ch.id
                                                ? c
                                                : {
                                                    ...c,
                                                    text: nextMedia.text || c.text,
                                                    media: { ...nextMedia, text: undefined },
                                                    editLog: [
                                                      ...(c.editLog || []),
                                                      {
                                                        editedAt: new Date().toISOString(),
                                                        editorName: currentUser.displayName,
                                                        editorUin: currentUser.uin,
                                                        summary,
                                                        previousText: c.text,
                                                      },
                                                    ],
                                                  }
                                            ),
                                          },
                                        }
                                  ),
                                }));
                                showToast('Investor chat message updated & logged.', 'success');
                              }}
                              onDelete={() => {
                                updateSelectedAssoc((a) => ({
                                  ...a,
                                  projects: a.projects.map((p) =>
                                    p.id !== proj.id || !p.investmentRequest
                                      ? p
                                      : {
                                          ...p,
                                          investmentRequest: {
                                            ...p.investmentRequest,
                                            investorChat: p.investmentRequest.investorChat.filter((c) => c.id !== ch.id),
                                          },
                                        }
                                  ),
                                }));
                                showToast('Deleted investor chat message.', 'info');
                              }}
                              onReport={(reason) => submitReport('AssociationInvestorChat', `${selected.id}::${proj.id}::${ch.id}`, ch.text, reason)}
                            />
                          </div>
                        ))}
                        {showInvGroupMedia[proj.id] && (
                          <MediaAttachmentFields
                            compact
                            value={invGroupChatMedia[proj.id] || {}}
                            onChange={(m) => setInvGroupChatMedia((p) => ({ ...p, [proj.id]: m }))}
                          />
                        )}
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={invGroupChat[proj.id] || ''}
                            onChange={(e) => setInvGroupChat((p) => ({ ...p, [proj.id]: e.target.value }))}
                            placeholder="Message all investors..."
                            className="flex-1 px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent"
                          />
                          <button
                            type="button"
                            onClick={() => setShowInvGroupMedia((p) => ({ ...p, [proj.id]: !p[proj.id] }))}
                            className="px-2 py-1 rounded border border-[var(--ak-border)] cursor-pointer"
                          >
                            {showInvGroupMedia[proj.id] ? 'Hide Media' : '+ Media'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const txt = (invGroupChat[proj.id] || '').trim();
                              const gm = invGroupChatMedia[proj.id];
                              const hasM = Boolean(gm && (gm.videoUrl || gm.imageUrl || gm.documentUrl || gm.linkUrl));
                              if (!txt && !hasM) return;
                              updateSelectedAssoc((a) => ({
                                ...a,
                                projects: a.projects.map((p) =>
                                  p.id !== proj.id || !p.investmentRequest
                                    ? p
                                    : {
                                        ...p,
                                        investmentRequest: {
                                          ...p.investmentRequest,
                                          investorChat: [
                                            ...p.investmentRequest.investorChat,
                                            {
                                              id: `ic-${Date.now()}`,
                                              senderUid: currentUser.uid,
                                              senderName: currentUser.displayName,
                                              text: txt || 'Media attachment',
                                              media: hasM ? gm : undefined,
                                              editLog: [],
                                              createdAt: new Date().toISOString(),
                                            },
                                          ],
                                        },
                                      }
                                ),
                              }));
                              setInvGroupChat((p) => ({ ...p, [proj.id]: '' }));
                              setInvGroupChatMedia((p) => ({ ...p, [proj.id]: {} }));
                              setShowInvGroupMedia((p) => ({ ...p, [proj.id]: false }));
                            }}
                            className="ak-gold-btn px-2.5 py-1 rounded cursor-pointer"
                          >
                            Send
                          </button>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg ak-gold-container-soft space-y-1.5">
                        <p className="font-semibold">Private 1-on-1 Leader Chat</p>
                        {(proj.investmentRequest.privateLeaderChat || [])
                          .filter((m) => selected.leaderUid === currentUser.uid || m.investorUid === currentUser.uid)
                          .map((m, mIdx, arr) => (
                            <div key={m.id} className="p-2 rounded bg-white/60 space-y-1">
                              <div>
                                <strong>{m.senderName}:</strong> {m.text}
                              </div>
                              <MediaBlock media={m.media} compact />
                              <ParticipationControls
                                compact
                                isOwner={m.senderUid ? m.senderUid === currentUser.uid : m.senderName === currentUser.displayName}
                                isAdmin={isAdminUser}
                                hasChildParticipation={mIdx < arr.length - 1}
                                editLog={m.editLog}
                                initialMedia={{ text: m.text, ...(m.media || {}) }}
                                onSaveEdit={(nextMedia, summary) => {
                                  updateSelectedAssoc((a) => ({
                                    ...a,
                                    projects: a.projects.map((p) =>
                                      p.id !== proj.id || !p.investmentRequest
                                        ? p
                                        : {
                                            ...p,
                                            investmentRequest: {
                                              ...p.investmentRequest,
                                              privateLeaderChat: (p.investmentRequest.privateLeaderChat || []).map((pm) =>
                                                pm.id !== m.id
                                                  ? pm
                                                  : {
                                                      ...pm,
                                                      text: nextMedia.text || pm.text,
                                                      media: { ...nextMedia, text: undefined },
                                                      editLog: [
                                                        ...(pm.editLog || []),
                                                        {
                                                          editedAt: new Date().toISOString(),
                                                          editorName: currentUser.displayName,
                                                          editorUin: currentUser.uin,
                                                          summary,
                                                          previousText: pm.text,
                                                        },
                                                      ],
                                                    }
                                              ),
                                            },
                                          }
                                    ),
                                  }));
                                  showToast('Private message updated & logged.', 'success');
                                }}
                                onDelete={() => {
                                  updateSelectedAssoc((a) => ({
                                    ...a,
                                    projects: a.projects.map((p) =>
                                      p.id !== proj.id || !p.investmentRequest
                                        ? p
                                        : {
                                            ...p,
                                            investmentRequest: {
                                              ...p.investmentRequest,
                                              privateLeaderChat: (p.investmentRequest.privateLeaderChat || []).filter((pm) => pm.id !== m.id),
                                            },
                                          }
                                    ),
                                  }));
                                  showToast('Deleted private message.', 'info');
                                }}
                                onReport={(reason) => submitReport('AssociationPrivateChat', `${selected.id}::${proj.id}::${m.id}`, m.text, reason)}
                              />
                            </div>
                          ))}
                        {showInvPrivateMedia[proj.id] && (
                          <MediaAttachmentFields
                            compact
                            value={invPrivateChatMedia[proj.id] || {}}
                            onChange={(m) => setInvPrivateChatMedia((p) => ({ ...p, [proj.id]: m }))}
                          />
                        )}
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={invPrivateChat[proj.id] || ''}
                            onChange={(e) => setInvPrivateChat((p) => ({ ...p, [proj.id]: e.target.value }))}
                            placeholder="Private message to Leader..."
                            className="flex-1 px-2 py-1 rounded border border-[#C5A059] bg-white text-[#1A1610]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowInvPrivateMedia((p) => ({ ...p, [proj.id]: !p[proj.id] }))}
                            className="px-2 py-1 rounded border border-[#C5A059] bg-white text-[#1A1610] cursor-pointer"
                          >
                            {showInvPrivateMedia[proj.id] ? 'Hide Media' : '+ Media'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const txt = (invPrivateChat[proj.id] || '').trim();
                              const pm = invPrivateChatMedia[proj.id];
                              const hasM = Boolean(pm && (pm.videoUrl || pm.imageUrl || pm.documentUrl || pm.linkUrl));
                              if (!txt && !hasM) return;
                              updateSelectedAssoc((a) => ({
                                ...a,
                                projects: a.projects.map((p) =>
                                  p.id !== proj.id || !p.investmentRequest
                                    ? p
                                    : {
                                        ...p,
                                        investmentRequest: {
                                          ...p.investmentRequest,
                                          privateLeaderChat: [
                                            ...(p.investmentRequest.privateLeaderChat || []),
                                            {
                                              id: `plc-${Date.now()}`,
                                              investorUid: currentUser.uid,
                                              investorName: currentUser.displayName,
                                              senderUid: currentUser.uid,
                                              senderName: currentUser.displayName,
                                              text: txt || 'Media attachment',
                                              media: hasM ? pm : undefined,
                                              editLog: [],
                                              createdAt: new Date().toISOString(),
                                            },
                                          ],
                                        },
                                      }
                                ),
                              }));
                              setInvPrivateChat((p) => ({ ...p, [proj.id]: '' }));
                              setInvPrivateChatMedia((p) => ({ ...p, [proj.id]: {} }));
                              setShowInvPrivateMedia((p) => ({ ...p, [proj.id]: false }));
                            }}
                            className="ak-gold-btn px-2.5 py-1 rounded cursor-pointer"
                          >
                            Send Private
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#C5A059] p-3 grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
                  <input
                    type="number"
                    value={invDraft.goal}
                    onChange={(e) => setNewInvInputs((p) => ({ ...p, [proj.id]: { ...invDraft, goal: Number(e.target.value) } }))}
                    placeholder="Goal (Karam)"
                    className="px-2.5 py-1.5 rounded border border-[var(--ak-border)] bg-transparent font-mono-num"
                  />
                  <input
                    type="number"
                    value={invDraft.sharePct}
                    onChange={(e) => setNewInvInputs((p) => ({ ...p, [proj.id]: { ...invDraft, sharePct: Number(e.target.value) } }))}
                    placeholder="Investors Share %"
                    className="px-2.5 py-1.5 rounded border border-[var(--ak-border)] bg-transparent font-mono-num"
                  />
                  <input
                    type="url"
                    value={invDraft.videoUrl}
                    onChange={(e) => setNewInvInputs((p) => ({ ...p, [proj.id]: { ...invDraft, videoUrl: e.target.value } }))}
                    placeholder="Pitch Video URL"
                    className="px-2.5 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
                  />
                  <input
                    type="url"
                    value={invDraft.studyUrl}
                    onChange={(e) => setNewInvInputs((p) => ({ ...p, [proj.id]: { ...invDraft, studyUrl: e.target.value } }))}
                    placeholder="Financial Study URL"
                    className="px-2.5 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      updateSelectedAssoc((a) => ({
                        ...a,
                        projects: a.projects.map((p) =>
                          p.id !== proj.id
                            ? p
                            : {
                                ...p,
                                investmentRequest: {
                                  id: `inv-${Date.now()}`,
                                  goalKaram: Number(invDraft.goal),
                                  raisedKaram: 0,
                                  investorsSharePct: Number(invDraft.sharePct),
                                  videoUrl: invDraft.videoUrl.trim() || undefined,
                                  financialStudyUrl: invDraft.studyUrl.trim() || undefined,
                                  closed: false,
                                  investors: [],
                                  investorPolls: [],
                                  investorChat: [],
                                  privateLeaderChat: [],
                                },
                              }
                        ),
                      }));
                      showToast(`Launched investment request for "${proj.title}".`, 'success');
                    }}
                    className="ak-gold-btn px-3 py-1.5 rounded cursor-pointer"
                  >
                    + Open Investment
                  </button>
                </div>
              )}
            </div>
            );
          })}

          {/* Profit Distribution History */}
          {selected.profitDistributions && selected.profitDistributions.length > 0 && (
            <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3 text-xs">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Coins className="w-4 h-4 text-[#C5A059]" /> Shareholder Profit Distribution History ({selected.profitDistributions.length})
              </h3>
              <div className="space-y-2">
                {selected.profitDistributions.map((dist) => (
                  <div key={dist.id} className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num">
                      <span className="font-bold">
                        {dist.projectTitle ? `${dist.projectTitle} · ` : 'Entity-Wide · '}
                        Income: {dist.totalIncomeAllocatedKaram} K
                      </span>
                      <span className="opacity-70">{new Date(dist.executedAt).toLocaleString()}</span>
                    </div>
                    <p className="opacity-85 font-mono-num">
                      1. Project BIN Cost: <strong>{dist.projectCostKaram} K</strong> ·
                      {typeof dist.patentRoyaltyKaram === 'number' && dist.patentRoyaltyKaram > 0 && (
                        <> Patent Royalty (20% → {dist.patentOwnerName || 'Patent Owner'}): <strong>{dist.patentRoyaltyKaram} K</strong> ·</>
                      )}{' '}
                      2. Investors ({dist.investorsAllocationPct}%): <strong>{dist.investorsPoolKaram} K</strong> ·
                      3. Dev &amp; Sustainability ({dist.developmentSustainabilityPct}%): <strong>{dist.developmentSustainabilityKaram} K</strong> ·
                      4. Staff Remainder (2x Leaders / 1x Employees): <strong>{dist.staffRemainderKaram} K</strong>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Scope Leader Chat */}
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#C5A059]" /> Scope Leader Governance Chat & Polls
            </h3>
            <div className="space-y-2 text-xs">
              {selected.scopeChat.map((sc, scIdx, arr) => (
                <div key={sc.id} className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1.5">
                  <div>
                    <strong>{sc.senderName}:</strong> {sc.text}
                  </div>
                  <MediaBlock media={sc.media} compact />
                  <ParticipationControls
                    compact
                    isOwner={sc.senderUid ? sc.senderUid === currentUser.uid : sc.senderName === currentUser.displayName}
                    isAdmin={isAdminUser}
                    hasChildParticipation={scIdx < arr.length - 1 || Boolean(sc.poll)}
                    editLog={sc.editLog}
                    initialMedia={{ text: sc.text, ...(sc.media || {}) }}
                    onSaveEdit={(nextMedia, summary) => {
                      updateSelectedAssoc((a) => ({
                        ...a,
                        scopeChat: a.scopeChat.map((item) =>
                          item.id !== sc.id
                            ? item
                            : {
                                ...item,
                                text: nextMedia.text || item.text,
                                media: { ...nextMedia, text: undefined },
                                editLog: [
                                  ...(item.editLog || []),
                                  {
                                    editedAt: new Date().toISOString(),
                                    editorName: currentUser.displayName,
                                    editorUin: currentUser.uin,
                                    summary,
                                    previousText: item.text,
                                  },
                                ],
                              }
                        ),
                      }));
                      showToast('Scope message updated & logged.', 'success');
                    }}
                    onDelete={() => {
                      updateSelectedAssoc((a) => ({
                        ...a,
                        scopeChat: a.scopeChat.filter((item) => item.id !== sc.id),
                      }));
                      showToast('Deleted scope message.', 'info');
                    }}
                    onReport={(reason) => submitReport('AssociationScopeChat', `${selected.id}::${sc.id}`, sc.text, reason)}
                  />
                </div>
              ))}
            </div>
            {showScopeChatMedia && (
              <MediaAttachmentFields compact value={scopeChatMedia} onChange={setScopeChatMedia} />
            )}
            <div className="flex gap-2">
              <input
                type="text"
                value={scopeChatMsg}
                onChange={(e) => setScopeChatMsg(e.target.value)}
                placeholder="Post update or milestone poll to Scope Leaders..."
                className="flex-1 px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
              />
              <button
                type="button"
                onClick={() => setShowScopeChatMedia((p) => !p)}
                className="px-3 py-2 rounded-lg border border-[var(--ak-border)] text-xs cursor-pointer"
              >
                {showScopeChatMedia ? 'Hide Media' : '+ Media'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const txt = scopeChatMsg.trim();
                  const hasM = Boolean(scopeChatMedia.videoUrl || scopeChatMedia.imageUrl || scopeChatMedia.documentUrl || scopeChatMedia.linkUrl);
                  if (!txt && !hasM) return;
                  updateSelectedAssoc((a) => ({
                    ...a,
                    scopeChat: [
                      ...a.scopeChat,
                      {
                        id: `sc-${Date.now()}`,
                        senderUid: currentUser.uid,
                        senderName: currentUser.displayName,
                        text: txt || 'Media update',
                        media: hasM ? scopeChatMedia : undefined,
                        editLog: [],
                        createdAt: new Date().toISOString(),
                      },
                    ],
                  }));
                  setScopeChatMsg('');
                  setScopeChatMedia({});
                  setShowScopeChatMedia(false);
                }}
                className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer"
              >
                Send
              </button>
            </div>
          </div>

          {/* Association Decision Ledger (Creator or Elected CEO decides; members contribute & vote) */}
          <DecisionLedgerPanel
            scope="association"
            associationId={selected.id}
            associationName={selected.name}
            canDecide={
              currentUser.uid === selectedCreatorUid ||
              currentUser.uid === selected.leaderUid
            }
            canParticipate={
              selected.memberUids.includes(currentUser.uid) ||
              currentUser.uid === selectedCreatorUid ||
              currentUser.uid === selected.leaderUid
            }
            decisionMakerLabel="Creator / Elected CEO"
            participantLabel="Association Members"
            title={`${selected.name} — Decision Ledger`}
          />
        </div>
      )}

      {/* 4-Tier Profit Allocation & Shareholder Distribution Dialog */}
      {showProfitDialog && selected && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain"
          onClick={() => setShowProfitDialog(false)}
        >
          <div
            className="ak-gold-container rounded-2xl w-full max-w-2xl p-4 sm:p-5 space-y-4 my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[92dvh] overflow-y-auto overflow-x-hidden min-w-0 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#C5A059]/40 pb-2.5">
              <div>
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#9C7A35]" /> {getAssociationBin(selected)} Profit Allocation &amp; Distribution
                </h3>
                <p className="opacity-80">
                  Authorized for Association Creator ({selected.creatorName || selected.leaderName}) &amp; Elected CEO ({selected.leaderName}).
                </p>
              </div>
              <span className="font-mono-num font-bold px-2.5 py-1 rounded bg-white/80 text-[#1A1610]">
                {getAssociationBin(selected)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold block mb-1">Scope / Project</label>
                <select
                  value={distProjectId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setDistProjectId(pid);
                    if (pid === 'all') {
                      const sumCost = selected.projects.reduce((s, p) => s + Number(p.binSpentCostKaram || 0), 0);
                      setDistProjectCostKaram(Number(sumCost.toFixed(2)));
                    } else {
                      const p = selected.projects.find((x) => x.id === pid);
                      setDistProjectCostKaram(Number(p?.binSpentCostKaram || 0));
                      if (p?.investmentRequest?.investorsSharePct !== undefined) {
                        setDistInvestorsPct(p.investmentRequest.investorsSharePct);
                      }
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                >
                  <option value="all">All Association Projects ({selected.projects.length})</option>
                  {selected.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} (BIN Cost: {p.binSpentCostKaram || 0} K)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold block mb-1">Association Income to Allocate (Karam)</label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={allocatedIncomeKaram}
                  onChange={(e) => setAllocatedIncomeKaram(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">1. Market Project Cost Logged in Karam (BIN)</label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={distProjectCostKaram}
                  onChange={(e) => setDistProjectCostKaram(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">
                  2. Investors Allocation (% out of 100%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={distInvestorsPct}
                  onChange={(e) => setDistInvestorsPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">
                  3. Development &amp; Sustainability (% by Leader)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={distSustainabilityPct}
                  onChange={(e) => setDistSustainabilityPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                />
              </div>

              <div className="bg-white/80 text-[#1A1610] rounded-xl p-2.5 border border-[#C5A059] font-mono-num space-y-0.5">
                <div className="flex justify-between">
                  <span>Net Profit (After Cost):</span>
                  <strong>{profitAllocationPreview.distributableAfterCost} K</strong>
                </div>
                {profitAllocationPreview.patentRoyaltyKaram > 0 && (
                  <div className="flex justify-between text-amber-800">
                    <span>Patent Royalty (20% → {profitAllocationPreview.patentOwnerName}):</span>
                    <strong>-{profitAllocationPreview.patentRoyaltyKaram} K</strong>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Distributable After Patent:</span>
                  <strong>{profitAllocationPreview.netProfitAfterPatent} K</strong>
                </div>
                <div className="flex justify-between">
                  <span>Investors ({profitAllocationPreview.investorsPct}%):</span>
                  <strong>{profitAllocationPreview.investorsPool} K</strong>
                </div>
                <div className="flex justify-between">
                  <span>Dev &amp; Sustain ({profitAllocationPreview.sustainabilityPct}%):</span>
                  <strong>{profitAllocationPreview.sustainabilityPool} K</strong>
                </div>
                <div className="flex justify-between text-[#9C7A35]">
                  <span>4. Staff Pool (Leaders 2x / Emp 1x):</span>
                  <strong>{profitAllocationPreview.staffPool} K</strong>
                </div>
              </div>
            </div>

            {/* Patent Commercialization Check & 20% Royalty */}
            <div className="rounded-xl p-3 border border-[#C5A059]/60 bg-white/75 text-[#1A1610] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#9C7A35]" /> Automated Patent Check — Non-Exclusive 20% Profit-Share (Not Exclusive)
                </div>
                <button
                  type="button"
                  disabled={distCheckingPatent}
                  onClick={() => {
                    const p = selected.projects.find((x) => x.id === distProjectId);
                    void runAssociationPatentCheck(p?.title || selected.name, p?.description || selected.entityCategory);
                  }}
                  className="ak-gold-btn px-3 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {distCheckingPatent ? 'Checking Patents...' : 'Run Patent Check'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={distLinkedProductId}
                  onChange={(e) => {
                    const prodId = e.target.value;
                    setDistLinkedProductId(prodId);
                    const found = physicalProducts.find((x) => x.id === prodId);
                    if (found?.patentInfo) {
                      setDistPatentInfo(found.patentInfo);
                    } else if (found) {
                      setDistPatentInfo({
                        isPatented: true,
                        patentStatusLabel: `Non-Exclusive Profit-Share (${found.engineerName})`,
                        patentOwnerName: found.engineerName,
                        patentOwnerUid: found.engineerUid,
                        patentOwnerUin: found.engineerUin,
                        patentNumberOrRef: found.id,
                        patentSummary: `Engineering blueprint "${found.title}" commercialized through ${selected.name} under a non-exclusive 20% profit-share record (not exclusive).`,
                        royaltySharePct: 20,
                        patentSource: 'creator_claimed',
                        checkedAt: new Date().toISOString(),
                      });
                    } else {
                      setDistPatentInfo(null);
                    }
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059] text-[11px]"
                >
                  <option value="">Link Engineering Blueprint Patent (Optional)...</option>
                  {physicalProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} — {p.patentInfo?.patentOwnerName || p.engineerName} ({p.patentInfo?.patentOwnerUin || p.engineerUin})
                    </option>
                  ))}
                </select>
                {distPatentInfo && (
                  <div className="px-2.5 py-1.5 rounded-lg border border-[#C5A059]/60 bg-amber-50/70 text-[11px]">
                    <strong>{distPatentInfo.patentStatusLabel}</strong> · Owner: {distPatentInfo.patentOwnerName}
                    {profitAllocationPreview.isSelfOwnedPatent
                      ? ' (Owned by Association — 0% external deduction)'
                      : distPatentInfo.isPatented
                        ? ` (20% = ${profitAllocationPreview.patentRoyaltyKaram} K)`
                        : ' (Unpatented — 0% deduction)'}
                  </div>
                )}
              </div>
              {distPatentInfo?.patentSummary && (
                <p className="text-[11px] opacity-80">{distPatentInfo.patentSummary}</p>
              )}
            </div>

            {!profitAllocationPreview.pctSumValid && (
              <p className="text-red-700 font-bold">
                Investors % + Development &amp; Sustainability % cannot exceed 100%.
              </p>
            )}

            {/* Recorded Investors Auto-Calculated Share Breakdown */}
            <div className="space-y-1.5">
              <p className="font-bold">
                Investors Pool Breakdown ({profitAllocationPreview.investorEntries.length} Investors · Total Invested: {profitAllocationPreview.totalInvestedPool} K)
              </p>
              {profitAllocationPreview.investorEntries.length === 0 ? (
                <p className="opacity-75">No recorded investors on selected project(s) — investor share carries into staff pool.</p>
              ) : (
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {profitAllocationPreview.investorEntries.map((inv) => (
                    <div key={inv.recipientUid} className="bg-white/80 text-[#1A1610] p-2 rounded-lg flex items-center justify-between">
                      <span>
                        <strong>{inv.recipientName}</strong> ({inv.recipientUin}) · {inv.shareLabel}
                      </span>
                      <span className="font-mono-num font-bold">{inv.amountKaram} K</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Staff Breakdown (Leaders 2x / Employees 1x) */}
            <div className="space-y-1.5">
              <p className="font-bold">
                Staff Pool Breakdown — Leaders (2x) vs Employees (1x)
              </p>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {profitAllocationPreview.staffEntries.map((s) => (
                  <div key={s.recipientUid} className="bg-white/80 text-[#1A1610] p-2 rounded-lg flex items-center justify-between">
                    <div>
                      <strong>{s.recipientName}</strong> ({s.recipientUin})
                      <span className="ml-2 text-[#9C7A35] font-semibold">{s.shareLabel}</span>
                    </div>
                    <span className="font-mono-num font-bold">{s.amountKaram} K</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#C5A059]/40">
              <button type="button" onClick={() => setShowProfitDialog(false)} className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                disabled={!canManageAssocBin || !profitAllocationPreview.pctSumValid}
                onClick={() => void handleDistributeProfits()}
                className="ak-gold-btn px-4 py-2 rounded-lg text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Execute Profit Distribution
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
