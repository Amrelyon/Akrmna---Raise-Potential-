import type { DaySchedule, ScheduleBlock, ScheduleWeekPlans } from '../types/akrmna';

export type WeekPlanKey = keyof ScheduleWeekPlans;

export interface WeekOfMonthInfo {
  weekNumber: 1 | 2 | 3 | 4;
  weekKey: WeekPlanKey;
  ordinal: '1st Week' | '2nd Week' | '3rd Week' | '4th Week';
  dayIndex: number; // 0 = Sunday .. 6 = Saturday
  weekdayName: string;
  dateLabel: string;
  cycleHourNow: number; // 6..30
}

export const DAY_CYCLE_START = 6; // 6:00 AM
export const DAY_CYCLE_END = 30; // 6:00 AM next day

export const TIMELINE_HOUR_OPTIONS: { value: number; label: string }[] = Array.from(
  { length: (DAY_CYCLE_END - DAY_CYCLE_START) * 2 + 1 },
  (_, idx) => {
    const val = DAY_CYCLE_START + idx * 0.5;
    return {
      value: val,
      label: formatCycleHour(val, true),
    };
  }
);

export function formatCycleHour(cycleHour: number, includeNextDaySuffix = false): string {
  const clamped = Math.max(DAY_CYCLE_START, Math.min(DAY_CYCLE_END, cycleHour));
  const normalized = ((clamped % 24) + 24) % 24;
  const wholeHours = Math.floor(normalized);
  const mins = Math.round((normalized - wholeHours) * 60);
  const period = wholeHours >= 12 ? 'PM' : 'AM';
  const h12 = wholeHours % 12 === 0 ? 12 : wholeHours % 12;
  const timeStr = mins > 0 ? `${h12}:${String(mins).padStart(2, '0')} ${period}` : `${h12} ${period}`;
  if (includeNextDaySuffix && clamped >= 24) {
    return clamped === 24 ? '12 AM (Midnight)' : `${timeStr} (+1d)`;
  }
  return timeStr;
}

export function formatCycleRange(startHour: number, endHour: number): string {
  return `${formatCycleHour(startHour)} – ${formatCycleHour(endHour)}`;
}

function parseSingleClockToCycleHour(token: string, minExpected = DAY_CYCLE_START): number | null {
  const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s*$/i.exec(token.trim());
  if (!m) return null;
  let hour = Number(m[1]);
  const mins = m[2] ? Number(m[2]) : 0;
  const period = m[3].toUpperCase();
  if (hour === 12) {
    hour = period === 'AM' ? 0 : 12;
  } else if (period === 'PM') {
    hour += 12;
  }
  let val = hour + mins / 60;
  if (val < minExpected - 0.01) {
    val += 24;
  }
  if (val < DAY_CYCLE_START) val += 24;
  return Number(val.toFixed(2));
}

export function resolveBlockHoursRange(
  block: ScheduleBlock,
  fallbackStart = DAY_CYCLE_START
): { startHour: number; endHour: number; duration: number } {
  if (
    typeof block.startHour === 'number' &&
    typeof block.endHour === 'number' &&
    Number.isFinite(block.startHour) &&
    Number.isFinite(block.endHour) &&
    block.endHour > block.startHour
  ) {
    const duration = Number((block.endHour - block.startHour).toFixed(2));
    return { startHour: block.startHour, endHour: block.endHour, duration };
  }

  const parts = block.timeLabel.split(/\s*[–—-]\s*/);
  if (parts.length === 2) {
    const s = parseSingleClockToCycleHour(parts[0], fallbackStart);
    if (s !== null) {
      const e = parseSingleClockToCycleHour(parts[1], s + 0.25);
      if (e !== null && e > s) {
        return {
          startHour: s,
          endHour: e,
          duration: Number((e - s).toFixed(2)),
        };
      }
    }
  }

  const dur = Math.max(0.5, Number(block.hours) || 3);
  const start = Math.min(DAY_CYCLE_END - 0.5, Math.max(DAY_CYCLE_START, fallbackStart));
  const end = Math.min(DAY_CYCLE_END, Number((start + dur).toFixed(2)));
  return { startHour: start, endHour: end, duration: Number((end - start).toFixed(2)) };
}

export function getBlockTimingBounds(blocks: ScheduleBlock[]): { startHour: number; endHour: number; duration: number }[] {
  let cursor = DAY_CYCLE_START;
  return blocks.map((b) => {
    const resolved = resolveBlockHoursRange(b, cursor);
    cursor = resolved.endHour;
    return resolved;
  });
}

