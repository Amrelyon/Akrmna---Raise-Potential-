import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Award,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Globe,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Send,
  Shield,
  Trash2,
  UserPlus,
  Users,
  Video,
  Vote,
  X,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { LiveVideoRoom } from '../components/LiveVideoRoom';
import { SectionGuideButton } from '../components/SectionGuideButton';
import {
  COMPLETE_LIFE_TIERS,
  DEFAULT_WEEK_SCHEDULE,
  MASTERY_CATEGORIES_8,
} from '../data/seedData';
import {
  adjustBlockTiming,
  cloneSchedule,
  formatCycleRange,
  getBlockTimingBounds,
  getBlockWeekPlan,
  getWeekOfMonthInfo,
  hasAnyWeekPlans,
  insertBlockWithAutoTiming,
  removeBlockWithAutoTiming,
  resolveBlockHoursRange,
  switchBlocksWithAutoTiming,
  TIMELINE_HOUR_OPTIONS,
  type WeekPlanKey,
} from '../lib/scheduleUtils';
import type { AreaScope, CertificateRecord, DaySchedule, GroupRoom, MediaAttachment, RoomRecording, ScheduleBlock } from '../types/akrmna';
import { UserBadge } from '../components/UserBadge';
import { MediaAttachmentFields, MediaBlock } from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';
import { buildEditLogEntry, buildSnapshot } from '../lib/editHistory';
import { PostShareBookmarkActions } from '../components/PostShareBookmarkActions';
import { ShareLinkButton } from '../components/ShareLinkButton';
import { CertificatePreviewModal } from '../components/CertificatePreviewModal';
import { YearlyScheduleCard } from '../components/YearlyScheduleCard';

