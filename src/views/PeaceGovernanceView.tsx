import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Coins,
  ExternalLink,
  FileText,
  Gavel,
  Lock,
  MapPin as MapPinIcon,
  MessageSquare,
  Plus,
  Scale,
  Send,
  Shield,
  ThumbsDown,
  ThumbsUp,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { SectionGuideButton } from '../components/SectionGuideButton';
import { UserBadge } from '../components/UserBadge';
import { MediaAttachmentFields, MediaBlock, sanitizeHttpUrl } from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';
import { buildEditLogEntry, buildSnapshot, normalizeRestoredSteps } from '../lib/editHistory';
import { DecisionLedgerPanel } from '../components/DecisionLedgerPanel';
import { getPeaceCourtBench } from '../lib/peaceCourt';
import type {
  AreaScope,
  MediaAttachment,
  NewsJudicialRuling,
  PeaceCandidate,
  PeaceForceMember,
  PeaceForceRole,
  PeaceForceTask,
  PeaceLevel,
  PeaceRecord,
  PeaceSectionType,
} from '../types/akrmna';

const PEACE_LEVELS: PeaceLevel[] = ['Global', 'National', 'City', 'District', 'Family'];

const formatPeaceLevel = (lv: PeaceLevel): string => (lv === 'Family' ? 'Family (House)' : lv);

const getCandidateDocId = (c: PeaceCandidate): string => {
  const scopeRaw =
    c.level === 'Global'
      ? 'global'
      : c.level === 'National'
        ? c.country || 'national'
        : c.level === 'City'
          ? `${c.country || 'country'}-${c.city || 'city'}`
          : c.level === 'District'
            ? `${c.city || 'city'}-${c.district || 'district'}`
            : c.familyGroup || c.district || 'house';
  const scopeSlug = scopeRaw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32) || 'scope';
  const uidSlug = c.uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32) || 'user';
  return `pc-${uidSlug}-${c.level}-${scopeSlug}`;
};

const matchesScopeCandidate = (
  c: PeaceCandidate,
  lv: PeaceLevel,
  country: string,
  city: string,
  district: string,
  familyGroup: string
): boolean => {
  if (c.level !== lv) return false;
  if (lv === 'Global') return true;
  const sameCountry = !c.country || c.country.toLowerCase() === country.toLowerCase();
  if (lv === 'National') return sameCountry;
  const sameCity = !c.city || c.city.toLowerCase() === city.toLowerCase();
  if (lv === 'City') return sameCountry && sameCity;
  const sameDistrict = !c.district || c.district.toLowerCase() === district.toLowerCase();
  if (lv === 'District') return sameCountry && sameCity && sameDistrict;
  const sameFamily = !c.familyGroup || c.familyGroup.toLowerCase() === familyGroup.toLowerCase();
  return sameCountry && sameCity && sameDistrict && sameFamily;
};

type PeaceFilterSection = 'All' | PeaceSectionType | 'UnapprovedAdvice';

function getAdviceStatus(rec: PeaceRecord): 'Pending' | 'Approved' | 'Unapproved' {
  if (rec.adviceStatus) return rec.adviceStatus;
  if (rec.addedToGoodAdviceBook) return 'Approved';
  if (rec.votesAgainst.length > rec.votesFor.length) return 'Unapproved';
  if (rec.votesFor.length > rec.votesAgainst.length) return 'Approved';
  return 'Pending';
}

const PEACE_SECTIONS: { id: PeaceFilterSection; label: string }[] = [
  { id: 'All', label: 'All Sections' },
  { id: 'MajorityLaw', label: 'Majority Law' },
  { id: 'SovereignLaw', label: 'Sovereign Law' },
  { id: 'Court', label: 'Peace Court' },
  { id: 'Forces', label: 'Forces of The Peace' },
  { id: 'Command', label: 'Commands' },
  { id: 'ForcesFund', label: 'Forces Fund' },
  { id: 'Department', label: 'Departments' },
  { id: 'Entity', label: 'Entities' },
  { id: 'Advice', label: 'Advice Book' },
  { id: 'UnapprovedAdvice', label: 'Unapproved Advice' },
];

function peaceLevelToAreaScope(lv: PeaceLevel): AreaScope {
  if (lv === 'Global') return 'Global';
  if (lv === 'National') return 'Country';
  if (lv === 'City') return 'City';
  if (lv === 'District') return 'District';
  return 'House';
}