export function getWeekOfMonthInfo(now: Date = new Date()): WeekOfMonthInfo {
  const dayOfMonth = now.getDate();
  const weekNumber = Math.min(4, Math.max(1, Math.ceil(dayOfMonth / 7))) as 1 | 2 | 3 | 4;
  const weekMap: Record<1 | 2 | 3 | 4, { weekKey: WeekPlanKey; ordinal: WeekOfMonthInfo['ordinal'] }> = {
    1: { weekKey: 'week1', ordinal: '1st Week' },
    2: { weekKey: 'week2', ordinal: '2nd Week' },
    3: { weekKey: 'week3', ordinal: '3rd Week' },
    4: { weekKey: 'week4', ordinal: '4th Week' },
  };
  const { weekKey, ordinal } = weekMap[weekNumber];
  const rawHour = now.getHours() + now.getMinutes() / 60;
  const cycleHourNow = rawHour < DAY_CYCLE_START ? rawHour + 24 : rawHour;
  const weekdayName = now.toLocaleDateString('en-US', { weekday: 'long' });
  const dateLabel = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  return {
    weekNumber,
    weekKey,
    ordinal,
    dayIndex: now.getDay(),
    weekdayName,
    dateLabel,
    cycleHourNow,
  };
}

export function getBlockWeekPlan(block: ScheduleBlock, weekKey: WeekPlanKey): string {
  return (block.weeklyPlans?.[weekKey] || '').trim();
}

export function hasAnyWeekPlans(block: ScheduleBlock): boolean {
  const wp = block.weeklyPlans;
  if (!wp) return false;
  return Boolean(wp.week1?.trim() || wp.week2?.trim() || wp.week3?.trim() || wp.week4?.trim());
}

/**
 * Reflows block timings sequentially from `startFromHour` preserving each block's duration (`hours`).
 */
export function reflowDayTimingsFromDurations(
  blocks: ScheduleBlock[],
  startFromHour = DAY_CYCLE_START
): ScheduleBlock[] {
  let cursor = Math.max(DAY_CYCLE_START, Math.min(DAY_CYCLE_END - 0.5, startFromHour));
  return blocks.map((blk, idx) => {
    const remaining = Math.max(0.5, DAY_CYCLE_END - cursor);
    const dur = Math.max(0.5, Math.min(remaining, Number(blk.hours) || 1));
    const end = idx === blocks.length - 1
      ? Math.min(DAY_CYCLE_END, Math.max(cursor + dur, cursor + 0.5))
      : Math.min(DAY_CYCLE_END - (blocks.length - 1 - idx) * 0.5, Number((cursor + dur).toFixed(2)));
    const actualHours = Number(Math.max(0.5, end - cursor).toFixed(2));
    const next: ScheduleBlock = {
      ...blk,
      blockIndex: idx,
      startHour: cursor,
      endHour: end,
      hours: actualHours,
      timeLabel: formatCycleRange(cursor, end),
    };
    cursor = end;
    return next;
  });
}

/**
 * Adjusts a block's timing and (when autoRipple = true) seamlessly shifts adjacent blocks' timings
 * so the schedule timeline stays conflict-free and continuous.
 */
export function adjustBlockTiming(
  blocks: ScheduleBlock[],
  blockIdx: number,
  nextStartHour: number,
  nextEndHour: number,
  options: {
    customTimeLabel?: string;
    customHours?: number;
    autoRipple: boolean;
  }
): ScheduleBlock[] {
  if (blockIdx < 0 || blockIdx >= blocks.length) return blocks;
  const bounds = getBlockTimingBounds(blocks);
  const s = Math.max(DAY_CYCLE_START, Math.min(DAY_CYCLE_END - 0.5, nextStartHour));
  const e = Math.max(s + 0.5, Math.min(DAY_CYCLE_END, nextEndHour));
  const autoDuration = Number((e - s).toFixed(2));
  const effectiveLabel = options.customTimeLabel?.trim() || formatCycleRange(s, e);
  const effectiveHours =
    typeof options.customHours === 'number' && options.customHours > 0
      ? Number(options.customHours.toFixed(2))
      : autoDuration;

  const updated = blocks.map((blk, i) => {
    if (i === blockIdx) {
      return {
        ...blk,
        blockIndex: i,
        startHour: s,
        endHour: e,
        hours: effectiveHours,
        timeLabel: effectiveLabel,
      };
    }
    return {
      ...blk,
      blockIndex: i,
      startHour: bounds[i].startHour,
      endHour: bounds[i].endHour,
      hours: blk.hours || bounds[i].duration,
    };
  });

  if (!options.autoRipple) {
    return updated;
  }

  // Adjust previous block's endHour cleanly if contiguous
  if (blockIdx > 0) {
    const prev = updated[blockIdx - 1];
    const prevStart = prev.startHour ?? DAY_CYCLE_START;
    const clampedPrevEnd = Math.max(prevStart + 0.5, s);
    updated[blockIdx - 1] = {
      ...prev,
      endHour: clampedPrevEnd,
      hours: Number((clampedPrevEnd - prevStart).toFixed(2)),
      timeLabel: formatCycleRange(prevStart, clampedPrevEnd),
    };
  }

  // Ripple downstream blocks forward or backward seamlessly from `e`
  let cursor = e;
  for (let i = blockIdx + 1; i < updated.length; i++) {
    const origDur = Math.max(0.5, bounds[i].duration);
    const minNeededAfter = (updated.length - 1 - i) * 0.5;
    const maxEnd = DAY_CYCLE_END - minNeededAfter;
    const nextEnd =
      i === updated.length - 1
        ? DAY_CYCLE_END
        : Math.max(cursor + 0.5, Math.min(maxEnd, Number((cursor + origDur).toFixed(2))));
    const actualHours = Number(Math.max(0.5, nextEnd - cursor).toFixed(2));
    updated[i] = {
      ...updated[i],
      blockIndex: i,
      startHour: cursor,
      endHour: nextEnd,
      hours: actualHours,
      timeLabel: formatCycleRange(cursor, nextEnd),
    };
    cursor = nextEnd;
  }

  return updated;
}

