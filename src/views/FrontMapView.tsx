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
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  DoorOpen,
  Filter,
  MapPin as MapPinIcon,
  Move,
  Navigation,
  Newspaper,
  Plus,
  X,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { ECONOMIC_CATEGORIES_22, MAP_PIN_COLORS } from '../data/seedData';
import type { AreaScope, MapPin, MapPinKind, NewsPost } from '../types/akrmna';
import { UserBadge } from '../components/UserBadge';
import {
  MediaAttachmentFields,
  MediaBlock,
  resolveVideoEmbed,
  sanitizeHttpUrl,
} from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

interface MarkerItemProps {
  pin: MapPin;
  isSelected: boolean;
  onSelect: (pin: MapPin) => void;
  onHover: (pin: MapPin | null) => void;
  onRePinStart: (pin: MapPin) => void;
  currentUid: string;
  isAdmin: boolean;
  hasChildParticipation: boolean;
  onJumpSection: (pin: MapPin) => void;
  onEditPin: (pin: MapPin, nextMedia: NonNullable<MapPin['media']>, summary: string, nextTitle?: string) => void;
  onDeletePin: (pin: MapPin) => void;
  onReportPin: (pin: MapPin, reason: string) => void;
  onRespondEmergency: (pin: MapPin) => void;
  emergencyEligibility?: { eligible: boolean; roleLabel: string; reason: string };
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
  isAdmin,
  hasChildParticipation,
  onJumpSection,
  onEditPin,
  onDeletePin,
  onReportPin,
  onRespondEmergency,
  emergencyEligibility,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const colorMeta = MAP_PIN_COLORS[pin.kind] || { color: '#C5A059', label: pin.kind };
  const isActiveEmergency = pin.kind === 'emergency' && pin.emergencyStatus !== 'responded';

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
          {isActiveEmergency && (
            <span className="pointer-events-none absolute -inset-2 rounded-full bg-red-600/45 animate-ping" />
          )}
          <Pin
            background={colorMeta.color}
            borderColor={isActiveEmergency ? '#FEF2F2' : '#1A1610'}
            glyphColor="#FFFFFF"
            scale={isSelected || isActiveEmergency ? 1.25 : 1.0}
          />
        </div>
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={320} onCloseClick={() => onSelect(pin)}>
          <div className="p-1 text-neutral-900 space-y-2 max-w-[290px]">
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-bold uppercase tracking-wide"
                style={{ color: colorMeta.color }}
              >
                {isActiveEmergency ? 'ACTIVE EMERGENCY SOS' : colorMeta.label}
              </span>
              <span className="text-[11px] font-mono-num text-neutral-500">{pin.scope}</span>
            </div>
            <h4 className="font-semibold text-sm leading-snug">{pin.title}</h4>
            <p className="text-xs text-neutral-600">{pin.description}</p>
            <MediaBlock media={pin.media} />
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
    activeSosPinId,
    sosFocusCoords,
    triggerEmergencySos,
    respondToEmergencyPin,
    getEmergencyResponderEligibility,
    syncRecordToFirestore,
    deleteRecordFromFirestore,
    showToast,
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

