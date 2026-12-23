import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  Compass,
  Copy,
  Crosshair,
  Eye,
  Footprints,
  Globe,
  Lock,
  MapPin,
  MessageCircle,
  Navigation,
  Trash2,
  User as UserIcon,
  X,
  Car,
  TrainFront,
} from 'lucide-react';
import { resolveDisplayImageUrl } from './MediaBlock';
import { ASSETS } from '../data/seedData';
import type { AkrmnaUser, PersonLocation, PersonLocationVisibility } from '../types/akrmna';

export type RouteTravelMode = 'DRIVING' | 'WALKING' | 'TRANSIT';

export interface ActivePersonRoute {
  target: PersonLocation;
  origin: { lat: number; lng: number } | null;
  mode: RouteTravelMode;
}

export interface RouteSummary {
  distanceText: string;
  durationText: string;
  steps: string[];
  usedFallback: boolean;
  bearingLabel: string;
}

export const VISIBILITY_META: Record<
  PersonLocationVisibility,
  { color: string; bgClass: string; label: string; desc: string }
> = {
  Individual: {
    color: '#D97706',
    bgClass: 'bg-amber-500/15 text-amber-800 border-amber-500/40',
    label: 'Individual',
    desc: 'Visible only to you and an optional chosen member.',
  },
  District: {
    color: '#059669',
    bgClass: 'bg-emerald-500/15 text-emerald-800 border-emerald-500/40',
    label: 'District',
    desc: 'Visible to members in your district.',
  },
  City: {
    color: '#2563EB',
    bgClass: 'bg-blue-500/15 text-blue-800 border-blue-500/40',
    label: 'City',
    desc: 'Visible to members in your city.',
  },
  Country: {
    color: '#7C3AED',
    bgClass: 'bg-violet-500/15 text-violet-800 border-violet-500/40',
    label: 'Country',
    desc: 'Visible to members in your country.',
  },
  Global: {
    color: '#0891B2',
    bgClass: 'bg-cyan-500/15 text-cyan-800 border-cyan-500/40',
    label: 'Global',
    desc: 'Visible to everyone worldwide on the map.',
  },
};

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function compassBearing(a: { lat: number; lng: number }, b: { lat: number; lng: number }): string {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  const brng = (toDeg(Math.atan2(y, x)) + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(brng / 45) % 8];
}

