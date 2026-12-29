import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Save,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  XCircle,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { buildPayLinkFromRecord } from '../lib/akrmnaPayLinks';
import {
  buildCommunityLinkGenEmbedSnippet,
  buildCommunityLinkGeneratorUrl,
  computeCommunityFee,
  formatCommunityFeeLabel,
} from '../lib/communityPayDomain';
import { CommunityPayLinkGenerator } from './CommunityPayLinkGenerator';
import type { AkrmnaPayLink, CommunityFeeMode, CommunityPayLinkStatus } from '../types/akrmna';

interface CommunityPidManagerPanelProps {
  onPreviewCheckout?: (link: AkrmnaPayLink) => void;
}

export const CommunityPidManagerPanel: React.FC<CommunityPidManagerPanelProps> = ({ onPreviewCheckout }) => {
  const {
    currentUser,
    isAdminUser,
    payPlatforms,
    payLinks,
    updatePayPlatformCommunitySettings,
    moderateCommunityPayLink,
    blockCommunityUinOnPid,
    unblockCommunityUinOnPid,
    showToast,
  } = useAkrmna();

  const ownedPlatforms = useMemo(
    () => payPlatforms.filter((p) => p.ownerUid === currentUser.uid || isAdminUser),
    [payPlatforms, currentUser.uid, isAdminUser]
  );

  const [selectedPlatId, setSelectedPlatId] = useState<string>('');
  const activePlat = useMemo(
    () => ownedPlatforms.find((p) => p.id === selectedPlatId) || ownedPlatforms[0],
    [ownedPlatforms, selectedPlatId]
  );

  // Settings drafts
  const [domainDraft, setDomainDraft] = useState('');
  const [enabledDraft, setEnabledDraft] = useState(true);
  const [feeModeDraft, setFeeModeDraft] = useState<CommunityFeeMode>('none');
  const [feeValueDraft, setFeeValueDraft] = useState('0');
  const [savingSettings, setSavingSettings] = useState(false);

  // Queue filter & per-link moderation drafts
  const [statusFilter, setStatusFilter] = useState<'ALL' | CommunityPayLinkStatus>('Pending');
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [feeOverrideDrafts, setFeeOverrideDrafts] = useState<
    Record<string, { mode: CommunityFeeMode; value: string }>
  >({});

  // Manual block UIN form
  const [blockUinInput, setBlockUinInput] = useState('');
  const [blockReasonInput, setBlockReasonInput] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!activePlat) return;
    setSelectedPlatId(activePlat.id);
    setDomainDraft(activePlat.platformDomain || '');
    setEnabledDraft(activePlat.communityLinksEnabled !== false);
    setFeeModeDraft(activePlat.communityFeeMode || 'none');
    setFeeValueDraft(String(activePlat.communityFeeValue ?? 0));
  }, [activePlat?.id]);

  const pidCommunityLinks = useMemo(() => {
    if (!activePlat) return [];
    return payLinks
      .filter((l) => l.isCommunityLink && l.pid?.toUpperCase() === activePlat.pid.toUpperCase())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [payLinks, activePlat]);

  const filteredLinks = useMemo(() => {
    if (statusFilter === 'ALL') return pidCommunityLinks;
    return pidCommunityLinks.filter((l) => (l.approvalStatus || 'Pending') === statusFilter);
  }, [pidCommunityLinks, statusFilter]);

  const pendingCount = useMemo(
    () => pidCommunityLinks.filter((l) => (l.approvalStatus || 'Pending') === 'Pending').length,
    [pidCommunityLinks]
  );

  const generatorUrl = useMemo(() => {
    if (!activePlat) return '';
    return buildCommunityLinkGeneratorUrl({
      pid: activePlat.pid,
      allowedDomain: activePlat.platformDomain,
    });
  }, [activePlat]);

  const embedSnippet = useMemo(() => {
    if (!activePlat) return '';
    return buildCommunityLinkGenEmbedSnippet({
      pid: activePlat.pid,
      platformName: activePlat.platformName,
      platformDomain: activePlat.platformDomain,
    });
  }, [activePlat]);

  const handleCopyText = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(`Copied ${label}.`, 'success');
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      showToast(`Could not copy ${label}.`, 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlat) return;
    setSavingSettings(true);
    try {
      await updatePayPlatformCommunitySettings(activePlat.id, {
        platformDomain: domainDraft,
        communityLinksEnabled: enabledDraft,
        communityFeeMode: feeModeDraft,
        communityFeeValue: Number(feeValueDraft || 0),
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleManualBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlat || !blockUinInput.trim()) return;
    const ok = await blockCommunityUinOnPid(activePlat.id, blockUinInput, blockReasonInput);
    if (ok) {
      setBlockUinInput('');
      setBlockReasonInput('');
    }
  };

  const statusBadge = (status?: string) => {
    switch (status) {
      case 'Approved':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 border border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3" /> Approved
          </span>
        );
      case 'Rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-700 border border-rose-500/30">
            <XCircle className="w-3 h-3" /> Rejected
          </span>
        );
      case 'Blocked':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-600/20 text-red-800 border border-red-600/40">
            <ShieldAlert className="w-3 h-3" /> Blocked
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-800 border border-amber-500/40">
            <Clock className="w-3 h-3" /> Pending
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Main User PID Controls & Approvals */}
      {ownedPlatforms.length === 0 ? (
        <div className="rounded-2xl border border-[#C5A059] bg-[var(--ak-surface)] p-5 text-xs space-y-1.5">
          <h3 className="font-bold text-sm">Own a PID to Host a Community Link Generator</h3>
          <p className="opacity-75">
            Register a Platform ID (PID) under <strong>Options 1 &amp; 2: PID &amp; Products</strong> first to configure your platform domain, set your optional percentage or fixed Karam fee cut, embed the Community Link Generator on your site, and approve/reject/block member links.
          </p>
        </div>
      ) : (
        activePlat && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* PID Community Settings & Embed Code */}
            <div className="lg:col-span-5 rounded-2xl border border-[#C5A059] bg-[var(--ak-surface)] p-5 space-y-4">
              <div className="space-y-2">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#9C7A35]" /> PID Community Link Settings
                </h3>
                <select
                  value={activePlat.id}
                  onChange={(e) => setSelectedPlatId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-bg)] text-xs font-semibold"
                >
                  {ownedPlatforms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.pid} · {p.platformName} ({p.ownerUin})
                    </option>
                  ))}
                </select>
              </div>

              <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-3 text-xs">
                <label className="space-y-1 block">
                  <span className="font-semibold opacity-80 flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-[#9C7A35]" /> Authorized Platform Domain
                  </span>
                  <input
                    type="text"
                    value={domainDraft}
                    onChange={(e) => setDomainDraft(e.target.value)}
                    placeholder="myplatform.com"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-bg)] font-mono-num"
                  />
                  <span className="text-[11px] opacity-65">
                    Allows this domain and its subdomains (*.{domainDraft || 'myplatform.com'}) only. External domains are blocked.
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer py-1">
                  <input
                    type="checkbox"
                    checked={enabledDraft}
                    onChange={(e) => setEnabledDraft(e.target.checked)}
                  />
                  <span className="font-semibold">Allow community members to submit links under this PID</span>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="font-semibold opacity-80">PID Fee Cut Type</span>
                    <select
                      value={feeModeDraft}
                      onChange={(e) => setFeeModeDraft(e.target.value as CommunityFeeMode)}
                      className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-bg)]"
                    >
                      <option value="none">No Fee (0%)</option>
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Karam (K)</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold opacity-80">
                      {feeModeDraft === 'percentage' ? 'Percent (0–99%)' : 'Amount (Karam)'}
                    </span>
                    <input
                      type="number"
                      min="0"
                      max={feeModeDraft === 'percentage' ? 99 : 100000}
                      step="0.01"
                      disabled={feeModeDraft === 'none'}
                      value={feeModeDraft === 'none' ? '0' : feeValueDraft}
                      onChange={(e) => setFeeValueDraft(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-bg)] font-mono-num disabled:opacity-45"
                    />
                  </label>
                </div>

                <p className="text-[11px] opacity-75">
                  Buyers pay the member&apos;s locked UIN directly. Your fee cut ({formatCommunityFeeLabel(feeModeDraft, Number(feeValueDraft))}) is deducted from that payment and routed straight to your UIN (<span className="font-mono-num font-bold">{activePlat.ownerUin}</span>).
                </p>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full ak-gold-btn py-2 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> {savingSettings ? 'Saving...' : 'Save PID Community Settings'}
                </button>
              </form>

              {/* Standalone URL & Platform Iframe Embed Snippet */}
              <div className="border-t border-[var(--ak-border)] pt-3 space-y-2.5 text-xs">
                <p className="font-bold flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-[#9C7A35]" /> Place Generator on Your Platform
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyText(generatorUrl, 'genUrl', 'Generator URL')}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer hover:bg-[#C5A059]/10"
                  >
                    {copiedKey === 'genUrl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    Copy Generator URL
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(embedSnippet, 'embed', 'Embed Snippet')}
                    className="flex-1 ak-gold-btn px-3 py-1.5 rounded-lg font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'embed' ? <Check className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
                    Copy Embed Code
                  </button>
                </div>
                <pre className="p-2.5 rounded-lg bg-black/5 border border-[var(--ak-border)] text-[10px] font-mono-num overflow-x-auto max-h-28 whitespace-pre-wrap break-all">
                  {embedSnippet}
                </pre>
              </div>
            </div>

            {/* Approvals Queue & Blocked UINs */}
            <div className="lg:col-span-7 space-y-5">
              {/* Approvals Queue */}
              <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-base">
                      Approval Queue · {activePlat.pid}
                      {pendingCount > 0 && (
                        <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[11px] font-mono-num">
                          {pendingCount} pending
                        </span>
                      )}
                    </h3>
                    <p className="text-[11px] opacity-70">
                      Review member UIN, locked price, purpose, and invoice domain before approving or blocking.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(['Pending', 'Approved', 'Rejected', 'Blocked', 'ALL'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setStatusFilter(tab)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          statusFilter === tab ? 'ak-gold-btn' : 'border border-[var(--ak-border)] hover:border-[#C5A059]'
                        }`}
                      >
                        {tab === 'ALL' ? `All (${pidCommunityLinks.length})` : tab}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredLinks.length === 0 ? (
                  <p className="text-xs opacity-65 py-4 text-center">
                    No {statusFilter === 'ALL' ? '' : statusFilter.toLowerCase()} community links under {activePlat.pid}.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                    {filteredLinks.map((link) => {
                      const override = feeOverrideDrafts[link.id] || {
                        mode: link.communityFeeMode ?? activePlat.communityFeeMode ?? 'none',
                        value: String(link.communityFeeValue ?? activePlat.communityFeeValue ?? 0),
                      };
                      const preview = computeCommunityFee(
                        Number(link.amountKaram || 0),
                        override.mode,
                        Number(override.value || 0)
                      );
                      return (
                        <div
                          key={link.id}
                          className="rounded-xl border border-[var(--ak-border)] bg-[var(--ak-bg)]/40 p-3.5 text-xs space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-mono-num font-bold">
                              {link.issuerName} ({link.issuerUin}) · {link.amountKaram?.toFixed(2)} K
                            </div>
                            {statusBadge(link.approvalStatus)}
                          </div>
                          <p className="opacity-90 font-medium">{link.reference}</p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono-num opacity-75">
                            <span>Option: {link.optionType}</span>
                            <span>Invoice Domain: {link.allowedDomain}</span>
                            <span>ID: {link.id}</span>
                          </div>

                          {/* Optional Fee Override before Approve */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end pt-1">
                            <label className="space-y-0.5 text-[11px]">
                              <span className="opacity-70">Fee Cut Mode</span>
                              <select
                                value={override.mode}
                                onChange={(e) =>
                                  setFeeOverrideDrafts((prev) => ({
                                    ...prev,
                                    [link.id]: { ...override, mode: e.target.value as CommunityFeeMode },
                                  }))
                                }
                                className="w-full px-2 py-1 rounded border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                              >
                                <option value="none">No Fee</option>
                                <option value="percentage">Percent (%)</option>
                                <option value="fixed">Fixed K</option>
                              </select>
                            </label>
                            <label className="space-y-0.5 text-[11px]">
                              <span className="opacity-70">Fee Value</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                disabled={override.mode === 'none'}
                                value={override.mode === 'none' ? '0' : override.value}
                                onChange={(e) =>
                                  setFeeOverrideDrafts((prev) => ({
                                    ...prev,
                                    [link.id]: { ...override, value: e.target.value },
                                  }))
                                }
                                className="w-full px-2 py-1 rounded border border-[var(--ak-border)] bg-[var(--ak-surface)] font-mono-num disabled:opacity-45"
                              />
                            </label>
                            <div className="text-[11px] font-mono-num bg-[#C5A059]/10 border border-[#C5A059]/30 px-2 py-1 rounded">
                              Fee: <b>{preview.feeKaram.toFixed(2)} K</b> → Net: <b className="text-emerald-700">{preview.netToMemberKaram.toFixed(2)} K</b>
                            </div>
                          </div>

                          <input
                            type="text"
                            maxLength={240}
                            placeholder="Optional note / rejection or block reason..."
                            value={reasonDrafts[link.id] ?? link.rejectionReason ?? ''}
                            onChange={(e) => setReasonDrafts((prev) => ({ ...prev, [link.id]: e.target.value }))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] text-[11px]"
                          />

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void moderateCommunityPayLink(link.id, 'Approved', {
                                  communityFeeMode: override.mode,
                                  communityFeeValue: Number(override.value || 0),
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-emerald-800"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void moderateCommunityPayLink(link.id, 'Rejected', {
                                  reason: reasonDrafts[link.id] || 'Rejected by PID owner',
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-rose-800"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                            {link.issuerUid !== activePlat.ownerUid && (
                              <button
                                type="button"
                                onClick={() =>
                                  void blockCommunityUinOnPid(
                                    activePlat.id,
                                    link.issuerUin,
                                    reasonDrafts[link.id] || 'Blocked from PID community links'
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg border border-red-500/60 text-red-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-red-500/10"
                              >
                                <Ban className="w-3.5 h-3.5" /> Block {link.issuerUin}
                              </button>
                            )}
                            {link.approvalStatus === 'Approved' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyText(buildPayLinkFromRecord(link), link.id, 'payment link')
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  {copiedKey === link.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                  Copy Link
                                </button>
                                {onPreviewCheckout && (
                                  <button
                                    type="button"
                                    onClick={() => onPreviewCheckout(link)}
                                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <ExternalLink className="w-3 h-3" /> Test Checkout
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Blocked UINs Manager */}
              <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3 text-xs">
                <h4 className="font-bold text-sm flex items-center gap-1.5">
                  <Ban className="w-4 h-4 text-red-600" /> Blocked UINs on {activePlat.pid} (
                  {(activePlat.blockedCommunityUins || []).length})
                </h4>
                <form onSubmit={(e) => void handleManualBlock(e)} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="UIN to block..."
                    value={blockUinInput}
                    onChange={(e) => setBlockUinInput(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-bg)] font-mono-num"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Reason (optional)"
                    value={blockReasonInput}
                    onChange={(e) => setBlockReasonInput(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-bg)]"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-red-700 text-white font-bold cursor-pointer hover:bg-red-800"
                  >
                    Block UIN
                  </button>
                </form>

                {(activePlat.blockedCommunityUins || []).length === 0 ? (
                  <p className="opacity-65">No UINs are currently blocked from using {activePlat.pid}.</p>
                ) : (
                  <div className="space-y-2">
                    {(activePlat.blockedCommunityUins || []).map((entry) => (
                      <div
                        key={entry.uin}
                        className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-red-400/30 bg-red-500/5"
                      >
                        <div>
                          <span className="font-mono-num font-bold">{entry.uin}</span>
                          {entry.name && <span className="opacity-80"> · {entry.name}</span>}
                          {entry.reason && <p className="text-[11px] opacity-75">{entry.reason}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => void unblockCommunityUinOnPid(activePlat.id, entry.uin)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-emerald-800"
                        >
                          <Unlock className="w-3 h-3" /> Unblock
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}

      {/* Community Member Generator (Available to all signed-in users right here!) */}
      <CommunityPayLinkGenerator initialPid={activePlat?.pid} />
    </div>
  );
};
