import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Award, CheckCircle2, Printer, Share2, X } from 'lucide-react';
import { AkrmnaLogo } from './AkrmnaLogo';
import { ASSETS } from '../data/seedData';
import type { CertificateRecord } from '../types/akrmna';

interface CertificatePreviewModalProps {
  certificate: CertificateRecord | null;
  fallbackUid?: string;
  onClose: () => void;
  onToast?: (message: string, kind?: 'success' | 'error' | 'info') => void;
}

export const CertificatePreviewModal: React.FC<CertificatePreviewModalProps> = ({
  certificate,
  fallbackUid,
  onClose,
  onToast,
}) => {
  useEffect(() => {
    if (!certificate) return;
    document.body.classList.add('ak-printing-cert');
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('ak-printing-cert');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [certificate, onClose]);

  if (!certificate) return null;

  const graduateUid = certificate.studentUid || fallbackUid || 'Verified Member';
  const shareUrl = `https://akrmna.com/certificate/${encodeURIComponent(certificate.verificationId)}`;
  const shareText = `${certificate.studentName} (${certificate.studentUin} · UID: ${graduateUid}) earned "${certificate.certificateName}" on Akrmna (Course Author: ${certificate.creatorName}, Graduation Date: ${certificate.completionDate}, Score: ${certificate.score}%). Verify at ${shareUrl}`;

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${certificate.certificateName} — Akrmna Certificate`,
          text: shareText,
          url: shareUrl,
        });
        onToast?.('Certificate share dialog opened.', 'success');
        return;
      } catch {
        // Fallback to clipboard copy if user dismissed native share or unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}`);
      onToast?.(`Copied sharable certificate link (${shareUrl}) to clipboard.`, 'success');
    } catch {
      onToast?.(`Share URL: ${shareUrl}`, 'info');
    }
  };

  return createPortal(
    <div
      id="ak-certificate-print-portal"
      role="dialog"
      aria-modal="true"
      aria-label="Certificate Preview"
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto overscroll-contain print:p-0 print:bg-white"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-[#FFFDF8] text-[#1A1610] rounded-2xl border-2 border-[#C5A059] shadow-2xl overflow-hidden my-auto max-h-[calc(100dvh-1.25rem)] sm:max-h-[92dvh] flex flex-col min-w-0 print:max-h-none print:overflow-visible print:border-0"
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-[#F5EFE1] border-b border-[#C5A059]/60 shrink-0">
          <div className="text-xs font-semibold text-[#5C4E36]">
            Official Akrmna Certificate · Printable &amp; Sharable Credential
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print Certificate
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#FAF5E8] cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[#96722D]" /> Share Certificate
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close certificate preview"
              className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs font-semibold inline-flex items-center gap-1 hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Close
            </button>
          </div>
        </div>

        {/* Printable Diploma Body */}
        <div className="p-3.5 sm:p-8 overflow-y-auto min-w-0 print:overflow-visible print:p-4">
          <div className="border-4 border-double border-[#C5A059] rounded-xl p-4 sm:p-8 space-y-6 bg-[#FFFDF8] relative">
            {/* Header with Akrmna Logo & Seal */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#C5A059]/40 pb-5">
              <div className="flex items-center gap-3">
                <AkrmnaLogo size={54} />
                <div>
                  <div className="font-cinzel text-xl font-extrabold tracking-wider text-[#1A1610]">
                    AKRMNA
                  </div>
                  <div className="text-[11px] uppercase tracking-[0.2em] text-[#96722D] font-semibold">
                    Raise Potential · akrmna.com
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right text-xs">
                  <div className="font-semibold text-[#5C4E36]">Certificate ID</div>
                  <div className="font-mono-num font-bold text-[#1A1610]">
                    {certificate.verificationId}
                  </div>
                </div>
                <img
                  src={ASSETS.certificateSeal}
                  alt="Akrmna Seal"
                  className="w-14 h-14 rounded-lg object-cover border border-[#C5A059]"
                />
              </div>
            </div>

            {/* Body Statement */}
            <div className="text-center space-y-3 py-2">
              <div className="text-xs uppercase tracking-[0.25em] font-semibold text-[#96722D] inline-flex items-center gap-1.5">
                <Award className="w-4 h-4" /> Certificate of Mastery &amp; Completion
              </div>
              <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#1A1610]">
                {certificate.certificateName}
              </h2>
              <p className="text-xs uppercase tracking-widest text-[#5C4E36]">
                Discipline / Category: {certificate.category}
              </p>

              <div className="pt-3">
                <p className="text-xs text-[#5C4E36]">This certifies that graduate</p>
                <div className="text-2xl sm:text-3xl font-bold text-[#1A1610] mt-1">
                  {certificate.studentName}
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs font-mono-num text-[#5C4E36]">
                  <span>
                    <strong>Graduate UID:</strong> {graduateUid}
                  </span>
                  <span>
                    <strong>UIN:</strong> {certificate.studentUin}
                  </span>
                </div>
              </div>
            </div>

            {/* Key Credential Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[#C5A059]/40 text-xs">
              <div className="p-3 rounded-lg bg-[#F5EFE1] border border-[#C5A059]/50">
                <div className="text-[11px] uppercase tracking-wider text-[#5C4E36]">
                  Course Author
                </div>
                <div className="font-bold text-sm mt-0.5 text-[#1A1610]">
                  {certificate.creatorName}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#F5EFE1] border border-[#C5A059]/50">
                <div className="text-[11px] uppercase tracking-wider text-[#5C4E36]">
                  Date of Graduation
                </div>
                <div className="font-mono-num font-bold text-sm mt-0.5 text-[#1A1610]">
                  {certificate.completionDate}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#F5EFE1] border border-[#C5A059]/50">
                <div className="text-[11px] uppercase tracking-wider text-[#5C4E36]">
                  Verified Score &amp; Status
                </div>
                <div className="font-mono-num font-bold text-sm mt-0.5 text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> {certificate.score}% ·{' '}
                  {certificate.unlocked ? 'Unlocked' : 'Issued'}
                </div>
              </div>
            </div>

            {/* Verification Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#C5A059]/30 text-[11px] text-[#5C4E36]">
              <span>Issued via Akrmna Global Platform</span>
              <span className="font-mono-num break-all">{shareUrl}</span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
