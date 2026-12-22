import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lock,
  LogIn,
  Package,
  RefreshCw,
  Repeat,
  ShieldCheck,
  ShoppingCart,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { authFetch } from '../lib/firebase';
import { AkrmnaLogo } from './AkrmnaLogo';
import type { AkrmnaPayOptionType, AkrmnaPayProduct } from '../types/akrmna';

export interface WidgetConfirmationResult {
  ok: boolean;
  tid?: string;
  confirmationId?: string;
  pid?: string;
  optionType?: AkrmnaPayOptionType;
  senderUin?: string;
  receiverUin?: string;
  amountKaram?: number;
  feeKaram?: number;
  totalKaram?: number;
  reference?: string;
  confirmedAt?: string;
  error?: string;
}

export interface WidgetCartItemInput {
  productId?: string;
  pn: string;
  receiverUin: string;
  productName?: string;
  unitPriceKaram?: number;
  quantity: number;
}

interface AkrmnaPayWidgetModalProps {
  open: boolean;
  receiverUin: string;
  amountKaram: number;
  reference: string;
  pid?: string;
  pn?: string;
  optionType?: 'Option1' | 'Option2' | 'Option3' | 'Option4' | 'Option5';
  subscriptionPlanId?: string;
  initialItems?: WidgetCartItemInput[];
  feePct?: number;
  parentOrigin?: string;
  standalone?: boolean;
  onClose: () => void;
  onConfirmed?: (result: WidgetConfirmationResult) => void;
}

