import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Link2,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import {
  AKRMNA_PAY_FIVE_OPTIONS,
  PAY_OPTION_META_BY_ID,
  buildPayLinkFromRecord,
  buildPayLinkWidgetSnippet,
} from '../lib/akrmnaPayLinks';
import { AkrmnaPayWidgetModal } from './AkrmnaPayWidgetModal';
import type { AkrmnaPayLink, AkrmnaPayLinkOptionType } from '../types/akrmna';

export const AkrmnaPayLinksPanel: React.FC = () => {
  const {
    currentUser,
    isSignedIn,
    adminConfig,
    payPlatforms,
    payProducts,
    paySubscriptionPlans,
    payLinks,
    payTransactions,
    createPayLink,
    deletePayLink,
    showToast,
  } = useAkrmna();

  const [selectedOption, setSelectedOption] = useState<AkrmnaPayLinkOptionType>('Option4');
  const [selectedPid, setSelectedPid] = useState('');
  const [selectedPn, setSelectedPn] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [fixedAmount, setFixedAmount] = useState('');
  const [referenceLabel, setReferenceLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [previewLink, setPreviewLink] = useState<AkrmnaPayLink | null>(null);
  const [filterOption, setFilterOption] = useState<'ALL' | AkrmnaPayLinkOptionType>('ALL');

  const myPlatforms = useMemo(
    () =>
      payPlatforms.filter(
        (p) =>
          p.ownerUid === currentUser.uid ||
          p.authorizedReceivers.some((r) => r.uid === currentUser.uid)
      ),
    [payPlatforms, currentUser.uid]
  );

  const myOwnedPlatforms = useMemo(
    () => payPlatforms.filter((p) => p.ownerUid === currentUser.uid),
    [payPlatforms, currentUser.uid]
  );

  const activePidForProducts = useMemo(() => {
    if (selectedPid) return selectedPid;
    if (selectedOption === 'Option2') {
      return myPlatforms.find((p) => p.defaultOptionMode === 'Option2')?.pid || myPlatforms[0]?.pid || '';
    }
    return myOwnedPlatforms[0]?.pid || myPlatforms[0]?.pid || '';
  }, [selectedPid, selectedOption, myPlatforms, myOwnedPlatforms]);

  const pidProductsForSelect = useMemo(() => {
    if (!activePidForProducts) return [];
    const target = activePidForProducts.toUpperCase();
    return payProducts.filter((pr) => pr.pid.toUpperCase() === target);
  }, [payProducts, activePidForProducts]);

  const myPlans = useMemo(
    () => paySubscriptionPlans.filter((pl) => pl.ownerUid === currentUser.uid && pl.active),
    [paySubscriptionPlans, currentUser.uid]
  );

  const activePlanForSelect = useMemo(
    () => myPlans.find((pl) => pl.id === selectedPlanId) || myPlans[0],
    [myPlans, selectedPlanId]
  );

  const myPayLinks = useMemo(() => {
    const mine = payLinks.filter((l) => l.issuerUid === currentUser.uid);
    const filtered = filterOption === 'ALL' ? mine : mine.filter((l) => l.optionType === filterOption);
    return filtered.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [payLinks, currentUser.uid, filterOption]);

  const paidRefsByLinkId = useMemo(() => {
    const map = new Map<string, typeof payTransactions>();
    payTransactions.forEach((tx) => {
      if (!tx.payLinkId) return;
      const list = map.get(tx.payLinkId) || [];
      list.push(tx);
      map.set(tx.payLinkId, list);
    });
    return map;
  }, [payTransactions]);

  const optionCountByType = useMemo(() => {
    const counts: Record<AkrmnaPayLinkOptionType, number> = {
      Option1: 0,
      Option2: 0,
      Option3: 0,
      Option4: 0,
      Option5: 0,
    };
    payLinks
      .filter((l) => l.issuerUid === currentUser.uid)
      .forEach((l) => {
        counts[l.optionType] += 1;
      });
    return counts;
  }, [payLinks, currentUser.uid]);

  const copyText = async (value: string, key: string, toastMsg: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast(toastMsg, 'success');
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      showToast('Copy failed. Please copy the text manually.', 'error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const parsedAmount = Number(fixedAmount);
      const amountKaram =
        (selectedOption === 'Option4' || selectedOption === 'Option5') &&
        fixedAmount.trim() !== '' &&
        Number.isFinite(parsedAmount) &&
        parsedAmount > 0
          ? parsedAmount
          : undefined;

      const created = await createPayLink({
        optionType: selectedOption,
        pid:
          selectedOption === 'Option1' || selectedOption === 'Option2'
            ? activePidForProducts || undefined
            : selectedOption === 'Option3'
              ? activePlanForSelect?.pid || selectedPid.trim() || undefined
              : selectedPid.trim() || undefined,
        pn:
          selectedOption === 'Option1' || selectedOption === 'Option2'
            ? selectedPn.trim() || undefined
            : undefined,
        subscriptionPlanId:
          selectedOption === 'Option3' ? activePlanForSelect?.id || undefined : undefined,
        amountKaram,
        reference:
          referenceLabel.trim() ||
          `${PAY_OPTION_META_BY_ID[selectedOption].title} (${currentUser.uin})`,
      });
      if (created) {
        setReferenceLabel('');
        setFixedAmount('');
        setSelectedPn('');
        const linkUrl = buildPayLinkFromRecord(created);
        void copyText(linkUrl, `created-${created.id}`, `Locked ${created.optionType} Pay Link created & copied!`);
      }
    } finally {
      setCreating(false);
    }
  };

  const activeMeta = PAY_OPTION_META_BY_ID[selectedOption];

  return (
    <div className="space-y-6">
      {/* Summary Strip for all 5 Options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {AKRMNA_PAY_FIVE_OPTIONS.map((opt) => {
          const isSelected = selectedOption === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setSelectedOption(opt.id);
                setSelectedPid('');
                setSelectedPn('');
              }}
              className={`text-left rounded-xl p-3.5 border transition cursor-pointer space-y-1.5 ${
                isSelected
                  ? 'ak-gold-container border-[#96722D] shadow-md'
                  : 'bg-[var(--ak-surface)] border-[var(--ak-border)] hover:border-[#C5A059]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider font-mono-num">
                  {opt.shortLabel}
                </span>
                <span className="text-[10px] font-mono-num font-bold opacity-75">
                  {optionCountByType[opt.id]} link(s)
                </span>
              </div>
              <p className="text-xs font-bold leading-snug">{opt.title}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Create UIN-Locked Pay Link Form */}
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="lg:col-span-5 ak-gold-container rounded-2xl p-5 space-y-4"
        >
          <div className="space-y-1">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#9C7A35]" /> Create Locked Pay Link ({activeMeta.shortLabel})
            </h3>
            <p className="text-xs opacity-80">{activeMeta.description}</p>
          </div>

          <div className="rounded-xl bg-white/90 border border-[#C5A059] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#1A1610]">
            <span className="font-semibold inline-flex items-center gap-1.5 text-[#7A5B1F]">
              <Lock className="w-3.5 h-3.5" /> Locked Issuer UIN
            </span>
            <span className="font-mono-num font-bold">
              {isSignedIn ? `${currentUser.uin} · ${currentUser.displayName}` : 'Sign in required'}
            </span>
          </div>

          <div>
            <label className="text-[11px] font-bold block mb-1">Payment Option (1–5)</label>
            <select
              value={selectedOption}
              onChange={(e) => {
                setSelectedOption(e.target.value as AkrmnaPayLinkOptionType);
                setSelectedPid('');
                setSelectedPn('');
              }}
              className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-semibold"
            >
              {AKRMNA_PAY_FIVE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.shortLabel} · {opt.title}
                </option>
              ))}
            </select>
          </div>

          {(selectedOption === 'Option1' || selectedOption === 'Option2') && (
            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold block mb-1">Platform ID (PID) *</label>
                {myPlatforms.length === 0 ? (
                  <p className="text-[11px] bg-white/80 text-amber-900 border border-amber-400 rounded-lg p-2.5">
                    Register a Platform ID (PID) under the <strong>Options 1 &amp; 2</strong> tab first to create a locked catalog pay link.
                  </p>
                ) : (
                  <select
                    value={activePidForProducts}
                    onChange={(e) => {
                      setSelectedPid(e.target.value);
                      setSelectedPn('');
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
                  >
                    {myPlatforms.map((p) => (
                      <option key={p.id} value={p.pid}>
                        {p.pid} · {p.platformName} ({p.defaultOptionMode})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {pidProductsForSelect.length > 0 && (
                <div>
                  <label className="text-[11px] font-bold block mb-1">
                    Specific Product PN (Optional — blank shows full PID catalog)
                  </label>
                  <select
                    value={selectedPn}
                    onChange={(e) => setSelectedPn(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
                  >
                    <option value="">All products under {activePidForProducts}</option>
                    {pidProductsForSelect.map((pr) => (
                      <option key={pr.id} value={pr.pn}>
                        {pr.pn} · {pr.name} ({pr.unitPriceKaram} K)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {selectedOption === 'Option3' && (
            <div>
              <label className="text-[11px] font-bold block mb-1">Subscription Plan *</label>
              {myPlans.length === 0 ? (
                <p className="text-[11px] bg-white/80 text-amber-900 border border-amber-400 rounded-lg p-2.5">
                  Publish a recurring plan under the <strong>Option 3: Subscriptions</strong> tab first to lock a link to it.
                </p>
              ) : (
                <select
                  value={activePlanForSelect?.id || ''}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
                >
                  {myPlans.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.planName} — {pl.priceKaram} K / {pl.billingPeriod} (PID: {pl.pid})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {(selectedOption === 'Option4' || selectedOption === 'Option5') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold block mb-1">
                  Fixed Amount (Karam, optional)
                </label>
                <input
                  type="number"
                  min={0.01}
                  step="0.01"
                  value={fixedAmount}
                  onChange={(e) => setFixedAmount(e.target.value)}
                  placeholder="Blank = payer enters"
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
                />
              </div>
              {selectedOption === 'Option5' && (
                <div>
                  <label className="text-[11px] font-bold block mb-1">
                    Community PID (optional)
                  </label>
                  <input
                    type="text"
                    value={selectedPid}
                    onChange={(e) => setSelectedPid(e.target.value)}
                    placeholder="e.g. COMMUNITY"
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <label className="text-[11px] font-bold block mb-1">
              Payment Label / Purpose (shown on checkout &amp; receipt)
            </label>
            <input
              type="text"
              value={referenceLabel}
              onChange={(e) => setReferenceLabel(e.target.value)}
              maxLength={160}
              placeholder={
                selectedOption === 'Option5'
                  ? 'e.g. Plumbing Repair Consultation'
                  : 'e.g. Storefront Invoice or Membership'
              }
              className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
            />
          </div>

          <div className="rounded-xl bg-white/85 border border-[#C5A059]/70 p-3 text-[11px] text-[#4E422B] space-y-1">
            <p className="font-bold text-[#7A5B1F] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Verified Tamper-Resistant Lock
            </p>
            <p>
              Anyone opening this link is taken directly to <strong>{activeMeta.shortLabel}</strong> with issuer <strong>{currentUser.uin || 'your UIN'}</strong> locked. When paid, Akrmna issues a unique <strong>TID Reference Number</strong> saved to both parties and listed here.
            </p>
          </div>

          <button
            type="submit"
            disabled={
              creating ||
              !isSignedIn ||
              ((selectedOption === 'Option1' || selectedOption === 'Option2') && !activePidForProducts) ||
              (selectedOption === 'Option3' && !activePlanForSelect)
            }
            className="w-full ak-gold-btn py-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {creating ? 'Saving Locked Pay Link...' : `Generate Locked ${activeMeta.shortLabel} Pay Link`}
          </button>
        </form>

        {/* Issued Pay Links & Paid Reference Numbers (TIDs) */}
        <div className="lg:col-span-7 rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-base">
                My Locked Pay Links &amp; Reference Numbers ({myPayLinks.length})
              </h3>
              <p className="text-xs opacity-70">
                Share the URL or embed the button widget. Paid reference numbers (TIDs) appear live under each link.
              </p>
            </div>
            <select
              value={filterOption}
              onChange={(e) => setFilterOption(e.target.value as 'ALL' | AkrmnaPayLinkOptionType)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] text-xs"
            >
              <option value="ALL">All 5 Options</option>
              {AKRMNA_PAY_FIVE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.shortLabel}
                </option>
              ))}
            </select>
          </div>

          {myPayLinks.length === 0 ? (
            <div className="py-12 text-center text-xs opacity-65 border border-dashed border-[var(--ak-border)] rounded-xl">
              No locked pay links created yet for this filter. Pick any of the 5 options on the left to generate your first UIN-locked link.
            </div>
          ) : (
            <div className="space-y-3">
              {myPayLinks.map((link) => {
                const meta = PAY_OPTION_META_BY_ID[link.optionType];
                const fullUrl = buildPayLinkFromRecord(link);
                const embedHtml = buildPayLinkWidgetSnippet(link);
                const matchedTxs = paidRefsByLinkId.get(link.id) || [];

                return (
                  <div
                    key={link.id}
                    className="rounded-xl border border-[#C5A059]/60 bg-[var(--ak-bg)]/40 p-4 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded border font-bold text-[11px] ${meta.badgeColor}`}>
                            {meta.shortLabel}
                          </span>
                          <span className="px-2 py-0.5 rounded border border-[#C5A059]/50 bg-[#C5A059]/10 font-mono-num font-bold text-[11px] inline-flex items-center gap-1">
                            <Lock className="w-3 h-3 text-[#9C7A35]" /> {link.issuerUin}
                          </span>
                          <span className="font-mono-num text-[11px] opacity-65">{link.id}</span>
                        </div>
                        <p className="font-bold text-sm">{link.reference}</p>
                        <p className="font-mono-num text-[11px] opacity-75">
                          {link.pid ? `PID: ${link.pid}` : ''}
                          {link.pn ? ` · PN: ${link.pn}` : ''}
                          {link.subscriptionPlanName ? ` · Plan: ${link.subscriptionPlanName}` : ''}
                          {link.amountKaram ? ` · Fixed: ${link.amountKaram.toFixed(2)} K` : ' · Open / Catalog Amount'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deletePayLink(link.id)}
                        className="p-1.5 rounded-lg border border-red-400/50 text-red-600 hover:bg-red-500/10 cursor-pointer shrink-0"
                        title="Revoke pay link"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 bg-black/5 dark:bg-white/5 rounded-lg p-2 border border-[var(--ak-border)]">
                      <input
                        type="text"
                        readOnly
                        value={fullUrl}
                        aria-label={`Pay link URL for ${link.id}`}
                        className="flex-1 bg-transparent font-mono-num text-[11px] outline-none truncate"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void copyText(fullUrl, `url-${link.id}`, 'Locked Pay Link copied!')}
                        className="ak-gold-btn px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === `url-${link.id}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedKey === `url-${link.id}` ? 'Copied Link' : 'Copy Pay Link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewLink(link)}
                        className="px-3 py-1.5 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#C5A059]/10"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Preview Widget
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyText(embedHtml, `embed-${link.id}`, 'Locked widget button HTML copied!')}
                        className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] font-semibold inline-flex items-center gap-1 cursor-pointer hover:border-[#C5A059]"
                      >
                        {copiedKey === `embed-${link.id}` ? <Check className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
                        {copiedKey === `embed-${link.id}` ? 'Copied HTML' : 'Copy Widget Code'}
                      </button>
                    </div>

                    {/* Reference Numbers (TIDs) recorded when paid */}
                    <div className="border-t border-[var(--ak-border)] pt-2.5 space-y-1.5">
                      <p className="font-bold text-[11px] opacity-80">
                        Paid Reference Numbers (TIDs): {matchedTxs.length}
                      </p>
                      {matchedTxs.length === 0 ? (
                        <p className="text-[11px] opacity-60">
                          No payments recorded yet. Each completed payment generates a unique TID reference number here.
                        </p>
                      ) : (
                        <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                          {matchedTxs.map((tx) => (
                            <div
                              key={tx.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 font-mono-num text-[11px]"
                            >
                              <span className="font-bold text-emerald-800 dark:text-emerald-300">
                                {tx.tid}
                              </span>
                              <span className="opacity-80">
                                {tx.senderUin} · {tx.totalAmountKaram.toFixed(2)} K · {tx.paymentStatus}
                              </span>
                              <button
                                type="button"
                                onClick={() => void copyText(tx.tid, `tid-${tx.tid}`, `Copied TID: ${tx.tid}`)}
                                className="underline text-[#9C7A35] font-bold cursor-pointer"
                              >
                                {copiedKey === `tid-${tx.tid}` ? 'Copied' : 'Copy TID'}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {previewLink && (
        <AkrmnaPayWidgetModal
          open={Boolean(previewLink)}
          receiverUin={previewLink.receiverUin}
          issuerUin={previewLink.issuerUin}
          amountKaram={previewLink.amountKaram || 0}
          reference={previewLink.reference}
          pid={previewLink.pid}
          pn={previewLink.pn}
          optionType={previewLink.optionType}
          lockOption
          payLinkId={previewLink.id}
          subscriptionPlanId={previewLink.subscriptionPlanId}
          feePct={adminConfig.monthlyServiceFeePct || 1}
          onClose={() => setPreviewLink(null)}
        />
      )}
    </div>
  );
};
