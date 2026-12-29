import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Globe,
  Link2,
  Lock,
  LogIn,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { buildPayLinkFromRecord } from '../lib/akrmnaPayLinks';
import {
  computeCommunityFee,
  formatCommunityFeeLabel,
  isDomainAllowedForPlatform,
  isOriginAllowedForDomain,
  isValidDomainHostname,
  normalizeDomain,
} from '../lib/communityPayDomain';
import { AkrmnaLogo } from './AkrmnaLogo';
import type { AkrmnaPayLink } from '../types/akrmna';

interface CommunityPayLinkGeneratorProps {
  initialPid?: string;
  initialDomain?: string;
  parentOrigin?: string;
  standalone?: boolean;
  onCreated?: (link: AkrmnaPayLink) => void;
  onClose?: () => void;
}

export const CommunityPayLinkGenerator: React.FC<CommunityPayLinkGeneratorProps> = ({
  initialPid,
  initialDomain,
  parentOrigin,
  standalone = false,
  onCreated,
  onClose,
}) => {
  const {
    currentUser,
    isSignedIn,
    hasLivePicture,
    openLivePicturePrompt,
    signInWithGoogle,
    payPlatforms,
    payLinks,
    createCommunityPayLink,
    deletePayLink,
    showToast,
  } = useAkrmna();

  const eligiblePlatforms = useMemo(() => {
    const list = payPlatforms.filter((p) => p.communityLinksEnabled !== false || p.ownerUid === currentUser.uid);
    if (initialPid) {
      const exact = payPlatforms.find((p) => p.pid.toUpperCase() === initialPid.trim().toUpperCase());
      if (exact && !list.some((p) => p.id === exact.id)) return [exact, ...list];
    }
    return list;
  }, [payPlatforms, currentUser.uid, initialPid]);

  const [selectedPid, setSelectedPid] = useState<string>(() => initialPid?.trim() || '');
  const [optionType, setOptionType] = useState<'Option4' | 'Option5'>('Option5');
  const [amountKaram, setAmountKaram] = useState<string>('25');
  const [purpose, setPurpose] = useState<string>('');
  const [allowedDomain, setAllowedDomain] = useState<string>(() => normalizeDomain(initialDomain));
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastCreated, setLastCreated] = useState<AkrmnaPayLink | null>(null);

  useEffect(() => {
    if (initialPid?.trim()) {
      setSelectedPid(initialPid.trim());
    } else if (!selectedPid && eligiblePlatforms.length > 0) {
      setSelectedPid(eligiblePlatforms[0].pid);
    }
  }, [initialPid, eligiblePlatforms, selectedPid]);

  const activePlatform = useMemo(
    () => payPlatforms.find((p) => p.pid.toUpperCase() === selectedPid.trim().toUpperCase()),
    [payPlatforms, selectedPid]
  );

  useEffect(() => {
    if (activePlatform?.platformDomain && !allowedDomain) {
      setAllowedDomain(normalizeDomain(activePlatform.platformDomain));
    }
  }, [activePlatform?.platformDomain, allowedDomain]);

  const isOwner = Boolean(activePlatform && isSignedIn && activePlatform.ownerUid === currentUser.uid);
  const isBlocked = useMemo(() => {
    if (!activePlatform || !isSignedIn || isOwner) return undefined;
    return (activePlatform.blockedCommunityUins || []).find(
      (b) => b.uin.toUpperCase() === currentUser.uin.toUpperCase() || (b.uid && b.uid === currentUser.uid)
    );
  }, [activePlatform, isSignedIn, isOwner, currentUser.uin, currentUser.uid]);

  const normalizedPlatDomain = normalizeDomain(activePlatform?.platformDomain);
  const normalizedTargetDomain = normalizeDomain(allowedDomain);

  const domainValidation = useMemo(() => {
    if (!normalizedTargetDomain) {
      return { valid: false, message: 'Enter the platform domain or subdomain for this invoice.' };
    }
    if (!isValidDomainHostname(normalizedTargetDomain)) {
      return { valid: false, message: 'Enter a valid hostname (e.g. shop.example.com).' };
    }
    if (normalizedPlatDomain && !isDomainAllowedForPlatform(normalizedTargetDomain, normalizedPlatDomain)) {
      return {
        valid: false,
        message: `Must match "${normalizedPlatDomain}" or a subdomain (*.${normalizedPlatDomain}). External domains are blocked.`,
      };
    }
    return { valid: true, message: '' };
  }, [normalizedTargetDomain, normalizedPlatDomain]);

  const originCheck = useMemo(
    () =>
      isOriginAllowedForDomain({
        parentOrigin,
        referrer: typeof document !== 'undefined' ? document.referrer : '',
        allowedDomain: normalizedTargetDomain || normalizedPlatDomain,
        platformDomain: normalizedPlatDomain,
      }),
    [parentOrigin, normalizedTargetDomain, normalizedPlatDomain]
  );

  const parsedAmount = Number.isFinite(Number(amountKaram)) && Number(amountKaram) > 0 ? Number(amountKaram) : 0;
  const feeSplit = useMemo(
    () => computeCommunityFee(parsedAmount, activePlatform?.communityFeeMode || 'none', activePlatform?.communityFeeValue || 0),
    [parsedAmount, activePlatform?.communityFeeMode, activePlatform?.communityFeeValue]
  );

  const myLinksForPid = useMemo(
    () =>
      payLinks
        .filter(
          (l) =>
            l.isCommunityLink &&
            l.issuerUid === currentUser.uid &&
            (!activePlatform || l.pid?.toUpperCase() === activePlatform.pid.toUpperCase())
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [payLinks, currentUser.uid, activePlatform]
  );

  const handleCopy = async (link: AkrmnaPayLink) => {
    try {
      await navigator.clipboard.writeText(buildPayLinkFromRecord(link));
      setCopiedId(link.id);
      showToast(`Copied payment link ${link.id}.`, 'success');
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast('Could not copy link. Please copy manually.', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      showToast('Please sign in first to generate a UIN-locked community payment link.', 'error');
      return;
    }
    if (!hasLivePicture) {
      openLivePicturePrompt();
      showToast('Complete your live verification picture first to generate Akrmna Pay links.', 'error');
      return;
    }
    if (!activePlatform) {
      showToast('Select a valid PID platform first.', 'error');
      return;
    }
    if (isBlocked) {
      showToast(`Your UIN (${currentUser.uin}) is blocked on PID ${activePlatform.pid}.`, 'error');
      return;
    }
    if (!domainValidation.valid) {
      showToast(domainValidation.message, 'error');
      return;
    }
    if (!originCheck.allowed) {
      showToast(originCheck.reason || 'External domain is blocked.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createCommunityPayLink({
        pid: activePlatform.pid,
        optionType,
        amountKaram: Number(amountKaram),
        reference: purpose,
        allowedDomain: normalizedTargetDomain,
        parentOrigin,
      });
      if (created) {
        setLastCreated(created);
        setPurpose('');
        onCreated?.(created);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBadge = (status?: string) => {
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
            <Clock className="w-3 h-3" /> Pending Approval
          </span>
        );
    }
  };

  const content = (
    <div className="space-y-4">
      {standalone && (
        <div className="ak-gold-container px-4 py-3.5 rounded-2xl flex items-center justify-between gap-3 border border-[#C5A059]/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <AkrmnaLogo size={30} />
            <div className="min-w-0">
              <h2 className="font-cinzel font-bold text-sm sm:text-base truncate">
                Community Payment Link Generator {activePlatform ? `· ${activePlatform.pid}` : ''}
              </h2>
              <p className="text-[11px] opacity-80 truncate">
                Direct-to-member UIN links under {activePlatform?.ownerUin || 'PID owner'}
                {normalizedPlatDomain ? ` · Locked to ${normalizedPlatDomain}` : ''}
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded-lg border border-[#C5A059]/50 text-xs font-semibold cursor-pointer hover:bg-black/5"
            >
              Close
            </button>
          )}
        </div>
      )}

      {/* Origin / Domain Lock Alert */}
      {!originCheck.allowed && (
        <div className="rounded-xl bg-red-50 border-2 border-red-400 text-red-900 p-4 text-xs flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-sm">External Domain Blocked</p>
            <p>{originCheck.reason}</p>
            <p className="opacity-80">
              This generator can only run directly on Akrmna or inside an authorized iframe on{' '}
              <span className="font-mono-num font-bold">{normalizedPlatDomain || normalizedTargetDomain}</span> or its subdomains.
            </p>
          </div>
        </div>
      )}

      {/* Blocked UIN Notice */}
      {isBlocked && (
        <div className="rounded-xl bg-red-50 border border-red-300 text-red-900 p-4 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Your UIN ({currentUser.uin}) Is Blocked on PID {activePlatform?.pid}</p>
            <p>
              The main PID owner ({activePlatform?.ownerUin}) has blocked your UIN from generating or using community payment links under this platform.
              {isBlocked.reason ? ` Reason: ${isBlocked.reason}` : ''}
            </p>
          </div>
        </div>
      )}

      {/* Sign-in Prompt */}
      {!isSignedIn ? (
        <div className="rounded-2xl border border-[#C5A059] bg-[var(--ak-surface)] p-5 text-center space-y-3">
          <ShieldCheck className="w-8 h-8 mx-auto text-[#9C7A35]" />
          <h3 className="font-bold text-sm">Sign in to Lock Your Payment Link to Your UIN</h3>
          <p className="text-xs opacity-75 max-w-md mx-auto">
            Every community link is permanently locked to your verified Akrmna UIN so payments go directly to you (minus any PID fee set by the main user).
          </p>
          <button
            type="button"
            disabled={signingIn}
            onClick={async () => {
              setSigningIn(true);
              try {
                await signInWithGoogle();
              } finally {
                setSigningIn(false);
              }
            }}
            className="ak-gold-btn px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" /> {signingIn ? 'Opening Sign-In...' : 'Sign in with Google'}
          </button>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="rounded-2xl border border-[#C5A059] bg-[var(--ak-surface)] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ak-border)] pb-3">
            <div>
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <Link2 className="w-4 h-4 text-[#9C7A35]" /> Generate Community Payment Link
              </h3>
              <p className="text-[11px] opacity-75">
                Locked directly to your UIN — payments go straight to your wallet, not the PID owner.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#C5A059]/15 border border-[#C5A059]/40 text-xs font-mono-num font-bold">
              <Lock className="w-3 h-3 text-[#9C7A35]" /> Receiver UIN: {currentUser.uin}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold opacity-80">Host Platform (PID)</span>
              {initialPid && activePlatform ? (
                <div className="px-3 py-2 rounded-lg border border-[#C5A059]/60 bg-[#C5A059]/10 font-mono-num font-bold">
                  {activePlatform.pid} · {activePlatform.platformName}
                </div>
              ) : (
                <select
                  value={selectedPid}
                  onChange={(e) => {
                    const nextPid = e.target.value;
                    setSelectedPid(nextPid);
                    const matched = payPlatforms.find((p) => p.pid.toUpperCase() === nextPid.toUpperCase());
                    if (matched?.platformDomain) setAllowedDomain(normalizeDomain(matched.platformDomain));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-bg)]"
                  required
                >
                  <option value="">Select a PID...</option>
                  {eligiblePlatforms.map((p) => (
                    <option key={p.id} value={p.pid}>
                      {p.pid} · {p.platformName} ({p.ownerUin})
                    </option>
                  ))}
                </select>
              )}
              {activePlatform && (
                <p className="text-[11px] opacity-70">
                  Main Owner: <span className="font-mono-num font-semibold">{activePlatform.ownerUin}</span> ·{' '}
                  {formatCommunityFeeLabel(activePlatform.communityFeeMode, activePlatform.communityFeeValue)}
                </p>
              )}
            </label>

            <label className="space-y-1">
              <span className="font-semibold opacity-80">Payment Option</span>
              <select
                value={optionType}
                onChange={(e) => setOptionType(e.target.value === 'Option4' ? 'Option4' : 'Option5')}
                className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-bg)]"
              >
                <option value="Option5">Option 5 · Community Service Order (Delivery → Confirm)</option>
                <option value="Option4">Option 4 · Direct P2P Payment</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-semibold opacity-80">Locked Invoice Price (Karam)</span>
              <input
                type="number"
                min="0.01"
                max="1000000"
                step="0.01"
                value={amountKaram}
                onChange={(e) => setAmountKaram(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-bg)] font-mono-num"
                placeholder="25.00"
                required
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold opacity-80 flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-[#9C7A35]" /> Invoice Domain / Subdomain
              </span>
              <input
                type="text"
                value={allowedDomain}
                onChange={(e) => setAllowedDomain(e.target.value)}
                placeholder={normalizedPlatDomain ? `shop.${normalizedPlatDomain}` : 'example.com'}
                className={`w-full px-3 py-2 rounded-lg border bg-[var(--ak-bg)] font-mono-num ${
                  allowedDomain && !domainValidation.valid ? 'border-red-500' : 'border-[var(--ak-border)]'
                }`}
                required
              />
              {normalizedPlatDomain && (
                <p className="text-[11px] opacity-70">
                  Allowed: <span className="font-mono-num font-semibold">{normalizedPlatDomain}</span> or any subdomain (<span className="font-mono-num">*.{normalizedPlatDomain}</span>)
                </p>
              )}
              {allowedDomain && !domainValidation.valid && (
                <p className="text-[11px] text-red-600 font-medium">{domainValidation.message}</p>
              )}
            </label>
          </div>

          <label className="space-y-1 block text-xs">
            <span className="font-semibold opacity-80">Purpose / Invoice Description (Sent for PID Owner Approval)</span>
            <input
              type="text"
              maxLength={160}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. Graphic design banner package delivered via shop.myplatform.com"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-bg)]"
              required
            />
          </label>

          {/* Live Payout & Fee Split Preview */}
          {activePlatform && parsedAmount > 0 && (
            <div className="rounded-xl bg-[#C5A059]/10 border border-[#C5A059]/40 p-3 text-xs space-y-1.5">
              <p className="font-bold text-[#7A5B1F]">Direct Payment Split Preview</p>
              <div className="flex justify-between font-mono-num">
                <span>Buyer Invoice Price</span>
                <span className="font-bold">{parsedAmount.toFixed(2)} K</span>
              </div>
              <div className="flex justify-between font-mono-num opacity-85">
                <span>
                  PID Fee → Main Owner ({activePlatform.ownerUin}) ·{' '}
                  {formatCommunityFeeLabel(activePlatform.communityFeeMode, activePlatform.communityFeeValue)}
                </span>
                <span className="text-amber-800">-{feeSplit.feeKaram.toFixed(2)} K</span>
              </div>
              <div className="border-t border-[#C5A059]/30 pt-1.5 flex justify-between font-mono-num font-bold text-emerald-700">
                <span>Direct Payout to Your UIN ({currentUser.uin})</span>
                <span>{feeSplit.netToMemberKaram.toFixed(2)} K</span>
              </div>
              {!isOwner && (
                <p className="text-[11px] opacity-75">
                  Status starts as <strong>Pending Approval</strong>. Once {activePlatform.ownerUin} approves the purpose &amp; domain, buyers can pay this link on {normalizedTargetDomain || 'your specified domain'}.
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={
              submitting ||
              !activePlatform ||
              Boolean(isBlocked) ||
              !originCheck.allowed ||
              !domainValidation.valid ||
              (!isOwner && activePlatform?.communityLinksEnabled === false)
            }
            className="w-full ak-gold-btn py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-45"
          >
            {submitting
              ? 'Submitting Community Payment Link...'
              : isOwner
                ? 'Create & Auto-Approve Community Link'
                : 'Submit Link for Main PID Owner Approval'}
          </button>

          {lastCreated && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-emerald-800">
                  Created {lastCreated.id} ({lastCreated.approvalStatus})
                </p>
                <p className="opacity-80">
                  Locked to {lastCreated.receiverUin} · {lastCreated.amountKaram?.toFixed(2)} K · Domain: {lastCreated.allowedDomain}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(lastCreated)}
                className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedId === lastCreated.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Copy Link
              </button>
            </div>
          )}
        </form>
      )}

      {/* Creator's Submitted Community Links */}
      {isSignedIn && myLinksForPid.length > 0 && (
        <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 space-y-3">
          <h4 className="font-bold text-xs uppercase tracking-wider opacity-75">
            Your Community Links ({myLinksForPid.length})
          </h4>
          <div className="space-y-2.5">
            {myLinksForPid.map((link) => (
              <div
                key={link.id}
                className="rounded-xl border border-[var(--ak-border)] p-3 text-xs space-y-2 bg-[var(--ak-bg)]/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono-num font-bold">
                    {link.id} · PID: {link.pid} · {link.amountKaram?.toFixed(2)} K
                  </div>
                  {renderStatusBadge(link.approvalStatus)}
                </div>
                <p className="opacity-85">{link.reference}</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono-num opacity-75">
                  <span>Domain: {link.allowedDomain}</span>
                  <span>Fee Cut: {(link.communityFeeKaram ?? 0).toFixed(2)} K</span>
                  <span className="text-emerald-700 font-bold">
                    Net to You: {(link.netReceiverKaram ?? link.amountKaram ?? 0).toFixed(2)} K
                  </span>
                </div>
                {link.rejectionReason && (link.approvalStatus === 'Rejected' || link.approvalStatus === 'Blocked') && (
                  <p className="text-[11px] text-rose-700 bg-rose-500/10 px-2.5 py-1.5 rounded-lg border border-rose-500/20">
                    Reason: {link.rejectionReason}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={link.approvalStatus !== 'Approved'}
                    onClick={() => void handleCopy(link)}
                    className="px-2.5 py-1 rounded-lg ak-gold-btn text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    {copiedId === link.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {link.approvalStatus === 'Approved' ? 'Copy Payment Link' : 'Awaiting Approval'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deletePayLink(link.id)}
                    className="px-2.5 py-1 rounded-lg border border-rose-400/50 text-rose-600 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3 h-3" /> Revoke
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-screen bg-[var(--ak-bg)] text-[var(--ak-text)] p-3 sm:p-6 flex items-start justify-center">
        <div className="w-full max-w-2xl">{content}</div>
      </div>
    );
  }

  return content;
};
