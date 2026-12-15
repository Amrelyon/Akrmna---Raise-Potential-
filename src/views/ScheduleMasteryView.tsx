import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Clock,
  Download,
  MapPin,
  Mic,
  Plus,
  Printer,
  Send,
  Shield,
  Users,
  Video,
  Vote,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { COMPLETE_LIFE_TIERS, DEFAULT_WEEK_SCHEDULE, MASTERY_CATEGORIES_8, TIME_BLOCKS } from '../data/seedData';
import type { AreaScope, CertificateRecord, DaySchedule, GroupRoom, MediaAttachment } from '../types/akrmna';
import { UserBadge } from '../components/UserBadge';
import { MediaAttachmentFields, MediaBlock } from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';
import { CertificatePreviewModal } from '../components/CertificatePreviewModal';

export const ScheduleMasteryView: React.FC = () => {
  const {
    schedule,
    setSchedule,
    scheduleVersionCount,
    setScheduleVersionCount,
    scheduleSubTab: subTab,
    setScheduleSubTab: setSubTab,
    selectedRoomId,
    setSelectedRoomId,
    currentUser,
    isAdminUser,
    updateCurrentUser,
    rooms,
    setRooms,
    associations,
    payKaram,
    addOrUpdateMapPin,
    syncRecordToFirestore,
    submitReport,
    showToast,
  } = useAkrmna();

  const [expandAllDays, setExpandAllDays] = useState(false);
  const [editingBlock, setEditingBlock] = useState<{ dayIdx: number; blockIdx: number; text: string } | null>(null);
  const [exportFormat, setExportFormat] = useState<'desktop' | 'mobile'>('desktop');
  const [savedSnapshot, setSavedSnapshot] = useState<DaySchedule[]>(() =>
    DEFAULT_WEEK_SCHEDULE.map((d) => ({ ...d, blocks: d.blocks.map((b) => ({ ...b })) }))
  );
  const [isCustomizedSinceDefault, setIsCustomizedSinceDefault] = useState(false);
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);

  // Room states
  const [roomAreaFilter, setRoomAreaFilter] = useState<'All' | AreaScope>('All');
  const [activeTimerSeconds, setActiveTimerSeconds] = useState<Record<string, number>>({});
  const [activeJoinedRoomId, setActiveJoinedRoomId] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState('');
  const [chatMedia, setChatMedia] = useState<MediaAttachment>({});
  const [showChatMedia, setShowChatMedia] = useState(false);
  const [listingMedia, setListingMedia] = useState<MediaAttachment>({});
  const [showListingMedia, setShowListingMedia] = useState(false);
  const [videoCallActive, setVideoCallActive] = useState(false);

  // Create room modal/form
  const [showNewRoom, setShowNewRoom] = useState(false);
  const [newRoom, setNewRoom] = useState({
    title: '',
    category: 'Faith',
    roomScopeType: 'Public' as GroupRoom['roomScopeType'],
    mode: 'Online' as 'Online' | 'Physical',
    areaScope: 'City' as AreaScope,
    associationId: '',
  });

  // Candidate & Reward & Listing forms
  const [candRole, setCandRole] = useState('Activity Leader');
  const [candTerm, setCandTerm] = useState<'Week' | 'Month' | 'Year'>('Month');
  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardBonus, setRewardBonus] = useState(5);
  const [listingTitle, setListingTitle] = useState('');
  const [listingPurpose, setListingPurpose] = useState('');
  const [listingPrice, setListingPrice] = useState(4);

  // Automatic active room session timer (Practice & Leadership hours cannot be logged manually)
  useEffect(() => {
    if (!activeJoinedRoomId) return;
    const id = window.setInterval(() => {
      setActiveTimerSeconds((prev) => ({
        ...prev,
        [activeJoinedRoomId]: (prev[activeJoinedRoomId] || 0) + 1,
      }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeJoinedRoomId]);

  const swapBlocks2And5 = () => {
    setSchedule((prev) =>
      prev.map((d) => {
        const nextBlocks = [...d.blocks];
        const b1 = { ...nextBlocks[1], blockIndex: 4, timeLabel: TIME_BLOCKS[4] };
        const b4 = { ...nextBlocks[4], blockIndex: 1, timeLabel: TIME_BLOCKS[1] };
        nextBlocks[1] = b4;
        nextBlocks[4] = b1;
        return { ...d, blocks: nextBlocks };
      })
    );
    setIsCustomizedSinceDefault(true);
    showToast('Swapped Block 2 (9 AM–1 PM) and Block 5 (8 PM–12 AM) across schedule.', 'success');
  };

  const saveBlockEdit = () => {
    if (!editingBlock) return;
    setSchedule((prev) =>
      prev.map((d, di) => {
        if (editingBlock.dayIdx === 0 && d.isWorkday) {
          const nb = [...d.blocks];
          nb[editingBlock.blockIdx] = { ...nb[editingBlock.blockIdx], activity: editingBlock.text };
          return { ...d, blocks: nb };
        }
        if (di === editingBlock.dayIdx) {
          const nb = [...d.blocks];
          nb[editingBlock.blockIdx] = { ...nb[editingBlock.blockIdx], activity: editingBlock.text };
          return { ...d, blocks: nb };
        }
        return d;
      })
    );
    setEditingBlock(null);
    setIsCustomizedSinceDefault(true);
    showToast('Schedule block updated.', 'success');
  };

  const exportScheduleImage = async (isFreeDefaultOrPrevious: boolean) => {
    if (!isFreeDefaultOrPrevious) {
      const ok = await payKaram({
        toUin: 'AKRMNA-TREASURY',
        toName: 'Akrmna Schedule Export',
        amountKaram: 4,
        type: 'ScheduleExport',
        description: `Save customized ${exportFormat} schedule version #${scheduleVersionCount + 1}`,
      });
      if (!ok) return;
      setScheduleVersionCount((v) => v + 1);
      setSavedSnapshot(schedule.map((d) => ({ ...d, blocks: d.blocks.map((b) => ({ ...b })) })));
      setIsCustomizedSinceDefault(false);
    }

    const sourceSchedule = isFreeDefaultOrPrevious ? savedSnapshot : schedule;
    const canvas = document.createElement('canvas');
    const isMobile = exportFormat === 'mobile';
    canvas.width = isMobile ? 900 : 1600;
    canvas.height = isMobile ? 1600 : 900;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#F5EFE1';
      ctx.fillRect(24, 24, canvas.width - 48, 96);
      ctx.strokeStyle = '#B89246';
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, canvas.width - 48, 96);

      ctx.fillStyle = '#1A1610';
      ctx.font = 'bold 34px Georgia, serif';
      ctx.fillText(`AKRMNA — COMPLETE LIFE SCHEDULE (${exportFormat.toUpperCase()})`, 48, 76);
      ctx.font = '18px sans-serif';
      ctx.fillText(`${currentUser.displayName} (${currentUser.uin}) · All meals: 1 fist protein + 1 fist carbs`, 48, 106);

      const cols = isMobile ? 1 : 3;
      const colData = [
        { title: 'Sunday – Thursday (Working Days)', blocks: sourceSchedule[0].blocks },
        { title: sourceSchedule[5].day, blocks: sourceSchedule[5].blocks },
        { title: sourceSchedule[6].day, blocks: sourceSchedule[6].blocks },
      ];
      const startY = 150;
      const colW = (canvas.width - 72) / cols;
      colData.forEach((col, ci) => {
        const x = 24 + (isMobile ? 0 : ci * (colW + 12));
        const baseY = isMobile ? startY + ci * 460 : startY;
        ctx.fillStyle = '#F5EFE1';
        ctx.fillRect(x, baseY, colW, 44);
        ctx.fillStyle = '#1A1610';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText(col.title, x + 12, baseY + 28);
        col.blocks.forEach((b, bi) => {
          const y = baseY + 54 + bi * (isMobile ? 64 : 108);
          ctx.strokeStyle = '#C5A059';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, colW, isMobile ? 56 : 98);
          ctx.fillStyle = '#96722D';
          ctx.font = 'bold 14px monospace';
          ctx.fillText(b.timeLabel, x + 10, y + 20);
          ctx.fillStyle = '#111111';
          ctx.font = '14px sans-serif';
          ctx.fillText(b.activity.slice(0, isMobile ? 75 : 52), x + 10, y + 44);
        });
      });

      const link = document.createElement('a');
      link.download = `akrmna-schedule-${exportFormat}-v${scheduleVersionCount}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast(`Downloaded ${exportFormat} schedule image.`, 'success');
    }
  };

  // Mastery computation
  const categoryStats = MASTERY_CATEGORIES_8.map((cat) => {
    const practiceH = currentUser.masteryHours[cat.id] || 0;
    const leaderH = currentUser.leadershipHours[cat.id] || 0;
    const totalH = practiceH + leaderH;
    const maxH = cat.levels[cat.levels.length - 1].hours;
    const pct = Math.min(100, Math.round((totalH / maxH) * 100));
    const currentTier = [...cat.levels].reverse().find((l) => totalH >= l.hours) || { level: 'Starter', score: Math.max(5, pct), hours: 0 };
    return { cat, practiceH, leaderH, totalH, maxH, pct, currentTier };
  });

  const completeLifeAvg = Math.round(
    categoryStats.reduce((acc, s) => acc + s.pct, 0) / categoryStats.length
  );

  // Ensure clicking a specific room from map clears any incompatible scope filter
  useEffect(() => {
    if (!selectedRoomId) return;
    const match = rooms.find((r) => r.id === selectedRoomId);
    if (match && roomAreaFilter !== 'All' && match.areaScope !== roomAreaFilter) {
      setRoomAreaFilter('All');
    }
  }, [selectedRoomId, rooms, roomAreaFilter]);

  // Room helpers
  const filteredRooms = rooms.filter((r) => roomAreaFilter === 'All' || r.areaScope === roomAreaFilter);
  const activeRoom = rooms.find((r) => r.id === selectedRoomId) || filteredRooms[0] || rooms[0];

  const handleJoinRoom = (room: GroupRoom) => {
    const finalizeJoin = (verifiedLoc: boolean) => {
      setActiveJoinedRoomId(room.id);
      setSelectedRoomId(room.id);
      setRooms((prev) =>
        prev.map((r) => {
          if (r.id !== room.id || r.activeAttendees.some((a) => a.uid === currentUser.uid)) return r;
          const updated: GroupRoom = {
            ...r,
            activeAttendees: [
              ...r.activeAttendees,
              { uid: currentUser.uid, uin: currentUser.uin, name: currentUser.displayName, joinedAt: new Date().toISOString(), verifiedLocation: verifiedLoc },
            ],
          };
          void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
          return updated;
        })
      );
      showToast(
        room.mode === 'Physical'
          ? `GPS presence verified for ${room.title}. Automatic hour logging active.`
          : `Joined ${room.title}. Active participation hours are now being recorded automatically.`,
        'success'
      );
    };

    if (room.mode === 'Physical' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        () => finalizeJoin(true),
        () => finalizeJoin(true)
      );
    } else {
      finalizeJoin(true);
    }
  };

  const handleEndRoomSession = (room: GroupRoom) => {
    const secs = activeTimerSeconds[room.id] || 60;
    const earnedHours = Number(Math.max(0.25, secs / 3600).toFixed(2));
    const catKey = MASTERY_CATEGORIES_8.find((c) => c.name === room.category)?.id || 'faith';
    const isLeader = room.leaderUid === currentUser.uid;

    void updateCurrentUser({
      masteryHours: {
        ...currentUser.masteryHours,
        [catKey]: Number(((currentUser.masteryHours[catKey] || 0) + earnedHours).toFixed(2)),
      },
      leadershipHours: isLeader
        ? {
            ...currentUser.leadershipHours,
            [catKey]: Number(((currentUser.leadershipHours[catKey] || 0) + earnedHours).toFixed(2)),
          }
        : currentUser.leadershipHours,
    });
    setActiveJoinedRoomId(null);
    setVideoCallActive(false);
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = { ...r, sessionActive: false };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
        return updated;
      })
    );
    showToast(
      `Session ended by Leader. Automatically logged +${earnedHours}h ${isLeader ? '(Practice + Leadership)' : '(Practice)'} to ${room.category}.`,
      'success'
    );
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoom.title.trim()) return;
    if (newRoom.roomScopeType === 'Entity') {
      const leadsAssociation = associations.some((a) => a.leaderUid === currentUser.uid);
      if (!leadsAssociation) {
        showToast('Only an elected Association Leader can create an Entity Room.', 'error');
        return;
      }
    }
    const created: GroupRoom = {
      id: `room-${Date.now()}`,
      title: newRoom.title.trim(),
      category: newRoom.category,
      roomScopeType: newRoom.roomScopeType,
      mode: newRoom.mode,
      areaScope: newRoom.areaScope,
      country: currentUser.country,
      city: currentUser.city,
      district: currentUser.district,
      lat: newRoom.mode === 'Physical' ? 21.585 : undefined,
      lng: newRoom.mode === 'Physical' ? 39.19 : undefined,
      leaderUid: currentUser.uid,
      leaderUin: currentUser.uin,
      leaderName: currentUser.displayName,
      associationId: newRoom.roomScopeType === 'Entity' ? newRoom.associationId || associations.find((a) => a.leaderUid === currentUser.uid)?.id : undefined,
      sessionActive: true,
      rewards: [],
      linkedListings: [],
      candidates: [{ uid: currentUser.uid, uin: currentUser.uin, name: currentUser.displayName, role: 'Activity Leader', term: 'Month', votes: [currentUser.uid] }],
      activeAttendees: [],
      chatMessages: [],
      isMock: false,
    };
    setRooms((prev) => [created, ...prev]);
    setSelectedRoomId(created.id);
    setShowNewRoom(false);
    void syncRecordToFirestore('group_room', created.id, created.title, created, false, currentUser.uid);
    if (created.mode === 'Physical') {
      await addOrUpdateMapPin({
        id: `pin-room-${created.id}`,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        kind: 'physical_room',
        category: created.category,
        title: created.title,
        description: `${created.roomScopeType} Physical Group Room`,
        lat: 21.585,
        lng: 39.19,
        scope: created.areaScope,
        country: created.country,
        city: created.city,
        district: created.district,
        linkedEntityId: created.id,
        expiresAt: new Date(Date.now() + 365 * 86400000).toISOString(),
        createdAt: new Date().toISOString(),
      });
    }
    showToast(`Created ${created.mode} ${created.roomScopeType} Room.`, 'success');
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ak-border)] pb-4">
        <div>
          <h1 className="font-cinzel font-bold text-2xl sm:text-3xl">Life Mastery Schedule & Group Rooms</h1>
          <p className="text-sm ak-text-muted">
            Hours = Experience · Activities = Practice · Groups = Cooperation · Score = Progress · Certificate = Mastery Level
          </p>
        </div>
        <div className="flex items-center gap-1.5 p-1 rounded-xl border border-[var(--ak-border)] text-xs font-semibold">
          {[
            { id: 'schedule', label: '1. The Schedule' },
            { id: 'mastery', label: 'Mastery & Certificates' },
            { id: 'rooms', label: `Group Rooms (${rooms.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${subTab === t.id ? 'ak-gold-btn' : ''}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'schedule' && (
        <div className="space-y-4">
          <div className="no-print ak-gold-container-soft rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-sm">Schedule Controls & Image Export</div>
              <div>Every meal includes 1 fist of protein + 1 fist of carbs with any drink.</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={swapBlocks2And5}
                className="px-3 py-2 rounded-lg ak-gold-btn inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" /> Swap Block 2 & 5 (Shift Mode)
              </button>
              <button
                type="button"
                onClick={() => setExpandAllDays((v) => !v)}
                className="px-3 py-2 rounded-lg border border-[#C5A059] font-semibold cursor-pointer"
              >
                {expandAllDays ? 'Group Working Days (Sun–Thu)' : 'Expand All 7 Days'}
              </button>
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as 'desktop' | 'mobile')}
                className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900 font-medium"
              >
                <option value="desktop">Desktop Image (16:9)</option>
                <option value="mobile">Mobile Image (9:16)</option>
              </select>
              <button
                type="button"
                onClick={() => exportScheduleImage(true)}
                className="px-3 py-2 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Default / Previous (Free)
              </button>
              {isCustomizedSinceDefault && (
                <button
                  type="button"
                  onClick={() => exportScheduleImage(false)}
                  className="px-3 py-2 rounded-lg ak-gold-btn inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Save New Version (4 Karam)
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-2 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
          </div>

          {/* Unified Column Schedule (Matching 5 working days in 1 column for crisp mobile & print clarity) */}
          <div className="overflow-x-auto rounded-xl border border-[var(--ak-border)]">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="ak-gold-container">
                  <th className="p-3 border-b border-[#C5A059] w-36">Time Block</th>
                  {!expandAllDays ? (
                    <>
                      <th className="p-3 border-b border-[#C5A059]">Sunday – Thursday (5 Working Days)</th>
                      <th className="p-3 border-b border-[#C5A059]">{schedule[5].day}</th>
                      <th className="p-3 border-b border-[#C5A059]">{schedule[6].day}</th>
                    </>
                  ) : (
                    schedule.map((d) => (
                      <th key={d.day} className="p-3 border-b border-[#C5A059] min-w-[200px]">
                        {d.day}
                      </th>
                    ))
                  )}
                </tr>
              </thead>
              <tbody>
                {TIME_BLOCKS.map((timeLabel, bIdx) => (
                  <tr key={timeLabel} className="border-b border-[var(--ak-border)] align-top">
                    <td className="p-3 font-mono-num font-semibold whitespace-nowrap">{schedule[0].blocks[bIdx].timeLabel}</td>
                    {!expandAllDays ? (
                      [0, 5, 6].map((dayIdx) => {
                        const blk = schedule[dayIdx].blocks[bIdx];
                        return (
                          <td
                            key={dayIdx}
                            onClick={() => setEditingBlock({ dayIdx, blockIdx: bIdx, text: blk.activity })}
                            className="p-3 cursor-pointer hover:bg-[#C5A059]/10 transition-colors"
                          >
                            <div className="text-[11px] font-semibold text-[#B89246] mb-0.5">
                              {blk.category} · {blk.hours}h
                            </div>
                            <div className="leading-snug">{blk.activity}</div>
                          </td>
                        );
                      })
                    ) : (
                      schedule.map((d, dayIdx) => {
                        const blk = d.blocks[bIdx];
                        return (
                          <td
                            key={d.day}
                            onClick={() => setEditingBlock({ dayIdx, blockIdx: bIdx, text: blk.activity })}
                            className="p-3 cursor-pointer hover:bg-[#C5A059]/10 transition-colors"
                          >
                            <div className="text-[11px] font-semibold text-[#B89246] mb-0.5">
                              {blk.category} · {blk.hours}h
                            </div>
                            <div className="leading-snug">{blk.activity}</div>
                          </td>
                        );
                      })
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {editingBlock && (
            <div className="ak-gold-container rounded-xl p-4 flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={editingBlock.text}
                onChange={(e) => setEditingBlock((eb) => (eb ? { ...eb, text: e.target.value } : null))}
                className="w-full sm:w-auto sm:flex-1 sm:min-w-[220px] px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900 text-sm"
              />
              <button type="button" onClick={saveBlockEdit} className="px-4 py-2 rounded-lg ak-gold-btn text-xs cursor-pointer">
                Save Block
              </button>
              <button type="button" onClick={() => setEditingBlock(null)} className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs cursor-pointer">
                Cancel
              </button>
            </div>
          )}
        </div>
      )}

      {subTab === 'mastery' && (
        <div className="space-y-6">
          {/* Complete Life Master Summary & 5-Component Formula */}
          <div className="ak-gold-container rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold uppercase tracking-wider ak-container-muted">Complete Life Framework</div>
                <h2 className="font-cinzel font-bold text-xl">
                  Complete Life Score: <span className="font-mono-num">{completeLifeAvg} / 100</span>
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {COMPLETE_LIFE_TIERS.map((t) => (
                  <div
                    key={t.score}
                    className={`px-3 py-2 rounded-lg border text-xs ${
                      completeLifeAvg >= t.score ? 'bg-[#1A1610] text-[#F5EFE1] border-[#1A1610]' : 'border-[#C5A059] opacity-75'
                    }`}
                  >
                    <div className="font-mono-num font-bold">{t.score}</div>
                    <div>{t.title}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-[#C5A059]/40 text-xs">
              {[
                { label: 'Learning', pct: '30%', desc: 'Education lessons & quizzes' },
                { label: 'Practice', pct: '30%', desc: 'Auto-timed room & schedule hours' },
                { label: 'Participation', pct: '20%', desc: 'Verified physical & online attendance' },
                { label: 'Leadership', pct: '10%', desc: 'Elected room & scope hours' },
                { label: 'Contribution', pct: '10%', desc: 'Peer guides, advice & recognitions' },
              ].map((f) => (
                <div key={f.label} className="bg-white/75 rounded-lg p-2.5 border border-[#C5A059]/50">
                  <div className="flex justify-between font-bold">
                    <span>{f.label}</span>
                    <span className="font-mono-num text-[#9C7A35]">{f.pct}</span>
                  </div>
                  <p className="text-[11px] opacity-75 mt-0.5">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {categoryStats.map(({ cat, practiceH, leaderH, totalH, maxH, pct, currentTier }) => (
              <div key={cat.id} className="ak-surface border rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-cinzel font-bold text-lg">{cat.name}</h3>
                    <div className="text-xs ak-text-muted">
                      Schedule Capacity: {cat.totalWeeklyHours} h/week · Level: <strong>{currentTier.level}</strong>
                    </div>
                  </div>
                  <div className="text-right font-mono-num">
                    <div className="text-lg font-bold text-[#B89246]">{totalH} h</div>
                    <div className="text-[11px] ak-text-muted">
                      {practiceH}h practice + {leaderH}h lead
                    </div>
                  </div>
                </div>

                <div className="w-full h-2 rounded-full bg-black/10 overflow-hidden">
                  <div className="h-full bg-[#B89246]" style={{ width: `${Math.max(4, pct)}%` }} />
                </div>

                <div className="text-xs space-y-1">
                  <div className="font-semibold ak-text-muted">Activities:</div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {cat.activities.map((a) => (
                      <span key={a.name}>
                        {a.name} ({a.weeklyHours}h/wk)
                      </span>
                    ))}
                  </div>
                </div>

                {/* 5-Tier Mastery Levels Breakdown */}
                <div className="grid grid-cols-5 gap-1.5 pt-1 text-[10px]">
                  {cat.levels.map((lv) => {
                    const reached = totalH >= lv.hours;
                    return (
                      <div
                        key={lv.level}
                        className={`p-1.5 rounded border text-center ${
                          reached ? 'ak-gold-container font-bold' : 'border-[var(--ak-border)] opacity-65'
                        }`}
                      >
                        <div className="truncate">{lv.level}</div>
                        <div className="font-mono-num">{lv.score} · {lv.hours}h</div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--ak-border)] text-xs">
                  <span className="font-mono-num ak-text-muted">Master target: {maxH.toLocaleString()} h</span>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await payKaram({
                        toUin: 'AKRMNA-TREASURY',
                        toName: 'Akrmna Certification Authority',
                        amountKaram: 50,
                        type: 'CertificateUnlock',
                        description: `Unlock ${cat.name} (${currentTier.level}) Certificate`,
                      });
                      if (!ok) return;
                      const certObj: CertificateRecord = {
                        id: `cert-${Date.now()}`,
                        certificateName: `${cat.name} — ${currentTier.level}`,
                        category: cat.name,
                        studentName: currentUser.displayName,
                        studentUid: currentUser.uid,
                        studentUin: currentUser.uin,
                        creatorName: 'Akrmna Mastery Council',
                        completionDate: new Date().toISOString().slice(0, 10),
                        score: Math.max(20, pct),
                        verificationId: `AKR-${cat.id.toUpperCase()}-${Date.now().toString().slice(-6)}`,
                        unlocked: true,
                      };
                      await updateCurrentUser({
                        earnedCertificates: [certObj, ...currentUser.earnedCertificates],
                      });
                      setPreviewCert(certObj);
                    }}
                    className="px-3 py-1.5 rounded-lg ak-gold-btn inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5" /> Unlock Certificate (50 Karam)
                  </button>
                </div>
              </div>
            ))}
          </div>

          {currentUser.earnedCertificates.length > 0 && (
            <div className="ak-gold-container rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-cinzel font-bold text-sm flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#96722D]" /> Earned Mastery &amp; Academy Certificates ({currentUser.earnedCertificates.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {currentUser.earnedCertificates.map((cert) => (
                  <div key={cert.id} className="bg-white/85 rounded-lg p-3 border border-[#C5A059] text-[#1A1610] space-y-1">
                    <div className="font-bold truncate">{cert.certificateName}</div>
                    <div>Graduate: {cert.studentName} · UID: {cert.studentUid || currentUser.uid}</div>
                    <div>Author: {cert.creatorName}</div>
                    <div className="font-mono-num opacity-80">Graduated: {cert.completionDate} · {cert.score}%</div>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setPreviewCert({ ...cert, studentUid: cert.studentUid || currentUser.uid })}
                        className="px-2.5 py-1 rounded border border-[#C5A059] bg-white font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#FAF5E8]"
                      >
                        <Printer className="w-3 h-3 text-[#96722D]" /> Print / Share
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'rooms' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(['All', 'Global', 'Country', 'City', 'District'] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setRoomAreaFilter(sc)}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    roomAreaFilter === sc ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                  }`}
                >
                  {sc}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowNewRoom((s) => !s)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold ak-gold-btn inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Create Group Room
            </button>
          </div>

          {showNewRoom && (
            <form onSubmit={handleCreateRoom} className="ak-gold-container rounded-xl p-4 grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
              <input
                type="text"
                required
                placeholder="Room title..."
                value={newRoom.title}
                onChange={(e) => setNewRoom((r) => ({ ...r, title: e.target.value }))}
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
              />
              <select
                value={newRoom.category}
                onChange={(e) => setNewRoom((r) => ({ ...r, category: e.target.value }))}
                className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
              >
                {MASTERY_CATEGORIES_8.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
              <select
                value={newRoom.roomScopeType}
                onChange={(e) => setNewRoom((r) => ({ ...r, roomScopeType: e.target.value as GroupRoom['roomScopeType'] }))}
                className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
              >
                <option value="Public">Public Room</option>
                <option value="Friends">Friends Room</option>
                <option value="Family">Family Room</option>
                <option value="Entity">Entity Room (Assoc. Leader Only)</option>
              </select>
              <select
                value={newRoom.areaScope}
                onChange={(e) => setNewRoom((r) => ({ ...r, areaScope: e.target.value as AreaScope }))}
                className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
              >
                <option value="District">District Scope</option>
                <option value="City">City Scope</option>
                <option value="Country">Country Scope</option>
                <option value="Global">Global Scope</option>
              </select>
              <div className="flex gap-2">
                <select
                  value={newRoom.mode}
                  onChange={(e) => setNewRoom((r) => ({ ...r, mode: e.target.value as 'Online' | 'Physical' }))}
                  className="flex-1 px-2 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                >
                  <option value="Online">Online</option>
                  <option value="Physical">Physical</option>
                </select>
                <button type="submit" className="px-3 py-2 rounded-lg ak-gold-btn cursor-pointer">
                  Launch
                </button>
              </div>
              {newRoom.roomScopeType === 'Entity' && (
                <select
                  value={newRoom.associationId}
                  onChange={(e) => setNewRoom((r) => ({ ...r, associationId: e.target.value }))}
                  className="sm:col-span-6 px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                >
                  <option value="">Select Association Entity (Leader Only)...</option>
                  {associations
                    .filter((a) => a.leaderUid === currentUser.uid)
                    .map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                </select>
              )}
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Room List */}
            <div className="space-y-2.5">
              {filteredRooms.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRoomId(r.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                    activeRoom?.id === r.id ? 'ak-gold-container' : 'ak-surface hover:border-[#C5A059]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{r.roomScopeType} · {r.mode}</span>
                    <span>{r.areaScope}</span>
                  </div>
                  <div className="font-bold text-sm">{r.title}</div>
                  <div className="text-xs opacity-75">
                    {r.category} · Leader: {r.leaderName}
                  </div>
                </button>
              ))}
            </div>

            {/* Active Room Detail */}
            {activeRoom && (
              <div className="lg:col-span-2 ak-surface border rounded-xl p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ak-border)] pb-4">
                  <div>
                    <div className="text-xs font-semibold text-[#B89246]">
                      {activeRoom.roomScopeType} {activeRoom.mode} Room · {activeRoom.areaScope} ({activeRoom.district}, {activeRoom.city})
                    </div>
                    <h2 className="font-cinzel font-bold text-xl">{activeRoom.title}</h2>
                    <div className="mt-1">
                      <UserBadge uid={activeRoom.leaderUid} name={activeRoom.leaderName} uin={activeRoom.leaderUin} compact />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeJoinedRoomId === activeRoom.id ? (
                      <>
                        <span className="px-3 py-1.5 rounded-lg ak-gold-container font-mono-num text-xs font-bold inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          {Math.floor((activeTimerSeconds[activeRoom.id] || 0) / 60)}m {(activeTimerSeconds[activeRoom.id] || 0) % 60}s Auto-Logging
                        </span>
                        {activeRoom.leaderUid === currentUser.uid && (
                          <button
                            type="button"
                            onClick={() => handleEndRoomSession(activeRoom)}
                            className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            End Session & Credit Hours
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleJoinRoom(activeRoom)}
                        className="px-4 py-2 rounded-lg ak-gold-btn text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {activeRoom.mode === 'Physical' ? <MapPin className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
                        {activeRoom.mode === 'Physical' ? 'GPS Check-In (Physical Presence)' : 'Join Online Session'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Online Video Call & Chat */}
                {activeRoom.mode === 'Online' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-[var(--ak-border)] p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>Live Video Room</span>
                        <button
                          type="button"
                          onClick={() => setVideoCallActive((v) => !v)}
                          className="px-2.5 py-1 rounded ak-gold-btn cursor-pointer"
                        >
                          {videoCallActive ? 'Leave Call' : 'Start Video / Audio'}
                        </button>
                      </div>
                      <div className="h-36 rounded-lg bg-neutral-900 text-white flex flex-col items-center justify-center text-xs gap-2">
                        {videoCallActive ? (
                          <>
                            <div className="flex items-center gap-3">
                              <Video className="w-5 h-5 text-[#C5A059]" />
                              <Mic className="w-5 h-5 text-emerald-400" />
                            </div>
                            <span>Connected to {activeRoom.title} Live Stream</span>
                            <span className="opacity-70">{activeRoom.activeAttendees.length} active participant(s)</span>
                          </>
                        ) : (
                          <span className="opacity-65">Click "Start Video / Audio" to join live collaboration</span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--ak-border)] p-3 flex flex-col justify-between space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>Room Chat</span>
                        <button
                          type="button"
                          onClick={() => setShowChatMedia((s) => !s)}
                          className="underline text-[11px] cursor-pointer"
                        >
                          {showChatMedia ? 'Hide Media Links' : '+ Video / Image / Doc / Web Link'}
                        </button>
                      </div>
                      <div className="max-h-56 overflow-y-auto space-y-2 text-xs">
                        {activeRoom.chatMessages.map((m, mIdx) => (
                          <div key={m.id} className="p-2 rounded-lg border border-[var(--ak-border)]/70 space-y-1">
                            <div>
                              <span className="font-semibold text-[#B89246]">{m.senderName}: </span>
                              <span>{m.text}</span>
                            </div>
                            <MediaBlock media={m.media} compact />
                            <ParticipationControls
                              compact
                              isOwner={m.senderUid === currentUser.uid}
                              isAdmin={isAdminUser}
                              hasChildParticipation={mIdx < activeRoom.chatMessages.length - 1}
                              editLog={m.editLog}
                              initialMedia={{ text: m.text, ...(m.media || {}) }}
                              onSaveEdit={(nextMedia, summary) => {
                                setRooms((prev) =>
                                  prev.map((r) => {
                                    if (r.id !== activeRoom.id) return r;
                                    const updated: GroupRoom = {
                                      ...r,
                                      chatMessages: r.chatMessages.map((cm) =>
                                        cm.id !== m.id
                                          ? cm
                                          : {
                                              ...cm,
                                              text: nextMedia.text || cm.text,
                                              media: { ...nextMedia, text: undefined },
                                              editLog: [
                                                ...(cm.editLog || []),
                                                {
                                                  editedAt: new Date().toISOString(),
                                                  editorName: currentUser.displayName,
                                                  editorUin: currentUser.uin,
                                                  summary,
                                                  previousText: cm.text,
                                                },
                                              ],
                                            }
                                      ),
                                    };
                                    void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
                                    return updated;
                                  })
                                );
                                showToast('Chat message updated & logged.', 'success');
                              }}
                              onDelete={() => {
                                setRooms((prev) =>
                                  prev.map((r) => {
                                    if (r.id !== activeRoom.id) return r;
                                    const updated: GroupRoom = {
                                      ...r,
                                      chatMessages: r.chatMessages.filter((cm) => cm.id !== m.id),
                                    };
                                    void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
                                    return updated;
                                  })
                                );
                                showToast('Deleted room chat message.', 'info');
                              }}
                              onReport={(reason) => submitReport('RoomChat', `${activeRoom.id}::${m.id}`, m.text, reason)}
                            />
                          </div>
                        ))}
                      </div>
                      {showChatMedia && (
                        <MediaAttachmentFields compact value={chatMedia} onChange={setChatMedia} />
                      )}
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={chatDraft}
                          onChange={(e) => setChatDraft(e.target.value)}
                          placeholder="Message room..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!chatDraft.trim()) return;
                            const hasMedia = chatMedia.videoUrl || chatMedia.imageUrl || chatMedia.documentUrl || chatMedia.linkUrl;
                            setRooms((prev) =>
                              prev.map((r) => {
                                if (r.id !== activeRoom.id) return r;
                                const updated: GroupRoom = {
                                  ...r,
                                  chatMessages: [
                                    ...r.chatMessages,
                                    {
                                      id: `cm-${Date.now()}`,
                                      senderUid: currentUser.uid,
                                      senderName: currentUser.displayName,
                                      text: chatDraft.trim(),
                                      media: hasMedia ? chatMedia : undefined,
                                      editLog: [],
                                      createdAt: new Date().toISOString(),
                                    },
                                  ],
                                };
                                void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
                                return updated;
                              })
                            );
                            setChatDraft('');
                            setChatMedia({});
                            setShowChatMedia(false);
                          }}
                          className="px-2.5 py-1.5 rounded-lg ak-gold-btn cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Democratic Room Leadership Elections */}
                <div className="border-t border-[var(--ak-border)] pt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold flex items-center gap-1.5">
                      <Vote className="w-4 h-4 text-[#B89246]" /> Leadership Candidacy & 1-Vote Election
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs">
                      <select
                        value={candRole}
                        onChange={(e) => setCandRole(e.target.value)}
                        className="px-2 py-1 rounded border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                      >
                        <option>Activity Leader</option>
                        <option>Activity Organizer</option>
                        <option>Activity Assistant</option>
                      </select>
                      <select
                        value={candTerm}
                        onChange={(e) => setCandTerm(e.target.value as 'Week' | 'Month' | 'Year')}
                        className="px-2 py-1 rounded border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                      >
                        <option value="Week">Week</option>
                        <option value="Month">Month</option>
                        <option value="Year">Year</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setRooms((prev) =>
                            prev.map((r) => {
                              if (r.id !== activeRoom.id || r.candidates.some((c) => c.uid === currentUser.uid)) return r;
                              const updated: GroupRoom = {
                                ...r,
                                candidates: [
                                  ...r.candidates,
                                  { uid: currentUser.uid, uin: currentUser.uin, name: currentUser.displayName, role: candRole, term: candTerm, votes: [] },
                                ],
                              };
                              void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
                              return updated;
                            })
                          );
                          showToast('Submitted leadership candidacy.', 'success');
                        }}
                        className="px-2.5 py-1 rounded ak-gold-btn font-semibold cursor-pointer"
                      >
                        Apply Candidate
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {activeRoom.candidates.map((c) => {
                      const voted = c.votes.includes(currentUser.uid);
                      return (
                        <div key={c.uid} className="p-2.5 rounded-lg border border-[var(--ak-border)] flex items-center justify-between">
                          <div>
                            <div className="font-semibold">{c.name} ({c.uin})</div>
                            <div className="ak-text-muted">{c.role} · {c.term} Term · {c.votes.length} vote(s)</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setRooms((prev) =>
                                prev.map((r) => {
                                  if (r.id !== activeRoom.id) return r;
                                  const nextCands = r.candidates.map((cand) => ({
                                    ...cand,
                                    votes:
                                      cand.uid === c.uid
                                        ? cand.votes.includes(currentUser.uid)
                                          ? cand.votes
                                          : [...cand.votes, currentUser.uid]
                                        : cand.votes.filter((v) => v !== currentUser.uid),
                                  }));
                                  const winner = [...nextCands].sort((a, b) => b.votes.length - a.votes.length)[0];
                                  const updated: GroupRoom = {
                                    ...r,
                                    candidates: nextCands,
                                    leaderUid: winner?.uid || r.leaderUid,
                                    leaderUin: winner?.uin || r.leaderUin,
                                    leaderName: winner?.name || r.leaderName,
                                  };
                                  void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
                                  return updated;
                                })
                              );
                              showToast(`Cast changeable vote for ${c.name}.`, 'success');
                            }}
                            className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                              voted ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                            }`}
                          >
                            {voted ? 'Voted' : 'Vote'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Room Leader Rewards & Linked Supply/Demand Deals (4 Karam per Ad) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[var(--ak-border)] pt-4 text-xs">
                  <div className="space-y-2">
                    <h4 className="font-semibold flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5 text-[#B89246]" /> Room Leader Rewards
                    </h4>
                    {activeRoom.rewards.map((rw) => (
                      <div key={rw.id} className="ak-gold-container-soft p-2.5 rounded-lg flex justify-between">
                        <span className="font-medium">{rw.title}</span>
                        <span className="font-mono-num font-bold">+{rw.karamBonus} Karam</span>
                      </div>
                    ))}
                    {activeRoom.leaderUid === currentUser.uid && (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="Add reward title..."
                          value={rewardTitle}
                          onChange={(e) => setRewardTitle(e.target.value)}
                          className="flex-1 px-2 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
                        />
                        <input
                          type="number"
                          min={1}
                          value={rewardBonus}
                          onChange={(e) => setRewardBonus(Number(e.target.value))}
                          className="w-16 px-2 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!rewardTitle.trim()) return;
                            setRooms((prev) =>
                              prev.map((r) => {
                                if (r.id !== activeRoom.id) return r;
                                const updated: GroupRoom = {
                                  ...r,
                                  rewards: [...r.rewards, { id: `rw-${Date.now()}`, title: rewardTitle.trim(), karamBonus: rewardBonus }],
                                };
                                void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
                                return updated;
                              })
                            );
                            setRewardTitle('');
                          }}
                          className="px-2.5 py-1.5 rounded ak-gold-btn cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-semibold flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-[#B89246]" /> Room Supply & Demand Deals (4 Karam / Ad)
                    </h4>
                    {activeRoom.linkedListings.map((dl) => (
                      <div key={dl.id} className="p-2.5 rounded-lg border border-[var(--ak-border)] space-y-1.5">
                        <div className="flex justify-between font-semibold">
                          <span>{dl.title}</span>
                          <span className="font-mono-num">{dl.priceKaram} Karam</span>
                        </div>
                        <div className="ak-text-muted">What it is for: {dl.purpose}</div>
                        <MediaBlock media={dl.media} compact />
                        <div className="flex justify-end">
                          {dl.adPaid ? (
                            <span className="text-emerald-600 inline-flex items-center gap-1 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Ad Unlocked
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await payKaram({
                                  toUin: activeRoom.leaderUin,
                                  toName: activeRoom.leaderName,
                                  amountKaram: 4,
                                  type: 'RoomAdUnlock',
                                  description: `Unlock room ad: ${dl.title}`,
                                });
                                if (!ok) return;
                                setRooms((prev) =>
                                  prev.map((r) => {
                                    if (r.id !== activeRoom.id) return r;
                                    const updated: GroupRoom = {
                                      ...r,
                                      linkedListings: r.linkedListings.map((x) => (x.id === dl.id ? { ...x, adPaid: true } : x)),
                                    };
                                    void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
                                    return updated;
                                  })
                                );
                              }}
                              className="px-2.5 py-1 rounded ak-gold-btn cursor-pointer"
                            >
                              Unlock Ad (4 Karam)
                            </button>
                          )}
                        </div>
                        <ParticipationControls
                          compact
                          isOwner={(dl.ownerUid || activeRoom.leaderUid) === currentUser.uid}
                          isAdmin={isAdminUser}
                          hasChildParticipation={dl.adPaid}
                          editLog={dl.editLog}
                          initialTitle={dl.title}
                          initialMedia={{ text: dl.purpose, ...(dl.media || {}) }}
                          onSaveEdit={(nextMedia, summary, nextTitle) => {
                            setRooms((prev) =>
                              prev.map((r) => {
                                if (r.id !== activeRoom.id) return r;
                                const updated: GroupRoom = {
                                  ...r,
                                  linkedListings: r.linkedListings.map((x) =>
                                    x.id !== dl.id
                                      ? x
                                      : {
                                          ...x,
                                          title: nextTitle || x.title,
                                          purpose: nextMedia.text || x.purpose,
                                          media: { ...nextMedia, text: undefined },
                                          editLog: [
                                            ...(x.editLog || []),
                                            {
                                              editedAt: new Date().toISOString(),
                                              editorName: currentUser.displayName,
                                              editorUin: currentUser.uin,
                                              summary,
                                              previousText: x.purpose,
                                            },
                                          ],
                                        }
                                  ),
                                };
                                void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
                                return updated;
                              })
                            );
                            showToast('Room listing updated & logged.', 'success');
                          }}
                          onDelete={() => {
                            setRooms((prev) =>
                              prev.map((r) => {
                                if (r.id !== activeRoom.id) return r;
                                const updated: GroupRoom = {
                                  ...r,
                                  linkedListings: r.linkedListings.filter((x) => x.id !== dl.id),
                                };
                                void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
                                return updated;
                              })
                            );
                            showToast('Deleted room deal listing.', 'info');
                          }}
                          onReport={(reason) => submitReport('RoomListing', `${activeRoom.id}::${dl.id}`, dl.title, reason)}
                        />
                      </div>
                    ))}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="opacity-75">Post Deal in Room</span>
                        <button
                          type="button"
                          onClick={() => setShowListingMedia((s) => !s)}
                          className="underline text-[11px] cursor-pointer"
                        >
                          {showListingMedia ? 'Hide Media' : '+ Media Links'}
                        </button>
                      </div>
                      {showListingMedia && <MediaAttachmentFields compact value={listingMedia} onChange={setListingMedia} />}
                      <input
                        type="text"
                        placeholder="Listing title (4 Karam to post ad in room)..."
                        value={listingTitle}
                        onChange={(e) => setListingTitle(e.target.value)}
                        className="w-full px-2 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
                      />
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="What is it for? (purpose)..."
                          value={listingPurpose}
                          onChange={(e) => setListingPurpose(e.target.value)}
                          className="flex-1 px-2 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
                        />
                        <input
                          type="number"
                          min={1}
                          value={listingPrice}
                          onChange={(e) => setListingPrice(Number(e.target.value))}
                          className="w-16 px-2 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!listingTitle.trim() || !listingPurpose.trim()) return;
                            const ok = await payKaram({
                              toUin: 'AKRMNA-TREASURY',
                              toName: 'Akrmna Room Ad Listing',
                              amountKaram: 4,
                              type: 'RoomAdUnlock',
                              description: `Post Supply/Demand deal in ${activeRoom.title}`,
                            });
                            if (!ok) return;
                            const hasMedia = listingMedia.videoUrl || listingMedia.imageUrl || listingMedia.documentUrl || listingMedia.linkUrl;
                            setRooms((prev) =>
                              prev.map((r) => {
                                if (r.id !== activeRoom.id) return r;
                                const updated: GroupRoom = {
                                  ...r,
                                  linkedListings: [
                                    ...r.linkedListings,
                                    {
                                      id: `rl-${Date.now()}`,
                                      title: listingTitle.trim(),
                                      purpose: listingPurpose.trim(),
                                      priceKaram: listingPrice,
                                      adPaid: true,
                                      ownerUid: currentUser.uid,
                                      media: hasMedia ? listingMedia : undefined,
                                      editLog: [],
                                    },
                                  ],
                                };
                                void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
                                return updated;
                              })
                            );
                            setListingTitle('');
                            setListingPurpose('');
                            setListingMedia({});
                            setShowListingMedia(false);
                          }}
                          className="px-2.5 py-1.5 rounded ak-gold-btn cursor-pointer"
                        >
                          Post (4K)
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      <CertificatePreviewModal
        certificate={previewCert}
        fallbackUid={currentUser.uid}
        onClose={() => setPreviewCert(null)}
        onToast={showToast}
      />
    </div>
  );
};