function getSafeOrigin(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.origin || parsed.origin === 'null') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export const AkrmnaPayWidgetModal: React.FC<AkrmnaPayWidgetModalProps> = ({
  open,
  receiverUin,
  amountKaram,
  reference,
  pid,
  pn,
  optionType,
  subscriptionPlanId,
  initialItems,
  feePct = 1,
  parentOrigin,
  standalone = false,
  onClose,
  onConfirmed,
}) => {
  const {
    currentUser,
    isSignedIn,
    hasLivePicture,
    openLivePicturePrompt,
    authReady,
    users,
    unverifiedKaram,
    signInWithGoogle,
    logoutUser,
    payPlatforms,
    payProducts,
    paySubscriptionPlans,
    executePidCheckout,
    subscribeToPlan,
  } = useAkrmna();

  const [signingIn, setSigningIn] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [manualReceiverUin, setManualReceiverUin] = useState('');
  const [manualAmount, setManualAmount] = useState<string>('');
  const [manualPurpose, setManualPurpose] = useState<string>('');
  const [cartQuantities, setCartQuantities] = useState<Record<string, number>>({});
  const [selectedPlanId, setSelectedPlanId] = useState<string>(subscriptionPlanId || '');
  const [activeMode, setActiveMode] = useState<'Option1' | 'Option2' | 'Option3' | 'Option4' | 'Option5'>(
    optionType || (pid ? 'Option1' : 'Option4')
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<WidgetConfirmationResult | null>(null);
  const [idemKey, setIdemKey] = useState<string>(() => `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  const safeParentOrigin = useMemo(() => getSafeOrigin(parentOrigin), [parentOrigin]);

  const matchedPlatform = useMemo(
    () =>
      pid
        ? payPlatforms.find((p) => p.pid.toUpperCase() === pid.trim().toUpperCase())
        : undefined,
    [payPlatforms, pid]
  );

  const pidProducts = useMemo(() => {
    if (!pid) return [];
    const targetPid = pid.trim().toUpperCase();
    return payProducts.filter(
      (prod) =>
        prod.pid.toUpperCase() === targetPid &&
        (!pn || prod.pn.toUpperCase() === pn.trim().toUpperCase() || (initialItems && initialItems.length > 0))
    );
  }, [payProducts, pid, pn, initialItems]);

  const pidPlans = useMemo(() => {
    if (!pid) return [];
    const targetPid = pid.trim().toUpperCase();
    return paySubscriptionPlans.filter((pl) => pl.pid.toUpperCase() === targetPid && pl.active);
  }, [paySubscriptionPlans, pid]);

  // Pre-seed quantities from initialItems or single PN param when opened
  useEffect(() => {
    if (!open) return;
    setIdemKey(`idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setReceipt(null);
    setErrorMsg(null);
    if (optionType) {
      setActiveMode(optionType);
    } else if (matchedPlatform) {
      setActiveMode(matchedPlatform.defaultOptionMode);
    } else if (subscriptionPlanId || pidPlans.length > 0) {
      setActiveMode('Option3');
    } else if (pidProducts.length > 0) {
      const hasMultiReceivers = new Set(pidProducts.map((p) => p.receiverUid)).size > 1;
      setActiveMode(hasMultiReceivers ? 'Option2' : 'Option1');
    }

    if (subscriptionPlanId) {
      setSelectedPlanId(subscriptionPlanId);
    } else if (pidPlans.length > 0 && !selectedPlanId) {
      setSelectedPlanId(pidPlans[0].id);
    }

    const seeded: Record<string, number> = {};
    if (initialItems && initialItems.length > 0) {
      initialItems.forEach((it) => {
        const matched = payProducts.find(
          (p) =>
            (it.productId && p.id === it.productId) ||
            ((!pid || p.pid.toUpperCase() === pid.trim().toUpperCase()) &&
              p.pn.toUpperCase() === it.pn.trim().toUpperCase() &&
              (!it.receiverUin || p.receiverUin.toUpperCase() === it.receiverUin.trim().toUpperCase()))
        );
        if (matched) {
          seeded[matched.id] = Math.max(1, Math.floor(Number(it.quantity || 1)));
        }
      });
    } else if (pn && pidProducts.length > 0) {
      const single = pidProducts.find((p) => p.pn.toUpperCase() === pn.trim().toUpperCase());
      if (single) seeded[single.id] = 1;
    }
    if (Object.keys(seeded).length > 0) {
      setCartQuantities(seeded);
    }
  }, [open, optionType, matchedPlatform, subscriptionPlanId, pidPlans, pidProducts, initialItems, pn, pid, payProducts, selectedPlanId]);

  const selectedPlan = useMemo(
    () => pidPlans.find((pl) => pl.id === selectedPlanId) || pidPlans[0],
    [pidPlans, selectedPlanId]
  );

  // Verified line items computed purely from canonical Akrmna product prices & receivers
  const verifiedCartItems = useMemo(() => {
    const out: { product: AkrmnaPayProduct; quantity: number; lineTotal: number }[] = [];
    pidProducts.forEach((prod) => {
      const qty = Math.floor(Number(cartQuantities[prod.id] || 0));
      if (qty > 0) {
        out.push({
          product: prod,
          quantity: qty,
          lineTotal: Number((prod.unitPriceKaram * qty).toFixed(2)),
        });
      }
    });
    return out;
  }, [pidProducts, cartQuantities]);

  const perReceiverBreakdown = useMemo(() => {
    const map = new Map<string, { receiverUin: string; receiverName: string; subtotal: number }>();
    verifiedCartItems.forEach(({ product, lineTotal }) => {
      const prev = map.get(product.receiverUid);
      if (prev) {
        prev.subtotal = Number((prev.subtotal + lineTotal).toFixed(2));
      } else {
        map.set(product.receiverUid, {
          receiverUin: product.receiverUin,
          receiverName: product.receiverName,
          subtotal: lineTotal,
        });
      }
    });
    return Array.from(map.values());
  }, [verifiedCartItems]);

  const isCatalogCheckout = (activeMode === 'Option1' || activeMode === 'Option2') && pidProducts.length > 0;
  const isSubscriptionCheckout = activeMode === 'Option3' && Boolean(selectedPlan);

  const lockedReceiverUin = receiverUin.trim();
  const isReceiverLocked = lockedReceiverUin.length > 0;
  const cleanReceiverUin = isCatalogCheckout
    ? perReceiverBreakdown.map((r) => r.receiverUin).join(', ')
    : isSubscriptionCheckout && selectedPlan
      ? selectedPlan.ownerUin
      : isReceiverLocked
        ? lockedReceiverUin
        : manualReceiverUin.trim();

  const cleanAmount = isCatalogCheckout
    ? Number(verifiedCartItems.reduce((sum, x) => sum + x.lineTotal, 0).toFixed(2))
    : isSubscriptionCheckout && selectedPlan
      ? selectedPlan.priceKaram
      : Number.isFinite(Number(manualAmount || amountKaram))
        ? Number(Number(manualAmount || amountKaram).toFixed(2))
        : 0;

  const cleanFee = Number(((cleanAmount * feePct) / 100).toFixed(2));
  const totalRequired = Number((cleanAmount + cleanFee).toFixed(2));
  const cleanReference = (
    manualPurpose.trim() ||
    (isSubscriptionCheckout && selectedPlan
      ? `Subscription: ${selectedPlan.planName} (${selectedPlan.billingPeriod})`
      : reference || (pid ? `PID Checkout (${pid})` : 'External Integration'))
  ).slice(0, 200);

  const merchantUser = useMemo(
    () =>
      users.find(
        (u) => u.uin.toUpperCase() === cleanReceiverUin.toUpperCase() || u.uid === cleanReceiverUin
      ),
    [users, cleanReceiverUin]
  );

  const isSelfPayment =
    isSignedIn &&
    (isCatalogCheckout
      ? verifiedCartItems.some((c) => c.product.receiverUid === currentUser.uid)
      : cleanReceiverUin.length > 0 && cleanReceiverUin.toUpperCase() === currentUser.uin.toUpperCase());

  const inventoryError = useMemo(() => {
    for (const { product, quantity } of verifiedCartItems) {
      if (!product.isUnlimited && quantity > product.inventoryQty) {
        return `Insufficient inventory for ${product.name} (${product.pn}): ${product.inventoryQty} remaining.`;
      }
    }
    return null;
  }, [verifiedCartItems]);

  const isInvalidOrder = isCatalogCheckout
    ? verifiedCartItems.length === 0 || cleanAmount <= 0 || Boolean(inventoryError)
    : isSubscriptionCheckout
      ? !selectedPlan
      : !cleanReceiverUin || cleanAmount <= 0 || cleanAmount > 1_000_000;

  const hasInsufficientBalance = isSignedIn && currentUser.balanceKaram < totalRequired;

  if (!open) return null;

  const notifyParent = (type: string, detail?: unknown) => {
    if (!standalone || !safeParentOrigin || window.parent === window) return;
    window.parent.postMessage({ type, detail }, safeParentOrigin);
  };

  const handleClose = () => {
    if (processing) return;
    setErrorMsg(null);
    setReceipt(null);
    setManualReceiverUin('');
    notifyParent('akrmna-payment-closed');
    onClose();
  };

  const handleSignIn = async () => {
    setErrorMsg(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in was canceled or failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSwitchAccount = async () => {
    setErrorMsg(null);
    setReceipt(null);
    await logoutUser();
  };

  const handleConfirmPayment = async () => {
    setErrorMsg(null);
    if (!isSignedIn) {
      setErrorMsg('Please sign in to your Akrmna account first.');
      return;
    }
    if (!hasLivePicture) {
      openLivePicturePrompt();
      setErrorMsg('Take your live verification picture first to use Akrmna Pay and Akrmna Bank.');
      return;
    }
    if (inventoryError) {
      setErrorMsg(inventoryError);
      return;
    }
    if (isInvalidOrder) {
      setErrorMsg('Select valid items/receiver and ensure the Karam amount is positive.');
      return;
    }
    if (isSelfPayment) {
      setErrorMsg('You cannot pay your own receiving UIN.');
      return;
    }
    if (hasInsufficientBalance) {
      setErrorMsg(
        unverifiedKaram > 0
          ? `Insufficient Verified Spendable Balance (need ${totalRequired} K). Your ${unverifiedKaram} K in Unverified Karam cannot be used until verified.`
          : `Insufficient Verified Spendable Balance (need ${totalRequired} K).`
      );
      return;
    }

    setProcessing(true);
    try {
      const apiReceiver = cleanReceiverUin.split(',')[0]?.trim() || cleanReceiverUin;
      const res = await authFetch('/api/widget/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderUin: currentUser.uin,
          receiverUin: apiReceiver,
          amountKaram: cleanAmount,
          reference: cleanReference,
          pid: pid || matchedPlatform?.pid,
          optionType: activeMode,
          idempotencyKey: idemKey,
        }),
      });
      const data = (await res.json()) as WidgetConfirmationResult;
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not authorize Akrmna Pay transaction.');
        return;
      }

      let recordedTid = data.tid || data.confirmationId;
      if (isSubscriptionCheckout && selectedPlan) {
        const sub = await subscribeToPlan(selectedPlan.id, idemKey);
        if (!sub) {
          setErrorMsg('Subscription authorization failed. Balance was not changed.');
          return;
        }
        recordedTid = sub.history[0]?.tid || recordedTid;
      } else if (isCatalogCheckout) {
        const tx = await executePidCheckout({
          pid: pid || matchedPlatform?.pid,
          optionType: activeMode === 'Option2' ? 'Option2' : 'Option1',
          items: verifiedCartItems.map((ci) => ({
            productId: ci.product.id,
            pn: ci.product.pn,
            receiverUin: ci.product.receiverUin,
            quantity: ci.quantity,
          })),
          purpose: cleanReference,
          idempotencyKey: idemKey,
        });
        if (!tx) {
          setErrorMsg('Checkout did not complete (check balance & inventory).');
          return;
        }
        recordedTid = tx.tid;
      } else {
        const tx = await executePidCheckout({
          pid: pid || matchedPlatform?.pid,
          optionType: activeMode === 'Option5' ? 'Option5' : 'Option4',
          directReceiverUin: cleanReceiverUin,
          amountKaram: cleanAmount,
          purpose: cleanReference,
          idempotencyKey: idemKey,
        });
        if (!tx) {
          setErrorMsg('Transaction could not be completed.');
          return;
        }
        recordedTid = tx.tid;
      }

      const finalResult: WidgetConfirmationResult = {
        ...data,
        ok: true,
        tid: recordedTid,
        confirmationId: recordedTid,
        pid: pid || matchedPlatform?.pid,
        optionType: activeMode,
        senderUin: currentUser.uin,
        receiverUin: cleanReceiverUin,
        amountKaram: cleanAmount,
        feeKaram: data.feeKaram ?? cleanFee,
        totalKaram: Number((cleanAmount + (data.feeKaram ?? cleanFee)).toFixed(2)),
        reference: cleanReference,
      };
      setReceipt(finalResult);
      onConfirmed?.(finalResult);
      notifyParent('akrmna-payment-confirmed', finalResult);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Akrmna Pay request failed.');
    } finally {
      setProcessing(false);
    }
  };

  const cardContent = (
    <div
      className="w-full max-w-lg rounded-2xl border border-[#C5A059] bg-[#FAF7F0] text-[#1A1610] shadow-2xl overflow-hidden my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[92dvh] flex flex-col min-w-0"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="ak-gold-container px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-3 border-b border-[#C5A059]/60 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <AkrmnaLogo size={32} />
          <div className="min-w-0">
            <h3 className="font-cinzel font-bold text-base leading-tight truncate">
              Akrmna Pay {pid ? `· PID: ${pid}` : ''}
            </h3>
            <p className="text-[11px] opacity-85 truncate">
              {matchedPlatform
                ? `${matchedPlatform.platformName} (${matchedPlatform.ownerUin}) · ${activeMode}`
                : 'Verified UIN / PID / PN / TID Checkout'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClose}
          disabled={processing}
          aria-label="Close Akrmna Pay"
          className="p-1.5 rounded-lg hover:bg-black/10 transition cursor-pointer disabled:opacity-40 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 sm:p-5 space-y-4 overflow-y-auto min-w-0">
        {/* PID Options Switcher when inside a registered PID */}
        {pid && !receipt && (pidProducts.length > 0 || pidPlans.length > 0) && (
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {pidProducts.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setActiveMode(new Set(pidProducts.map((p) => p.receiverUid)).size > 1 ? 'Option2' : 'Option1')
                }
                className={`px-2.5 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  activeMode === 'Option1' || activeMode === 'Option2'
                    ? 'ak-gold-btn border-[#96722D]'
                    : 'bg-white border-[#C5A059]/50 text-[#5A4B2E]'
                }`}
              >
                <ShoppingCart className="w-3 h-3" /> Products ({pidProducts.length})
              </button>
            )}
            {pidPlans.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveMode('Option3')}
                className={`px-2.5 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  activeMode === 'Option3'
                    ? 'ak-gold-btn border-[#96722D]'
                    : 'bg-white border-[#C5A059]/50 text-[#5A4B2E]'
                }`}
              >
                <Repeat className="w-3 h-3" /> Subscriptions ({pidPlans.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveMode('Option5')}
              className={`px-2.5 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1 cursor-pointer ${
                activeMode === 'Option5'
                  ? 'ak-gold-btn border-[#96722D]'
                  : 'bg-white border-[#C5A059]/50 text-[#5A4B2E]'
              }`}
            >
              <Users className="w-3 h-3" /> Community Service
            </button>
          </div>
        )}

        {/* Option 1 / Option 2 Catalog Selector */}
        {isCatalogCheckout && !receipt && (
          <div className="rounded-xl bg-white border border-[#C5A059]/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#7A5B1F]">
              <span className="inline-flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" /> Verified PID Products ({activeMode})
              </span>
              <span className="font-mono-num">
                {verifiedCartItems.reduce((s, x) => s + x.quantity, 0)} selected
              </span>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {pidProducts.map((prod) => {
                const qty = cartQuantities[prod.id] || 0;
                const soldOut = !prod.isUnlimited && prod.inventoryQty <= 0;
                return (
                  <div
                    key={prod.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[#E6DAC0] bg-[#FFFDFA] text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{prod.name}</p>
                      <p className="text-[11px] text-[#6E5C38] font-mono-num">
                        PN: {prod.pn} · Receiver: {prod.receiverUin} · {prod.unitPriceKaram} K
                      </p>
                      <p className="text-[10px] text-neutral-500">
                        {prod.isUnlimited ? 'Unlimited inventory' : `In stock: ${prod.inventoryQty}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={prod.isUnlimited ? 9999 : prod.inventoryQty}
                        disabled={soldOut}
                        value={qty}
                        onChange={(e) => {
                          const next = Math.max(0, Math.floor(Number(e.target.value || 0)));
                          setCartQuantities((prev) => ({ ...prev, [prod.id]: next }));
                        }}
                        className="w-16 px-2 py-1 rounded border border-[#C5A059] font-mono-num text-xs bg-white"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {perReceiverBreakdown.length > 0 && (
              <div className="border-t border-[#E6DAC0] pt-2 space-y-1 text-[11px]">
                <p className="font-bold text-[#7A5B1F]">Per-Receiver Sales Split (Locked by PN)</p>
                {perReceiverBreakdown.map((r) => (
                  <div key={r.receiverUin} className="flex justify-between font-mono-num">
                    <span>
                      {r.receiverUin} · {r.receiverName}
                    </span>
                    <span className="font-bold">{r.subtotal.toFixed(2)} K</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Option 3 Subscription Plan Selector */}
        {isSubscriptionCheckout && selectedPlan && !receipt && (
          <div className="rounded-xl bg-white border border-[#C5A059]/70 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#7A5B1F]">Recurring Subscription Authorization</span>
              <span className="font-mono-num font-bold">{selectedPlan.billingPeriod}</span>
            </div>
            {pidPlans.length > 1 && (
              <select
                value={selectedPlan.id}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] text-xs bg-[#FFFDFA]"
              >
                {pidPlans.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.planName} — {pl.priceKaram} K / {pl.billingPeriod}
                  </option>
                ))}
              </select>
            )}
            <div className="flex justify-between">
              <span className="text-[#6E5C38]">Plan</span>
              <span className="font-bold">{selectedPlan.planName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E5C38]">Price &amp; Frequency</span>
              <span className="font-mono-num font-bold">
                {selectedPlan.priceKaram} K / {selectedPlan.billingPeriod}
              </span>
            </div>
            <p className="text-[11px] text-neutral-600 bg-[#FAF7F0] rounded p-2 border border-[#E6DAC0]">
              You explicitly authorize this recurring schedule. You may cancel anytime to stop the next scheduled payment while retaining paid-period access.
            </p>
          </div>
        )}

        {/* Order Summary */}
        <div className="rounded-xl bg-white border border-[#C5A059]/60 p-3.5 space-y-2 text-xs">
          {!isCatalogCheckout && !isSubscriptionCheckout && (
            isReceiverLocked ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6E5C38] font-medium inline-flex items-center gap-1">
                  <Lock className="w-3 h-3 text-[#9C7A35]" /> Receiver UIN (Locked)
                </span>
                <span className="font-mono-num font-bold text-[#1A1610]">
                  {cleanReceiverUin}
                  {merchantUser ? ` · ${merchantUser.displayName}` : ''}
                </span>
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-[#6E5C38] font-medium block">
                  Receiver UIN {activeMode === 'Option5' ? '(Community Service Provider)' : ''}
                </label>
                <input
                  type="text"
                  list="akrmna-widget-receiver-uins"
                  value={manualReceiverUin}
                  disabled={processing || Boolean(receipt)}
                  onChange={(e) => setManualReceiverUin(e.target.value)}
                  placeholder="e.g. UIN-2"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-[#FFFDFA] text-[#1A1610] text-xs font-mono-num disabled:opacity-60"
                />
                <datalist id="akrmna-widget-receiver-uins">
                  {users
                    .filter((u) => (!isSignedIn || u.uid !== currentUser.uid) && !u.isBlocked && u.uin)
                    .map((u) => (
                      <option key={u.uid} value={u.uin}>
                        {u.displayName} ({u.uin})
                      </option>
                    ))}
                </datalist>
              </div>
            )
          )}

          {!isCatalogCheckout && !isSubscriptionCheckout && amountKaram <= 0 && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[#6E5C38] font-medium block mb-1">Amount (Karam)</label>
                <input
                  type="number"
                  min={0.01}
                  step="0.01"
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  placeholder="25"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] font-mono-num text-xs bg-[#FFFDFA]"
                />
              </div>
              <div>
                <label className="text-[#6E5C38] font-medium block mb-1">What is it for?</label>
                <input
                  type="text"
                  value={manualPurpose}
                  onChange={(e) => setManualPurpose(e.target.value)}
                  placeholder={activeMode === 'Option5' ? 'Service requested' : 'Purpose'}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] text-xs bg-[#FFFDFA]"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[#6E5C38] font-medium">Purpose / Reference</span>
            <span className="font-medium truncate max-w-[240px]">{cleanReference}</span>
          </div>
          <div className="border-t border-[#E6DAC0] pt-2 flex items-center justify-between gap-2">
            <span className="text-[#6E5C38]">Subtotal + {feePct}% Service Fee</span>
            <span className="font-mono-num text-[#6E5C38]">
              {cleanAmount.toFixed(2)} + {cleanFee.toFixed(2)} K
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-sm font-bold">
            <span>Total Due</span>
            <span className="font-mono-num text-[#8A6826]">{totalRequired.toFixed(2)} Karam</span>
          </div>
          {activeMode === 'Option5' && !receipt && (
            <p className="text-[11px] text-[#6E5C38] bg-[#FAF7F0] p-2 rounded border border-[#E6DAC0]">
              Community Service sequence: Payment (Awaiting Delivery) → Receiver Submits Delivery → Sender Examines &amp; Confirms → Completed. Refunds are only examinable after confirmation.
            </p>
          )}
        </div>

        {/* Receipt View */}
        {receipt ? (
          <div className="space-y-4 text-center py-2">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-base text-emerald-800">Payment Confirmed</h4>
              <p className="text-xs text-neutral-600">
                Transaction recorded across Akrmna Bank &amp; verified under {receipt.receiverUin}.
              </p>
            </div>
            <div className="rounded-xl bg-white border border-emerald-200 p-3 text-left text-xs space-y-1.5 font-mono-num">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Transaction ID (TID)</span>
                <span className="font-bold">{receipt.tid || receipt.confirmationId}</span>
              </div>
              {receipt.pid && (
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-500">Platform ID (PID)</span>
                  <span className="font-bold">{receipt.pid}</span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">From UIN</span>
                <span className="font-bold">{receipt.senderUin}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">To UIN(s)</span>
                <span className="font-bold text-right">{receipt.receiverUin}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Total Paid</span>
                <span className="font-bold text-emerald-700">{receipt.totalKaram?.toFixed(2)} K</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-full ak-gold-btn py-2.5 rounded-xl text-sm font-bold cursor-pointer"
            >
              Done &amp; Return
            </button>
          </div>
        ) : !authReady ? (
          <div className="py-6 text-center text-xs text-neutral-600 flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-[#9C7A35]" />
            Checking Akrmna session...
          </div>
        ) : !isSignedIn ? (
          <div className="space-y-3 text-center">
            <div className="rounded-xl bg-[#F2E9D5] border border-[#C5A059]/60 p-3.5 text-xs space-y-1.5">
              <p className="font-bold text-[#7A5B1F] flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Step 1 of 2: Sign in to Akrmna
              </p>
              <p className="text-[#4E422B]">
                Sign in with your verified Google account to load your Akrmna UIN and authorize this transaction.
              </p>
            </div>
            {errorMsg && (
              <div className="rounded-lg bg-red-50 border border-red-300 text-red-800 text-xs p-2.5 text-left flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleSignIn()}
              className="w-full ak-gold-btn py-3 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              {signingIn ? 'Opening Google Sign-In...' : 'Sign in to Akrmna to Continue'}
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="w-full py-2 rounded-xl border border-[#C5A059]/50 text-xs font-medium text-[#5A4B2E] hover:bg-black/5 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl bg-white border border-[#C5A059] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#7A5B1F] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> Step 2 of 2: Confirm with Your UIN
                </span>
                <button
                  type="button"
                  onClick={() => void handleSwitchAccount()}
                  className="text-[11px] font-semibold text-[#8A6826] underline cursor-pointer"
                >
                  Switch Account
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#EEE4CE]">
                <div className="min-w-0">
                  <p className="font-bold truncate">{currentUser.displayName}</p>
                  <p className="text-[11px] text-neutral-500 truncate">{currentUser.email}</p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#F5ECDA] border border-[#C5A059] font-mono-num font-bold text-[#7A5B1F] shrink-0 inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" /> {currentUser.uin}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                <span className="inline-flex items-center gap-1 text-neutral-600">
                  <Wallet className="w-3.5 h-3.5 text-[#9C7A35]" /> Verified Spendable
                </span>
                <span className="font-mono-num font-bold text-emerald-700">
                  {currentUser.balanceKaram.toLocaleString()} K
                </span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 text-xs font-mono-num font-bold text-[#5A4B2E] py-0.5">
              <span>{currentUser.uin}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#9C7A35]" />
              <span className="truncate max-w-[220px]">{cleanReceiverUin || '—'}</span>
            </div>

            {(isInvalidOrder || isSelfPayment || hasInsufficientBalance || errorMsg || inventoryError) && (
              <div className="rounded-lg bg-red-50 border border-red-300 text-red-800 text-xs p-2.5 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {errorMsg ||
                    inventoryError ||
                    (isInvalidOrder
                      ? 'Select items or enter a valid receiver UIN and positive Karam amount.'
                      : isSelfPayment
                        ? 'Cannot pay your own receiving UIN.'
                        : `Insufficient Verified Spendable Balance (need ${totalRequired.toFixed(2)} K).`)}
                </span>
              </div>
            )}

            {!hasLivePicture && (
              <div className="rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs p-2.5 flex items-center justify-between gap-2">
                <span>Live picture verification is required before paying.</span>
                <button
                  type="button"
                  onClick={openLivePicturePrompt}
                  className="px-2.5 py-1 rounded bg-[#C5A059] text-white font-bold shrink-0 cursor-pointer"
                >
                  Take Picture
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={processing || !hasLivePicture || isInvalidOrder || isSelfPayment || hasInsufficientBalance}
              onClick={() => void handleConfirmPayment()}
              className="w-full ak-gold-btn py-3 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {processing
                ? 'Authorizing & Generating TID...'
                : isSubscriptionCheckout
                  ? `Authorize Subscription (${totalRequired.toFixed(2)} K) with ${currentUser.uin}`
                  : `Confirm & Pay ${totalRequired.toFixed(2)} K with ${currentUser.uin}`}
            </button>
            <button
              type="button"
              disabled={processing}
              onClick={handleClose}
              className="w-full py-2 rounded-xl border border-[#C5A059]/50 text-xs font-medium text-[#5A4B2E] hover:bg-black/5 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain bg-gradient-to-br from-[#1A1610] via-[#2B2418] to-[#1A1610]">
        {cardContent}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-5 overflow-y-auto overscroll-contain"
      onClick={handleClose}
    >
      {cardContent}
    </div>
  );
};