/**
 * Switches two blocks and automatically updates timings:
 * - 'swap_slots': Each block moves into the other block's time slot & adopts its timing automatically.
 * - 'keep_durations_reflow': Each block moves to the other's position, keeps its own duration, and reflows the day's timeline automatically.
 */
export function switchBlocksWithAutoTiming(
  blocks: ScheduleBlock[],
  idxA: number,
  idxB: number,
  mode: 'swap_slots' | 'keep_durations_reflow' = 'swap_slots'
): ScheduleBlock[] {
  if (
    idxA === idxB ||
    idxA < 0 ||
    idxB < 0 ||
    idxA >= blocks.length ||
    idxB >= blocks.length
  ) {
    return blocks;
  }

  const bounds = getBlockTimingBounds(blocks);
  const blockA = blocks[idxA];
  const blockB = blocks[idxB];

  if (mode === 'keep_durations_reflow') {
    const swapped = [...blocks];
    swapped[idxA] = { ...blockB };
    swapped[idxB] = { ...blockA };
    return reflowDayTimingsFromDurations(swapped, bounds[0]?.startHour ?? DAY_CYCLE_START);
  }

  // Default: swap activities/categories/weeklyPlans into each other's timing slots automatically
  const slotA = bounds[idxA];
  const slotB = bounds[idxB];

  return blocks.map((blk, idx) => {
    if (idx === idxA) {
      return {
        ...blockB,
        blockIndex: idxA,
        timeLabel: blockA.timeLabel || formatCycleRange(slotA.startHour, slotA.endHour),
        startHour: slotA.startHour,
        endHour: slotA.endHour,
        hours: blockA.hours || slotA.duration,
      };
    }
    if (idx === idxB) {
      return {
        ...blockA,
        blockIndex: idxB,
        timeLabel: blockB.timeLabel || formatCycleRange(slotB.startHour, slotB.endHour),
        startHour: slotB.startHour,
        endHour: slotB.endHour,
        hours: blockB.hours || slotB.duration,
      };
    }
    return {
      ...blk,
      blockIndex: idx,
      startHour: bounds[idx].startHour,
      endHour: bounds[idx].endHour,
    };
  });
}

/**
 * Inserts a new block at `insertIndex` (0..blocks.length) and automatically adjusts timings so
 * neighboring blocks share the timeline cleanly without overlaps.
 */
export function insertBlockWithAutoTiming(
  blocks: ScheduleBlock[],
  insertAfterIdx: number,
  draft: {
    activity: string;
    category: string;
    hours: number;
    weeklyPlans?: ScheduleWeekPlans;
  }
): ScheduleBlock[] {
  const bounds = getBlockTimingBounds(blocks);
  const safeAfter = Math.max(-1, Math.min(blocks.length - 1, insertAfterIdx));
  const requestedHours = Math.max(0.5, Math.min(8, Number(draft.hours) || 1.5));

  // Build duration-adjusted list: if there's a preceding block >= requestedHours + 0.5, split it automatically
  // so the 24h day stays balanced; otherwise rebalance downstream blocks cleanly.
  const cloned: ScheduleBlock[] = blocks.map((b, i) => ({
    ...b,
    hours: b.hours || bounds[i].duration,
    startHour: bounds[i].startHour,
    endHour: bounds[i].endHour,
  }));

  if (safeAfter >= 0 && cloned[safeAfter].hours >= requestedHours + 0.5) {
    cloned[safeAfter] = {
      ...cloned[safeAfter],
      hours: Number((cloned[safeAfter].hours - requestedHours).toFixed(2)),
    };
  } else {
    // Borrow space proportionally or from the longest block (e.g., sleep or adjacent block) if day is already 24h
    const totalHours = cloned.reduce((sum, b) => sum + b.hours, 0);
    if (totalHours + requestedHours > 24) {
      let needTrim = Math.min(requestedHours, totalHours + requestedHours - 24);
      // Trim longest blocks gently while keeping >= 0.5h
      const orderByLen = cloned
        .map((b, idx) => ({ idx, hours: b.hours }))
        .sort((a, b) => b.hours - a.hours);
      for (const item of orderByLen) {
        if (needTrim <= 0) break;
        const canGive = Math.max(0, cloned[item.idx].hours - 1);
        const take = Math.min(needTrim, canGive);
        if (take > 0) {
          cloned[item.idx] = {
            ...cloned[item.idx],
            hours: Number((cloned[item.idx].hours - take).toFixed(2)),
          };
          needTrim = Number((needTrim - take).toFixed(2));
        }
      }
    }
  }

  const newBlock: ScheduleBlock = {
    id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    blockIndex: safeAfter + 1,
    timeLabel: '',
    activity: draft.activity.trim() || 'New Schedule Block',
    category: draft.category.trim() || 'Service',
    hours: requestedHours,
    weeklyPlans: draft.weeklyPlans,
  };

  cloned.splice(safeAfter + 1, 0, newBlock);
  return reflowDayTimingsFromDurations(cloned, bounds[0]?.startHour ?? DAY_CYCLE_START);
}

