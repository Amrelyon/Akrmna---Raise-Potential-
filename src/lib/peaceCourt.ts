import type { PeaceCandidate, PeaceLevel } from '../types/akrmna';

export interface PeaceAreaTarget {
  country?: string;
  city?: string;
  district?: string;
  familyGroup?: string;
}

export interface PeaceCourtSeat {
  seatType: 'GroupLeader' | 'LowerGroupLeader';
  seatLevel: PeaceLevel;
  subAreaLabel: string;
  seatLabel: string;
  candidate: PeaceCandidate;
}

export interface PeaceCourtBenchMember {
  uid: string;
  uin: string;
  name: string;
  seatLabels: string[];
  primarySeatLabel: string;
  isGroupLeader: boolean;
  isLowerGroupLeader: boolean;
  votesCount: number;
}

export interface PeaceCourtBenchResult {
  level: PeaceLevel;
  lowerLevel: PeaceLevel | null;
  areaLabel: string;
  groupLeader: PeaceCourtSeat | null;
  lowerGroupLeaders: PeaceCourtSeat[];
  seats: PeaceCourtSeat[];
  benchMembers: PeaceCourtBenchMember[];
}

const norm = (value?: string): string => (value || '').trim().toLowerCase();

export const getImmediateLowerPeaceLevel = (lv: PeaceLevel): PeaceLevel | null => {
  if (lv === 'Global') return 'National';
  if (lv === 'National') return 'City';
  if (lv === 'City') return 'District';
  if (lv === 'District') return 'Family';
  return null;
};

export const formatPeaceLevelLabel = (lv: PeaceLevel): string =>
  lv === 'Family' ? 'Family (House)' : lv;

export const formatPeaceAreaLabel = (lv: PeaceLevel, area: PeaceAreaTarget): string => {
  if (lv === 'Global') return 'Global';
  if (lv === 'National') return (area.country || '').trim() || 'National';
  if (lv === 'City') {
    return [area.city, area.country].map((s) => (s || '').trim()).filter(Boolean).join(', ') || 'City';
  }
  if (lv === 'District') {
    return [area.district, area.city, area.country].map((s) => (s || '').trim()).filter(Boolean).join(', ') || 'District';
  }
  return (
    [area.familyGroup, area.district, area.city].map((s) => (s || '').trim()).filter(Boolean).join(', ') ||
    'Family (House)'
  );
};

export const matchesExactPeaceScopeCandidate = (
  c: PeaceCandidate,
  lv: PeaceLevel,
  area: PeaceAreaTarget
): boolean => {
  if (c.level !== lv) return false;
  if (lv === 'Global') return true;

  const targetCountry = norm(area.country);
  if (!targetCountry || norm(c.country) !== targetCountry) return false;
  if (lv === 'National') return true;

  const targetCity = norm(area.city);
  if (!targetCity || norm(c.city) !== targetCity) return false;
  if (lv === 'City') return true;

  const targetDistrict = norm(area.district);
  if (!targetDistrict || norm(c.district) !== targetDistrict) return false;
  if (lv === 'District') return true;

  const targetFamily = norm(area.familyGroup);
  if (!targetFamily) return false;
  return norm(c.familyGroup) === targetFamily;
};

const pickTopElected = (list: PeaceCandidate[]): PeaceCandidate | null => {
  const withVotes = list.filter((c) => (c.votes?.length || 0) > 0);
  if (withVotes.length === 0) return null;
  return [...withVotes].sort((a, b) => {
    const diff = (b.votes?.length || 0) - (a.votes?.length || 0);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  })[0];
};

