import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, LogOut, RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { AkrmnaLogo } from './AkrmnaLogo';

export const LivePictureGateModal: React.FC = () => {
  const {
    authReady,
    isSignedIn,
    hasLivePicture,
    currentUser,
    livePicturePromptOpen,
    closeLivePicturePrompt,
    saveLiveVerificationPhoto,
    logoutUser,
  } = useAkrmna();

  const shouldShow = isSignedIn && authReady && (!hasLivePicture || livePicturePromptOpen);

  const [cameraState, setCameraState] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string>('');
  const [captured, setCaptured] = useState<{ dataUrl: string; thumbUrl: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore track stop error
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCaptured(null);
    setCameraError('');
    setCameraState('starting');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('error');
      setCameraError(
        'Your browser does not allow live camera access here. Open Akrmna in Chrome, Safari, or Edge over HTTPS to complete live picture verification.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraState('active');
      window.setTimeout(() => {
        const el = videoRef.current;
        if (el && streamRef.current) {
          el.srcObject = streamRef.current;
          void el.play().catch(() => {});
        }
      }, 40);
    } catch (err) {
      const name = (err as DOMException)?.name || '';
      setCameraState('error');
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError(
          'Camera permission was denied. Allow camera access in your browser site settings and tap Retry Camera to unlock Akrmna and Akrmna Bank.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError(
          'No camera device was detected. A live camera capture is required to unlock Akrmna and Akrmna Bank.'
        );
      } else {
        setCameraError(
          'Could not start the camera. Close any other app using your camera and tap Retry Camera.'
        );
      }
    }
  }, [stopCamera]);

  useEffect(() => {
    if (!shouldShow) {
      stopCamera();
      setCaptured(null);
      setCameraError('');
      setCameraState('idle');
    }
    return () => {
      stopCamera();
    };
  }, [shouldShow, stopCamera]);

  useEffect(() => {
    if (cameraState === 'active' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [cameraState, captured]);

  if (!shouldShow) return null;

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
      setCameraError('Camera preview is still warming up. Wait a moment and capture again.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('Could not capture image frame in this browser.');
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 72;
    thumbCanvas.height = 54;
    const tctx = thumbCanvas.getContext('2d');
    let thumbUrl = '';
    if (tctx) {
      tctx.drawImage(video, 0, 0, thumbCanvas.width, thumbCanvas.height);
      thumbUrl = thumbCanvas.toDataURL('image/jpeg', 0.45);
    }

    stopCamera();
    setCameraError('');
    setCaptured({ dataUrl, thumbUrl });
  };

  const handleConfirmSave = async () => {
    if (!captured) return;
    setSaving(true);
    try {
      const ok = await saveLiveVerificationPhoto(captured.dataUrl, captured.thumbUrl);
      if (ok) {
        setCaptured(null);
        setCameraState('idle');
        closeLivePicturePrompt();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    stopCamera();
    setCaptured(null);
    setCameraState('idle');
    closeLivePicturePrompt();
    await logoutUser();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto overscroll-contain">
      <div
        className="w-full max-w-lg rounded-2xl border-2 border-[#C5A059] ak-surface shadow-2xl overflow-hidden my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[92dvh] flex flex-col min-w-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="ak-gold-container px-4 sm:px-5 py-3.5 sm:py-4 flex items-center gap-3 border-b border-[#C5A059]/60 shrink-0">
          <AkrmnaLogo size={34} />
          <div className="min-w-0">
            <h2 className="font-cinzel font-bold text-base sm:text-lg leading-tight flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0" /> Live Picture Required
            </h2>
            <p className="text-xs opacity-85 truncate">
              {currentUser.displayName} · <span className="font-mono-num">{currentUser.uin}</span>
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto min-w-0">
          <div className="rounded-xl border border-[#C5A059]/50 bg-[#C5A059]/10 p-3 text-xs leading-relaxed">
            To prevent duplicate or impersonated accounts, <strong>you cannot use Akrmna Bank or participate anywhere on the platform</strong> until you take your live verification picture. This photo is saved once to your immutable Picture History Log.
          </div>

          {/* Camera / Preview Frame */}
          <div className="relative rounded-xl overflow-hidden border border-[#C5A059]/60 bg-neutral-950 aspect-[4/3] flex items-center justify-center">
            {captured ? (
              <img
                src={captured.dataUrl}
                alt="Captured live verification preview"
                className="w-full h-full object-cover"
              />
            ) : cameraState === 'active' ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 text-white/80 px-6 text-center text-xs">
                {cameraState === 'starting' ? (
                  <>
                    <RefreshCw className="w-6 h-6 text-[#C5A059] animate-spin" />
                    <span>Starting your camera…</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-8 h-8 text-[#C5A059]" />
                    <span>Tap &ldquo;Open Camera&rdquo; below to take your live verification photo.</span>
                  </>
                )}
              </div>
            )}
          </div>

          {cameraError && (
            <div className="rounded-xl border border-rose-500/50 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{cameraError}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-2">
            {captured ? (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleConfirmSave()}
                  className="flex-1 ak-gold-btn px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  {saving ? 'Saving Verification Photo…' : 'Save & Unlock Akrmna'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void startCamera()}
                  className="px-4 py-2.5 rounded-xl border border-[var(--ak-border)] text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  Retake
                </button>
              </>
            ) : cameraState === 'active' ? (
              <button
                type="button"
                onClick={handleCaptureFrame}
                className="flex-1 ak-gold-btn px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-4 h-4" /> Capture Live Picture
              </button>
            ) : (
              <button
                type="button"
                disabled={cameraState === 'starting'}
                onClick={() => void startCamera()}
                className="flex-1 ak-gold-btn px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Camera className="w-4 h-4" />
                {cameraState === 'error' ? 'Retry Camera' : 'Open Camera'}
              </button>
            )}
          </div>

          <div className="pt-2 border-t border-[var(--ak-border)] flex items-center justify-between gap-2 text-[11px] opacity-80">
            <span>Prefer to browse in read-only mode?</span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
            >
              <LogOut className="w-3 h-3" /> Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