  // Pin creation modal state
  const [createCoords, setCreateCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [newPinForm, setNewPinForm] = useState({
    kind: 'news' as MapPinKind,
    category: ECONOMIC_CATEGORIES_22[0].name,
    title: '',
    description: '',
    scope: 'City' as AreaScope,
    priceKaram: 0,
    durationDays: 365,
    videoUrl: '',
    imageUrl: '',
    documentUrl: '',
    linkUrl: '',
  });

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

  const handleJumpSection = (pin: MapPin) => {
    const { kind } = pin;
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
    } else if (kind === 'entity') setActiveSection('associations');
    else if (kind === 'court') setActiveSection('peace');
    else if (kind === 'interest') setActiveSection('networking');
    else if (kind === 'health') setActiveSection('health');
    else setActiveSection('marketplace');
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
      if (!requireAuth('pin an item to the map')) return;
      setCreateCoords(latLng);
    }
  };

  const handleCreatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createCoords || !newPinForm.title.trim()) return;
    const clampedDays = Math.min(365, Math.max(1, newPinForm.durationDays));
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + clampedDays * 86400000).toISOString();
    const pinId = `pin-${Date.now()}`;
    const isNewsKind = newPinForm.kind === 'news' || newPinForm.kind === 'emergency';
    const isRoomKind = newPinForm.kind === 'physical_room' || newPinForm.kind === 'online_room';
    const linkedNewsId = isNewsKind ? `news-${Date.now()}` : undefined;
    const linkedRoomId = isRoomKind ? `room-${Date.now()}` : undefined;

    const created: MapPin = {
      id: pinId,
      ownerUid: currentUser.uid,
      ownerUin: currentUser.uin,
      ownerName: currentUser.displayName,
      ownerAvatar: currentUser.avatarUrl,
      kind: newPinForm.kind,
      category: newPinForm.category,
      title: newPinForm.title.trim(),
      description: newPinForm.description.trim(),
      lat: createCoords.lat,
      lng: createCoords.lng,
      scope: newPinForm.scope,
      country: currentUser.country,
      city: currentUser.city,
      district: currentUser.district,
      priceKaram: Number(newPinForm.priceKaram) || 0,
      media: {
        text: newPinForm.description.trim(),
        videoUrl: newPinForm.videoUrl || undefined,
        imageUrl: newPinForm.imageUrl || undefined,
        documentUrl: newPinForm.documentUrl || undefined,
        linkUrl: newPinForm.linkUrl || undefined,
      },
      editLog: [],
      linkedEntityId: linkedNewsId || linkedRoomId,
      emergencyStatus: newPinForm.kind === 'emergency' ? 'active' : undefined,
      expiresAt,
      createdAt: nowIso,
      isMock: false,
    };
    await addOrUpdateMapPin(created);

    if (isRoomKind && linkedRoomId) {
      const roomItem = {
        id: linkedRoomId,
        title: created.title,
        category: created.category,
        roomScopeType: 'Public' as const,
        mode: (newPinForm.kind === 'physical_room' ? 'Physical' : 'Online') as 'Physical' | 'Online',
        areaScope: created.scope,
        country: created.country,
        city: created.city,
        district: created.district,
        lat: created.lat,
        lng: created.lng,
        leaderUid: currentUser.uid,
        leaderUin: currentUser.uin,
        leaderName: currentUser.displayName,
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
    }

    if (isNewsKind && linkedNewsId) {
      const hasMedia = Boolean(
        newPinForm.videoUrl || newPinForm.imageUrl || newPinForm.documentUrl || newPinForm.linkUrl
      );
      const newsItem: NewsPost = {
        id: linkedNewsId,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        ownerAvatar: currentUser.avatarUrl,
        title: created.title,
        text: created.description,
        category: created.category,
        scope: created.scope,
        country: created.country,
        city: created.city,
        district: created.district,
        lat: created.lat,
        lng: created.lng,
        isEmergency: newPinForm.kind === 'emergency',
        emergencyStatus: newPinForm.kind === 'emergency' ? 'active' : undefined,
        media: hasMedia
          ? {
              videoUrl: newPinForm.videoUrl || undefined,
              imageUrl: newPinForm.imageUrl || undefined,
              documentUrl: newPinForm.documentUrl || undefined,
              linkUrl: newPinForm.linkUrl || undefined,
            }
          : undefined,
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
    }

    setCreateCoords(null);
    setNewPinForm((f) => ({ ...f, title: '', description: '', videoUrl: '', imageUrl: '', documentUrl: '', linkUrl: '' }));
    showToast(`Pinned "${created.title}" to map (active ${clampedDays} days).`, 'success');
  };

  const locateAndPin = () => {
    if (!requireAuth('pin an item to the map')) return;
    if (!navigator.geolocation) {
      setCreateCoords({ lat: 21.5433, lng: 39.1728 });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setCreateCoords({ lat: Number(pos.coords.latitude.toFixed(5)), lng: Number(pos.coords.longitude.toFixed(5)) }),
      () => setCreateCoords({ lat: 21.5433, lng: 39.1728 })
    );
  };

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
                src={hoverImageUrl}
                alt={hoveredPin.title}
                referrerPolicy="no-referrer"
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
        <APIProvider apiKey={MAPS_API_KEY} libraries={['marker']} language="en">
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
            {filteredPins.map((pin) => (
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
                isAdmin={isAdminUser}
                hasChildParticipation={pinHasChildParticipation(pin)}
                onJumpSection={handleJumpSection}
                onEditPin={(target, nextMedia, summary, nextTitle) => {
                  const updatedTitle = nextTitle || target.title;
                  const updatedText = nextMedia.text || target.description;
                  const editEntry = {
                    editedAt: new Date().toISOString(),
                    editorName: currentUser.displayName,
                    editorUin: currentUser.uin,
                    summary,
                    previousText: target.description,
                  };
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
              />
            ))}
          </GoogleMap>
        </APIProvider>

        {/* Floating Pin & Emergency Controls (Bottom Left) */}
        <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-20 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={locateAndPin}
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
            onClick={() => void triggerEmergencySos()}
            className="bg-red-600 hover:bg-red-700 text-white px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl shadow-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" /> Emergency SOS
          </button>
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

      {/* Pin Creation Modal (from Right-Click or Floating Pin Button) */}
      {createCoords && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setCreateCoords(null)}
        >
          <form
            onSubmit={handleCreatePin}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg ak-surface border rounded-xl shadow-2xl p-5 space-y-3 text-sm max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[var(--ak-border)] pb-2">
              <div>
                <h3 className="font-cinzel font-bold text-base">Pin Creation on Akrmna Map</h3>
                <p className="text-xs font-mono-num ak-text-muted">
                  Coordinates: {createCoords.lat.toFixed(5)}, {createCoords.lng.toFixed(5)}
                </p>
              </div>
              <button type="button" onClick={() => setCreateCoords(null)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="font-medium">What to Pin</span>
                <select
                  value={newPinForm.kind}
                  onChange={(e) => setNewPinForm((f) => ({ ...f, kind: e.target.value as MapPinKind }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                >
                  {Object.entries(MAP_PIN_COLORS).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-medium">Category (22 Economic Categories)</span>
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

              <label className="block space-y-1 sm:col-span-2">
                <span className="font-medium">Title</span>
                <input
                  type="text"
                  required
                  placeholder="e.g., Al-Marwah Tech Mentorship Room / Fresh Bakery Service"
                  value={newPinForm.title}
                  onChange={(e) => setNewPinForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>

              <label className="block space-y-1 sm:col-span-2">
                <span className="font-medium">Description & Order Info</span>
                <textarea
                  rows={2}
                  required
                  placeholder="Describe service, room schedule, or order specifications..."
                  value={newPinForm.description}
                  onChange={(e) => setNewPinForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium">Area Scope</span>
                <select
                  value={newPinForm.scope}
                  onChange={(e) => setNewPinForm((f) => ({ ...f, scope: e.target.value as AreaScope }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                >
                  <option value="House">House</option>
                  <option value="District">District</option>
                  <option value="City">City</option>
                  <option value="Country">Country</option>
                  <option value="Global">Global</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-medium">Price (Karam)</span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={newPinForm.priceKaram}
                  onChange={(e) => setNewPinForm((f) => ({ ...f, priceKaram: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>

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
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateCoords(null)}
                className="px-4 py-2 rounded-lg border border-[var(--ak-border)] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg ak-gold-btn text-xs cursor-pointer">
                Publish Pin to Map
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