const pickRelatedLowerLeaders = (
  candidates: PeaceCandidate[],
  courtLevel: PeaceLevel,
  area: PeaceAreaTarget
): PeaceCourtSeat[] => {
  const lowerLevel = getImmediateLowerPeaceLevel(courtLevel);
  if (!lowerLevel) return [];

  const targetCountry = norm(area.country);
  const targetCity = norm(area.city);
  const targetDistrict = norm(area.district);

  const matchingLower = candidates.filter((c) => {
    if (c.level !== lowerLevel) return false;
    if ((c.votes?.length || 0) === 0) return false;

    if (lowerLevel === 'National') {
      return Boolean(norm(c.country));
    }
    if (lowerLevel === 'City') {
      return Boolean(targetCountry && norm(c.country) === targetCountry && norm(c.city));
    }
    if (lowerLevel === 'District') {
      return Boolean(
        targetCountry &&
          targetCity &&
          norm(c.country) === targetCountry &&
          norm(c.city) === targetCity &&
          norm(c.district)
      );
    }
    // lowerLevel === 'Family' (under District Court)
    return Boolean(
      targetCountry &&
        targetCity &&
        targetDistrict &&
        norm(c.country) === targetCountry &&
        norm(c.city) === targetCity &&
        norm(c.district) === targetDistrict &&
        norm(c.familyGroup)
    );
  });

  const grouped = new Map<string, { subAreaLabel: string; pool: PeaceCandidate[] }>();
  for (const cand of matchingLower) {
    const rawSubArea =
      lowerLevel === 'National'
        ? cand.country || ''
        : lowerLevel === 'City'
          ? cand.city || ''
          : lowerLevel === 'District'
            ? cand.district || ''
            : cand.familyGroup || '';
    const key = norm(rawSubArea);
    if (!key) continue;
    const existing = grouped.get(key);
    if (existing) {
      existing.pool.push(cand);
    } else {
      grouped.set(key, { subAreaLabel: rawSubArea.trim(), pool: [cand] });
    }
  }

  const seats: PeaceCourtSeat[] = [];
  for (const { subAreaLabel, pool } of grouped.values()) {
    const winner = pickTopElected(pool);
    if (!winner) continue;
    seats.push({
      seatType: 'LowerGroupLeader',
      seatLevel: lowerLevel,
      subAreaLabel,
      seatLabel: `${formatPeaceLevelLabel(lowerLevel)} Leader (${subAreaLabel})`,
      candidate: winner,
    });
  }

  return seats.sort((a, b) => a.subAreaLabel.localeCompare(b.subAreaLabel));
};

/**
 * Forms the Peace Court bench for a given group level & related area:
 * - Elected Leader of the group itself (for that exact scope & area), PLUS
 * - Elected Leaders of all immediate lower sub-groups strictly within that related area.
 */
export const getPeaceCourtBench = (
  candidates: PeaceCandidate[],
  courtLevel: PeaceLevel,
  area: PeaceAreaTarget
): PeaceCourtBenchResult => {
  const lowerLevel = getImmediateLowerPeaceLevel(courtLevel);
  const areaLabel = formatPeaceAreaLabel(courtLevel, area);

  const groupPool = candidates.filter((c) => matchesExactPeaceScopeCandidate(c, courtLevel, area));
  const groupWinner = pickTopElected(groupPool);
  const groupLeader: PeaceCourtSeat | null = groupWinner
    ? {
        seatType: 'GroupLeader',
        seatLevel: courtLevel,
        subAreaLabel: areaLabel,
        seatLabel: `${formatPeaceLevelLabel(courtLevel)} Leader (${areaLabel})`,
        candidate: groupWinner,
      }
    : null;

  const lowerGroupLeaders = pickRelatedLowerLeaders(candidates, courtLevel, area);
  const seats: PeaceCourtSeat[] = [...(groupLeader ? [groupLeader] : []), ...lowerGroupLeaders];

  const memberMap = new Map<string, PeaceCourtBenchMember>();
  for (const seat of seats) {
    const existing = memberMap.get(seat.candidate.uid);
    if (existing) {
      if (!existing.seatLabels.includes(seat.seatLabel)) {
        existing.seatLabels.push(seat.seatLabel);
      }
      if (seat.seatType === 'GroupLeader') existing.isGroupLeader = true;
      if (seat.seatType === 'LowerGroupLeader') existing.isLowerGroupLeader = true;
      existing.votesCount = Math.max(existing.votesCount, seat.candidate.votes?.length || 0);
    } else {
      memberMap.set(seat.candidate.uid, {
        uid: seat.candidate.uid,
        uin: seat.candidate.uin,
        name: seat.candidate.name,
        seatLabels: [seat.seatLabel],
        primarySeatLabel: seat.seatLabel,
        isGroupLeader: seat.seatType === 'GroupLeader',
        isLowerGroupLeader: seat.seatType === 'LowerGroupLeader',
        votesCount: seat.candidate.votes?.length || 0,
      });
    }
  }

  return {
    level: courtLevel,
    lowerLevel,
    areaLabel,
    groupLeader,
    lowerGroupLeaders,
    seats,
    benchMembers: Array.from(memberMap.values()),
  };
};