function estimateFallbackDuration(km: number, mode: RouteTravelMode): string {
  const speedKmh = mode === 'WALKING' ? 4.8 : mode === 'TRANSIT' ? 25 : 42;
  const mins = Math.max(1, Math.round((km / speedKmh) * 60));
  if (mins < 60) return `~${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `~${h} hr ${m} min` : `~${h} hr`;
}

function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function canUserViewPersonLocation(
  loc: PersonLocation,
  currentUser: AkrmnaUser,
  isAdmin: boolean
): boolean {
  if (isAdmin || loc.uid === currentUser.uid) return true;
  if (loc.visibility === 'Individual') {
    return Boolean(loc.targetViewerUid && loc.targetViewerUid === currentUser.uid);
  }
  const norm = (v?: string) => (v || '').trim().toLowerCase();
  if (loc.visibility === 'District') {
    return (
      norm(loc.country) === norm(currentUser.country) &&
      norm(loc.city) === norm(currentUser.city) &&
      norm(loc.district) === norm(currentUser.district)
    );
  }
  if (loc.visibility === 'City') {
    return norm(loc.country) === norm(currentUser.country) && norm(loc.city) === norm(currentUser.city);
  }
  if (loc.visibility === 'Country') {
    return norm(loc.country) === norm(currentUser.country);
  }
  return true;
}

interface PersonMarkerProps {
  loc: PersonLocation;
  isSelected: boolean;
  isSelf: boolean;
  onSelect: (loc: PersonLocation) => void;
  onEnterProfile: (uid: string) => void;
  onGetDirections: (loc: PersonLocation) => void;
  onAskDirectionMessage: (loc: PersonLocation) => void;
  onEditOwn: () => void;
}

export const PersonLocationMarker: React.FC<PersonMarkerProps> = ({
  loc,
  isSelected,
  isSelf,
  onSelect,
  onEnterProfile,
  onGetDirections,
  onAskDirectionMessage,
  onEditOwn,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const meta = VISIBILITY_META[loc.visibility] || VISIBILITY_META.Global;
  const avatar = resolveDisplayImageUrl(loc.avatarUrl) || ASSETS.certificateSeal;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: loc.lat, lng: loc.lng }}
        onClick={() => onSelect(loc)}
        zIndex={isSelf ? 40 : 30}
        title={`${loc.displayName} (${loc.uin}) — ${loc.visibility}`}
      >
        <div className="relative flex flex-col items-center cursor-pointer group">
          <div
            className="w-10 h-10 rounded-full p-0.5 shadow-lg transition-transform group-hover:scale-110"
            style={{ backgroundColor: meta.color }}
          >
            <img
              src={avatar}
              alt={loc.displayName}
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover border-2 border-white bg-white"
            />
          </div>
          <div
            className="w-2.5 h-2.5 rotate-45 -mt-1.5 border-r border-b border-white"
            style={{ backgroundColor: meta.color }}
          />
          <span
            className="mt-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold text-white shadow max-w-[110px] truncate"
            style={{ backgroundColor: meta.color }}
          >
            {isSelf ? 'You' : loc.displayName.split(' ')[0]}
          </span>
        </div>
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => onSelect(loc)} maxWidth={320}>
          <div className="w-[min(290px,78vw)] p-1 space-y-2.5 text-[#1A1610]">
            {/* Profile Basic Info */}
            <div className="flex items-start gap-2.5">
              <img
                src={avatar}
                alt={loc.displayName}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border-2 shrink-0"
                style={{ borderColor: meta.color }}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 font-bold text-sm leading-tight">
                  <span className="truncate">{loc.displayName}</span>
                  {loc.isVerified && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                </div>
                <div className="text-[11px] text-neutral-600 font-mono-num">
                  {loc.uin} · {loc.district}, {loc.city}
                </div>
                <div className="flex flex-wrap items-center gap-1 mt-1">
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold inline-flex items-center gap-1 ${meta.bgClass}`}
                  >
                    {loc.visibility === 'Individual' ? (
                      <Lock className="w-2.5 h-2.5" />
                    ) : (
                      <Globe className="w-2.5 h-2.5" />
                    )}
                    {meta.label}
                  </span>
                  {loc.accuracyMeters !== undefined && (
                    <span className="text-[10px] text-neutral-500 font-mono-num">±{loc.accuracyMeters}m</span>
                  )}
                </div>
              </div>
            </div>

            {loc.basicBio && (
              <div className="text-[11px] leading-snug text-neutral-700 bg-neutral-50 border border-neutral-200 rounded-lg p-2">
                <div className="font-bold text-[10px] uppercase tracking-wider text-neutral-500 mb-0.5">
                  About
                </div>
                {loc.basicBio}
              </div>
            )}

            <div className="space-y-1.5 text-[11px]">
              <div className="rounded-lg border border-[#C5A059]/60 bg-[#FAF6EA] p-2">
                <div className="font-bold text-[10px] uppercase tracking-wider text-[#96722D]">
                  Looking For
                </div>
                <p className="leading-snug mt-0.5">{loc.lookingFor || 'Open to connect'}</p>
              </div>
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-50 p-2">
                <div className="font-bold text-[10px] uppercase tracking-wider text-emerald-700">
                  In Return Of
                </div>
                <p className="leading-snug mt-0.5">{loc.inReturnFor || 'Mutual collaboration / discussion'}</p>
              </div>
            </div>

            <div className="text-[10px] text-neutral-500 font-mono-num">
              Updated {new Date(loc.updatedAt).toLocaleString()}
              {loc.visibility === 'Individual' && loc.targetViewerName && (
                <span> · Shared with {loc.targetViewerName}</span>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => onEnterProfile(loc.uid)}
                className="flex-1 min-w-[90px] px-2.5 py-1.5 rounded-lg ak-gold-btn text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <UserIcon className="w-3 h-3" /> Enter Profile
              </button>
              {isSelf ? (
                <button
                  type="button"
                  onClick={onEditOwn}
                  className="flex-1 min-w-[90px] px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Crosshair className="w-3 h-3" /> Update GPS
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onGetDirections(loc)}
                    className="flex-1 min-w-[95px] px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Navigation className="w-3 h-3" /> Get Directions
                  </button>
                  <button
                    type="button"
                    onClick={() => onAskDirectionMessage(loc)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white hover:bg-[#FAF6EA] text-[#1A1610] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <MessageCircle className="w-3 h-3 text-[#96722D]" /> Ask for Direction (DM)
                  </button>
                </>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface RouteControllerProps {
  route: ActivePersonRoute | null;
  onSummaryChange: (summary: RouteSummary | null) => void;
}

interface MapOverlayHandle {
  setMap: (map: unknown | null) => void;
}

interface DirectionsRendererHandle extends MapOverlayHandle {
  setDirections: (result: unknown) => void;
}

interface DirectionStepLite {
  instructions?: string;
  distance?: { text?: string };
}

interface DirectionsLegLite {
  distance?: { text?: string };
  duration?: { text?: string };
  steps?: DirectionStepLite[];
}

interface DirectionsResultLite {
  routes?: Array<{ legs?: DirectionsLegLite[] }>;
}

interface GoogleMapsRuntime {
  Polyline: new (opts: Record<string, unknown>) => MapOverlayHandle;
  LatLngBounds: new () => { extend: (pt: { lat: number; lng: number }) => void };
  TravelMode: Record<RouteTravelMode, string>;
}

export const PersonDirectionsRenderer: React.FC<RouteControllerProps> = ({ route, onSummaryChange }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const rendererRef = useRef<DirectionsRendererHandle | null>(null);
  const polylineRef = useRef<MapOverlayHandle | null>(null);

  useEffect(() => {
    const clearOverlays = () => {
      if (rendererRef.current) {
        rendererRef.current.setMap(null);
        rendererRef.current = null;
      }
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };

    if (!map || !route) {
      clearOverlays();
      onSummaryChange(null);
      return;
    }

    const dest = { lat: route.target.lat, lng: route.target.lng };
    if (!route.origin) {
      clearOverlays();
      map.panTo(dest);
      map.setZoom(15);
      onSummaryChange({
        distanceText: 'Device GPS unavailable',
        durationText: 'Enable location to compute route',
        steps: [
          `Target coordinates: ${dest.lat.toFixed(5)}, ${dest.lng.toFixed(5)}`,
          'Allow device location access or use "Ask for Direction (DM)" to coordinate meeting details directly.',
        ],
        usedFallback: true,
        bearingLabel: '—',
      });
      return;
    }

    const gMaps = (window as unknown as { google?: { maps?: GoogleMapsRuntime } }).google?.maps;
    const origin = route.origin;
    const bearingLabel = compassBearing(origin, dest);
    const drawFallback = () => {
      clearOverlays();
      const km = haversineKm(origin, dest);
      if (gMaps?.Polyline && gMaps?.LatLngBounds) {
        const poly = new gMaps.Polyline({
          path: [origin, dest],
          geodesic: true,
          strokeColor: '#2563EB',
          strokeOpacity: 0.85,
          strokeWeight: 4,
        });
        poly.setMap(map);
        polylineRef.current = poly;
        const bounds = new gMaps.LatLngBounds();
        bounds.extend(origin);
        bounds.extend(dest);
        map.fitBounds(bounds as never, 64);
      } else {
        map.panTo(dest);
        map.setZoom(14);
      }
      onSummaryChange({
        distanceText: km < 1 ? `${Math.round(km * 1000)} m straight-line` : `${km.toFixed(1)} km straight-line`,
        durationText: estimateFallbackDuration(km, route.mode),
        steps: [
          `Head ${bearingLabel} from your current device location toward ${route.target.displayName}.`,
          `Destination coordinates: ${dest.lat.toFixed(5)}, ${dest.lng.toFixed(5)}.`,
          'Live turn-by-turn routing is unavailable in this session; you can message them directly for landmarks.',
        ],
        usedFallback: true,
        bearingLabel,
      });
    };

    if (!routesLib?.DirectionsService || !routesLib?.DirectionsRenderer || !gMaps?.TravelMode) {
      drawFallback();
      return () => clearOverlays();
    }

    let cancelled = false;
    const service = new routesLib.DirectionsService();
    const renderer = new routesLib.DirectionsRenderer({
      map,
      suppressMarkers: false,
      polylineOptions: { strokeColor: '#2563EB', strokeWeight: 5, strokeOpacity: 0.88 },
    }) as unknown as DirectionsRendererHandle;
    rendererRef.current = renderer;

    const travelMode = gMaps.TravelMode[route.mode];

    service.route(
      {
        origin,
        destination: dest,
        travelMode: travelMode as never,
      },
      (result: DirectionsResultLite | null, status: string) => {
        if (cancelled) return;
        const leg = result?.routes?.[0]?.legs?.[0];
        if (status === 'OK' && result && leg) {
          renderer.setDirections(result);
          const steps = (leg.steps || [])
            .slice(0, 12)
            .map((s: DirectionStepLite) => `${stripHtmlTags(s.instructions || '')}${s.distance?.text ? ` (${s.distance.text})` : ''}`)
            .filter(Boolean);
          onSummaryChange({
            distanceText: leg.distance?.text || 'Route found',
            durationText: leg.duration?.text || '',
            steps: steps.length > 0 ? steps : [`Follow the highlighted route toward ${route.target.displayName}.`],
            usedFallback: false,
            bearingLabel,
          });
        } else {
          drawFallback();
        }
      }
    );

    return () => {
      cancelled = true;
      clearOverlays();
    };
  }, [map, routesLib, route, onSummaryChange]);

  return null;
};

interface DirectionsFloatingPanelProps {
  route: ActivePersonRoute;
  summary: RouteSummary | null;
  onChangeMode: (mode: RouteTravelMode) => void;
  onClose: () => void;
  onCopyCoords: (lat: number, lng: number) => void;
  onMessagePerson: (loc: PersonLocation) => void;
  onEnterProfile: (uid: string) => void;
}

export const PersonDirectionsPanel: React.FC<DirectionsFloatingPanelProps> = ({
  route,
  summary,
  onChangeMode,
  onClose,
  onCopyCoords,
  onMessagePerson,
  onEnterProfile,
}) => {
  return (
    <div className="absolute top-3 left-3 z-30 w-[min(22rem,calc(100vw-1.5rem))] max-h-[65dvh] overflow-y-auto ak-surface border border-[#C5A059] rounded-2xl shadow-2xl p-3.5 space-y-2.5 text-xs">
      <div className="flex items-start justify-between gap-2 border-b border-[var(--ak-border)] pb-2">
        <div className="min-w-0">
          <div className="font-bold text-sm flex items-center gap-1.5 truncate">
            <Navigation className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="truncate">Directions to {route.target.displayName}</span>
          </div>
          <div className="text-[11px] ak-text-muted font-mono-num">
            {route.target.lat.toFixed(5)}, {route.target.lng.toFixed(5)}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close directions"
          className="p-1 rounded hover:bg-[#C5A059]/20 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            ['DRIVING', 'Drive', Car],
            ['WALKING', 'Walk', Footprints],
            ['TRANSIT', 'Transit', TrainFront],
          ] as [RouteTravelMode, string, React.ComponentType<{ className?: string }>][]
        ).map(([mode, label, Icon]) => (
          <button
            key={mode}
            type="button"
            onClick={() => onChangeMode(mode)}
            className={`px-2 py-1.5 rounded-lg font-semibold inline-flex items-center justify-center gap-1 cursor-pointer border ${
              route.mode === mode
                ? 'bg-blue-600 text-white border-blue-600'
                : 'border-[var(--ak-border)] hover:border-blue-500'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {summary ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30">
            <div>
              <div className="font-bold text-sm text-blue-700 font-mono-num">{summary.distanceText}</div>
              <div className="text-[11px] ak-text-muted">{summary.durationText}</div>
            </div>
            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700">
              <Compass className="w-3.5 h-3.5" /> {summary.bearingLabel}
            </div>
          </div>

          <ol className="space-y-1.5 pl-4 list-decimal text-[11px] leading-snug max-h-40 overflow-y-auto pr-1">
            {summary.steps.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="text-[11px] ak-text-muted">Calculating route from your device GPS...</p>
      )}

      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--ak-border)]">
        <button
          type="button"
          onClick={() => onMessagePerson(route.target)}
          className="flex-1 px-2.5 py-1.5 rounded-lg ak-gold-btn font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
        >
          <MessageCircle className="w-3.5 h-3.5" /> Ask Person
        </button>
        <button
          type="button"
          onClick={() => onCopyCoords(route.target.lat, route.target.lng)}
          className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] inline-flex items-center gap-1 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> Copy GPS
        </button>
        <button
          type="button"
          onClick={() => onEnterProfile(route.target.uid)}
          className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] inline-flex items-center gap-1 cursor-pointer"
        >
          <UserIcon className="w-3.5 h-3.5" /> Profile
        </button>
      </div>
    </div>
  );
};

interface LocatorModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: AkrmnaUser;
  users: AkrmnaUser[];
  existingOwnLocation: PersonLocation | null;
  visibleLocations: PersonLocation[];
  latestUserLookingFor?: string;
  onSave: (params: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
    visibility: PersonLocationVisibility;
    targetViewerUid?: string;
    basicBio: string;
    lookingFor: string;
    inReturnFor: string;
  }) => Promise<PersonLocation | null>;
  onRemove: () => Promise<boolean>;
  onFocusLocation: (loc: PersonLocation) => void;
  onEnterProfile: (uid: string) => void;
  onGetDirections: (loc: PersonLocation) => void;
  onAskDirectionMessage: (loc: PersonLocation) => void;
}

export const PersonLocatorModal: React.FC<LocatorModalProps> = ({
  open,
  onClose,
  currentUser,
  users,
  existingOwnLocation,
  visibleLocations,
  latestUserLookingFor,
  onSave,
  onRemove,
  onFocusLocation,
  onEnterProfile,
  onGetDirections,
  onAskDirectionMessage,
}) => {
  const [modalTab, setModalTab] = useState<'locate' | 'nearby'>('locate');
  const [visibility, setVisibility] = useState<PersonLocationVisibility>(
    existingOwnLocation?.visibility || 'City'
  );
  const [targetViewerUid, setTargetViewerUid] = useState<string>(existingOwnLocation?.targetViewerUid || '');
  const [basicBio, setBasicBio] = useState<string>(
    existingOwnLocation?.basicBio || currentUser.bio || currentUser.serviceProfile || ''
  );
  const [lookingFor, setLookingFor] = useState<string>(
    existingOwnLocation?.lookingFor || latestUserLookingFor || ''
  );
  const [inReturnFor, setInReturnFor] = useState<string>(existingOwnLocation?.inReturnFor || '');
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracyMeters?: number } | null>(
    existingOwnLocation
      ? {
          lat: existingOwnLocation.lat,
          lng: existingOwnLocation.lng,
          accuracyMeters: existingOwnLocation.accuracyMeters,
        }
      : null
  );
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setVisibility(existingOwnLocation?.visibility || 'City');
    setTargetViewerUid(existingOwnLocation?.targetViewerUid || '');
    setBasicBio(existingOwnLocation?.basicBio || currentUser.bio || currentUser.serviceProfile || '');
    setLookingFor(existingOwnLocation?.lookingFor || latestUserLookingFor || '');
    setInReturnFor(existingOwnLocation?.inReturnFor || '');
    setCoords(
      existingOwnLocation
        ? {
            lat: existingOwnLocation.lat,
            lng: existingOwnLocation.lng,
            accuracyMeters: existingOwnLocation.accuracyMeters,
          }
        : null
    );
    setGeoError('');
  }, [open, existingOwnLocation, currentUser.bio, currentUser.serviceProfile, latestUserLookingFor]);

  const selectableMembers = useMemo(
    () => users.filter((u) => u.uid !== currentUser.uid && u.uid !== 'guest'),
    [currentUser.uid, users]
  );

  if (!open) return null;

  const detectDeviceGps = () => {
    if (!navigator.geolocation) {
      setGeoError('Your browser does not support GPS geolocation. Enter coordinates manually below.');
      return;
    }
    setLocating(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy || 0),
        });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. Allow browser location access and retry.'
            : 'Could not lock your device GPS right now. Please try again.'
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coords) {
      setGeoError('Click "Detect My Device GPS" first to capture your current coordinates.');
      return;
    }
    if (!lookingFor.trim()) {
      setGeoError('Tell people briefly what you are looking for.');
      return;
    }
    setSaving(true);
    const saved = await onSave({
      lat: coords.lat,
      lng: coords.lng,
      accuracyMeters: coords.accuracyMeters,
      visibility,
      targetViewerUid: visibility === 'Individual' ? targetViewerUid || undefined : undefined,
      basicBio,
      lookingFor,
      inReturnFor,
    });
    setSaving(false);
    if (saved) {
      onFocusLocation(saved);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-label="Person Location Locator and Director"
    >
      <div
        className="w-full max-w-2xl ak-surface border border-[#C5A059] rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 ak-gold-container border-b border-[var(--ak-border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Crosshair className="w-5 h-5 text-[#96722D] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-cinzel font-bold text-base truncate">Person Location Locator &amp; Director</h2>
              <p className="text-[11px] opacity-80 truncate">
                Share your device GPS by scope, state what you seek &amp; offer, and get directions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close locator"
            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-2 px-4 pt-3 border-b border-[var(--ak-border)] pb-2.5 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setModalTab('locate')}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
              modalTab === 'locate' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
            }`}
          >
            Locate Myself on Map
          </button>
          <button
            type="button"
            onClick={() => setModalTab('nearby')}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer inline-flex items-center gap-1 ${
              modalTab === 'nearby' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" /> Visible People ({visibleLocations.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {modalTab === 'locate' ? (
            <form onSubmit={(e) => void handleSave(e)} className="space-y-4 text-xs">
              {/* GPS Lock */}
              <div className="p-3.5 rounded-xl border border-[#C5A059]/60 bg-[#C5A059]/10 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold">1. Capture Your Device GPS Location</div>
                    <p className="text-[11px] ak-text-muted">
                      Uses your device&apos;s live geolocation sensor. Updating replaces your previous pin.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={detectDeviceGps}
                    disabled={locating}
                    className="ak-gold-btn px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    {locating ? 'Detecting GPS...' : coords ? 'Refresh Device GPS' : 'Detect My Device GPS'}
                  </button>
                </div>
                {coords && (
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-emerald-700 font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
                    </span>
                    {coords.accuracyMeters !== undefined && <span>Accuracy: ±{coords.accuracyMeters}m</span>}
                  </div>
                )}
                {geoError && <p className="text-[11px] text-red-700 font-medium">{geoError}</p>}
              </div>

              {/* Visibility Scope */}
              <div className="space-y-2">
                <div className="font-bold">2. Who Can See Your Location?</div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(['Individual', 'District', 'City', 'Country', 'Global'] as PersonLocationVisibility[]).map(
                    (scope) => {
                      const active = visibility === scope;
                      const meta = VISIBILITY_META[scope];
                      return (
                        <button
                          key={scope}
                          type="button"
                          onClick={() => setVisibility(scope)}
                          className={`px-2.5 py-2 rounded-xl border text-center font-semibold cursor-pointer ${
                            active ? 'ak-gold-btn border-[#C5A059]' : 'border-[var(--ak-border)] hover:border-[#C5A059]'
                          }`}
                        >
                          <div className="text-xs">{meta.label}</div>
                        </button>
                      );
                    }
                  )}
                </div>
                <p className="text-[11px] ak-text-muted">
                  {VISIBILITY_META[visibility].desc}{' '}
                  {visibility === 'District' && `(${currentUser.district}, ${currentUser.city})`}
                  {visibility === 'City' && `(${currentUser.city}, ${currentUser.country})`}
                  {visibility === 'Country' && `(${currentUser.country})`}
                  {visibility === 'Individual' &&
                    ' Individual coordinates are isolated in Firestore so other members cannot read them.'}
                </p>

                {visibility === 'Individual' && (
                  <div className="pt-1">
                    <label className="block font-semibold mb-1">
                      Specific Individual Viewer (optional — leave blank for Only You)
                    </label>
                    <select
                      value={targetViewerUid}
                      onChange={(e) => setTargetViewerUid(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-[#1A1610]"
                    >
                      <option value="">Only Me (Private Bookmark on Map)</option>
                      {selectableMembers.map((u) => (
                        <option key={u.uid} value={u.uid}>
                          {u.displayName} ({u.uin}) — {u.city}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Profile Basic Info, Looking For, In Return Of */}
              <div className="space-y-3">
                <div className="font-bold">3. Popup Details Shown on Your Pin</div>
                <label className="block space-y-1">
                  <span className="font-semibold">Basic Profile Info</span>
                  <textarea
                    rows={2}
                    value={basicBio}
                    onChange={(e) => setBasicBio(e.target.value)}
                    placeholder="Short intro, profession, skills, or role..."
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent focus:outline-none focus:border-[#C5A059]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">What You&apos;re Looking For *</span>
                  <textarea
                    rows={2}
                    required
                    value={lookingFor}
                    onChange={(e) => setLookingFor(e.target.value)}
                    placeholder="e.g. A local mechanic, co-founder, study partner, housing room, or mentor..."
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent focus:outline-none focus:border-[#C5A059]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold">In Return Of What *</span>
                  <textarea
                    rows={2}
                    required
                    value={inReturnFor}
                    onChange={(e) => setInReturnFor(e.target.value)}
                    placeholder="e.g. 50 Karam, software help, language exchange, rides, or mutual collaboration..."
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent focus:outline-none focus:border-[#C5A059]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--ak-border)]">
                {existingOwnLocation ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await onRemove();
                      if (ok) onClose();
                    }}
                    className="px-3 py-2 rounded-lg border border-red-500/60 text-red-700 hover:bg-red-50 font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Stop Sharing Location
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-lg border border-[var(--ak-border)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="ak-gold-btn px-4 py-2 rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : existingOwnLocation ? 'Update My Pin' : 'Locate Me on Map'}
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-3 text-xs">
              {visibleLocations.length === 0 ? (
                <p className="text-center py-8 ak-text-muted">
                  No people are sharing their live location in your visible scope yet.
                </p>
              ) : (
                visibleLocations.map((loc) => {
                  const meta = VISIBILITY_META[loc.visibility] || VISIBILITY_META.Global;
                  const isSelf = loc.uid === currentUser.uid;
                  return (
                    <div key={loc.uid} className="p-3.5 rounded-xl border border-[var(--ak-border)] space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={resolveDisplayImageUrl(loc.avatarUrl) || ASSETS.certificateSeal}
                            alt={loc.displayName}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-[#C5A059] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-bold flex items-center gap-1 truncate">
                              <span>{loc.displayName}</span>
                              {isSelf && <span className="text-[10px] text-[#96722D]">(You)</span>}
                            </div>
                            <div className="text-[11px] ak-text-muted font-mono-num">
                              {loc.uin} · {loc.district}, {loc.city}, {loc.country}
                            </div>
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${meta.bgClass}`}>
                          {meta.label}
                        </span>
                      </div>
                      {loc.basicBio && <p className="opacity-85">{loc.basicBio}</p>}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="p-2 rounded-lg bg-[#C5A059]/10 border border-[#C5A059]/30">
                          <span className="font-bold text-[10px] uppercase text-[#96722D] block">Looking For</span>
                          {loc.lookingFor}
                        </div>
                        <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                          <span className="font-bold text-[10px] uppercase text-emerald-700 block">In Return Of</span>
                          {loc.inReturnFor}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onFocusLocation(loc);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-lg border border-[#C5A059] hover:bg-[#C5A059]/10 font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MapPin className="w-3 h-3" /> Show on Map
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onEnterProfile(loc.uid);
                          }}
                          className="px-2.5 py-1 rounded-lg ak-gold-btn font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserIcon className="w-3 h-3" /> Enter Profile
                        </button>
                        {!isSelf && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onGetDirections(loc);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Navigation className="w-3 h-3" /> Get Directions
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onAskDirectionMessage(loc);
                              }}
                              className="px-2.5 py-1 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <MessageCircle className="w-3 h-3" /> Ask for Direction
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
