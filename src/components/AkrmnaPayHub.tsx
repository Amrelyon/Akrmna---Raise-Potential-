import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  CreditCard,
  Layers,
  Link2,
  Package,
  Plus,
  Printer,
  QrCode,
  Repeat,
  Send,
  ShieldCheck,
  ShoppingCart,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { AkrmnaPayWidgetModal, type WidgetCartItemInput } from './AkrmnaPayWidgetModal';
import { AkrmnaPayLinksPanel } from './AkrmnaPayLinksPanel';
import { CommunityPidManagerPanel } from './CommunityPidManagerPanel';
import type { AkrmnaPayProduct, PrintedKaramVoucher } from '../types/akrmna';

type PaySectionTab = 'pay_links' | 'community_links' | 'platforms' | 'subscriptions' | 'community' | 'printed_karam' | 'transactions';

export const AkrmnaPayHub: React.FC = () => {
  const {
    currentUser,
    users,
    adminConfig,
    payPlatforms,
    payProducts,
    paySubscriptionPlans,
    paySubscriptions,
    payTransactions,
    payLinks,
    printedKaramVouchers,
    registerPayPlatform,
    authorizePidReceiver,
    removePidReceiver,
    upsertPayProduct,
    executePidCheckout,
    createSubscriptionPlan,
    updateSubscriptionPlanPrice,
    subscribeToPlan,
    renewSubscriptionCycle,
    cancelSubscription,
    submitCommunityServiceDelivery,
    confirmCommunityServiceDelivery,
    requestCommunityRefundExamination,
    resolveCommunityRefundExamination,
    issuePrintedKaram,
    redeemPrintedKaram,
    showToast,
  } = useAkrmna();

  const [subTab, setSubTab] = useState<PaySectionTab>('pay_links');

  // Platform registration state
  const [newPid, setNewPid] = useState('');
  const [newPlatName, setNewPlatName] = useState('');
  const [newPlatDesc, setNewPlatDesc] = useState('');
  const [newPlatMode, setNewPlatMode] = useState<'Option1' | 'Option2' | 'Option3' | 'Option5'>('Option1');
  const [selectedPidId, setSelectedPidId] = useState<string>('');
  const [authReceiverUin, setAuthReceiverUin] = useState('');

  // Product / PN registration state
  const [editingProdId, setEditingProdId] = useState<string>('');
  const [prodPn, setProdPn] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState(10);
  const [prodUnlimited, setProdUnlimited] = useState(false);
  const [prodQty, setProdQty] = useState(25);
  const [prodOptionMode, setProdOptionMode] = useState<'Option1' | 'Option2'>('Option1');

  // Interactive PID Checkout Cart (Option 1 & 2) + PN Widget playground
  const [cartQtyByProdId, setCartQtyByProdId] = useState<Record<string, number>>({});
  const [widgetModalState, setWidgetModalState] = useState<{
    open: boolean;
    pid?: string;
    pn?: string;
    receiverUin: string;
    amountKaram: number;
    reference: string;
    optionType?: 'Option1' | 'Option2' | 'Option3' | 'Option4' | 'Option5';
    subscriptionPlanId?: string;
    payLinkId?: string;
    issuerUin?: string;
    lockOption?: boolean;
    initialItems?: WidgetCartItemInput[];
  }>({ open: false, receiverUin: '', amountKaram: 0, reference: 'Akrmna Pay Checkout' });

  // Option 3 Subscriptions state
  const [planPlatformId, setPlanPlatformId] = useState('');
  const [planName, setPlanName] = useState('');
  const [planPrice, setPlanPrice] = useState(12);
  const [planPeriod, setPlanPeriod] = useState<'Weekly' | 'Monthly' | 'Yearly'>('Monthly');
  const [planPriceDrafts, setPlanPriceDrafts] = useState<Record<string, number>>({});
  const [ackPriceChangeIds, setAckPriceChangeIds] = useState<Record<string, boolean>>({});

  // Option 4 P2P & Option 5 Community Service state
  const [directMode, setDirectMode] = useState<'Option4' | 'Option5'>('Option5');
  const [communityPid, setCommunityPid] = useState('');
  const [directReceiverUin, setDirectReceiverUin] = useState('');
  const [directAmount, setDirectAmount] = useState(15);
  const [directPurpose, setDirectPurpose] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState<Record<string, string>>({});
  const [refundReasons, setRefundReasons] = useState<Record<string, string>>({});

  // Option 6 Printed Karam state
  const [printAmount, setPrintAmount] = useState(20);
  const [latestIssuedSlip, setLatestIssuedSlip] = useState<PrintedKaramVoucher | null>(null);
  const [redeemCodeInput, setRedeemCodeInput] = useState('');
  const [redeemBusy, setRedeemBusy] = useState(false);

  // Transaction table filter
  const [txFilter, setTxFilter] = useState('');

  const activePlatform = useMemo(
    () => payPlatforms.find((p) => p.id === selectedPidId) || payPlatforms[0],
    [payPlatforms, selectedPidId]
  );

  const activePlatformProducts = useMemo(() => {
    if (!activePlatform) return [];
    return payProducts.filter((pr) => pr.platformRecordId === activePlatform.id || pr.pid === activePlatform.pid);
  }, [payProducts, activePlatform]);

  const cartLineItems = useMemo(() => {
    const list: { prod: AkrmnaPayProduct; qty: number; total: number }[] = [];
    activePlatformProducts.forEach((prod) => {
      const qty = Math.floor(Number(cartQtyByProdId[prod.id] || 0));
      if (qty > 0) {
        list.push({ prod, qty, total: Number((prod.unitPriceKaram * qty).toFixed(2)) });
      }
    });
    return list;
  }, [activePlatformProducts, cartQtyByProdId]);

  const cartReceiverSplit = useMemo(() => {
    const map = new Map<string, { receiverUin: string; receiverName: string; subtotal: number }>();
    cartLineItems.forEach(({ prod, total }) => {
      const prev = map.get(prod.receiverUid);
      if (prev) prev.subtotal = Number((prev.subtotal + total).toFixed(2));
      else map.set(prod.receiverUid, { receiverUin: prod.receiverUin, receiverName: prod.receiverName, subtotal: total });
    });
    return Array.from(map.values());
  }, [cartLineItems]);

  const cartSubtotal = useMemo(
    () => Number(cartLineItems.reduce((s, x) => s + x.total, 0).toFixed(2)),
    [cartLineItems]
  );

  const mySubscribablePlatforms = useMemo(
    () => payPlatforms.filter((p) => p.ownerUid === currentUser.uid),
    [payPlatforms, currentUser.uid]
  );

  const communityTransactions = useMemo(
    () => payTransactions.filter((t) => t.optionType === 'Option5'),
    [payTransactions]
  );

  const pendingCommunityLinksCount = useMemo(
    () =>
      payLinks.filter(
        (l) =>
          l.isCommunityLink &&
          l.pidOwnerUid === currentUser.uid &&
          (l.approvalStatus || 'Pending') === 'Pending'
      ).length,
    [payLinks, currentUser.uid]
  );

  const filteredTransactions = useMemo(() => {
    const q = txFilter.trim().toLowerCase();
    if (!q) return payTransactions;
    return payTransactions.filter(
      (t) =>
        t.tid.toLowerCase().includes(q) ||
        (t.pid || '').toLowerCase().includes(q) ||
        t.senderUin.toLowerCase().includes(q) ||
        t.receiverUin.toLowerCase().includes(q) ||
        t.purpose.toLowerCase().includes(q) ||
        t.items.some((it) => it.pn.toLowerCase().includes(q) || it.productName.toLowerCase().includes(q))
    );
  }, [payTransactions, txFilter]);

  const handleRegisterPlatform = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await registerPayPlatform({
      pid: newPid,
      platformName: newPlatName,
      description: newPlatDesc,
      defaultOptionMode: newPlatMode,
    });
    if (created) {
      setSelectedPidId(created.id);
      setNewPid('');
      setNewPlatName('');
      setNewPlatDesc('');
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlatform) {
      showToast('Register or select a Platform ID (PID) first.', 'error');
      return;
    }
    const saved = await upsertPayProduct({
      id: editingProdId || undefined,
      platformId: activePlatform.id,
      pn: prodPn,
      name: prodName,
      unitPriceKaram: Number(prodPrice),
      isUnlimited: prodUnlimited,
      inventoryQty: Number(prodQty),
      optionMode: prodOptionMode,
    });
    if (saved) {
      setEditingProdId('');
      setProdPn('');
      setProdName('');
    }
  };

  const handleOpenPidCheckoutWidget = () => {
    if (!activePlatform) return;
    const isMultiReceiver = cartReceiverSplit.length > 1 || activePlatform.defaultOptionMode === 'Option2';
    setWidgetModalState({
      open: true,
      pid: activePlatform.pid,
      receiverUin: cartReceiverSplit.map((r) => r.receiverUin).join(', '),
      amountKaram: cartSubtotal,
      reference: `${activePlatform.platformName} (${activePlatform.pid})`,
      optionType: isMultiReceiver ? 'Option2' : 'Option1',
      initialItems: cartLineItems.map((ci) => ({
        productId: ci.prod.id,
        pn: ci.prod.pn,
        receiverUin: ci.prod.receiverUin,
        productName: ci.prod.name,
        unitPriceKaram: ci.prod.unitPriceKaram,
        quantity: ci.qty,
      })),
    });
  };

  const handleDirectCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    await executePidCheckout({
      pid: directMode === 'Option5' ? (communityPid.trim() || activePlatform?.pid || 'COMMUNITY') : undefined,
      optionType: directMode,
      directReceiverUin,
      amountKaram: Number(directAmount),
      purpose: directPurpose,
      idempotencyKey: `hub-${directMode}-${currentUser.uid}-${directReceiverUin}-${directAmount}-${Date.now().toString().slice(0, -3)}`,
    });
  };

  const handleIssuePrintedKaram = async (e: React.FormEvent) => {
    e.preventDefault();
    const slip = await issuePrintedKaram(Number(printAmount));
    if (slip) setLatestIssuedSlip(slip);
  };

  const handleRedeemPrintedKaram = async (e: React.FormEvent) => {
    e.preventDefault();
    setRedeemBusy(true);
    try {
      const res = await redeemPrintedKaram(redeemCodeInput);
      if (res.ok) setRedeemCodeInput('');
    } finally {
      setRedeemBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Unified Header + Sub-tabs */}
      <div className="rounded-2xl border border-[#C5A059] bg-[var(--ak-surface)] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#9C7A35] font-semibold">
              Unified Identification: UIN · PID · PN · TID
            </p>
            <h2 className="text-xl font-bold mt-0.5">Akrmna Pay Commerce, Subscriptions &amp; Printed Karam</h2>
            <p className="text-xs opacity-75 mt-0.5">
              Active Account: <span className="font-mono-num font-bold">{currentUser.uin}</span> · Spendable Balance:{' '}
              <span className="font-mono-num font-bold text-[#9C7A35]">{currentUser.balanceKaram.toLocaleString()} K</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['pay_links', 'Pay Links (5 Options)'],
                [
                  'community_links',
                  pendingCommunityLinksCount > 0
                    ? `Community PID Links (${pendingCommunityLinksCount})`
                    : 'Community PID Links',
                ],
                ['platforms', 'Options 1 & 2: PID & Products'],
                ['subscriptions', 'Option 3: Subscriptions'],
                ['community', 'Options 4 & 5: P2P & Community'],
                ['printed_karam', 'Option 6: Printed Karam'],
                ['transactions', `Transactions (${payTransactions.length})`],
              ] as [PaySectionTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition inline-flex items-center gap-1 ${
                  subTab === id ? 'ak-gold-btn' : 'border border-[var(--ak-border)] hover:border-[#C5A059]'
                }`}
              >
                {id === 'pay_links' && <Link2 className="w-3.5 h-3.5" />}
                {id === 'community_links' && <Users className="w-3.5 h-3.5" />}
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* UIN-LOCKED PAY LINKS FOR ALL 5 OPTIONS */}
      {subTab === 'pay_links' && <AkrmnaPayLinksPanel />}

      {/* COMMUNITY PID LINK GENERATOR, DOMAIN LOCK, FEE SPLIT & OWNER APPROVALS */}
      {subTab === 'community_links' && (
        <CommunityPidManagerPanel
          onPreviewCheckout={(link) =>
            setWidgetModalState({
              open: true,
              pid: link.pid,
              receiverUin: link.receiverUin || link.issuerUin,
              issuerUin: link.issuerUin,
              payLinkId: link.id,
              lockOption: true,
              amountKaram: link.amountKaram || 0,
              reference: link.reference,
              optionType: link.optionType,
            })
          }
        />
      )}

      {/* OPTIONS 1 & 2: PID Platforms, Multi-Receiver Authorization, PN Inventory & Dual Widgets */}
      {subTab === 'platforms' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Register PID */}
            <form
              onSubmit={(e) => void handleRegisterPlatform(e)}
              className="lg:col-span-5 ak-gold-container rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-bold text-base flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#9C7A35]" /> Register External Platform (PID)
              </h3>
              <p className="text-xs opacity-80">
                Register a unique Platform ID (PID) under your UIN (<span className="font-mono-num">{currentUser.uin}</span>). Connect products (PNs), multi-receiver splits, subscriptions, or community checkout.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newPid}
                  onChange={(e) => setNewPid(e.target.value)}
                  placeholder="Unique PID (e.g. SHOP-101)"
                  required
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
                />
                <select
                  value={newPlatMode}
                  onChange={(e) => setNewPlatMode(e.target.value as 'Option1' | 'Option2' | 'Option3' | 'Option5')}
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
                >
                  <option value="Option1">Option 1 · Single Owner Inventory</option>
                  <option value="Option2">Option 2 · Multi-Receiver UINs</option>
                  <option value="Option3">Option 3 · Subscriptions</option>
                  <option value="Option5">Option 5 · Community Service</option>
                </select>
              </div>
              <input
                type="text"
                value={newPlatName}
                onChange={(e) => setNewPlatName(e.target.value)}
                placeholder="Platform / Store Display Name"
                required
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
              />
              <input
                type="text"
                value={newPlatDesc}
                onChange={(e) => setNewPlatDesc(e.target.value)}
                placeholder="Description (optional)"
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
              />
              <button type="submit" className="w-full ak-gold-btn py-2.5 rounded-lg text-xs font-bold cursor-pointer">
                Register PID Under {currentUser.uin}
              </button>

              {payPlatforms.length > 0 && (
                <div className="pt-2 border-t border-[#C5A059]/40 space-y-1.5">
                  <label className="text-[11px] font-bold block">Select Active Platform (PID)</label>
                  <select
                    value={activePlatform?.id || ''}
                    onChange={(e) => setSelectedPidId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
                  >
                    {payPlatforms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.pid} · {p.platformName} ({p.ownerUin} · {p.defaultOptionMode})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </form>

            {/* Manage Active PID: Authorized Receivers & PN Product Form */}
            <div className="lg:col-span-7 rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
              {!activePlatform ? (
                <div className="py-12 text-center text-sm opacity-65">
                  Register a Platform ID (PID) on the left to manage authorized receivers, PN products, inventory, and embeddable widgets.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ak-border)] pb-3">
                    <div>
                      <h3 className="font-bold text-base font-mono-num">
                        PID: {activePlatform.pid} · {activePlatform.platformName}
                      </h3>
                      <p className="text-xs opacity-70">
                        Owner: {activePlatform.ownerName} ({activePlatform.ownerUin}) · Mode: {activePlatform.defaultOptionMode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenPidCheckoutWidget}
                      className="ak-gold-btn px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" /> Open PID Checkout Widget ({cartSubtotal.toFixed(2)} K)
                    </button>
                  </div>

                  {/* Option 2: Multi-Receiver Authorization */}
                  <div className="rounded-xl border border-[var(--ak-border)] p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#C5A059]" /> Authorized Receiving UINs under {activePlatform.pid} ({activePlatform.authorizedReceivers.length})
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activePlatform.authorizedReceivers.map((rec) => (
                        <div
                          key={rec.uid}
                          className="px-2.5 py-1 rounded-lg border border-[#C5A059]/60 bg-[#C5A059]/10 font-mono-num flex items-center gap-2"
                        >
                          <span>
                            {rec.uin} · {rec.name}
                          </span>
                          {activePlatform.ownerUid === currentUser.uid && rec.uid !== activePlatform.ownerUid && (
                            <button
                              type="button"
                              onClick={() => void removePidReceiver(activePlatform.id, rec.uin)}
                              className="text-red-500 font-bold cursor-pointer"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {activePlatform.ownerUid === currentUser.uid && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={authReceiverUin}
                          onChange={(e) => setAuthReceiverUin(e.target.value)}
                          placeholder="Add Receiver UIN (e.g. UIN-3)"
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            void authorizePidReceiver(activePlatform.id, authReceiverUin).then((ok) => {
                              if (ok) setAuthReceiverUin('');
                            });
                          }}
                          className="ak-gold-btn px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> Authorize Receiver
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Register / Update PN Product under Active PID */}
                  <form onSubmit={(e) => void handleSaveProduct(e)} className="rounded-xl border border-[var(--ak-border)] p-3.5 space-y-2.5 text-xs">
                    <h4 className="font-bold flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-[#C5A059]" /> {editingProdId ? 'Update PN Product' : `Add Product Number (PN) under ${activePlatform.pid} as ${currentUser.uin}`}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={prodPn}
                        onChange={(e) => setProdPn(e.target.value)}
                        placeholder="PN (e.g. PN-101)"
                        required
                        className="px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                      />
                      <input
                        type="text"
                        value={prodName}
                        onChange={(e) => setProdName(e.target.value)}
                        placeholder="Product Name"
                        required
                        className="sm:col-span-2 px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-center">
                      <div>
                        <label className="opacity-70 block mb-0.5">Unit Price (K)</label>
                        <input
                          type="number"
                          min={0.01}
                          step="0.01"
                          value={prodPrice}
                          onChange={(e) => setProdPrice(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="opacity-70 block mb-0.5">Option Type</label>
                        <select
                          value={prodOptionMode}
                          onChange={(e) => setProdOptionMode(e.target.value as 'Option1' | 'Option2')}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                        >
                          <option value="Option1">Option 1</option>
                          <option value="Option2">Option 2 (Multi-Receiver)</option>
                        </select>
                      </div>
                      <div>
                        <label className="opacity-70 block mb-0.5">Quantity</label>
                        <input
                          type="number"
                          min={0}
                          disabled={prodUnlimited}
                          value={prodUnlimited ? 0 : prodQty}
                          onChange={(e) => setProdQty(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num disabled:opacity-40"
                        />
                      </div>
                      <label className="flex items-center gap-1.5 pt-4 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={prodUnlimited}
                          onChange={(e) => setProdUnlimited(e.target.checked)}
                        />
                        <span>Unlimited Stock</span>
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer">
                        <Plus className="w-3.5 h-3.5" /> {editingProdId ? 'Save Changes' : 'Register PN Product'}
                      </button>
                      {editingProdId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProdId('');
                            setProdPn('');
                            setProdName('');
                          }}
                          className="px-3 py-2 rounded-lg border border-[var(--ak-border)] cursor-pointer"
                        >
                          Cancel Edit
                        </button>
                      )}
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>

          {/* Interactive Dual Widgets Playground: Widget 2 PN Cards -> Widget 1 PID Checkout */}
          {activePlatform && (
            <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-base">
                    Live Dual-Widget Storefront ({activePlatform.pid}) — PN Widgets Linked to PID Checkout
                  </h3>
                  <p className="text-xs opacity-70">
                    Each PN Product Widget (Widget 2) feeds directly into the unified PID Checkout Widget (Widget 1) while preserving per-receiver sales splits and verified pricing.
                  </p>
                </div>
                {cartLineItems.length > 0 && (
                  <button
                    type="button"
                    onClick={handleOpenPidCheckoutWidget}
                    className="ak-gold-btn px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Checkout {cartLineItems.reduce((s, x) => s + x.qty, 0)} Item(s) · {cartSubtotal.toFixed(2)} K
                  </button>
                )}
              </div>

              {activePlatformProducts.length === 0 ? (
                <p className="text-xs opacity-65">No PN products added under {activePlatform.pid} yet.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activePlatformProducts.map((prod) => {
                    const qty = cartQtyByProdId[prod.id] || 0;
                    const soldOut = !prod.isUnlimited && prod.inventoryQty <= 0;
                    return (
                      <div
                        key={prod.id}
                        className="rounded-xl border border-[#C5A059]/70 p-4 space-y-2.5 flex flex-col justify-between bg-[var(--ak-bg)]/40"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-mono-num text-[#9C7A35] font-bold">
                            <span>PN: {prod.pn}</span>
                            <span>Receiver: {prod.receiverUin}</span>
                          </div>
                          <h4 className="font-bold text-sm">{prod.name}</h4>
                          <p className="text-sm font-mono-num font-bold text-[#9C7A35]">
                            {prod.unitPriceKaram.toFixed(2)} Karam / unit
                          </p>
                          <p className="text-xs opacity-75">
                            {prod.isUnlimited
                              ? 'Inventory: Unlimited'
                              : `Available Stock: ${prod.inventoryQty}`}
                          </p>
                        </div>

                        <div className="space-y-2 pt-2 border-t border-[var(--ak-border)]">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={prod.isUnlimited ? 9999 : prod.inventoryQty}
                              disabled={soldOut}
                              value={qty}
                              onChange={(e) =>
                                setCartQtyByProdId((prev) => ({
                                  ...prev,
                                  [prod.id]: Math.max(0, Math.floor(Number(e.target.value || 0))),
                                }))
                              }
                              className="w-20 px-2 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num text-xs"
                              placeholder="Qty"
                            />
                            <button
                              type="button"
                              disabled={soldOut}
                              onClick={() => {
                                const q = Math.max(1, qty || 1);
                                setCartQtyByProdId((prev) => ({ ...prev, [prod.id]: q }));
                                setWidgetModalState({
                                  open: true,
                                  pid: prod.pid,
                                  pn: prod.pn,
                                  receiverUin: prod.receiverUin,
                                  amountKaram: Number((prod.unitPriceKaram * q).toFixed(2)),
                                  reference: `${prod.name} (${prod.pn} x${q})`,
                                  optionType: prod.optionMode,
                                  initialItems: [
                                    {
                                      productId: prod.id,
                                      pn: prod.pn,
                                      receiverUin: prod.receiverUin,
                                      productName: prod.name,
                                      unitPriceKaram: prod.unitPriceKaram,
                                      quantity: q,
                                    },
                                  ],
                                });
                              }}
                              className="flex-1 ak-gold-btn py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-45"
                            >
                              {soldOut ? 'Out of Stock' : 'Buy via PN Widget'}
                            </button>
                          </div>

                          {prod.receiverUid === currentUser.uid && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProdId(prod.id);
                                setProdPn(prod.pn);
                                setProdName(prod.name);
                                setProdPrice(prod.unitPriceKaram);
                                setProdUnlimited(prod.isUnlimited);
                                setProdQty(prod.inventoryQty);
                                setProdOptionMode(prod.optionMode);
                              }}
                              className="w-full py-1 rounded border border-[var(--ak-border)] text-[11px] opacity-80 hover:opacity-100 cursor-pointer"
                            >
                              Edit Price / Stock
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {cartReceiverSplit.length > 0 && (
                <div className="ak-gold-container rounded-xl p-4 text-xs space-y-1.5">
                  <p className="font-bold">Calculated Receiver Allocations under PID {activePlatform.pid}</p>
                  {cartReceiverSplit.map((r) => (
                    <div key={r.receiverUin} className="flex justify-between font-mono-num">
                      <span>
                        {r.receiverUin} · {r.receiverName}
                      </span>
                      <span className="font-bold">{r.subtotal.toFixed(2)} Karam</span>
                    </div>
                  ))}
                  <div className="border-t border-[#C5A059]/40 pt-1.5 flex justify-between font-mono-num font-bold text-sm">
                    <span>PID Checkout Subtotal (+{adminConfig.monthlyServiceFeePct}% fee at checkout)</span>
                    <span>{cartSubtotal.toFixed(2)} Karam</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* OPTION 3: Subscriptions */}
      {subTab === 'subscriptions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const pidTarget = planPlatformId || mySubscribablePlatforms[0]?.id;
                if (!pidTarget) {
                  showToast('Register a Platform ID (PID) first to publish subscription plans.', 'error');
                  return;
                }
                void createSubscriptionPlan({
                  platformId: pidTarget,
                  planName,
                  priceKaram: Number(planPrice),
                  billingPeriod: planPeriod,
                }).then((pl) => {
                  if (pl) setPlanName('');
                });
              }}
              className="ak-gold-container rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-bold text-base flex items-center gap-2">
                <Repeat className="w-4 h-4 text-[#9C7A35]" /> Create Subscription Plan under PID
              </h3>
              <select
                value={planPlatformId || mySubscribablePlatforms[0]?.id || ''}
                onChange={(e) => setPlanPlatformId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
              >
                {mySubscribablePlatforms.length === 0 ? (
                  <option value="">Register a PID first</option>
                ) : (
                  mySubscribablePlatforms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.pid} · {p.platformName}
                    </option>
                  ))
                )}
              </select>
              <input
                type="text"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                placeholder="Subscription Name (e.g. Pro Membership)"
                required
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0.01}
                  step="0.01"
                  value={planPrice}
                  onChange={(e) => setPlanPrice(Number(e.target.value))}
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
                />
                <select
                  value={planPeriod}
                  onChange={(e) => setPlanPeriod(e.target.value as 'Weekly' | 'Monthly' | 'Yearly')}
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
                >
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                  <option value="Yearly">Yearly</option>
                </select>
              </div>
              <button type="submit" className="w-full ak-gold-btn py-2.5 rounded-lg text-xs font-bold cursor-pointer">
                Publish Recurring Subscription Plan
              </button>
            </form>

            {/* Available Plans */}
            <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3">
              <h3 className="font-bold text-sm">Available Subscription Plans ({paySubscriptionPlans.length})</h3>
              {paySubscriptionPlans.length === 0 ? (
                <p className="text-xs opacity-65">No recurring plans published yet.</p>
              ) : (
                paySubscriptionPlans.map((pl) => (
                  <div key={pl.id} className="p-3 rounded-xl border border-[var(--ak-border)] space-y-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <div>
                        <p className="font-bold">{pl.planName}</p>
                        <p className="font-mono-num opacity-70">
                          PID: {pl.pid} · {pl.ownerUin} ({pl.ownerName})
                        </p>
                      </div>
                      <span className="font-mono-num font-bold text-[#9C7A35]">
                        {pl.priceKaram} K / {pl.billingPeriod}
                      </span>
                    </div>
                    {pl.ownerUid === currentUser.uid ? (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="number"
                          min={0.01}
                          step="0.01"
                          value={planPriceDrafts[pl.id] ?? pl.priceKaram}
                          onChange={(e) =>
                            setPlanPriceDrafts((prev) => ({ ...prev, [pl.id]: Number(e.target.value) }))
                          }
                          className="w-24 px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent font-mono-num"
                        />
                        <button
                          type="button"
                          onClick={() => void updateSubscriptionPlanPrice(pl.id, planPriceDrafts[pl.id] ?? pl.priceKaram)}
                          className="px-2.5 py-1 rounded border border-[#C5A059] text-xs font-semibold cursor-pointer"
                        >
                          Update Price (Discloses to Subscribers)
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void subscribeToPlan(pl.id)}
                        className="w-full ak-gold-btn py-2 rounded-lg font-bold cursor-pointer"
                      >
                        Authorize {pl.billingPeriod} Subscription ({pl.priceKaram} K)
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* My Subscriptions & Payment History */}
          <div className="lg:col-span-7 rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
            <h3 className="font-bold text-base">My Subscriptions &amp; Billing History ({paySubscriptions.length})</h3>
            {paySubscriptions.length === 0 ? (
              <p className="text-xs opacity-65">No subscriptions yet.</p>
            ) : (
              paySubscriptions.map((sub) => {
                const livePlan = paySubscriptionPlans.find((p) => p.id === sub.planId);
                const priceChanged = livePlan && livePlan.priceKaram !== sub.priceKaram;
                return (
                  <div key={sub.id} className="rounded-xl border border-[var(--ak-border)] p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm">
                          {sub.planName} · PID {sub.pid}
                        </p>
                        <p className="font-mono-num opacity-75">
                          Current Rate: {sub.priceKaram} K / {sub.billingPeriod} · Paid Through:{' '}
                          {new Date(sub.paidThroughDate).toLocaleDateString()} · Next Payment:{' '}
                          {sub.status === 'Cancelled' ? 'Stopped' : new Date(sub.nextPaymentDate).toLocaleDateString()}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-bold ${
                          sub.status === 'Active'
                            ? 'bg-emerald-600/15 text-emerald-700'
                            : sub.status === 'Cancelled'
                              ? 'bg-neutral-500/15 text-neutral-600'
                              : 'bg-red-600/15 text-red-700'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </div>

                    {priceChanged && sub.status !== 'Cancelled' && livePlan && (
                      <div className="rounded-lg bg-amber-50 border border-amber-300 text-amber-900 p-2.5 space-y-1.5">
                        <p className="font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" /> Advance Price Change Notice
                        </p>
                        <p>
                          Plan price updated from {sub.priceKaram} K to {livePlan.priceKaram} K. Your consent is required before billing the updated amount.
                        </p>
                        <label className="flex items-center gap-2 font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(ackPriceChangeIds[sub.id])}
                            onChange={(e) =>
                              setAckPriceChangeIds((prev) => ({ ...prev, [sub.id]: e.target.checked }))
                            }
                          />
                          <span>I acknowledge the new rate of {livePlan.priceKaram} K / {sub.billingPeriod}</span>
                        </label>
                      </div>
                    )}

                    {sub.subscriberUid === currentUser.uid && sub.status !== 'Cancelled' && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void renewSubscriptionCycle(sub.id, Boolean(ackPriceChangeIds[sub.id]))}
                          className="ak-gold-btn px-3 py-1.5 rounded-lg font-bold cursor-pointer"
                        >
                          Collect Next Scheduled Cycle
                        </button>
                        <button
                          type="button"
                          onClick={() => void cancelSubscription(sub.id)}
                          className="px-3 py-1.5 rounded-lg border border-red-400 text-red-600 font-semibold cursor-pointer"
                        >
                          Cancel Anytime (Keep Access Through {new Date(sub.paidThroughDate).toLocaleDateString()})
                        </button>
                      </div>
                    )}

                    <div className="border-t border-[var(--ak-border)] pt-2 space-y-1">
                      <p className="font-bold opacity-75">Payment &amp; Cancellation Log</p>
                      {sub.history.map((h) => (
                        <div key={h.tid} className="flex flex-wrap justify-between gap-2 font-mono-num text-[11px]">
                          <span>
                            {new Date(h.chargedAt).toLocaleDateString()} · {h.tid}
                          </span>
                          <span>{h.note}</span>
                          <span className={h.status === 'Successful' ? 'text-emerald-700 font-bold' : h.status === 'Failed' ? 'text-red-600 font-bold' : 'opacity-70'}>
                            {h.status} {h.amountKaram > 0 ? `(${h.amountKaram} K)` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* OPTIONS 4 & 5: P2P & Community Service Workflow */}
      {subTab === 'community' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => void handleDirectCheckout(e)}
            className="lg:col-span-5 ak-gold-container rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Send className="w-4 h-4 text-[#9C7A35]" /> Direct P2P &amp; Community Service
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setDirectMode('Option4')}
                className={`py-2 rounded-lg font-bold cursor-pointer ${
                  directMode === 'Option4' ? 'ak-gold-btn' : 'bg-white text-[#1A1610] border border-[#C5A059]'
                }`}
              >
                Option 4 · P2P
              </button>
              <button
                type="button"
                onClick={() => setDirectMode('Option5')}
                className={`py-2 rounded-lg font-bold cursor-pointer ${
                  directMode === 'Option5' ? 'ak-gold-btn' : 'bg-white text-[#1A1610] border border-[#C5A059]'
                }`}
              >
                Option 5 · Community
              </button>
            </div>

            {directMode === 'Option5' && (
              <input
                type="text"
                value={communityPid}
                onChange={(e) => setCommunityPid(e.target.value)}
                placeholder={`Community PID (default: ${activePlatform?.pid || 'COMMUNITY'})`}
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
              />
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold block mb-1">Receiving UIN</label>
                <input
                  type="text"
                  list="akpay-direct-uins"
                  value={directReceiverUin}
                  onChange={(e) => setDirectReceiverUin(e.target.value)}
                  placeholder="e.g. UIN-2"
                  required
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
                />
                <datalist id="akpay-direct-uins">
                  {users
                    .filter((u) => u.uid !== currentUser.uid && !u.isBlocked && u.uin)
                    .map((u) => (
                      <option key={u.uid} value={u.uin}>
                        {u.displayName} ({u.uin})
                      </option>
                    ))}
                </datalist>
              </div>
              <div>
                <label className="text-[11px] font-bold block mb-1">Karam Amount</label>
                <input
                  type="number"
                  min={0.01}
                  step="0.01"
                  value={directAmount}
                  onChange={(e) => setDirectAmount(Number(e.target.value))}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs font-mono-num"
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-bold block mb-1">
                {directMode === 'Option5' ? 'Service Requested' : 'What is this transaction for?'}
              </label>
              <input
                type="text"
                value={directPurpose}
                onChange={(e) => setDirectPurpose(e.target.value)}
                required
                placeholder={directMode === 'Option5' ? 'Describe the service to be delivered' : 'Transaction purpose'}
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
              />
            </div>

            <div className="rounded-xl bg-white/85 border border-[#C5A059] p-3 text-xs space-y-1 text-[#1A1610]">
              <p className="font-bold text-[#7A5B1F]">Authorization Preview</p>
              <div className="flex justify-between font-mono-num">
                <span>Receiver</span>
                <span>{directReceiverUin || '—'}</span>
              </div>
              <div className="flex justify-between font-mono-num">
                <span>Amount + {adminConfig.monthlyServiceFeePct}% Fee</span>
                <span>
                  {Number(directAmount || 0).toFixed(2)} +{' '}
                  {Number(((Number(directAmount || 0) * adminConfig.monthlyServiceFeePct) / 100).toFixed(2))} K
                </span>
              </div>
              <div className="flex justify-between">
                <span>Purpose</span>
                <span className="truncate max-w-[180px]">{directPurpose || '—'}</span>
              </div>
            </div>

            <button type="submit" className="w-full ak-gold-btn py-2.5 rounded-lg text-xs font-bold cursor-pointer">
              {directMode === 'Option5'
                ? 'Authorize Community Service Payment'
                : 'Authorize P2P Transfer'}
            </button>
          </form>

          {/* Option 5 Community Service Lifecycle Board */}
          <div className="lg:col-span-7 rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
            <div>
              <h3 className="font-bold text-base">Option 5 · Community Service Delivery &amp; Confirmation Board</h3>
              <p className="text-xs opacity-70">
                Payment Status is tracked separately from Service Status. Refund examination is blocked until the sender confirms service delivery.
              </p>
            </div>
            {communityTransactions.length === 0 ? (
              <p className="text-xs opacity-65">No community service orders recorded yet.</p>
            ) : (
              communityTransactions.map((tx) => {
                const isSender = tx.senderUid === currentUser.uid;
                const isReceiver = tx.receiverUid === currentUser.uid;
                const isConfirmed = tx.serviceStatus === 'Completed' && tx.serviceConfirmation === 'Confirmed';
                return (
                  <div key={tx.id} className="rounded-xl border border-[var(--ak-border)] p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm">
                          {tx.purpose} <span className="font-mono-num opacity-70">({tx.tid})</span>
                        </p>
                        <p className="font-mono-num opacity-75">
                          PID: {tx.pid || 'COMMUNITY'} · {tx.senderUin} → {tx.receiverUin} · {tx.subtotalKaram} K
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5 font-mono-num text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-emerald-600/15 text-emerald-700 font-bold">
                          Payment: {tx.paymentStatus}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-bold ${
                            tx.serviceStatus === 'Completed'
                              ? 'bg-emerald-600/15 text-emerald-700'
                              : tx.serviceStatus === 'Disputed'
                                ? 'bg-red-600/15 text-red-700'
                                : 'bg-amber-500/15 text-amber-700'
                          }`}
                        >
                          Service: {tx.serviceStatus}
                        </span>
                      </div>
                    </div>

                    {tx.deliveryNote && (
                      <p className="p-2.5 rounded-lg border border-[var(--ak-border)] bg-black/5 dark:bg-white/5">
                        <strong>Delivery Note:</strong> {tx.deliveryNote}
                      </p>
                    )}

                    {/* Step 2: Receiver Submits Service Delivery */}
                    {isReceiver && tx.serviceStatus === 'Awaiting Delivery' && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={deliveryNotes[tx.id] || ''}
                          onChange={(e) => setDeliveryNotes((prev) => ({ ...prev, [tx.id]: e.target.value }))}
                          placeholder="Delivery proof or summary note..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => void submitCommunityServiceDelivery(tx.tid, deliveryNotes[tx.id] || '')}
                          className="ak-gold-btn px-3 py-1.5 rounded-lg font-bold cursor-pointer"
                        >
                          Submit Service Delivery
                        </button>
                      </div>
                    )}

                    {/* Step 3: Sender Examines & Confirms or Disputes */}
                    {isSender && (tx.serviceStatus === 'Awaiting Delivery' || tx.serviceStatus === 'Delivery Submitted') && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void confirmCommunityServiceDelivery(tx.tid, 'confirm')}
                          className="ak-gold-btn px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Service Delivery (Complete)
                        </button>
                        <button
                          type="button"
                          onClick={() => void confirmCommunityServiceDelivery(tx.tid, 'dispute')}
                          className="px-3 py-1.5 rounded-lg border border-red-400 text-red-600 font-semibold cursor-pointer"
                        >
                          Mark Disputed
                        </button>
                      </div>
                    )}

                    {/* Refund Examination Rule Enforcement */}
                    <div className="border-t border-[var(--ak-border)] pt-2 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span>
                          Refund Status: <strong>{tx.refundStatus}</strong>
                        </span>
                        {!isConfirmed && (
                          <span className="text-amber-700 font-semibold">
                            Refund examination locked until sender confirms service delivery
                          </span>
                        )}
                      </div>

                      {isSender && isConfirmed && tx.refundStatus === 'Eligible' && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={refundReasons[tx.id] || ''}
                            onChange={(e) => setRefundReasons((prev) => ({ ...prev, [tx.id]: e.target.value }))}
                            placeholder="Post-confirmation refund examination reason..."
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                          />
                          <button
                            type="button"
                            onClick={() => void requestCommunityRefundExamination(tx.tid, refundReasons[tx.id] || '')}
                            className="px-3 py-1.5 rounded-lg border border-[#C5A059] font-semibold cursor-pointer"
                          >
                            Request Refund Examination
                          </button>
                        </div>
                      )}

                      {isReceiver && isConfirmed && tx.refundStatus === 'Examining' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void resolveCommunityRefundExamination(tx.tid, true, 'Approved after post-confirmation review')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                          >
                            Approve Refund
                          </button>
                          <button
                            type="button"
                            onClick={() => void resolveCommunityRefundExamination(tx.tid, false, 'Denied after post-confirmation review')}
                            className="px-3 py-1.5 rounded-lg border border-red-400 text-red-600 font-bold cursor-pointer"
                          >
                            Deny Refund
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* OPTION 6: Self-Print Karam Balance & Redeem */}
      {subTab === 'printed_karam' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Issue Printed Karam */}
            <form
              onSubmit={(e) => void handleIssuePrintedKaram(e)}
              className="ak-gold-container rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#9C7A35]" />
                <h3 className="font-bold text-base">Self-Print Karam from Balance</h3>
              </div>
              <p className="text-xs opacity-85">
                Deduct an exact amount from your spendable Karam balance into a single-use cryptographic Printed Karam slip. Anyone holding its reference code—including you—can redeem it back into an Akrmna account.
              </p>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0.01}
                  max={100000}
                  step="0.01"
                  value={printAmount}
                  onChange={(e) => setPrintAmount(Number(e.target.value))}
                  required
                  className="flex-1 px-3 py-2.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num text-sm font-bold"
                />
                <button type="submit" className="ak-gold-btn px-4 py-2.5 rounded-lg text-xs font-bold cursor-pointer">
                  Print {Number(printAmount || 0)} Karam Slip
                </button>
              </div>

              {latestIssuedSlip && latestIssuedSlip.localReferenceCode && (
                <div className="rounded-xl bg-white border-2 border-dashed border-[#96722D] p-4 space-y-2 text-[#1A1610]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#7A5B1F]">PRINTED KARAM VOUCHER</span>
                    <span className="font-mono-num font-bold text-emerald-700">{latestIssuedSlip.amountKaram} K</span>
                  </div>
                  <p className="font-mono-num text-base font-bold tracking-wider break-all select-all">
                    {latestIssuedSlip.localReferenceCode}
                  </p>
                  <p className="text-[11px] opacity-70">
                    Issued by {latestIssuedSlip.issuerUin} · Valid for 1 redemption by any UIN. Save this code safely.
                  </p>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(latestIssuedSlip.localReferenceCode || '');
                        showToast('Printed Karam reference code copied!', 'success');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#C5A059] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Code
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print Voucher
                    </button>
                  </div>
                </div>
              )}
            </form>

            {/* Redeem Printed Karam */}
            <form
              onSubmit={(e) => void handleRedeemPrintedKaram(e)}
              className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#C5A059]" />
                <h3 className="font-bold text-base">Redeem Printed Karam by Reference Number</h3>
              </div>
              <p className="text-xs opacity-75">
                Enter any valid unredeemed Printed Karam reference code (even one you issued yourself) to credit your account immediately and deactivate the slip permanently.
              </p>
              <input
                type="text"
                value={redeemCodeInput}
                onChange={(e) => setRedeemCodeInput(e.target.value)}
                placeholder="AKP-XXXX-XXXX-XXXX-XXXX"
                required
                className="w-full px-3 py-2.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num text-sm"
              />
              <button
                type="submit"
                disabled={redeemBusy}
                className="w-full ak-gold-btn py-2.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {redeemBusy ? 'Verifying & Redeeming...' : `Redeem into ${currentUser.uin}`}
              </button>
              <div className="rounded-xl border border-[var(--ak-border)] p-3 text-xs space-y-1 opacity-80">
                <p className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C5A059]" /> Cryptographic Conservation Rules
                </p>
                <p>• Reference codes are stored exclusively as one-way SHA-256 hashes.</p>
                <p>• Once redeemed, the voucher transitions permanently to Redeemed and cannot be reused.</p>
              </div>
            </form>
          </div>

          {/* Issued Vouchers Table */}
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3">
            <h3 className="font-bold text-base">My Printed Karam Slips ({printedKaramVouchers.length})</h3>
            {printedKaramVouchers.length === 0 ? (
              <p className="text-xs opacity-65">You have not issued any Printed Karam vouchers yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--ak-border)] uppercase opacity-65">
                      <th className="py-2 pr-3">Reference Hint / Local Slip</th>
                      <th className="py-2 pr-3">Amount</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Redeemed By</th>
                      <th className="py-2">Issued</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printedKaramVouchers.map((v) => (
                      <tr key={v.id} className="border-b border-[var(--ak-border)]/60">
                        <td className="py-2.5 pr-3 font-mono-num font-semibold">
                          {v.localReferenceCode || v.maskedHint}
                          {v.localReferenceCode && v.status === 'Issued' && (
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(v.localReferenceCode || '');
                                showToast('Copied reference code.', 'info');
                              }}
                              className="ml-2 underline text-[#9C7A35] cursor-pointer"
                            >
                              Copy
                            </button>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 font-mono-num font-bold">{v.amountKaram} K</td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              v.status === 'Issued'
                                ? 'bg-amber-500/15 text-amber-700'
                                : 'bg-emerald-600/15 text-emerald-700'
                            }`}
                          >
                            {v.status}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-mono-num">{v.redeemedByUin || '—'}</td>
                        <td className="py-2.5 opacity-75">{new Date(v.issuedAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* UNIFIED TRANSACTION RECORDS TABLE */}
      {subTab === 'transactions' && (
        <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold text-base">Akrmna Pay Transaction Records (TID Audit Log)</h3>
            <input
              type="text"
              value={txFilter}
              onChange={(e) => setTxFilter(e.target.value)}
              placeholder="Filter by TID, PID, PN, UIN, or purpose..."
              className="w-72 px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--ak-border)] uppercase opacity-65">
                  <th className="py-2 pr-3">TID</th>
                  <th className="py-2 pr-3">Option</th>
                  <th className="py-2 pr-3">PID</th>
                  <th className="py-2 pr-3">Sender → Receiver(s)</th>
                  <th className="py-2 pr-3">PN / Items</th>
                  <th className="py-2 pr-3">Total</th>
                  <th className="py-2 pr-3">Payment</th>
                  <th className="py-2 pr-3">Service</th>
                  <th className="py-2 pr-3">Refund</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="border-b border-[var(--ak-border)]/60">
                    <td className="py-2.5 pr-3 font-mono-num font-bold">
                      {tx.tid}
                      {tx.payLinkId && (
                        <span className="block text-[10px] font-normal opacity-70">{tx.payLinkId}</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">{tx.optionType}</td>
                    <td className="py-2.5 pr-3 font-mono-num">{tx.pid || '—'}</td>
                    <td className="py-2.5 pr-3 font-mono-num">
                      {tx.senderUin} → {tx.receiverUin}
                    </td>
                    <td className="py-2.5 pr-3">
                      {tx.items.length > 0
                        ? tx.items.map((it) => `${it.pn} ×${it.quantity} (${it.unitPriceKaram}K)`).join(', ')
                        : tx.purpose}
                    </td>
                    <td className="py-2.5 pr-3 font-mono-num font-bold">{tx.totalAmountKaram.toFixed(2)} K</td>
                    <td className="py-2.5 pr-3 font-semibold">{tx.paymentStatus}</td>
                    <td className="py-2.5 pr-3">{tx.serviceStatus}</td>
                    <td className="py-2.5 pr-3">{tx.refundStatus}</td>
                    <td className="py-2.5 font-mono-num opacity-70">{new Date(tx.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
                {filteredTransactions.length === 0 && (
                  <tr>
                    <td colSpan={10} className="py-8 text-center opacity-60">
                      No Akrmna Pay transactions recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AkrmnaPayWidgetModal
        open={widgetModalState.open}
        pid={widgetModalState.pid}
        pn={widgetModalState.pn}
        receiverUin={widgetModalState.receiverUin}
        amountKaram={widgetModalState.amountKaram}
        reference={widgetModalState.reference}
        optionType={widgetModalState.optionType}
        subscriptionPlanId={widgetModalState.subscriptionPlanId}
        payLinkId={widgetModalState.payLinkId}
        issuerUin={widgetModalState.issuerUin}
        lockOption={widgetModalState.lockOption}
        initialItems={widgetModalState.initialItems}
        feePct={adminConfig.monthlyServiceFeePct || 1}
        onClose={() => setWidgetModalState((prev) => ({ ...prev, open: false }))}
        onConfirmed={() => {
          setCartQtyByProdId({});
        }}
      />
    </div>
  );
};