export const ScheduleMasteryView: React.FC = () => {
  const {
    schedule,
    setSchedule,
    scheduleMeta,
    setScheduleMeta,
    resetScheduleToDefault,
    scheduleVersionCount,
    setScheduleVersionCount,
    scheduleSubTab: subTab,
    setScheduleSubTab: setSubTab,
    selectedRoomId,
    setSelectedRoomId,
    currentUser,
    users,
    firebaseUser,
    isAdminUser,
    requireAuth,
    updateCurrentUser,
    rooms,
    setRooms,
    associations,
    payKaram,
    addOrUpdateMapPin,
    syncRecordToFirestore,
    deleteRecordFromFirestore,
    submitReport,
    showToast,
    globalSearch,
  } = useAkrmna();

  const [expandAllDays, setExpandAllDays] = useState(false);
  const [exportFormat, setExportFormat] = useState<'desktop' | 'mobile'>('desktop');
  const [savedSnapshot, setSavedSnapshot] = useState<DaySchedule[]>(() => cloneSchedule(DEFAULT_WEEK_SCHEDULE));
  const [isCustomizedSinceDefault, setIsCustomizedSinceDefault] = useState(false);
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);

  useEffect(() => {
    if (!isCustomizedSinceDefault) {
      setSavedSnapshot(cloneSchedule(schedule));
    }
  }, [schedule, isCustomizedSinceDefault]);

  // Live Today's Plan state (day of week + week of month)
  const todayInfo = useMemo(() => getWeekOfMonthInfo(new Date()), []);
  const [todayPreviewWeekKey, setTodayPreviewWeekKey] = useState<WeekPlanKey | 'auto'>('auto');
  const [todayPreviewDayIdx, setTodayPreviewDayIdx] = useState<number | 'auto'>('auto');
  const activeTodayWeekKey: WeekPlanKey = todayPreviewWeekKey === 'auto' ? todayInfo.weekKey : todayPreviewWeekKey;
  const activeTodayWeekLabel =
    activeTodayWeekKey === 'week1'
      ? '1st Week'
      : activeTodayWeekKey === 'week2'
        ? '2nd Week'
        : activeTodayWeekKey === 'week3'
          ? '3rd Week'
          : '4th Week';
  const resolvedTodayDayIdx =
    todayPreviewDayIdx === 'auto' ? todayInfo.dayIndex : Math.min(schedule.length - 1, Math.max(0, todayPreviewDayIdx));
  const todayDaySchedule = schedule[resolvedTodayDayIdx] || schedule[0];

  // Editable Header / Notes / Day Names
  const [editingHeaderMeta, setEditingHeaderMeta] = useState(false);
  const [metaDraft, setMetaDraft] = useState(scheduleMeta);
  useEffect(() => {
    setMetaDraft(scheduleMeta);
  }, [scheduleMeta]);

  const [editingDayCol, setEditingDayCol] = useState<{
    kind: 'workdays_group' | 'day';
    dayIdx: number;
    dayName: string;
    isWorkday: boolean;
  } | null>(null);

  // Quick Swap bar state
  const [showQuickSwap, setShowQuickSwap] = useState(false);
  const [quickSwapA, setQuickSwapA] = useState(1);
  const [quickSwapB, setQuickSwapB] = useState(4);
  const [quickSwapScope, setQuickSwapScope] = useState<'workdays' | 'all'>('all');
  const [quickSwapMode, setQuickSwapMode] = useState<'swap_slots' | 'keep_durations_reflow'>('swap_slots');

  // Add Block Panel state
  const [showAddBlockPanel, setShowAddBlockPanel] = useState(false);
  const [newBlockForm, setNewBlockForm] = useState<{
    targetScope: 'workdays' | 'all' | 'single';
    dayIdx: number;
    insertAfterIdx: number;
    activity: string;
    category: string;
    hours: number;
    showWeekPlans: boolean;
    week1: string;
    week2: string;
    week3: string;
    week4: string;
  }>({
    targetScope: 'workdays',
    dayIdx: 0,
    insertAfterIdx: 2,
    activity: '',
    category: 'Service',
    hours: 1.5,
    showWeekPlans: false,
    week1: '',
    week2: '',
    week3: '',
    week4: '',
  });

  // Comprehensive Block Editor state
  const [editingBlock, setEditingBlock] = useState<{
    dayIdx: number;
    blockIdx: number;
    applyScope: 'single' | 'workdays' | 'all';
    activity: string;
    category: string;
    timeLabel: string;
    startHour: number;
    endHour: number;
    hours: number;
    autoRippleTiming: boolean;
    showWeekPlans: boolean;
    week1: string;
    week2: string;
    week3: string;
    week4: string;
    switchTargetIdx: number;
    switchMode: 'swap_slots' | 'keep_durations_reflow';
  } | null>(null);

  // Room states
  const [roomAreaFilter, setRoomAreaFilter] = useState<'All' | AreaScope>('All');
  const [activeTimerSeconds, setActiveTimerSeconds] = useState<Record<string, number>>({});
  const [activeJoinedRoomId, setActiveJoinedRoomId] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState('');
  const [chatMedia, setChatMedia] = useState<MediaAttachment>({});
  const [showChatMedia, setShowChatMedia] = useState(false);
  const [listingMedia, setListingMedia] = useState<MediaAttachment>({});
  const [showListingMedia, setShowListingMedia] = useState(false);

  // Create room modal/form
  const todayDateInput = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);
  const defaultEndDateInput = useMemo(() => {
    const d = new Date(Date.now() + 7 * 86400_000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const [showNewRoom, setShowNewRoom] = useState(false);
  const [roomStatusFilter, setRoomStatusFilter] = useState<'active' | 'closed'>('active');
  const [editingEndDateRoomId, setEditingEndDateRoomId] = useState<string | null>(null);
  const [endDateDraft, setEndDateDraft] = useState('');
  const [confirmCloseRoomId, setConfirmCloseRoomId] = useState<string | null>(null);
  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState<string | null>(null);
  const [roomRecordings, setRoomRecordings] = useState<RoomRecording[]>([]);
  const [downloadingRecId, setDownloadingRecId] = useState<string | null>(null);
  const purgedRoomIdsRef = useRef<Set<string>>(new Set());
  const purgedRecIdsRef = useRef<Set<string>>(new Set());

  const [inviteQuery, setInviteQuery] = useState('');
  const [joinRequestNote, setJoinRequestNote] = useState('');
  const [newRoom, setNewRoom] = useState({
    title: '',
    category: 'Faith',
    roomScopeType: 'Public' as GroupRoom['roomScopeType'],
    mode: 'Online' as 'Online' | 'Physical',
    areaScope: 'City' as AreaScope,
    associationId: '',
    endDate: defaultEndDateInput,
    allowRecording: false,
    visibility: 'public' as 'public' | 'private',
    moderatedSpeakers: true,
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

  const matchesTargetScope = (
    day: DaySchedule,
    di: number,
    scope: 'single' | 'workdays' | 'all',
    targetDayIdx: number
  ) => {
    if (scope === 'all') return true;
    if (scope === 'workdays') return day.isWorkday;
    return di === targetDayIdx;
  };

  const openBlockEditor = (
    dayIdx: number,
    blockIdx: number,
    preferredScope?: 'single' | 'workdays' | 'all'
  ) => {
    const day = schedule[dayIdx];
    const blk = day?.blocks[blockIdx];
    if (!day || !blk) return;
    const bounds = getBlockTimingBounds(day.blocks);
    const bBound = bounds[blockIdx] || resolveBlockHoursRange(blk);
    const defaultScope: 'single' | 'workdays' | 'all' =
      preferredScope || (!expandAllDays && day.isWorkday ? 'workdays' : 'single');
    const fallbackSwitch = blockIdx === 0 ? Math.min(1, day.blocks.length - 1) : 0;

    setEditingBlock({
      dayIdx,
      blockIdx,
      applyScope: defaultScope,
      activity: blk.activity,
      category: blk.category,
      timeLabel: blk.timeLabel || formatCycleRange(bBound.startHour, bBound.endHour),
      startHour: bBound.startHour,
      endHour: bBound.endHour,
      hours: blk.hours || bBound.duration,
      autoRippleTiming: true,
      showWeekPlans: hasAnyWeekPlans(blk),
      week1: blk.weeklyPlans?.week1 || '',
      week2: blk.weeklyPlans?.week2 || '',
      week3: blk.weeklyPlans?.week3 || '',
      week4: blk.weeklyPlans?.week4 || '',
      switchTargetIdx: fallbackSwitch,
      switchMode: 'swap_slots',
    });
  };

  const saveBlockEdit = () => {
    if (!editingBlock) return;
    const wp = {
      week1: editingBlock.week1.trim() || undefined,
      week2: editingBlock.week2.trim() || undefined,
      week3: editingBlock.week3.trim() || undefined,
      week4: editingBlock.week4.trim() || undefined,
    };
    const hasWp = Boolean(wp.week1 || wp.week2 || wp.week3 || wp.week4);

    setSchedule((prev) =>
      prev.map((d, di) => {
        if (!matchesTargetScope(d, di, editingBlock.applyScope, editingBlock.dayIdx)) {
          return d;
        }
        if (editingBlock.blockIdx >= d.blocks.length) return d;

        const withText = d.blocks.map((b, bi) =>
          bi === editingBlock.blockIdx
            ? {
                ...b,
                activity: editingBlock.activity.trim() || b.activity,
                category: editingBlock.category.trim() || 'General',
                weeklyPlans: hasWp ? wp : undefined,
              }
            : b
        );
        const withTiming = adjustBlockTiming(
          withText,
          editingBlock.blockIdx,
          editingBlock.startHour,
          editingBlock.endHour,
          {
            customTimeLabel: editingBlock.timeLabel,
            customHours: editingBlock.hours,
            autoRipple: editingBlock.autoRippleTiming,
          }
        );
        return { ...d, blocks: withTiming };
      })
    );
    setEditingBlock(null);
    setIsCustomizedSinceDefault(true);
    showToast('Schedule block & timings saved.', 'success');
  };

  const handleQuickSwapExecute = (
    idxA: number,
    idxB: number,
    scope: 'single' | 'workdays' | 'all',
    targetDayIdx: number,
    mode: 'swap_slots' | 'keep_durations_reflow'
  ) => {
    if (idxA === idxB) {
      showToast('Select two different blocks to switch.', 'info');
      return;
    }
    setSchedule((prev) =>
      prev.map((d, di) => {
        if (!matchesTargetScope(d, di, scope, targetDayIdx)) return d;
        if (idxA >= d.blocks.length || idxB >= d.blocks.length) return d;
        return {
          ...d,
          blocks: switchBlocksWithAutoTiming(d.blocks, idxA, idxB, mode),
        };
      })
    );
    setIsCustomizedSinceDefault(true);
    showToast(
      `Switched Block ${idxA + 1} & Block ${idxB + 1} and adjusted timings automatically.`,
      'success'
    );
  };

  const handleAddBlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const hasWp = Boolean(
      newBlockForm.week1.trim() ||
        newBlockForm.week2.trim() ||
        newBlockForm.week3.trim() ||
        newBlockForm.week4.trim()
    );
    const weeklyPlans = hasWp
      ? {
          week1: newBlockForm.week1.trim() || undefined,
          week2: newBlockForm.week2.trim() || undefined,
          week3: newBlockForm.week3.trim() || undefined,
          week4: newBlockForm.week4.trim() || undefined,
        }
      : undefined;

    setSchedule((prev) =>
      prev.map((d, di) => {
        if (!matchesTargetScope(d, di, newBlockForm.targetScope, newBlockForm.dayIdx)) {
          return d;
        }
        return {
          ...d,
          blocks: insertBlockWithAutoTiming(d.blocks, newBlockForm.insertAfterIdx, {
            activity: newBlockForm.activity,
            category: newBlockForm.category,
            hours: newBlockForm.hours,
            weeklyPlans,
          }),
        };
      })
    );
    setShowAddBlockPanel(false);
    setNewBlockForm((prev) => ({
      ...prev,
      activity: '',
      week1: '',
      week2: '',
      week3: '',
      week4: '',
    }));
    setIsCustomizedSinceDefault(true);
    showToast('Added new block and automatically adjusted day timings.', 'success');
  };

  const handleRemoveBlock = (
    dayIdx: number,
    blockIdx: number,
    scope: 'single' | 'workdays' | 'all',
    strategy: 'absorb_gap' | 'shift_up' = 'absorb_gap'
  ) => {
    const targetDay = schedule[dayIdx];
    if (!targetDay || targetDay.blocks.length <= 1) {
      showToast('A day must keep at least 1 schedule block.', 'error');
      return;
    }
    setSchedule((prev) =>
      prev.map((d, di) => {
        if (!matchesTargetScope(d, di, scope, dayIdx)) return d;
        if (d.blocks.length <= 1 || blockIdx >= d.blocks.length) return d;
        return {
          ...d,
          blocks: removeBlockWithAutoTiming(d.blocks, blockIdx, strategy),
        };
      })
    );
    setEditingBlock(null);
    setIsCustomizedSinceDefault(true);
    showToast('Block removed and surrounding timings adjusted automatically.', 'success');
  };

  const saveDayHeaderEdit = () => {
    if (!editingDayCol) return;
    if (editingDayCol.kind === 'workdays_group') {
      setScheduleMeta((prev) => ({
        ...prev,
        workdaysGroupLabel: editingDayCol.dayName.trim() || prev.workdaysGroupLabel,
      }));
    } else {
      setSchedule((prev) =>
        prev.map((d, di) =>
          di === editingDayCol.dayIdx
            ? {
                ...d,
                day: editingDayCol.dayName.trim() || d.day,
                isWorkday: editingDayCol.isWorkday,
              }
            : d
        )
      );
    }
    setEditingDayCol(null);
    setIsCustomizedSinceDefault(true);
    showToast('Day header updated.', 'success');
  };

  const saveHeaderMetaEdit = () => {
    setScheduleMeta({
      pageTitle: metaDraft.pageTitle.trim() || scheduleMeta.pageTitle,
      pageSubtitle: metaDraft.pageSubtitle.trim() || scheduleMeta.pageSubtitle,
      controlsTitle: metaDraft.controlsTitle.trim() || scheduleMeta.controlsTitle,
      mealNote: metaDraft.mealNote.trim() || scheduleMeta.mealNote,
      workdaysGroupLabel: metaDraft.workdaysGroupLabel.trim() || scheduleMeta.workdaysGroupLabel,
      todayPlanTitle: metaDraft.todayPlanTitle.trim() || scheduleMeta.todayPlanTitle,
    });
    setEditingHeaderMeta(false);
    showToast('Schedule header & notes updated.', 'success');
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
      setSavedSnapshot(cloneSchedule(schedule));
      setIsCustomizedSinceDefault(false);
    }

    const sourceSchedule = isFreeDefaultOrPrevious ? savedSnapshot : schedule;
    const colData = [
      { title: scheduleMeta.workdaysGroupLabel, blocks: sourceSchedule[0]?.blocks || [] },
      { title: sourceSchedule[5]?.day || 'Friday Vacation', blocks: sourceSchedule[5]?.blocks || [] },
      { title: sourceSchedule[6]?.day || 'Saturday Vacation', blocks: sourceSchedule[6]?.blocks || [] },
    ];
    const maxBlocksInCol = Math.max(7, ...colData.map((c) => c.blocks.length));

    const canvas = document.createElement('canvas');
    const isMobile = exportFormat === 'mobile';
    canvas.width = isMobile ? 900 : 1600;
    canvas.height = isMobile ? Math.max(1700, 340 + colData.length * (64 + maxBlocksInCol * 68)) : Math.max(960, 220 + maxBlocksInCol * 108);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#F5EFE1';
      ctx.fillRect(24, 24, canvas.width - 48, 102);
      ctx.strokeStyle = '#B89246';
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, canvas.width - 48, 102);

      ctx.fillStyle = '#1A1610';
      ctx.font = 'bold 30px Georgia, serif';
      ctx.fillText(`AKRMNA — ${scheduleMeta.pageTitle.toUpperCase()} (${exportFormat.toUpperCase()})`, 48, 72);
      ctx.font = '16px sans-serif';
      ctx.fillText(
        `${currentUser.displayName} (${currentUser.uin}) · ${todayInfo.ordinal} Focus · ${scheduleMeta.mealNote.slice(0, 82)}`,
        48,
        106
      );

      const cols = isMobile ? 1 : 3;
      const startY = 148;
      const colW = (canvas.width - 72) / cols;
      colData.forEach((col, ci) => {
        const x = 24 + (isMobile ? 0 : ci * (colW + 12));
        const colSectionH = 56 + maxBlocksInCol * (isMobile ? 64 : 104);
        const baseY = isMobile ? startY + ci * (colSectionH + 22) : startY;
        ctx.fillStyle = '#F5EFE1';
        ctx.fillRect(x, baseY, colW, 44);
        ctx.fillStyle = '#1A1610';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText(col.title.slice(0, 42), x + 12, baseY + 28);
        col.blocks.forEach((b, bi) => {
          const cardH = isMobile ? 56 : 94;
          const y = baseY + 52 + bi * (cardH + 8);
          ctx.strokeStyle = '#C5A059';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, colW, cardH);
          ctx.fillStyle = '#96722D';
          ctx.font = 'bold 13px monospace';
          ctx.fillText(`${b.timeLabel} (${b.hours}h · ${b.category})`, x + 10, y + 20);
          ctx.fillStyle = '#111111';
          ctx.font = '13px sans-serif';
          const wpText = getBlockWeekPlan(b, activeTodayWeekKey);
          const displayLine = wpText ? `${b.activity} [${todayInfo.ordinal}: ${wpText}]` : b.activity;
          ctx.fillText(displayLine.slice(0, isMobile ? 84 : 58), x + 10, y + 44);
          if (!isMobile && displayLine.length > 58) {
            ctx.fillText(displayLine.slice(58, 114), x + 10, y + 66);
          }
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

  // Room lifecycle helpers
  const toEndOfDayIso = (dateStr: string): string => {
    const trimmed = dateStr.trim();
    if (!trimmed) return new Date(Date.now() + 7 * 86400_000).toISOString();
    return new Date(`${trimmed}T23:59:59.999Z`).toISOString();
  };
  const toDateInputVal = (iso?: string): string => {
    if (!iso) return defaultEndDateInput;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return defaultEndDateInput;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const formatRoomEndDate = (iso?: string): string => {
    if (!iso) return 'No end date set';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'No end date set';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };
  const isRoomExpired = (room: GroupRoom): boolean => {
    if (!room.endDate) return false;
    const ts = new Date(room.endDate).getTime();
    return Number.isFinite(ts) && ts <= Date.now();
  };
  const isRoomRetentionExpired = (room: GroupRoom): boolean => {
    const now = Date.now();
    if (typeof room.retentionExpiresAtMs === 'number' && Number.isFinite(room.retentionExpiresAtMs)) {
      return room.retentionExpiresAtMs <= now;
    }
    if (room.retentionExpiresAt) {
      const ts = new Date(room.retentionExpiresAt).getTime();
      return Number.isFinite(ts) && ts <= now;
    }
    if (isRoomExpired(room)) {
      if (!room.allowRecording) return true;
      const endTs = room.endDate ? new Date(room.endDate).getTime() : now;
      return endTs + 7 * 86400_000 <= now;
    }
    return false;
  };
  const getRoomRetentionExpiryMs = (room: GroupRoom): number => {
    if (typeof room.retentionExpiresAtMs === 'number' && Number.isFinite(room.retentionExpiresAtMs)) {
      return room.retentionExpiresAtMs;
    }
    if (room.retentionExpiresAt) {
      const ts = new Date(room.retentionExpiresAt).getTime();
      if (Number.isFinite(ts)) return ts;
    }
    const baseMs = room.endedAt
      ? new Date(room.endedAt).getTime()
      : room.closedAt
        ? new Date(room.closedAt).getTime()
        : room.endDate
          ? new Date(room.endDate).getTime()
          : Date.now();
    return baseMs + 7 * 86400_000;
  };
  const formatTimeRemaining = (expiresAtMs: number): string => {
    const diff = Math.max(0, expiresAtMs - Date.now());
    if (diff === 0) return 'Expired — deleting soon';
    const days = Math.floor(diff / 86400_000);
    const hours = Math.floor((diff % 86400_000) / 3600_000);
    const mins = Math.floor((diff % 3600_000) / 60_000);
    if (days > 0) return `Deletes in ${days}d ${hours}h`;
    if (hours > 0) return `Deletes in ${hours}h ${mins}m`;
    return `Deletes in ${Math.max(1, mins)}m`;
  };
  const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };
  const isRoomClosed = (room: GroupRoom): boolean => Boolean(room.isClosed || isRoomExpired(room));
  const isRoomCreator = (room: GroupRoom): boolean =>
    Boolean((room.creatorUid || room.leaderUid) === currentUser.uid || isAdminUser);
  const isRoomPrivate = (room: GroupRoom): boolean => room.visibility === 'private';
  const hasRoomAccess = (room: GroupRoom): boolean => {
    if (!isRoomPrivate(room)) return true;
    if (isRoomCreator(room)) return true;
    if ((room.invitedUids || []).includes(currentUser.uid)) return true;
    if ((room.approvedMemberUids || []).includes(currentUser.uid)) return true;
    return false;
  };
  const hasPendingJoinRequest = (room: GroupRoom): boolean =>
    Boolean((room.joinRequests || []).some((req) => req.uid === currentUser.uid));

  const handleToggleRoomVisibility = (room: GroupRoom) => {
    if (!isRoomCreator(room)) {
      showToast('Only the host can change room privacy.', 'error');
      return;
    }
    const nextVis: 'public' | 'private' = isRoomPrivate(room) ? 'public' : 'private';
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = { ...r, visibility: nextVis };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast(
      nextVis === 'private'
        ? `Room "${room.title}" is now Private (invite or host approval required).`
        : `Room "${room.title}" is now Public.`,
      'success'
    );
  };

  const handleRequestJoinRoom = (room: GroupRoom) => {
    if (!firebaseUser) {
      showToast('Sign in with your verified Google account to request access.', 'error');
      return;
    }
    if (hasPendingJoinRequest(room)) return;
    const reqEntry = {
      uid: currentUser.uid,
      uin: currentUser.uin,
      name: currentUser.displayName,
      message: joinRequestNote.trim().slice(0, 200) || undefined,
      requestedAt: new Date().toISOString(),
    };
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = {
          ...r,
          joinRequests: [...(r.joinRequests || []).filter((x) => x.uid !== currentUser.uid), reqEntry],
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    setJoinRequestNote('');
    showToast('Join request sent to the room host.', 'success');
  };

  const handleCancelJoinRequest = (room: GroupRoom) => {
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = {
          ...r,
          joinRequests: (r.joinRequests || []).filter((x) => x.uid !== currentUser.uid),
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast('Join request cancelled.', 'info');
  };

  const handleApproveJoinRequest = (room: GroupRoom, requesterUid: string) => {
    if (!isRoomCreator(room)) return;
    const targetReq = (room.joinRequests || []).find((x) => x.uid === requesterUid);
    if (!targetReq) return;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const nextApproved = Array.from(new Set([...(r.approvedMemberUids || []), requesterUid]));
        const nextInvitedUids = Array.from(new Set([...(r.invitedUids || []), requesterUid]));
        const nextInvitedUsers = [
          ...(r.invitedUsers || []).filter((u) => u.uid !== requesterUid),
          { uid: targetReq.uid, uin: targetReq.uin, name: targetReq.name, invitedAt: new Date().toISOString() },
        ];
        const updated: GroupRoom = {
          ...r,
          joinRequests: (r.joinRequests || []).filter((x) => x.uid !== requesterUid),
          approvedMemberUids: nextApproved,
          invitedUids: nextInvitedUids,
          invitedUsers: nextInvitedUsers,
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast(`Approved ${targetReq.name} to join the room.`, 'success');
  };

  const handleDeclineJoinRequest = (room: GroupRoom, requesterUid: string) => {
    if (!isRoomCreator(room)) return;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = {
          ...r,
          joinRequests: (r.joinRequests || []).filter((x) => x.uid !== requesterUid),
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast('Join request declined.', 'info');
  };

  const handleInviteMemberToRoom = (room: GroupRoom, target: { uid: string; uin: string; displayName: string }) => {
    if (!isRoomCreator(room)) return;
    if ((room.invitedUids || []).includes(target.uid)) {
      showToast(`${target.displayName} is already invited.`, 'info');
      return;
    }
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = {
          ...r,
          invitedUids: Array.from(new Set([...(r.invitedUids || []), target.uid])),
          invitedUsers: [
            ...(r.invitedUsers || []).filter((u) => u.uid !== target.uid),
            { uid: target.uid, uin: target.uin, name: target.displayName, invitedAt: new Date().toISOString() },
          ],
          approvedMemberUids: Array.from(new Set([...(r.approvedMemberUids || []), target.uid])),
          joinRequests: (r.joinRequests || []).filter((x) => x.uid !== target.uid),
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    setInviteQuery('');
    showToast(`Invited ${target.displayName} (${target.uin}) to the room.`, 'success');
  };

  const handleRemoveInvitedMember = (room: GroupRoom, targetUid: string) => {
    if (!isRoomCreator(room)) return;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = {
          ...r,
          invitedUids: (r.invitedUids || []).filter((id) => id !== targetUid),
          invitedUsers: (r.invitedUsers || []).filter((u) => u.uid !== targetUid),
          approvedMemberUids: (r.approvedMemberUids || []).filter((id) => id !== targetUid),
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast('Removed member access from this room.', 'info');
  };

  const isRoomModerator = (room: GroupRoom): boolean =>
    Boolean(isRoomCreator(room) || room.leaderUid === currentUser.uid);

  const handleToggleHand = (room: GroupRoom, raised: boolean) => {
    if (!firebaseUser) {
      showToast('Sign in with your verified Google account to raise your hand.', 'error');
      return;
    }
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const others = (r.raisedHandUsers || []).filter((x) => x.uid !== currentUser.uid);
        const nextRaised = raised
          ? [
              ...others,
              {
                uid: currentUser.uid,
                uin: currentUser.uin,
                name: currentUser.displayName,
                raisedAt: new Date().toISOString(),
              },
            ]
          : others;
        const updated: GroupRoom = { ...r, raisedHandUsers: nextRaised };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast(raised ? 'Hand raised — waiting for host or leader to give you the mic.' : 'Hand lowered.', 'info');
  };

  const handleGrantMic = (room: GroupRoom, targetUid: string, targetName: string) => {
    if (!isRoomModerator(room)) return;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = {
          ...r,
          allowedSpeakerUids: Array.from(new Set([...(r.allowedSpeakerUids || []), targetUid])),
          raisedHandUsers: (r.raisedHandUsers || []).filter((x) => x.uid !== targetUid),
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast(`Gave mic to ${targetName}.`, 'success');
  };

  const handleMuteSpeaker = (room: GroupRoom, targetUid: string, targetName: string) => {
    if (!isRoomModerator(room)) return;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = {
          ...r,
          allowedSpeakerUids: (r.allowedSpeakerUids || []).filter((id) => id !== targetUid),
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast(`Muted ${targetName}.`, 'info');
  };

  const handleGrantMultipleSpeakers = (room: GroupRoom, targetUids: string[]) => {
    if (!isRoomModerator(room) || targetUids.length === 0) return;
    const targetSet = new Set(targetUids);
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = {
          ...r,
          allowedSpeakerUids: Array.from(new Set([...(r.allowedSpeakerUids || []), ...targetUids])),
          raisedHandUsers: (r.raisedHandUsers || []).filter((x) => !targetSet.has(x.uid)),
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast(`Gave mic to ${targetUids.length} speaker${targetUids.length === 1 ? '' : 's'}.`, 'success');
  };

  const handleMuteAllSpeakers = (room: GroupRoom) => {
    if (!isRoomModerator(room)) return;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = { ...r, allowedSpeakerUids: [] };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast('Muted all approved speakers.', 'info');
  };

  const handleToggleModeratedMode = (room: GroupRoom) => {
    if (!isRoomModerator(room)) return;
    const nextModerated = !(room.moderatedSpeakers !== false);
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = { ...r, moderatedSpeakers: nextModerated };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast(
      nextModerated
        ? 'Moderated speaker stage enabled (raise hand for mic; non-speakers video hidden).'
        : 'Open mic mode enabled (everyone can speak).',
      'success'
    );
  };

  // Live subscription to temporary room_recording metadata in Firestore
  useEffect(() => {
    if (subTab !== 'rooms') return;
    const unsub = onSnapshot(
      query(collection(db, 'platform_records'), where('domain', '==', 'room_recording'), limit(100)),
      (snap) => {
        const list: RoomRecording[] = [];
        snap.docs.forEach((d) => {
          const payload = d.data()?.payload as RoomRecording | undefined;
          if (payload && payload.id && payload.roomId) {
            list.push(payload);
          }
        });
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setRoomRecordings(list);
      },
      (err) => {
        console.warn('room_recording snapshot warning:', err);
      }
    );
    return () => unsub();
  }, [subTab]);

  // Automatic client-side cleanup sweep: permanently delete expired rooms & recordings from server & database
  useEffect(() => {
    if (!firebaseUser) return;
    const now = Date.now();

    const expiredRecordings = roomRecordings.filter(
      (rec) => rec.expiresAtMs <= now && !purgedRecIdsRef.current.has(rec.id)
    );
    if (expiredRecordings.length > 0) {
      void (async () => {
        const token = await firebaseUser.getIdToken().catch(() => null);
        for (const rec of expiredRecordings) {
          purgedRecIdsRef.current.add(rec.id);
          if (token) {
            await fetch(`/api/rooms/${encodeURIComponent(rec.roomId)}/recordings/${encodeURIComponent(rec.serverRecordingId)}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            }).catch(() => {});
          }
          await deleteRecordFromFirestore('platform_records', rec.id).catch(() => {});
        }
        setRoomRecordings((prev) => prev.filter((rec) => rec.expiresAtMs > now));
      })();
    }

    const expiredRooms = rooms.filter(
      (r) => !r.isMock && isRoomRetentionExpired(r) && !purgedRoomIdsRef.current.has(r.id)
    );
    if (expiredRooms.length > 0) {
      void (async () => {
        const token = await firebaseUser.getIdToken().catch(() => null);
        const removedIds = new Set<string>();
        for (const room of expiredRooms) {
          purgedRoomIdsRef.current.add(room.id);
          const canDeleteDirectly =
            isAdminUser ||
            (room.creatorUid || room.leaderUid) === firebaseUser.uid ||
            (typeof room.retentionExpiresAtMs === 'number' && room.retentionExpiresAtMs <= now);
          if (!canDeleteDirectly) continue;
          if (token) {
            await fetch(`/api/rooms/${encodeURIComponent(room.id)}/recordings`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            }).catch(() => {});
          }
          await deleteRecordFromFirestore('platform_records', room.id).catch(() => {});
          removedIds.add(room.id);
        }
        if (removedIds.size > 0) {
          setRooms((prev) => prev.filter((r) => !removedIds.has(r.id)));
        }
      })();
    }
  }, [deleteRecordFromFirestore, firebaseUser, isAdminUser, roomRecordings, rooms, setRooms]);

  const visibleRooms = rooms.filter((r) => !isRoomRetentionExpired(r));
  const searchTrim = globalSearch.trim().toLowerCase();
  const areaMatchedRooms = visibleRooms.filter((r) => {
    if (roomAreaFilter !== 'All' && r.areaScope !== roomAreaFilter) return false;
    if (searchTrim) {
      const hay = `${r.title} ${r.category} ${r.mode} ${r.leaderName} ${r.leaderUin} ${r.city} ${r.areaScope}`.toLowerCase();
      if (!hay.includes(searchTrim)) return false;
    }
    return true;
  });
  const activeRoomsCount = areaMatchedRooms.filter((r) => !isRoomClosed(r)).length;
  const closedRoomsCount = areaMatchedRooms.filter((r) => isRoomClosed(r)).length;
  const filteredRooms = areaMatchedRooms.filter((r) =>
    roomStatusFilter === 'active' ? !isRoomClosed(r) : isRoomClosed(r)
  );
  const activeRoom =
    filteredRooms.find((r) => r.id === selectedRoomId) ||
    visibleRooms.find((r) => r.id === selectedRoomId && roomStatusFilter === 'closed' && isRoomClosed(r)) ||
    filteredRooms[0] ||
    null;

  useEffect(() => {
    if (!activeJoinedRoomId) return;
    const joined = rooms.find((r) => r.id === activeJoinedRoomId);
    if (joined && isRoomClosed(joined)) {
      setActiveJoinedRoomId(null);
    }
  }, [activeJoinedRoomId, rooms]);

  const handleJoinRoom = (room: GroupRoom) => {
    if (!hasRoomAccess(room)) {
      showToast('This room is private. Request access or wait for an invite from the host.', 'error');
      return;
    }
    if (isRoomClosed(room)) {
      showToast(
        room.isClosed ? 'This room has been closed by its creator.' : 'This room has passed its end date.',
        'error'
      );
      return;
    }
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
          void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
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
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = { ...r, sessionActive: false };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast(
      `Session ended by Leader. Automatically logged +${earnedHours}h ${isLeader ? '(Practice + Leadership)' : '(Practice)'} to ${room.category}.`,
      'success'
    );
  };

  const handleCloseRoom = async (room: GroupRoom) => {
    if (!isRoomCreator(room)) {
      showToast('Only the creator of the room can close it.', 'error');
      return;
    }
    setConfirmCloseRoomId(null);
    if (activeJoinedRoomId === room.id) {
      setActiveJoinedRoomId(null);
    }

    const token = await firebaseUser?.getIdToken().catch(() => null);
    const hasRecordings = roomRecordings.some((rec) => rec.roomId === room.id && rec.expiresAtMs > Date.now());

    // If recording is disabled and no recordings exist, immediately delete from server & database so it doesn't bloat storage
    if (!room.allowRecording && !hasRecordings) {
      setRooms((prev) => prev.filter((r) => r.id !== room.id));
      if (selectedRoomId === room.id) setSelectedRoomId('');
      if (token) {
        await fetch(`/api/rooms/${encodeURIComponent(room.id)}/recordings`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
      await deleteRecordFromFirestore('platform_records', room.id).catch(() => {});
      showToast(`Room "${room.title}" closed and permanently deleted (recording was off).`, 'info');
      return;
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const retentionMs = nowMs + 7 * 86400_000;
    const retentionIso = new Date(retentionMs).toISOString();

    if (token) {
      await fetch(`/api/rooms/${encodeURIComponent(room.id)}/recordings/sync-expiry`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ expiresAtMs: retentionMs }),
      }).catch(() => {});
    }

    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = {
          ...r,
          isClosed: true,
          closedAt: nowIso,
          endedAt: nowIso,
          closedByUid: currentUser.uid,
          retentionExpiresAt: retentionIso,
          retentionExpiresAtMs: retentionMs,
          sessionActive: false,
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    setRoomStatusFilter('closed');
    setSelectedRoomId(room.id);
    showToast(`Room closed. Recordings remain downloadable for 7 days, then auto-delete from server & database.`, 'info');
  };

  const handleToggleAllowRecording = (room: GroupRoom) => {
    if (!isRoomCreator(room)) {
      showToast('Only the room creator can change recording settings.', 'error');
      return;
    }
    const nextAllow = !room.allowRecording;
    const endMs = room.endDate ? new Date(room.endDate).getTime() : Date.now() + 7 * 86400_000;
    const nextRetentionMs = nextAllow ? endMs + 7 * 86400_000 : endMs;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = {
          ...r,
          allowRecording: nextAllow,
          retentionExpiresAt: new Date(nextRetentionMs).toISOString(),
          retentionExpiresAtMs: nextRetentionMs,
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    showToast(
      nextAllow
        ? 'Session recording enabled. Recordings auto-delete 7 days after room ends.'
        : 'Session recording disabled. Room will auto-delete immediately when ended.',
      'success'
    );
  };

  const handleReopenRoom = (room: GroupRoom) => {
    if (!isRoomCreator(room)) {
      showToast('Only the creator of the room can reopen it.', 'error');
      return;
    }
    const nextEndDate = isRoomExpired(room) ? toEndOfDayIso(defaultEndDateInput) : room.endDate;
    const nextEndMs = nextEndDate ? new Date(nextEndDate).getTime() : Date.now() + 7 * 86400_000;
    const nextRetentionMs = room.allowRecording ? nextEndMs + 7 * 86400_000 : nextEndMs;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = {
          ...r,
          isClosed: false,
          endDate: nextEndDate,
          retentionExpiresAt: new Date(nextRetentionMs).toISOString(),
          retentionExpiresAtMs: nextRetentionMs,
          sessionActive: true,
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    setRoomStatusFilter('active');
    setSelectedRoomId(room.id);
    showToast(`Room "${room.title}" reopened.`, 'success');
  };

  const handleUpdateRoomEndDate = (room: GroupRoom) => {
    if (!isRoomCreator(room)) {
      showToast('Only the creator of the room can update the end date.', 'error');
      return;
    }
    if (!endDateDraft) {
      showToast('Please select a valid end date.', 'error');
      return;
    }
    const nextEndIso = toEndOfDayIso(endDateDraft);
    const nextEndMs = new Date(nextEndIso).getTime();
    const nextRetentionMs = room.allowRecording ? nextEndMs + 7 * 86400_000 : nextEndMs;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== room.id) return r;
        const updated: GroupRoom = {
          ...r,
          endDate: nextEndIso,
          retentionExpiresAt: new Date(nextRetentionMs).toISOString(),
          retentionExpiresAtMs: nextRetentionMs,
        };
        void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
        return updated;
      })
    );
    setEditingEndDateRoomId(null);
    showToast(`Room end date updated to ${formatRoomEndDate(nextEndIso)}.`, 'success');
  };

  const handleDeleteRoom = async (room: GroupRoom) => {
    if (!isRoomCreator(room)) {
      showToast('Only the creator of the room can delete it.', 'error');
      return;
    }
    setConfirmDeleteRoomId(null);
    if (activeJoinedRoomId === room.id) {
      setActiveJoinedRoomId(null);
    }
    setRooms((prev) => prev.filter((r) => r.id !== room.id));
    setRoomRecordings((prev) => prev.filter((rec) => rec.roomId !== room.id));
    if (selectedRoomId === room.id) {
      setSelectedRoomId('');
    }
    const token = await firebaseUser?.getIdToken().catch(() => null);
    if (token) {
      await fetch(`/api/rooms/${encodeURIComponent(room.id)}/recordings`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    const matchingRecs = roomRecordings.filter((rec) => rec.roomId === room.id);
    for (const rec of matchingRecs) {
      await deleteRecordFromFirestore('platform_records', rec.id).catch(() => {});
    }
    void deleteRecordFromFirestore('platform_records', room.id);
    showToast(`Room "${room.title}" and its recordings were permanently deleted.`, 'info');
  };

  const handleDownloadRecording = async (rec: RoomRecording) => {
    if (!firebaseUser) {
      showToast('Sign in to download session recordings.', 'error');
      return;
    }
    setDownloadingRecId(rec.id);
    try {
      const token = await firebaseUser.getIdToken();
      const resp = await fetch(
        `/api/rooms/${encodeURIComponent(rec.roomId)}/recordings/${encodeURIComponent(rec.serverRecordingId)}/download`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (resp.status === 410) {
        await deleteRecordFromFirestore('platform_records', rec.id).catch(() => {});
        setRoomRecordings((prev) => prev.filter((x) => x.id !== rec.id));
        showToast('This recording expired and was deleted from the server.', 'error');
        return;
      }
      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Download failed.');
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = rec.fileName || 'room-session.webm';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${rec.fileName}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not download recording.', 'error');
    } finally {
      setDownloadingRecId(null);
    }
  };

  const handleDeleteRecording = async (rec: RoomRecording, room: GroupRoom) => {
    if (!isRoomCreator(room) && rec.ownerUid !== currentUser.uid) {
      showToast('Only the recording owner, room creator, or admin can delete this recording.', 'error');
      return;
    }
    const token = await firebaseUser?.getIdToken().catch(() => null);
    if (token) {
      await fetch(
        `/api/rooms/${encodeURIComponent(rec.roomId)}/recordings/${encodeURIComponent(rec.serverRecordingId)}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }
      ).catch(() => {});
    }
    await deleteRecordFromFirestore('platform_records', rec.id).catch(() => {});
    setRoomRecordings((prev) => prev.filter((x) => x.id !== rec.id));
    showToast('Recording permanently deleted from server and database.', 'info');
  };

  const handleDownloadRoomTranscript = (room: GroupRoom) => {
    const lines = [
      `Akrmna Room Transcript: ${room.title}`,
      `Category: ${room.category} | Mode: ${room.mode} | Scope: ${room.areaScope}`,
      `End Date: ${formatRoomEndDate(room.endDate)}`,
      '------------------------------------------------------------',
      ...room.chatMessages.map(
        (m) => `[${new Date(m.createdAt).toLocaleString()}] ${m.senderName}: ${m.text}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeTitle = room.title.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48) || 'room';
    a.download = `${safeTitle}-transcript.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Room transcript downloaded.', 'success');
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoom.title.trim()) return;
    if (!newRoom.endDate) {
      showToast('Please choose a room end date so the room does not stay open forever.', 'error');
      return;
    }
    if (newRoom.endDate < todayDateInput) {
      showToast('Room end date must be today or a future date.', 'error');
      return;
    }
    if (newRoom.roomScopeType === 'Entity') {
      const leadsAssociation = associations.some((a) => a.leaderUid === currentUser.uid);
      if (!leadsAssociation) {
        showToast('Only an elected Association Leader can create an Entity Room.', 'error');
        return;
      }
    }
    const endDateIso = toEndOfDayIso(newRoom.endDate);
    const endDateMs = new Date(endDateIso).getTime();
    const retentionMs = newRoom.allowRecording ? endDateMs + 7 * 86400_000 : endDateMs;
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
      creatorUid: currentUser.uid,
      creatorName: currentUser.displayName,
      visibility: newRoom.visibility,
      invitedUids: [],
      invitedUsers: [],
      joinRequests: [],
      approvedMemberUids: [],
      endDate: endDateIso,
      isClosed: false,
      allowRecording: newRoom.allowRecording,
      moderatedSpeakers: newRoom.moderatedSpeakers,
      allowedSpeakerUids: [],
      raisedHandUsers: [],
      retentionExpiresAt: new Date(retentionMs).toISOString(),
      retentionExpiresAtMs: retentionMs,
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
    setRoomStatusFilter('active');
    setSelectedRoomId(created.id);
    setNewRoom((prev) => ({
      ...prev,
      title: '',
      endDate: defaultEndDateInput,
      allowRecording: false,
      visibility: 'public',
      moderatedSpeakers: true,
    }));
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
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ak-border)] pb-4">
        <div className="flex-1 min-w-[240px]">
          <div className="flex items-start gap-2">
            <h1
              onClick={() => subTab === 'schedule' && setEditingHeaderMeta((v) => !v)}
              className="font-cinzel font-bold text-2xl sm:text-3xl cursor-pointer hover:text-[#B89246] transition-colors"
              title="Click to edit title & notes"
            >
              {scheduleMeta.pageTitle}
            </h1>
            {subTab === 'schedule' && (
              <button
                type="button"
                onClick={() => setEditingHeaderMeta((v) => !v)}
                className="no-print mt-1 p-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] text-xs cursor-pointer"
                title="Edit schedule title, subtitle & notes"
              >
                <Pencil className="w-3.5 h-3.5 text-[#B89246]" />
              </button>
            )}
          </div>
          <p
            onClick={() => subTab === 'schedule' && setEditingHeaderMeta((v) => !v)}
            className="text-sm ak-text-muted cursor-pointer"
          >
            {scheduleMeta.pageSubtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl border border-[var(--ak-border)] text-xs font-semibold">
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
          <SectionGuideButton section="schedule" />
        </div>
      </div>

      {subTab === 'schedule' && (() => {
        const visibleColumns = !expandAllDays
          ? [
              {
                key: 'workdays',
                dayIdx: 0,
                day: schedule[0],
                headerLabel: scheduleMeta.workdaysGroupLabel,
                isGroupedWorkdays: true,
              },
              {
                key: 'day-5',
                dayIdx: 5,
                day: schedule[5],
                headerLabel: schedule[5]?.day || 'Friday Vacation',
                isGroupedWorkdays: false,
              },
              {
                key: 'day-6',
                dayIdx: 6,
                day: schedule[6],
                headerLabel: schedule[6]?.day || 'Saturday Vacation',
                isGroupedWorkdays: false,
              },
            ].filter((c) => Boolean(c.day))
          : schedule.map((d, di) => ({
              key: `day-${di}-${d.day}`,
              dayIdx: di,
              day: d,
              headerLabel: d.day,
              isGroupedWorkdays: false,
            }));

        const maxBlockRows = Math.max(1, ...visibleColumns.map((c) => c.day.blocks.length));
        const referenceBlocks = schedule[0]?.blocks || [];
        const todayBounds = todayDaySchedule ? getBlockTimingBounds(todayDaySchedule.blocks) : [];

        return (
          <div className="space-y-4">
            {/* Inline All-Text Header & Notes Editor */}
            {editingHeaderMeta && (
              <div className="no-print ak-gold-container rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-sm">Edit All Schedule Titles, Headers &amp; Notes</div>
                  <button
                    type="button"
                    onClick={() => setEditingHeaderMeta(false)}
                    className="p-1 rounded hover:bg-black/5 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Page Title</label>
                    <input
                      type="text"
                      value={metaDraft.pageTitle}
                      onChange={(e) => setMetaDraft((m) => ({ ...m, pageTitle: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Today&apos;s Plan Section Title</label>
                    <input
                      type="text"
                      value={metaDraft.todayPlanTitle}
                      onChange={(e) => setMetaDraft((m) => ({ ...m, todayPlanTitle: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block font-semibold mb-1">Page Subtitle</label>
                    <input
                      type="text"
                      value={metaDraft.pageSubtitle}
                      onChange={(e) => setMetaDraft((m) => ({ ...m, pageSubtitle: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Controls Section Title</label>
                    <input
                      type="text"
                      value={metaDraft.controlsTitle}
                      onChange={(e) => setMetaDraft((m) => ({ ...m, controlsTitle: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Grouped Workdays Header Label</label>
                    <input
                      type="text"
                      value={metaDraft.workdaysGroupLabel}
                      onChange={(e) => setMetaDraft((m) => ({ ...m, workdaysGroupLabel: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block font-semibold mb-1">Meal &amp; Schedule Note</label>
                    <textarea
                      rows={2}
                      value={metaDraft.mealNote}
                      onChange={(e) => setMetaDraft((m) => ({ ...m, mealNote: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingHeaderMeta(false)}
                    className="px-3 py-1.5 rounded-lg border border-[#C5A059] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={saveHeaderMetaEdit}
                    className="px-4 py-1.5 rounded-lg ak-gold-btn font-semibold cursor-pointer"
                  >
                    Save Titles &amp; Notes
                  </button>
                </div>
              </div>
            )}

            {/* TOP BANNER: Today's Plan as per Day of the Week & Week of the Month */}
            {todayDaySchedule && (
              <div className="ak-gold-container rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CalendarDays className="w-5 h-5 text-[#96722D]" />
                      <h2
                        onClick={() => setEditingHeaderMeta(true)}
                        className="font-cinzel font-bold text-lg sm:text-xl cursor-pointer hover:underline"
                        title="Click to edit heading"
                      >
                        {scheduleMeta.todayPlanTitle}: {todayDaySchedule.day} · {activeTodayWeekLabel} of Month
                      </h2>
                    </div>
                    <p className="text-xs ak-container-muted">
                      Live Date: <strong>{todayInfo.dateLabel}</strong> · Current Cycle Week:{' '}
                      <strong>{todayInfo.ordinal}</strong> ({todayDaySchedule.isWorkday ? 'Working Day' : 'Vacation Day'})
                    </p>
                  </div>

                  {/* Week & Day Switcher (Defaults to actual Today & actual Week of Month) */}
                  <div className="no-print flex flex-wrap items-center gap-1.5 text-xs">
                    <select
                      aria-label="Preview Day for Today's Plan"
                      value={todayPreviewDayIdx}
                      onChange={(e) =>
                        setTodayPreviewDayIdx(e.target.value === 'auto' ? 'auto' : Number(e.target.value))
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-neutral-900 font-semibold"
                    >
                      <option value="auto">Today ({schedule[todayInfo.dayIndex]?.day || todayInfo.weekdayName})</option>
                      {schedule.map((d, di) => (
                        <option key={d.day} value={di}>
                          {d.day}
                        </option>
                      ))}
                    </select>
                    <div className="flex flex-wrap items-center rounded-lg border border-[#C5A059] bg-white/80 p-0.5">
                      {(
                        [
                          { id: 'auto', label: `Live (${todayInfo.ordinal.replace(' Week', 'W')})` },
                          { id: 'week1', label: '1st Wk' },
                          { id: 'week2', label: '2nd Wk' },
                          { id: 'week3', label: '3rd Wk' },
                          { id: 'week4', label: '4th Wk' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTodayPreviewWeekKey(opt.id)}
                          className={`px-2 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                            todayPreviewWeekKey === opt.id
                              ? 'ak-gold-btn'
                              : 'text-neutral-800 hover:bg-[#C5A059]/15'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {todayDaySchedule.blocks.map((blk, bi) => {
                    const bound = todayBounds[bi] || resolveBlockHoursRange(blk);
                    const isActiveNow =
                      todayPreviewDayIdx === 'auto' &&
                      todayInfo.cycleHourNow >= bound.startHour &&
                      todayInfo.cycleHourNow < bound.endHour;
                    const activeWeekFocus = getBlockWeekPlan(blk, activeTodayWeekKey);

                    return (
                      <div
                        key={blk.id || `${resolvedTodayDayIdx}-${bi}`}
                        onClick={() =>
                          openBlockEditor(
                            resolvedTodayDayIdx,
                            bi,
                            !expandAllDays && todayDaySchedule.isWorkday ? 'workdays' : 'single'
                          )
                        }
                        className={`rounded-xl p-3 border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                          isActiveNow
                            ? 'bg-white text-[#1A1610] border-[#96722D] ring-2 ring-[#C5A059] shadow-sm'
                            : 'bg-white/80 text-[#1A1610] border-[#C5A059]/60 hover:border-[#96722D]'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-1.5 text-[11px]">
                            <span className="font-mono-num font-bold text-[#96722D]">
                              {bi + 1}. {blk.timeLabel}
                            </span>
                            <div className="flex items-center gap-1">
                              {isActiveNow && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-bold uppercase text-[9px]">
                                  Now
                                </span>
                              )}
                              <span className="font-semibold opacity-75">{blk.hours}h</span>
                            </div>
                          </div>
                          <div className="text-[11px] font-bold text-[#B89246] uppercase tracking-wide">
                            {blk.category}
                          </div>
                          <div className="text-xs leading-snug font-medium">{blk.activity}</div>
                        </div>

                        {activeWeekFocus ? (
                          <div className="rounded-lg bg-[#F5EFE1] border border-[#C5A059] p-2 text-[11px]">
                            <span className="font-bold text-[#96722D]">{activeTodayWeekLabel} Plan: </span>
                            <span className="text-[#1A1610]">{activeWeekFocus}</span>
                          </div>
                        ) : (
                          <div className="text-[10px] opacity-60 flex items-center justify-between pt-1 border-t border-[#C5A059]/25">
                            <span>Click to edit text, timing, or week plan</span>
                            <Pencil className="w-3 h-3" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Controls & Actions Bar */}
            <div className="no-print ak-gold-container-soft rounded-xl p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-2xl">
                  <div
                    onClick={() => setEditingHeaderMeta(true)}
                    className="font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer hover:underline"
                  >
                    <span>{scheduleMeta.controlsTitle}</span>
                    <Pencil className="w-3 h-3 text-[#B89246]" />
                  </div>
                  <div
                    onClick={() => setEditingHeaderMeta(true)}
                    className="cursor-pointer opacity-85"
                    title="Click to edit schedule note"
                  >
                    {scheduleMeta.mealNote}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddBlockPanel((v) => !v);
                      setShowQuickSwap(false);
                    }}
                    className="px-3 py-2 rounded-lg ak-gold-btn inline-flex items-center gap-1.5 cursor-pointer font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Block
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuickSwap((v) => !v);
                      setShowAddBlockPanel(false);
                    }}
                    className="px-3 py-2 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" /> Switch Blocks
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
                    <Download className="w-3.5 h-3.5" /> Download Image
                  </button>
                  {isCustomizedSinceDefault && (
                    <button
                      type="button"
                      onClick={() => exportScheduleImage(false)}
                      className="px-3 py-2 rounded-lg ak-gold-btn inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Save Version (4 Karam)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3 py-2 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetScheduleToDefault();
                      setIsCustomizedSinceDefault(false);
                      showToast('Restored default 7-block weekly schedule.', 'info');
                    }}
                    className="px-3 py-2 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset Default
                  </button>
                </div>
              </div>

              {/* Quick Block Switcher Bar */}
              {showQuickSwap && (
                <div className="pt-3 border-t border-[#C5A059]/40 flex flex-wrap items-end gap-3">
                  <div>
                    <label className="block font-semibold mb-1">First Block</label>
                    <select
                      value={quickSwapA}
                      onChange={(e) => setQuickSwapA(Number(e.target.value))}
                      className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    >
                      {referenceBlocks.map((b, bi) => (
                        <option key={b.id || bi} value={bi}>
                          Block {bi + 1}: {b.timeLabel} — {b.activity.slice(0, 32)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Switch With Block</label>
                    <select
                      value={quickSwapB}
                      onChange={(e) => setQuickSwapB(Number(e.target.value))}
                      className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    >
                      {referenceBlocks.map((b, bi) => (
                        <option key={b.id || bi} value={bi}>
                          Block {bi + 1}: {b.timeLabel} — {b.activity.slice(0, 32)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Apply To</label>
                    <select
                      value={quickSwapScope}
                      onChange={(e) => setQuickSwapScope(e.target.value as 'workdays' | 'all')}
                      className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    >
                      <option value="all">All 7 Days</option>
                      <option value="workdays">Working Days (Sun–Thu)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Timing Adjustment</label>
                    <select
                      value={quickSwapMode}
                      onChange={(e) => setQuickSwapMode(e.target.value as 'swap_slots' | 'keep_durations_reflow')}
                      className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    >
                      <option value="swap_slots">Adopt Target Slot Timings</option>
                      <option value="keep_durations_reflow">Keep Durations &amp; Reflow All Times</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleQuickSwapExecute(quickSwapA, quickSwapB, quickSwapScope, 0, quickSwapMode)}
                    className="px-4 py-2 rounded-lg ak-gold-btn font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" /> Switch &amp; Auto-Adjust Timing
                  </button>
                </div>
              )}

              {/* Add Additional Block Panel */}
              {showAddBlockPanel && (
                <form
                  onSubmit={handleAddBlockSubmit}
                  className="pt-3 border-t border-[#C5A059]/40 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                >
                  <div>
                    <label className="block font-semibold mb-1">Apply New Block To</label>
                    <select
                      value={newBlockForm.targetScope}
                      onChange={(e) =>
                        setNewBlockForm((f) => ({
                          ...f,
                          targetScope: e.target.value as 'workdays' | 'all' | 'single',
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    >
                      <option value="workdays">Working Days (Sun–Thu)</option>
                      <option value="all">All 7 Days</option>
                      <option value="single">Specific Day Only</option>
                    </select>
                  </div>
                  {newBlockForm.targetScope === 'single' && (
                    <div>
                      <label className="block font-semibold mb-1">Day</label>
                      <select
                        value={newBlockForm.dayIdx}
                        onChange={(e) =>
                          setNewBlockForm((f) => ({ ...f, dayIdx: Number(e.target.value) }))
                        }
                        className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                      >
                        {schedule.map((d, di) => (
                          <option key={d.day} value={di}>
                            {d.day}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block font-semibold mb-1">Insert Position</label>
                    <select
                      value={newBlockForm.insertAfterIdx}
                      onChange={(e) =>
                        setNewBlockForm((f) => ({ ...f, insertAfterIdx: Number(e.target.value) }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    >
                      <option value={-1}>At Start of Day (6 AM)</option>
                      {(schedule[newBlockForm.targetScope === 'single' ? newBlockForm.dayIdx : 0]?.blocks || []).map(
                        (b, bi) => (
                          <option key={b.id || bi} value={bi}>
                            After Block {bi + 1} ({b.timeLabel})
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Duration (Hours, Auto-Rebalances)</label>
                    <input
                      type="number"
                      min={0.5}
                      max={8}
                      step={0.5}
                      value={newBlockForm.hours}
                      onChange={(e) =>
                        setNewBlockForm((f) => ({ ...f, hours: Number(e.target.value) || 1 }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold mb-1">Block Activity Text</label>
                    <input
                      type="text"
                      required
                      placeholder="Describe activity for this new block..."
                      value={newBlockForm.activity}
                      onChange={(e) =>
                        setNewBlockForm((f) => ({ ...f, activity: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Category</label>
                    <input
                      type="text"
                      list="akrmna-schedule-categories"
                      value={newBlockForm.category}
                      onChange={(e) =>
                        setNewBlockForm((f) => ({ ...f, category: e.target.value }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setNewBlockForm((f) => ({ ...f, showWeekPlans: !f.showWeekPlans }))
                      }
                      className="px-3 py-2 rounded-lg border border-[#C5A059] font-semibold cursor-pointer"
                    >
                      {newBlockForm.showWeekPlans ? 'Hide 1st–4th Week' : '+ Optional Week 1–4'}
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg ak-gold-btn font-semibold cursor-pointer"
                    >
                      Insert &amp; Auto-Time
                    </button>
                  </div>

                  {newBlockForm.showWeekPlans && (
                    <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="Optional 1st Week Plan..."
                        value={newBlockForm.week1}
                        onChange={(e) => setNewBlockForm((f) => ({ ...f, week1: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                      />
                      <input
                        type="text"
                        placeholder="Optional 2nd Week Plan..."
                        value={newBlockForm.week2}
                        onChange={(e) => setNewBlockForm((f) => ({ ...f, week2: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                      />
                      <input
                        type="text"
                        placeholder="Optional 3rd Week Plan..."
                        value={newBlockForm.week3}
                        onChange={(e) => setNewBlockForm((f) => ({ ...f, week3: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                      />
                      <input
                        type="text"
                        placeholder="Optional 4th Week Plan..."
                        value={newBlockForm.week4}
                        onChange={(e) => setNewBlockForm((f) => ({ ...f, week4: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                      />
                    </div>
                  )}
                </form>
              )}
            </div>

            <datalist id="akrmna-schedule-categories">
              {MASTERY_CATEGORIES_8.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>

            {/* Day / Column Header Inline Editor */}
            {editingDayCol && (
              <div className="no-print ak-gold-container rounded-xl p-4 flex flex-wrap items-center gap-3 text-xs">
                <span className="font-bold">Edit Day / Column Label:</span>
                <input
                  type="text"
                  value={editingDayCol.dayName}
                  onChange={(e) =>
                    setEditingDayCol((dc) => (dc ? { ...dc, dayName: e.target.value } : null))
                  }
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900 text-sm"
                />
                {editingDayCol.kind === 'day' && (
                  <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingDayCol.isWorkday}
                      onChange={(e) =>
                        setEditingDayCol((dc) => (dc ? { ...dc, isWorkday: e.target.checked } : null))
                      }
                    />
                    Working Day (Sun–Thu group)
                  </label>
                )}
                <button
                  type="button"
                  onClick={saveDayHeaderEdit}
                  className="px-4 py-2 rounded-lg ak-gold-btn font-semibold cursor-pointer"
                >
                  Save Header
                </button>
                <button
                  type="button"
                  onClick={() => setEditingDayCol(null)}
                  className="px-3 py-2 rounded-lg border border-[#C5A059] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            {/* Comprehensive Block Editor (All Text, Timing, Auto-Ripple, Switch Block, Add/Remove, Week 1-4) */}
            {editingBlock && schedule[editingBlock.dayIdx] && (
              <div className="no-print ak-gold-container rounded-2xl p-4 sm:p-5 space-y-4 text-xs border-2 border-[#C5A059]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C5A059]/40 pb-3">
                  <div>
                    <div className="font-cinzel font-bold text-base">
                      Edit Block #{editingBlock.blockIdx + 1} · {schedule[editingBlock.dayIdx].day}
                    </div>
                    <div className="ak-container-muted">
                      Edit all text, adjust timing automatically, add optional 1st–4th week plans, or switch/remove blocks.
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Apply changes scope"
                      value={editingBlock.applyScope}
                      onChange={(e) =>
                        setEditingBlock((eb) =>
                          eb ? { ...eb, applyScope: e.target.value as 'single' | 'workdays' | 'all' } : null
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-neutral-900 font-semibold"
                    >
                      <option value="single">This Day Only ({schedule[editingBlock.dayIdx].day})</option>
                      <option value="workdays">All Working Days (Sun–Thu)</option>
                      <option value="all">All 7 Days</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setEditingBlock(null)}
                      className="p-1.5 rounded-lg border border-[#C5A059] hover:bg-black/5 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Activity Text & Category */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="block font-semibold mb-1">Block Activity Text</label>
                    <textarea
                      rows={3}
                      value={editingBlock.activity}
                      onChange={(e) =>
                        setEditingBlock((eb) => (eb ? { ...eb, activity: e.target.value } : null))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900 text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <div>
                      <label className="block font-semibold mb-1">Category (Select or Type Custom)</label>
                      <input
                        type="text"
                        list="akrmna-schedule-categories"
                        value={editingBlock.category}
                        onChange={(e) =>
                          setEditingBlock((eb) => (eb ? { ...eb, category: e.target.value } : null))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Custom Time Text</label>
                      <input
                        type="text"
                        value={editingBlock.timeLabel}
                        onChange={(e) =>
                          setEditingBlock((eb) => (eb ? { ...eb, timeLabel: e.target.value } : null))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900 font-mono-num"
                      />
                    </div>
                  </div>
                </div>

                {/* Timing Adjuster (Start, End, Hours, Auto-Ripple) */}
                <div className="rounded-xl bg-white/75 border border-[#C5A059]/60 p-3 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-[#1A1610]">
                  <div>
                    <label className="block font-semibold mb-1">Start Time</label>
                    <select
                      value={editingBlock.startHour}
                      onChange={(e) => {
                        const nextStart = Number(e.target.value);
                        setEditingBlock((eb) => {
                          if (!eb) return null;
                          const nextEnd = Math.max(nextStart + 0.5, eb.endHour);
                          return {
                            ...eb,
                            startHour: nextStart,
                            endHour: nextEnd,
                            hours: Number((nextEnd - nextStart).toFixed(2)),
                            timeLabel: formatCycleRange(nextStart, nextEnd),
                          };
                        });
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white"
                    >
                      {TIMELINE_HOUR_OPTIONS.slice(0, -1).map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">End Time</label>
                    <select
                      value={editingBlock.endHour}
                      onChange={(e) => {
                        const nextEnd = Number(e.target.value);
                        setEditingBlock((eb) => {
                          if (!eb) return null;
                          const safeEnd = Math.max(eb.startHour + 0.5, nextEnd);
                          return {
                            ...eb,
                            endHour: safeEnd,
                            hours: Number((safeEnd - eb.startHour).toFixed(2)),
                            timeLabel: formatCycleRange(eb.startHour, safeEnd),
                          };
                        });
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white"
                    >
                      {TIMELINE_HOUR_OPTIONS.filter((opt) => opt.value > editingBlock.startHour).map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Hours</label>
                    <input
                      type="number"
                      min={0.5}
                      max={24}
                      step={0.5}
                      value={editingBlock.hours}
                      onChange={(e) => {
                        const h = Math.max(0.5, Number(e.target.value) || 0.5);
                        setEditingBlock((eb) => {
                          if (!eb) return null;
                          const nextEnd = Math.min(30, eb.startHour + h);
                          return {
                            ...eb,
                            hours: h,
                            endHour: nextEnd,
                            timeLabel: formatCycleRange(eb.startHour, nextEnd),
                          };
                        });
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white font-mono-num"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer pb-2">
                    <input
                      type="checkbox"
                      checked={editingBlock.autoRippleTiming}
                      onChange={(e) =>
                        setEditingBlock((eb) => (eb ? { ...eb, autoRippleTiming: e.target.checked } : null))
                      }
                    />
                    Auto-adjust neighbor block timings
                  </label>
                </div>

                {/* Switch With Another Block (Auto-Adjust Timing) */}
                {schedule[editingBlock.dayIdx].blocks.length > 1 && (
                  <div className="rounded-xl bg-white/75 border border-[#C5A059]/60 p-3 flex flex-wrap items-end justify-between gap-3 text-[#1A1610]">
                    <div className="flex flex-wrap items-end gap-2 flex-1">
                      <div>
                        <label className="block font-semibold mb-1">Switch With Another Block</label>
                        <select
                          value={editingBlock.switchTargetIdx}
                          onChange={(e) =>
                            setEditingBlock((eb) => (eb ? { ...eb, switchTargetIdx: Number(e.target.value) } : null))
                          }
                          className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white"
                        >
                          {schedule[editingBlock.dayIdx].blocks.map((b, bi) =>
                            bi === editingBlock.blockIdx ? null : (
                              <option key={b.id || bi} value={bi}>
                                Block {bi + 1} ({b.timeLabel}) — {b.activity.slice(0, 36)}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Timing Behavior</label>
                        <select
                          value={editingBlock.switchMode}
                          onChange={(e) =>
                            setEditingBlock((eb) =>
                              eb
                                ? { ...eb, switchMode: e.target.value as 'swap_slots' | 'keep_durations_reflow' }
                                : null
                            )
                          }
                          className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white"
                        >
                          <option value="swap_slots">Switch &amp; Adopt Slot Timings</option>
                          <option value="keep_durations_reflow">Switch &amp; Reflow by Durations</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleQuickSwapExecute(
                            editingBlock.blockIdx,
                            editingBlock.switchTargetIdx,
                            editingBlock.applyScope,
                            editingBlock.dayIdx,
                            editingBlock.switchMode
                          );
                          setEditingBlock(null);
                        }}
                        className="px-3 py-2 rounded-lg ak-gold-btn font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" /> Switch Now
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={editingBlock.blockIdx === 0}
                        onClick={() => {
                          handleQuickSwapExecute(
                            editingBlock.blockIdx,
                            editingBlock.blockIdx - 1,
                            editingBlock.applyScope,
                            editingBlock.dayIdx,
                            editingBlock.switchMode
                          );
                          setEditingBlock(null);
                        }}
                        className="px-2.5 py-2 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" /> Earlier
                      </button>
                      <button
                        type="button"
                        disabled={editingBlock.blockIdx >= schedule[editingBlock.dayIdx].blocks.length - 1}
                        onClick={() => {
                          handleQuickSwapExecute(
                            editingBlock.blockIdx,
                            editingBlock.blockIdx + 1,
                            editingBlock.applyScope,
                            editingBlock.dayIdx,
                            editingBlock.switchMode
                          );
                          setEditingBlock(null);
                        }}
                        className="px-2.5 py-2 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" /> Later
                      </button>
                    </div>
                  </div>
                )}

                {/* Optional 1st, 2nd, 3rd, and 4th Week Plans */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">
                      Optional Monthly Week Plans (1st, 2nd, 3rd &amp; 4th Week of the Month)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingBlock((eb) => (eb ? { ...eb, showWeekPlans: !eb.showWeekPlans } : null))
                      }
                      className="underline font-semibold cursor-pointer"
                    >
                      {editingBlock.showWeekPlans ? 'Hide Week 1–4 Inputs' : '+ Add / Edit Week 1–4 Plans'}
                    </button>
                  </div>

                  {editingBlock.showWeekPlans && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {(
                        [
                          { key: 'week1', label: '1st Week Plan (Days 1–7)' },
                          { key: 'week2', label: '2nd Week Plan (Days 8–14)' },
                          { key: 'week3', label: '3rd Week Plan (Days 15–21)' },
                          { key: 'week4', label: '4th Week Plan (Days 22–End)' },
                        ] as const
                      ).map((wk) => (
                        <div key={wk.key}>
                          <label className="block font-semibold mb-1">{wk.label}</label>
                          <input
                            type="text"
                            placeholder={`Optional ${wk.label.split(' (')[0]}...`}
                            value={editingBlock[wk.key]}
                            onChange={(e) =>
                              setEditingBlock((eb) => (eb ? { ...eb, [wk.key]: e.target.value } : null))
                            }
                            className="w-full px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Editor Footer Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#C5A059]/40">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNewBlockForm((f) => ({
                          ...f,
                          targetScope: editingBlock.applyScope,
                          dayIdx: editingBlock.dayIdx,
                          insertAfterIdx: editingBlock.blockIdx,
                        }));
                        setShowAddBlockPanel(true);
                        setEditingBlock(null);
                      }}
                      className="px-3 py-2 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Block Below
                    </button>
                    <button
                      type="button"
                      disabled={schedule[editingBlock.dayIdx].blocks.length <= 1}
                      onClick={() =>
                        handleRemoveBlock(
                          editingBlock.dayIdx,
                          editingBlock.blockIdx,
                          editingBlock.applyScope,
                          'absorb_gap'
                        )
                      }
                      className="px-3 py-2 rounded-lg border border-red-400 text-red-700 font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove Block (Auto-Adjust Timing)
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingBlock(null)}
                      className="px-3 py-2 rounded-lg border border-[#C5A059] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={saveBlockEdit}
                      className="px-4 py-2 rounded-lg ak-gold-btn font-semibold cursor-pointer"
                    >
                      Save Block Changes
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Mobile Card Layout (Zero horizontal table squeeze on small viewports) */}
            <div className="md:hidden space-y-4">
              {visibleColumns.map((col) => (
                <div key={col.key} className="ak-surface border border-[var(--ak-border)] rounded-xl overflow-hidden">
                  <div className="ak-gold-container px-4 py-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingDayCol({
                          kind: col.isGroupedWorkdays ? 'workdays_group' : 'day',
                          dayIdx: col.dayIdx,
                          dayName: col.headerLabel,
                          isWorkday: col.day.isWorkday,
                        })
                      }
                      className="font-cinzel font-bold text-sm text-left flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{col.headerLabel}</span>
                      <Pencil className="w-3 h-3 opacity-70" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewBlockForm((f) => ({
                          ...f,
                          targetScope: col.isGroupedWorkdays ? 'workdays' : 'single',
                          dayIdx: col.dayIdx,
                          insertAfterIdx: col.day.blocks.length - 1,
                        }));
                        setShowAddBlockPanel(true);
                      }}
                      className="px-2 py-1 rounded-lg bg-white/80 text-[#1A1610] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Block
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--ak-border)]">
                    {col.day.blocks.map((blk, bIdx) => (
                      <div key={blk.id || bIdx} className="p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono-num font-bold text-[#96722D]">
                            {bIdx + 1}. {blk.timeLabel} ({blk.hours}h)
                          </span>
                          <span className="font-semibold text-[#B89246]">{blk.category}</span>
                        </div>
                        <div
                          onClick={() =>
                            openBlockEditor(col.dayIdx, bIdx, col.isGroupedWorkdays ? 'workdays' : 'single')
                          }
                          className="text-xs leading-snug cursor-pointer"
                        >
                          {blk.activity}
                        </div>
                        {hasAnyWeekPlans(blk) && (
                          <div className="grid grid-cols-2 gap-1 text-[10px]">
                            {(['week1', 'week2', 'week3', 'week4'] as const).map((wk, wi) => {
                              const val = blk.weeklyPlans?.[wk];
                              if (!val) return null;
                              const isCurrent = wk === activeTodayWeekKey;
                              return (
                                <div
                                  key={wk}
                                  className={`px-2 py-1 rounded border ${
                                    isCurrent
                                      ? 'ak-gold-container font-bold border-[#96722D]'
                                      : 'border-[var(--ak-border)] opacity-85'
                                  }`}
                                >
                                  W{wi + 1}: {val}
                                </div>
                              );
                            })}
                          </div>
                        )}
                        <div className="no-print flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              openBlockEditor(col.dayIdx, bIdx, col.isGroupedWorkdays ? 'workdays' : 'single')
                            }
                            className="px-2 py-1 rounded border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> Edit / Timing / Weeks
                          </button>
                          {bIdx > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickSwapExecute(
                                  bIdx,
                                  bIdx - 1,
                                  col.isGroupedWorkdays ? 'workdays' : 'single',
                                  col.dayIdx,
                                  'swap_slots'
                                )
                              }
                              className="px-2 py-1 rounded border border-[var(--ak-border)] inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" /> Up
                            </button>
                          )}
                          {bIdx < col.day.blocks.length - 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickSwapExecute(
                                  bIdx,
                                  bIdx + 1,
                                  col.isGroupedWorkdays ? 'workdays' : 'single',
                                  col.dayIdx,
                                  'swap_slots'
                                )
                              }
                              className="px-2 py-1 rounded border border-[var(--ak-border)] inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" /> Down
                            </button>
                          )}
                          {col.day.blocks.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveBlock(
                                  col.dayIdx,
                                  bIdx,
                                  col.isGroupedWorkdays ? 'workdays' : 'single',
                                  'absorb_gap'
                                )
                              }
                              className="px-2 py-1 rounded border border-red-300 text-red-600 inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Full Grid Table (Editable Columns, Editable Time Column, Add/Remove/Swap per cell) */}
            <div data-share-id="weekly-schedule" className="hidden md:block overflow-x-auto rounded-xl border border-[var(--ak-border)]">
              <div className="no-print flex items-center justify-end px-3 py-1.5 border-b border-[var(--ak-border)] bg-[var(--ak-surface)]">
                <ShareLinkButton
                  section="schedule"
                  tab="schedule"
                  itemId="weekly-schedule"
                  title="Weekly Schedule — Akrmna"
                  label="Share Weekly Schedule"
                  compact
                  variant="gold"
                />
              </div>
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="ak-gold-container">
                    <th className="p-3 border-b border-[#C5A059] w-44">Days / Time</th>
                    {visibleColumns.map((col) => (
                      <th
                        key={col.key}
                        onClick={() =>
                          setEditingDayCol({
                            kind: col.isGroupedWorkdays ? 'workdays_group' : 'day',
                            dayIdx: col.dayIdx,
                            dayName: col.headerLabel,
                            isWorkday: col.day.isWorkday,
                          })
                        }
                        className="p-3 border-b border-[#C5A059] min-w-[220px] cursor-pointer hover:bg-[#C5A059]/20 transition-colors"
                        title="Click to edit day header"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span>{col.headerLabel}</span>
                          <Pencil className="w-3 h-3 opacity-60 no-print" />
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: maxBlockRows }, (_, bIdx) => {
                    const refBlk = referenceBlocks[bIdx];
                    return (
                      <tr key={bIdx} className="border-b border-[var(--ak-border)] align-top">
                        <td
                          onClick={() => refBlk && openBlockEditor(0, bIdx, 'all')}
                          className="p-3 font-mono-num font-semibold whitespace-nowrap cursor-pointer hover:bg-[#C5A059]/10"
                          title="Click to adjust time slot across all days"
                        >
                          <div className="text-[11px] text-[#B89246]">Block {bIdx + 1}</div>
                          <div>{refBlk?.timeLabel || `Slot ${bIdx + 1}`}</div>
                          {refBlk && <div className="text-[11px] opacity-70">{refBlk.hours}h</div>}
                        </td>
                        {visibleColumns.map((col) => {
                          const blk = col.day.blocks[bIdx];
                          const scopeForCell: 'workdays' | 'single' = col.isGroupedWorkdays ? 'workdays' : 'single';
                          if (!blk) {
                            return (
                              <td key={col.key} className="p-3 text-center align-middle opacity-75">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewBlockForm((f) => ({
                                      ...f,
                                      targetScope: scopeForCell,
                                      dayIdx: col.dayIdx,
                                      insertAfterIdx: col.day.blocks.length - 1,
                                    }));
                                    setShowAddBlockPanel(true);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-dashed border-[#C5A059] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#C5A059]/10"
                                >
                                  <Plus className="w-3.5 h-3.5" /> Add Block
                                </button>
                              </td>
                            );
                          }

                          return (
                            <td
                              key={col.key}
                              className="p-3 hover:bg-[#C5A059]/10 transition-colors group"
                            >
                              <div
                                onClick={() => openBlockEditor(col.dayIdx, bIdx, scopeForCell)}
                                className="cursor-pointer space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#B89246]">
                                  <span>
                                    {blk.category} · {blk.hours}h
                                  </span>
                                  {blk.timeLabel !== refBlk?.timeLabel && (
                                    <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[#C5A059]/15">
                                      {blk.timeLabel}
                                    </span>
                                  )}
                                </div>
                                <div className="leading-snug text-xs sm:text-sm">{blk.activity}</div>

                                {hasAnyWeekPlans(blk) && (
                                  <div className="space-y-1 pt-1">
                                    {(['week1', 'week2', 'week3', 'week4'] as const).map((wk, wi) => {
                                      const val = blk.weeklyPlans?.[wk];
                                      if (!val) return null;
                                      const isCurrent = wk === activeTodayWeekKey;
                                      return (
                                        <div
                                          key={wk}
                                          className={`text-[11px] px-2 py-0.5 rounded border ${
                                            isCurrent
                                              ? 'ak-gold-container font-bold border-[#96722D]'
                                              : 'border-[var(--ak-border)] opacity-85'
                                          }`}
                                        >
                                          <span className="font-semibold">
                                            {wi === 0 ? '1st' : wi === 1 ? '2nd' : wi === 2 ? '3rd' : '4th'} Wk:{' '}
                                          </span>
                                          {val}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>

                              <div className="no-print flex flex-wrap items-center gap-1 pt-2 opacity-80 group-hover:opacity-100 text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => openBlockEditor(col.dayIdx, bIdx, scopeForCell)}
                                  className="px-1.5 py-0.5 rounded border border-[#C5A059] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                                  title="Edit text, timing, weeks, or switch block"
                                >
                                  <Pencil className="w-2.5 h-2.5" /> Edit
                                </button>
                                {bIdx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleQuickSwapExecute(bIdx, bIdx - 1, scopeForCell, col.dayIdx, 'swap_slots')
                                    }
                                    className="px-1.5 py-0.5 rounded border border-[var(--ak-border)] cursor-pointer"
                                    title="Switch with previous block & auto-adjust timing"
                                  >
                                    ↑
                                  </button>
                                )}
                                {bIdx < col.day.blocks.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleQuickSwapExecute(bIdx, bIdx + 1, scopeForCell, col.dayIdx, 'swap_slots')
                                    }
                                    className="px-1.5 py-0.5 rounded border border-[var(--ak-border)] cursor-pointer"
                                    title="Switch with next block & auto-adjust timing"
                                  >
                                    ↓
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewBlockForm((f) => ({
                                      ...f,
                                      targetScope: scopeForCell,
                                      dayIdx: col.dayIdx,
                                      insertAfterIdx: bIdx,
                                    }));
                                    setShowAddBlockPanel(true);
                                  }}
                                  className="px-1.5 py-0.5 rounded border border-[var(--ak-border)] cursor-pointer"
                                  title="Add block below"
                                >
                                  +
                                </button>
                                {col.day.blocks.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveBlock(col.dayIdx, bIdx, scopeForCell, 'absorb_gap')}
                                    className="px-1.5 py-0.5 rounded border border-red-300 text-red-600 cursor-pointer"
                                    title="Remove block & adjust neighbor timing"
                                  >
                                    ×
                                  </button>
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Editable Yearly Schedule (12 -> 1 Hijri & Gregorian with Live Current Month Highlight) */}
            <YearlyScheduleCard
              data={scheduleMeta.yearlySchedule}
              onRequireAuth={() => requireAuth('edit your yearly schedule')}
              onSave={(nextYearly) => {
                setScheduleMeta((prev) => ({
                  ...prev,
                  yearlySchedule: nextYearly,
                }));
                showToast('Yearly schedule saved.', 'success');
              }}
            />
          </div>
        );
      })()}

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
              <span className="mx-1 opacity-30">|</span>
              <button
                type="button"
                onClick={() => setRoomStatusFilter('active')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer font-medium ${
                  roomStatusFilter === 'active'
                    ? 'bg-emerald-600 text-white'
                    : 'border border-[var(--ak-border)]'
                }`}
              >
                Active ({activeRoomsCount})
              </button>
              <button
                type="button"
                onClick={() => setRoomStatusFilter('closed')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer font-medium ${
                  roomStatusFilter === 'closed'
                    ? 'bg-neutral-700 text-white'
                    : 'border border-[var(--ak-border)]'
                }`}
              >
                Ended (7-Day Download) ({closedRoomsCount})
              </button>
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
              <select
                value={newRoom.mode}
                onChange={(e) => setNewRoom((r) => ({ ...r, mode: e.target.value as 'Online' | 'Physical' }))}
                className="px-2.5 py-2 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
              >
                <option value="Online">Online</option>
                <option value="Physical">Physical</option>
              </select>

              <div className="sm:col-span-4 flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="font-semibold text-[#6E5320] inline-flex items-center gap-1.5 whitespace-nowrap">
                    <CalendarDays className="w-3.5 h-3.5" /> Room End Date (Required):
                  </label>
                  <input
                    type="date"
                    required
                    min={todayDateInput}
                    value={newRoom.endDate}
                    onChange={(e) => setNewRoom((r) => ({ ...r, endDate: e.target.value }))}
                    className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-neutral-900"
                  />
                  <select
                    value={newRoom.visibility}
                    onChange={(e) => setNewRoom((r) => ({ ...r, visibility: e.target.value as 'public' | 'private' }))}
                    className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-neutral-900 font-semibold"
                  >
                    <option value="public">Public (Anyone can join)</option>
                    <option value="private">Private (Invite or request to join)</option>
                  </select>
                </div>
                <label className="inline-flex items-start gap-2 cursor-pointer text-[11px] text-[#6E5320]">
                  <input
                    type="checkbox"
                    checked={newRoom.moderatedSpeakers}
                    onChange={(e) => setNewRoom((r) => ({ ...r, moderatedSpeakers: e.target.checked }))}
                    className="mt-0.5 accent-[#B89246]"
                  />
                  <span>
                    <strong>Moderated speaker stage (recommended).</strong> Participants raise their hand to request the mic, the host or leader can approve one or multiple speakers at once, and non-speakers&apos; video stays hidden until they speak.
                  </span>
                </label>
                <label className="inline-flex items-start gap-2 cursor-pointer text-[11px] text-[#6E5320]">
                  <input
                    type="checkbox"
                    checked={newRoom.allowRecording}
                    onChange={(e) => setNewRoom((r) => ({ ...r, allowRecording: e.target.checked }))}
                    className="mt-0.5 accent-[#B89246]"
                  />
                  <span>
                    <strong>Optional: Allow Session Recording.</strong> If checked, recordings stay downloadable for <strong>1 week after the room ends</strong>, then are automatically deleted from the server and database. Leave unchecked to delete the room immediately when ended (zero server storage).
                  </span>
                </label>
              </div>
              <div className="sm:col-span-2 flex items-end justify-end">
                <button type="submit" className="w-full sm:w-auto px-5 py-2 rounded-lg ak-gold-btn font-semibold cursor-pointer">
                  Launch Room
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
              {filteredRooms.length === 0 ? (
                <div className="ak-surface border rounded-xl p-4 text-xs ak-text-muted text-center">
                  {roomStatusFilter === 'active'
                    ? 'No active rooms right now. Create a new room to get started.'
                    : 'No closed or expired rooms yet.'}
                </div>
              ) : (
                filteredRooms.map((r) => {
                  const closed = isRoomClosed(r);
                  const expired = isRoomExpired(r);
                  return (
                    <button
                      key={r.id}
                      data-share-id={r.id}
                      type="button"
                      onClick={() => setSelectedRoomId(r.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                        activeRoom?.id === r.id ? 'ak-gold-container' : 'ak-surface hover:border-[#C5A059]'
                      } ${closed ? 'opacity-80' : ''}`}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="inline-flex items-center gap-1">
                          {isRoomPrivate(r) ? (
                            <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                          ) : (
                            <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          )}
                          {isRoomPrivate(r) ? 'Private' : 'Public'} · {r.mode}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          {isRoomCreator(r) && (r.joinRequests || []).length > 0 && (
                            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
                              {(r.joinRequests || []).length} req
                            </span>
                          )}
                          <span>{r.areaScope}</span>
                        </span>
                      </div>
                      <div className="font-bold text-sm">{r.title}</div>
                      <div className="text-xs opacity-75">
                        {r.category} · Leader: {r.leaderName}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] pt-0.5">
                        <span className="inline-flex items-center gap-1 opacity-80">
                          <CalendarDays className="w-3 h-3 text-[#B89246]" />
                          {closed
                            ? formatTimeRemaining(getRoomRetentionExpiryMs(r))
                            : r.endDate
                              ? `Ends ${formatRoomEndDate(r.endDate)}`
                              : 'No end date'}
                        </span>
                        <span className={`text-[10px] font-bold ${closed ? 'text-rose-600 dark:text-rose-400' : r.allowRecording ? 'text-[#B89246]' : 'opacity-65'}`}>
                          {closed
                            ? r.allowRecording ? '7-Day Download' : 'Deleting'
                            : r.allowRecording ? 'Recordable' : 'No Recording'}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Active Room Detail */}
            {activeRoom && (() => {
              const roomIsClosed = isRoomClosed(activeRoom);
              const roomIsExpired = isRoomExpired(activeRoom);
              const canManageRoom = isRoomCreator(activeRoom);
              const roomIsPrivate = isRoomPrivate(activeRoom);
              const userHasAccess = hasRoomAccess(activeRoom);
              const userHasPendingReq = hasPendingJoinRequest(activeRoom);
              const inviteMatches = inviteQuery.trim()
                ? users
                    .filter((u) => {
                      if (u.uid === currentUser.uid) return false;
                      if ((activeRoom.invitedUids || []).includes(u.uid)) return false;
                      const q = inviteQuery.trim().toLowerCase();
                      return (
                        u.displayName.toLowerCase().includes(q) ||
                        u.uin.toLowerCase().includes(q)
                      );
                    })
                    .slice(0, 6)
                : [];
              const activeRoomRecordings = roomRecordings.filter(
                (rec) => rec.roomId === activeRoom.id && rec.expiresAtMs > Date.now()
              );
              const retentionExpiryMs = getRoomRetentionExpiryMs(activeRoom);
              return (
              <div className="lg:col-span-2 ak-surface border rounded-xl p-5 space-y-5">
                {roomIsClosed && (
                  <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {activeRoom.isClosed
                        ? `Session ended${activeRoom.closedAt ? ` on ${formatRoomEndDate(activeRoom.closedAt)}` : ''}. `
                        : `Room ended on ${formatRoomEndDate(activeRoom.endDate)}. `}
                      {formatTimeRemaining(retentionExpiryMs)} (auto-deleted from server &amp; database).
                    </span>
                    {canManageRoom && (
                      <button
                        type="button"
                        onClick={() => handleReopenRoom(activeRoom)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Reopen Room
                      </button>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ak-border)] pb-4">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#B89246]">
                      {activeRoom.roomScopeType} {activeRoom.mode} Room · {activeRoom.areaScope} ({activeRoom.district}, {activeRoom.city})
                    </div>
                    <h2 className="font-cinzel font-bold text-xl">{activeRoom.title}</h2>
                    <div className="flex flex-wrap items-center gap-3">
                      <UserBadge uid={activeRoom.leaderUid} name={activeRoom.leaderName} uin={activeRoom.leaderUin} compact />
                      <span className="text-xs inline-flex items-center gap-1 opacity-80">
                        <CalendarDays className="w-3.5 h-3.5 text-[#B89246]" />
                        {activeRoom.endDate ? `Ends ${formatRoomEndDate(activeRoom.endDate)}` : 'No end date set'}
                      </span>
                    </div>
                    {canManageRoom && (
                      <div className="pt-2 flex flex-wrap items-center gap-2 text-xs">
                        {editingEndDateRoomId === activeRoom.id ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="date"
                              min={todayDateInput}
                              value={endDateDraft}
                              onChange={(e) => setEndDateDraft(e.target.value)}
                              className="px-2 py-1 rounded-lg border border-[#C5A059] bg-transparent text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleUpdateRoomEndDate(activeRoom)}
                              className="px-2.5 py-1 rounded-lg ak-gold-btn text-[11px] font-semibold cursor-pointer"
                            >
                              Save Date
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingEndDateRoomId(null)}
                              className="px-2 py-1 rounded-lg border border-[var(--ak-border)] text-[11px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEndDateRoomId(activeRoom.id);
                              setEndDateDraft(toDateInputVal(activeRoom.endDate));
                            }}
                            className="px-2.5 py-1 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
                          >
                            <CalendarDays className="w-3 h-3 text-[#B89246]" />
                            {activeRoom.endDate ? 'Change End Date' : 'Add End Date'}
                          </button>
                        )}

                        {!roomIsClosed && (
                          <button
                            type="button"
                            onClick={() => handleToggleRoomVisibility(activeRoom)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              roomIsPrivate
                                ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {roomIsPrivate ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                            {roomIsPrivate ? 'Private (Invite/Request)' : 'Public'}
                          </button>
                        )}

                        {!roomIsClosed && (
                          <button
                            type="button"
                            onClick={() => handleToggleAllowRecording(activeRoom)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                              activeRoom.allowRecording
                                ? 'border-[#C5A059] bg-[#C5A059]/15 text-[#B89246]'
                                : 'border-[var(--ak-border)] hover:border-[#C5A059]'
                            }`}
                          >
                            {activeRoom.allowRecording ? 'Recording: ON (7d auto-delete)' : 'Recording: OFF (no storage)'}
                          </button>
                        )}

                        {!activeRoom.isClosed && !roomIsExpired && (
                          confirmCloseRoomId === activeRoom.id ? (
                            <div className="inline-flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                                {activeRoom.allowRecording || activeRoomRecordings.length > 0
                                  ? 'End room? Recordings delete in 7 days.'
                                  : 'Recording is off — closing deletes this room now.'}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCloseRoom(activeRoom)}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                {activeRoom.allowRecording || activeRoomRecordings.length > 0 ? 'Confirm End' : 'Close & Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCloseRoomId(null)}
                                className="px-2 py-1 rounded-lg border border-[var(--ak-border)] text-[11px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmCloseRoomId(activeRoom.id)}
                              className="px-2.5 py-1 rounded-lg border border-rose-500/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-[11px] font-semibold cursor-pointer"
                            >
                              Close Room
                            </button>
                          )
                        )}

                        {confirmDeleteRoomId === activeRoom.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">Delete forever?</span>
                            <button
                              type="button"
                              onClick={() => void handleDeleteRoom(activeRoom)}
                              className="px-2.5 py-1 rounded-lg bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Yes, Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteRoomId(null)}
                              className="px-2 py-1 rounded-lg border border-[var(--ak-border)] text-[11px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRoomId(activeRoom.id)}
                            className="px-2.5 py-1 rounded-lg border border-[var(--ak-border)] hover:border-rose-500/60 hover:text-rose-600 inline-flex items-center gap-1 text-[11px] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Delete Room
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <PostShareBookmarkActions
                      section="schedule"
                      tab="rooms"
                      itemId={activeRoom.id}
                      title={activeRoom.title}
                      summary={`${activeRoom.mode} Room · ${activeRoom.category}`}
                      compact
                    />
                    {!roomIsClosed && userHasAccess && (
                      activeJoinedRoomId === activeRoom.id ? (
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
                      )
                    )}
                  </div>
                </div>

                {/* Host Invite & Join Requests Manager (Private Rooms) */}
                {canManageRoom && roomIsPrivate && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-3.5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                        <Lock className="w-3.5 h-3.5" /> Private Room Access — Invites &amp; Join Requests
                      </span>
                      <span className="text-[11px] opacity-75">
                        {(activeRoom.invitedUsers || []).length} invited · {(activeRoom.joinRequests || []).length} pending
                      </span>
                    </div>

                    {/* Pending Join Requests */}
                    {(activeRoom.joinRequests || []).length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold opacity-80">Pending Join Requests</div>
                        {(activeRoom.joinRequests || []).map((req) => (
                          <div
                            key={req.uid}
                            className="p-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold">{req.name} ({req.uin})</div>
                              {req.message && <div className="text-[11px] opacity-75 truncate">&ldquo;{req.message}&rdquo;</div>}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleApproveJoinRequest(activeRoom, req.uid)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeclineJoinRequest(activeRoom, req.uid)}
                                className="px-2 py-1 rounded-lg border border-rose-500/40 text-rose-600 dark:text-rose-400 text-[11px] cursor-pointer"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Invite Members Search */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <UserPlus className="w-3.5 h-3.5 text-[#B89246] shrink-0" />
                        <input
                          type="text"
                          value={inviteQuery}
                          onChange={(e) => setInviteQuery(e.target.value)}
                          placeholder="Search member by name or UIN to invite..."
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] text-xs"
                        />
                      </div>
                      {inviteMatches.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {inviteMatches.map((u) => (
                            <div
                              key={u.uid}
                              className="p-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] flex items-center justify-between gap-2"
                            >
                              <span className="truncate font-medium">{u.displayName} · {u.uin}</span>
                              <button
                                type="button"
                                onClick={() => handleInviteMemberToRoom(activeRoom, u)}
                                className="px-2 py-0.5 rounded ak-gold-btn text-[11px] font-semibold shrink-0 cursor-pointer"
                              >
                                Invite
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Invited & Approved Members */}
                    {(activeRoom.invitedUsers || []).length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold opacity-80">Invited &amp; Approved Members</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(activeRoom.invitedUsers || []).map((m) => (
                            <span
                              key={m.uid}
                              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] text-[11px]"
                            >
                              <span>{m.name} ({m.uin})</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveInvitedMember(activeRoom, m.uid)}
                                className="text-rose-600 hover:text-rose-700 cursor-pointer"
                                title="Remove access"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {!userHasAccess ? (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-6 text-center space-y-3">
                    <Lock className="w-8 h-8 mx-auto text-amber-600 dark:text-amber-400" />
                    <div className="space-y-1">
                      <h3 className="font-cinzel font-bold text-lg">Private Room</h3>
                      <p className="text-xs opacity-80 max-w-md mx-auto">
                        This room is private. You must be invited by the host ({activeRoom.creatorName || activeRoom.leaderName}) or send a request to join to access live video, chat, recordings, and elections.
                      </p>
                    </div>
                    {userHasPendingReq ? (
                      <div className="flex flex-col items-center gap-2">
                        <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                          Your request to join is pending approval from the host.
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCancelJoinRequest(activeRoom)}
                          className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] hover:border-rose-500/50 text-xs cursor-pointer"
                        >
                          Cancel Request
                        </button>
                      </div>
                    ) : (
                      <div className="max-w-sm mx-auto space-y-2">
                        <input
                          type="text"
                          value={joinRequestNote}
                          onChange={(e) => setJoinRequestNote(e.target.value)}
                          placeholder="Optional short note for the host..."
                          className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleRequestJoinRoom(activeRoom)}
                          className="px-4 py-2 rounded-lg ak-gold-btn text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> Request to Join
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                <>
                {/* Online Video Call & Chat */}
                {activeRoom.mode === 'Online' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {roomIsClosed ? (
                      <div className="rounded-xl border border-[var(--ak-border)] p-4 flex flex-col items-center justify-center text-center text-xs gap-2 bg-black/5">
                        <Video className="w-6 h-6 opacity-40" />
                        <p className="font-semibold opacity-80">Live Video &amp; Mic Closed</p>
                        <p className="opacity-65">This room has ended, so live calls are no longer available.</p>
                      </div>
                    ) : (
                      <LiveVideoRoom
                        roomId={activeRoom.id}
                        roomTitle={activeRoom.title}
                        userUid={currentUser.uid}
                        displayName={currentUser.displayName}
                        uin={currentUser.uin}
                        fallbackAttendeeCount={activeRoom.activeAttendees.length}
                        allowRecording={Boolean(activeRoom.allowRecording)}
                        roomEndDate={activeRoom.endDate}
                        onRecordingSaved={(rec) => {
                          setRoomRecordings((prev) => [rec, ...prev.filter((x) => x.id !== rec.id)]);
                        }}
                        moderatedSpeakers={activeRoom.moderatedSpeakers !== false}
                        isModerator={isRoomModerator(activeRoom)}
                        allowedSpeakerUids={activeRoom.allowedSpeakerUids || []}
                        raisedHandUsers={activeRoom.raisedHandUsers || []}
                        onToggleHand={(raised) => handleToggleHand(activeRoom, raised)}
                        onGrantMic={(uid, name) => handleGrantMic(activeRoom, uid, name)}
                        onMuteSpeaker={(uid, name) => handleMuteSpeaker(activeRoom, uid, name)}
                        onGrantMultipleSpeakers={(uids) => handleGrantMultipleSpeakers(activeRoom, uids)}
                        onMuteAllSpeakers={() => handleMuteAllSpeakers(activeRoom)}
                        onToggleModeratedMode={() => handleToggleModeratedMode(activeRoom)}
                      />
                    )}

                    <div className="rounded-xl border border-[var(--ak-border)] p-3 flex flex-col justify-between space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>Room Chat</span>
                        {!roomIsClosed && (
                          <button
                            type="button"
                            onClick={() => setShowChatMedia((s) => !s)}
                            className="underline text-[11px] cursor-pointer"
                          >
                            {showChatMedia ? 'Hide Media Links' : '+ Video / Image / Doc / Web Link'}
                          </button>
                        )}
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
                                    void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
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
                                    void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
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
                      {roomIsClosed ? (
                        <div className="text-[11px] opacity-65 italic border-t border-[var(--ak-border)] pt-2">
                          Room is closed — chat is read-only.
                        </div>
                      ) : (
                        <>
                          {showChatMedia && (
                            <MediaAttachmentFields compact value={chatMedia} onChange={setChatMedia} />
                          )}
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={chatDraft}
                              onChange={(e) => setChatDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  if (!chatDraft.trim()) return;
                                  const hasMedia = chatMedia.videoUrl || chatMedia.imageUrl || chatMedia.documentUrl || chatMedia.linkUrl;
                                  const text = chatDraft.trim();
                                  const mediaPayload = hasMedia ? chatMedia : undefined;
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
                                            text,
                                            media: mediaPayload,
                                            editLog: [],
                                            createdAt: new Date().toISOString(),
                                          },
                                        ],
                                      };
                                      void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
                                      return updated;
                                    })
                                  );
                                  setChatDraft('');
                                  setChatMedia({});
                                  setShowChatMedia(false);
                                }
                              }}
                              placeholder="Message room..."
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!chatDraft.trim()) return;
                                const hasMedia = chatMedia.videoUrl || chatMedia.imageUrl || chatMedia.documentUrl || chatMedia.linkUrl;
                                const text = chatDraft.trim();
                                const mediaPayload = hasMedia ? chatMedia : undefined;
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
                                          text,
                                          media: mediaPayload,
                                          editLog: [],
                                          createdAt: new Date().toISOString(),
                                        },
                                      ],
                                    };
                                    void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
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
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* 7-Day Temporary Session Recordings & Transcript Downloads */}
                {(activeRoom.allowRecording || activeRoomRecordings.length > 0) && (
                  <div className="border-t border-[var(--ak-border)] pt-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold flex items-center gap-1.5">
                        <Download className="w-4 h-4 text-[#B89246]" />
                        Temporary Recordings (Auto-Deleted 7 Days After Room Ends)
                      </h3>
                      {activeRoom.chatMessages.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleDownloadRoomTranscript(activeRoom)}
                          className="px-2.5 py-1 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
                        >
                          <Download className="w-3 h-3" /> Download Chat Transcript (.txt)
                        </button>
                      )}
                    </div>
                    {activeRoomRecordings.length === 0 ? (
                      <p className="text-[11px] opacity-70">
                        {roomIsClosed
                          ? 'No video/audio recordings were saved for this session.'
                          : 'Recording is enabled for this room. Start a video call and click Record — saved clips stay downloadable for 7 days after ending, then auto-delete from the server and database.'}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {activeRoomRecordings.map((rec) => (
                          <div
                            key={rec.id}
                            className="p-2.5 rounded-lg border border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="font-semibold truncate">{rec.fileName}</div>
                              <div className="text-[11px] opacity-75">
                                By {rec.recordedByName} · {Math.floor(rec.durationSec / 60)}m {rec.durationSec % 60}s · {formatBytes(rec.sizeBytes)} ·{' '}
                                <span className="text-amber-700 dark:text-amber-300 font-semibold">
                                  {formatTimeRemaining(rec.expiresAtMs)}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={downloadingRecId === rec.id}
                                onClick={() => void handleDownloadRecording(rec)}
                                className="px-2.5 py-1 rounded-lg ak-gold-btn text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                <Download className="w-3 h-3" />
                                {downloadingRecId === rec.id ? 'Downloading…' : 'Download'}
                              </button>
                              {(canManageRoom || rec.ownerUid === currentUser.uid) && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteRecording(rec, activeRoom)}
                                  className="p-1.5 rounded-lg border border-rose-500/40 text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                                  title="Delete recording now"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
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
                              void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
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
                                  void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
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
                                void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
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
                                    void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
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
                          titleLabel="Listing Title"
                          textLabel="Purpose & Attachments / Video"
                          initialMedia={{ text: dl.purpose, ...(dl.media || {}) }}
                          initialExtraFields={[
                            {
                              key: 'priceKaram',
                              label: 'Price (Karam)',
                              type: 'number',
                              min: 0,
                              step: 'any',
                              value: dl.priceKaram,
                            },
                          ]}
                          onSaveFullEdit={({ title, media, extraFields, summary }) => {
                            setRooms((prev) =>
                              prev.map((r) => {
                                if (r.id !== activeRoom.id) return r;
                                const updated: GroupRoom = {
                                  ...r,
                                  linkedListings: r.linkedListings.map((x) => {
                                    if (x.id !== dl.id) return x;
                                    const nextTitle = title || x.title;
                                    const nextPurpose = media.text || x.purpose;
                                    const nextPrice = Number(extraFields?.priceKaram ?? x.priceKaram);
                                    const prevSnap = buildSnapshot({
                                      title: x.title,
                                      text: x.purpose,
                                      media: { ...(x.media || {}), text: x.purpose },
                                      metadata: { priceKaram: x.priceKaram },
                                    });
                                    const nextSnap = buildSnapshot({
                                      title: nextTitle,
                                      text: nextPurpose,
                                      media: { ...media, text: nextPurpose },
                                      metadata: { priceKaram: Number.isNaN(nextPrice) ? x.priceKaram : nextPrice },
                                    });
                                    return {
                                      ...x,
                                      title: nextTitle,
                                      purpose: nextPurpose,
                                      priceKaram: Number.isNaN(nextPrice) ? x.priceKaram : nextPrice,
                                      media: { ...media, text: undefined },
                                      editLog: [
                                        ...(x.editLog || []),
                                        buildEditLogEntry({
                                          editorName: currentUser.displayName,
                                          editorUin: currentUser.uin,
                                          summary,
                                          previousSnapshot: prevSnap,
                                          nextSnapshot: nextSnap,
                                        }),
                                      ],
                                    };
                                  }),
                                };
                                void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
                                return updated;
                              })
                            );
                            showToast('Room listing updated & previous version saved.', 'success');
                          }}
                          onRestoreVersion={(entry, idx) => {
                            const snap = entry.previousSnapshot;
                            if (!snap) return;
                            setRooms((prev) =>
                              prev.map((r) => {
                                if (r.id !== activeRoom.id) return r;
                                const updated: GroupRoom = {
                                  ...r,
                                  linkedListings: r.linkedListings.map((x) => {
                                    if (x.id !== dl.id) return x;
                                    const currentSnap = buildSnapshot({
                                      title: x.title,
                                      text: x.purpose,
                                      media: { ...(x.media || {}), text: x.purpose },
                                      metadata: { priceKaram: x.priceKaram },
                                    });
                                    return {
                                      ...x,
                                      title: snap.title ?? x.title,
                                      purpose: snap.text ?? snap.media?.text ?? x.purpose,
                                      priceKaram:
                                        typeof snap.metadata?.priceKaram === 'number'
                                          ? snap.metadata.priceKaram
                                          : x.priceKaram,
                                      media: {
                                        videoUrl: snap.media?.videoUrl,
                                        imageUrl: snap.media?.imageUrl,
                                        documentUrl: snap.media?.documentUrl,
                                        linkUrl: snap.media?.linkUrl,
                                      },
                                      editLog: [
                                        ...(x.editLog || []),
                                        buildEditLogEntry({
                                          editorName: currentUser.displayName,
                                          editorUin: currentUser.uin,
                                          summary: `Restored version from before edit #${idx + 1}`,
                                          previousSnapshot: currentSnap,
                                          nextSnapshot: snap,
                                        }),
                                      ],
                                    };
                                  }),
                                };
                                void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
                                return updated;
                              })
                            );
                            showToast('Restored previous room listing version.', 'success');
                          }}
                          onDelete={() => {
                            setRooms((prev) =>
                              prev.map((r) => {
                                if (r.id !== activeRoom.id) return r;
                                const updated: GroupRoom = {
                                  ...r,
                                  linkedListings: r.linkedListings.filter((x) => x.id !== dl.id),
                                };
                                void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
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
                                void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.creatorUid || updated.leaderUid);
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
                </>
                )}
              </div>
              );
            })()}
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