/**
 * Removes a block and automatically adjusts adjacent block timings so no time gap remains.
 */
export function removeBlockWithAutoTiming(
  blocks: ScheduleBlock[],
  removeIdx: number,
  strategy: 'absorb_gap' | 'shift_up' = 'absorb_gap'
): ScheduleBlock[] {
  if (blocks.length <= 1 || removeIdx < 0 || removeIdx >= blocks.length) return blocks;
  const bounds = getBlockTimingBounds(blocks);
  const removedDuration = blocks[removeIdx].hours || bounds[removeIdx].duration;
  const next = blocks
    .filter((_, i) => i !== removeIdx)
    .map((b, i) => {
      const origIdx = i >= removeIdx ? i + 1 : i;
      return {
        ...b,
        hours: b.hours || bounds[origIdx].duration,
      };
    });

  if (strategy === 'absorb_gap' && next.length > 0) {
    // Expand the preceding block (or first block if removing index 0) so 24h coverage stays continuous
    const absorbIdx = removeIdx > 0 ? removeIdx - 1 : 0;
    next[absorbIdx] = {
      ...next[absorbIdx],
      hours: Number((next[absorbIdx].hours + removedDuration).toFixed(2)),
    };
  }

  return reflowDayTimingsFromDurations(next, bounds[0]?.startHour ?? DAY_CYCLE_START);
}

export function cloneSchedule(days: DaySchedule[]): DaySchedule[] {
  return days.map((d) => ({
    ...d,
    blocks: d.blocks.map((b) => ({
      ...b,
      weeklyPlans: b.weeklyPlans ? { ...b.weeklyPlans } : undefined,
    })),
  }));
}

export interface CurrentCalendarInfo {
  gregorianMonth: number; // 1..12
  gregorianDay: number;
  gregorianYear: number;
  gregorianFormatted: string;
  hijriMonth: number; // 1..12
  hijriDay: number;
  hijriYear: number;
  hijriFormatted: string;
}

export function getCurrentCalendarInfo(now: Date = new Date()): CurrentCalendarInfo {
  const gregorianMonth = now.getMonth() + 1;
  const gregorianDay = now.getDate();
  const gregorianYear = now.getFullYear();
  const gregorianFormatted = now.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  let hijriMonth = 1;
  let hijriDay = 1;
  let hijriYear = 1448;
  let hijriFormatted = '';

  const locales = ['en-u-ca-islamic-umalqura', 'en-u-ca-islamic-civil', 'en-u-ca-islamic'];
  for (const locale of locales) {
    try {
      const parts = new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      }).formatToParts(now);
      const m = Number(parts.find((p) => p.type === 'month')?.value);
      const d = Number(parts.find((p) => p.type === 'day')?.value);
      const y = Number(parts.find((p) => p.type === 'year')?.value);
      if (Number.isFinite(m) && m >= 1 && m <= 12) {
        hijriMonth = m;
        hijriDay = Number.isFinite(d) && d >= 1 && d <= 30 ? d : 1;
        hijriYear = Number.isFinite(y) && y > 1300 ? y : hijriYear;
        hijriFormatted = new Intl.DateTimeFormat(locale, {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }).format(now);
        break;
      }
    } catch {
      // try next calendar locale
    }
  }

  return {
    gregorianMonth,
    gregorianDay,
    gregorianYear,
    gregorianFormatted,
    hijriMonth,
    hijriDay,
    hijriYear,
    hijriFormatted: hijriFormatted || `Month ${hijriMonth}, ${hijriYear} AH`,
  };
}

