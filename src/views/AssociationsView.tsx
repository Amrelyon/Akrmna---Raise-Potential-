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
  ShoppingBag,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TrendingUp,
  Users,
  Vote,
  Wrench,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAkrmna } from '../context/AkrmnaContext';
import { UserBadge } from '../components/UserBadge';
import { MediaAttachmentFields, MediaBlock, sanitizeHttpUrl } from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';
import type { Association, MediaAttachment, StepGuideItem } from '../types/akrmna';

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
    payKaram,
    addOrUpdateMapPin,
    submitReport,
    showToast,
    syncRecordToFirestore,
  } = useAkrmna();

  const [selectedId, setSelectedId] = useState<string>(associations[0]?.id || '');
  const [viewMode, setViewMode] = useState<'associations' | 'investments'>('associations');
  const [showCreateAssoc, setShowCreateAssoc] = useState(false);
  const [newAssocName, setNewAssocName] = useState('');
  const [newAssocCat, setNewAssocCat] = useState<Association['entityCategory']>('Work');

  // Create Project / Function / Multi-Step Guide / Investment / Expense states
  const [showNewProj, setShowNewProj] = useState(false);
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [newProjMedia, setNewProjMedia] = useState<MediaAttachment>({});
  const [guideBuilders, setGuideBuilders] = useState<Record<string, ProjectGuideBuilderDraft>>({});
  const [newInvInputs, setNewInvInputs] = useState<Record<string, { goal: number; sharePct: number; videoUrl: string; studyUrl: string }>>({});
  const [assocExpenseTitle, setAssocExpenseTitle] = useState('');
  const [assocExpenseCost, setAssocExpenseCost] = useState(50);

  // Profit distribution batch dialog
  const [showProfitDialog, setShowProfitDialog] = useState(false);
  const [profitPoolKaram, setProfitPoolKaram] = useState(300);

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

  const selected = useMemo(
    () => associations.find((a) => a.id === selectedId) || associations[0],
    [associations, selectedId]
  );

  const updateSelectedAssoc = (updater: (assoc: Association) => Association) => {
    if (!selected) return;
    const updated = updater(selected);
    setAssociations((prev) => prev.map((a) => (a.id === selected.id ? updated : a)));
    void syncRecordToFirestore('association', updated.id, updated.name, updated, Boolean(updated.isMock), updated.leaderUid);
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
    const created: Association = {
      id,
      name: newAssocName.trim(),
      entityCategory: newAssocCat,
      country: currentUser.country,
      city: currentUser.city,
      district: currentUser.district,
      lat,
      lng,
      leaderUid: currentUser.uid,
      leaderUin: currentUser.uin,
      leaderName: currentUser.displayName,
      memberUids: [currentUser.uid],
      pendingRequestUids: [],
      leaderVotes: { [currentUser.uid]: currentUser.uid },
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
      description: `${created.entityCategory} Association Entity in ${created.city}`,
      lat,
      lng,
      scope: 'City',
      country: created.country,
      city: created.city,
      district: created.district,
      expiresAt: new Date(Date.now() + 365 * 86400000).toISOString(),
      createdAt: new Date().toISOString(),
      isMock: false,
      linkedEntityId: id,
    });
    setNewAssocName('');
    setShowCreateAssoc(false);
    showToast(`Created Association "${created.name}" & pinned as Entity on Front Map.`, 'success');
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
    showToast('Updated your 1 changeable Association Leader vote.', 'success');
  };

  const profitShares = useMemo(() => {
    if (!selected) return [];
    const scopeLeaderUids = new Set(selected.areaScopes.map((s) => s.scopeLeaderUid));
    const weights = selected.memberUids.map((uid) => {
      const u = users.find((x) => x.uid === uid);
      const isScopeLeader = scopeLeaderUids.has(uid);
      return {
        uid,
        uin: u?.uin || uid,
        name: u?.displayName || uid,
        isScopeLeader,
        weight: isScopeLeader ? 2 : 1,
      };
    });
    const totalWeight = weights.reduce((s, w) => s + w.weight, 0) || 1;
    return weights.map((w) => ({
      ...w,
      payoutKaram: Number(((profitPoolKaram * w.weight) / totalWeight).toFixed(2)),
    }));
  }, [selected, users, profitPoolKaram]);

  const handleDistributeProfits = async () => {
    for (const share of profitShares) {
      if (share.uin === currentUser.uin) continue;
      await payKaram({
        toUin: share.uin,
        toName: share.name,
        amountKaram: share.payoutKaram,
        type: 'BatchPay',
        description: `${selected.name} Profit Share (${share.isScopeLeader ? '2x Scope Leader' : '1x Member'})`,
        scope: 'City',
      });
    }
    setShowProfitDialog(false);
    showToast('Executed Association Profit Distribution Batch (Scope Leaders 2x share).', 'success');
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

  const allInvestments = useMemo(
    () =>
      associations.flatMap((a) =>
        a.projects
          .filter((p) => Boolean(p.investmentRequest))
          .map((p) => ({ assoc: a, proj: p, inv: p.investmentRequest! }))
      ),
    [associations]
  );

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
                {associations.map((a) => (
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
            </select>
          </div>
          <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer">
            Launch & Pin Entity
          </button>
        </form>
      )}

      {viewMode === 'associations' && selected && (
        <div className="space-y-6">
          {/* Header Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 ak-gold-container rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#9C7A35]">
                    {selected.entityCategory} Entity · {selected.city}, {selected.country}
                  </span>
                  <h2 className="text-2xl font-bold mt-0.5">{selected.name}</h2>
                  <p className="text-xs opacity-80 mt-1">
                    Elected Leader: <strong>{selected.leaderName} ({selected.leaderUin})</strong> · {selected.memberUids.length} Members
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowProfitDialog(true)}
                  className="ak-gold-btn px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Coins className="w-4 h-4" /> Distribute Profits (2x Scope Leaders)
                </button>
              </div>

              {/* 1 Changeable Leader Vote + Area Scopes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#C5A059]/40">
                <div className="bg-white/75 rounded-xl p-3 space-y-2">
                  <p className="text-xs font-bold flex items-center gap-1.5">
                    <Vote className="w-3.5 h-3.5 text-[#9C7A35]" /> Leader Election (1 Changeable Vote)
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
                </div>

                <div className="bg-white/75 rounded-xl p-3 space-y-2">
                  <p className="text-xs font-bold flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-[#9C7A35]" /> Area Scope Leaders (2x Share)
                  </p>
                  {selected.areaScopes.map((sc, i) => (
                    <div key={i} className="text-xs">
                      <strong>{sc.scopeName}:</strong> {sc.scopeLeaderName} ({sc.city}, {sc.country})
                    </div>
                  ))}
                  {!selected.memberUids.includes(currentUser.uid) && (
                    <button
                      type="button"
                      onClick={() => {
                        updateSelectedAssoc((a) => ({
                          ...a,
                          memberUids: [...a.memberUids, currentUser.uid],
                        }));
                        showToast(`Joined ${selected.name}.`, 'success');
                      }}
                      className="ak-gold-btn px-3 py-1 rounded text-xs cursor-pointer"
                    >
                      Join Association
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Automated Income vs Cost Chart */}
            <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-sm flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[#C5A059]" /> Income vs Spending (K)
                </h3>
                <span className="font-mono-num text-xs font-bold text-emerald-500">
                  Net +{selected.totalIncomeKaram - selected.totalSpendingKaram} K
                </span>
              </div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[
                      { name: 'Income', value: selected.totalIncomeKaram },
                      { name: 'Spending', value: selected.totalSpendingKaram },
                      { name: 'Net Profit', value: Math.max(0, selected.totalIncomeKaram - selected.totalSpendingKaram) },
                    ]}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#C5A059" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Association Purchase / Expense Logger + New Project Button */}
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <span className="font-bold">Record Association Purchase / Spending:</span>
              <input
                type="text"
                value={assocExpenseTitle}
                onChange={(e) => setAssocExpenseTitle(e.target.value)}
                placeholder="Equipment / Material purchase..."
                className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
              />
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
                  if (!assocExpenseTitle.trim()) return;
                  const ok = await payKaram({
                    toUin: 'AKRMNA-MARKETPLACE',
                    toName: assocExpenseTitle.trim(),
                    amountKaram: Number(assocExpenseCost),
                    type: 'MarketplaceOrder',
                    description: `Association Purchase (${selected.name}): ${assocExpenseTitle.trim()}`,
                    scope: 'City',
                  });
                  if (!ok) return;
                  updateSelectedAssoc((a) => ({
                    ...a,
                    totalSpendingKaram: a.totalSpendingKaram + Number(assocExpenseCost),
                  }));
                  setAssocExpenseTitle('');
                }}
                className="ak-gold-btn px-3 py-1.5 rounded cursor-pointer"
              >
                Log Purchase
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
            <div key={proj.id} className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#C5A059] font-semibold flex items-center gap-1">
                      <FolderKanban className="w-3.5 h-3.5" /> Association Project
                    </span>
                    <h3 className="text-xl font-bold mt-0.5">{proj.title}</h3>
                    <p className="text-sm opacity-80">{proj.description}</p>
                  </div>
                </div>
                <MediaBlock media={proj.media} compact />
                <ParticipationControls
                  compact
                  isOwner={selected.leaderUid === currentUser.uid}
                  isAdmin={isAdminUser}
                  hasChildParticipation={proj.functions.length > 0 || Boolean(proj.investmentRequest)}
                  editLog={proj.editLog}
                  initialTitle={proj.title}
                  initialMedia={{ text: proj.description, ...(proj.media || {}) }}
                  onSaveEdit={(nextMedia, summary, nextTitle) => {
                    updateSelectedAssoc((a) => ({
                      ...a,
                      projects: a.projects.map((p) =>
                        p.id !== proj.id
                          ? p
                          : {
                              ...p,
                              title: nextTitle || p.title,
                              description: nextMedia.text || p.description,
                              media: { ...nextMedia, text: undefined },
                              editLog: [
                                ...(p.editLog || []),
                                {
                                  editedAt: new Date().toISOString(),
                                  editorName: currentUser.displayName,
                                  editorUin: currentUser.uin,
                                  summary,
                                  previousText: p.description,
                                },
                              ],
                            }
                      ),
                    }));
                    showToast('Project updated & logged.', 'success');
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
                        initialMedia={{ text: g.steps[0]?.text || '', ...(g.media || {}) }}
                        onSaveEdit={(nextMedia, summary, nextTitle) => {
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
                                                    title: nextTitle || gd.title,
                                                    media: { ...nextMedia, text: undefined },
                                                    steps:
                                                      gd.steps.length > 0 && nextMedia.text
                                                        ? [{ ...gd.steps[0], text: nextMedia.text }, ...gd.steps.slice(1)]
                                                        : gd.steps,
                                                    editLog: [
                                                      ...(gd.editLog || []),
                                                      {
                                                        editedAt: new Date().toISOString(),
                                                        editorName: currentUser.displayName,
                                                        editorUin: currentUser.uin,
                                                        summary,
                                                        previousText: gd.title,
                                                      },
                                                    ],
                                                  }
                                            ),
                                          }
                                    ),
                                  }
                            ),
                          }));
                          showToast('Guide updated & logged.', 'success');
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
        </div>
      )}

      {/* Profit Distribution Batch Dialog */}
      {showProfitDialog && selected && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowProfitDialog(false)}>
          <div className="ak-gold-container rounded-2xl w-full max-w-lg p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Users className="w-5 h-5 text-[#9C7A35]" /> Profit Distribution Batch (2x Area Scope Leaders)
            </h3>
            <div>
              <label className="text-xs font-semibold block mb-1">Total Distributable Profit Pool (Karam)</label>
              <input
                type="number"
                value={profitPoolKaram}
                onChange={(e) => setProfitPoolKaram(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num text-sm"
              />
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
              {profitShares.map((s) => (
                <div key={s.uid} className="bg-white/80 p-2.5 rounded-lg flex items-center justify-between">
                  <div>
                    <strong>{s.name}</strong> ({s.uin})
                    <span className="ml-2 text-[#9C7A35] font-semibold">
                      {s.isScopeLeader ? '2x Scope Leader' : '1x Member'}
                    </span>
                  </div>
                  <span className="font-mono-num font-bold">{s.payoutKaram} K</span>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowProfitDialog(false)} className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={() => void handleDistributeProfits()} className="ak-gold-btn px-4 py-2 rounded-lg text-xs flex items-center gap-1 cursor-pointer">
                <CheckCircle2 className="w-3.5 h-3.5" /> Execute Batch Payout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
