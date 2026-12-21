import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  LogIn,
  MapPin as MapPinIcon,
  Navigation,
  PhoneCall,
  X,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { EMERGENCY_DIRECTORY } from '../data/seedData';

export const EmergencyModal: React.FC = () => {
  const {
    emergencyOpen,
    setEmergencyOpen,
    currentUser,
    isSignedIn,
    signInWithGoogle,
    mapPins,
    activeSosPinId,
    sosLocating,
    triggerEmergencySos,
    updateActiveSosDetails,
    respondToEmergencyPin,
    setSosFocusCoords,
    setActiveSection,
    showToast,
  } = useAkrmna();

  const [targetType, setTargetType] = useState<'self' | 'other'>('self');
  const [note, setNote] = useState('');

  const activeSosPin = activeSosPinId
    ? mapPins.find(
        (p) =>
          p.id === activeSosPinId &&
          p.kind === 'emergency' &&
          p.emergencyStatus !== 'responded'
      ) || null
    : null;

  // Immediately lock GPS location & post Emergency SOS pin when opened by a signed-in user
  useEffect(() => {
    if (emergencyOpen && isSignedIn && !activeSosPin && !sosLocating) {
      void triggerEmergencySos({ targetType, note });
    }
  }, [emergencyOpen, isSignedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!emergencyOpen) return null;

  const numbers = EMERGENCY_DIRECTORY[currentUser.country] || EMERGENCY_DIRECTORY['Global Standard'];
  const coords = activeSosPin ? { lat: activeSosPin.lat, lng: activeSosPin.lng } : null;

  const mapsDirectionUrl = coords
    ? `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${currentUser.district}, ${currentUser.city}, ${currentUser.country}`)}`;

  const copyShareLink = async () => {
    const payload = `EMERGENCY (${targetType === 'self' ? 'For Me' : 'For Another Person'}) — ${currentUser.displayName} (${currentUser.uin}) | Directions: ${mapsDirectionUrl}${note ? ` | Note: ${note}` : ''}`;
    try {
      await navigator.clipboard.writeText(payload);
      showToast('Emergency location & Google Maps direction link copied.', 'success');
    } catch {
      showToast('Emergency link ready to share.', 'info');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5 overflow-y-auto overscroll-contain"
      onClick={() => setEmergencyOpen(false)}
    >
      <div
        className="w-full max-w-lg ak-surface border border-red-600 rounded-xl shadow-2xl overflow-hidden my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[92dvh] flex flex-col min-w-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-red-700 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-5 h-5 animate-pulse" />
            <span>Emergency SOS & Live Map Dispatch</span>
          </div>
          <button
            type="button"
            onClick={() => setEmergencyOpen(false)}
            className="p-1 rounded hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm overflow-y-auto">
          {/* Live SOS Status Banner */}
          {!isSignedIn ? (
            <div className="p-3.5 rounded-xl border border-red-500/50 bg-red-500/10 space-y-2 text-xs">
              <p className="font-bold text-red-500">
                Sign in with Google to immediately lock your GPS location & post an Emergency SOS pin on the live map.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="ak-gold-btn px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" /> Sign in with Google & Post SOS Pin
              </button>
            </div>
          ) : sosLocating ? (
            <div className="p-3 rounded-xl border border-amber-500/50 bg-amber-500/10 text-xs font-semibold flex items-center gap-2">
              <Navigation className="w-4 h-4 animate-spin text-amber-500" />
              <span>Locking your live GPS coordinates & posting Emergency SOS pin to the map...</span>
            </div>
          ) : activeSosPin ? (
            <div className="p-3.5 rounded-xl border border-red-600 bg-red-600/10 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-red-500 flex items-center gap-1.5">
                  <MapPinIcon className="w-4 h-4" /> LIVE EMERGENCY PIN ACTIVE ON MAP
                </span>
                <span className="font-mono-num opacity-80">
                  {activeSosPin.lat.toFixed(5)}, {activeSosPin.lng.toFixed(5)}
                </span>
              </div>
              <p className="opacity-85">
                Your locked location stays pinned on the Front Map until someone presses{' '}
                <strong>Has Been Responded</strong>.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSosFocusCoords({
                      lat: activeSosPin.lat,
                      lng: activeSosPin.lng,
                      nonce: Date.now(),
                    });
                    setActiveSection('map');
                    setEmergencyOpen(false);
                  }}
                  className="ak-gold-btn px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <MapPinIcon className="w-3.5 h-3.5" /> View Pin on Map
                </button>
                <button
                  type="button"
                  onClick={() => void respondToEmergencyPin(activeSosPin.id)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Has Been Responded
                </button>
              </div>
            </div>
          ) : null}

          <div>
            <div className="text-xs font-semibold uppercase tracking-wider ak-text-muted mb-2">
              Local Emergency Numbers ({currentUser.country})
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { label: 'Police', num: numbers.police },
                { label: 'Ambulance', num: numbers.ambulance },
                { label: 'Fire', num: numbers.fire },
                { label: 'Unified', num: numbers.unified },
              ].map((item) => (
                <a
                  key={item.label}
                  href={`tel:${item.num}`}
                  className="ak-gold-container rounded-lg p-2.5 text-center hover:opacity-90"
                >
                  <div className="text-xs font-medium">{item.label}</div>
                  <div className="text-base font-bold font-mono-num flex items-center justify-center gap-1 mt-0.5">
                    <PhoneCall className="w-3.5 h-3.5" /> {item.num}
                  </div>
                </a>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t border-[var(--ak-border)] pt-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Emergency Location & SOS Details</span>
              <div className="flex gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setTargetType('self');
                    if (activeSosPin) void updateActiveSosDetails('self', note);
                  }}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    targetType === 'self' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                  }`}
                >
                  For Myself
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTargetType('other');
                    if (activeSosPin) void updateActiveSosDetails('other', note);
                  }}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    targetType === 'other' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                  }`}
                >
                  For Someone Else
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Optional emergency context (floor, landmark, medical condition)..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
              />
              {isSignedIn && activeSosPin && (
                <button
                  type="button"
                  onClick={() => void updateActiveSosDetails(targetType, note)}
                  className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs font-semibold cursor-pointer hover:bg-[#C5A059]/10"
                >
                  Update Pin
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void triggerEmergencySos({ targetType, note, forceRelocate: true })}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold ak-gold-btn inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" /> {activeSosPin ? 'Re-Lock GPS & Update Pin' : 'Lock GPS & Pin SOS'}
              </button>
              <button
                type="button"
                onClick={copyShareLink}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-[var(--ak-border)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Directions Link
              </button>
              <a
                href={mapsDirectionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white inline-flex items-center gap-1.5"
              >
                Open Google Maps Route
              </a>
            </div>
            {coords && (
              <div className="text-xs font-mono-num ak-text-muted">
                Locked GPS: {coords.lat}, {coords.lng}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
