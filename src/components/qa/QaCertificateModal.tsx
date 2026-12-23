import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Copy,
  ExternalLink,
  Printer,
  Share2,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAkrmna } from '../../context/AkrmnaContext';
import { AkrmnaLogo } from '../AkrmnaLogo';
import { ASSETS } from '../../data/seedData';

export const QaCertificateModal: React.FC = () => {
  const {
    qaCertificateModalNumber,
    qaCertificates,
    currentUserQaRoles,
    isAdminUser,
    closeQaCertificateModal,
    revokeQaCertificate,
    openProfileModal,
    openQaEntryById,
    showToast,
  } = useAkrmna();

  const [revokeReason, setRevokeReason] = useState('');
  const [showRevokeBox, setShowRevokeBox] = useState(false);

  const cert = qaCertificateModalNumber
    ? qaCertificates.find(
        (c) =>
          c.certificateNumber.toLowerCase() === qaCertificateModalNumber.toLowerCase() ||
          c.id.toLowerCase() === qaCertificateModalNumber.toLowerCase()
      ) || null
    : null;

  useEffect(() => {
    if (!qaCertificateModalNumber) return;
    document.body.classList.add('ak-printing-cert');
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        closeQaCertificateModal();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.classList.remove('ak-printing-cert');
      window.removeEventListener('keydown', handleKey);
    };
  }, [qaCertificateModalNumber, closeQaCertificateModal]);

  if (!qaCertificateModalNumber) return null;

  const canRevoke =
    isAdminUser ||
    currentUserQaRoles.includes('Administrator') ||
    currentUserQaRoles.includes('Reviewer');

  const resolvedVerificationUrl = cert
    ? cert.verificationUrl.startsWith('http')
      ? cert.verificationUrl
      : `${typeof window !== 'undefined' ? window.location.origin : 'https://akrmna.com'}${cert.verificationUrl}`
    : '';

  const handleCopyVerificationUrl = async () => {
    if (!cert) return;
    try {
      await navigator.clipboard.writeText(resolvedVerificationUrl);
      showToast(`Copied verification link (${cert.certificateNumber}) to clipboard.`, 'success');
    } catch {
      showToast(`Verification URL: ${resolvedVerificationUrl}`, 'info');
    }
  };

  const handleShare = async () => {
    if (!cert) return;
    const shareText = `${cert.studentName} (${cert.studentUin}) earned "${cert.certificateCategory}" [${cert.distinctionType}] on ${cert.sourceNumber} (${cert.entryName}) — QA Score: ${cert.qaScore}%. Verify at ${resolvedVerificationUrl}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${cert.certificateCategory} — ${cert.certificateNumber}`,
          text: shareText,
          url: resolvedVerificationUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    await handleCopyVerificationUrl();
  };

  if (!cert) {
    return createPortal(
      <div
        id="ak-certificate-print-portal"
        role="dialog"
        aria-modal="true"
        aria-label="Certificate Verification"
        onClick={closeQaCertificateModal}
        className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md ak-surface border-2 border-[#C5A059] rounded-2xl p-6 space-y-4 text-center shadow-2xl"
        >
          <div className="w-12 h-12 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="font-cinzel text-lg font-bold">Certificate Record Not Found</h2>
            <p className="text-xs ak-text-muted">
              No active or archived Akrmna QA certificate matched{' '}
              <span className="font-mono-num font-bold text-[var(--ak-text)]">
                {qaCertificateModalNumber}
              </span>
              . Unverified, incomplete, or unauthorized credentials cannot be verified.
            </p>
          </div>
          <button
            type="button"
            onClick={closeQaCertificateModal}
            className="ak-gold-btn px-5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Close Verification Lookup
          </button>
        </div>
      </div>,
      document.body
    );
  }

  const isRevoked = cert.status === 'Revoked';
  const isHealthcare =
    cert.certificateCategory === 'Healthcare Research Certificate' || Boolean(cert.medicalDisclaimer);

  return createPortal(
    <div
      id="ak-certificate-print-portal"
      role="dialog"
      aria-modal="true"
      aria-label="Akrmna Research & Competency Certificate"
      onClick={closeQaCertificateModal}
      className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto overscroll-contain print:p-0 print:bg-white"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-[#FFFDF8] text-[#1A1610] rounded-2xl border-2 border-[#C5A059] shadow-2xl overflow-hidden my-auto max-h-[calc(100dvh-1.25rem)] sm:max-h-[92dvh] flex flex-col min-w-0 print:max-h-none print:overflow-visible print:border-0"
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-[#F5EFE1] border-b border-[#C5A059]/60 shrink-0">
          <div className="text-xs font-semibold text-[#5C4E36] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#96722D]" />
            <span>Akrmna Research &amp; Practical Competency Verification</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print Certificate
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#FAF5E8] cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[#96722D]" /> Share Verification Link
            </button>
            {canRevoke && !isRevoked && (
              <button
                type="button"
                onClick={() => setShowRevokeBox((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-rose-500/60 bg-rose-50 text-rose-800 text-xs font-semibold cursor-pointer"
              >
                Revoke
              </button>
            )}
            <button
              type="button"
              onClick={closeQaCertificateModal}
              aria-label="Close certificate preview"
              className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs font-semibold inline-flex items-center gap-1 hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Close
            </button>
          </div>
        </div>

        {/* Reviewer / Admin Revocation Form */}
        {showRevokeBox && canRevoke && !isRevoked && (
          <div className="no-print px-5 py-3 bg-rose-50 border-b border-rose-200 flex flex-wrap items-center gap-2 text-xs text-rose-950">
            <input
              type="text"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Required audit reason to revoke this certificate..."
              className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-rose-300 bg-white text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                const ok = await revokeQaCertificate(cert.id, revokeReason);
                if (ok) {
                  setShowRevokeBox(false);
                  setRevokeReason('');
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-700 text-white font-semibold cursor-pointer"
            >
              Confirm Revocation
            </button>
          </div>
        )}

        {/* Printable Diploma Body */}
        <div className="p-3.5 sm:p-8 overflow-y-auto min-w-0 print:overflow-visible print:p-4">
          <div className="border-4 border-double border-[#C5A059] rounded-xl p-4 sm:p-7 space-y-5 bg-[#FFFDF8] relative">
            {/* Header with Akrmna Logo, Issuing Org, Certificate Number & Seal */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#C5A059]/40 pb-4">
              <div className="flex items-center gap-3">
                <AkrmnaLogo size={54} />
                <div>
                  <div className="font-cinzel text-xl font-extrabold tracking-wider text-[#1A1610]">
                    {cert.issuingOrganization}
                  </div>
                  <div className="text-[11px] uppercase tracking-[0.18em] text-[#96722D] font-semibold">
                    Quality Assurance &amp; Hands-On Services
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right text-xs">
                  <div className="font-semibold text-[#5C4E36]">Certificate Number</div>
                  <div className="font-mono-num font-bold text-[#1A1610]">
                    {cert.certificateNumber}
                  </div>
                  <div
                    className={`font-semibold text-[11px] mt-0.5 ${
                      cert.status === 'Active'
                        ? 'text-emerald-700'
                        : cert.status === 'Revoked'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                    }`}
                  >
                    Status: {cert.status}
                  </div>
                </div>
                <img
                  src={ASSETS.certificateSeal}
                  alt="Akrmna Seal"
                  className="w-14 h-14 rounded-lg object-cover border border-[#C5A059]"
                />
              </div>
            </div>

            {isRevoked && (
              <div className="p-3 rounded-lg bg-rose-100 border border-rose-400 text-rose-900 text-xs font-semibold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  REVOKED CREDENTIAL — This certificate is no longer active in Akrmna&apos;s verified registry.
                </span>
              </div>
            )}

            {/* Distinction & Title */}
            <div className="text-center space-y-2 py-1">
              <div className="text-xs uppercase tracking-[0.22em] font-semibold text-[#96722D] inline-flex items-center gap-1.5">
                <Award className="w-4 h-4" />
                <span>Distinction: {cert.distinctionType}</span>
              </div>
              <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#1A1610]">
                {cert.certificateCategory}
              </h2>
              <p className="text-xs text-[#5C4E36]">
                Issued by <strong>{cert.issuingOrganization}</strong> · Certification Date:{' '}
                <span className="font-mono-num font-bold">{cert.certificationDate}</span>
              </p>

              {/* Student Identity */}
              <div className="pt-2">
                <p className="text-xs text-[#5C4E36]">Awarded to Student / Researcher</p>
                <div className="text-2xl sm:text-3xl font-bold text-[#1A1610] mt-0.5">
                  {cert.studentName}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-4 text-xs font-mono-num text-[#5C4E36]">
                  <span>
                    <strong>UID:</strong> {cert.studentUid}
                  </span>
                  <span>
                    <strong>UIN:</strong> {cert.studentUin}
                  </span>
                </div>
              </div>
            </div>

            {/* 13 Mandatory Fields Structured Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3 border-t border-[#C5A059]/40 text-xs">
              <div className="p-2.5 rounded-lg bg-[#F5EFE1] border border-[#C5A059]/50">
                <div className="text-[10px] uppercase tracking-wider text-[#5C4E36]">
                  Research Category
                </div>
                <div className="font-bold text-[#1A1610] mt-0.5">{cert.certificateCategory}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#F5EFE1] border border-[#C5A059]/50">
                <div className="text-[10px] uppercase tracking-wider text-[#5C4E36]">
                  Completed Research Entry
                </div>
                <div className="font-bold text-[#1A1610] mt-0.5">{cert.entryName}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#F5EFE1] border border-[#C5A059]/50">
                <div className="text-[10px] uppercase tracking-wider text-[#5C4E36]">
                  Source Number
                </div>
                <div className="font-mono-num font-bold text-[#96722D] mt-0.5">
                  {cert.sourceNumber}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#F5EFE1] border border-[#C5A059]/50">
                <div className="text-[10px] uppercase tracking-wider text-[#5C4E36]">
                  Quality Assurance Score
                </div>
                <div className="font-mono-num font-bold text-emerald-700 mt-0.5 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {cert.qaScore}%
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#F5EFE1] border border-[#C5A059]/50">
                <div className="text-[10px] uppercase tracking-wider text-[#5C4E36]">
                  Practical Exam vs Research Completion
                </div>
                <div className="font-semibold text-[#1A1610] mt-0.5">
                  {cert.practicalExamResult || `${cert.distinctionType} Verified`}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#F5EFE1] border border-[#C5A059]/50">
                <div className="text-[10px] uppercase tracking-wider text-[#5C4E36]">
                  Verified By QA Reviewer
                </div>
                <div className="font-semibold text-[#1A1610] mt-0.5">{cert.verifiedByName}</div>
              </div>
            </div>

            {/* Contribution Description */}
            <div className="p-3 rounded-lg bg-[#F5EFE1]/70 border border-[#C5A059]/40 text-xs space-y-1">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-[#5C4E36]">
                Contribution Description
              </div>
              <p className="text-[#1A1610] leading-relaxed">{cert.contributionDescription}</p>
            </div>

            {/* Disclaimers (Healthcare + Non-Government License Notice) */}
            <div className="space-y-2 text-[11px]">
              {isHealthcare && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-400 text-amber-950 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    {cert.medicalDisclaimer ||
                      'Healthcare Research Notice: This certificate documents completion or evaluation of published healthcare research and does NOT authorize medical diagnosis, prescribing, treatment, or regulated clinical practice.'}
                  </span>
                </div>
              )}
              <div className="p-2.5 rounded-lg bg-[#F5EFE1] border border-[#C5A059]/40 text-[#5C4E36]">
                {cert.credentialDisclaimer}
              </div>
            </div>

            {/* Verification URL & Action Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#C5A059]/30 text-[11px] text-[#5C4E36]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold shrink-0">Verify URL:</span>
                <span className="font-mono-num break-all">{resolvedVerificationUrl}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyVerificationUrl()}
                  className="no-print px-2 py-0.5 rounded border border-[#C5A059] bg-white text-[#1A1610] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
              <div className="no-print flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    closeQaCertificateModal();
                    openProfileModal(cert.studentUid);
                  }}
                  className="text-[#96722D] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Student Research Profile</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeQaCertificateModal();
                    openQaEntryById(cert.entryId);
                  }}
                  className="text-[#96722D] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Open {cert.sourceNumber}</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
