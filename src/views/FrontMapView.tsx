import React, { useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  DoorOpen,
  Filter,
  LocateFixed,
  MapPin as MapPinIcon,
  Move,
  Navigation,
  Newspaper,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { SectionGuideButton } from '../components/SectionGuideButton';
import { AVAILABILITY_SCALE, ECONOMIC_CATEGORIES_22, MAP_PIN_COLORS, MASTERY_CATEGORIES_8 } from '../data/seedData';
import {
  computeAvailabilityMatch,
  parseThreeWords,
  resolveAreaLeaderForScope,
  VALID_SCOPE_WORDS,
} from '../lib/serviceMatcher';
import type {
  AreaScope,
  Association,
  GroupRoom,
  HealthGuide,
  InterestPost,
  LogisticsProvider,
  MapPin,
  MapPinKind,
  MarketplaceListing,
  NewsPost,
  PeaceLevel,
  PeaceRecord,
  PeaceSectionType,
  RecognitionRecord,
} from '../types/akrmna';
import { UserBadge } from '../components/UserBadge';
import {
  MediaAttachmentFields,
  MediaBlock,
  resolveDisplayImageUrl,
  resolveVideoEmbed,
  sanitizeHttpUrl,
} from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';
import { buildEditLogEntry, buildSnapshot } from '../lib/editHistory';
import {
  canUserViewPersonLocation,
  PersonDirectionsPanel,
  PersonDirectionsRenderer,
  PersonLocationMarker,
  PersonLocatorModal,
  type ActivePersonRoute,
  type RouteSummary,
  type RouteTravelMode,
} from '../components/PersonLocationLayer';
import type { PersonLocation } from '../types/akrmna';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

interface MarkerItemProps {
  pin: MapPin;
  isSelected: boolean;
  onSelect: (pin: MapPin) => void;
  onHover: (pin: MapPin | null) => void;
  onRePinStart: (pin: MapPin) => void;
  currentUid: string;
  isSignedIn: boolean;
  isAdmin: boolean;
  hasChildParticipation: boolean;
  onJumpSection: (pin: MapPin) => void;
  onEditPin: (pin: MapPin, nextMedia: NonNullable<MapPin['media']>, summary: string, nextTitle?: string) => void;
  onDeletePin: (pin: MapPin) => void;
  onReportPin: (pin: MapPin, reason: string) => void;
  onRespondEmergency: (pin: MapPin) => void;
  emergencyEligibility?: { eligible: boolean; roleLabel: string; reason: string };
  linkedRecognition?: RecognitionRecord;
  eligibleVerifiers: { uid: string; label: string }[];
  onLogWorkHours: (pin: MapPin, hours: number, note: string, date: string) => void;
  onOpenCompleteWork: (pin: MapPin) => void;
  onVoteRecognition: (recId: string, decision: 'confirm' | 'deny') => void;
  onTagVerifierLater: (recId: string, verifierUids: string[]) => void;
  onClaimKaram: (recId: string) => void;
}

const MapCameraController: React.FC<{
  focusCoords: { lat: number; lng: number; nonce: number } | null;
}> = ({ focusCoords }) => {
  const map = useMap();
  useEffect(() => {
    if (!map || !focusCoords) return;
    map.panTo({ lat: focusCoords.lat, lng: focusCoords.lng });
    map.setZoom(15);
  }, [map, focusCoords]);
  return null;
};

const PinMarkerItem: React.FC<MarkerItemProps> = ({
  pin,
  isSelected,
  onSelect,
  onHover,
  onRePinStart,
  currentUid,
  isSignedIn,
  isAdmin,
  hasChildParticipation,
  onJumpSection,
  onEditPin,
  onDeletePin,
  onReportPin,
  onRespondEmergency,
  emergencyEligibility,
  linkedRecognition,
  eligibleVerifiers,
  onLogWorkHours,
  onOpenCompleteWork,
  onVoteRecognition,
  onTagVerifierLater,
  onClaimKaram,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [logHoursVal, setLogHoursVal] = useState(1);
  const [logHoursNote, setLogHoursNote] = useState('');
  const [logHoursDate, setLogHoursDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [lateTagUid, setLateTagUid] = useState('');

  const colorMeta = MAP_PIN_COLORS[pin.kind] || { color: '#C5A059', label: pin.kind };
  const isActiveEmergency = pin.kind === 'emergency' && pin.emergencyStatus !== 'responded';
  const workPayload = pin.kind === 'service' ? pin.payload : undefined;
  const isActiveOnlineWork = Boolean(workPayload && workPayload.workStatus === 'ActiveOnline');

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: pin.lat, lng: pin.lng }}
        onClick={() => onSelect(pin)}
        title={pin.title}
      >
        <div
          onMouseEnter={() => onHover(pin)}
          onMouseLeave={() => onHover(null)}
          className="relative cursor-pointer transition-transform hover:scale-110"
        >
          {(isActiveEmergency || isActiveOnlineWork) && (
            <span
              className={`pointer-events-none absolute -inset-2 rounded-full animate-ping ${
                isActiveEmergency ? 'bg-red-600/45' : 'bg-emerald-500/40'
              }`}
            />
          )}
          <Pin
            background={colorMeta.color}
            borderColor={isActiveEmergency ? '#FEF2F2' : isActiveOnlineWork ? '#10B981' : '#1A1610'}
            glyphColor="#FFFFFF"
            scale={isSelected || isActiveEmergency || isActiveOnlineWork ? 1.2 : 1.0}
          />
        </div>
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={340} onCloseClick={() => onSelect(pin)}>
          <div className="p-1 text-neutral-900 space-y-2 max-w-[310px]">
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-bold uppercase tracking-wide"
                style={{ color: colorMeta.color }}
              >
                {isActiveEmergency
                  ? 'ACTIVE EMERGENCY SOS'
                  : isActiveOnlineWork
                    ? 'ACTIVE ONLINE WORK'
                    : workPayload?.workStatus === 'Completed'
                      ? 'COMPLETED WORK'
                      : colorMeta.label}
              </span>
              <span className="text-[11px] font-mono-num text-neutral-500">{pin.scope}</span>
            </div>
            <h4 className="font-semibold text-sm leading-snug">{pin.title}</h4>
            <p className="text-xs text-neutral-600">{pin.description}</p>
            <MediaBlock media={pin.media} />

            {/* Active Online Work Daily Hour Log & Beneficiary Completion */}
            {workPayload && (
              <div className="p-2 rounded-lg border border-amber-300 bg-amber-50/90 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-1 font-semibold text-neutral-800">
                  <span>{isActiveOnlineWork ? '● Online Working Now' : '✓ Work Completed'}</span>
                  <span className="font-mono-num text-[#96722D]">
                    {workPayload.totalLoggedHours ?? (workPayload.dailyHourLogs || []).reduce((s, h) => s + Number(h.hours || 0), 0)}h → {workPayload.computedKaram ?? Number(((((workPayload.dailyHourLogs || []).reduce((s, h) => s + Number(h.hours || 0), 0)) * (workPayload.appreciationScore || 5)) / Math.max(1, workPayload.availabilityScore || 3)).toFixed(2))} K
                  </span>
                </div>
                <p className="text-neutral-700">
                  <strong>Working on:</strong> {workPayload.workFocus}
                </p>
                <p className="font-mono-num text-[10px] text-neutral-600">
                  Appreciation {workPayload.appreciationScore}/10 ÷ Availability {workPayload.availabilityScore}/10
                </p>
                {(workPayload.dailyHourLogs || []).length > 0 && (
                  <div className="max-h-20 overflow-y-auto space-y-0.5 pt-1 border-t border-amber-200">
                    {(workPayload.dailyHourLogs || []).slice(0, 4).map((hl) => (
                      <div key={hl.id} className="flex justify-between gap-2 text-[10px] text-neutral-700">
                        <span className="truncate">
                          {hl.date}: {hl.note || 'Work session'}
                        </span>
                        <span className="font-mono-num font-bold shrink-0">{hl.hours}h</span>
                      </div>
                    ))}
                  </div>
                )}
                {isActiveOnlineWork && pin.ownerUid === currentUid && (
                  <div className="pt-1.5 border-t border-amber-200 space-y-1.5">
                    <div className="grid grid-cols-3 gap-1">
                      <input
                        type="date"
                        value={logHoursDate}
                        onChange={(e) => setLogHoursDate(e.target.value)}
                        className="col-span-2 px-1.5 py-1 rounded border border-amber-300 bg-white text-[10px]"
                      />
                      <input
                        type="number"
                        min={0.25}
                        max={12}
                        step={0.25}
                        value={logHoursVal}
                        onChange={(e) => setLogHoursVal(Number(e.target.value))}
                        placeholder="Hrs"
                        className="px-1.5 py-1 rounded border border-amber-300 bg-white text-[10px] font-mono-num"
                      />
                    </div>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={logHoursNote}
                        onChange={(e) => setLogHoursNote(e.target.value)}
                        placeholder="What did you accomplish?"
                        className="flex-1 min-w-0 px-1.5 py-1 rounded border border-amber-300 bg-white text-[10px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onLogWorkHours(pin, logHoursVal, logHoursNote, logHoursDate);
                          setLogHoursNote('');
                        }}
                        className="px-2 py-1 rounded bg-[#B89246] text-white font-semibold text-[10px] cursor-pointer shrink-0"
                      >
                        + Log Hr
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenCompleteWork(pin)}
                      className="w-full py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Finish Job &amp; Tag Beneficiaries
                    </button>
                  </div>
                )}

                {linkedRecognition && (
                  <div className="pt-1.5 border-t border-amber-200 space-y-1.5">
                    <div className="flex items-center justify-between gap-1 text-[10px] font-semibold">
                      <span>
                        Status:{' '}
                        {linkedRecognition.confirmationStatus === 'Pending Confirmation'
                          ? 'Unverified (Pending Tag)'
                          : linkedRecognition.confirmationStatus}
                      </span>
                      <span className="font-mono-num">
                        {linkedRecognition.confirmedByUids?.length || 0}✓ / {linkedRecognition.deniedByUids?.length || 0}✗
                      </span>
                    </div>
                    {pin.ownerUid === currentUid &&
                      !linkedRecognition.noConfirmationNeeded &&
                      linkedRecognition.confirmationStatus === 'Pending Confirmation' &&
                      (linkedRecognition.confirmedByUids?.length || 0) === 0 &&
                      (linkedRecognition.deniedByUids?.length || 0) === 0 && (
                        <div className="p-1.5 rounded bg-white border border-amber-300 space-y-1">
                          {(linkedRecognition.taggedConfirmationIds?.length || 0) === 0 && (
                            <p className="text-[10px] text-amber-800 font-semibold">
                              Saved in Unverified Karam — tag beneficiary when they are on the platform:
                            </p>
                          )}
                          {eligibleVerifiers.length === 0 ? (
                            <p className="text-[10px] text-neutral-500">
                              No other platform members available to tag yet.
                            </p>
                          ) : (
                            <div className="flex gap-1">
                              <select
                                value={lateTagUid || eligibleVerifiers[0]?.uid || ''}
                                onChange={(e) => setLateTagUid(e.target.value)}
                                className="flex-1 min-w-0 px-1.5 py-1 rounded border border-amber-300 text-[10px] bg-white text-neutral-900"
                              >
                                {eligibleVerifiers.map((ev) => (
                                  <option key={ev.uid} value={ev.uid}>
                                    {ev.label}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  const targetUid = lateTagUid || eligibleVerifiers[0]?.uid;
                                  if (targetUid) onTagVerifierLater(linkedRecognition.id, [targetUid]);
                                }}
                                className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px] cursor-pointer shrink-0"
                              >
                                Tag Later
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    {isSignedIn &&
                      linkedRecognition.confirmationStatus === 'Pending Confirmation' &&
                      linkedRecognition.taggedConfirmationIds?.includes(currentUid) &&
                      linkedRecognition.fromUid !== currentUid && (
                        <div className="flex gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => onVoteRecognition(linkedRecognition.id, 'confirm')}
                            className="flex-1 py-1 rounded bg-emerald-600 text-white font-bold text-[10px] cursor-pointer"
                          >
                            Confirm Work
                          </button>
                          <button
                            type="button"
                            onClick={() => onVoteRecognition(linkedRecognition.id, 'deny')}
                            className="flex-1 py-1 rounded border border-red-500 text-red-600 font-bold text-[10px] cursor-pointer"
                          >
                            Deny Work
                          </button>
                        </div>
                      )}
                    {pin.ownerUid === currentUid &&
                      linkedRecognition.confirmationStatus === 'Authenticated' &&
                      !linkedRecognition.recipientCredited && (
                        <div>
                          <button
                            type="button"
                            onClick={() => onClaimKaram(linkedRecognition.id)}
                            className="w-full py-1 rounded bg-emerald-600 text-white font-bold text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <ShieldCheck className="w-3 h-3" /> Claim +{linkedRecognition.karamGenerated} K
                          </button>
                        </div>
                      )}
                  </div>
                )}
              </div>
            )}

            <div className="pt-1 border-t border-neutral-200 flex items-center justify-between gap-2">
              <UserBadge uid={pin.ownerUid} name={pin.ownerName} uin={pin.ownerUin} avatarUrl={pin.ownerAvatar} compact />
              {typeof pin.priceKaram === 'number' && pin.priceKaram > 0 && (
                <span className="text-xs font-mono-num font-bold text-[#96722D]">
                  {pin.priceKaram} Karam
                </span>
              )}
            </div>
            <div className="text-[11px] text-neutral-500">
              {pin.district}, {pin.city}, {pin.country} · {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}
            </div>
            {isActiveEmergency && (
              <div className="space-y-1.5 pt-1">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={emergencyEligibility ? !emergencyEligibility.eligible : false}
                    onClick={() => onRespondEmergency(pin)}
                    title={emergencyEligibility?.reason}
                    className={`flex-1 px-2.5 py-1.5 rounded text-xs font-bold inline-flex items-center justify-center gap-1 ${
                      emergencyEligibility && !emergencyEligibility.eligible
                        ? 'bg-neutral-300 text-neutral-600 cursor-not-allowed'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Has Been Responded
                  </button>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded text-xs font-semibold bg-red-600 hover:bg-red-700 text-white inline-flex items-center gap-1"
                  >
                    <Navigation className="w-3 h-3" /> Route
                  </a>
                </div>
                {emergencyEligibility && (
                  <p className={`text-[11px] leading-snug ${emergencyEligibility.eligible ? 'text-emerald-700 font-medium' : 'text-red-700'}`}>
                    {emergencyEligibility.eligible
                      ? `Authorized responder (${emergencyEligibility.roleLabel})`
                      : emergencyEligibility.reason}
                  </p>
                )}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onJumpSection(pin)}
                className="px-2.5 py-1 rounded text-xs font-semibold bg-[#B89246] text-white cursor-pointer"
              >
                {pin.kind === 'physical_room' || pin.kind === 'online_room'
                  ? 'Open Room'
                  : pin.kind === 'news' || pin.kind === 'emergency'
                  ? 'Open News'
                  : workPayload
                  ? 'Open Bank Feed'
                  : 'Open Section'}
              </button>
              {pin.ownerUid === currentUid && (
                <button
                  type="button"
                  onClick={() => onRePinStart(pin)}
                  className="px-2.5 py-1 rounded text-xs font-semibold border border-neutral-400 text-neutral-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Move className="w-3 h-3" /> Re-pin
                </button>
              )}
            </div>
            <div className="pt-1 border-t border-neutral-200">
              <ParticipationControls
                compact
                shareSection="map"
                shareItemId={pin.id}
                shareTitle={pin.title}
                shareSummary={pin.description}
                isOwner={pin.ownerUid === currentUid}
                isAdmin={isAdmin}
                hasChildParticipation={hasChildParticipation}
                editLog={pin.editLog}
                initialTitle={pin.title}
                initialMedia={pin.media || { text: pin.description }}
                onSaveEdit={(nextMedia, summary, nextTitle) => onEditPin(pin, nextMedia, summary, nextTitle)}
                onDelete={() => onDeletePin(pin)}
                onReport={(reason) => onReportPin(pin, reason)}
              />
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const FrontMapView: React.FC = () => {
  const {
    theme,
    mapPins,
    setMapPins,
    addOrUpdateMapPin,
    newsPosts,
    setNewsPosts,
    users,
    adminConfig,
    currentUser,
    isSignedIn,
    isAdminUser,
    requireAuth,
    submitReport,
    globalSearch,
    setActiveSection,
    openNewsById,
    rooms,
    setRooms,
    openRoomById,
    marketplaceListings,
    setMarketplaceListings,
    associations,
    setAssociations,
    peaceRecords,
    setPeaceRecords,
    openPeaceSection,
    interestPosts,
    setInterestPosts,
    logisticsProviders,
    setLogisticsProviders,
    healthGuides,
    setHealthGuides,
    doctorProfiles,
    activeSosPinId,
    sosFocusCoords,
    triggerEmergencySos,
    respondToEmergencyPin,
    getEmergencyResponderEligibility,
    recognitions,
    peaceCandidates,
    logActiveWorkHours,
    completeActiveWorkAndTagBeneficiaries,
    voteServiceRecognition,
    tagVerifierLater,
    claimVerifiedKaram,
    syncRecordToFirestore,
    deleteRecordFromFirestore,
    showToast,
    personLocations,
    savePersonLocation,
    removePersonLocation,
    openProfileModal,
    openPrivateChat,
  } = useAkrmna();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showMoreFilters, setShowMoreFilters] = useState(true);
  const [kindFilter, setKindFilter] = useState<string>('news_emergency_rooms');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [scopeFilter, setScopeFilter] = useState<string>('all');
  const [personFilter, setPersonFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const [selectedPin, setSelectedPin] = useState<MapPin | null>(null);
  const [hoveredPin, setHoveredPin] = useState<MapPin | null>(null);
  const [repinTarget, setRepinTarget] = useState<MapPin | null>(null);

  // Person Location Locator & Director state
  const [locatorOpen, setLocatorOpen] = useState(false);
  const [showPersonLocations, setShowPersonLocations] = useState(true);
  const [selectedPersonUid, setSelectedPersonUid] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<ActivePersonRoute | null>(null);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [personFocusCoords, setPersonFocusCoords] = useState<{ lat: number; lng: number; nonce: number } | null>(null);

  const visiblePersonLocations = useMemo(
    () => personLocations.filter((loc) => canUserViewPersonLocation(loc, currentUser, isAdminUser)),
    [personLocations, currentUser, isAdminUser]
  );

  const ownPersonLocation = useMemo(
    () => personLocations.find((loc) => loc.uid === currentUser.uid) || null,
    [personLocations, currentUser.uid]
  );

  const latestUserLookingFor = useMemo(
    () => interestPosts.find((p) => p.ownerUid === currentUser.uid)?.lookingFor || '',
    [interestPosts, currentUser.uid]
  );

  const handleOpenLocator = () => {
    if (!requireAuth('locate yourself and share your GPS location on the map')) return;
    setLocatorOpen(true);
  };

  const handleFocusPersonLocation = (loc: PersonLocation) => {
    setShowPersonLocations(true);
    setSelectedPin(null);
    setSelectedPersonUid(loc.uid);
    setPersonFocusCoords({ lat: loc.lat, lng: loc.lng, nonce: Date.now() });
  };

  const handleStartDirections = (loc: PersonLocation) => {
    setSelectedPersonUid(null);
    setRouteSummary(null);
    if (!navigator.geolocation) {
      setActiveRoute({ target: loc, origin: null, mode: 'DRIVING' });
      showToast('Device GPS is unavailable; showing target coordinates.', 'info');
      return;
    }
    showToast(`Detecting your GPS to route to ${loc.displayName}...`, 'info');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setActiveRoute({
          target: loc,
          origin: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          mode: 'DRIVING',
        });
      },
      () => {
        setActiveRoute({ target: loc, origin: null, mode: 'DRIVING' });
        showToast('Location access denied — showing target coordinates and DM option.', 'info');
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
    );
  };

  const handleAskDirectionMessage = (loc: PersonLocation) => {
    if (!requireAuth('send a direct message to ask for directions')) return;
    openPrivateChat(loc.uid);
  };

  const handleCopyPersonCoords = (lat: number, lng: number) => {
    const text = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    navigator.clipboard?.writeText(text).then(
      () => showToast(`Copied coordinates: ${text}`, 'success'),
      () => showToast(`Coordinates: ${text}`, 'info')
    );
  };

  // Active Work Completion & Beneficiary Tagging Modal
  const [completeWorkPinId, setCompleteWorkPinId] = useState<string | null>(null);
  const [selectedBeneficiaryUids, setSelectedBeneficiaryUids] = useState<string[]>([]);
  const [completeAppreciation, setCompleteAppreciation] = useState(6);
  const [completeAvailability, setCompleteAvailability] = useState(3);
  const [completeNote, setCompleteNote] = useState('');

  const todayDateInput = new Date().toISOString().slice(0, 10);
  const defaultRoomEndDateInput = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
  const toEndOfDayIso = (dateStr: string) => new Date(`${dateStr}T23:59:59.999Z`).toISOString();

  // Unified Platform Activity Map Dialog state
  const [createCoords, setCreateCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [pinDialogMode, setPinDialogMode] = useState<'create' | 'existing'>('create');
  const [existingEntityKey, setExistingEntityKey] = useState<string>('');
  const [newPinForm, setNewPinForm] = useState({
    kind: 'news' as MapPinKind,
    category: ECONOMIC_CATEGORIES_22[0].name,
    roomCategory: MASTERY_CATEGORIES_8[0].name,
    title: '',
    description: '',
    scope: 'City' as AreaScope,
    priceKaram: 0,
    durationDays: 365,
    videoUrl: '',
    imageUrl: '',
    documentUrl: '',
    linkUrl: '',
    // Active Online Work fields (for kind === 'service')
    pinAsActiveWork: false,
    workAction: 'Care',
    workAllPeopleServe: false,
    workFocus: '',
    workAppreciation: 6,
    workAvailability: 3,
    initialWorkHours: 1,
    // Room fields aligned with ScheduleMasteryView
    roomScopeType: 'Public' as GroupRoom['roomScopeType'],
    roomAssociationId: '',
    roomEndDate: defaultRoomEndDateInput,
    roomVisibility: 'public' as 'public' | 'private',
    roomModeratedSpeakers: true,
    roomAllowRecording: false,
    // Section-specific wired activity fields
    emergencyTarget: 'self' as 'self' | 'other',
    marketSide: 'Supply' as 'Supply' | 'Demand',
    paymentModel: 'OneTime' as 'OneTime' | 'Installments' | 'Subscription',
    jobQualification: '',
    assocCategory: 'Work' as Association['entityCategory'],
    peaceLevel: 'City' as PeaceLevel,
    peaceSection: 'Court' as PeaceSectionType,
    peaceDepartment: 'Govern' as 'Govern' | 'Educate' | 'Work' | 'Social',
    interestCategory: 'Business' as InterestPost['interestCategory'],
    interestScope: 'City' as InterestPost['scope'],
    interestIAm: '',
    interestObligation: '',
    interestPaymentType: 'Free' as InterestPost['paymentType'],
    logisticsItems: 'Parcels, Food, Electronics',
    healthSymptoms: '',
    healthStepText: '',
  });

  const SECTION_DIALOG_META: Record<MapPinKind, { sectionName: string; hint: string }> = {
    news: { sectionName: 'News Feed', hint: 'Matches the Publish News dialog — posts directly to the ranked News Feed and map.' },
    emergency: { sectionName: 'News Feed · Emergency Alert', hint: 'Matches the Emergency Report dialog — triggers an active SOS pin and ranked alert.' },
    physical_room: { sectionName: 'Rooms & Mastery', hint: 'Matches the Create Group Room dialog — includes end date, privacy, recording, and speaker moderation.' },
    online_room: { sectionName: 'Rooms & Mastery', hint: 'Matches the Create Group Room dialog — includes end date, privacy, recording, and speaker moderation.' },
    service: { sectionName: 'Marketplace / Active Work', hint: 'Matches Marketplace Supply/Demand or pins an Active Online Work session linked to Akrmna Bank.' },
    product: { sectionName: 'Marketplace', hint: 'Matches the Create Listing dialog (Product Supply / Demand).' },
    job: { sectionName: 'Marketplace · Jobs', hint: 'Matches the Create Listing dialog (Job Offer / Demand).' },
    entity: { sectionName: 'Associations', hint: 'Matches the Launch & Pin Entity dialog — creates a governed Association Entity.' },
    court: { sectionName: 'The Peace', hint: 'Matches the Create Proposal in The Peace dialog — uses official Peace sections and jurisdictions.' },
    interest: { sectionName: 'Networking', hint: 'Matches the Create Interest Post dialog (I am / Looking For / Terms).' },
    logistics: { sectionName: 'Marketplace · Logistics', hint: 'Matches the Register Logistics Provider dialog (Courier Fee & Item Types).' },
    health: { sectionName: 'Healthcare', hint: 'Matches the Certified Doctor Treatment Guide dialog (doctors only for new guides).' },
  };

  const usesEconomicCategory = (kind: MapPinKind) =>
    kind === 'news' ||
    kind === 'emergency' ||
    (kind === 'service' && !newPinForm.pinAsActiveWork) ||
    kind === 'product' ||
    kind === 'job' ||
    kind === 'logistics';

  const usesKaramPrice = (kind: MapPinKind) =>
    (kind === 'service' && !newPinForm.pinAsActiveWork) ||
    kind === 'product' ||
    kind === 'job' ||
    kind === 'logistics' ||
    (kind === 'interest' && newPinForm.interestPaymentType !== 'Free');

  const usesGenericAreaScope = (kind: MapPinKind) =>
    kind === 'news' ||
    kind === 'emergency' ||
    kind === 'physical_room' ||
    kind === 'online_room' ||
    (kind === 'service' && !newPinForm.pinAsActiveWork) ||
    kind === 'product' ||
    kind === 'job' ||
    kind === 'logistics';

  const usesCustomDuration = (kind: MapPinKind) =>
    kind !== 'physical_room' && kind !== 'online_room';

  const activeWork3Words = useMemo(() => {
    const cleanAction = (newPinForm.workAction || '').trim().split(/\s+/)[0] || '';
    return cleanAction
      ? `${newPinForm.scope} ${newPinForm.category} ${cleanAction}`
      : `${newPinForm.scope} ${newPinForm.category}`;
  }, [newPinForm.scope, newPinForm.category, newPinForm.workAction]);

  const activeWorkAvailMatch = useMemo(
    () =>
      computeAvailabilityMatch({
        serviceWordsRaw: activeWork3Words,
        areaScope: newPinForm.scope,
        location: {
          country: currentUser.country,
          city: currentUser.city,
          district: currentUser.district,
          house: currentUser.familyGroup,
        },
        allPeopleServe: newPinForm.workAllPeopleServe,
        users,
        marketplaceListings,
        associations,
        doctorProfiles,
        mapPins,
        recognitions,
        rooms,
      }),
    [
      activeWork3Words,
      newPinForm.scope,
      newPinForm.workAllPeopleServe,
      currentUser.country,
      currentUser.city,
      currentUser.district,
      currentUser.familyGroup,
      users,
      marketplaceListings,
      associations,
      doctorProfiles,
      mapPins,
      recognitions,
      rooms,
    ]
  );

  useEffect(() => {
    if (newPinForm.kind === 'service' && newPinForm.pinAsActiveWork) {
      setNewPinForm((f) =>
        f.workAvailability === activeWorkAvailMatch.computedScore
          ? f
          : { ...f, workAvailability: activeWorkAvailMatch.computedScore }
      );
    }
  }, [newPinForm.kind, newPinForm.pinAsActiveWork, activeWorkAvailMatch.computedScore]);

  // Auto-select newly pinned SOS marker on map without showing any global overlay card
  useEffect(() => {
    if (!activeSosPinId) return;
    const sosPin = mapPins.find(
      (p) => p.id === activeSosPinId && p.kind === 'emergency' && p.emergencyStatus !== 'responded'
    );
    if (sosPin) {
      if (kindFilter !== 'news_emergency_rooms' && kindFilter !== 'emergency' && kindFilter !== 'all') {
        setKindFilter('news_emergency_rooms');
      }
      setSelectedPin(sosPin);
    }
  }, [activeSosPinId, sosFocusCoords]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredPins = useMemo(() => {
    const now = Date.now();
    return mapPins.filter((pin) => {
      if (new Date(pin.expiresAt).getTime() < now) return false;
      if (pin.kind === 'emergency' && pin.emergencyStatus === 'responded') return false;
      if (kindFilter === 'news_emergency_rooms') {
        if (
          !globalSearch.trim() &&
          pin.kind !== 'news' &&
          pin.kind !== 'emergency' &&
          pin.kind !== 'physical_room' &&
          pin.kind !== 'online_room'
        ) {
          return false;
        }
      } else if (kindFilter === 'rooms') {
        if (pin.kind !== 'physical_room' && pin.kind !== 'online_room') return false;
      } else if (kindFilter !== 'all' && pin.kind !== kindFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && pin.category !== categoryFilter) return false;
      if (scopeFilter !== 'all' && pin.scope !== scopeFilter) return false;
      if (personFilter !== 'all' && pin.ownerUid !== personFilter) return false;

      if (globalSearch.trim()) {
        const q = globalSearch.toLowerCase();
        const hay = `${pin.title} ${pin.description} ${pin.category} ${pin.ownerName} ${pin.ownerUin} ${pin.city} ${pin.country} ${pin.district}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (dateFilter !== 'all') {
        const createdMs = new Date(pin.createdAt).getTime();
        const diffDays = (now - createdMs) / (1000 * 60 * 60 * 24);
        if (dateFilter === 'today' && diffDays > 1) return false;
        if (dateFilter === 'week' && diffDays > 7) return false;
        if (dateFilter === 'month' && diffDays > 30) return false;
        if (dateFilter === 'custom') {
          if (customFrom && createdMs < new Date(customFrom).getTime()) return false;
          if (customTo && createdMs > new Date(customTo).getTime() + 86400000) return false;
        }
      }

      return true;
    });
  }, [mapPins, kindFilter, categoryFilter, scopeFilter, personFilter, globalSearch, dateFilter, customFrom, customTo]);

  const isVerifiedDoctor = useMemo(
    () =>
      isAdminUser ||
      currentUser.roles.includes('doctor') ||
      doctorProfiles.some((d) => d.doctorUid === currentUser.uid),
    [isAdminUser, currentUser.roles, currentUser.uid, doctorProfiles]
  );

  // Unified catalog of existing platform activities that can be pinned directly onto the map
  const existingActivitiesForKind = useMemo(() => {
    const k = newPinForm.kind;
    if (k === 'news' || k === 'emergency') {
      return newsPosts
        .filter((n) => (k === 'emergency' ? Boolean(n.isEmergency) : !n.isEmergency))
        .map((n) => ({
          id: n.id,
          kind: k,
          title: n.title,
          subtitle: `${n.ownerName} (${n.ownerUin}) · ${n.city}`,
          description: n.text,
          category: n.category || 'Government',
          scope: n.scope,
          priceKaram: 0,
          media: n.media,
        }));
    }
    if (k === 'physical_room' || k === 'online_room') {
      const targetMode = k === 'physical_room' ? 'Physical' : 'Online';
      return rooms
        .filter((r) => r.mode === targetMode)
        .map((r) => ({
          id: r.id,
          kind: k,
          title: r.title,
          subtitle: `${r.leaderName} · ${r.mode} Room · ${r.city}`,
          description: `${r.mode} Akrmna Room led by ${r.leaderName} (${r.areaScope})`,
          category: r.category,
          scope: r.areaScope,
          priceKaram: 0,
          media: undefined,
        }));
    }
    if (k === 'service' || k === 'product' || k === 'job') {
      const prefix = k === 'product' ? 'Product' : k === 'job' ? 'Job' : 'Service';
      return marketplaceListings
        .filter((m) => m.listingType.startsWith(prefix))
        .map((m) => ({
          id: m.id,
          kind: k,
          title: m.title,
          subtitle: `${m.listingType} · ${m.ownerName} · ${m.priceKaram} Karam`,
          description: m.description,
          category: m.category,
          scope: m.scope,
          priceKaram: m.priceKaram,
          media: m.media,
        }));
    }
    if (k === 'entity') {
      return associations.map((a) => ({
        id: a.id,
        kind: k,
        title: a.name,
        subtitle: `${a.entityCategory} Association · Leader: ${a.leaderName}`,
        description: `${a.entityCategory} Association in ${a.district}, ${a.city} (${a.memberUids.length} members)`,
        category: 'Business',
        scope: 'City' as AreaScope,
        priceKaram: 0,
        media: undefined,
      }));
    }
    if (k === 'court') {
      return peaceRecords.map((p) => ({
        id: p.id,
        kind: k,
        title: p.title,
        subtitle: `${p.level} · ${p.sectionType} · ${p.ownerName}`,
        description: p.media?.text || p.steps[0]?.text || `${p.level} ${p.sectionType} record`,
        category: 'Government',
        scope: (p.level === 'Family' ? 'House' : p.level) as AreaScope,
        priceKaram: 0,
        media: p.media,
      }));
    }
    if (k === 'interest') {
      return interestPosts.map((ip) => ({
        id: ip.id,
        kind: k,
        title: `${ip.interestCategory}: ${ip.lookingFor}`,
        subtitle: `${ip.ownerName} · ${ip.paymentType}${ip.optionalPrice ? ` · ${ip.optionalPrice} K` : ''}`,
        description: `I am: ${ip.iAm}. Looking for: ${ip.lookingFor}.`,
        category: 'Social',
        scope: (ip.scope === 'Individual' ? 'District' : ip.scope) as AreaScope,
        priceKaram: ip.optionalPrice || 0,
        media: ip.media,
      }));
    }
    if (k === 'logistics') {
      return logisticsProviders.map((lp) => ({
        id: lp.id,
        kind: k,
        title: lp.providerName,
        subtitle: `${lp.scope} Logistics · ${lp.priceKaram} Karam · ${lp.itemTypes.join(', ')}`,
        description: `Handles ${lp.itemTypes.join(', ')} across ${lp.city}, ${lp.country}.`,
        category: 'Transportation',
        scope: lp.scope,
        priceKaram: lp.priceKaram,
        media: lp.media,
      }));
    }
    // health
    return [
      ...healthGuides.map((hg) => ({
        id: hg.id,
        kind: 'health' as MapPinKind,
        title: `Treatment Guide: ${hg.conditionName}`,
        subtitle: `Dr. ${hg.doctorName} · ${hg.steps.length} steps`,
        description: hg.steps[0]?.text || `Verified treatment protocol for ${hg.conditionName}`,
        category: 'Health',
        scope: 'Global' as AreaScope,
        priceKaram: 0,
        media: hg.media,
      })),
      ...doctorProfiles.map((dp) => ({
        id: dp.id,
        kind: 'health' as MapPinKind,
        title: `Dr. ${dp.doctorName} (${dp.specialty})`,
        subtitle: `${dp.city}, ${dp.country} · ${dp.isGovtVerifiedFree ? 'Free Govt Verified' : `${dp.consultationPriceKaram} Karam`}`,
        description: `${dp.specialty} consultation slots: ${dp.availableSlots.join(', ')}`,
        category: 'Health',
        scope: 'City' as AreaScope,
        priceKaram: dp.isGovtVerifiedFree ? 0 : dp.consultationPriceKaram,
        media: undefined,
      })),
    ];
  }, [
    newPinForm.kind,
    newsPosts,
    rooms,
    marketplaceListings,
    associations,
    peaceRecords,
    interestPosts,
    logisticsProviders,
    healthGuides,
    doctorProfiles,
  ]);

  const handleJumpSection = (pin: MapPin) => {
    const { kind } = pin;
    if (pin.kind === 'service' && pin.payload) {
      setActiveSection('bank');
      return;
    }
    if (kind === 'news' || kind === 'emergency') {
      const matchedNews =
        newsPosts.find((n) => pin.linkedEntityId && n.id === pin.linkedEntityId) ||
        newsPosts.find((n) => n.pinId === pin.id) ||
        newsPosts.find((n) => n.title.trim().toLowerCase() === pin.title.trim().toLowerCase());
      openNewsById(matchedNews?.id);
    } else if (kind === 'physical_room' || kind === 'online_room') {
      const strippedId = pin.id.replace(/^pin-room-/, '');
      const matchedRoom =
        rooms.find((r) => pin.linkedEntityId && r.id === pin.linkedEntityId) ||
        rooms.find((r) => r.id === strippedId) ||
        rooms.find((r) => r.title.trim().toLowerCase() === pin.title.trim().toLowerCase()) ||
        rooms.find(
          (r) =>
            typeof r.lat === 'number' &&
            typeof r.lng === 'number' &&
            Math.abs(r.lat - pin.lat) < 0.001 &&
            Math.abs(r.lng - pin.lng) < 0.001
        );
      openRoomById(matchedRoom?.id);
    } else if (kind === 'entity') {
      setActiveSection('associations');
    } else if (kind === 'court') {
      const matchedPeace =
        peaceRecords.find((p) => pin.linkedEntityId && p.id === pin.linkedEntityId) ||
        peaceRecords.find((p) => p.title.trim().toLowerCase() === pin.title.trim().toLowerCase());
      openPeaceSection({
        level: matchedPeace?.level || 'City',
        sectionType: matchedPeace?.sectionType || 'Court',
        recordId: matchedPeace?.id,
      });
    } else if (kind === 'interest') {
      setActiveSection('networking');
    } else if (kind === 'health') {
      setActiveSection('health');
    } else {
      setActiveSection('marketplace');
    }
  };

  const pinHasChildParticipation = (pin: MapPin): boolean => {
    if (pin.kind === 'news' || pin.kind === 'emergency') {
      const linkedPost = newsPosts.find(
        (n) => n.pinId === pin.id || (pin.linkedEntityId && n.id === pin.linkedEntityId)
      );
      if (!linkedPost) return false;
      return (
        linkedPost.comments.length > 0 ||
        linkedPost.votesFor.filter((u) => u !== linkedPost.ownerUid).length > 0 ||
        linkedPost.votesAgainst.length > 0
      );
    }
    return Boolean(pin.linkedEntityId);
  };

  const handleMapClickOrRightClick = (latLng: { lat: number; lng: number }, isRightClick: boolean) => {
    if (repinTarget) {
      if (!requireAuth('relocate a map pin')) {
        setRepinTarget(null);
        return;
      }
      const relocated: MapPin = { ...repinTarget, lat: latLng.lat, lng: latLng.lng };
      void addOrUpdateMapPin(relocated);
      setSelectedPin(relocated);
      setRepinTarget(null);
      showToast(`Relocated "${repinTarget.title}" to new coordinates.`, 'success');
      return;
    }
    if (isRightClick) {
      if (!requireAuth('pin an activity to the map')) return;
      setPinDialogMode('create');
      setExistingEntityKey('');
      setCreateCoords(latLng);
    }
  };

  const ensurePinVisibleOnFilter = (kind: MapPinKind) => {
    const inDefault = kind === 'news' || kind === 'emergency' || kind === 'physical_room' || kind === 'online_room';
    if (kindFilter === 'news_emergency_rooms' && !inDefault) {
      setKindFilter('all');
    } else if (kindFilter === 'rooms' && kind !== 'physical_room' && kind !== 'online_room') {
      setKindFilter('all');
    } else if (kindFilter !== 'all' && kindFilter !== 'news_emergency_rooms' && kindFilter !== 'rooms' && kindFilter !== kind) {
      setKindFilter('all');
    }
  };

  const handleCreatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createCoords) return;
    if (!requireAuth('publish or pin a platform activity')) return;
    const clampedDays = Math.min(365, Math.max(1, newPinForm.durationDays));
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + clampedDays * 86400000).toISOString();
    const ts = Date.now();
    const pinId = `pin-${ts}`;

    // Mode 1: Pin an existing platform activity directly to these map coordinates
    if (pinDialogMode === 'existing') {
      const picked = existingActivitiesForKind.find((item) => item.id === existingEntityKey) || existingActivitiesForKind[0];
      if (!picked) {
        showToast('No existing activity found for this section yet. Switch to "Create & Pin Activity".', 'error');
        return;
      }
      const linkedPin: MapPin = {
        id: pinId,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        ownerAvatar: currentUser.avatarUrl,
        kind: newPinForm.kind,
        category: picked.category || newPinForm.category,
        title: picked.title,
        description: picked.description || picked.subtitle,
        lat: createCoords.lat,
        lng: createCoords.lng,
        scope: picked.scope || newPinForm.scope,
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        priceKaram: picked.priceKaram || 0,
        media: picked.media || { text: picked.description },
        editLog: [],
        linkedEntityId: picked.id,
        emergencyStatus: newPinForm.kind === 'emergency' ? 'active' : undefined,
        expiresAt,
        createdAt: nowIso,
        isMock: false,
      };
      await addOrUpdateMapPin(linkedPin);
      ensurePinVisibleOnFilter(newPinForm.kind);
      setSelectedPin(linkedPin);
      setCreateCoords(null);
      setExistingEntityKey('');
      showToast(`Pinned "${picked.title}" directly to the Akrmna Map.`, 'success');
      return;
    }

    // Mode 2: Create BOTH the real platform activity record AND its linked MapPin
    const isActiveWorkService = newPinForm.kind === 'service' && newPinForm.pinAsActiveWork;
    const title = isActiveWorkService
      ? newPinForm.title.trim() || activeWork3Words
      : newPinForm.title.trim();
    const description = newPinForm.description.trim();
    if (!title || !description) {
      showToast('Enter a title and description for the activity.', 'error');
      return;
    }

    const kind = newPinForm.kind;
    if (kind === 'health' && !isVerifiedDoctor) {
      showToast('Only certified doctors can create new treatment guides. Switch to "Pin Existing" to pin a doctor or guide.', 'error');
      return;
    }

    const hasMedia = Boolean(
      newPinForm.videoUrl || newPinForm.imageUrl || newPinForm.documentUrl || newPinForm.linkUrl
    );
    const mediaAttachment = hasMedia
      ? {
          text: description,
          videoUrl: newPinForm.videoUrl || undefined,
          imageUrl: newPinForm.imageUrl || undefined,
          documentUrl: newPinForm.documentUrl || undefined,
          linkUrl: newPinForm.linkUrl || undefined,
        }
      : undefined;

    let linkedEntityId = '';
    let effectiveExpiresAt = expiresAt;
    let effectiveCategory = newPinForm.category;
    let effectiveScope: AreaScope = newPinForm.scope;
    const effectivePriceKaram = usesKaramPrice(kind) ? Number(newPinForm.priceKaram) || 0 : 0;

    if (kind === 'news' || kind === 'emergency') {
      linkedEntityId = `news-${ts}`;
      const newsItem: NewsPost = {
        id: linkedEntityId,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        ownerAvatar: currentUser.avatarUrl,
        title,
        text: description,
        category: newPinForm.category,
        scope: newPinForm.scope,
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        lat: createCoords.lat,
        lng: createCoords.lng,
        isEmergency: kind === 'emergency',
        emergencyStatus: kind === 'emergency' ? 'active' : undefined,
        emergencyTarget: kind === 'emergency' ? newPinForm.emergencyTarget : undefined,
        media: mediaAttachment,
        editLog: [],
        votesFor: [currentUser.uid],
        votesAgainst: [],
        comments: [],
        pinId,
        createdAt: nowIso,
        isMock: false,
      };
      setNewsPosts((prev) => [newsItem, ...prev]);
      void syncRecordToFirestore('news_post', newsItem.id, newsItem.title, newsItem, false, currentUser.uid);
    } else if (kind === 'physical_room' || kind === 'online_room') {
      if (!newPinForm.roomEndDate) {
        showToast('Please choose a room end date so the room does not stay open forever.', 'error');
        return;
      }
      if (newPinForm.roomEndDate < todayDateInput) {
        showToast('Room end date must be today or a future date.', 'error');
        return;
      }
      if (newPinForm.roomScopeType === 'Entity') {
        const leadsAssociation = associations.some((a) => a.leaderUid === currentUser.uid);
        if (!leadsAssociation) {
          showToast('Only an elected Association Leader can create an Entity Room.', 'error');
          return;
        }
      }
      const endDateIso = toEndOfDayIso(newPinForm.roomEndDate);
      const endDateMs = new Date(endDateIso).getTime();
      const retentionMs = newPinForm.roomAllowRecording ? endDateMs + 7 * 86400_000 : endDateMs;
      effectiveExpiresAt = endDateIso;
      effectiveCategory = newPinForm.roomCategory;

      linkedEntityId = `room-${ts}`;
      const roomItem: GroupRoom = {
        id: linkedEntityId,
        title,
        category: newPinForm.roomCategory,
        roomScopeType: newPinForm.roomScopeType,
        mode: (kind === 'physical_room' ? 'Physical' : 'Online') as 'Physical' | 'Online',
        areaScope: newPinForm.scope,
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        lat: createCoords.lat,
        lng: createCoords.lng,
        leaderUid: currentUser.uid,
        leaderUin: currentUser.uin,
        leaderName: currentUser.displayName,
        creatorUid: currentUser.uid,
        creatorName: currentUser.displayName,
        visibility: newPinForm.roomVisibility,
        invitedUids: [],
        invitedUsers: [],
        joinRequests: [],
        approvedMemberUids: [],
        moderatedSpeakers: newPinForm.roomModeratedSpeakers,
        allowedSpeakerUids: [],
        raisedHandUsers: [],
        endDate: endDateIso,
        isClosed: false,
        allowRecording: newPinForm.roomAllowRecording,
        retentionExpiresAt: new Date(retentionMs).toISOString(),
        retentionExpiresAtMs: retentionMs,
        associationId:
          newPinForm.roomScopeType === 'Entity'
            ? newPinForm.roomAssociationId || associations.find((a) => a.leaderUid === currentUser.uid)?.id
            : undefined,
        sessionActive: true,
        rewards: [],
        linkedListings: [],
        candidates: [
          {
            uid: currentUser.uid,
            uin: currentUser.uin,
            name: currentUser.displayName,
            role: 'Activity Leader',
            term: 'Month' as const,
            votes: [currentUser.uid],
          },
        ],
        activeAttendees: [],
        chatMessages: [],
        isMock: false,
      };
      setRooms((prev) => [roomItem, ...prev]);
      void syncRecordToFirestore('group_room', roomItem.id, roomItem.title, roomItem, false, currentUser.uid);
    } else if (kind === 'service' && newPinForm.pinAsActiveWork) {
      const parsed3 = parseThreeWords(activeWork3Words);
      if (!parsed3.isValid || !parsed3.hasValidScope || !parsed3.hasValidIndustry) {
        showToast(
          'Active Online Work requires a valid 3-word Job Name: <Scope> <Category> <1-Word Action>.',
          'error'
        );
        return;
      }
      const focusText = newPinForm.workFocus.trim();
      if (!focusText) {
        showToast('Describe what you are working on specifically for your Active Online Work pin.', 'error');
        return;
      }
      const initHrs = Math.min(12, Math.max(0, Number(newPinForm.initialWorkHours || 0)));
      const appScore = Math.min(10, Math.max(1, Number(newPinForm.workAppreciation || 5)));
      const calcAvailScore = activeWorkAvailMatch.computedScore;
      const availScore = Math.min(10, Math.max(1, Number(newPinForm.workAvailability || calcAvailScore)));
      const initKaram = Number(((initHrs * appScore) / availScore).toFixed(2));
      const activeWorkPin: MapPin = {
        id: pinId,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        ownerAvatar: currentUser.avatarUrl,
        kind: 'service',
        category: newPinForm.category,
        title: parsed3.normalized,
        description,
        lat: createCoords.lat,
        lng: createCoords.lng,
        scope: newPinForm.scope,
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        priceKaram: initKaram,
        media: mediaAttachment || { text: description },
        editLog: [],
        payload: {
          workStatus: 'ActiveOnline',
          jobName: parsed3.normalized,
          serviceWords: parsed3.normalized,
          workFocus: focusText,
          appreciationScore: appScore,
          availabilityScore: availScore,
          calculatedAvailabilityScore: calcAvailScore,
          availabilityOverrideRequested: availScore !== calcAvailScore,
          dailyHourLogs:
            initHrs > 0
              ? [
                  {
                    id: `hr-${ts}`,
                    date: nowIso.slice(0, 10),
                    hours: initHrs,
                    note: focusText,
                    loggedAt: nowIso,
                  },
                ]
              : [],
          totalLoggedHours: initHrs,
          computedKaram: initKaram,
        },
        expiresAt,
        createdAt: nowIso,
        isMock: false,
      };
      await addOrUpdateMapPin(activeWorkPin);
      ensurePinVisibleOnFilter('service');
      setSelectedPin(activeWorkPin);
      setCreateCoords(null);
      setNewPinForm((f) => ({
        ...f,
        title: '',
        description: '',
        workFocus: '',
        workAction: 'Care',
        workAllPeopleServe: false,
        videoUrl: '',
        imageUrl: '',
        documentUrl: '',
        linkUrl: '',
      }));
      showToast(
        `Pinned Active Online Work "${title}"! Log hours daily & tag beneficiaries upon completion.`,
        'success'
      );
      return;
    } else if (kind === 'service' || kind === 'product' || kind === 'job') {
      linkedEntityId = `mkt-${ts}`;
      const listingType: MarketplaceListing['listingType'] =
        kind === 'product'
          ? newPinForm.marketSide === 'Demand'
            ? 'ProductDemand'
            : 'ProductSupply'
          : kind === 'job'
            ? newPinForm.marketSide === 'Demand'
              ? 'JobDemand'
              : 'JobOffer'
            : newPinForm.marketSide === 'Demand'
              ? 'ServiceDemand'
              : 'ServiceSupply';
      const item: MarketplaceListing = {
        id: linkedEntityId,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        listingType,
        category: newPinForm.category,
        title,
        description,
        scope: newPinForm.scope,
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        priceKaram: Number(newPinForm.priceKaram) || 0,
        paymentModel: newPinForm.paymentModel,
        media: mediaAttachment,
        jobMeta:
          kind === 'job'
            ? {
                qualification: newPinForm.jobQualification.trim() || undefined,
                courseLinks: [],
                hired: false,
                applicants: [],
              }
            : undefined,
        inspectionLog: [],
        editLog: [],
        dealsCount: 0,
        createdAt: nowIso,
        isMock: false,
      };
      setMarketplaceListings((prev) => [item, ...prev]);
      void syncRecordToFirestore('marketplace_listing', item.id, item.title, item, false, currentUser.uid);
    } else if (kind === 'entity') {
      linkedEntityId = `assoc-${ts}`;
      const assoc: Association = {
        id: linkedEntityId,
        name: title,
        entityCategory: newPinForm.assocCategory,
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        lat: createCoords.lat,
        lng: createCoords.lng,
        leaderUid: currentUser.uid,
        leaderUin: currentUser.uin,
        leaderName: currentUser.displayName,
        memberUids: [currentUser.uid],
        pendingRequestUids: [],
        leaderVotes: { [currentUser.uid]: currentUser.uid },
        areaScopes: [
          {
            scopeName: `${currentUser.district} Hub`,
            country: currentUser.country,
            city: currentUser.city,
            district: currentUser.district,
            scopeLeaderUid: currentUser.uid,
            scopeLeaderName: currentUser.displayName,
          },
        ],
        scopeChat: [],
        projects: [],
        totalIncomeKaram: 0,
        totalSpendingKaram: 0,
        isMock: false,
      };
      setAssociations((prev) => [assoc, ...prev]);
      void syncRecordToFirestore('association', assoc.id, assoc.name, assoc, false, currentUser.uid);
    } else if (kind === 'court') {
      effectiveCategory = 'Government';
      effectiveScope = (newPinForm.peaceLevel === 'Family' ? 'House' : newPinForm.peaceLevel) as AreaScope;
      linkedEntityId = `peace-${ts}`;
      const rec: PeaceRecord = {
        id: linkedEntityId,
        level: newPinForm.peaceLevel,
        sectionType: newPinForm.peaceSection,
        departmentCategory: newPinForm.peaceSection === 'Department' ? newPinForm.peaceDepartment : undefined,
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        familyGroup: newPinForm.peaceLevel === 'Family' ? currentUser.familyGroup : undefined,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        ownerNationality: currentUser.nationality,
        title,
        media: mediaAttachment || { text: description },
        steps: [
          {
            id: `pst-${ts}-1`,
            stepNumber: 1,
            title: 'Summary & Resolution Plan',
            text: description,
          },
        ],
        taggedMemberUins: [],
        votesFor: newPinForm.peaceSection === 'Advice' ? [] : [currentUser.uid],
        votesAgainst: [],
        addedToGoodAdviceBook: false,
        adviceStatus: newPinForm.peaceSection === 'Advice' ? 'Pending' : undefined,
        comments: [],
        editHistory: [],
        createdAt: nowIso,
        isMock: false,
      };
      setPeaceRecords((prev) => [rec, ...prev]);
      void syncRecordToFirestore('peace_record', rec.id, rec.title, rec, false, currentUser.uid);
    } else if (kind === 'interest') {
      effectiveCategory = 'Social';
      effectiveScope = (newPinForm.interestScope === 'Individual' ? 'District' : newPinForm.interestScope) as AreaScope;
      linkedEntityId = `int-${ts}`;
      const post: InterestPost = {
        id: linkedEntityId,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        ownerAvatar: currentUser.avatarUrl,
        interestCategory: newPinForm.interestCategory,
        iAm: newPinForm.interestIAm.trim() || `${currentUser.displayName} (${currentUser.city})`,
        lookingFor: title,
        scope: newPinForm.interestScope,
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        paymentType: newPinForm.interestPaymentType,
        optionalPrice: newPinForm.interestPaymentType === 'Free' ? 0 : Number(newPinForm.priceKaram) || 0,
        obligation: newPinForm.interestObligation.trim() || description,
        media: mediaAttachment,
        editLog: [],
        createdAt: nowIso,
        isMock: false,
      };
      setInterestPosts((prev) => [post, ...prev]);
      void syncRecordToFirestore('interest_post', post.id, post.lookingFor, post, false, currentUser.uid);
    } else if (kind === 'logistics') {
      linkedEntityId = `log-${ts}`;
      const provider: LogisticsProvider = {
        id: linkedEntityId,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        providerName: title,
        scope: newPinForm.scope,
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        priceKaram: Number(newPinForm.priceKaram) || 1,
        itemTypes: newPinForm.logisticsItems
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        media: mediaAttachment || { text: description },
        editLog: [],
        isMock: false,
      };
      setLogisticsProviders((prev) => [provider, ...prev]);
      void syncRecordToFirestore('logistics_provider', provider.id, provider.providerName, provider, false, currentUser.uid);
    } else if (kind === 'health') {
      linkedEntityId = `hg-${ts}`;
      const guide: HealthGuide = {
        id: linkedEntityId,
        doctorUid: currentUser.uid,
        doctorUin: currentUser.uin,
        doctorName: currentUser.displayName,
        conditionName: title.split(/\s+/).slice(0, 3).join(' '),
        symptomTags: newPinForm.healthSymptoms
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        media: mediaAttachment,
        editLog: [],
        steps: [
          {
            id: `hstep-${ts}-1`,
            stepNumber: 1,
            title: 'Initial Clinical Protocol',
            text: newPinForm.healthStepText.trim() || description,
          },
        ],
        agreeVotes: [{ uid: currentUser.uid, uin: currentUser.uin, name: currentUser.displayName }],
        disagreeVotes: [],
        isApproved: true,
        createdAt: nowIso,
        isMock: false,
      };
      setHealthGuides((prev) => [guide, ...prev]);
      void syncRecordToFirestore('health_guide', guide.id, guide.conditionName, guide, false, currentUser.uid);
    }

    const created: MapPin = {
      id: pinId,
      ownerUid: currentUser.uid,
      ownerUin: currentUser.uin,
      ownerName: currentUser.displayName,
      ownerAvatar: currentUser.avatarUrl,
      kind,
      category:
        kind === 'entity'
          ? 'Business'
          : kind === 'health'
            ? 'Health'
            : effectiveCategory,
      title,
      description,
      lat: createCoords.lat,
      lng: createCoords.lng,
      scope: kind === 'health' ? 'Global' : kind === 'entity' ? 'City' : effectiveScope,
      country: currentUser.country,
      city: currentUser.city,
      district: currentUser.district,
      priceKaram: effectivePriceKaram,
      media: {
        text: description,
        videoUrl: newPinForm.videoUrl || undefined,
        imageUrl: newPinForm.imageUrl || undefined,
        documentUrl: newPinForm.documentUrl || undefined,
        linkUrl: newPinForm.linkUrl || undefined,
      },
      editLog: [],
      linkedEntityId: linkedEntityId || undefined,
      emergencyStatus: kind === 'emergency' ? 'active' : undefined,
      emergencyTarget: kind === 'emergency' ? newPinForm.emergencyTarget : undefined,
      expiresAt: effectiveExpiresAt,
      createdAt: nowIso,
      isMock: false,
    };

    await addOrUpdateMapPin(created);
    ensurePinVisibleOnFilter(kind);
    setSelectedPin(created);
    setCreateCoords(null);
    setNewPinForm((f) => ({
      ...f,
      title: '',
      description: '',
      videoUrl: '',
      imageUrl: '',
      documentUrl: '',
      linkUrl: '',
      roomEndDate: defaultRoomEndDateInput,
      roomVisibility: 'public',
      roomModeratedSpeakers: true,
      roomAllowRecording: false,
      jobQualification: '',
      interestIAm: '',
      interestObligation: '',
      healthSymptoms: '',
      healthStepText: '',
    }));
    showToast(`Published "${created.title}" to ${SECTION_DIALOG_META[kind].sectionName} & pinned to the Akrmna Map.`, 'success');
  };

  const locateAndPin = (activeWorkPreset = false) => {
    if (!requireAuth('pin an item to the map')) return;
    if (activeWorkPreset) {
      setPinDialogMode('create');
      setNewPinForm((f) => ({ ...f, kind: 'service', pinAsActiveWork: true }));
    } else {
      setPinDialogMode('create');
      setNewPinForm((f) => ({ ...f, pinAsActiveWork: false }));
    }
    if (!navigator.geolocation) {
      setCreateCoords({ lat: 21.5433, lng: 39.1728 });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setCreateCoords({ lat: Number(pos.coords.latitude.toFixed(5)), lng: Number(pos.coords.longitude.toFixed(5)) }),
      () => setCreateCoords({ lat: 21.5433, lng: 39.1728 })
    );
  };

  const completeWorkPin = completeWorkPinId
    ? mapPins.find((p) => p.id === completeWorkPinId) || null
    : null;

  const completeWorkAvailMatch = useMemo(() => {
    if (!completeWorkPin) return null;
    const raw3 =
      completeWorkPin.payload?.serviceWords ||
      `${completeWorkPin.scope} ${completeWorkPin.category.split(/\s+/)[0] || 'Service'} ${
        (completeWorkPin.payload?.jobName || completeWorkPin.title).split(/\s+/)[2] ||
        (completeWorkPin.payload?.jobName || completeWorkPin.title).split(/\s+/)[0] ||
        'Work'
      }`;
    return computeAvailabilityMatch({
      serviceWordsRaw: raw3,
      areaScope: completeWorkPin.scope,
      location: {
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        house: currentUser.familyGroup,
      },
      users,
      marketplaceListings,
      associations,
      doctorProfiles,
      mapPins,
      recognitions,
      rooms,
    });
  }, [
    completeWorkPin,
    currentUser.country,
    currentUser.city,
    currentUser.district,
    currentUser.familyGroup,
    users,
    marketplaceListings,
    associations,
    doctorProfiles,
    mapPins,
    recognitions,
    rooms,
  ]);

  const completeOverrideAreaLeader = useMemo(() => {
    if (!completeWorkPin) return null;
    return resolveAreaLeaderForScope({
      areaScope: completeWorkPin.scope,
      currentUser,
      users,
      peaceCandidates,
      excludeUids: new Set([currentUser.uid]),
    });
  }, [completeWorkPin, currentUser, users, peaceCandidates]);

  return (
    <div className="relative w-full h-[calc(100dvh-11.5rem)] md:h-[calc(100dvh-8.5rem)] lg:h-[calc(100dvh-60px)] min-h-[380px] flex flex-col">
      {/* Re-pin banner */}
      {repinTarget && (
        <div className="absolute top-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-30 ak-gold-container px-3 sm:px-4 py-2 rounded-lg shadow-lg flex items-center justify-between sm:justify-center gap-2 sm:gap-3 text-xs font-semibold">
          <span className="inline-flex items-center gap-2 min-w-0 truncate">
            <Crosshair className="w-4 h-4 animate-spin shrink-0" />
            <span className="truncate">Tap map to relocate &ldquo;{repinTarget.title}&rdquo;</span>
          </span>
          <button type="button" onClick={() => setRepinTarget(null)} className="underline cursor-pointer shrink-0">
            Cancel
          </button>
        </div>
      )}

      {/* Hover Card Overlay (Video First, or Image Fallback if No Video) */}
      {hoveredPin && (() => {
        const hoverVideoUrl = sanitizeHttpUrl(hoveredPin.media?.videoUrl);
        const hoverVideoEmbed = hoverVideoUrl ? resolveVideoEmbed(hoverVideoUrl) : null;
        const hoverImageUrl = sanitizeHttpUrl(hoveredPin.media?.imageUrl);
        const colorMeta = MAP_PIN_COLORS[hoveredPin.kind];

        return (
          <div className="hidden md:block pointer-events-none absolute top-3 left-3 z-20 w-80 max-w-[calc(100vw-1.5rem)] ak-gold-container rounded-xl p-3 shadow-2xl space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide">
              <span style={{ color: hoveredPin.kind === 'emergency' ? '#DC2626' : colorMeta?.color }}>
                {colorMeta?.label || hoveredPin.kind}
              </span>
              <span className="font-mono-num">{hoveredPin.scope}</span>
            </div>

            {hoverVideoEmbed ? (
              hoverVideoEmbed.kind === 'video' ? (
                <video
                  src={hoverVideoEmbed.src}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="w-full h-36 rounded-lg object-cover bg-black border border-[#C5A059]/40"
                />
              ) : (
                <iframe
                  src={hoverVideoEmbed.src}
                  title={hoveredPin.title}
                  className="w-full h-36 rounded-lg bg-black border border-[#C5A059]/40"
                  allow="autoplay; encrypted-media"
                />
              )
            ) : hoverImageUrl ? (
              <img
                src={resolveDisplayImageUrl(hoverImageUrl) || hoverImageUrl}
                alt={hoveredPin.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="w-full h-36 rounded-lg object-cover border border-[#C5A059]/40"
              />
            ) : null}

            <div className="font-bold text-sm leading-tight">{hoveredPin.title}</div>
            <div className="text-xs ak-container-muted line-clamp-2">{hoveredPin.description}</div>
            <div className="text-[11px] font-medium pt-1 border-t border-[#C5A059]/30 flex justify-between">
              <span>{hoveredPin.ownerName} ({hoveredPin.ownerUin})</span>
              {hoveredPin.priceKaram ? <span className="font-mono-num font-bold">{hoveredPin.priceKaram} Karam</span> : null}
            </div>
          </div>
        );
      })()}

      {/* Map Container */}
      <div className="flex-1 relative min-h-[420px]">
        <APIProvider apiKey={MAPS_API_KEY} libraries={['marker', 'routes']} language="en">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={{ lat: 21.585, lng: 39.19 }}
            defaultZoom={12}
            gestureHandling="greedy"
            colorScheme={theme === 'light' ? 'LIGHT' : 'DARK'}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onClick={(ev) => {
              if (ev.detail?.latLng) {
                handleMapClickOrRightClick(ev.detail.latLng, false);
              }
            }}
            onContextmenu={(ev) => {
              if (ev.detail?.latLng) {
                handleMapClickOrRightClick(ev.detail.latLng, true);
              }
            }}
            style={{ width: '100%', height: '100%' }}
          >
            <MapCameraController focusCoords={sosFocusCoords} />
            <MapCameraController focusCoords={personFocusCoords} />
            <PersonDirectionsRenderer route={activeRoute} onSummaryChange={setRouteSummary} />
            {showPersonLocations &&
              visiblePersonLocations.map((loc) => (
                <PersonLocationMarker
                  key={`person-${loc.uid}`}
                  loc={loc}
                  isSelected={selectedPersonUid === loc.uid}
                  isSelf={loc.uid === currentUser.uid}
                  onSelect={(target) => {
                    setSelectedPin(null);
                    setSelectedPersonUid((curr) => (curr === target.uid ? null : target.uid));
                  }}
                  onEnterProfile={(uid) => openProfileModal(uid)}
                  onGetDirections={handleStartDirections}
                  onAskDirectionMessage={handleAskDirectionMessage}
                  onEditOwn={handleOpenLocator}
                />
              ))}
            {filteredPins.map((pin) => {
              const linkedRec = pin.payload?.linkedRecognitionId
                ? recognitions.find((r) => r.id === pin.payload!.linkedRecognitionId)
                : undefined;
              return (
              <PinMarkerItem
                key={pin.id}
                pin={pin}
                isSelected={selectedPin?.id === pin.id}
                onSelect={(p) => setSelectedPin((curr) => (curr?.id === p.id ? null : p))}
                onHover={setHoveredPin}
                onRePinStart={(p) => {
                  setSelectedPin(null);
                  setRepinTarget(p);
                }}
                currentUid={currentUser.uid}
                isSignedIn={isSignedIn}
                isAdmin={isAdminUser}
                hasChildParticipation={pinHasChildParticipation(pin)}
                onJumpSection={handleJumpSection}
                onEditPin={(target, nextMedia, summary, nextTitle) => {
                  const updatedTitle = nextTitle || target.title;
                  const updatedText = nextMedia.text || target.description;
                  const prevSnap = buildSnapshot({
                    title: target.title,
                    text: target.description,
                    media: { ...(target.media || {}), text: target.description },
                    metadata: {
                      kind: target.kind,
                      scope: target.scope,
                      category: target.category,
                    },
                  });
                  const nextSnap = buildSnapshot({
                    title: updatedTitle,
                    text: updatedText,
                    media: { ...nextMedia, text: updatedText },
                    metadata: {
                      kind: target.kind,
                      scope: target.scope,
                      category: target.category,
                    },
                  });
                  const editEntry = buildEditLogEntry({
                    editorName: currentUser.displayName,
                    editorUin: currentUser.uin,
                    summary,
                    previousSnapshot: prevSnap,
                    nextSnapshot: nextSnap,
                  });
                  const updated: MapPin = {
                    ...target,
                    title: updatedTitle,
                    description: updatedText,
                    media: nextMedia,
                    editLog: [...(target.editLog || []), editEntry],
                  };
                  void addOrUpdateMapPin(updated);
                  if (target.kind === 'news' || target.kind === 'emergency') {
                    setNewsPosts((prev) =>
                      prev.map((np) => {
                        if (np.pinId !== target.id && (!target.linkedEntityId || np.id !== target.linkedEntityId)) {
                          return np;
                        }
                        const updatedNews: NewsPost = {
                          ...np,
                          title: updatedTitle,
                          text: updatedText,
                          media: {
                            videoUrl: nextMedia.videoUrl,
                            imageUrl: nextMedia.imageUrl,
                            documentUrl: nextMedia.documentUrl,
                            linkUrl: nextMedia.linkUrl,
                          },
                          editLog: [...(np.editLog || []), editEntry],
                        };
                        void syncRecordToFirestore('news_post', updatedNews.id, updatedNews.title, updatedNews, Boolean(updatedNews.isMock), updatedNews.ownerUid);
                        return updatedNews;
                      })
                    );
                  }
                  setSelectedPin(updated);
                  showToast('Map pin updated & logged.', 'success');
                }}
                onDeletePin={(target) => {
                  setMapPins((prev) => prev.filter((x) => x.id !== target.id));
                  void deleteRecordFromFirestore('map_pins', target.id);
                  if (target.kind === 'news' || target.kind === 'emergency') {
                    const matchingNews = newsPosts.filter(
                      (np) => np.pinId === target.id || (target.linkedEntityId && np.id === target.linkedEntityId)
                    );
                    matchingNews.forEach((np) => {
                      void deleteRecordFromFirestore('platform_records', np.id);
                    });
                    setNewsPosts((prev) =>
                      prev.filter(
                        (np) => np.pinId !== target.id && (!target.linkedEntityId || np.id !== target.linkedEntityId)
                      )
                    );
                  }
                  setSelectedPin(null);
                  showToast(`Deleted map pin "${target.title}".`, 'info');
                }}
                onReportPin={(target, reason) => submitReport('MapPin', target.id, target.title, reason)}
                onRespondEmergency={(target) => {
                  void respondToEmergencyPin(target.id);
                  setSelectedPin(null);
                }}
                emergencyEligibility={
                  pin.kind === 'emergency'
                    ? getEmergencyResponderEligibility({ ownerUid: pin.ownerUid, city: pin.city })
                    : undefined
                }
                linkedRecognition={linkedRec}
                eligibleVerifiers={users
                  .filter((u) => u.uid !== currentUser.uid && !u.isBlocked && !u.isMock)
                  .map((u) => ({ uid: u.uid, label: `${u.displayName} (${u.uin})` }))}
                onLogWorkHours={(targetPin, hours, note, date) => {
                  void logActiveWorkHours(targetPin.id, hours, note, date);
                }}
                onOpenCompleteWork={(targetPin) => {
                  setCompleteWorkPinId(targetPin.id);
                  setSelectedBeneficiaryUids([]);
                  setCompleteAppreciation(targetPin.payload?.appreciationScore || 6);
                  const liveRaw =
                    targetPin.payload?.serviceWords ||
                    `${targetPin.scope} ${targetPin.category.split(/\s+/)[0] || 'Service'} ${
                      (targetPin.payload?.jobName || targetPin.title).split(/\s+/)[2] ||
                      (targetPin.payload?.jobName || targetPin.title).split(/\s+/)[0] ||
                      'Work'
                    }`;
                  const liveMatch = computeAvailabilityMatch({
                    serviceWordsRaw: liveRaw,
                    areaScope: targetPin.scope,
                    location: {
                      country: currentUser.country,
                      city: currentUser.city,
                      district: currentUser.district,
                      house: currentUser.familyGroup,
                    },
                    users,
                    marketplaceListings,
                    associations,
                    doctorProfiles,
                    mapPins,
                    recognitions,
                    rooms,
                  });
                  setCompleteAvailability(
                    targetPin.payload?.availabilityOverrideRequested && targetPin.payload?.availabilityScore
                      ? targetPin.payload.availabilityScore
                      : liveMatch.computedScore
                  );
                  setCompleteNote('');
                }}
                onVoteRecognition={(recId, decision) => {
                  void voteServiceRecognition(recId, decision);
                }}
                onTagVerifierLater={(recId, verifierUids) => {
                  void tagVerifierLater(recId, verifierUids);
                }}
                onClaimKaram={(recId) => {
                  void claimVerifiedKaram(recId);
                }}
              />
              );
            })}
          </GoogleMap>
        </APIProvider>

        {/* Active Person Directions Overlay */}
        {activeRoute && (
          <PersonDirectionsPanel
            route={activeRoute}
            summary={routeSummary}
            onChangeMode={(mode: RouteTravelMode) =>
              setActiveRoute((curr) => (curr ? { ...curr, mode } : null))
            }
            onClose={() => {
              setActiveRoute(null);
              setRouteSummary(null);
            }}
            onCopyCoords={handleCopyPersonCoords}
            onMessagePerson={handleAskDirectionMessage}
            onEnterProfile={(uid) => openProfileModal(uid)}
          />
        )}

        {/* Floating Pin & Emergency Controls (Bottom Left) */}
        <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-20 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => locateAndPin(false)}
            className="ak-gold-btn px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl shadow-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">{isSignedIn ? 'Pin to Map' : 'Sign in to Pin'}</span>
            <span className="hidden sm:inline">
              {isSignedIn ? 'Pin to Map (Right-Click Map Anywhere)' : 'Sign in to Pin on Map'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleOpenLocator}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl shadow-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LocateFixed className="w-4 h-4 shrink-0" />
            <span>{ownPersonLocation ? 'Update My GPS' : 'Locate Me'}</span>
            {visiblePersonLocations.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-[10px] font-mono-num">
                {visiblePersonLocations.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => locateAndPin(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl shadow-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Briefcase className="w-4 h-4 shrink-0" />
            <span>Pin Active Work</span>
          </button>
          <button
            type="button"
            onClick={() => void triggerEmergencySos()}
            className="bg-red-600 hover:bg-red-700 text-white px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl shadow-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" /> Emergency SOS
          </button>
          <SectionGuideButton section="map" label="Map Guide" className="ak-surface shadow-lg rounded-xl py-2 sm:py-2.5" />
        </div>

        {/* Right-Sided Collapsible Floating Map Filters */}
        <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-1.5 max-w-[calc(100vw-1.5rem)]">
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-label="Toggle Map Filters"
            className="ak-gold-container px-3 py-2 rounded-lg shadow-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Map Filters ({filteredPins.length})</span>
            {filtersOpen ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          </button>

          {filtersOpen && (
            <div className="w-[min(20rem,calc(100vw-1.5rem))] max-h-[60dvh] overflow-y-auto ak-surface border rounded-xl shadow-2xl p-3.5 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-[var(--ak-border)] pb-2">
                <span className="font-semibold flex items-center gap-1.5">
                  <MapPinIcon className="w-3.5 h-3.5 text-[#B89246]" /> Map Filters
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setKindFilter('news_emergency_rooms');
                    setCategoryFilter('all');
                    setScopeFilter('all');
                    setPersonFilter('all');
                    setDateFilter('all');
                  }}
                  className="text-[11px] underline cursor-pointer"
                >
                  Reset
                </button>
              </div>

              {/* Default Front Map Filter: Rooms + News + Emergency */}
              <div className="space-y-1.5">
                <span className="font-medium ak-text-muted block">Rooms, News & Emergency</span>
                <div className="grid grid-cols-1 gap-1.5">
                  {[
                    { id: 'news_emergency_rooms', label: 'Rooms + News + Emergency (Default)' },
                    { id: 'rooms', label: 'Rooms Only (Physical & Online)' },
                    { id: 'news', label: 'News Only' },
                    { id: 'emergency', label: 'Emergency Only' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setKindFilter(opt.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-left font-semibold flex items-center justify-between cursor-pointer ${
                        kindFilter === opt.id
                          ? opt.id === 'emergency'
                            ? 'bg-red-600 text-white'
                            : 'ak-gold-btn'
                          : 'border border-[var(--ak-border)]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {opt.id === 'emergency' && <AlertTriangle className="w-3.5 h-3.5" />}
                      {opt.id === 'news' && <Newspaper className="w-3.5 h-3.5" />}
                      {opt.id === 'rooms' && <DoorOpen className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('news')}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] text-[#B89246] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#C5A059]/10"
                >
                  <Newspaper className="w-3.5 h-3.5" /> Open Ranked News Feed
                </button>
              </div>

              {/* Located People Toggle & Directory */}
              <div className="space-y-1.5 pt-2 border-t border-[var(--ak-border)]">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="font-semibold flex items-center gap-1.5">
                    <LocateFixed className="w-3.5 h-3.5 text-indigo-600" />
                    Show Located People ({visiblePersonLocations.length})
                  </span>
                  <input
                    type="checkbox"
                    checked={showPersonLocations}
                    onChange={(e) => setShowPersonLocations(e.target.checked)}
                    className="accent-indigo-600 cursor-pointer"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleOpenLocator}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-500/60 text-indigo-700 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-indigo-500/10"
                >
                  <LocateFixed className="w-3.5 h-3.5" /> Open Person Locator &amp; Directory
                </button>
              </div>

              {showMoreFilters && (
                <>
                  <label className="block space-y-1 pt-2 border-t border-[var(--ak-border)]">
                    <span className="font-medium ak-text-muted">All Map Pin Kinds</span>
                    <select
                      value={kindFilter}
                      onChange={(e) => setKindFilter(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                    >
                      <option value="news_emergency_rooms">Rooms + News + Emergency</option>
                      <option value="rooms">Rooms (Physical & Online)</option>
                      <option value="all">All Pin Types</option>
                      {Object.entries(MAP_PIN_COLORS).map(([k, v]) => (
                        <option key={k} value={k}>{v.label}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium ak-text-muted">22 Economic Categories</span>
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                    >
                      <option value="all">All 22 Categories</option>
                      {(adminConfig.basketCategories?.length === 22
                        ? adminConfig.basketCategories
                        : ECONOMIC_CATEGORIES_22
                      ).map((c) => (
                        <option key={c.id} value={c.name}>{c.id}. {c.name}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium ak-text-muted">Area Scope</span>
                    <select
                      value={scopeFilter}
                      onChange={(e) => setScopeFilter(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                    >
                      <option value="all">All Scopes</option>
                      <option value="House">House</option>
                      <option value="District">District ({currentUser.district})</option>
                      <option value="City">City ({currentUser.city})</option>
                      <option value="Country">Country ({currentUser.country})</option>
                      <option value="Global">Global</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium ak-text-muted">Filter by Person</span>
                    <select
                      value={personFilter}
                      onChange={(e) => setPersonFilter(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                    >
                      <option value="all">All People</option>
                      {users.map((u) => (
                        <option key={u.uid} value={u.uid}>{u.displayName} ({u.uin})</option>
                      ))}
                    </select>
                  </label>

                  <div className="space-y-1.5">
                    <span className="font-medium ak-text-muted block">Date Filter</span>
                    <div className="grid grid-cols-2 gap-1">
                      {[
                        { id: 'all', label: 'All Time' },
                        { id: 'today', label: 'Today' },
                        { id: 'week', label: 'This Week' },
                        { id: 'month', label: 'This Month' },
                        { id: 'custom', label: 'Custom Range' },
                      ].map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setDateFilter(d.id as typeof dateFilter)}
                          className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                            dateFilter === d.id ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                    {dateFilter === 'custom' && (
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        <input
                          type="date"
                          value={customFrom}
                          onChange={(e) => setCustomFrom(e.target.value)}
                          className="px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent text-[11px]"
                        />
                        <input
                          type="date"
                          value={customTo}
                          onChange={(e) => setCustomTo(e.target.value)}
                          className="px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent text-[11px]"
                        />
                      </div>
                    )}
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowMoreFilters((prev) => {
                    const next = !prev;
                    if (!next) {
                      setKindFilter('news_emergency_rooms');
                      setCategoryFilter('all');
                      setScopeFilter('all');
                      setPersonFilter('all');
                      setDateFilter('all');
                    }
                    return next;
                  });
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] text-[11px] font-medium ak-text-muted hover:border-[#C5A059] cursor-pointer"
              >
                {showMoreFilters ? 'Show Rooms, News & Emergency Only' : 'More Map Filters (Services, Categories, Scope...)'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Color-Coded Pin Legend Bar at Bottom of Map */}
      <div className="ak-surface border-t px-4 py-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px]">
        <span className="font-semibold ak-text-muted">Map Filter Legend:</span>
        {Object.entries(MAP_PIN_COLORS)
          .filter(([k]) => showMoreFilters || k === 'news' || k === 'emergency' || k === 'physical_room' || k === 'online_room')
          .map(([k, v]) => (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter((curr) => (curr === k ? 'news_emergency_rooms' : k))}
              className={`inline-flex items-center gap-1.5 cursor-pointer ${
                kindFilter === k ? 'font-bold underline' : ''
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: v.color }} />
              <span>{v.label}</span>
            </button>
          ))}
        <button
          type="button"
          onClick={() => setShowMoreFilters((s) => !s)}
          className="ml-auto text-[11px] underline ak-text-muted cursor-pointer"
        >
          {showMoreFilters ? 'Rooms + News + Emergency Only' : 'Show All Pin Types'}
        </button>
      </div>

      {/* Unified Platform Activity & Map Pin Dialog */}
      {createCoords && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5 overflow-y-auto overscroll-contain"
          onClick={() => setCreateCoords(null)}
        >
          <form
            onSubmit={handleCreatePin}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl ak-surface border border-[#C5A059] rounded-2xl shadow-2xl p-4 sm:p-5 space-y-3 text-sm my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] overflow-y-auto overflow-x-hidden min-w-0"
          >
            <div className="flex items-center justify-between border-b border-[var(--ak-border)] pb-2.5 gap-2">
              <div className="min-w-0">
                <h3 className="font-cinzel font-bold text-base truncate">
                  {pinDialogMode === 'existing'
                    ? 'Link Existing Activity to Map'
                    : `Pin & Publish — ${SECTION_DIALOG_META[newPinForm.kind].sectionName}`}
                </h3>
                <p className="text-[11px] font-mono-num ak-text-muted">
                  Aligned with section dialog · {createCoords.lat.toFixed(5)}, {createCoords.lng.toFixed(5)}
                </p>
              </div>
              <button type="button" onClick={() => setCreateCoords(null)} className="p-1.5 rounded-lg hover:bg-[#C5A059]/15 cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[#C5A059]/40 bg-[#C5A059]/10 px-3 py-2 text-[11px]">
              <strong>{SECTION_DIALOG_META[newPinForm.kind].sectionName}:</strong> {SECTION_DIALOG_META[newPinForm.kind].hint}
            </div>

            {/* Mode Switcher: Create New Connected Activity vs Pin Existing Platform Activity */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setPinDialogMode('create')}
                className={`px-3 py-2 rounded-xl font-semibold cursor-pointer ${
                  pinDialogMode === 'create' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                }`}
              >
                + Create & Pin Activity
              </button>
              <button
                type="button"
                onClick={() => {
                  setPinDialogMode('existing');
                  setExistingEntityKey(existingActivitiesForKind[0]?.id || '');
                }}
                className={`px-3 py-2 rounded-xl font-semibold cursor-pointer ${
                  pinDialogMode === 'existing' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                }`}
              >
                Link Existing Activity
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className={`block space-y-1 ${pinDialogMode === 'create' && (usesEconomicCategory(newPinForm.kind) || newPinForm.kind === 'physical_room' || newPinForm.kind === 'online_room') ? '' : 'sm:col-span-2'}`}>
                <span className="font-medium">Platform Section / Activity Type</span>
                <select
                  value={newPinForm.kind}
                  onChange={(e) => {
                    const nextKind = e.target.value as MapPinKind;
                    setNewPinForm((f) => ({ ...f, kind: nextKind }));
                    setExistingEntityKey('');
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                >
                  {Object.entries(MAP_PIN_COLORS).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </label>

              {pinDialogMode === 'create' && usesEconomicCategory(newPinForm.kind) && (
                <label className="block space-y-1">
                  <span className="font-medium">Economic Category (22)</span>
                  <select
                    value={newPinForm.category}
                    onChange={(e) => setNewPinForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                  >
                    {(adminConfig.basketCategories?.length === 22
                      ? adminConfig.basketCategories
                      : ECONOMIC_CATEGORIES_22
                    ).map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </label>
              )}

              {pinDialogMode === 'create' && (newPinForm.kind === 'physical_room' || newPinForm.kind === 'online_room') && (
                <label className="block space-y-1">
                  <span className="font-medium">Room Category (8 Mastery Categories)</span>
                  <select
                    value={newPinForm.roomCategory}
                    onChange={(e) => setNewPinForm((f) => ({ ...f, roomCategory: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                  >
                    {MASTERY_CATEGORIES_8.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </label>
              )}

              {pinDialogMode === 'existing' ? (
                <div className="sm:col-span-2 space-y-2 ak-gold-container-soft rounded-xl p-3">
                  <label className="block space-y-1">
                    <span className="font-semibold">
                      Select Existing {MAP_PIN_COLORS[newPinForm.kind].label} ({existingActivitiesForKind.length})
                    </span>
                    {existingActivitiesForKind.length > 0 ? (
                      <select
                        value={existingEntityKey || existingActivitiesForKind[0]?.id || ''}
                        onChange={(e) => setExistingEntityKey(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                      >
                        {existingActivitiesForKind.map((act) => (
                          <option key={act.id} value={act.id}>
                            {act.title} — {act.subtitle}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-[11px] ak-text-muted py-1">
                        No existing {MAP_PIN_COLORS[newPinForm.kind].label} records yet. Switch to &ldquo;+ Create &amp; Pin Activity&rdquo; to publish one now.
                      </div>
                    )}
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium">Pin Active Duration (Max 365 Days)</span>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={newPinForm.durationDays}
                      onChange={(e) => setNewPinForm((f) => ({ ...f, durationDays: Math.min(365, Number(e.target.value)) }))}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                    />
                  </label>
                </div>
              ) : (
                <>
                  {/* Section-Specific Platform Fields */}
                  {newPinForm.kind === 'emergency' && (
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="font-medium">Emergency Target</span>
                      <select
                        value={newPinForm.emergencyTarget}
                        onChange={(e) => setNewPinForm((f) => ({ ...f, emergencyTarget: e.target.value as 'self' | 'other' }))}
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                      >
                        <option value="self">Emergency for Myself</option>
                        <option value="other">Emergency for Another Person</option>
                      </select>
                    </label>
                  )}

                  {newPinForm.kind === 'service' && (
                    <div className="sm:col-span-2 ak-gold-container-soft rounded-xl p-3 space-y-2.5 border border-emerald-500/40">
                      <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newPinForm.pinAsActiveWork}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, pinAsActiveWork: e.target.checked }))}
                        />
                        Pin as Active Online Work (3-Word Job Name · Earn Karam by daily hours &amp; beneficiaries)
                      </label>
                      {newPinForm.pinAsActiveWork && (
                        <div className="space-y-2.5 pt-2 border-t border-[#C5A059]/40">
                          <div className="p-2.5 rounded-lg bg-white/85 text-[#1A1610] border border-[#C5A059] space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-[#8A6826]">
                                Full 3-Word Job Name: {activeWork3Words}
                              </span>
                              <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-semibold">
                                Scope · Category · Action
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <label className="block space-y-1">
                                <span className="font-medium">1. Scope Word</span>
                                <select
                                  value={newPinForm.scope}
                                  onChange={(e) => setNewPinForm((f) => ({ ...f, scope: e.target.value as AreaScope }))}
                                  className="w-full px-2 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610]"
                                >
                                  {VALID_SCOPE_WORDS.map((sc) => (
                                    <option key={sc} value={sc}>{sc}</option>
                                  ))}
                                </select>
                              </label>
                              <label className="block space-y-1">
                                <span className="font-medium">2. Category Word</span>
                                <select
                                  value={newPinForm.category}
                                  onChange={(e) => setNewPinForm((f) => ({ ...f, category: e.target.value }))}
                                  className="w-full px-2 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610]"
                                >
                                  {(adminConfig.basketCategories?.length === 22
                                    ? adminConfig.basketCategories
                                    : ECONOMIC_CATEGORIES_22
                                  ).map((c) => (
                                    <option key={c.id} value={c.name}>{c.name}</option>
                                  ))}
                                </select>
                              </label>
                              <label className="block space-y-1">
                                <span className="font-medium">3. 1-Word Action *</span>
                                <input
                                  type="text"
                                  required
                                  placeholder="e.g. Solar / Care / Coding"
                                  value={newPinForm.workAction}
                                  onChange={(e) =>
                                    setNewPinForm((f) => ({
                                      ...f,
                                      workAction: e.target.value.replace(/\s+/g, ''),
                                    }))
                                  }
                                  className="w-full px-2 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610]"
                                />
                              </label>
                            </div>
                            <div className="p-2 rounded bg-[#F8F3E6] border border-[#C5A059]/60 text-[11px] space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num">
                                <span>
                                  Added Scope Counts — House: <strong>{activeWorkAvailMatch.houseCount}</strong> · District:{' '}
                                  <strong>{activeWorkAvailMatch.districtCount}</strong> · City:{' '}
                                  <strong>{activeWorkAvailMatch.cityCount}</strong> · Country:{' '}
                                  <strong>{activeWorkAvailMatch.countryCount}</strong> · Global:{' '}
                                  <strong>{activeWorkAvailMatch.globalCount}</strong>
                                </span>
                                <span className="font-bold text-[#8A6826]">
                                  Calculated: Level {activeWorkAvailMatch.computedScore}/10
                                </span>
                              </div>
                              <p className="opacity-85">{activeWorkAvailMatch.coverageDetail}</p>
                              {activeWorkAvailMatch.matchedMeaningTerms.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1 text-[10px] text-[#6E521C]">
                                  <span>Same-meaning action matches:</span>
                                  {activeWorkAvailMatch.matchedMeaningTerms.map((term) => (
                                    <span key={term} className="px-1.5 py-0.5 rounded bg-white border border-[#C5A059]/60">
                                      {term}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                                <input
                                  type="checkbox"
                                  checked={newPinForm.workAllPeopleServe}
                                  onChange={(e) =>
                                    setNewPinForm((f) => ({ ...f, workAllPeopleServe: e.target.checked }))
                                  }
                                />
                                All people serve it (Level 10)
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  setNewPinForm((f) => ({
                                    ...f,
                                    workAvailability: activeWorkAvailMatch.computedScore,
                                  }))
                                }
                                className="px-2 py-0.5 rounded ak-gold-btn text-[10px] cursor-pointer"
                              >
                                Select Calculated Level ({activeWorkAvailMatch.computedScore})
                              </button>
                            </div>
                            <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                              {AVAILABILITY_SCALE.map((lvl) => {
                                const isCalc = lvl.value === activeWorkAvailMatch.computedScore;
                                const isSel = lvl.value === newPinForm.workAvailability;
                                return (
                                  <button
                                    key={lvl.value}
                                    type="button"
                                    onClick={() =>
                                      setNewPinForm((f) => ({ ...f, workAvailability: lvl.value }))
                                    }
                                    className={`w-full text-left px-2 py-1 rounded border text-[10px] flex items-center justify-between gap-1 cursor-pointer ${
                                      isSel
                                        ? isCalc
                                          ? 'bg-emerald-50 border-emerald-500 font-semibold text-emerald-950'
                                          : 'bg-amber-50 border-amber-500 font-semibold text-amber-950'
                                        : isCalc
                                          ? 'bg-[#F8F3E6] border-[#C5A059] text-[#1A1610]'
                                          : 'bg-white border-neutral-200 text-[#1A1610]'
                                    }`}
                                  >
                                    <span>{lvl.label}</span>
                                    <span className="shrink-0 flex items-center gap-1">
                                      {isCalc && (
                                        <span className="px-1 py-0.5 rounded bg-emerald-600 text-white text-[9px]">
                                          Calculated
                                        </span>
                                      )}
                                      {isSel && (
                                        <span className="px-1 py-0.5 rounded bg-[#1A1610] text-[#E6D2A2] text-[9px]">
                                          Selected
                                        </span>
                                      )}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                            {newPinForm.workAvailability !== activeWorkAvailMatch.computedScore && (
                              <p className="text-[10px] text-amber-900 bg-amber-50 border border-amber-300 rounded px-2 py-1 font-semibold">
                                Custom Level ({newPinForm.workAvailability} vs Calculated {activeWorkAvailMatch.computedScore}): Requires {newPinForm.scope} Area Leader approval on completion.
                              </p>
                            )}
                          </div>

                          <label className="block space-y-1">
                            <span className="font-semibold">What are you working on specifically? *</span>
                            <input
                              type="text"
                              required
                              placeholder="e.g., Installing solar micro-inverter and wiring breaker panel for clinic"
                              value={newPinForm.workFocus}
                              onChange={(e) => setNewPinForm((f) => ({ ...f, workFocus: e.target.value }))}
                              className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-white text-[#1A1610]"
                            />
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <label className="block space-y-1">
                              <span className="font-medium">Appreciation (1–10)</span>
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={newPinForm.workAppreciation}
                                onChange={(e) => setNewPinForm((f) => ({ ...f, workAppreciation: Number(e.target.value) }))}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-white text-[#1A1610] font-mono-num"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="font-medium">Today&apos;s Hours</span>
                              <input
                                type="number"
                                min={0}
                                max={12}
                                step={0.5}
                                value={newPinForm.initialWorkHours}
                                onChange={(e) => setNewPinForm((f) => ({ ...f, initialWorkHours: Number(e.target.value) }))}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-white text-[#1A1610] font-mono-num"
                              />
                            </label>
                          </div>
                          <p className="text-[11px] font-mono-num opacity-85">
                            Rate: ({newPinForm.workAppreciation} ÷ {Math.max(1, newPinForm.workAvailability)}) ={' '}
                            <strong>{(newPinForm.workAppreciation / Math.max(1, newPinForm.workAvailability)).toFixed(2)} K/hour</strong>{' '}
                            · Initial Logged: <strong>{((newPinForm.initialWorkHours * newPinForm.workAppreciation) / Math.max(1, newPinForm.workAvailability)).toFixed(2)} K</strong>
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {(newPinForm.kind === 'service' || newPinForm.kind === 'product' || newPinForm.kind === 'job') &&
                    !(newPinForm.kind === 'service' && newPinForm.pinAsActiveWork) && (
                    <>
                      <label className="block space-y-1">
                        <span className="font-medium">Marketplace Side</span>
                        <select
                          value={newPinForm.marketSide}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, marketSide: e.target.value as 'Supply' | 'Demand' }))}
                          className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                        >
                          <option value="Supply">{newPinForm.kind === 'job' ? 'Job Offer (Hiring)' : 'Supply (Offering)'}</option>
                          <option value="Demand">{newPinForm.kind === 'job' ? 'Job Demand (Seeking)' : 'Demand (Requesting)'}</option>
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="font-medium">Payment Model</span>
                        <select
                          value={newPinForm.paymentModel}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, paymentModel: e.target.value as 'OneTime' | 'Installments' | 'Subscription' }))}
                          className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                        >
                          <option value="OneTime">One-Time</option>
                          <option value="Installments">Installments</option>
                          <option value="Subscription">Subscription</option>
                        </select>
                      </label>
                      {newPinForm.kind === 'job' && (
                        <label className="block space-y-1 sm:col-span-2">
                          <span className="font-medium">Required Qualification / Experience</span>
                          <input
                            type="text"
                            placeholder="e.g., Certified Technician / Tree of Knowledge graduate"
                            value={newPinForm.jobQualification}
                            onChange={(e) => setNewPinForm((f) => ({ ...f, jobQualification: e.target.value }))}
                            className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                          />
                        </label>
                      )}
                    </>
                  )}

                  {(newPinForm.kind === 'physical_room' || newPinForm.kind === 'online_room') && (
                    <div className="sm:col-span-2 ak-gold-container-soft rounded-xl p-3 space-y-2.5 border border-[#C5A059]/60">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="block space-y-1">
                          <span className="font-medium">Room Scope Type</span>
                          <select
                            value={newPinForm.roomScopeType}
                            onChange={(e) => setNewPinForm((f) => ({ ...f, roomScopeType: e.target.value as GroupRoom['roomScopeType'] }))}
                            className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                          >
                            <option value="Public">Public Room</option>
                            <option value="Friends">Friends Room</option>
                            <option value="Family">Family Room</option>
                            <option value="Entity">Entity Room (Assoc. Leader Only)</option>
                          </select>
                        </label>
                        <label className="block space-y-1">
                          <span className="font-medium">Room Privacy</span>
                          <select
                            value={newPinForm.roomVisibility}
                            onChange={(e) => setNewPinForm((f) => ({ ...f, roomVisibility: e.target.value as 'public' | 'private' }))}
                            className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900 font-semibold"
                          >
                            <option value="public">Public (Anyone can join)</option>
                            <option value="private">Private (Invite or request to join)</option>
                          </select>
                        </label>
                      </div>
                      {newPinForm.roomScopeType === 'Entity' && (
                        <label className="block space-y-1">
                          <span className="font-medium">Select Association Entity (Leader Only)</span>
                          <select
                            value={newPinForm.roomAssociationId}
                            onChange={(e) => setNewPinForm((f) => ({ ...f, roomAssociationId: e.target.value }))}
                            className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                          >
                            <option value="">Select Association Entity...</option>
                            {associations
                              .filter((a) => a.leaderUid === currentUser.uid)
                              .map((a) => (
                                <option key={a.id} value={a.id}>{a.name}</option>
                              ))}
                          </select>
                        </label>
                      )}
                      <label className="block space-y-1">
                        <span className="font-semibold text-[#6E5320]">Room End Date (Required — also sets map pin expiry)</span>
                        <input
                          type="date"
                          required
                          min={todayDateInput}
                          value={newPinForm.roomEndDate}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, roomEndDate: e.target.value }))}
                          className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                        />
                      </label>
                      <label className="inline-flex items-start gap-2 cursor-pointer text-[11px]">
                        <input
                          type="checkbox"
                          checked={newPinForm.roomModeratedSpeakers}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, roomModeratedSpeakers: e.target.checked }))}
                          className="mt-0.5 accent-[#B89246]"
                        />
                        <span>
                          <strong>Moderated speaker stage (recommended).</strong> Participants raise their hand to request the mic, the host or leader can approve one or multiple speakers at once, and non-speakers&apos; video stays hidden until they speak.
                        </span>
                      </label>
                      <label className="inline-flex items-start gap-2 cursor-pointer text-[11px]">
                        <input
                          type="checkbox"
                          checked={newPinForm.roomAllowRecording}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, roomAllowRecording: e.target.checked }))}
                          className="mt-0.5 accent-[#B89246]"
                        />
                        <span>
                          <strong>Optional: Allow Session Recording.</strong> Recordings stay downloadable for <strong>1 week after the room ends</strong>, then are automatically deleted from the server and database. Leave unchecked for zero server storage.
                        </span>
                      </label>
                    </div>
                  )}

                  {newPinForm.kind === 'entity' && (
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="font-medium">Department Category</span>
                      <select
                        value={newPinForm.assocCategory}
                        onChange={(e) => setNewPinForm((f) => ({ ...f, assocCategory: e.target.value as Association['entityCategory'] }))}
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                      >
                        <option value="Work">Work</option>
                        <option value="Govern">Govern</option>
                        <option value="Educate">Educate</option>
                        <option value="Social">Social</option>
                      </select>
                    </label>
                  )}

                  {newPinForm.kind === 'court' && (
                    <>
                      <label className="block space-y-1">
                        <span className="font-medium">Peace Jurisdiction Level</span>
                        <select
                          value={newPinForm.peaceLevel}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, peaceLevel: e.target.value as PeaceLevel }))}
                          className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                        >
                          <option value="Family">Family</option>
                          <option value="District">District</option>
                          <option value="City">City</option>
                          <option value="Country">Country</option>
                          <option value="Global">Global</option>
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="font-medium">Peace Section</span>
                        <select
                          value={newPinForm.peaceSection}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, peaceSection: e.target.value as PeaceSectionType }))}
                          className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                        >
                          <option value="MajorityLaw">Majority Law</option>
                          <option value="SovereignLaw">Sovereign Law</option>
                          <option value="Court">Peace Court Case</option>
                          <option value="Command">Command</option>
                          <option value="ForcesFund">Forces Fund</option>
                          <option value="Department">Department Policy</option>
                          <option value="Entity">Entity Registration</option>
                          <option value="Advice">Advice Book (Global)</option>
                        </select>
                      </label>
                      {newPinForm.peaceSection === 'Department' && (
                        <label className="block space-y-1 sm:col-span-2">
                          <span className="font-medium">Department</span>
                          <select
                            value={newPinForm.peaceDepartment}
                            onChange={(e) =>
                              setNewPinForm((f) => ({
                                ...f,
                                peaceDepartment: e.target.value as 'Govern' | 'Educate' | 'Work' | 'Social',
                              }))
                            }
                            className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                          >
                            <option value="Govern">Govern</option>
                            <option value="Educate">Educate</option>
                            <option value="Work">Work</option>
                            <option value="Social">Social</option>
                          </select>
                        </label>
                      )}
                    </>
                  )}

                  {newPinForm.kind === 'interest' && (
                    <>
                      <label className="block space-y-1">
                        <span className="font-medium">Networking Category</span>
                        <select
                          value={newPinForm.interestCategory}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, interestCategory: e.target.value as InterestPost['interestCategory'] }))}
                          className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                        >
                          <option value="Business">Business</option>
                          <option value="Community">Community</option>
                          <option value="Personal">Personal</option>
                          <option value="Relationship">Relationship</option>
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="font-medium">Interest Scope</span>
                        <select
                          value={newPinForm.interestScope}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, interestScope: e.target.value as InterestPost['scope'] }))}
                          className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                        >
                          <option value="Individual">Individual</option>
                          <option value="City">City</option>
                          <option value="Country">Country</option>
                          <option value="Global">Global</option>
                        </select>
                      </label>
                      <label className="block space-y-1 sm:col-span-2">
                        <span className="font-medium">Terms / Payment</span>
                        <select
                          value={newPinForm.interestPaymentType}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, interestPaymentType: e.target.value as InterestPost['paymentType'] }))}
                          className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                        >
                          <option value="Free">Free</option>
                          <option value="One Time Payment">One Time Payment</option>
                          <option value="Installments">Installments</option>
                          <option value="Auction">Auction</option>
                        </select>
                      </label>
                      <label className="block space-y-1 sm:col-span-2">
                        <span className="font-medium">I&apos;m (Role / Background)</span>
                        <input
                          type="text"
                          placeholder="e.g., Certified solar engineer based in Jeddah"
                          value={newPinForm.interestIAm}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, interestIAm: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                        />
                      </label>
                      <label className="block space-y-1 sm:col-span-2">
                        <span className="font-medium">Optional Obligation</span>
                        <input
                          type="text"
                          placeholder="e.g., Weekly 4h sync"
                          value={newPinForm.interestObligation}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, interestObligation: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                        />
                      </label>
                    </>
                  )}

                  {newPinForm.kind === 'logistics' && (
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="font-medium">Supported Item Types (comma-separated)</span>
                      <input
                        type="text"
                        placeholder="e.g., Parcels, Medical Supplies, Groceries"
                        value={newPinForm.logisticsItems}
                        onChange={(e) => setNewPinForm((f) => ({ ...f, logisticsItems: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                    </label>
                  )}

                  {newPinForm.kind === 'health' && !isVerifiedDoctor && (
                    <div className="sm:col-span-2 rounded-xl border border-amber-500/60 bg-amber-500/10 p-3 text-[11px]">
                      Only verified doctors can publish new treatment guides. Switch to <strong>Link Existing Activity</strong> above to pin an approved Healthcare guide or Doctor clinic onto the map.
                    </div>
                  )}

                  {newPinForm.kind === 'health' && isVerifiedDoctor && (
                    <>
                      <label className="block space-y-1 sm:col-span-2">
                        <span className="font-medium">Symptom Tags (comma-separated)</span>
                        <input
                          type="text"
                          placeholder="e.g., fever, dehydration, dizziness"
                          value={newPinForm.healthSymptoms}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, healthSymptoms: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                        />
                      </label>
                      <label className="block space-y-1 sm:col-span-2">
                        <span className="font-medium">Step 1 Clinical Protocol</span>
                        <input
                          type="text"
                          placeholder="First recommended medical guidance step..."
                          value={newPinForm.healthStepText}
                          onChange={(e) => setNewPinForm((f) => ({ ...f, healthStepText: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                        />
                      </label>
                    </>
                  )}

                  {!(newPinForm.kind === 'service' && newPinForm.pinAsActiveWork) && (
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="font-medium">
                        {newPinForm.kind === 'news' || newPinForm.kind === 'emergency'
                          ? 'Headline / News Title'
                          : newPinForm.kind === 'physical_room' || newPinForm.kind === 'online_room'
                            ? 'Room Title'
                            : newPinForm.kind === 'entity'
                              ? 'Association Name (Pinned as Peace Entity)'
                              : newPinForm.kind === 'court'
                                ? 'Proposal / Command / Advice Title'
                                : newPinForm.kind === 'logistics'
                                  ? 'Carrier / Courier Name'
                                  : newPinForm.kind === 'health'
                                    ? 'Condition Tag (1 to 3 words maximum)'
                                    : newPinForm.kind === 'interest'
                                      ? 'Looking For (Headline)'
                                      : 'Listing Title'}
                      </span>
                      <input
                        type="text"
                        required
                        placeholder={`Enter ${SECTION_DIALOG_META[newPinForm.kind].sectionName} title...`}
                        value={newPinForm.title}
                        onChange={(e) => setNewPinForm((f) => ({ ...f, title: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                    </label>
                  )}

                  <label className="block space-y-1 sm:col-span-2">
                    <span className="font-medium">
                      {newPinForm.kind === 'news' || newPinForm.kind === 'emergency'
                        ? 'Full News Report / Details'
                        : newPinForm.kind === 'court'
                          ? 'Step 1 Summary & Resolution Explanation'
                          : 'Description & Details'}
                    </span>
                    <textarea
                      rows={2}
                      required
                      placeholder={`Synced directly to ${SECTION_DIALOG_META[newPinForm.kind].sectionName}...`}
                      value={newPinForm.description}
                      onChange={(e) => setNewPinForm((f) => ({ ...f, description: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                  </label>

                  {usesGenericAreaScope(newPinForm.kind) && (
                    <label className={`block space-y-1 ${usesKaramPrice(newPinForm.kind) ? '' : 'sm:col-span-2'}`}>
                      <span className="font-medium">
                        {newPinForm.kind === 'logistics' ? 'Coverage Scope' : 'Area Scope'}
                      </span>
                      <select
                        value={newPinForm.scope}
                        onChange={(e) => setNewPinForm((f) => ({ ...f, scope: e.target.value as AreaScope }))}
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                      >
                        <option value="District">District ({currentUser.district})</option>
                        <option value="City">City ({currentUser.city})</option>
                        <option value="Country">Country ({currentUser.country})</option>
                        <option value="Global">Global</option>
                      </select>
                    </label>
                  )}

                  {usesKaramPrice(newPinForm.kind) && (
                    <label className={`block space-y-1 ${usesGenericAreaScope(newPinForm.kind) ? '' : 'sm:col-span-2'}`}>
                      <span className="font-medium">
                        {newPinForm.kind === 'logistics'
                          ? 'Fee (Karam)'
                          : newPinForm.kind === 'interest'
                            ? 'Optional Karam'
                            : 'Price / Compensation (Karam)'}
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={newPinForm.priceKaram}
                        onChange={(e) => setNewPinForm((f) => ({ ...f, priceKaram: Number(e.target.value) }))}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                      />
                    </label>
                  )}

                  {usesCustomDuration(newPinForm.kind) && (
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="font-medium">Pin Active Duration (Max 365 Days / 1 Year)</span>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={newPinForm.durationDays}
                        onChange={(e) => setNewPinForm((f) => ({ ...f, durationDays: Math.min(365, Number(e.target.value)) }))}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                    </label>
                  )}

                  <div className="sm:col-span-2 space-y-1">
                    <span className="font-medium block">Video Frame, Image, Document & Web Links</span>
                    <MediaAttachmentFields
                      compact
                      value={{
                        videoUrl: newPinForm.videoUrl,
                        imageUrl: newPinForm.imageUrl,
                        documentUrl: newPinForm.documentUrl,
                        linkUrl: newPinForm.linkUrl,
                      }}
                      onChange={(m) =>
                        setNewPinForm((f) => ({
                          ...f,
                          videoUrl: m.videoUrl || '',
                          imageUrl: m.imageUrl || '',
                          documentUrl: m.documentUrl || '',
                          linkUrl: m.linkUrl || '',
                        }))
                      }
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--ak-border)]">
              <button
                type="button"
                onClick={() => setCreateCoords(null)}
                className="px-4 py-2 rounded-lg border border-[var(--ak-border)] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  (pinDialogMode === 'existing' && existingActivitiesForKind.length === 0) ||
                  (pinDialogMode === 'create' && newPinForm.kind === 'health' && !isVerifiedDoctor) ||
                  (pinDialogMode === 'create' &&
                    (newPinForm.kind === 'physical_room' || newPinForm.kind === 'online_room') &&
                    (!newPinForm.roomEndDate || newPinForm.roomEndDate < todayDateInput))
                }
                className="px-4 py-2 rounded-lg ak-gold-btn text-xs cursor-pointer disabled:opacity-50"
              >
                {pinDialogMode === 'existing'
                  ? 'Pin Selected Activity to Map'
                  : newPinForm.kind === 'service' && newPinForm.pinAsActiveWork
                    ? 'Start Active Online Work Pin'
                    : `Publish to ${SECTION_DIALOG_META[newPinForm.kind].sectionName} & Pin`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Active Online Work Completion & Beneficiary Tagging Modal */}
      {completeWorkPin && completeWorkPin.payload && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-5 overflow-y-auto overscroll-contain"
          onClick={() => setCompleteWorkPinId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg ak-surface border border-[#C5A059] rounded-2xl shadow-2xl p-4 sm:p-5 space-y-4 text-xs my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] overflow-y-auto overflow-x-hidden min-w-0"
          >
            <div className="flex items-start justify-between border-b border-[var(--ak-border)] pb-3">
              <div>
                <h3 className="font-cinzel font-bold text-base">Complete Job &amp; Tag Beneficiaries</h3>
                <p className="opacity-75 mt-0.5">
                  {completeWorkPin.title} · {completeWorkPin.payload.workFocus}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompleteWorkPinId(null)}
                className="p-1.5 rounded-lg hover:bg-[#C5A059]/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="ak-gold-container rounded-xl p-3 space-y-1 font-mono-num">
              <div className="flex items-center justify-between">
                <span>Logged Work Days: {(completeWorkPin.payload.dailyHourLogs || []).length}</span>
                <span>Total Hours: <strong>{completeWorkPin.payload.totalLoggedHours ?? (completeWorkPin.payload.dailyHourLogs || []).reduce((s, h) => s + Number(h.hours || 0), 0)} h</strong></span>
              </div>
              <div className="flex items-center justify-between">
                <span>App {completeAppreciation} ÷ Avail {completeAvailability}</span>
                <span className="text-sm font-bold">
                  {Number((((completeWorkPin.payload.totalLoggedHours ?? (completeWorkPin.payload.dailyHourLogs || []).reduce((s, h) => s + Number(h.hours || 0), 0)) * completeAppreciation) / Math.max(1, completeAvailability)).toFixed(2))} Karam
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold">Appreciation (1–10)</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={completeAppreciation}
                  onChange={(e) => setCompleteAppreciation(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                />
              </label>
              <div className="space-y-1">
                <span className="font-semibold block">Calculated Availability</span>
                <div className="px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-emerald-500/10 font-mono-num flex items-center justify-between">
                  <span>Level {completeWorkAvailMatch?.computedScore ?? completeAvailability}/10</span>
                  {completeWorkAvailMatch && completeAvailability !== completeWorkAvailMatch.computedScore && (
                    <button
                      type="button"
                      onClick={() => setCompleteAvailability(completeWorkAvailMatch.computedScore)}
                      className="underline text-[10px] font-bold cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            </div>

            {completeWorkAvailMatch && (
              <div className="space-y-1.5 rounded-xl border border-[var(--ak-border)] p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    10 Levels of Availability ({completeWorkPin.payload.serviceWords || completeWorkPin.title})
                  </span>
                  {completeAvailability !== completeWorkAvailMatch.computedScore && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-400 text-[10px] font-bold">
                      Override — Area Leader Tagged
                    </span>
                  )}
                </div>
                <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                  {AVAILABILITY_SCALE.map((lvl) => {
                    const isCalc = lvl.value === completeWorkAvailMatch.computedScore;
                    const isSel = lvl.value === completeAvailability;
                    return (
                      <button
                        key={lvl.value}
                        type="button"
                        onClick={() => setCompleteAvailability(lvl.value)}
                        className={`w-full text-left px-2 py-1 rounded border text-[10px] flex items-center justify-between gap-1 cursor-pointer ${
                          isSel
                            ? isCalc
                              ? 'bg-emerald-50 border-emerald-500 font-semibold text-emerald-950'
                              : 'bg-amber-50 border-amber-500 font-semibold text-amber-950'
                            : isCalc
                              ? 'bg-[#F8F3E6] border-[#C5A059] text-[#1A1610]'
                              : 'bg-white border-neutral-200 text-[#1A1610]'
                        }`}
                      >
                        <span>{lvl.label}</span>
                        <span className="shrink-0 flex items-center gap-1">
                          {isCalc && (
                            <span className="px-1 py-0.5 rounded bg-emerald-600 text-white text-[9px]">Calculated</span>
                          )}
                          {isSel && (
                            <span className="px-1 py-0.5 rounded bg-[#1A1610] text-[#E6D2A2] text-[9px]">Selected</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {completeAvailability !== completeWorkAvailMatch.computedScore && (
                  <p className="text-[10px] text-amber-900 bg-amber-50 border border-amber-300 rounded px-2 py-1 font-medium">
                    Area Leader Approval Required: {completeOverrideAreaLeader?.label || `${completeWorkPin.scope} Area Leader`} will also be tagged to approve Level {completeAvailability} instead of calculated Level {completeWorkAvailMatch.computedScore}.
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <span className="font-semibold block">
                Tag Beneficiaries to Confirm Work (Optional if Absent / Not on Platform Yet) · {selectedBeneficiaryUids.length} selected
              </span>
              <div className="max-h-40 overflow-y-auto rounded-xl border border-[var(--ak-border)] p-2 space-y-1">
                {users.filter((u) => u.uid !== currentUser.uid && !u.isBlocked && !u.isMock).length === 0 ? (
                  <p className="opacity-70 p-2">
                    No other real member accounts on the platform yet — you can complete &amp; save this to Unverified Karam and tag beneficiaries later when they join.
                  </p>
                ) : (
                  users
                    .filter((u) => u.uid !== currentUser.uid && !u.isBlocked && !u.isMock)
                    .map((u) => {
                      const checked = selectedBeneficiaryUids.includes(u.uid);
                      return (
                        <label
                          key={u.uid}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer ${
                            checked ? 'ak-gold-container-soft font-semibold' : 'hover:bg-black/5 dark:hover:bg-white/5'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedBeneficiaryUids((prev) =>
                                  checked ? prev.filter((id) => id !== u.uid) : [...prev, u.uid]
                                )
                              }
                            />
                            {u.displayName} ({u.uin})
                          </span>
                          <span className="opacity-65">{u.city}</span>
                        </label>
                      );
                    })
                )}
              </div>
              {selectedBeneficiaryUids.length === 0 && (
                <p className="text-[11px] text-amber-800 dark:text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
                  No beneficiaries selected — Karam will stay in Unverified Karam until you tag them later and they confirm.
                </p>
              )}
            </div>

            <label className="block space-y-1">
              <span className="font-semibold">Completion Summary Note</span>
              <textarea
                rows={2}
                value={completeNote}
                onChange={(e) => setCompleteNote(e.target.value)}
                placeholder="Summarize completed deliverables for beneficiary verification..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--ak-border)]">
              <button
                type="button"
                onClick={() => setCompleteWorkPinId(null)}
                className="px-4 py-2 rounded-lg border border-[var(--ak-border)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={(completeWorkPin.payload.totalLoggedHours ?? (completeWorkPin.payload.dailyHourLogs || []).reduce((s, h) => s + Number(h.hours || 0), 0)) <= 0}
                onClick={async () => {
                  const ok = await completeActiveWorkAndTagBeneficiaries({
                    pinId: completeWorkPin.id,
                    beneficiaryUids: selectedBeneficiaryUids,
                    appreciationScore: completeAppreciation,
                    availabilityScore: completeAvailability,
                    calculatedAvailabilityScore: completeWorkAvailMatch?.computedScore,
                    completionNote: completeNote,
                  });
                  if (ok) setCompleteWorkPinId(null);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {selectedBeneficiaryUids.length === 0
                  ? 'Complete Job & Save to Unverified (Tag Later)'
                  : 'Submit Completed Job to Beneficiaries'}
              </button>
            </div>
          </div>
        </div>
      )}

      <PersonLocatorModal
        open={locatorOpen}
        onClose={() => setLocatorOpen(false)}
        currentUser={currentUser}
        users={users}
        existingOwnLocation={ownPersonLocation}
        visibleLocations={visiblePersonLocations}
        latestUserLookingFor={latestUserLookingFor}
        onSave={savePersonLocation}
        onRemove={removePersonLocation}
        onFocusLocation={handleFocusPersonLocation}
        onEnterProfile={(uid) => openProfileModal(uid)}
        onGetDirections={handleStartDirections}
        onAskDirectionMessage={handleAskDirectionMessage}
      />
    </div>
  );
};
