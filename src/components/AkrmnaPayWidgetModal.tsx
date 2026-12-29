import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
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
import { doc, getDoc } from 'firebase/firestore';
import { useAkrmna } from '../context/AkrmnaContext';
import { authFetch, db } from '../lib/firebase';
import { PAY_OPTION_META_BY_ID } from '../lib/akrmnaPayLinks';
import {
  computeCommunityFee,
  formatCommunityFeeLabel,
  isOriginAllowedForDomain,
} from '../lib/communityPayDomain';
import { AkrmnaLogo } from './AkrmnaLogo';
import type { AkrmnaPayLink, AkrmnaPayLinkOptionType, AkrmnaPayOptionType, AkrmnaPayProduct } from '../types/akrmna';

export interface WidgetConfirmationResult {
  ok: boolean;
  tid?: string;
  referenceNumber?: string;
  confirmationId?: string;
  payLinkId?: string;
  issuerUin?: string;
  pid?: string;
  optionType?: AkrmnaPayOptionType;
  senderUin?: string;
  receiverUin?: string;
  amountKaram?: number;
  feeKaram?: number;
  totalKaram?: number;
  reference?: string;
  confirmedAt?: string;
  isCommunityPidLink?: boolean;
  pidOwnerUin?: string;
  allowedDomain?: string;
  communityFeeKaram?: number;
  netReceiverKaram?: number;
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
  issuerUin?: string;
  amountKaram: number;
  reference: string;
  pid?: string;
  pn?: string;
  optionType?: AkrmnaPayLinkOptionType;
  lockOption?: boolean;
  payLinkId?: string;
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
  issuerUin,
  amountKaram,
  reference,
  pid,
  pn,
  optionType,
  lockOption = false,
  payLinkId,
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
    payLinks,
    executePidCheckout,
    subscribeToPlan,
    showToast,
  } = useAkrmna();

  const [signingIn, setSigningIn] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [manualReceiverUin, setManualReceiverUin] = useState('');
  const [manualAmount, setManualAmount] = useState<string>('');
  const [manualPurpose, setManualPurpose] = useState<string>('');
  const [cartQuantities, setCartQuantities] = useState<Record<string, number>>({});
  const [selectedPlanId, setSelectedPlanId] = useState<string>(subscriptionPlanId || '');
  const [activeMode, setActiveMode] = useState<AkrmnaPayLinkOptionType>(
    optionType || (pid ? 'Option1' : 'Option4')
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<WidgetConfirmationResult | null>(null);
  const [copiedTid, setCopiedTid] = useState(false);
  const [idemKey, setIdemKey] = useState<string>(() => `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  // Canonical pay link verification when linkId is supplied
  const [canonicalLink, setCanonicalLink] = useState<AkrmnaPayLink | null>(null);
  const [linkVerifyState, setLinkVerifyState] = useState<'idle' | 'loading' | 'verified' | 'revoked'>('idle');

  useEffect(() => {
    if (!open || !payLinkId) {
      setCanonicalLink(null);
      setLinkVerifyState('idle');
      return;
    }
    const localMatch = payLinks.find((l) => l.id === payLinkId);
    if (localMatch) {
      setCanonicalLink(localMatch);
      setLinkVerifyState('verified');
      return;
    }
    let cancelled = false;
    setLinkVerifyState('loading');
    getDoc(doc(db, 'platform_records', payLinkId))
      .then((snap) => {
        if (cancelled) return;
        if (!snap.exists()) {
          setCanonicalLink(null);
          setLinkVerifyState('revoked');
          return;
        }
        const data = snap.data() as { domain?: string; payload?: AkrmnaPayLink };
        if (data.domain === 'pay_link' && data.payload && data.payload.id === payLinkId) {
          setCanonicalLink(data.payload);
          setLinkVerifyState('verified');
        } else {
          setCanonicalLink(null);
          setLinkVerifyState('revoked');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setCanonicalLink(null);
        setLinkVerifyState('revoked');
      });
    return () => {
      cancelled = true;
    };
  }, [open, payLinkId, payLinks]);

  // Effective parameters: canonical Firestore pay_link always overrides URL query params
  const effectiveIssuerUin = (canonicalLink?.issuerUin || issuerUin || '').trim();
  const effectiveReceiverProp = (canonicalLink?.receiverUin || receiverUin || effectiveIssuerUin).trim();
  const effectivePid = (canonicalLink?.pid || pid || '').trim() || undefined;
  const effectivePn = (canonicalLink?.pn || pn || '').trim() || undefined;
  const effectivePlanId = (canonicalLink?.subscriptionPlanId || subscriptionPlanId || '').trim() || undefined;
  const effectiveOptionProp = canonicalLink?.optionType || optionType;
  const effectiveAmountProp =
    canonicalLink?.amountKaram && canonicalLink.amountKaram > 0
      ? canonicalLink.amountKaram
      : amountKaram;
  const effectiveRefProp = canonicalLink?.reference || reference;
  const isPayLinkLocked = Boolean(lockOption || payLinkId || canonicalLink || effectiveIssuerUin);

  const safeParentOrigin = useMemo(() => getSafeOrigin(parentOrigin), [parentOrigin]);

  const matchedPlatform = useMemo(
    () =>
      effectivePid
        ? payPlatforms.find((p) => p.pid.toUpperCase() === effectivePid.toUpperCase())
        : undefined,
    [payPlatforms, effectivePid]
  );

  const pidProducts = useMemo(() => {
    if (!effectivePid) return [];
    const targetPid = effectivePid.toUpperCase();
    return payProducts.filter(
      (prod) =>
        prod.pid.toUpperCase() === targetPid &&
        (!effectivePn ||
          prod.pn.toUpperCase() === effectivePn.toUpperCase() ||
          (initialItems && initialItems.length > 0))
    );
  }, [payProducts, effectivePid, effectivePn, initialItems]);

  const pidPlans = useMemo(() => {
    if (effectivePlanId) {
      return paySubscriptionPlans.filter((pl) => pl.id === effectivePlanId && pl.active);
    }
    if (effectivePid) {
      const targetPid = effectivePid.toUpperCase();
      return paySubscriptionPlans.filter((pl) => pl.pid.toUpperCase() === targetPid && pl.active);
    }
    if (effectiveIssuerUin) {
      const targetUin = effectiveIssuerUin.toUpperCase();
      return paySubscriptionPlans.filter((pl) => pl.ownerUin.toUpperCase() === targetUin && pl.active);
    }
    return [];
  }, [paySubscriptionPlans, effectivePlanId, effectivePid, effectiveIssuerUin]);

  // Pre-seed state when opened or canonical pay link resolves
  useEffect(() => {
    if (!open) return;
    setIdemKey(`idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setReceipt(null);
    setErrorMsg(null);
    setCopiedTid(false);
    setManualAmount('');
    setManualPurpose('');
    setManualReceiverUin('');
  }, [open, payLinkId]);

  useEffect(() => {
    if (!open) return;
    if (effectiveOptionProp) {
      setActiveMode(effectiveOptionProp);
    } else if (matchedPlatform) {
      setActiveMode(matchedPlatform.defaultOptionMode);
    } else if (effectivePlanId || pidPlans.length > 0) {
      setActiveMode('Option3');
    } else if (pidProducts.length > 0) {
      const hasMultiReceivers = new Set(pidProducts.map((p) => p.receiverUid)).size > 1;
      setActiveMode(hasMultiReceivers ? 'Option2' : 'Option1');
    }

    if (effectivePlanId) {
      setSelectedPlanId(effectivePlanId);
    } else if (pidPlans.length > 0) {
      setSelectedPlanId((prev) => (prev && pidPlans.some((p) => p.id === prev) ? prev : pidPlans[0].id));
    }

    const seeded: Record<string, number> = {};
    if (initialItems && initialItems.length > 0) {
      initialItems.forEach((it) => {
        const matched = payProducts.find(
          (p) =>
            (it.productId && p.id === it.productId) ||
            ((!effectivePid || p.pid.toUpperCase() === effectivePid.toUpperCase()) &&
              p.pn.toUpperCase() === it.pn.trim().toUpperCase() &&
              (!it.receiverUin || p.receiverUin.toUpperCase() === it.receiverUin.trim().toUpperCase()))
        );
        if (matched) {
          seeded[matched.id] = Math.max(1, Math.floor(Number(it.quantity || 1)));
        }
      });
    } else if (effectivePn && pidProducts.length > 0) {
      const single = pidProducts.find((p) => p.pn.toUpperCase() === effectivePn.toUpperCase());
      if (single) seeded[single.id] = 1;
    }
    if (Object.keys(seeded).length > 0) {
      setCartQuantities(seeded);
    }
  }, [
    open,
    effectiveOptionProp,
    matchedPlatform,
    effectivePlanId,
    pidPlans,
    pidProducts,
    initialItems,
    effectivePn,
    effectivePid,
    payProducts,
  ]);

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

  const isOption1Or2 = activeMode === 'Option1' || activeMode === 'Option2';
  const isCatalogCheckout = isOption1Or2 && pidProducts.length > 0;
  const isMissingCatalogProducts = isOption1Or2 && isPayLinkLocked && pidProducts.length === 0;
  const isSubscriptionCheckout = activeMode === 'Option3' && Boolean(selectedPlan);
  const isMissingSubscriptionPlan = activeMode === 'Option3' && isPayLinkLocked && !selectedPlan;

  const isReceiverLocked = effectiveReceiverProp.length > 0;
  const isAmountLocked = !isCatalogCheckout && !isSubscriptionCheckout && effectiveAmountProp > 0;

  const cleanReceiverUin = isCatalogCheckout
    ? perReceiverBreakdown.map((r) => r.receiverUin).join(', ')
    : isSubscriptionCheckout && selectedPlan
      ? selectedPlan.ownerUin
      : isReceiverLocked
        ? effectiveReceiverProp
        : manualReceiverUin.trim();

  const cleanAmount = isCatalogCheckout
    ? Number(verifiedCartItems.reduce((sum, x) => sum + x.lineTotal, 0).toFixed(2))
    : isSubscriptionCheckout && selectedPlan
      ? selectedPlan.priceKaram
      : isAmountLocked
        ? Number(Number(effectiveAmountProp).toFixed(2))
        : Number.isFinite(Number(manualAmount))
          ? Number(Number(manualAmount).toFixed(2))
          : 0;

  const cleanFee = Number(((cleanAmount * feePct) / 100).toFixed(2));
  const totalRequired = Number((cleanAmount + cleanFee).toFixed(2));
  const cleanReference = (
    manualPurpose.trim() ||
    (isSubscriptionCheckout && selectedPlan
      ? `Subscription: ${selectedPlan.planName} (${selectedPlan.billingPeriod})`
      : effectiveRefProp || (effectivePid ? `PID Checkout (${effectivePid})` : 'Akrmna Pay'))
  ).slice(0, 200);

  const issuerOrMerchantUser = useMemo(
    () =>
      users.find(
        (u) =>
          (effectiveIssuerUin && u.uin.toUpperCase() === effectiveIssuerUin.toUpperCase()) ||
          (cleanReceiverUin && u.uin.toUpperCase() === cleanReceiverUin.toUpperCase()) ||
          (cleanReceiverUin && u.uid === cleanReceiverUin)
      ),
    [users, effectiveIssuerUin, cleanReceiverUin]
  );

  const activeOptionMeta = PAY_OPTION_META_BY_ID[activeMode];

  const isSelfPayment =
    isSignedIn &&
    (isCatalogCheckout
      ? verifiedCartItems.some((c) => c.product.receiverUid === currentUser.uid)
      : isSubscriptionCheckout && selectedPlan
        ? selectedPlan.ownerUid === currentUser.uid
        : cleanReceiverUin.length > 0 && cleanReceiverUin.toUpperCase() === currentUser.uin.toUpperCase());

  const inventoryError = useMemo(() => {
    for (const { product, quantity } of verifiedCartItems) {
      if (!product.isUnlimited && quantity > product.inventoryQty) {
        return `Insufficient inventory for ${product.name} (${product.pn}): ${product.inventoryQty} remaining.`;
      }
    }
    return null;
  }, [verifiedCartItems]);

  const isLinkRevoked = linkVerifyState === 'revoked';
  const isLinkLoading = linkVerifyState === 'loading';

  const isCommunityPidLink = Boolean(canonicalLink?.isCommunityLink);
  const communityBlockedEntry = useMemo(() => {
    if (!isCommunityPidLink || !canonicalLink) return undefined;
    return (matchedPlatform?.blockedCommunityUins || []).find(
      (b) =>
        b.uin.toUpperCase() === canonicalLink.issuerUin.toUpperCase() ||
        (b.uid && b.uid === canonicalLink.issuerUid)
    );
  }, [isCommunityPidLink, canonicalLink, matchedPlatform]);

  const communityOriginCheck = useMemo(() => {
    if (!isCommunityPidLink || !canonicalLink) {
      return { allowed: true, detectedHost: '', isEmbedded: false, isAkrmnaHost: true };
    }
    return isOriginAllowedForDomain({
      parentOrigin,
      referrer: typeof document !== 'undefined' ? document.referrer : '',
      allowedDomain: canonicalLink.allowedDomain,
      platformDomain: matchedPlatform?.platformDomain || canonicalLink.platformDomain,
    });
  }, [isCommunityPidLink, canonicalLink, parentOrigin, matchedPlatform?.platformDomain]);

  const communityFeeMode = isCommunityPidLink
    ? canonicalLink?.communityFeeMode ?? matchedPlatform?.communityFeeMode ?? 'none'
    : 'none';
  const communityFeeValue = isCommunityPidLink
    ? canonicalLink?.communityFeeValue ?? matchedPlatform?.communityFeeValue ?? 0
    : 0;
  const communityFeeSplit = useMemo(
    () =>
      isCommunityPidLink
        ? computeCommunityFee(cleanAmount, communityFeeMode, communityFeeValue)
        : { feeKaram: 0, netToMemberKaram: cleanAmount, clamped: false },
    [isCommunityPidLink, cleanAmount, communityFeeMode, communityFeeValue]
  );

  const communityBlockReason = useMemo(() => {
    if (!isCommunityPidLink || !canonicalLink) return null;
    if (canonicalLink.approvalStatus !== 'Approved') {
      return `This community payment link is currently "${canonicalLink.approvalStatus || 'Pending'}" and cannot accept payments until approved by ${canonicalLink.pidOwnerUin || 'the main PID owner'}.`;
    }
    if (communityBlockedEntry) {
      return `UIN ${canonicalLink.issuerUin} is blocked from using PID "${canonicalLink.pid}"${communityBlockedEntry.reason ? `: ${communityBlockedEntry.reason}` : '.'}`;
    }
    if (!communityOriginCheck.allowed) {
      return communityOriginCheck.reason || 'This payment link is locked to a different platform domain.';
    }
    return null;
  }, [isCommunityPidLink, canonicalLink, communityBlockedEntry, communityOriginCheck]);

  const isInvalidOrder = isLinkRevoked || Boolean(communityBlockReason)
    ? true
    : isMissingCatalogProducts || isMissingSubscriptionPlan
      ? true
      : isCatalogCheckout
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

  const handleCopyTid = async (tidVal: string) => {
    try {
      await navigator.clipboard.writeText(tidVal);
      setCopiedTid(true);
      showToast(`Reference Number copied: ${tidVal}`, 'success');
      window.setTimeout(() => setCopiedTid(false), 2000);
    } catch {
      showToast('Copy failed. Please select and copy the reference number manually.', 'error');
    }
  };

  const handleConfirmPayment = async () => {
    setErrorMsg(null);
    if (isLinkRevoked) {
      setErrorMsg('This payment link has been revoked or no longer exists.');
      return;
    }
    if (communityBlockReason) {
      setErrorMsg(communityBlockReason);
      return;
    }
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
      let serverReceipt: WidgetConfirmationResult | null = null;

      // Optional backend pre-authorization receipt; gracefully falls back to canonical Firestore transaction
      // on static deployments (e.g. GitHub Pages where POST /api/* returns HTTP 404/405).
      try {
        const res = await authFetch('/api/widget/pay', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senderUin: currentUser.uin,
            receiverUin: apiReceiver,
            amountKaram: cleanAmount,
            reference: cleanReference,
            pid: effectivePid || matchedPlatform?.pid,
            optionType: activeMode,
            idempotencyKey: idemKey,
          }),
        });
        if (res.ok) {
          const parsed = (await res.json()) as WidgetConfirmationResult;
          if (parsed.ok) serverReceipt = parsed;
        } else if (res.status !== 404 && res.status !== 405 && res.status < 500) {
          const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
          setErrorMsg(errJson?.error || 'Could not authorize Akrmna Pay transaction.');
          return;
        }
      } catch {
        // Static hosting or offline backend API: proceed directly via canonical Firestore transaction
      }

      let recordedTid = serverReceipt?.tid || serverReceipt?.confirmationId;
      const linkMeta = {
        payLinkId: canonicalLink?.id || payLinkId,
        issuerUin: effectiveIssuerUin || cleanReceiverUin.split(',')[0]?.trim(),
      };

      if (isSubscriptionCheckout && selectedPlan) {
        const sub = await subscribeToPlan(selectedPlan.id, idemKey, linkMeta);
        if (!sub) {
          setErrorMsg('Subscription authorization failed. Balance was not changed.');
          return;
        }
        recordedTid = sub.history[0]?.tid || recordedTid;
      } else if (isCatalogCheckout) {
        const tx = await executePidCheckout({
          pid: effectivePid || matchedPlatform?.pid,
          optionType: activeMode === 'Option2' ? 'Option2' : 'Option1',
          items: verifiedCartItems.map((ci) => ({
            productId: ci.product.id,
            pn: ci.product.pn,
            receiverUin: ci.product.receiverUin,
            quantity: ci.quantity,
          })),
          purpose: cleanReference,
          idempotencyKey: idemKey,
          payLinkId: linkMeta.payLinkId,
          issuerUin: linkMeta.issuerUin,
        });
        if (!tx) {
          setErrorMsg('Checkout did not complete (check balance & inventory).');
          return;
        }
        recordedTid = tx.tid;
      } else {
        const tx = await executePidCheckout({
          pid: effectivePid || matchedPlatform?.pid,
          optionType: activeMode === 'Option5' ? 'Option5' : 'Option4',
          directReceiverUin: cleanReceiverUin,
          amountKaram: cleanAmount,
          purpose: cleanReference,
          idempotencyKey: idemKey,
          payLinkId: linkMeta.payLinkId,
          issuerUin: linkMeta.issuerUin,
          parentOrigin,
        });
        if (!tx) {
          setErrorMsg('Transaction could not be completed.');
          return;
        }
        recordedTid = tx.tid;
      }

      const finalResult: WidgetConfirmationResult = {
        ...(serverReceipt || {}),
        ok: true,
        tid: recordedTid,
        referenceNumber: recordedTid,
        confirmationId: recordedTid,
        payLinkId: linkMeta.payLinkId,
        issuerUin: linkMeta.issuerUin,
        pid: effectivePid || matchedPlatform?.pid,
        optionType: activeMode,
        senderUin: currentUser.uin,
        receiverUin: cleanReceiverUin,
        amountKaram: cleanAmount,
        feeKaram: serverReceipt?.feeKaram ?? cleanFee,
        totalKaram: Number((cleanAmount + (serverReceipt?.feeKaram ?? cleanFee)).toFixed(2)),
        reference: cleanReference,
        confirmedAt: serverReceipt?.confirmedAt || new Date().toISOString(),
        isCommunityPidLink: isCommunityPidLink || undefined,
        pidOwnerUin: isCommunityPidLink ? canonicalLink?.pidOwnerUin || matchedPlatform?.ownerUin : undefined,
        allowedDomain: isCommunityPidLink ? canonicalLink?.allowedDomain : undefined,
        communityFeeKaram: isCommunityPidLink ? communityFeeSplit.feeKaram : undefined,
        netReceiverKaram: isCommunityPidLink ? communityFeeSplit.netToMemberKaram : undefined,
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
              Akrmna Pay {effectivePid ? `· PID: ${effectivePid}` : `· ${activeOptionMeta.shortLabel}`}
            </h3>
            <p className="text-[11px] opacity-85 truncate">
              {matchedPlatform
                ? `${matchedPlatform.platformName} (${matchedPlatform.ownerUin}) · ${activeOptionMeta.shortLabel}`
                : `${activeOptionMeta.title}${effectiveIssuerUin ? ` · Issuer: ${effectiveIssuerUin}` : ''}`}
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
        {/* Locked Pay Link Banner */}
        {isPayLinkLocked && !receipt && (
          <div className="rounded-xl bg-[#F4EAD2] border border-[#C5A059] px-3.5 py-2.5 text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#7A5B1F] inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> Locked Pay Link · {activeOptionMeta.shortLabel}
              </span>
              {effectiveIssuerUin && (
                <span className="px-2 py-0.5 rounded bg-white border border-[#C5A059] font-mono-num font-bold text-[#1A1610]">
                  Issuer: {effectiveIssuerUin}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#5A4B2E]">
              {activeOptionMeta.title}
              {issuerOrMerchantUser ? ` · Issued by ${issuerOrMerchantUser.displayName}` : ''}
              {payLinkId ? ` · Link ID: ${payLinkId}` : ''}
            </p>
          </div>
        )}

        {/* Revoked / Invalid Pay Link State */}
        {isLinkLoading && (
          <div className="py-6 text-center text-xs text-neutral-600 flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-[#9C7A35]" />
            Verifying locked payment link...
          </div>
        )}

        {isLinkRevoked && !isLinkLoading && (
          <div className="rounded-xl bg-red-50 border border-red-300 text-red-800 p-4 space-y-2 text-xs text-center">
            <AlertTriangle className="w-6 h-6 mx-auto text-red-600" />
            <p className="font-bold text-sm">This Pay Link Is Inactive or Revoked</p>
            <p>
              The issuing UIN has revoked this payment link (<span className="font-mono-num">{payLinkId}</span>) or it could not be verified. No payment can be sent.
            </p>
          </div>
        )}

        {/* Community PID Block / Unapproved / Unauthorized Domain Banner */}
        {!isLinkRevoked && !isLinkLoading && communityBlockReason && (
          <div className="rounded-xl bg-red-50 border-2 border-red-400 text-red-900 p-4 space-y-1.5 text-xs">
            <p className="font-bold text-sm flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              Community Payment Link Blocked
            </p>
            <p>{communityBlockReason}</p>
            {canonicalLink?.allowedDomain && (
              <p className="opacity-80 font-mono-num">
                Authorized invoice domain: {canonicalLink.allowedDomain} (or subdomains)
              </p>
            )}
          </div>
        )}

        {/* Verified Community PID Invoice Badge & Direct Fee Split */}
        {!isLinkRevoked && !isLinkLoading && isCommunityPidLink && canonicalLink && !communityBlockReason && !receipt && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 p-3 text-xs space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              Approved Community PID Invoice · {canonicalLink.pid}
            </p>
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] font-mono-num">
              <span>Invoice Domain:</span>
              <span className="font-bold text-right truncate">{canonicalLink.allowedDomain}</span>
              <span>Main PID Owner:</span>
              <span className="font-bold text-right">{canonicalLink.pidOwnerUin || matchedPlatform?.ownerUin}</span>
              <span>Direct to Member ({canonicalLink.receiverUin}):</span>
              <span className="font-bold text-emerald-800 text-right">{communityFeeSplit.netToMemberKaram.toFixed(2)} K</span>
              {communityFeeSplit.feeKaram > 0 && (
                <>
                  <span>PID Fee ({formatCommunityFeeLabel(communityFeeMode, communityFeeValue)}):</span>
                  <span className="font-bold text-amber-800 text-right">{communityFeeSplit.feeKaram.toFixed(2)} K</span>
                </>
              )}
            </div>
          </div>
        )}

        {/* PID Options Switcher (hidden when link locks a specific option) */}
        {!isPayLinkLocked && effectivePid && !receipt && (pidProducts.length > 0 || pidPlans.length > 0) && (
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

        {/* Missing Catalog Products notice for locked Option 1 / Option 2 links */}
        {isMissingCatalogProducts && !isLinkRevoked && !isLinkLoading && !receipt && (
          <div className="rounded-xl bg-amber-50 border border-amber-300 text-amber-900 p-3.5 text-xs space-y-1">
            <p className="font-bold">No products found for this {activeOptionMeta.shortLabel} link</p>
            <p>
              PID <span className="font-mono-num font-bold">{effectivePid || '—'}</span>
              {effectivePn ? ` (PN: ${effectivePn})` : ''} has no active registered products yet. Ask the issuer ({effectiveIssuerUin || 'owner'}) to register a product under this PID.
            </p>
          </div>
        )}

        {/* Missing Subscription Plan notice for locked Option 3 links */}
        {isMissingSubscriptionPlan && !isLinkRevoked && !isLinkLoading && !receipt && (
          <div className="rounded-xl bg-amber-50 border border-amber-300 text-amber-900 p-3.5 text-xs space-y-1">
            <p className="font-bold">Subscription plan unavailable</p>
            <p>
              No active recurring subscription plan matches this link
              {effectivePid ? ` (PID: ${effectivePid})` : ''}. Ask the issuer ({effectiveIssuerUin || 'owner'}) to publish or share an active plan link.
            </p>
          </div>
        )}

        {/* Option 1 / Option 2 Catalog Selector */}
        {isCatalogCheckout && !isLinkRevoked && !isLinkLoading && !receipt && (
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
        {!isLinkRevoked && !isLinkLoading && (
        <div className="rounded-xl bg-white border border-[#C5A059]/60 p-3.5 space-y-2 text-xs">
          {!isCatalogCheckout && !isSubscriptionCheckout && !isMissingCatalogProducts && !isMissingSubscriptionPlan && (
            isReceiverLocked ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6E5C38] font-medium inline-flex items-center gap-1">
                  <Lock className="w-3 h-3 text-[#9C7A35]" /> {effectiveIssuerUin ? 'Issuer / Receiver UIN (Locked)' : 'Receiver UIN (Locked)'}
                </span>
                <span className="font-mono-num font-bold text-[#1A1610]">
                  {cleanReceiverUin}
                  {issuerOrMerchantUser ? ` · ${issuerOrMerchantUser.displayName}` : ''}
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

          {!isCatalogCheckout && !isSubscriptionCheckout && !isMissingCatalogProducts && !isMissingSubscriptionPlan && !isAmountLocked && (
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
        )}

        {/* Receipt View */}
        {isLinkRevoked || isLinkLoading ? null : receipt ? (
          <div className="space-y-4 text-center py-2">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-base text-emerald-800">Payment Confirmed</h4>
              <p className="text-xs text-neutral-600">
                Save your Reference Number below. Transaction recorded across Akrmna Bank &amp; verified under {receipt.receiverUin}.
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 border-2 border-emerald-400 p-3 space-y-2 text-left">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                Payment Reference Number (TID)
              </p>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-sm font-bold text-emerald-950 break-all select-all">
                  {receipt.referenceNumber || receipt.tid || receipt.confirmationId}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyTid(receipt.referenceNumber || receipt.tid || receipt.confirmationId || '')}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:bg-emerald-800"
                >
                  {copiedTid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedTid ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
            <div className="rounded-xl bg-white border border-emerald-200 p-3 text-left text-xs space-y-1.5 font-mono-num">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Payment Option</span>
                <span className="font-bold">{receipt.optionType || activeMode}</span>
              </div>
              {receipt.payLinkId && (
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-500">Pay Link ID</span>
                  <span className="font-bold">{receipt.payLinkId}</span>
                </div>
              )}
              {receipt.issuerUin && (
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-500">Issuer UIN</span>
                  <span className="font-bold">{receipt.issuerUin}</span>
                </div>
              )}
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
              {receipt.isCommunityPidLink && (
                <>
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-500">Direct to Member UIN</span>
                    <span className="font-bold text-emerald-700">{(receipt.netReceiverKaram ?? 0).toFixed(2)} K</span>
                  </div>
                  {(receipt.communityFeeKaram ?? 0) > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500">PID Fee → {receipt.pidOwnerUin}</span>
                      <span className="font-bold text-amber-800">{(receipt.communityFeeKaram ?? 0).toFixed(2)} K</span>
                    </div>
                  )}
                  {receipt.allowedDomain && (
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500">Invoice Domain</span>
                      <span className="font-bold">{receipt.allowedDomain}</span>
                    </div>
                  )}
                </>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Total Paid</span>
                <span className="font-bold text-emerald-700">{receipt.totalKaram?.toFixed(2)} K</span>
              </div>
              {receipt.confirmedAt && (
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-500">Confirmed</span>
                  <span className="opacity-80">{new Date(receipt.confirmedAt).toLocaleString()}</span>
                </div>
              )}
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
                      ? isMissingCatalogProducts
                        ? 'This PID has no registered products yet.'
                        : isMissingSubscriptionPlan
                          ? 'No active subscription plan matches this link.'
                          : 'Select items or enter a valid receiver UIN and positive Karam amount.'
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
