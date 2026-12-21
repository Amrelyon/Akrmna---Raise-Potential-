import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lock,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { authFetch } from '../lib/firebase';
import { AkrmnaLogo } from './AkrmnaLogo';

export interface WidgetConfirmationResult {
  ok: boolean;
  confirmationId?: string;
  senderUin?: string;
  receiverUin?: string;
  amountKaram?: number;
  feeKaram?: number;
  totalKaram?: number;
  reference?: string;
  confirmedAt?: string;
  error?: string;
}

interface AkrmnaPayWidgetModalProps {
  open: boolean;
  receiverUin: string;
  amountKaram: number;
  reference: string;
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
    payKaram,
  } = useAkrmna();

  const [signingIn, setSigningIn] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [manualReceiverUin, setManualReceiverUin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<WidgetConfirmationResult | null>(null);

  const safeParentOrigin = useMemo(() => getSafeOrigin(parentOrigin), [parentOrigin]);
  const lockedReceiverUin = receiverUin.trim();
  const isReceiverLocked = lockedReceiverUin.length > 0;
  const cleanReceiverUin = isReceiverLocked ? lockedReceiverUin : manualReceiverUin.trim();
  const cleanAmount = Number.isFinite(Number(amountKaram)) ? Number(Number(amountKaram).toFixed(2)) : 0;
  const cleanFee = Number(((cleanAmount * feePct) / 100).toFixed(2));
  const totalRequired = Number((cleanAmount + cleanFee).toFixed(2));
  const cleanReference = (reference || 'External Integration').trim().slice(0, 200);

  const merchantUser = useMemo(
    () =>
      users.find(
        (u) => u.uin.toUpperCase() === cleanReceiverUin.toUpperCase() || u.uid === cleanReceiverUin
      ),
    [users, cleanReceiverUin]
  );

  const isSelfPayment =
    isSignedIn &&
    cleanReceiverUin.length > 0 &&
    cleanReceiverUin.toUpperCase() === currentUser.uin.toUpperCase();

  const isInvalidOrder = !cleanReceiverUin || cleanAmount <= 0 || cleanAmount > 1_000_000;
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
    if (isInvalidOrder) {
      setErrorMsg('Enter a valid receiver UIN and Karam payment amount.');
      return;
    }
    if (isSelfPayment) {
      setErrorMsg('You cannot pay your own UIN.');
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
      const res = await authFetch('/api/widget/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderUin: currentUser.uin,
          receiverUin: cleanReceiverUin,
          amountKaram: cleanAmount,
          reference: cleanReference,
        }),
      });
      const data = (await res.json()) as WidgetConfirmationResult;
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not authorize Akrmna Pay transaction.');
        return;
      }

      const txOk = await payKaram({
        toUin: cleanReceiverUin,
        toName: merchantUser?.displayName,
        amountKaram: cleanAmount,
        feeKaram: data.feeKaram ?? cleanFee,
        type: 'Transfer',
        description: `Akrmna Pay Widget (${data.confirmationId || 'Verified'}): ${cleanReference}`,
        scope: 'Global',
      });
      if (!txOk) {
        setErrorMsg('Payment was not completed. Please check your verified balance and try again.');
        return;
      }

      const finalResult: WidgetConfirmationResult = {
        ...data,
        ok: true,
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
      className="w-full max-w-md rounded-2xl border border-[#C5A059] bg-[#FAF7F0] text-[#1A1610] shadow-2xl overflow-hidden my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[92dvh] flex flex-col min-w-0"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="ak-gold-container px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-3 border-b border-[#C5A059]/60 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <AkrmnaLogo size={32} />
          <div className="min-w-0">
            <h3 className="font-cinzel font-bold text-base leading-tight truncate">Akrmna Pay</h3>
            <p className="text-[11px] opacity-85 truncate">Secure UIN Checkout</p>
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
        {/* Order Summary */}
        <div className="rounded-xl bg-white border border-[#C5A059]/60 p-3.5 space-y-2 text-xs">
          {isReceiverLocked ? (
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
                Receiver UIN (Open — Enter Recipient UIN)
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
              {merchantUser && (
                <p className="text-[11px] text-emerald-700 font-medium">
                  Recipient: {merchantUser.displayName} ({merchantUser.uin})
                </p>
              )}
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#6E5C38] font-medium">Order Reference</span>
            <span className="font-medium truncate max-w-[200px]">{cleanReference}</span>
          </div>
          <div className="border-t border-[#E6DAC0] pt-2 flex items-center justify-between gap-2">
            <span className="text-[#6E5C38]">Amount + {feePct}% Service Fee</span>
            <span className="font-mono-num text-[#6E5C38]">
              {cleanAmount.toFixed(2)} + {cleanFee.toFixed(2)} K
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-sm font-bold">
            <span>Total Due</span>
            <span className="font-mono-num text-[#8A6826]">{totalRequired.toFixed(2)} Karam</span>
          </div>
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
                Transferred from your signed-in UIN to {receipt.receiverUin}.
              </p>
            </div>
            <div className="rounded-xl bg-white border border-emerald-200 p-3 text-left text-xs space-y-1.5 font-mono-num">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">Confirmation ID</span>
                <span className="font-bold">{receipt.confirmationId}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">From UIN</span>
                <span className="font-bold">{receipt.senderUin}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">To UIN</span>
                <span className="font-bold">{receipt.receiverUin}</span>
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
          /* Step 1: Sign in to Akrmna */
          <div className="space-y-3 text-center">
            <div className="rounded-xl bg-[#F2E9D5] border border-[#C5A059]/60 p-3.5 text-xs space-y-1.5">
              <p className="font-bold text-[#7A5B1F] flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Step 1 of 2: Sign in to Akrmna
              </p>
              <p className="text-[#4E422B]">
                Sign in with your verified Google account to load your Akrmna UIN and authorize this payment.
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
          /* Step 2: Signed in — verify UIN & confirm transaction */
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
                  <p className="text-[10px] text-[#7A5B1F] font-medium inline-flex items-center gap-1 mt-0.5">
                    <Lock className="w-2.5 h-2.5" /> Sender UIN locked to signed-in Google account
                  </p>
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
              {unverifiedKaram > 0 && (
                <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                  {unverifiedKaram.toLocaleString()} K in Unverified Karam is locked and cannot be spent.
                </p>
              )}
            </div>

            <div className="flex items-center justify-center gap-2 text-xs font-mono-num font-bold text-[#5A4B2E] py-0.5">
              <span>{currentUser.uin}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#9C7A35]" />
              <span>{cleanReceiverUin || '—'}</span>
            </div>

            {(isInvalidOrder || isSelfPayment || hasInsufficientBalance || errorMsg) && (
              <div className="rounded-lg bg-red-50 border border-red-300 text-red-800 text-xs p-2.5 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {errorMsg ||
                    (isInvalidOrder
                      ? 'Enter a valid receiver UIN and a positive Karam amount.'
                      : isSelfPayment
                        ? 'Your signed-in sender UIN matches the receiver UIN. Enter a different receiver UIN or switch account.'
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
                ? 'Authorizing & Sending Karam...'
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