export const PeaceGovernanceView: React.FC = () => {
  const {
    currentUser,
    isAdminUser,
    requireAuth,
    users,
    peaceRecords,
    setPeaceRecords,
    peaceCandidates: levelCandidates,
    setPeaceCandidates: setLevelCandidates,
    peaceForces,
    setPeaceForces,
    peaceTasks,
    setPeaceTasks,
    peaceFocusTarget,
    setPeaceFocusTarget,
    setNewsPosts,
    adminConfig,
    setAdminConfig,
    payKaram,
    creditKaramReward,
    addOrUpdateMapPin,
    openProfileModal,
    setActiveSection,
    notifyTaggedUsers,
    syncRecordToFirestore,
    deleteRecordFromFirestore,
    submitReport,
    showToast,
    globalSearch,
  } = useAkrmna();

  const [level, setLevel] = useState<PeaceLevel>('City');
  const [sectionFilter, setSectionFilter] = useState<PeaceFilterSection>('All');
  const [deptFilter, setDeptFilter] = useState<'All' | 'Govern' | 'Educate' | 'Work' | 'Social'>('All');
  const [viewCountry, setViewCountry] = useState(currentUser.country);
  const [viewCity, setViewCity] = useState(currentUser.city);
  const [viewDistrict, setViewDistrict] = useState(currentUser.district);
  const [viewFamily, setViewFamily] = useState(currentUser.familyGroup);
  const [customAreaInput, setCustomAreaInput] = useState('');
  const [gpsVerified, setGpsVerified] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [highlightedRecordId, setHighlightedRecordId] = useState<string | null>(null);

  // Proposal creator
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSection, setNewSection] = useState<PeaceSectionType>('MajorityLaw');
  const [newDept, setNewDept] = useState<'Govern' | 'Educate' | 'Work' | 'Social'>('Govern');
  const [newSteps, setNewSteps] = useState<{ title: string; text: string }[]>([{ title: '', text: '' }]);
  const [newRecordMedia, setNewRecordMedia] = useState<MediaAttachment>({});
  const [taggedUinList, setTaggedUinList] = useState<string[]>([]);

  // Forces of The Peace states
  const [forceRole, setForceRole] = useState<PeaceForceRole>('Guard');
  const [forceLevel, setForceLevel] = useState<PeaceLevel>('City');
  const [forceAreaLabel, setForceAreaLabel] = useState(currentUser.city);
  const [forceStatement, setForceStatement] = useState('');
  const [expandedResumeIds, setExpandedResumeIds] = useState<Record<string, boolean>>({});
  const [taskAssigneeId, setTaskAssigneeId] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskReportDrafts, setTaskReportDrafts] = useState<Record<string, string>>({});
  const [taskReportMedia, setTaskReportMedia] = useState<Record<string, MediaAttachment>>({});
  const [rewardDrafts, setRewardDrafts] = useState<
    Record<string, { hours: number; appreciation: number; availability: number }>
  >({});

  // Court Ruling states (for Elected Leaders)
  const [courtVerdicts, setCourtVerdicts] = useState<Record<string, string>>({});
  const [courtReasonings, setCourtReasonings] = useState<Record<string, string>>({});

  // Collapsible comments, replies & editing
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [commentMediaInputs, setCommentMediaInputs] = useState<Record<string, MediaAttachment>>({});
  const [showCommentMedia, setShowCommentMedia] = useState<Record<string, boolean>>({});
  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});
  const [replyMediaInputs, setReplyMediaInputs] = useState<Record<string, MediaAttachment>>({});
  const [showReplyMedia, setShowReplyMedia] = useState<Record<string, boolean>>({});

  // Family active/inactive & join/remove requests
  const [familyVotes, setFamilyVotes] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    users.forEach((u) => {
      initial[`${u.displayName} (${u.uin})`] = true;
    });
    return initial;
  });
  const [familyPendingName, setFamilyPendingName] = useState('');
  const [familyRequests, setFamilyRequests] = useState<
    { id: string; name: string; action: 'Join' | 'Remove'; votesFor: string[] }[]
  >([]);

  // Blocked message to admin
  const [blockedAdminMsg, setBlockedAdminMsg] = useState('');

  // Candidacy registration & candidacy video update states
  const [showCandidacyForm, setShowCandidacyForm] = useState(false);
  const [candidacyVideoInput, setCandidacyVideoInput] = useState('');
  const [candidacyPitchInput, setCandidacyPitchInput] = useState('');
  const [editingVideoCandKey, setEditingVideoCandKey] = useState<string | null>(null);
  const [editVideoUrlDraft, setEditVideoUrlDraft] = useState('');
  const [editPitchDraft, setEditPitchDraft] = useState('');

  // Deep-link from News Feed (Law Reference or Peace Court escalation)
  useEffect(() => {
    if (!peaceFocusTarget) return;
    if (peaceFocusTarget.level) setLevel(peaceFocusTarget.level);
    if (peaceFocusTarget.sectionType) setSectionFilter(peaceFocusTarget.sectionType);
    if (peaceFocusTarget.recordId) setHighlightedRecordId(peaceFocusTarget.recordId);
    setPeaceFocusTarget(null);
  }, [peaceFocusTarget, setPeaceFocusTarget]);

  // Keep default Forces area label aligned when switching application scope
  useEffect(() => {
    if (forceLevel === 'Global') setForceAreaLabel('Global');
    else if (forceLevel === 'National') setForceAreaLabel(viewCountry || currentUser.country);
    else if (forceLevel === 'City') setForceAreaLabel(viewCity || currentUser.city);
    else if (forceLevel === 'District') setForceAreaLabel(viewDistrict || currentUser.district);
    else setForceAreaLabel(viewFamily || currentUser.familyGroup);
  }, [forceLevel, viewCountry, viewCity, viewDistrict, viewFamily, currentUser.country, currentUser.city, currentUser.district, currentUser.familyGroup]);

  const isLocalResident =
    level === 'Global' ||
    (level === 'National' && viewCountry.toLowerCase() === currentUser.country.toLowerCase()) ||
    (level === 'City' &&
      viewCountry.toLowerCase() === currentUser.country.toLowerCase() &&
      viewCity.toLowerCase() === currentUser.city.toLowerCase()) ||
    ((level === 'District' || level === 'Family') &&
      viewCountry.toLowerCase() === currentUser.country.toLowerCase() &&
      viewCity.toLowerCase() === currentUser.city.toLowerCase() &&
      viewDistrict.toLowerCase() === currentUser.district.toLowerCase());

  const canParticipateInSection = (sec: PeaceSectionType) => sec === 'Advice' || isLocalResident;

  const filteredRecords = useMemo(() => {
    return peaceRecords.filter((rec) => {
      if (rec.level !== level) return false;
      if (sectionFilter === 'Advice') {
        if (rec.sectionType !== 'Advice' || getAdviceStatus(rec) !== 'Approved') return false;
      } else if (sectionFilter === 'UnapprovedAdvice') {
        if (rec.sectionType !== 'Advice' || getAdviceStatus(rec) === 'Approved') return false;
      } else if (sectionFilter !== 'All' && rec.sectionType !== sectionFilter) {
        return false;
      }
      if (sectionFilter === 'Department' && deptFilter !== 'All' && rec.departmentCategory !== deptFilter) return false;
      if (level !== 'Global') {
        if (rec.country.toLowerCase() !== viewCountry.toLowerCase()) return false;
        if ((level === 'City' || level === 'District' || level === 'Family') && rec.city.toLowerCase() !== viewCity.toLowerCase()) return false;
        if ((level === 'District' || level === 'Family') && rec.district && rec.district.toLowerCase() !== viewDistrict.toLowerCase()) return false;
        if (level === 'Family' && rec.familyGroup && rec.familyGroup.toLowerCase() !== viewFamily.toLowerCase()) return false;
      }
      if (globalSearch.trim()) {
        const hay = `${rec.title} ${rec.ownerName} ${rec.steps.map((s) => `${s.title} ${s.text}`).join(' ')}`.toLowerCase();
        if (!hay.includes(globalSearch.toLowerCase())) return false;
      }
      return true;
    });
  }, [peaceRecords, level, sectionFilter, deptFilter, viewCountry, viewCity, viewDistrict, viewFamily, globalSearch]);

  const handleVerifyGps = () => {
    if (!navigator.geolocation) {
      setGpsVerified(true);
      showToast(`Location matched to profile (${currentUser.district}, ${currentUser.city}).`, 'info');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setGpsVerified(true);
        setViewCountry(currentUser.country);
        setViewCity(currentUser.city);
        setViewDistrict(currentUser.district);
        showToast(`GPS presence verified in ${currentUser.district}, ${currentUser.city}, ${currentUser.country}.`, 'success');
      },
      () => {
        setGpsVerified(true);
        showToast(`Profile residency lock active for ${currentUser.city}, ${currentUser.country}.`, 'info');
      }
    );
  };

  const knownCountries = useMemo(
    () => Array.from(new Set([currentUser.country, ...users.map((u) => u.country), ...peaceRecords.map((p) => p.country), viewCountry].filter(Boolean))),
    [currentUser.country, users, peaceRecords, viewCountry]
  );
  const knownCities = useMemo(
    () => Array.from(new Set([currentUser.city, ...users.map((u) => u.city), ...peaceRecords.map((p) => p.city), viewCity].filter(Boolean))),
    [currentUser.city, users, peaceRecords, viewCity]
  );
  const knownDistricts = useMemo(
    () => Array.from(new Set([currentUser.district, ...users.map((u) => u.district), ...peaceRecords.map((p) => p.district), viewDistrict].filter(Boolean))),
    [currentUser.district, users, peaceRecords, viewDistrict]
  );
  const knownFamilies = useMemo(
    () => Array.from(new Set([currentUser.familyGroup, ...users.map((u) => u.familyGroup), viewFamily].filter(Boolean))),
    [currentUser.familyGroup, users, viewFamily]
  );

  const isAreaBlocked =
    currentUser.isBlocked ||
    (level === 'National' && adminConfig.blockedAreas?.countries?.includes(viewCountry)) ||
    (level === 'City' && adminConfig.blockedAreas?.cities?.includes(viewCity)) ||
    (level === 'Family' && adminConfig.blockedAreas?.families?.includes(viewFamily));

  const isMutedUser = Boolean(adminConfig.mutedUins?.includes(currentUser.uin));

  const scopedCandidates = useMemo(
    () => levelCandidates.filter((c) => matchesScopeCandidate(c, level, viewCountry, viewCity, viewDistrict, viewFamily)),
    [levelCandidates, level, viewCountry, viewCity, viewDistrict, viewFamily]
  );

  const getLeaderForScope = (
    lv: PeaceLevel,
    country = viewCountry,
    city = viewCity,
    district = viewDistrict,
    familyGroup = viewFamily
  ) =>
    [...levelCandidates.filter((c) => matchesScopeCandidate(c, lv, country, city, district, familyGroup))].sort(
      (a, b) => b.votes.length - a.votes.length
    )[0];

  const getLeaderForLevel = (lv: PeaceLevel) => getLeaderForScope(lv, viewCountry, viewCity, viewDistrict, viewFamily);

  const electedLeader = useMemo(
    () => [...scopedCandidates].sort((a, b) => b.votes.length - a.votes.length)[0],
    [scopedCandidates]
  );

  const activeCourtBench = useMemo(
    () =>
      getPeaceCourtBench(levelCandidates, level, {
        country: viewCountry,
        city: viewCity,
        district: viewDistrict,
        familyGroup: viewFamily,
      }),
    [levelCandidates, level, viewCountry, viewCity, viewDistrict, viewFamily]
  );

  const isCurrentUserOnActiveBench = activeCourtBench.benchMembers.some(
    (m) => m.uid === currentUser.uid
  );

  const getAuthorizedPosterInfo = (
    targetLevel: PeaceLevel,
    country = viewCountry,
    city = viewCity,
    district = viewDistrict,
    familyGroup = viewFamily
  ) => {
    const coveringLevels: PeaceLevel[] =
      targetLevel === 'Global'
        ? ['Global']
        : targetLevel === 'National'
          ? ['Global', 'National']
          : targetLevel === 'City'
            ? ['Global', 'National', 'City']
            : targetLevel === 'District'
              ? ['Global', 'National', 'City', 'District']
              : ['Global', 'National', 'City', 'District', 'Family'];

    const leadersInCascade = coveringLevels
      .map((lv) => ({
        level: lv,
        leader: getLeaderForScope(lv, country, city, district, familyGroup),
      }))
      .filter((entry): entry is { level: PeaceLevel; leader: PeaceCandidate } => Boolean(entry.leader));

    const matchedEntry = leadersInCascade.find((entry) => entry.leader.uid === currentUser.uid) || null;

    return {
      canPost: Boolean(matchedEntry),
      matchedLevel: matchedEntry?.level || null,
      matchedRoleLabel: matchedEntry ? `${formatPeaceLevel(matchedEntry.level)} Leader` : null,
      leadersInCascade,
    };
  };

  const authorizedPoster = getAuthorizedPosterInfo(level, viewCountry, viewCity, viewDistrict, viewFamily);
  const isCurrentScopeLeader = authorizedPoster.canPost;
  const isCandidate = scopedCandidates.some((c) => c.uid === currentUser.uid);

  useEffect(() => {
    if (!authorizedPoster.canPost && newSection !== 'Advice') {
      setNewSection('Advice');
    }
  }, [authorizedPoster.canPost, newSection]);

  const expectedNationality = users.find((u) => u.country.toLowerCase() === viewCountry.toLowerCase())?.nationality || currentUser.nationality;
  const isSameNationality = currentUser.nationality.toLowerCase() === expectedNationality.toLowerCase();

  const handleRegisterCandidacy = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!requireAuth('register leadership candidacy & video')) return;
    if (!isLocalResident) {
      showToast('You can only run for leadership inside your verified location.', 'error');
      return;
    }
    if (level !== 'Global' && level !== 'Family' && !isSameNationality) {
      showToast(`Only ${expectedNationality} nationals can run for ${formatPeaceLevel(level)} leadership.`, 'error');
      return;
    }
    if (isCandidate) {
      showToast(`Already registered as ${formatPeaceLevel(level)} candidate. You can update your candidacy video below.`, 'info');
      setShowCandidacyForm(false);
      return;
    }

    const cleanVideo = candidacyVideoInput.trim() ? sanitizeHttpUrl(candidacyVideoInput.trim()) : undefined;
    if (candidacyVideoInput.trim() && !cleanVideo) {
      showToast('Please enter a valid http/https URL for your candidacy video.', 'error');
      return;
    }

    const ok = await payKaram({
      toUin: 'AKRMNA-PEACE-TREASURY',
      toName: `${formatPeaceLevel(level)} Peace Candidacy Registry`,
      amountKaram: 120,
      type: 'PeaceCandidacy',
      description: `Annual ${formatPeaceLevel(level)} Leadership Candidacy (${currentUser.nationality})`,
      scope: peaceLevelToAreaScope(level),
    });
    if (ok) {
      const nowIso = new Date().toISOString();
      const newCandidate: PeaceCandidate = {
        uid: currentUser.uid,
        uin: currentUser.uin,
        name: currentUser.displayName,
        nationality: currentUser.nationality,
        level,
        country: level === 'Global' ? undefined : viewCountry,
        city: level === 'Global' || level === 'National' ? undefined : viewCity,
        district: level === 'District' || level === 'Family' ? viewDistrict : undefined,
        familyGroup: level === 'Family' ? viewFamily : undefined,
        votes: [currentUser.uid],
        candidacyVideoUrl: cleanVideo || undefined,
        pitchStatement: candidacyPitchInput.trim() || undefined,
        updatedAt: nowIso,
        isMock: false,
      };
      setLevelCandidates((prev) => [...prev, newCandidate]);
      await syncRecordToFirestore(
        'peace_candidate',
        getCandidateDocId(newCandidate),
        `${newCandidate.name} (${formatPeaceLevel(level)})`,
        newCandidate,
        false,
        currentUser.uid
      );
      setCandidacyVideoInput('');
      setCandidacyPitchInput('');
      setShowCandidacyForm(false);
      showToast(`Registered ${formatPeaceLevel(level)} leadership candidacy${cleanVideo ? ' with candidacy video' : ''}.`, 'success');
    }
  };

  const handleSaveCandidacyVideo = async (cand: PeaceCandidate) => {
    if (!requireAuth('update your candidacy video')) return;
    if (cand.uid !== currentUser.uid) {
      showToast('Only the candidate can update their own candidacy video.', 'error');
      return;
    }
    const rawUrl = editVideoUrlDraft.trim();
    const cleanUrl = rawUrl ? sanitizeHttpUrl(rawUrl) : undefined;
    if (rawUrl && !cleanUrl) {
      showToast('Enter a valid http/https candidacy video link (YouTube, Vimeo, or MP4).', 'error');
      return;
    }
    const updatedCand: PeaceCandidate = {
      ...cand,
      candidacyVideoUrl: cleanUrl || undefined,
      pitchStatement: editPitchDraft.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    setLevelCandidates((prev) =>
      prev.map((item) =>
        item.uid === cand.uid &&
        matchesScopeCandidate(item, cand.level, cand.country || viewCountry, cand.city || viewCity, cand.district || viewDistrict, cand.familyGroup || viewFamily)
          ? updatedCand
          : item
      )
    );
    if (!updatedCand.isMock) {
      await syncRecordToFirestore(
        'peace_candidate',
        getCandidateDocId(updatedCand),
        `${updatedCand.name} (${formatPeaceLevel(updatedCand.level)})`,
        updatedCand,
        false,
        updatedCand.uid
      );
    }
    setEditingVideoCandKey(null);
    showToast(cleanUrl ? 'Updated your candidacy video.' : 'Cleared candidacy video.', 'success');
  };

  const handleVoteScopeCandidate = async (candUid: string) => {
    if (!requireAuth('vote for a group leader')) return;
    if (!isLocalResident) {
      showToast('Leadership voting requires verified residency in this level.', 'error');
      return;
    }
    const changedRealCandidates: PeaceCandidate[] = [];
    setLevelCandidates((prev) =>
      prev.map((c) => {
        if (!matchesScopeCandidate(c, level, viewCountry, viewCity, viewDistrict, viewFamily)) return c;
        const clean = c.votes.filter((v) => v !== currentUser.uid);
        const nextVotes = c.uid === candUid ? [...clean, currentUser.uid] : clean;
        if (nextVotes.length === c.votes.length && nextVotes.every((v, i) => v === c.votes[i])) {
          return c;
        }
        const updated = { ...c, votes: nextVotes };
        if (!updated.isMock) changedRealCandidates.push(updated);
        return updated;
      })
    );
    for (const updated of changedRealCandidates) {
      await syncRecordToFirestore(
        'peace_candidate',
        getCandidateDocId(updated),
        `${updated.name} (${formatPeaceLevel(updated.level)})`,
        updated,
        false,
        updated.uid
      );
    }
    showToast(`Recorded your 1 changeable vote for ${formatPeaceLevel(level)} leadership.`, 'success');
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveSection: PeaceSectionType = authorizedPoster.canPost ? newSection : 'Advice';
    const isAdvicePost = effectiveSection === 'Advice';
    if (!requireAuth(isAdvicePost ? 'give advice to this group' : 'publish a leader post')) return;
    if (!isAdvicePost && !authorizedPoster.canPost) {
      showToast(
        `Only an elected leader of this ${formatPeaceLevel(level)} group (or a higher covering leader: Global / National / City / District) can post non-advice records here.`,
        'error'
      );
      return;
    }
    if (!newTitle.trim()) return;
    const rec: PeaceRecord = {
      id: `peace-${Date.now()}`,
      level,
      sectionType: effectiveSection,
      departmentCategory: effectiveSection === 'Department' ? newDept : undefined,
      country: viewCountry,
      city: viewCity,
      district: viewDistrict,
      familyGroup: level === 'Family' ? viewFamily : undefined,
      ownerUid: currentUser.uid,
      ownerUin: currentUser.uin,
      ownerName: currentUser.displayName,
      ownerNationality: currentUser.nationality,
      title: newTitle.trim(),
      media: (newRecordMedia.text || newRecordMedia.videoUrl || newRecordMedia.imageUrl || newRecordMedia.documentUrl || newRecordMedia.linkUrl)
        ? newRecordMedia
        : undefined,
      steps: newSteps
        .filter((s) => s.title.trim() || s.text.trim())
        .map((s, idx) => ({
          id: `pst-${Date.now()}-${idx}`,
          stepNumber: idx + 1,
          title: s.title.trim() || `Step ${idx + 1}`,
          text: s.text.trim(),
        })),
      taggedMemberUins: taggedUinList,
      votesFor: isAdvicePost ? [] : [currentUser.uid],
      votesAgainst: [],
      addedToGoodAdviceBook: false,
      adviceStatus: isAdvicePost ? 'Pending' : undefined,
      forcesFundKaram: effectiveSection === 'ForcesFund' || effectiveSection === 'Command' ? 0 : undefined,
      comments: [],
      editHistory: [],
      createdAt: new Date().toISOString(),
      isMock: false,
    };

    setPeaceRecords((prev) => [rec, ...prev]);
    void syncRecordToFirestore('peace_record', rec.id, rec.title, rec, false, currentUser.uid);

    if (effectiveSection === 'Court' || effectiveSection === 'Entity') {
      await addOrUpdateMapPin({
        id: `pin-${rec.id}`,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        ownerAvatar: currentUser.avatarUrl,
        kind: newSection === 'Court' ? 'court' : 'entity',
        category: 'Government',
        title: rec.title,
        description: rec.steps[0]?.text || `${formatPeaceLevel(level)} ${newSection}`,
        lat: 21.55 + (Math.random() - 0.5) * 0.05,
        lng: 39.18 + (Math.random() - 0.5) * 0.05,
        scope: peaceLevelToAreaScope(level),
        country: viewCountry,
        city: viewCity,
        district: viewDistrict,
        expiresAt: new Date(Date.now() + 365 * 86400000).toISOString(),
        createdAt: rec.createdAt,
        isMock: false,
      });
    }

    setNewTitle('');
    setNewSteps([{ title: '', text: '' }]);
    setNewRecordMedia({});
    setTaggedUinList([]);
    setShowCreate(false);
    if (isAdvicePost && sectionFilter === 'Advice') {
      setSectionFilter('UnapprovedAdvice');
    }
    showToast(
      isAdvicePost
        ? `Submitted advice "${rec.title}" to Unapproved Advice. It enters the Advice Book once the majority agree.`
        : `Published "${rec.title}" as ${authorizedPoster.matchedRoleLabel || 'Group Leader'} in ${formatPeaceLevel(level)}.`,
      'success'
    );
  };

  const handleVote = (rec: PeaceRecord, agree: boolean) => {
    if (!requireAuth(rec.sectionType === 'Advice' ? 'vote on advice' : 'vote on a leader post')) return;
    if (!canParticipateInSection(rec.sectionType)) {
      showToast('Voting is restricted to verified residents of this scope (except Advice Book).', 'error');
      return;
    }
    let adviceNotice: { msg: string; kind: 'success' | 'info' } | null = null;
    setPeaceRecords((prev) =>
      prev.map((p) => {
        if (p.id !== rec.id) return p;
        const cleanFor = p.votesFor.filter((u) => u !== currentUser.uid);
        const cleanAgainst = p.votesAgainst.filter((u) => u !== currentUser.uid);
        const votesFor = agree ? [...cleanFor, currentUser.uid] : cleanFor;
        const votesAgainst = !agree ? [...cleanAgainst, currentUser.uid] : cleanAgainst;
        const rejectedCommand =
          (p.sectionType === 'Command' || p.sectionType === 'ForcesFund') && votesAgainst.length > votesFor.length;
        const prevAdviceStatus = getAdviceStatus(p);
        let nextAdviceStatus = p.adviceStatus;
        let nextInAdviceBook = p.addedToGoodAdviceBook;
        if (p.sectionType === 'Advice') {
          if (votesFor.length > votesAgainst.length) {
            nextAdviceStatus = 'Approved';
            nextInAdviceBook = true;
          } else if (votesAgainst.length > votesFor.length) {
            nextAdviceStatus = 'Unapproved';
            nextInAdviceBook = false;
          } else {
            nextAdviceStatus = prevAdviceStatus;
            nextInAdviceBook = prevAdviceStatus === 'Approved';
          }
          if (nextAdviceStatus === 'Approved' && prevAdviceStatus !== 'Approved') {
            adviceNotice = {
              msg: `"${p.title}" reached majority agreement (${votesFor.length}–${votesAgainst.length}) and is now in the Advice Book.`,
              kind: 'success',
            };
          } else if (nextAdviceStatus === 'Unapproved' && prevAdviceStatus !== 'Unapproved') {
            adviceNotice = {
              msg: `"${p.title}" was rejected by majority (${votesFor.length}–${votesAgainst.length}) and moved to Unapproved Advice, where people can still vote it back to approve.`,
              kind: 'info',
            };
          }
        }
        const updated: PeaceRecord = {
          ...p,
          votesFor,
          votesAgainst,
          addedToGoodAdviceBook: nextInAdviceBook,
          adviceStatus: nextAdviceStatus,
          escalatedToHigherCourt: p.escalatedToHigherCourt || rejectedCommand,
        };
        void syncRecordToFirestore('peace_record', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );
    if (adviceNotice) {
      const { msg, kind } = adviceNotice as { msg: string; kind: 'success' | 'info' };
      showToast(msg, kind);
    }
  };

  // Forces of The Peace handlers
  const handleApplyForce = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('apply for Forces of The Peace')) return;
    if (!forceAreaLabel.trim()) {
      showToast('Enter an area name for your chosen scope.', 'error');
      return;
    }
    const existing = peaceForces.find(
      (f) => f.uid === currentUser.uid && f.level === forceLevel && f.role === forceRole && f.status !== 'Rejected'
    );
    if (existing) {
      showToast(`You already have a ${existing.status} ${forceRole} application in ${forceLevel}.`, 'info');
      return;
    }
    const resumeSnap = currentUser.resume || {
      contact: currentUser.publicContact || '',
      address: `${currentUser.district}, ${currentUser.city}, ${currentUser.country}`,
      summary: currentUser.resumeSummary || '',
      targetedJobs: [],
      experiences: [],
      education: [],
      skills: [],
    };
    const member: PeaceForceMember = {
      id: `force-${Date.now()}`,
      uid: currentUser.uid,
      uin: currentUser.uin,
      name: currentUser.displayName,
      avatarUrl: currentUser.avatarUrl,
      role: forceRole,
      level: forceLevel,
      areaLabel: forceAreaLabel.trim(),
      country: forceLevel === 'Global' ? 'Global' : viewCountry,
      city: forceLevel === 'Global' || forceLevel === 'National' ? '' : viewCity,
      district: forceLevel === 'District' || forceLevel === 'Family' ? viewDistrict : '',
      familyGroup: forceLevel === 'Family' ? forceAreaLabel.trim() : undefined,
      statement: forceStatement.trim() || `Applying as ${forceRole} for ${forceAreaLabel.trim()} (${forceLevel}).`,
      resumeSnapshot: resumeSnap,
      status: 'Pending',
      createdAt: new Date().toISOString(),
      isMock: false,
    };
    setPeaceForces((prev) => [member, ...prev]);
    await syncRecordToFirestore('peace_force', member.id, `${member.name} (${member.role})`, member, false, currentUser.uid);
    const scopeLeader = getLeaderForLevel(forceLevel);
    if (scopeLeader && scopeLeader.uid !== currentUser.uid) {
      notifyTaggedUsers([scopeLeader.uid], `Forces Application: ${member.role}`, `${member.name} applied for ${member.level} (${member.areaLabel})`);
    }
    setForceStatement('');
    showToast(`Submitted ${member.role} application for ${member.level} (${member.areaLabel}).`, 'success');
  };

  const handleReviewForce = async (member: PeaceForceMember, decision: 'Approved' | 'Rejected') => {
    if (!requireAuth('review Forces applications')) return;
    if (member.uid === currentUser.uid) {
      showToast('Security Policy: You cannot approve or reject your own Forces application.', 'error');
      return;
    }
    const scopeLeader = getLeaderForLevel(member.level);
    if (scopeLeader?.uid !== currentUser.uid && !(isAdminUser && !scopeLeader)) {
      showToast('Only the elected Area Leader (or Admin) can review this Forces application.', 'error');
      return;
    }
    const updated: PeaceForceMember = {
      ...member,
      status: decision,
      reviewedByName: currentUser.displayName,
      reviewedByUin: currentUser.uin,
      reviewedAt: new Date().toISOString(),
    };
    setPeaceForces((prev) => prev.map((f) => (f.id === member.id ? updated : f)));
    await syncRecordToFirestore('peace_force', updated.id, `${updated.name} (${updated.role})`, updated, Boolean(updated.isMock), updated.uid);
    notifyTaggedUsers([member.uid], `Forces Application ${decision}`, `Your ${member.role} application for ${member.areaLabel} was ${decision.toLowerCase()} by ${currentUser.displayName}.`);
    showToast(`${member.name} ${decision.toLowerCase()} as ${member.role}.`, decision === 'Approved' ? 'success' : 'info');
  };

  const handleAssignForceTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('assign a Forces task')) return;
    const targetForce = peaceForces.find((f) => f.id === taskAssigneeId && f.status === 'Approved');
    if (!targetForce || !taskTitle.trim()) return;
    if (targetForce.uid === currentUser.uid) {
      showToast('Security Policy: You cannot assign rewardable Forces tasks to yourself.', 'error');
      return;
    }
    const task: PeaceForceTask = {
      id: `ftask-${Date.now()}`,
      forceMemberId: targetForce.id,
      assigneeUid: targetForce.uid,
      assigneeUin: targetForce.uin,
      assigneeName: targetForce.name,
      role: targetForce.role,
      level: targetForce.level,
      areaLabel: targetForce.areaLabel,
      country: targetForce.country,
      city: targetForce.city,
      district: targetForce.district,
      familyGroup: targetForce.familyGroup,
      leaderUid: currentUser.uid,
      leaderUin: currentUser.uin,
      leaderName: currentUser.displayName,
      title: taskTitle.trim(),
      description: taskDescription.trim() || `Perform ${targetForce.role} duties for ${targetForce.areaLabel}.`,
      status: 'Assigned',
      createdAt: new Date().toISOString(),
      isMock: false,
    };
    setPeaceTasks((prev) => [task, ...prev]);
    await syncRecordToFirestore('peace_task', task.id, task.title, task, false, currentUser.uid);
    notifyTaggedUsers([targetForce.uid], `New ${targetForce.role} Task`, `${task.title} (${targetForce.areaLabel})`);
    setTaskTitle('');
    setTaskDescription('');
    showToast(`Assigned task "${task.title}" to ${targetForce.name}.`, 'success');
  };

  const handleSubmitTaskReport = async (task: PeaceForceTask) => {
    if (!requireAuth('submit a Forces task report')) return;
    const reportText = (taskReportDrafts[task.id] || '').trim();
    if (!reportText) {
      showToast('Enter your task completion report first.', 'error');
      return;
    }
    const media = taskReportMedia[task.id];
    const hasMedia = media && (media.videoUrl || media.imageUrl || media.documentUrl || media.linkUrl);
    const updated: PeaceForceTask = {
      ...task,
      status: 'Reported',
      reportText,
      reportMedia: hasMedia ? media : undefined,
      reportedAt: new Date().toISOString(),
    };
    setPeaceTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    await syncRecordToFirestore('peace_task', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
    if (task.leaderUid !== currentUser.uid) {
      notifyTaggedUsers([task.leaderUid], `Forces Report Submitted`, `${currentUser.displayName} reported on "${task.title}"`);
    }
    setTaskReportDrafts((d) => ({ ...d, [task.id]: '' }));
    setTaskReportMedia((m) => ({ ...m, [task.id]: {} }));
    showToast('Task report submitted to Area Leader for Karam reward.', 'success');
  };

  const handleRewardForceTask = async (task: PeaceForceTask) => {
    if (!requireAuth('reward a Forces task')) return;
    if (task.assigneeUid === currentUser.uid) {
      showToast('Security Policy: Leaders cannot reward their own task.', 'error');
      return;
    }
    if (task.leaderUid !== currentUser.uid && !isAdminUser) {
      showToast('Only the assigning Area Leader or Admin can reward this task.', 'error');
      return;
    }
    if (task.status !== 'Reported') {
      showToast('The assignee must submit a task report before a Karam reward can be released.', 'error');
      return;
    }
    const cfg = rewardDrafts[task.id] || { hours: 2, appreciation: 7, availability: 3 };
    const hours = Math.min(12, Math.max(0.5, cfg.hours));
    const appreciation = Math.min(10, Math.max(1, cfg.appreciation));
    const availability = Math.min(10, Math.max(1, cfg.availability));
    const rewardKaram = Number(((hours * appreciation) / availability).toFixed(2));
    const updated: PeaceForceTask = {
      ...task,
      status: 'Rewarded',
      rewardHours: hours,
      rewardAppreciation: appreciation,
      rewardAvailability: availability,
      rewardKaram,
      rewardedByName: currentUser.displayName,
      rewardedAt: new Date().toISOString(),
    };
    setPeaceTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    await syncRecordToFirestore('peace_task', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
    await creditKaramReward({
      toUid: task.assigneeUid,
      toUin: task.assigneeUin,
      toName: task.assigneeName,
      amountKaram: rewardKaram,
      description: `Forces Reward (${task.role} · ${task.areaLabel}): ${task.title} [${hours}h × ${appreciation} ÷ ${availability}]`,
      scope: peaceLevelToAreaScope(task.level),
    });
    notifyTaggedUsers([task.assigneeUid], `Rewarded +${rewardKaram} Karam`, `${currentUser.displayName} rewarded "${task.title}" via Karam Equation.`);
  };

  const handleDeliverCourtJudgment = async (rec: PeaceRecord) => {
    if (!requireAuth('deliver a Peace Court judgment')) return;
    const bench = getPeaceCourtBench(levelCandidates, rec.level, {
      country: rec.country,
      city: rec.city,
      district: rec.district,
      familyGroup: rec.familyGroup,
    });
    const mySeat = bench.benchMembers.find((m) => m.uid === currentUser.uid);
    if (!mySeat && !isAdminUser) {
      showToast(
        `Only the elected ${formatPeaceLevel(rec.level)} Leader or elected lower-group leaders from ${bench.areaLabel} can rule in this Court.`,
        'error'
      );
      return;
    }
    const verdict = (courtVerdicts[rec.id] || '').trim();
    const reasoning = (courtReasonings[rec.id] || '').trim();
    if (!verdict || !reasoning) {
      showToast('Enter both a Court Verdict and Judgment Reasoning.', 'error');
      return;
    }
    const ruling: NewsJudicialRuling = {
      id: `cruling-${Date.now()}`,
      judgeUid: currentUser.uid,
      judgeUin: currentUser.uin,
      judgeName: currentUser.displayName,
      judgeRole: 'ElectedLeaderCourt',
      benchSeatLabel: mySeat ? mySeat.seatLabels.join(' + ') : 'Platform Admin',
      verdict,
      reasoning,
      createdAt: new Date().toISOString(),
    };
    const updatedRec: PeaceRecord = {
      ...rec,
      courtRulings: [ruling, ...(rec.courtRulings || [])],
    };
    setPeaceRecords((prev) => prev.map((p) => (p.id === rec.id ? updatedRec : p)));
    await syncRecordToFirestore('peace_record', updatedRec.id, updatedRec.title, updatedRec, Boolean(updatedRec.isMock), updatedRec.ownerUid);

    if (rec.linkedNewsId) {
      setNewsPosts((prev) =>
        prev.map((np) => {
          if (np.id !== rec.linkedNewsId) return np;
          const updatedPost = {
            ...np,
            judicialRulings: [ruling, ...(np.judicialRulings || [])],
          };
          void syncRecordToFirestore('news_post', updatedPost.id, updatedPost.title, updatedPost, Boolean(updatedPost.isMock), updatedPost.ownerUid);
          if (np.ownerUid !== currentUser.uid) {
            notifyTaggedUsers([np.ownerUid], `Peace Court Judgment: ${np.title}`, `${currentUser.displayName}: ${verdict}`);
          }
          return updatedPost;
        })
      );
    }

    setCourtVerdicts((v) => ({ ...v, [rec.id]: '' }));
    setCourtReasonings((r) => ({ ...r, [rec.id]: '' }));
    showToast('Court judgment delivered and published.', 'success');
  };

  const handleFundForces = async (rec: PeaceRecord) => {
    const ok = await payKaram({
      toUin: 'AKRMNA-FORCES-FUND',
      toName: `${rec.level} Forces Fund`,
      amountKaram: 25,
      type: 'ForcesFund',
      description: `Forces Fund pledge for ${rec.title}`,
      scope: 'City',
    });
    if (!ok) return;
    const updatedRec: PeaceRecord = { ...rec, forcesFundKaram: (rec.forcesFundKaram || 0) + 25 };
    setPeaceRecords((prev) => prev.map((p) => (p.id === rec.id ? updatedRec : p)));
    await syncRecordToFirestore('peace_record', updatedRec.id, updatedRec.title, updatedRec, Boolean(updatedRec.isMock), updatedRec.ownerUid);
  };

  const handleAddComment = (recId: string) => {
    if (!requireAuth('comment on a leader post')) return;
    const text = (commentInputs[recId] || '').trim();
    const media = commentMediaInputs[recId];
    const hasMedia = media && (media.videoUrl || media.imageUrl || media.documentUrl || media.linkUrl);
    if (!text && !hasMedia) return;
    const target = peaceRecords.find((p) => p.id === recId);
    if (!target) return;
    if (!canParticipateInSection(target.sectionType)) {
      showToast('Commenting on group leader posts is limited to members of this jurisdiction.', 'error');
      return;
    }
    const updatedRec: PeaceRecord = {
      ...target,
      comments: [
        ...target.comments,
        {
          id: `pc-${Date.now()}`,
          authorUid: currentUser.uid,
          authorUin: currentUser.uin,
          authorName: currentUser.displayName,
          authorAvatar: currentUser.avatarUrl,
          text,
          media: hasMedia ? media : undefined,
          editLog: [],
          replies: [],
          createdAt: new Date().toISOString(),
        },
      ],
    };
    setPeaceRecords((prev) => prev.map((p) => (p.id === recId ? updatedRec : p)));
    void syncRecordToFirestore('peace_record', updatedRec.id, updatedRec.title, updatedRec, Boolean(updatedRec.isMock), updatedRec.ownerUid);
    setCommentInputs((c) => ({ ...c, [recId]: '' }));
    setCommentMediaInputs((c) => ({ ...c, [recId]: {} }));
    setShowCommentMedia((s) => ({ ...s, [recId]: false }));
  };

  const handleAddReply = (recId: string, commentId: string) => {
    if (!requireAuth('reply on a leader post')) return;
    const text = (replyInputs[commentId] || '').trim();
    const media = replyMediaInputs[commentId];
    const hasMedia = media && (media.videoUrl || media.imageUrl || media.documentUrl || media.linkUrl);
    if (!text && !hasMedia) return;
    const target = peaceRecords.find((p) => p.id === recId);
    if (!target) return;
    if (!canParticipateInSection(target.sectionType)) {
      showToast('Replying in this group is limited to members of this jurisdiction.', 'error');
      return;
    }
    const updatedRec: PeaceRecord = {
      ...target,
      comments: target.comments.map((cm) =>
        cm.id === commentId
          ? {
              ...cm,
              replies: [
                ...cm.replies,
                {
                  id: `pcr-${Date.now()}`,
                  authorUid: currentUser.uid,
                  authorName: currentUser.displayName,
                  text,
                  media: hasMedia ? media : undefined,
                  editLog: [],
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : cm
      ),
    };
    setPeaceRecords((prev) => prev.map((p) => (p.id === recId ? updatedRec : p)));
    void syncRecordToFirestore('peace_record', updatedRec.id, updatedRec.title, updatedRec, Boolean(updatedRec.isMock), updatedRec.ownerUid);
    setReplyInputs((r) => ({ ...r, [commentId]: '' }));
    setReplyMediaInputs((r) => ({ ...r, [commentId]: {} }));
    setShowReplyMedia((s) => ({ ...s, [commentId]: false }));
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ak-border)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest opacity-60">5-Level Civic Participation · Courts · Commands · Advice Book</p>
          <h1 className="font-cinzel font-bold text-3xl sm:text-4xl mt-1 tracking-wide text-[#C5A059]">
            The Peace
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleVerifyGps}
            className="px-3 py-2 rounded-lg border border-[var(--ak-border)] text-xs flex items-center gap-1.5 cursor-pointer hover:border-[#C5A059]"
          >
            <MapPinIcon className="w-3.5 h-3.5 text-[#C5A059]" />
            {gpsVerified ? 'GPS Verified' : 'Verify GPS Residency'}
          </button>
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="px-3 py-2 rounded-lg border border-[var(--ak-border)] text-xs flex items-center gap-1.5 cursor-pointer hover:border-[#C5A059]"
          >
            <BookOpen className="w-3.5 h-3.5" /> Peace Participation Guide
          </button>
          <SectionGuideButton section="peace" label="Section Guide" />
          <button
            type="button"
            onClick={() => {
              if (isCandidate) {
                const mine = scopedCandidates.find((c) => c.uid === currentUser.uid);
                if (mine) {
                  setEditingVideoCandKey(`${mine.uid}-${mine.level}-${mine.familyGroup || 'scope'}`);
                  setEditVideoUrlDraft(mine.candidacyVideoUrl || '');
                  setEditPitchDraft(mine.pitchStatement || '');
                }
              } else {
                setShowCandidacyForm((s) => !s);
              }
            }}
            className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Video className="w-3.5 h-3.5 text-[#C5A059]" />
            {isCandidate ? 'Add / Update Candidacy Video' : 'Run for Leader & Video (120 K/yr)'}
          </button>
          {authorizedPoster.canPost ? (
            <button
              type="button"
              onClick={() => setShowCreate((s) => !s)}
              className="ak-gold-btn px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Submit Leader Post ({authorizedPoster.matchedRoleLabel})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNewSection('Advice');
                setShowCreate((s) => !s);
              }}
              className="ak-gold-btn px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Give Advice to This Group
            </button>
          )}
        </div>
      </div>

      {/* 5 Level Switcher + Location Context */}
      <div className="ak-gold-container rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {PEACE_LEVELS.map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setLevel(lv)}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${
                  level === lv ? 'ak-gold-btn' : 'bg-white/75 text-[#1A1610] border border-[#C5A059]/60'
                }`}
              >
                {formatPeaceLevel(lv)}
              </button>
            ))}
          </div>
          <div className="text-xs font-medium">
            Nationality: <strong>{currentUser.nationality}</strong> · Residency: <strong>{currentUser.district}, {currentUser.city}, {currentUser.country}</strong>
          </div>
        </div>

        {level !== 'Global' && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-[#C5A059]/40 text-xs">
            <select
              value={viewCountry}
              onChange={(e) => setViewCountry(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            >
              {knownCountries.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {(level === 'City' || level === 'District' || level === 'Family') && (
              <select
                value={viewCity}
                onChange={(e) => setViewCity(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              >
                {knownCities.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
            {(level === 'District' || level === 'Family') && (
              <select
                value={viewDistrict}
                onChange={(e) => setViewDistrict(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              >
                {knownDistricts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            )}
            {level === 'Family' ? (
              <div className="flex gap-1.5 sm:col-span-2">
                <select
                  value={viewFamily}
                  onChange={(e) => setViewFamily(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                >
                  {knownFamilies.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
                <input
                  type="text"
                  value={customAreaInput}
                  onChange={(e) => setCustomAreaInput(e.target.value)}
                  placeholder="+ Add Family name..."
                  className="w-36 px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = customAreaInput.trim();
                    if (!v) return;
                    setViewFamily(v);
                    setCustomAreaInput('');
                  }}
                  className="ak-gold-btn px-2.5 py-1.5 rounded-lg cursor-pointer"
                >
                  Set
                </button>
              </div>
            ) : (
              <div className="flex gap-1">
                <input
                  type="text"
                  value={customAreaInput}
                  onChange={(e) => setCustomAreaInput(e.target.value)}
                  placeholder={`+ Add ${level} name...`}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = customAreaInput.trim();
                    if (!v) return;
                    if (level === 'National') setViewCountry(v);
                    if (level === 'City') setViewCity(v);
                    if (level === 'District') setViewDistrict(v);
                    setCustomAreaInput('');
                  }}
                  className="ak-gold-btn px-2.5 py-1.5 rounded-lg cursor-pointer"
                >
                  Set
                </button>
              </div>
            )}
          </div>
        )}

        {!isLocalResident && (
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 bg-amber-100/90 px-3 py-2 rounded-lg border border-amber-400">
            <Lock className="w-4 h-4 shrink-0" />
            Viewing outside your verified residency ({currentUser.city}, {currentUser.country}). Voting & Law proposals are view-only here — Advice Book remains open globally.
          </div>
        )}
      </div>

      {/* Blocked User / Blocked Area Gate */}
      {isAreaBlocked ? (
        <div className="ak-gold-container rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-red-700 font-bold text-lg">
            <Lock className="w-5 h-5" /> Access Restricted by Platform Governance
          </div>
          <p className="text-sm">
            Viewing or participating in this Peace scope is currently blocked.
            {isMutedUser
              ? ' Your account is muted and cannot submit messages to Admin.'
              : ' You may submit a direct message to the Akrmna Administrator below.'}
          </p>
          {!isMutedUser && (
            <div className="flex gap-2">
              <input
                type="text"
                value={blockedAdminMsg}
                onChange={(e) => setBlockedAdminMsg(e.target.value)}
                placeholder="Write appeal or message to Admin (UIN-1)..."
                className="flex-1 px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  if (!blockedAdminMsg.trim()) return;
                  setAdminConfig((prev) => ({
                    ...prev,
                    adminInbox: [
                      {
                        id: `adm-${Date.now()}`,
                        fromUin: currentUser.uin,
                        fromName: currentUser.displayName,
                        message: blockedAdminMsg.trim(),
                        createdAt: new Date().toISOString(),
                      },
                      ...(prev.adminInbox || []),
                    ],
                  }));
                  setBlockedAdminMsg('');
                  showToast('Message delivered to Akrmna Admin Inbox.', 'success');
                }}
                className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer"
              >
                Message Admin
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Level Leadership Election, Leader Hierarchy Posting Authority & Candidacy Videos */}
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#C5A059]" /> {formatPeaceLevel(level)} Leadership Election (1 Changeable Vote)
                </h2>
                <p className="text-xs opacity-70">
                  {level === 'Global'
                    ? 'Open to all verified global citizens'
                    : level === 'Family'
                      ? 'Restricted to active family / house members'
                      : `Nationality Lock: ${expectedNationality} nationals eligible to run (${isSameNationality ? 'National' : 'Foreigner — View Only'})`}
                </p>
              </div>
              {(electedLeader?.uid === currentUser.uid || isCurrentUserOnActiveBench) && (
                <button
                  type="button"
                  onClick={() =>
                    void addOrUpdateMapPin({
                      id: `pin-court-${level}-${viewCity}`,
                      ownerUid: currentUser.uid,
                      ownerUin: currentUser.uin,
                      ownerName: currentUser.displayName,
                      kind: 'court',
                      category: 'Justice',
                      title: `${formatPeaceLevel(level)} Peace Court (${activeCourtBench.areaLabel})`,
                      description: `Court bench (${activeCourtBench.areaLabel}): ${
                        activeCourtBench.benchMembers.length > 0
                          ? activeCourtBench.benchMembers.map((m) => `${m.name} [${m.seatLabels.join(' + ')}]`).join('; ')
                          : currentUser.displayName
                      }`,
                      lat: 21.56 + (Math.random() - 0.5) * 0.04,
                      lng: 39.18 + (Math.random() - 0.5) * 0.04,
                      scope: peaceLevelToAreaScope(level),
                      country: viewCountry,
                      city: viewCity,
                      district: viewDistrict,
                      expiresAt: new Date(Date.now() + 365 * 86400000).toISOString(),
                      createdAt: new Date().toISOString(),
                    }).then(() => showToast(`Pinned ${formatPeaceLevel(level)} Peace Court to Front Map.`, 'success'))
                  }
                  className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                >
                  Pin Court to Map
                </button>
              )}
            </div>

            {/* Posting Hierarchy Notice */}
            <div className="p-3 rounded-xl border border-[#C5A059]/45 bg-[#C5A059]/5 text-xs space-y-2">
              <div className="font-semibold flex flex-wrap items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>
                  Leader-Only Posting Hierarchy in {formatPeaceLevel(level)}:
                </span>
                {authorizedPoster.canPost ? (
                  <span className="text-emerald-600 font-bold">
                    Authorized ({authorizedPoster.matchedRoleLabel})
                  </span>
                ) : (
                  <span className="text-amber-600 font-bold">
                    Leaders publish Laws/Commands · Anyone can give Advice to any group
                  </span>
                )}
              </div>
              <p className="opacity-80">
                Authorized posters for this group:{' '}
                {authorizedPoster.leadersInCascade.length > 0
                  ? authorizedPoster.leadersInCascade
                      .map((entry) => `${formatPeaceLevel(entry.level)} Leader (${entry.leader.name} · ${entry.leader.uin})`)
                      .join(' · ')
                  : 'No leaders elected yet in this cascade.'}
              </p>

              {/* Group Court Bench Composition (Group Leader + Related Lower-Group Leaders) */}
              <div className="pt-2 border-t border-[#C5A059]/25 space-y-1">
                <div className="font-semibold flex flex-wrap items-center gap-2">
                  <Gavel className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span>
                    {formatPeaceLevel(level)} Court Bench ({activeCourtBench.areaLabel}):
                  </span>
                  <span className="opacity-75 font-normal">
                    {activeCourtBench.lowerLevel
                      ? `Elected ${formatPeaceLevel(level)} Leader + Elected ${formatPeaceLevel(activeCourtBench.lowerLevel)} Leaders within ${activeCourtBench.areaLabel}`
                      : `Elected ${formatPeaceLevel(level)} Leader`}
                  </span>
                </div>
                {activeCourtBench.benchMembers.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs opacity-90">
                    {activeCourtBench.benchMembers.map((member, idx) => (
                      <React.Fragment key={member.uid}>
                        {idx > 0 && <span aria-hidden="true" className="opacity-40">·</span>}
                        <span className="inline-flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openProfileModal(member.uid)}
                            className="font-semibold hover:text-[#C5A059] underline-offset-2 hover:underline cursor-pointer"
                          >
                            {member.name}
                          </button>
                          <span className="opacity-70 font-mono-num">({member.uin})</span>
                          <span className="opacity-80">— {member.seatLabels.join(' + ')}</span>
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                ) : (
                  <p className="opacity-70">
                    No elected group leader or lower-group leaders in {activeCourtBench.areaLabel} yet.
                  </p>
                )}
              </div>
            </div>

            {/* New Candidacy & Video Form */}
            {showCandidacyForm && !isCandidate && (
              <form onSubmit={handleRegisterCandidacy} className="ak-gold-container-soft rounded-xl p-3.5 space-y-2.5 text-xs">
                <div className="font-bold flex items-center justify-between gap-2">
                  <span>Run for {formatPeaceLevel(level)} Leader (120 Karam/yr) &amp; Attach Candidacy Video</span>
                  <button type="button" onClick={() => setShowCandidacyForm(false)} className="underline cursor-pointer">
                    Close
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="url"
                    value={candidacyVideoInput}
                    onChange={(e) => setCandidacyVideoInput(e.target.value)}
                    placeholder="Candidacy Video URL (YouTube, Vimeo, or MP4)..."
                    className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                  />
                  <input
                    type="text"
                    value={candidacyPitchInput}
                    onChange={(e) => setCandidacyPitchInput(e.target.value)}
                    placeholder="Short leadership statement / platform (optional)..."
                    className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowCandidacyForm(false)} className="px-3 py-1.5 rounded-lg border border-[#C5A059] cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" className="ak-gold-btn px-3.5 py-1.5 rounded-lg font-bold cursor-pointer">
                    Pay 120 K &amp; Register Candidacy
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              {scopedCandidates.map((c) => {
                const voted = c.votes.includes(currentUser.uid);
                const isSelf = c.uid === currentUser.uid;
                const candKey = `${c.uid}-${c.level}-${c.familyGroup || 'scope'}`;
                const isEditingVideo = editingVideoCandKey === candKey;
                const isGroupLeader = electedLeader?.uid === c.uid;
                return (
                  <div key={candKey} className="p-3 rounded-xl border border-[var(--ak-border)] space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold flex items-center gap-1.5 flex-wrap">
                          <span>{c.name} ({c.uin})</span>
                          {isGroupLeader && (
                            <span className="px-1.5 py-0.5 rounded bg-[#C5A059]/20 text-[#C5A059] text-[10px] font-bold">
                              Elected Leader
                            </span>
                          )}
                        </p>
                        <p className="opacity-70">{c.nationality} · <span className="font-mono-num">{c.votes.length} vote(s)</span></p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleVoteScopeCandidate(c.uid)}
                        className={`px-2.5 py-1 rounded cursor-pointer shrink-0 ${voted ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'}`}
                      >
                        {voted ? 'Voted' : 'Vote'}
                      </button>
                    </div>

                    {c.pitchStatement && (
                      <p className="text-[11px] opacity-85 italic">&ldquo;{c.pitchStatement}&rdquo;</p>
                    )}

                    {c.candidacyVideoUrl && (
                      <MediaBlock media={{ videoUrl: c.candidacyVideoUrl }} compact />
                    )}

                    {isSelf && (
                      <div className="pt-1 border-t border-[var(--ak-border)] space-y-2">
                        {!isEditingVideo ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingVideoCandKey(candKey);
                              setEditVideoUrlDraft(c.candidacyVideoUrl || '');
                              setEditPitchDraft(c.pitchStatement || '');
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#C5A059]/10"
                          >
                            <Video className="w-3.5 h-3.5 text-[#C5A059]" />
                            {c.candidacyVideoUrl ? 'Update Candidacy Video' : 'Add Candidacy Video'}
                          </button>
                        ) : (
                          <div className="space-y-1.5">
                            <input
                              type="url"
                              value={editVideoUrlDraft}
                              onChange={(e) => setEditVideoUrlDraft(e.target.value)}
                              placeholder="Candidacy Video URL (YouTube/MP4)..."
                              className="w-full px-2.5 py-1.5 rounded border border-[#C5A059] bg-transparent"
                            />
                            <input
                              type="text"
                              value={editPitchDraft}
                              onChange={(e) => setEditPitchDraft(e.target.value)}
                              placeholder="Update campaign statement (optional)..."
                              className="w-full px-2.5 py-1.5 rounded border border-[var(--ak-border)] bg-transparent"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingVideoCandKey(null)}
                                className="px-2 py-1 rounded border border-[var(--ak-border)] cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleSaveCandidacyVideo(c)}
                                className="ak-gold-btn px-2.5 py-1 rounded font-bold cursor-pointer"
                              >
                                Save Video
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {scopedCandidates.length === 0 && (
                <p className="text-xs opacity-65 sm:col-span-2 md:col-span-3">
                  No candidates registered for {formatPeaceLevel(level)} yet. Click &ldquo;Run for Leader &amp; Video (120 K/yr)&rdquo; above.
                </p>
              )}
            </div>
          </div>

          {/* Separated Section Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {PEACE_SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSectionFilter(sec.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  sectionFilter === sec.id ? 'ak-gold-btn' : 'border border-[var(--ak-border)] hover:border-[#C5A059]'
                }`}
              >
                {sec.label}
              </button>
            ))}
            {sectionFilter === 'Department' && (
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value as typeof deptFilter)}
                className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-[var(--ak-surface)] text-xs"
              >
                <option value="All">All Departments</option>
                <option value="Govern">Govern</option>
                <option value="Educate">Educate</option>
                <option value="Work">Work</option>
                <option value="Social">Social</option>
              </select>
            )}
          </div>

          {level === 'Family' && (
            <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#C5A059]" /> Family Active / Inactive Majority Membership ({viewFamily})
                </h2>
                <span className="text-xs opacity-70">Majority of active members approves joins/removals</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(familyVotes).map(([member, active]) => (
                  <button
                    key={member}
                    type="button"
                    onClick={() => setFamilyVotes((prev) => ({ ...prev, [member]: !prev[member] }))}
                    className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] text-xs flex items-center gap-2 cursor-pointer"
                  >
                    <span>{member}</span>
                    <strong className={active ? 'text-emerald-600' : 'text-amber-600'}>{active ? 'Active' : 'Inactive'}</strong>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 text-xs pt-2 border-t border-[var(--ak-border)]">
                <input
                  type="text"
                  value={familyPendingName}
                  onChange={(e) => setFamilyPendingName(e.target.value)}
                  placeholder="Propose member name & UIN..."
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!familyPendingName.trim()) return;
                    setFamilyRequests((prev) => [...prev, { id: `freq-${Date.now()}`, name: familyPendingName.trim(), action: 'Join', votesFor: [currentUser.uid] }]);
                    setFamilyPendingName('');
                  }}
                  className="ak-gold-btn px-3 py-1.5 rounded-lg cursor-pointer"
                >
                  Request Join
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!familyPendingName.trim()) return;
                    setFamilyRequests((prev) => [...prev, { id: `freq-${Date.now()}`, name: familyPendingName.trim(), action: 'Remove', votesFor: [currentUser.uid] }]);
                    setFamilyPendingName('');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-red-400 text-red-500 cursor-pointer"
                >
                  Request Removal
                </button>
              </div>
              {familyRequests.map((fr) => {
                const activeCount = Object.values(familyVotes).filter(Boolean).length;
                const majorityReached = fr.votesFor.length > activeCount / 2;
                return (
                  <div key={fr.id} className="p-2.5 rounded-lg ak-gold-container-soft flex items-center justify-between text-xs">
                    <span>
                      <strong>{fr.action}:</strong> {fr.name} ({fr.votesFor.length}/{activeCount} active votes)
                    </span>
                    {majorityReached ? (
                      <button
                        type="button"
                        onClick={() => {
                          setFamilyVotes((prev) => {
                            const copy = { ...prev };
                            if (fr.action === 'Join') copy[fr.name] = true;
                            else delete copy[fr.name];
                            return copy;
                          });
                          setFamilyRequests((prev) => prev.filter((x) => x.id !== fr.id));
                          showToast(`Family majority approved ${fr.action} for ${fr.name}.`, 'success');
                        }}
                        className="ak-gold-btn px-2.5 py-1 rounded cursor-pointer"
                      >
                        Finalize Majority {fr.action}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setFamilyRequests((prev) =>
                            prev.map((x) =>
                              x.id === fr.id && !x.votesFor.includes(currentUser.uid)
                                ? { ...x, votesFor: [...x.votesFor, currentUser.uid] }
                                : x
                            )
                          )
                        }
                        className="px-2.5 py-1 rounded border border-[#C5A059] cursor-pointer"
                      >
                        Vote Approve
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

      {/* Leader Post / Open Advice Create Form */}
      {showCreate && (
        <form onSubmit={handleCreateRecord} className="ak-gold-container rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-lg">
              {authorizedPoster.canPost
                ? `Publish Leader Post in ${formatPeaceLevel(level)} Peace`
                : `Give Advice to ${formatPeaceLevel(level)} Group`}
            </h2>
            <span className="text-xs font-semibold px-2.5 py-1 rounded bg-white/80 text-[#1A1610]">
              {authorizedPoster.canPost
                ? `Posting as ${authorizedPoster.matchedRoleLabel}`
                : 'Open Advice — Enters Advice Book when majority agree'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="font-semibold block mb-1">Peace Section</label>
              {authorizedPoster.canPost ? (
                <select
                  value={newSection}
                  onChange={(e) => setNewSection(e.target.value as PeaceSectionType)}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                >
                  <option value="MajorityLaw">Majority Law</option>
                  <option value="SovereignLaw">Sovereign Law</option>
                  <option value="Court">Peace Court Case</option>
                  <option value="Command">Command</option>
                  <option value="ForcesFund">Forces Fund</option>
                  <option value="Department">Department Policy</option>
                  <option value="Entity">Entity Registration</option>
                  <option value="Advice">Advice Book (Open to Everyone)</option>
                </select>
              ) : (
                <div className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-semibold">
                  Advice Book (Open to Everyone)
                </div>
              )}
            </div>
            {authorizedPoster.canPost && newSection === 'Department' && (
              <div>
                <label className="font-semibold block mb-1">Department</label>
                <select
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value as typeof newDept)}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                >
                  <option value="Govern">Govern</option>
                  <option value="Educate">Educate</option>
                  <option value="Work">Work</option>
                  <option value="Social">Social</option>
                </select>
              </div>
            )}
            <div className={newSection === 'Department' ? '' : 'sm:col-span-2'}>
              <label className="font-semibold block mb-1">Proposal / Command / Advice Title</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold">Step-by-Step Content</p>
            {newSteps.map((st, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <input
                  type="text"
                  placeholder={`Step ${idx + 1} title`}
                  value={st.title}
                  onChange={(e) =>
                    setNewSteps((prev) => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                  }
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
                <input
                  type="text"
                  placeholder="Detailed step explanation"
                  value={st.text}
                  onChange={(e) =>
                    setNewSteps((prev) => prev.map((x, i) => (i === idx ? { ...x, text: e.target.value } : x)))
                  }
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => setNewSteps((prev) => [...prev, { title: '', text: '' }])}
              className="text-xs underline cursor-pointer"
            >
              + Add another step
            </button>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold">Attach Video Frame, Image Link, Document Link & Web Link (Optional)</p>
            <MediaAttachmentFields includeText textPlaceholder="Additional overview text..." value={newRecordMedia} onChange={setNewRecordMedia} />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">Tag Level Members (Multi-Select)</label>
            <div className="flex flex-wrap gap-2">
              {users.map((u) => {
                const picked = taggedUinList.includes(u.uin);
                return (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() =>
                      setTaggedUinList((prev) => (picked ? prev.filter((x) => x !== u.uin) : [...prev, u.uin]))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs border cursor-pointer ${
                      picked ? 'ak-gold-btn' : 'bg-white text-[#1A1610] border-[#C5A059]'
                    }`}
                  >
                    {u.displayName} ({u.uin})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer">
              {authorizedPoster.canPost && newSection !== 'Advice' ? 'Publish to The Peace' : 'Submit Advice'}
            </button>
          </div>
        </form>
      )}

      {/* Forces of The Peace Panel (shown when Forces section is selected) */}
      {sectionFilter === 'Forces' && (
        <div className="space-y-5">
          {/* Application + Profile Resume Preview */}
          <form onSubmit={handleApplyForce} className="ak-gold-container rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-cinzel font-bold text-xl flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[#9C7A35]" /> Join Forces of The Peace
                </h2>
                <p className="text-xs opacity-80">
                  Apply as a Guard, Lawyer, or Judge across any of the 5 added area scopes using your Profile Resume.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openProfileModal(currentUser.uid)}
                className="px-3 py-1.5 rounded-lg border border-[#9C7A35] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-black/5"
              >
                <FileText className="w-3.5 h-3.5" /> Edit My Profile Resume
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold">Force Role</span>
                <select
                  value={forceRole}
                  onChange={(e) => setForceRole(e.target.value as PeaceForceRole)}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                >
                  <option value="Guard">Guard (Safety & Peacekeeping)</option>
                  <option value="Lawyer">Lawyer (Advocacy & Mediation)</option>
                  <option value="Judge">Judge (Public & Court Rulings)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold">5 Area Scope</span>
                <select
                  value={forceLevel}
                  onChange={(e) => setForceLevel(e.target.value as PeaceLevel)}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                >
                  <option value="Global">Global</option>
                  <option value="National">Country (National)</option>
                  <option value="City">City</option>
                  <option value="District">District</option>
                  <option value="Family">Family</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold">Added Area Name</span>
                <input
                  type="text"
                  required
                  value={forceAreaLabel}
                  onChange={(e) => setForceAreaLabel(e.target.value)}
                  placeholder="Enter country, city, district, family, or Global..."
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold">Service Statement & Readiness</span>
                <textarea
                  rows={3}
                  value={forceStatement}
                  onChange={(e) => setForceStatement(e.target.value)}
                  placeholder={`Explain your readiness to serve as ${forceRole} in ${forceAreaLabel || forceLevel}...`}
                  className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
              </label>

              {/* Live Profile Resume Preview */}
              <div className="bg-white/80 text-[#1A1610] rounded-xl p-3 border border-[#C5A059]/60 space-y-1.5">
                <div className="font-bold flex items-center justify-between">
                  <span>Attached Profile Resume Preview</span>
                  <span className="font-mono-num text-[11px] opacity-75">
                    {currentUser.resume?.experiences.length || 0} Exp · {currentUser.resume?.education.length || 0} Edu · {currentUser.resume?.skills.length || 0} Skills
                  </span>
                </div>
                <div className="text-[11px]">
                  <strong>Contact:</strong> {currentUser.resume?.contact || currentUser.publicContact || 'Not set'} ·{' '}
                  <strong>Address:</strong> {currentUser.resume?.address || `${currentUser.district}, ${currentUser.city}`}
                </div>
                <p className="text-[11px] line-clamp-2 opacity-85">
                  {currentUser.resume?.summary || currentUser.resumeSummary || 'Add details in Edit My Profile Resume so Area Leaders can verify your qualifications.'}
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg text-xs font-bold cursor-pointer">
                Submit {forceRole} Application (with Resume)
              </button>
            </div>
          </form>

          {/* Applications & Member Roster for Active Scope */}
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-base">
                  Forces Roster & Applications ({level})
                </h3>
                <p className="text-xs opacity-70">
                  {electedLeader
                    ? `Current Elected ${level} Leader: ${electedLeader.name} (${electedLeader.uin})`
                    : `No elected ${level} Leader yet — Primary Admin can act until citizens elect a leader.`}
                </p>
              </div>
              <span className="font-mono-num text-xs opacity-75">
                {peaceForces.filter((f) => f.level === level && f.status === 'Approved').length} Approved in {level}
              </span>
            </div>

            <div className="space-y-3">
              {peaceForces
                .filter((f) => f.level === level)
                .map((member) => {
                  const liveApplicant = users.find((u) => u.uid === member.uid);
                  const attachedResume = liveApplicant?.resume || member.resumeSnapshot;
                  const resumeExpanded = Boolean(expandedResumeIds[member.id]);
                  const memberLeader = getLeaderForLevel(member.level);
                  const canLeaderReview =
                    memberLeader?.uid === currentUser.uid || (isAdminUser && !memberLeader);
                  return (
                    <div key={member.id} className="p-4 rounded-xl border border-[var(--ak-border)] space-y-3 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 font-bold text-sm">
                            <span className="text-[#C5A059] uppercase tracking-wider text-xs">{member.role}</span>
                            <span>·</span>
                            <span>{member.level}: {member.areaLabel}</span>
                            <span>·</span>
                            <span
                              className={
                                member.status === 'Approved'
                                  ? 'text-emerald-600'
                                  : member.status === 'Rejected'
                                    ? 'text-red-500'
                                    : 'text-amber-600'
                              }
                            >
                              {member.status}
                            </span>
                          </div>
                          <UserBadge uid={member.uid} name={member.name} uin={member.uin} avatarUrl={member.avatarUrl} compact />
                          <p className="text-sm opacity-90 pt-1">{member.statement}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedResumeIds((prev) => ({ ...prev, [member.id]: !resumeExpanded }))
                            }
                            className="px-3 py-1.5 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Briefcase className="w-3.5 h-3.5" /> {resumeExpanded ? 'Hide Resume' : 'Inspect Resume'}
                          </button>
                          {canLeaderReview && member.uid !== currentUser.uid && member.status !== 'Approved' && (
                            <button
                              type="button"
                              onClick={() => void handleReviewForce(member, 'Approved')}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                            </button>
                          )}
                          {canLeaderReview && member.uid !== currentUser.uid && member.status === 'Pending' && (
                            <button
                              type="button"
                              onClick={() => void handleReviewForce(member, 'Rejected')}
                              className="px-3 py-1.5 rounded-lg border border-red-500 text-red-500 font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                          )}
                        </div>
                      </div>

                      {resumeExpanded && attachedResume && (
                        <div className="p-3.5 rounded-lg border border-[var(--ak-border)] space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <span className="opacity-65 block">Contact</span>
                              <strong>{attachedResume.contact || 'Not listed'}</strong>
                            </div>
                            <div>
                              <span className="opacity-65 block">Address</span>
                              <strong>{attachedResume.address || 'Not listed'}</strong>
                            </div>
                          </div>
                          {attachedResume.summary && <p className="opacity-90">{attachedResume.summary}</p>}
                          {attachedResume.targetedJobs.length > 0 && (
                            <div>
                              <div className="font-bold opacity-75 mb-1">Targeted Jobs</div>
                              <div className="space-y-1">
                                {attachedResume.targetedJobs.map((tj) => {
                                  const refUrl = sanitizeHttpUrl(tj.referenceUrl);
                                  return (
                                    <div key={tj.id} className="flex flex-wrap items-center gap-2">
                                      <span className="font-semibold">{tj.title}</span>
                                      {tj.industryOrScope && <span className="opacity-70">({tj.industryOrScope})</span>}
                                      {refUrl && (
                                        <a href={refUrl} target="_blank" rel="noopener noreferrer" className="text-[#C5A059] underline inline-flex items-center gap-0.5">
                                          Ref <ExternalLink className="w-3 h-3" />
                                        </a>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                          {attachedResume.experiences.length > 0 && (
                            <div>
                              <div className="font-bold opacity-75 mb-1">Experience</div>
                              <div className="space-y-1">
                                {attachedResume.experiences.map((ex) => {
                                  const refUrl = sanitizeHttpUrl(ex.referenceUrl);
                                  return (
                                    <div key={ex.id} className="flex flex-wrap items-center gap-2">
                                      <span className="font-semibold">{ex.role}</span> at {ex.organization} ({ex.period})
                                      {refUrl && (
                                        <a href={refUrl} target="_blank" rel="noopener noreferrer" className="text-[#C5A059] underline inline-flex items-center gap-0.5">
                                          Ref <ExternalLink className="w-3 h-3" />
                                        </a>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                          {attachedResume.education.length > 0 && (
                            <div>
                              <div className="font-bold opacity-75 mb-1">Education</div>
                              <div className="space-y-1">
                                {attachedResume.education.map((ed) => {
                                  const refUrl = sanitizeHttpUrl(ed.referenceUrl);
                                  return (
                                    <div key={ed.id} className="flex flex-wrap items-center gap-2">
                                      <span className="font-semibold">{ed.degree}</span> — {ed.institution} ({ed.period})
                                      {refUrl && (
                                        <a href={refUrl} target="_blank" rel="noopener noreferrer" className="text-[#C5A059] underline inline-flex items-center gap-0.5">
                                          Ref <ExternalLink className="w-3 h-3" />
                                        </a>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                          {attachedResume.skills.length > 0 && (
                            <div>
                              <div className="font-bold opacity-75 mb-1">Skills</div>
                              <div className="flex flex-wrap gap-2">
                                {attachedResume.skills.map((sk) => {
                                  const refUrl = sanitizeHttpUrl(sk.referenceUrl);
                                  return (
                                    <span key={sk.id} className="px-2 py-0.5 rounded border border-[var(--ak-border)]">
                                      {sk.name} ({sk.level || 'Proficient'})
                                      {refUrl && (
                                        <a href={refUrl} target="_blank" rel="noopener noreferrer" className="ml-1 text-[#C5A059] underline">
                                          Ref
                                        </a>
                                      )}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              {peaceForces.filter((f) => f.level === level).length === 0 && (
                <p className="text-xs opacity-65">No Forces applications in {level} yet. Submit the application form above to join.</p>
              )}
            </div>
          </div>

          {/* Leader Task Assignment & Reporting + Karam Equation Reward */}
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
            <h3 className="font-bold text-base flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#C5A059]" /> Forces Task Assignment, Reports & Karam Rewards ({level})
            </h3>

            {isCurrentScopeLeader && (
              <form onSubmit={handleAssignForceTask} className="ak-gold-container-soft rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <select
                  required
                  value={taskAssigneeId}
                  onChange={(e) => setTaskAssigneeId(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                >
                  <option value="">Select Approved Force Member...</option>
                  {peaceForces
                    .filter((f) => f.status === 'Approved' && f.level === level && f.uid !== currentUser.uid)
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} — {f.role} ({f.areaLabel})
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Task title (e.g., District Patrol / Mediation Audit)..."
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
                <input
                  type="text"
                  value={taskDescription}
                  onChange={(e) => setTaskDescription(e.target.value)}
                  placeholder="Task instructions & expected deliverable..."
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
                <button type="submit" className="ak-gold-btn px-3 py-2 rounded-lg font-bold cursor-pointer">
                  Assign Task
                </button>
              </form>
            )}

            <div className="space-y-3">
              {peaceTasks
                .filter((t) => t.level === level)
                .map((task) => {
                  const isAssignee = task.assigneeUid === currentUser.uid;
                  const canLeaderReward =
                    task.assigneeUid !== currentUser.uid &&
                    (task.leaderUid === currentUser.uid || isAdminUser);
                  const rCfg = rewardDrafts[task.id] || { hours: 2, appreciation: 7, availability: 3 };
                  const previewKaram = Number(
                    ((Math.min(12, Math.max(0.5, rCfg.hours)) * Math.min(10, Math.max(1, rCfg.appreciation))) /
                      Math.min(10, Math.max(1, rCfg.availability))).toFixed(2)
                  );
                  return (
                    <div key={task.id} className="p-4 rounded-xl border border-[var(--ak-border)] space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm">{task.title}</div>
                          <div className="opacity-75">
                            Assigned to <strong>{task.assigneeName}</strong> ({task.role} · {task.areaLabel}) by {task.leaderName}
                          </div>
                        </div>
                        <span
                          className={`font-bold uppercase ${
                            task.status === 'Rewarded'
                              ? 'text-emerald-600'
                              : task.status === 'Reported'
                                ? 'text-[#C5A059]'
                                : 'opacity-75'
                          }`}
                        >
                          {task.status}
                        </span>
                      </div>
                      <p className="opacity-90">{task.description}</p>

                      {task.reportText && (
                        <div className="p-3 rounded-lg border border-[var(--ak-border)] space-y-1.5">
                          <div className="font-semibold text-[#C5A059]">Member Report:</div>
                          <p>{task.reportText}</p>
                          <MediaBlock media={task.reportMedia} compact />
                        </div>
                      )}

                      {task.status === 'Rewarded' && typeof task.rewardKaram === 'number' && (
                        <div className="font-mono-num font-bold text-emerald-600">
                          Rewarded +{task.rewardKaram} Karam ({task.rewardHours}h × {task.rewardAppreciation} ÷ {task.rewardAvailability}) by {task.rewardedByName}
                        </div>
                      )}

                      {/* Assigned Force Member Report Form */}
                      {isAssignee && task.status === 'Assigned' && (
                        <div className="pt-2 border-t border-[var(--ak-border)] space-y-2">
                          <textarea
                            rows={2}
                            value={taskReportDrafts[task.id] || ''}
                            onChange={(e) => setTaskReportDrafts((d) => ({ ...d, [task.id]: e.target.value }))}
                            placeholder="Write your task completion report..."
                            className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                          />
                          <MediaAttachmentFields
                            compact
                            value={taskReportMedia[task.id] || {}}
                            onChange={(m) => setTaskReportMedia((prev) => ({ ...prev, [task.id]: m }))}
                          />
                          <button
                            type="button"
                            onClick={() => void handleSubmitTaskReport(task)}
                            className="ak-gold-btn px-3.5 py-1.5 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" /> Submit Task Report
                          </button>
                        </div>
                      )}

                      {/* Area Leader Karam Equation Reward Controls */}
                      {canLeaderReward && task.status === 'Reported' && (
                        <div className="pt-2 border-t border-[var(--ak-border)] space-y-2">
                          <div className="font-semibold flex items-center gap-1.5">
                            <Coins className="w-3.5 h-3.5 text-[#C5A059]" /> Reward Task via Karam Equation (Hours × Appreciation ÷ Availability)
                          </div>
                          <div className="flex flex-wrap items-end gap-2">
                            <label className="space-y-0.5">
                              <span className="block opacity-70">Hours (0.5–12)</span>
                              <input
                                type="number"
                                min={0.5}
                                max={12}
                                step={0.5}
                                value={rCfg.hours}
                                onChange={(e) =>
                                  setRewardDrafts((d) => ({ ...d, [task.id]: { ...rCfg, hours: Number(e.target.value) } }))
                                }
                                className="w-20 px-2 py-1.5 rounded border border-[var(--ak-border)] bg-transparent font-mono-num"
                              />
                            </label>
                            <label className="space-y-0.5">
                              <span className="block opacity-70">Appreciation (1–10)</span>
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={rCfg.appreciation}
                                onChange={(e) =>
                                  setRewardDrafts((d) => ({ ...d, [task.id]: { ...rCfg, appreciation: Number(e.target.value) } }))
                                }
                                className="w-20 px-2 py-1.5 rounded border border-[var(--ak-border)] bg-transparent font-mono-num"
                              />
                            </label>
                            <label className="space-y-0.5">
                              <span className="block opacity-70">Availability (1–10)</span>
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={rCfg.availability}
                                onChange={(e) =>
                                  setRewardDrafts((d) => ({ ...d, [task.id]: { ...rCfg, availability: Number(e.target.value) } }))
                                }
                                className="w-20 px-2 py-1.5 rounded border border-[var(--ak-border)] bg-transparent font-mono-num"
                              />
                            </label>
                            <div className="font-mono-num font-bold px-2 py-1.5">
                              = {previewKaram} Karam
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleRewardForceTask(task)}
                              className="ak-gold-btn px-3.5 py-1.5 rounded-lg font-bold cursor-pointer"
                            >
                              Reward {previewKaram} Karam
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              {peaceTasks.filter((t) => t.level === level).length === 0 && (
                <p className="text-xs opacity-65">No Forces tasks assigned in {level} yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Records List */}
      {sectionFilter !== 'Forces' && (
      <div className="space-y-4">
        {filteredRecords.map((rec) => {
          const isOwner = rec.ownerUid === currentUser.uid;
          const commentsOpen = Boolean(expandedComments[rec.id]);
          const canVote = canParticipateInSection(rec.sectionType);
          const recCourtBench =
            rec.sectionType === 'Court'
              ? getPeaceCourtBench(levelCandidates, rec.level, {
                  country: rec.country,
                  city: rec.city,
                  district: rec.district,
                  familyGroup: rec.familyGroup,
                })
              : null;
          const myCourtSeat = recCourtBench?.benchMembers.find((m) => m.uid === currentUser.uid) || null;
          const canDeliverCourtJudgment =
            rec.sectionType === 'Court' && Boolean(myCourtSeat || isAdminUser);
          const isHighlighted = highlightedRecordId === rec.id;
          return (
            <div
              key={rec.id}
              data-share-id={rec.id}
              className={`rounded-2xl border bg-[var(--ak-surface)] p-5 space-y-4 ${
                isHighlighted ? 'border-[#C5A059] ring-1 ring-[#C5A059]' : 'border-[var(--ak-border)]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#C5A059]">
                    <Scale className="w-3.5 h-3.5" />
                    <span>{rec.level}</span>
                    <span>·</span>
                    <span>{rec.sectionType}{rec.departmentCategory ? ` (${rec.departmentCategory})` : ''}</span>
                    <span>·</span>
                    <span>{rec.city}, {rec.country}</span>
                    {rec.sectionType === 'Advice' && (() => {
                      const advStatus = getAdviceStatus(rec);
                      return (
                        <span
                          className={`ml-2 inline-flex items-center gap-1 font-semibold ${
                            advStatus === 'Approved'
                              ? 'text-emerald-600'
                              : advStatus === 'Unapproved'
                                ? 'text-red-500'
                                : 'text-amber-600'
                          }`}
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          {advStatus === 'Approved'
                            ? 'In the Advice Book (Majority Agreed)'
                            : advStatus === 'Unapproved'
                              ? 'Unapproved Advice (Vote Agree to Approve)'
                              : 'Pending Majority for Advice Book'}
                        </span>
                      );
                    })()}
                    {rec.escalatedToHigherCourt && (
                      <span className="text-red-500 inline-flex items-center gap-1 ml-2">
                        <AlertTriangle className="w-3.5 h-3.5" /> Escalated to Higher Court
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold">{rec.title}</h3>
                  <p className="text-xs opacity-65">Author Nationality: {rec.ownerNationality}</p>
                </div>

                <ParticipationControls
                  shareSection="peace"
                  shareItemId={rec.id}
                  shareTitle={rec.title}
                  shareSummary={rec.media?.text || `${rec.level} · ${rec.sectionType}`}
                  isOwner={isOwner}
                  isAdmin={isAdminUser}
                  hasChildParticipation={rec.comments.length > 0 || rec.votesFor.length > 1 || rec.votesAgainst.length > 0 || (rec.forcesFundKaram || 0) > 0}
                  editLog={
                    rec.editLog && rec.editLog.length > 0
                      ? rec.editLog
                      : rec.editHistory.map((h) => ({
                          editedAt: h.editedAt,
                          editorName: rec.ownerName,
                          editorUin: rec.ownerUin,
                          summary: h.summary,
                          previousText: h.previousTitle,
                        }))
                  }
                  initialTitle={rec.title}
                  titleLabel="Title"
                  textLabel="Statement & Main Media / Video"
                  initialMedia={rec.media || { text: '' }}
                  initialSteps={rec.steps}
                  initialExtraFields={[
                    {
                      key: 'departmentCategory',
                      label: 'Department Category',
                      type: 'select',
                      value: rec.departmentCategory || 'Govern',
                      options: ['Govern', 'Educate', 'Work', 'Social'].map((d) => ({ value: d, label: d })),
                    },
                    {
                      key: 'taggedMemberUins',
                      label: 'Tagged Member UINs (comma separated)',
                      type: 'text',
                      value: (rec.taggedMemberUins || []).join(', '),
                    },
                  ]}
                  onSaveFullEdit={({ title, media, steps, extraFields, summary }) => {
                    const nextTitle = title || rec.title;
                    const nextDept = String(extraFields?.departmentCategory ?? rec.departmentCategory ?? 'Govern') as PeaceRecord['departmentCategory'];
                    const nextTags = String(extraFields?.taggedMemberUins ?? (rec.taggedMemberUins || []).join(', '))
                      .split(',')
                      .map((u) => u.trim())
                      .filter(Boolean);
                    const nextSteps = steps !== undefined ? steps : rec.steps;
                    const prevSnap = buildSnapshot({
                      title: rec.title,
                      media: rec.media,
                      steps: rec.steps,
                      metadata: {
                        departmentCategory: rec.departmentCategory,
                        taggedMemberUins: (rec.taggedMemberUins || []).join(', '),
                      },
                    });
                    const nextSnap = buildSnapshot({
                      title: nextTitle,
                      media,
                      steps: nextSteps,
                      metadata: {
                        departmentCategory: nextDept,
                        taggedMemberUins: nextTags.join(', '),
                      },
                    });
                    const logEntry = buildEditLogEntry({
                      editorName: currentUser.displayName,
                      editorUin: currentUser.uin,
                      summary,
                      previousSnapshot: prevSnap,
                      nextSnapshot: nextSnap,
                    });
                    const updatedRec: PeaceRecord = {
                      ...rec,
                      title: nextTitle,
                      departmentCategory: nextDept,
                      taggedMemberUins: nextTags.length > 0 ? nextTags : undefined,
                      media,
                      steps: nextSteps,
                      editLog: [...(rec.editLog || []), logEntry],
                      editHistory: [
                        {
                          editedAt: logEntry.editedAt,
                          previousTitle: rec.title,
                          summary: logEntry.summary,
                        },
                        ...rec.editHistory,
                      ],
                    };
                    setPeaceRecords((prev) => prev.map((p) => (p.id === rec.id ? updatedRec : p)));
                    void syncRecordToFirestore('peace_record', updatedRec.id, updatedRec.title, updatedRec, Boolean(updatedRec.isMock), updatedRec.ownerUid);
                    showToast('Updated Peace record (all fields & steps) & saved previous version.', 'success');
                  }}
                  onRestoreVersion={(entry, idx) => {
                    const snap = entry.previousSnapshot;
                    if (!snap) return;
                    const currentSnap = buildSnapshot({
                      title: rec.title,
                      media: rec.media,
                      steps: rec.steps,
                      metadata: {
                        departmentCategory: rec.departmentCategory,
                        taggedMemberUins: (rec.taggedMemberUins || []).join(', '),
                      },
                    });
                    const restoredTags = snap.metadata?.taggedMemberUins
                      ? String(snap.metadata.taggedMemberUins).split(',').map((u) => u.trim()).filter(Boolean)
                      : rec.taggedMemberUins;
                    const logEntry = buildEditLogEntry({
                      editorName: currentUser.displayName,
                      editorUin: currentUser.uin,
                      summary: `Restored version from before edit #${idx + 1}`,
                      previousSnapshot: currentSnap,
                      nextSnapshot: snap,
                    });
                    const restored: PeaceRecord = {
                      ...rec,
                      title: snap.title ?? rec.title,
                      departmentCategory: (snap.metadata?.departmentCategory as PeaceRecord['departmentCategory']) ?? rec.departmentCategory,
                      taggedMemberUins: restoredTags,
                      media: snap.media ?? rec.media,
                      steps: snap.steps ? normalizeRestoredSteps(snap.steps) : rec.steps,
                      editLog: [...(rec.editLog || []), logEntry],
                      editHistory: [
                        {
                          editedAt: logEntry.editedAt,
                          previousTitle: rec.title,
                          summary: logEntry.summary,
                        },
                        ...rec.editHistory,
                      ],
                    };
                    setPeaceRecords((prev) => prev.map((p) => (p.id === rec.id ? restored : p)));
                    void syncRecordToFirestore('peace_record', restored.id, restored.title, restored, Boolean(restored.isMock), restored.ownerUid);
                    showToast('Restored previous Peace record version.', 'success');
                  }}
                  onDelete={() => {
                    setPeaceRecords((prev) => prev.filter((p) => p.id !== rec.id));
                    void deleteRecordFromFirestore('platform_records', rec.id);
                    showToast(`Deleted "${rec.title}".`, 'info');
                  }}
                  onReport={(reason) => submitReport('PeaceRecord', rec.id, rec.title, reason)}
                />
              </div>

              <MediaBlock media={rec.media} />

              {/* Steps */}
              <div className="space-y-2">
                {rec.steps.map((st) => (
                  <div key={st.id} className="ak-gold-container rounded-xl p-3 text-xs sm:text-sm">
                    <p className="font-bold">Step {st.stepNumber}: {st.title}</p>
                    {st.text && <p className="opacity-90 mt-0.5">{st.text}</p>}
                    <MediaBlock media={{ videoUrl: st.videoUrl, imageUrl: st.imageUrl, documentUrl: st.documentUrl, linkUrl: st.linkUrl }} compact />
                  </div>
                ))}
              </div>

              {rec.taggedMemberUins && rec.taggedMemberUins.length > 0 && (
                <p className="text-xs opacity-75 font-mono-num">
                  Tagged Members: {rec.taggedMemberUins.join(', ')}
                </p>
              )}

              {rec.linkedNewsId && (
                <div className="p-3 rounded-xl border border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>
                    <strong className="text-[#C5A059]">Linked News Case:</strong> Escalated from Akrmna News Feed for Court Judgment.
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveSection('news')}
                    className="px-2.5 py-1 rounded border border-[#C5A059] font-semibold cursor-pointer hover:bg-[#C5A059]/10"
                  >
                    Open News Feed
                  </button>
                </div>
              )}

              {/* Court Bench, Rulings & Elected Leader Council Judgment Controls */}
              {rec.sectionType === 'Court' && recCourtBench && (
                <div className="space-y-2.5">
                  <div className="pt-2.5 border-t border-[var(--ak-border)] text-xs space-y-1">
                    <div className="font-semibold text-[#C5A059] flex flex-wrap items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5" />
                      <span>
                        Court Bench · {recCourtBench.areaLabel}
                      </span>
                      <span className="font-normal opacity-75">
                        ({recCourtBench.lowerLevel
                          ? `${formatPeaceLevel(rec.level)} Leader + Elected ${formatPeaceLevel(recCourtBench.lowerLevel)} Leaders from ${recCourtBench.areaLabel}`
                          : `${formatPeaceLevel(rec.level)} Leader`})
                      </span>
                    </div>
                    {recCourtBench.benchMembers.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 opacity-90">
                        {recCourtBench.benchMembers.map((member, idx) => (
                          <React.Fragment key={member.uid}>
                            {idx > 0 && <span aria-hidden="true" className="opacity-40">·</span>}
                            <span className="inline-flex flex-wrap items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openProfileModal(member.uid)}
                                className="font-semibold hover:text-[#C5A059] underline-offset-2 hover:underline cursor-pointer"
                              >
                                {member.name}
                              </button>
                              <span className="font-mono-num opacity-70">({member.uin})</span>
                              <span className="opacity-80">— {member.seatLabels.join(' + ')}</span>
                            </span>
                          </React.Fragment>
                        ))}
                      </div>
                    ) : (
                      <p className="opacity-70">
                        No elected {formatPeaceLevel(rec.level)} or {recCourtBench.lowerLevel ? formatPeaceLevel(recCourtBench.lowerLevel) : ''} leaders in {recCourtBench.areaLabel} yet.
                      </p>
                    )}
                  </div>

                  {rec.courtRulings && rec.courtRulings.length > 0 && (
                    <div className="space-y-2">
                      {rec.courtRulings.map((cr) => (
                        <div key={cr.id} className="p-3 rounded-xl border border-[#C5A059]/60 bg-[#C5A059]/5 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-[#C5A059] inline-flex flex-wrap items-center gap-1">
                              <Gavel className="w-3.5 h-3.5" />
                              <span>
                                Court Ruling · {cr.judgeName} ({cr.judgeUin})
                                {cr.benchSeatLabel ? ` · ${cr.benchSeatLabel}` : ''}
                              </span>
                            </span>
                            <span className="font-mono-num opacity-70">{new Date(cr.createdAt).toLocaleString()}</span>
                          </div>
                          <div className="font-bold text-sm">{cr.verdict}</div>
                          <p className="opacity-90">{cr.reasoning}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {canDeliverCourtJudgment && (
                    <div className="p-3.5 rounded-xl border border-[var(--ak-border)] space-y-2 text-xs">
                      <div className="font-bold flex flex-wrap items-center gap-1.5 text-[#C5A059]">
                        <Gavel className="w-3.5 h-3.5" />
                        <span>
                          Deliver Court Judgment · {myCourtSeat ? myCourtSeat.seatLabels.join(' + ') : 'Platform Admin'}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={courtVerdicts[rec.id] || ''}
                        onChange={(e) => setCourtVerdicts((v) => ({ ...v, [rec.id]: e.target.value }))}
                        placeholder="Court Verdict (e.g., Upheld / Restitution Ordered / Dismissed)..."
                        className="w-full px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={courtReasonings[rec.id] || ''}
                          onChange={(e) => setCourtReasonings((r) => ({ ...r, [rec.id]: e.target.value }))}
                          placeholder="Public judgment reasoning & cited Peace Law..."
                          className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => void handleDeliverCourtJudgment(rec)}
                          className="ak-gold-btn px-3.5 py-1.5 rounded-lg font-bold cursor-pointer"
                        >
                          Publish Court Ruling
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Footer Actions */}
              <div className="pt-3 border-t border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-3">
                <UserBadge uid={rec.ownerUid} name={rec.ownerName} uin={rec.ownerUin} compact />

                <div className="flex flex-wrap items-center gap-2">
                  {(rec.sectionType === 'Command' || rec.sectionType === 'ForcesFund') && (
                    <button
                      type="button"
                      onClick={() => void handleFundForces(rec)}
                      className="px-3 py-1.5 rounded-lg border border-[#C5A059] text-xs font-mono-num flex items-center gap-1.5 cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5 text-[#C5A059]" /> Fund Forces (+25 K · Total {rec.forcesFundKaram || 0} K)
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!canVote}
                    onClick={() => handleVote(rec, true)}
                    className={`px-3 py-1.5 rounded-lg border border-[var(--ak-border)] text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-45 ${
                      rec.votesFor.includes(currentUser.uid) ? 'border-emerald-500 font-bold' : ''
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="font-mono-num">{rec.votesFor.length}</span> Agree
                  </button>

                  <button
                    type="button"
                    disabled={!canVote}
                    onClick={() => handleVote(rec, false)}
                    className={`px-3 py-1.5 rounded-lg border border-[var(--ak-border)] text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-45 ${
                      rec.votesAgainst.includes(currentUser.uid) ? 'border-red-500 font-bold' : ''
                    }`}
                  >
                    <ThumbsDown className="w-3.5 h-3.5 text-red-500" />
                    <span className="font-mono-num">{rec.votesAgainst.length}</span> Disagree
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedComments((prev) => ({ ...prev, [rec.id]: !commentsOpen }))}
                    className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{rec.comments.length} Comments</span>
                    {commentsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Collapsible Comments & Replies */}
              {commentsOpen && (
                <div className="pt-3 border-t border-[var(--ak-border)] space-y-3">
                  {rec.comments.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-black/5 dark:bg-white/5 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <strong>{c.authorName} ({c.authorUin})</strong>
                        <span className="opacity-60 font-mono-num">{new Date(c.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p>{c.text}</p>
                      <MediaBlock media={c.media} compact />
                      <ParticipationControls
                        compact
                        isOwner={c.authorUid === currentUser.uid}
                        isAdmin={isAdminUser}
                        hasChildParticipation={c.replies.length > 0}
                        editLog={c.editLog}
                        initialMedia={{ text: c.text, ...(c.media || {}) }}
                        onSaveEdit={(nextMedia, summary) => {
                          const updatedRec: PeaceRecord = {
                            ...rec,
                            comments: rec.comments.map((cm) =>
                              cm.id !== c.id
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
                          setPeaceRecords((prev) => prev.map((p) => (p.id === rec.id ? updatedRec : p)));
                          void syncRecordToFirestore('peace_record', updatedRec.id, updatedRec.title, updatedRec, Boolean(updatedRec.isMock), updatedRec.ownerUid);
                          showToast('Comment updated & logged.', 'success');
                        }}
                        onDelete={() => {
                          const updatedRec: PeaceRecord = {
                            ...rec,
                            comments: rec.comments.filter((cm) => cm.id !== c.id),
                          };
                          setPeaceRecords((prev) => prev.map((p) => (p.id === rec.id ? updatedRec : p)));
                          void syncRecordToFirestore('peace_record', updatedRec.id, updatedRec.title, updatedRec, Boolean(updatedRec.isMock), updatedRec.ownerUid);
                          showToast('Comment deleted.', 'info');
                        }}
                        onReport={(reason) => submitReport('PeaceComment', `${rec.id}::${c.id}`, c.text || 'Comment', reason)}
                      />

                      {c.replies.map((r) => (
                        <div key={r.id} className="ml-4 p-2.5 rounded-lg border border-[var(--ak-border)] opacity-90 space-y-1">
                          <div>
                            <strong>{r.authorName}:</strong> {r.text}
                          </div>
                          <MediaBlock media={r.media} compact />
                          <ParticipationControls
                            compact
                            isOwner={r.authorUid === currentUser.uid}
                            isAdmin={isAdminUser}
                            hasChildParticipation={false}
                            editLog={r.editLog}
                            initialMedia={{ text: r.text, ...(r.media || {}) }}
                            onSaveEdit={(nextMedia, summary) => {
                              const updatedRec: PeaceRecord = {
                                ...rec,
                                comments: rec.comments.map((cm) =>
                                  cm.id !== c.id
                                    ? cm
                                    : {
                                        ...cm,
                                        replies: cm.replies.map((rp) =>
                                          rp.id !== r.id
                                            ? rp
                                            : {
                                                ...rp,
                                                text: nextMedia.text || rp.text,
                                                media: { ...nextMedia, text: undefined },
                                                editLog: [
                                                  ...(rp.editLog || []),
                                                  {
                                                    editedAt: new Date().toISOString(),
                                                    editorName: currentUser.displayName,
                                                    editorUin: currentUser.uin,
                                                    summary,
                                                    previousText: rp.text,
                                                  },
                                                ],
                                              }
                                        ),
                                      }
                                ),
                              };
                              setPeaceRecords((prev) => prev.map((p) => (p.id === rec.id ? updatedRec : p)));
                              void syncRecordToFirestore('peace_record', updatedRec.id, updatedRec.title, updatedRec, Boolean(updatedRec.isMock), updatedRec.ownerUid);
                              showToast('Reply updated & logged.', 'success');
                            }}
                            onDelete={() => {
                              const updatedRec: PeaceRecord = {
                                ...rec,
                                comments: rec.comments.map((cm) =>
                                  cm.id === c.id
                                    ? { ...cm, replies: cm.replies.filter((rp) => rp.id !== r.id) }
                                    : cm
                                ),
                              };
                              setPeaceRecords((prev) => prev.map((p) => (p.id === rec.id ? updatedRec : p)));
                              void syncRecordToFirestore('peace_record', updatedRec.id, updatedRec.title, updatedRec, Boolean(updatedRec.isMock), updatedRec.ownerUid);
                              showToast('Reply deleted.', 'info');
                            }}
                            onReport={(reason) => submitReport('PeaceReply', `${rec.id}::${c.id}::${r.id}`, r.text || 'Reply', reason)}
                          />
                        </div>
                      ))}

                      <div className="ml-4 pt-1 space-y-1.5">
                        {showReplyMedia[c.id] && (
                          <MediaAttachmentFields
                            compact
                            value={replyMediaInputs[c.id] || {}}
                            onChange={(m) => setReplyMediaInputs((prev) => ({ ...prev, [c.id]: m }))}
                          />
                        )}
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={replyInputs[c.id] || ''}
                            onChange={(e) => setReplyInputs((prev) => ({ ...prev, [c.id]: e.target.value }))}
                            placeholder="Reply to comment..."
                            className="flex-1 px-2.5 py-1 rounded border border-[var(--ak-border)] bg-transparent"
                          />
                          <button
                            type="button"
                            onClick={() => setShowReplyMedia((s) => ({ ...s, [c.id]: !s[c.id] }))}
                            className="px-2 py-1 rounded border border-[var(--ak-border)] text-[11px] cursor-pointer"
                          >
                            + Media
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddReply(rec.id, c.id)}
                            className="px-2.5 py-1 rounded border border-[#C5A059] cursor-pointer font-semibold"
                          >
                            Reply
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="space-y-1.5">
                    {showCommentMedia[rec.id] && (
                      <MediaAttachmentFields
                        compact
                        value={commentMediaInputs[rec.id] || {}}
                        onChange={(m) => setCommentMediaInputs((prev) => ({ ...prev, [rec.id]: m }))}
                      />
                    )}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={commentInputs[rec.id] || ''}
                        onChange={(e) => setCommentInputs((prev) => ({ ...prev, [rec.id]: e.target.value }))}
                    placeholder="Add constructive member comment on this leader post..."
                    className="flex-1 px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCommentMedia((s) => ({ ...s, [rec.id]: !s[rec.id] }))}
                    className="px-2.5 py-2 rounded-lg border border-[var(--ak-border)] text-xs cursor-pointer"
                  >
                    + Media
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddComment(rec.id)}
                    className="ak-gold-btn px-3 py-2 rounded-lg text-xs cursor-pointer"
                  >
                    Post
                  </button>
                </div>
              </div>
            </div>
              )}
            </div>
          );
        })}
        {filteredRecords.length === 0 && (
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-8 text-center text-sm opacity-70">
            No posts in {formatPeaceLevel(level)} match this filter yet.
            {authorizedPoster.canPost
              ? ' Use "Submit Leader Post" above to publish.'
              : ' Anyone can use "Give Advice to This Group" above to contribute advice; only authorized leaders can publish laws or commands.'}
          </div>
        )}
      </div>
      )}
      </>
      )}

      {/* Public Platform Decision Ledger (visible to everyone, downloadable as Google Sheet CSV) */}
      <div className="pt-4">
        <DecisionLedgerPanel
          scope="platform"
          canDecide={isAdminUser}
          canParticipate={true}
          decisionMakerLabel="Admin"
          participantLabel="Users"
          title="Public Platform Decision Ledger (Google Sheet)"
        />
      </div>

      {/* Peace Guide Modal */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain" onClick={() => setShowGuideModal(false)}>
          <div className="ak-gold-container rounded-2xl w-full max-w-xl p-4 sm:p-6 space-y-4 my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[88dvh] overflow-y-auto overflow-x-hidden min-w-0" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-cinzel font-bold text-2xl">The Peace — Participation Guide</h2>
            <ol className="list-decimal pl-5 space-y-2 text-sm">
              <li><strong>5 Hierarchical Scopes:</strong> Participate in Family, District, City, National, and Global governance levels.</li>
              <li><strong>Residency &amp; Open Advice:</strong> Voting and leadership candidacies (120 Karam/year) require residency in the target area and verified nationality; anyone can give Advice to any group regardless of leadership or residency. Majority agreement places it in the Advice Book, while majority rejection moves it to Unapproved Advice where people can still vote Agree to approve it.</li>
              <li><strong>Group Courts &amp; Higher Court Escalation:</strong> Each group&apos;s Court is formed by its elected Group Leader together with the elected Leaders of the immediate lower groups strictly within that related area (e.g., a City Court includes the City Leader + elected District Leaders in that city; a District Court includes the District Leader + elected Family/House Leaders in that district). Rejected Commands escalate to the higher Court council.</li>
              <li><strong>Departments & Entities:</strong> Govern, Educate, Work, and Social departments coordinate Associations pinned as live Entities on the Front Map.</li>
            </ol>
            <div className="flex justify-end">
              <button type="button" onClick={() => setShowGuideModal(false)} className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer">
                Close Guide
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
