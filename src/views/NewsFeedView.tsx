import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  AtSign,
  BookOpen,
  CheckCircle2,
  Coins,
  ExternalLink,
  Eye,
  Flame,
  Gavel,
  MapPin as MapPinIcon,
  MessageSquare,
  Newspaper,
  Plus,
  Scale,
  Send,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { SectionGuideButton } from '../components/SectionGuideButton';
import { ECONOMIC_CATEGORIES_22 } from '../data/seedData';
import { UserBadge } from '../components/UserBadge';
import { MediaAttachmentFields, MediaBlock, sanitizeHttpUrl } from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';
import { buildEditLogEntry, buildSnapshot } from '../lib/editHistory';
import type {
  AreaScope,
  MediaAttachment,
  NewsComment,
  NewsJudicialRuling,
  NewsLawReference,
  NewsLawSource,
  NewsPost,
  NewsReply,
  PeaceLevel,
  PeaceRecord,
} from '../types/akrmna';

type FeedRankTab = 'new' | 'popular';

const LAW_SOURCES: NewsLawSource[] = [
  'Akrmna.com',
  'Peace Majority Law',
  'Peace Sovereign Law',
  'Other Law Source',
];

export const NewsFeedView: React.FC = () => {
  const {
    currentUser,
    isAdminUser,
    requireAuth,
    adminConfig,
    users,
    newsPosts,
    setNewsPosts,
    newsFocusId,
    setNewsFocusId,
    setMapPins,
    addOrUpdateMapPin,
    respondToEmergencyPin,
    getEmergencyResponderEligibility,
    peaceForces,
    peaceRecords,
    setPeaceRecords,
    payKaram,
    openPeaceSection,
    syncRecordToFirestore,
    deleteRecordFromFirestore,
    notifyTaggedUsers,
    submitReport,
    openProfileModal,
    setActiveSection,
    globalSearch,
    showToast,
  } = useAkrmna();

  const [rankTab, setRankTab] = useState<FeedRankTab>('new');
  const [typeFilter, setTypeFilter] = useState<'all' | 'news' | 'emergency'>('all');
  const [personFilterUid, setPersonFilterUid] = useState<string>('all');
  const [highlightedNewsId, setHighlightedNewsId] = useState<string | null>(null);

  useEffect(() => {
    if (!newsFocusId) return;
    setTypeFilter('all');
    setPersonFilterUid('all');
    setHighlightedNewsId(newsFocusId);
    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`news-card-${newsFocusId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setNewsFocusId(null);
    }, 90);
    const highlightTimer = window.setTimeout(() => {
      setHighlightedNewsId((prev) => (prev === newsFocusId ? null : prev));
    }, 4500);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(highlightTimer);
    };
  }, [newsFocusId, setNewsFocusId]);

  // Create news form
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [category, setCategory] = useState(ECONOMIC_CATEGORIES_22[6].name);
  const [scope, setScope] = useState<AreaScope>('City');
  const [isEmergency, setIsEmergency] = useState(false);
  const [pinToMap, setPinToMap] = useState(true);
  const [createMedia, setCreateMedia] = useState<MediaAttachment>({});
  const [createWitnessUids, setCreateWitnessUids] = useState<string[]>([]);
  const [createResponsibleUid, setCreateResponsibleUid] = useState('');
  const [createDonationGoal, setCreateDonationGoal] = useState<string>('');
  const [createLawRefs, setCreateLawRefs] = useState<NewsLawReference[]>([]);
  const [createLawSource, setCreateLawSource] = useState<NewsLawSource>('Akrmna.com');
  const [createLawTitle, setCreateLawTitle] = useState('');
  const [createLawUrl, setCreateLawUrl] = useState('');
  const [createLawRecordId, setCreateLawRecordId] = useState('');

  // Per-post interactive drawers: Donations, Law References, Court/Judge Escalation & Rulings
  const [donateOpen, setDonateOpen] = useState<Record<string, boolean>>({});
  const [donateAmounts, setDonateAmounts] = useState<Record<string, number>>({});
  const [donateNotes, setDonateNotes] = useState<Record<string, string>>({});
  const [lawDrawerOpen, setLawDrawerOpen] = useState<Record<string, boolean>>({});
  const [postLawSource, setPostLawSource] = useState<Record<string, NewsLawSource>>({});
  const [postLawTitle, setPostLawTitle] = useState<Record<string, string>>({});
  const [postLawUrl, setPostLawUrl] = useState<Record<string, string>>({});
  const [postLawRecordId, setPostLawRecordId] = useState<Record<string, string>>({});
  const [escalateDrawerOpen, setEscalateDrawerOpen] = useState<Record<string, boolean>>({});
  const [escalateMode, setEscalateMode] = useState<Record<string, 'assigned_judge' | 'court'>>({});
  const [escalateJudgeId, setEscalateJudgeId] = useState<Record<string, string>>({});
  const [escalateCourtLevel, setEscalateCourtLevel] = useState<Record<string, PeaceLevel>>({});
  const [escalateReason, setEscalateReason] = useState<Record<string, string>>({});
  const [judgeVerdicts, setJudgeVerdicts] = useState<Record<string, string>>({});
  const [judgeReasonings, setJudgeReasonings] = useState<Record<string, string>>({});

  // Comment & reply state
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [commentMedia, setCommentMedia] = useState<Record<string, MediaAttachment>>({});
  const [showCommentMedia, setShowCommentMedia] = useState<Record<string, boolean>>({});
  const [commentTaggedUids, setCommentTaggedUids] = useState<Record<string, string[]>>({});
  const [commentUidInput, setCommentUidInput] = useState<Record<string, string>>({});

  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});
  const [replyMedia, setReplyMedia] = useState<Record<string, MediaAttachment>>({});
  const [showReplyMedia, setShowReplyMedia] = useState<Record<string, boolean>>({});
  const [replyTaggedUids, setReplyTaggedUids] = useState<Record<string, string[]>>({});
  const [replyUidInput, setReplyUidInput] = useState<Record<string, string>>({});
  const [openReplies, setOpenReplies] = useState<Record<string, boolean>>({});

  const extractMentions = (rawText: string, explicitUids: string[]): string[] => {
    const found = new Set<string>(explicitUids);
    const regex = /@([A-Za-z0-9_-]+)/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(rawText)) !== null) {
      const token = m[1].toLowerCase();
      const matched = users.find(
        (u) => u.uid.toLowerCase() === token || u.uin.toLowerCase() === token
      );
      if (matched) found.add(matched.uid);
    }
    return Array.from(found);
  };

  const getPopularityScore = (post: NewsPost) => {
    const replyCount = post.comments.reduce((acc, c) => acc + c.replies.length, 0);
    const commentLikes = post.comments.reduce(
      (acc, c) =>
        acc +
        c.likes.length +
        c.replies.reduce((rAcc, r) => rAcc + r.likes.length, 0),
      0
    );
    return (
      post.votesFor.length * 2 -
      post.votesAgainst.length +
      post.comments.length * 2 +
      replyCount +
      commentLikes
    );
  };

  // Ranked News Posts
  const rankedPosts = useMemo(() => {
    const filtered = newsPosts.filter((p) => {
      if (typeFilter === 'news' && p.isEmergency) return false;
      if (typeFilter === 'emergency' && !p.isEmergency) return false;
      if (personFilterUid !== 'all' && p.ownerUid !== personFilterUid) return false;
      if (globalSearch.trim()) {
        const q = globalSearch.toLowerCase();
        const hay = `${p.title} ${p.text} ${p.category} ${p.ownerName} ${p.ownerUin} ${p.city} ${p.country}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (rankTab === 'new') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      const diff = getPopularityScore(b) - getPopularityScore(a);
      if (diff !== 0) return diff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [newsPosts, typeFilter, personFilterUid, globalSearch, rankTab]);

  // Ranked Comments Spotlight across feed
  const rankedCommentsSpotlight = useMemo(() => {
    const all = newsPosts.flatMap((post) =>
      post.comments.map((c) => ({ post, comment: c }))
    );
    return all.sort((a, b) => {
      if (rankTab === 'new') {
        return (
          new Date(b.comment.createdAt).getTime() -
          new Date(a.comment.createdAt).getTime()
        );
      }
      const scoreA = a.comment.likes.length - a.comment.dislikes.length;
      const scoreB = b.comment.likes.length - b.comment.dislikes.length;
      if (scoreB !== scoreA) return scoreB - scoreA;
      if (b.comment.likes.length !== a.comment.likes.length) {
        return b.comment.likes.length - a.comment.likes.length;
      }
      return (
        new Date(b.comment.createdAt).getTime() -
        new Date(a.comment.createdAt).getTime()
      );
    });
  }, [newsPosts, rankTab]);

  // Ranked People:
  // New tab -> person who has the most recent participation in his content
  // Popular tab -> person who has the most participation in his content
  const rankedPeople = useMemo(() => {
    const stats = new Map<
      string,
      {
        uid: string;
        uin: string;
        name: string;
        avatar?: string;
        postsCount: number;
        totalParticipation: number;
        latestParticipationMs: number;
      }
    >();

    for (const p of newsPosts) {
      const existing = stats.get(p.ownerUid) || {
        uid: p.ownerUid,
        uin: p.ownerUin,
        name: p.ownerName,
        avatar: p.ownerAvatar,
        postsCount: 0,
        totalParticipation: 0,
        latestParticipationMs: new Date(p.createdAt).getTime(),
      };

      const votesCount =
        p.votesFor.filter((u) => u !== p.ownerUid).length +
        p.votesAgainst.filter((u) => u !== p.ownerUid).length;
      const repliesCount = p.comments.reduce((acc, c) => acc + c.replies.length, 0);
      const commentLikes = p.comments.reduce(
        (acc, c) =>
          acc +
          c.likes.length +
          c.replies.reduce((rAcc, r) => rAcc + r.likes.length, 0),
        0
      );

      let latestMs = existing.latestParticipationMs;
      const postTime = new Date(p.createdAt).getTime();
      if (postTime > latestMs) latestMs = postTime;
      for (const c of p.comments) {
        const cMs = new Date(c.createdAt).getTime();
        if (cMs > latestMs) latestMs = cMs;
        for (const r of c.replies) {
          const rMs = new Date(r.createdAt).getTime();
          if (rMs > latestMs) latestMs = rMs;
        }
      }

      existing.postsCount += 1;
      existing.totalParticipation +=
        votesCount + p.comments.length + repliesCount + commentLikes;
      existing.latestParticipationMs = latestMs;
      stats.set(p.ownerUid, existing);
    }

    return Array.from(stats.values()).sort((a, b) => {
      if (rankTab === 'new') {
        return b.latestParticipationMs - a.latestParticipationMs;
      }
      if (b.totalParticipation !== a.totalParticipation) {
        return b.totalParticipation - a.totalParticipation;
      }
      return b.latestParticipationMs - a.latestParticipationMs;
    });
  }, [newsPosts, rankTab]);

  const approvedJudges = useMemo(
    () => peaceForces.filter((f) => f.role === 'Judge' && f.status === 'Approved'),
    [peaceForces]
  );

  const lawRecordsBySource = useMemo(
    () => ({
      majority: peaceRecords.filter((r) => r.sectionType === 'MajorityLaw'),
      sovereign: peaceRecords.filter((r) => r.sectionType === 'SovereignLaw'),
    }),
    [peaceRecords]
  );

  const buildLawRefEntry = (
    source: NewsLawSource,
    rawTitle: string,
    rawUrl: string,
    peaceRecId: string
  ): NewsLawReference | null => {
    const matchedRec = peaceRecId ? peaceRecords.find((r) => r.id === peaceRecId) : undefined;
    const isAkrmnaSource = source === 'Akrmna.com' || source === 'Akrmna.org';
    const resolvedTitle = rawTitle.trim() || matchedRec?.title || (isAkrmnaSource ? 'Akrmna Charter / Law Reference' : '');
    if (!resolvedTitle) return null;
    const defaultAkrmnaUrl = isAkrmnaSource && !rawUrl.trim() ? 'https://akrmna.com' : undefined;
    const safeUrl = sanitizeHttpUrl(rawUrl.trim()) || defaultAkrmnaUrl;
    return {
      id: `law-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      source,
      title: resolvedTitle,
      url: safeUrl,
      peaceRecordId: matchedRec?.id,
      peaceLevel: matchedRec?.level,
      addedByUid: currentUser.uid,
      addedByUin: currentUser.uin,
      addedByName: currentUser.displayName,
      createdAt: new Date().toISOString(),
    };
  };

  const handleCreateNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('publish news or emergency reports')) return;
    if (!title.trim() && !text.trim()) return;
    const nowIso = new Date().toISOString();
    const newsId = `news-${Date.now()}`;
    const pinId = pinToMap ? `pin-${newsId}` : undefined;
    const lat = 21.585 + (Math.random() - 0.5) * 0.06;
    const lng = 39.185 + (Math.random() - 0.5) * 0.06;
    const hasMedia = Boolean(
      createMedia.videoUrl ||
        createMedia.imageUrl ||
        createMedia.documentUrl ||
        createMedia.linkUrl
    );
    const fullMedia: MediaAttachment | undefined = hasMedia
      ? { ...createMedia, text: text.trim() || undefined }
      : undefined;

    const responsibleUser = createResponsibleUid
      ? users.find((u) => u.uid === createResponsibleUid)
      : undefined;
    const parsedGoal = Number(createDonationGoal);

    const created: NewsPost = {
      id: newsId,
      ownerUid: currentUser.uid,
      ownerUin: currentUser.uin,
      ownerName: currentUser.displayName,
      ownerAvatar: currentUser.avatarUrl,
      title: title.trim() || 'Community News Update',
      text: text.trim(),
      category,
      scope,
      country: currentUser.country,
      city: currentUser.city,
      district: currentUser.district,
      lat,
      lng,
      isEmergency,
      emergencyStatus: isEmergency ? 'active' : undefined,
      media: fullMedia,
      editLog: [],
      votesFor: [currentUser.uid],
      votesAgainst: [],
      comments: [],
      pinId,
      witnessUids: createWitnessUids.length > 0 ? createWitnessUids : undefined,
      responsibleUid: responsibleUser?.uid,
      responsibleUin: responsibleUser?.uin,
      responsibleName: responsibleUser?.displayName,
      donationGoalKaram: parsedGoal > 0 ? parsedGoal : undefined,
      donationsTotalKaram: 0,
      donations: [],
      lawReferences: createLawRefs.length > 0 ? createLawRefs : undefined,
      createdAt: nowIso,
      isMock: false,
    };

    setNewsPosts((prev) => [created, ...prev]);
    try {
      await syncRecordToFirestore('news_post', created.id, created.title, created, false, currentUser.uid);
    } catch {
      return;
    }

    const toNotify = Array.from(
      new Set([
        ...createWitnessUids,
        ...(responsibleUser ? [responsibleUser.uid] : []),
      ].filter((u) => u !== currentUser.uid))
    );
    if (toNotify.length > 0) {
      notifyTaggedUsers(
        toNotify,
        `Tagged in News: ${created.title}`,
        `${currentUser.displayName} listed you as a witness or responsible party.`
      );
    }

    if (pinToMap && pinId) {
      await addOrUpdateMapPin({
        id: pinId,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        ownerAvatar: currentUser.avatarUrl,
        kind: isEmergency ? 'emergency' : 'news',
        category: isEmergency ? 'Safety' : category,
        title: created.title,
        description: created.text,
        lat,
        lng,
        scope,
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        media: fullMedia || { text: created.text },
        editLog: [],
        emergencyStatus: isEmergency ? 'active' : undefined,
        expiresAt: new Date(Date.now() + 365 * 86400000).toISOString(),
        createdAt: nowIso,
        linkedEntityId: newsId,
        isMock: false,
      });
    }

    setTitle('');
    setText('');
    setIsEmergency(false);
    setCreateMedia({});
    setCreateWitnessUids([]);
    setCreateResponsibleUid('');
    setCreateDonationGoal('');
    setCreateLawRefs([]);
    setCreateLawTitle('');
    setCreateLawUrl('');
    setCreateLawRecordId('');
    setShowCreate(false);
    showToast(
      pinToMap
        ? `Published "${created.title}" & pinned to Map.`
        : `Published "${created.title}" to News Feed.`,
      'success'
    );
  };

  const handleDonateToNews = async (post: NewsPost) => {
    if (!requireAuth('donate Karam to a news post')) return;
    const amount = Number(donateAmounts[post.id] || 5);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('Enter a positive Karam donation amount.', 'error');
      return;
    }
    const ok = await payKaram({
      toUin: post.ownerUin,
      toName: post.ownerName,
      amountKaram: amount,
      type: 'NewsDonation',
      description: `Optional Karam donation on News: ${post.title}`,
      scope: post.scope,
    });
    if (!ok) return;
    const entry = {
      id: `ndon-${Date.now()}`,
      donorUid: currentUser.uid,
      donorUin: currentUser.uin,
      donorName: currentUser.displayName,
      amountKaram: amount,
      note: (donateNotes[post.id] || '').trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    setNewsPosts((prev) =>
      prev.map((p) => {
        if (p.id !== post.id) return p;
        const updated: NewsPost = {
          ...p,
          donationsTotalKaram: Number(((p.donationsTotalKaram || 0) + amount).toFixed(2)),
          donations: [entry, ...(p.donations || [])],
        };
        void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );
    setDonateNotes((n) => ({ ...n, [post.id]: '' }));
    setDonateOpen((d) => ({ ...d, [post.id]: false }));
  };

  const handleAttachLawToPost = (post: NewsPost) => {
    if (!requireAuth('attach a law reference link')) return;
    const src = postLawSource[post.id] || 'Akrmna.com';
    const refEntry = buildLawRefEntry(
      src,
      postLawTitle[post.id] || '',
      postLawUrl[post.id] || '',
      postLawRecordId[post.id] || ''
    );
    if (!refEntry) {
      showToast('Select a Peace Law or enter a law title/reference.', 'error');
      return;
    }
    setNewsPosts((prev) =>
      prev.map((p) => {
        if (p.id !== post.id) return p;
        const updated: NewsPost = {
          ...p,
          lawReferences: [...(p.lawReferences || []), refEntry],
        };
        void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );
    setPostLawTitle((t) => ({ ...t, [post.id]: '' }));
    setPostLawUrl((u) => ({ ...u, [post.id]: '' }));
    setPostLawRecordId((r) => ({ ...r, [post.id]: '' }));
    setLawDrawerOpen((l) => ({ ...l, [post.id]: false }));
    showToast(`Attached ${src} reference to news.`, 'success');
  };

  const handleEscalateNews = async (post: NewsPost) => {
    if (!requireAuth('report news to Peace Court or an assigned Judge')) return;
    const mode = escalateMode[post.id] || 'assigned_judge';
    const reason = (escalateReason[post.id] || '').trim() || `Public review requested for "${post.title}".`;
    const nowIso = new Date().toISOString();

    if (mode === 'assigned_judge') {
      const pickedJudge =
        approvedJudges.find((j) => j.id === escalateJudgeId[post.id]) || approvedJudges[0];
      if (!pickedJudge) {
        showToast('No approved Peace Judge is currently available in Forces of The Peace. Escalate to Peace Court instead.', 'error');
        return;
      }
      const esc: NewsPost['judicialEscalation'] = {
        mode: 'assigned_judge',
        assignedJudgeUid: pickedJudge.uid,
        assignedJudgeUin: pickedJudge.uin,
        assignedJudgeName: pickedJudge.name,
        escalatedByUid: currentUser.uid,
        escalatedByName: currentUser.displayName,
        reason,
        escalatedAt: nowIso,
      };
      setNewsPosts((prev) =>
        prev.map((p) => {
          if (p.id !== post.id) return p;
          const updated: NewsPost = { ...p, judicialEscalation: esc };
          void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
          return updated;
        })
      );
      if (pickedJudge.uid !== currentUser.uid) {
        notifyTaggedUsers([pickedJudge.uid], `Assigned News Case: ${post.title}`, `${currentUser.displayName}: ${reason}`);
      }
      setEscalateDrawerOpen((o) => ({ ...o, [post.id]: false }));
      setEscalateReason((r) => ({ ...r, [post.id]: '' }));
      showToast(`Assigned case to Peace Judge ${pickedJudge.name} for public ruling on this news.`, 'success');
      return;
    }

    // Mode: Peace Court (Elected Leaders)
    const courtLevel: PeaceLevel = escalateCourtLevel[post.id] || 'City';
    const courtId = `peace-court-${Date.now()}`;
    const newCourtCase: PeaceRecord = {
      id: courtId,
      level: courtLevel,
      sectionType: 'Court',
      country: post.country,
      city: post.city,
      district: post.district,
      familyGroup: courtLevel === 'Family' ? currentUser.familyGroup : undefined,
      ownerUid: currentUser.uid,
      ownerUin: currentUser.uin,
      ownerName: currentUser.displayName,
      ownerNationality: currentUser.nationality || currentUser.nationality,
      title: `Court Case: ${post.title}`,
      media: post.media,
      steps: [
        {
          id: `cst-${Date.now()}`,
          stepNumber: 1,
          title: 'Escalated News Report & Grounds',
          text: `${reason}\n\nOriginal Post: ${post.text}`,
        },
      ],
      votesFor: [currentUser.uid],
      votesAgainst: [],
      linkedNewsId: post.id,
      courtRulings: post.judicialRulings || [],
      comments: [],
      editHistory: [],
      createdAt: nowIso,
      isMock: false,
    };
    setPeaceRecords((prev) => [newCourtCase, ...prev]);
    await syncRecordToFirestore('peace_record', newCourtCase.id, newCourtCase.title, newCourtCase, false, currentUser.uid);

    const esc: NewsPost['judicialEscalation'] = {
      mode: 'court',
      courtRecordId: courtId,
      courtLevel,
      escalatedByUid: currentUser.uid,
      escalatedByName: currentUser.displayName,
      reason,
      escalatedAt: nowIso,
    };
    setNewsPosts((prev) =>
      prev.map((p) => {
        if (p.id !== post.id) return p;
        const updated: NewsPost = { ...p, judicialEscalation: esc };
        void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );
    setEscalateDrawerOpen((o) => ({ ...o, [post.id]: false }));
    setEscalateReason((r) => ({ ...r, [post.id]: '' }));
    showToast(`Escalated to ${courtLevel} Peace Court for Elected Leader judgment.`, 'success');
  };

  const handleDeliverPublicJudgeRuling = (post: NewsPost) => {
    if (!requireAuth('deliver a public judicial ruling')) return;
    const verdict = (judgeVerdicts[post.id] || '').trim();
    const reasoning = (judgeReasonings[post.id] || '').trim();
    if (!verdict || !reasoning) {
      showToast('Enter both a Verdict and Public Reasoning.', 'error');
      return;
    }
    const ruling: NewsJudicialRuling = {
      id: `jr-${Date.now()}`,
      judgeUid: currentUser.uid,
      judgeUin: currentUser.uin,
      judgeName: currentUser.displayName,
      judgeRole: 'AssignedJudge',
      verdict,
      reasoning,
      lawReferences: post.lawReferences,
      createdAt: new Date().toISOString(),
    };
    setNewsPosts((prev) =>
      prev.map((p) => {
        if (p.id !== post.id) return p;
        const updated: NewsPost = {
          ...p,
          judicialRulings: [ruling, ...(p.judicialRulings || [])],
        };
        void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );
    const notifyTargets = [post.ownerUid, post.responsibleUid].filter(
      (u): u is string => Boolean(u && u !== currentUser.uid)
    );
    if (notifyTargets.length > 0) {
      notifyTaggedUsers(notifyTargets, `Public Judge Ruling: ${post.title}`, `${currentUser.displayName}: ${verdict}`);
    }
    setJudgeVerdicts((v) => ({ ...v, [post.id]: '' }));
    setJudgeReasonings((r) => ({ ...r, [post.id]: '' }));
    showToast('Public Judge ruling published on the news.', 'success');
  };

  const handleVoteNews = (postId: string, voteUp: boolean) => {
    setNewsPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const alreadyUp = p.votesFor.includes(currentUser.uid);
        const alreadyDown = p.votesAgainst.includes(currentUser.uid);
        const nextFor = voteUp
          ? alreadyUp
            ? p.votesFor.filter((u) => u !== currentUser.uid)
            : Array.from(new Set([...p.votesFor, currentUser.uid]))
          : p.votesFor.filter((u) => u !== currentUser.uid);
        const nextAgainst = !voteUp
          ? alreadyDown
            ? p.votesAgainst.filter((u) => u !== currentUser.uid)
            : Array.from(new Set([...p.votesAgainst, currentUser.uid]))
          : p.votesAgainst.filter((u) => u !== currentUser.uid);
        const updated: NewsPost = { ...p, votesFor: nextFor, votesAgainst: nextAgainst };
        void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );
  };

  const handleAddComment = (post: NewsPost) => {
    if (!requireAuth('comment on news posts')) return;
    const rawText = (commentInputs[post.id] || '').trim();
    const cm = commentMedia[post.id];
    const hasM = Boolean(cm && (cm.videoUrl || cm.imageUrl || cm.documentUrl || cm.linkUrl));
    if (!rawText && !hasM) return;

    const tagged = extractMentions(rawText, commentTaggedUids[post.id] || []);
    const newComment: NewsComment = {
      id: `nc-${Date.now()}`,
      authorUid: currentUser.uid,
      authorUin: currentUser.uin,
      authorName: currentUser.displayName,
      authorAvatar: currentUser.avatarUrl,
      text: rawText || 'Media attachment',
      media: hasM ? cm : undefined,
      taggedUids: tagged,
      likes: [],
      dislikes: [],
      editLog: [],
      replies: [],
      createdAt: new Date().toISOString(),
    };

    setNewsPosts((prev) =>
      prev.map((p) => {
        if (p.id !== post.id) return p;
        const updated: NewsPost = { ...p, comments: [newComment, ...p.comments] };
        void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );

    if (tagged.length > 0) {
      notifyTaggedUsers(tagged, post.title, newComment.text);
    }

    setCommentInputs((p) => ({ ...p, [post.id]: '' }));
    setCommentMedia((p) => ({ ...p, [post.id]: {} }));
    setShowCommentMedia((p) => ({ ...p, [post.id]: false }));
    setCommentTaggedUids((p) => ({ ...p, [post.id]: [] }));
    setCommentUidInput((p) => ({ ...p, [post.id]: '' }));
  };

  const handleLikeComment = (postId: string, commentId: string, isLike: boolean) => {
    setNewsPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const updated: NewsPost = {
          ...p,
          comments: p.comments.map((c) => {
            if (c.id !== commentId) return c;
            const hasLike = c.likes.includes(currentUser.uid);
            const hasDislike = c.dislikes.includes(currentUser.uid);
            return {
              ...c,
              likes: isLike
                ? hasLike
                  ? c.likes.filter((u) => u !== currentUser.uid)
                  : Array.from(new Set([...c.likes, currentUser.uid]))
                : c.likes.filter((u) => u !== currentUser.uid),
              dislikes: !isLike
                ? hasDislike
                  ? c.dislikes.filter((u) => u !== currentUser.uid)
                  : Array.from(new Set([...c.dislikes, currentUser.uid]))
                : c.dislikes.filter((u) => u !== currentUser.uid),
            };
          }),
        };
        void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );
  };

  const handleAddReply = (post: NewsPost, comment: NewsComment) => {
    if (!requireAuth('reply to comments')) return;
    const rawText = (replyInputs[comment.id] || '').trim();
    const rm = replyMedia[comment.id];
    const hasM = Boolean(rm && (rm.videoUrl || rm.imageUrl || rm.documentUrl || rm.linkUrl));
    if (!rawText && !hasM) return;

    const tagged = extractMentions(rawText, replyTaggedUids[comment.id] || []);
    const newReply: NewsReply = {
      id: `nr-${Date.now()}`,
      authorUid: currentUser.uid,
      authorUin: currentUser.uin,
      authorName: currentUser.displayName,
      authorAvatar: currentUser.avatarUrl,
      text: rawText || 'Media reply',
      media: hasM ? rm : undefined,
      taggedUids: tagged,
      likes: [],
      dislikes: [],
      editLog: [],
      createdAt: new Date().toISOString(),
    };

    setNewsPosts((prev) =>
      prev.map((p) => {
        if (p.id !== post.id) return p;
        const updated: NewsPost = {
          ...p,
          comments: p.comments.map((c) =>
            c.id === comment.id ? { ...c, replies: [newReply, ...c.replies] } : c
          ),
        };
        void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );

    if (tagged.length > 0) {
      notifyTaggedUsers(tagged, post.title, newReply.text);
    }

    setReplyInputs((p) => ({ ...p, [comment.id]: '' }));
    setReplyMedia((p) => ({ ...p, [comment.id]: {} }));
    setShowReplyMedia((p) => ({ ...p, [comment.id]: false }));
    setReplyTaggedUids((p) => ({ ...p, [comment.id]: [] }));
    setReplyUidInput((p) => ({ ...p, [comment.id]: '' }));
    setOpenReplies((p) => ({ ...p, [comment.id]: true }));
  };

  const handleLikeReply = (
    postId: string,
    commentId: string,
    replyId: string,
    isLike: boolean
  ) => {
    setNewsPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const updated: NewsPost = {
          ...p,
          comments: p.comments.map((c) =>
            c.id !== commentId
              ? c
              : {
                  ...c,
                  replies: c.replies.map((r) => {
                    if (r.id !== replyId) return r;
                    const hasLike = r.likes.includes(currentUser.uid);
                    const hasDislike = r.dislikes.includes(currentUser.uid);
                    return {
                      ...r,
                      likes: isLike
                        ? hasLike
                          ? r.likes.filter((u) => u !== currentUser.uid)
                          : Array.from(new Set([...r.likes, currentUser.uid]))
                        : r.likes.filter((u) => u !== currentUser.uid),
                      dislikes: !isLike
                        ? hasDislike
                          ? r.dislikes.filter((u) => u !== currentUser.uid)
                          : Array.from(new Set([...r.dislikes, currentUser.uid]))
                        : r.dislikes.filter((u) => u !== currentUser.uid),
                    };
                  }),
                }
          ),
        };
        void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        return updated;
      })
    );
  };

  const renderTagPicker = (
    keyId: string,
    tagged: string[],
    setTagged: React.Dispatch<React.SetStateAction<Record<string, string[]>>>,
    uidInputMap: Record<string, string>,
    setUidInputMap: React.Dispatch<React.SetStateAction<Record<string, string>>>
  ) => {
    const addUidToken = (raw: string) => {
      const cleaned = raw.trim().replace(/^@/, '').toLowerCase();
      if (!cleaned) return;
      const found = users.find(
        (u) => u.uid.toLowerCase() === cleaned || u.uin.toLowerCase() === cleaned
      );
      if (!found) {
        showToast(`No member found with UID/UIN "${raw.trim()}".`, 'error');
        return;
      }
      setTagged((prev) => ({
        ...prev,
        [keyId]: Array.from(new Set([...(prev[keyId] || []), found.uid])),
      }));
      setUidInputMap((prev) => ({ ...prev, [keyId]: '' }));
    };

    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-semibold opacity-75">
            <AtSign className="w-3 h-3 text-[#C5A059]" /> Tag by UID to Notify:
          </span>
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) addUidToken(e.target.value);
            }}
            className="px-2 py-1 rounded border border-[var(--ak-border)] bg-[var(--ak-surface)]"
          >
            <option value="">Select member UID...</option>
            {users.map((u) => (
              <option key={u.uid} value={u.uid}>
                {u.displayName} (UID: {u.uid} · {u.uin})
              </option>
            ))}
          </select>
          <input
            type="text"
            value={uidInputMap[keyId] || ''}
            onChange={(e) =>
              setUidInputMap((prev) => ({ ...prev, [keyId]: e.target.value }))
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addUidToken(uidInputMap[keyId] || '');
              }
            }}
            placeholder="Or enter UID (e.g. user-2)"
            className="px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent w-40"
          />
          <button
            type="button"
            onClick={() => addUidToken(uidInputMap[keyId] || '')}
            className="px-2 py-1 rounded border border-[#C5A059] cursor-pointer"
          >
            Tag UID
          </button>
        </div>
        {tagged.length > 0 && (
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {tagged.map((uid) => {
              const member = users.find((u) => u.uid === uid);
              return (
                <span
                  key={uid}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#C5A059]/20 border border-[#C5A059]"
                >
                  @{uid} ({member?.displayName || uid})
                  <button
                    type="button"
                    onClick={() =>
                      setTagged((prev) => ({
                        ...prev,
                        [keyId]: (prev[keyId] || []).filter((x) => x !== uid),
                      }))
                    }
                    className="font-bold cursor-pointer ml-1"
                  >
                    ×
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ak-border)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest opacity-60">
            Map-Synced Reports · Video, Image, Document & Web Participation · Ranked Feed
          </p>
          <h1 className="font-cinzel font-bold text-2xl sm:text-3xl mt-1 flex items-center gap-2">
            <Newspaper className="w-6 h-6 text-[#C5A059]" /> Akrmna News Feed
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRankTab('new')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              rankTab === 'new' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
            }`}
          >
            <Sparkles className="w-4 h-4" /> New (Recent Rank)
          </button>
          <button
            type="button"
            onClick={() => setRankTab('popular')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              rankTab === 'popular' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
            }`}
          >
            <Flame className="w-4 h-4" /> Popular (Top Rank)
          </button>
          <button
            type="button"
            onClick={() => {
              if (!requireAuth('publish news or emergency updates')) return;
              setShowCreate((s) => !s);
            }}
            className="ak-gold-btn px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Post News
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('map')}
            className="px-3 py-2 rounded-lg border border-[var(--ak-border)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#C5A059]"
          >
            <MapPinIcon className="w-3.5 h-3.5 text-[#0284C7]" /> View on Map
          </button>
          <SectionGuideButton section="news" />
        </div>
      </div>

      {/* Create News Form */}
      {showCreate && (
        <form onSubmit={handleCreateNews} className="ak-gold-container rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-lg">Publish News or Emergency Report</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Headline / News Title"
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as AreaScope)}
              className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            >
              <option value="District">District ({currentUser.district})</option>
              <option value="City">City ({currentUser.city})</option>
              <option value="Country">Country ({currentUser.country})</option>
              <option value="Global">Global</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            >
              {(adminConfig.basketCategories?.length === 22
                ? adminConfig.basketCategories
                : ECONOMIC_CATEGORIES_22
              ).map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap items-center gap-4 px-2">
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={isEmergency}
                  onChange={(e) => setIsEmergency(e.target.checked)}
                />
                <span className="text-red-700 inline-flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Mark as Emergency Alert
                </span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinToMap}
                  onChange={(e) => setPinToMap(e.target.checked)}
                />
                Pin to Front Map
              </label>
            </div>
          </div>
          <textarea
            rows={3}
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write the full news report..."
            className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
          />
          <MediaAttachmentFields
            compact
            value={createMedia}
            onChange={setCreateMedia}
          />

          {/* Optional Witnesses, Responsible Person & Karam Donation Goal */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[#C5A059]/40 text-xs">
            <div className="space-y-1">
              <span className="font-semibold block">Tag Witnesses (Optional)</span>
              <select
                value=""
                onChange={(e) => {
                  const uid = e.target.value;
                  if (uid) setCreateWitnessUids((prev) => Array.from(new Set([...prev, uid])));
                }}
                className="w-full px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              >
                <option value="">+ Add witness...</option>
                {users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName} ({u.uin})
                  </option>
                ))}
              </select>
              {createWitnessUids.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {createWitnessUids.map((uid) => {
                    const wu = users.find((u) => u.uid === uid);
                    return (
                      <button
                        key={uid}
                        type="button"
                        onClick={() => setCreateWitnessUids((prev) => prev.filter((x) => x !== uid))}
                        className="px-2 py-0.5 rounded border border-[#C5A059] bg-white/80 text-[#1A1610] cursor-pointer"
                      >
                        {wu?.displayName || uid} ×
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <label className="space-y-1 block">
              <span className="font-semibold block">Tag Responsible Person (Optional)</span>
              <select
                value={createResponsibleUid}
                onChange={(e) => setCreateResponsibleUid(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              >
                <option value="">None specified</option>
                {users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName} ({u.uin})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold block">Optional Karam Donation Goal</span>
              <input
                type="number"
                min={0}
                step={1}
                value={createDonationGoal}
                onChange={(e) => setCreateDonationGoal(e.target.value)}
                placeholder="Optional goal (e.g. 50 Karam)..."
                className="w-full px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
              />
            </label>
          </div>

          {/* Optional Law Reference Links */}
          <div className="space-y-2 pt-2 border-t border-[#C5A059]/40 text-xs">
            <span className="font-semibold block">
              Attach Law Reference Links (Optional — Akrmna.com, Peace Majority Law, Sovereign Law, or Other)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select
                value={createLawSource}
                onChange={(e) => {
                  setCreateLawSource(e.target.value as NewsLawSource);
                  setCreateLawRecordId('');
                }}
                className="px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              >
                {LAW_SOURCES.map((src) => (
                  <option key={src} value={src}>{src}</option>
                ))}
              </select>
              {(createLawSource === 'Peace Majority Law' || createLawSource === 'Peace Sovereign Law') ? (
                <select
                  value={createLawRecordId}
                  onChange={(e) => setCreateLawRecordId(e.target.value)}
                  className="px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                >
                  <option value="">Pick Peace Law (or type title)...</option>
                  {(createLawSource === 'Peace Majority Law' ? lawRecordsBySource.majority : lawRecordsBySource.sovereign).map((lr) => (
                    <option key={lr.id} value={lr.id}>
                      [{lr.level}] {lr.title}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={createLawTitle}
                  onChange={(e) => setCreateLawTitle(e.target.value)}
                  placeholder="Law article or title..."
                  className="px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                />
              )}
              <input
                type="url"
                value={createLawUrl}
                onChange={(e) => setCreateLawUrl(e.target.value)}
                placeholder="Reference URL (https://akrmna.com/...)"
                className="px-2.5 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
              <button
                type="button"
                onClick={() => {
                  const refEntry = buildLawRefEntry(createLawSource, createLawTitle, createLawUrl, createLawRecordId);
                  if (!refEntry) {
                    showToast('Select a Peace Law or enter a law title.', 'error');
                    return;
                  }
                  setCreateLawRefs((prev) => [...prev, refEntry]);
                  setCreateLawTitle('');
                  setCreateLawUrl('');
                  setCreateLawRecordId('');
                }}
                className="px-3 py-2 rounded-lg border border-[#9C7A35] bg-white/80 text-[#1A1610] font-semibold cursor-pointer"
              >
                + Add Law Reference
              </button>
            </div>
            {createLawRefs.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {createLawRefs.map((lr) => (
                  <button
                    key={lr.id}
                    type="button"
                    onClick={() => setCreateLawRefs((prev) => prev.filter((x) => x.id !== lr.id))}
                    className="px-2.5 py-1 rounded border border-[#C5A059] bg-white/85 text-[#1A1610] cursor-pointer"
                  >
                    {lr.source}: {lr.title} ×
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer">
              Publish News
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['all', 'All News & Emergency'],
              ['news', 'News Only'],
              ['emergency', 'Emergency Only'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTypeFilter(id)}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                typeFilter === id ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {personFilterUid !== 'all' && (
          <button
            type="button"
            onClick={() => setPersonFilterUid('all')}
            className="px-3 py-1.5 rounded-lg border border-[#C5A059] text-xs cursor-pointer"
          >
            Filtered by: {users.find((u) => u.uid === personFilterUid)?.displayName || personFilterUid} ×
          </button>
        )}
      </div>

      {/* Main Grid: Ranked News Feed + Ranked People & Comments Sidebars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Ranked News Column */}
        <div className="lg:col-span-8 space-y-5">
          {rankedPosts.map((post, postIndex) => {
            const isOwner = post.ownerUid === currentUser.uid;
            const hasChild =
              post.comments.length > 0 ||
              post.votesFor.filter((u) => u !== post.ownerUid).length > 0 ||
              post.votesAgainst.length > 0;
            const votedUp = post.votesFor.includes(currentUser.uid);
            const votedDown = post.votesAgainst.includes(currentUser.uid);

            const sortedComments = [...post.comments].sort((a, b) => {
              if (rankTab === 'new') {
                return (
                  new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                );
              }
              const sA = a.likes.length - a.dislikes.length;
              const sB = b.likes.length - b.dislikes.length;
              if (sB !== sA) return sB - sA;
              if (b.likes.length !== a.likes.length) {
                return b.likes.length - a.likes.length;
              }
              return (
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
              );
            });

            return (
              <article
                id={`news-card-${post.id}`}
                data-share-id={post.id}
                key={post.id}
                className={`rounded-2xl border p-5 space-y-4 transition-all ${
                  highlightedNewsId === post.id ? 'ring-2 ring-[#C5A059] shadow-[0_0_24px_rgba(197,160,89,0.28)] ' : ''
                }${
                  post.isEmergency
                    ? 'border-red-500/60 bg-red-500/5'
                    : 'border-[var(--ak-border)] bg-[var(--ak-surface)]'
                }`}
              >
                {/* Meta & Rank Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="ak-gold-btn px-2 py-0.5 rounded font-mono-num font-bold">
                      #{postIndex + 1} {rankTab === 'new' ? 'New' : 'Popular'}
                    </span>
                    <span
                      className={`font-bold uppercase tracking-wider ${
                        post.isEmergency
                          ? post.emergencyStatus === 'responded'
                            ? 'text-emerald-600'
                            : 'text-red-500'
                          : 'text-[#0284C7]'
                      }`}
                    >
                      {post.isEmergency
                        ? post.emergencyStatus === 'responded'
                          ? 'Emergency Responded'
                          : 'Emergency Alert'
                        : 'News'}{' '}
                      · {post.scope}
                    </span>
                    <span className="opacity-65">{post.category}</span>
                    {post.isEmergency && post.emergencyStatus === 'responded' && (
                      <span className="px-2 py-0.5 rounded bg-emerald-600/15 border border-emerald-600/40 text-emerald-600 font-semibold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Responded{post.respondedByName ? ` by ${post.respondedByName}` : ''}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {post.isEmergency && post.emergencyStatus !== 'responded' && post.pinId && (() => {
                      const elig = getEmergencyResponderEligibility({ ownerUid: post.ownerUid, city: post.city });
                      return (
                        <button
                          type="button"
                          disabled={!elig.eligible}
                          title={elig.reason}
                          onClick={() => void respondToEmergencyPin(post.pinId!)}
                          className={`px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1 ${
                            elig.eligible
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                              : 'bg-neutral-300 text-neutral-600 cursor-not-allowed'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Has Been Responded
                        </button>
                      );
                    })()}
                    <span className="opacity-65 font-mono-num">
                      {new Date(post.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Title & Media */}
                <div className="space-y-2">
                  <h2 className="text-xl font-bold leading-snug">{post.title}</h2>
                  <p className="text-sm opacity-90 leading-relaxed whitespace-pre-wrap">
                    {post.text}
                  </p>
                  <MediaBlock
                    media={
                      post.media
                        ? { ...post.media, text: undefined }
                        : undefined
                    }
                  />
                </div>

                {/* Emergency Response Log */}
                {post.isEmergency &&
                  ((post.emergencyResponseLogs && post.emergencyResponseLogs.length > 0) ||
                    post.emergencyStatus === 'responded') && (
                    <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-3 space-y-2 text-xs">
                      <div className="font-bold text-emerald-600 inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Emergency Response Log
                      </div>
                      {(post.emergencyResponseLogs && post.emergencyResponseLogs.length > 0
                        ? post.emergencyResponseLogs
                        : [
                            {
                              id: `emlog-fallback-${post.id}`,
                              responderUid: post.respondedByUid || '',
                              responderUin: post.respondedByUin || 'Authorized',
                              responderName: post.respondedByName || 'Authorized Responder',
                              responderRole: post.respondedByRole || 'Authorized Responder',
                              respondedAt: post.respondedAt || post.createdAt,
                            },
                          ]
                      ).map((entry) => (
                        <div
                          key={entry.id}
                          className="rounded-lg border border-emerald-500/30 bg-[var(--ak-surface)] px-2.5 py-2 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-bold">{entry.responderName}</span>{' '}
                            <span className="font-mono-num opacity-75">
                              ({entry.responderUin}
                              {entry.responderUid ? ` · ${entry.responderUid}` : ''})
                            </span>{' '}
                            <span className="text-emerald-600 font-semibold">· {entry.responderRole}</span>
                            {entry.note && <p className="opacity-80 mt-0.5">{entry.note}</p>}
                          </div>
                          <span className="font-mono-num opacity-70">
                            {new Date(entry.respondedAt).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                {/* Witnesses, Responsible Person, Donations, Law References & Judicial Status */}
                {(Boolean(post.witnessUids?.length) ||
                  Boolean(post.responsibleUid) ||
                  Boolean(post.lawReferences?.length) ||
                  Boolean(post.donationsTotalKaram) ||
                  Boolean(post.donationGoalKaram) ||
                  Boolean(post.judicialEscalation) ||
                  Boolean(post.judicialRulings?.length)) && (
                  <div className="space-y-2.5 pt-2 border-t border-[var(--ak-border)] text-xs">
                    {(Boolean(post.witnessUids?.length) || Boolean(post.responsibleUid)) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        {post.witnessUids && post.witnessUids.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold inline-flex items-center gap-1 opacity-75">
                              <Eye className="w-3.5 h-3.5 text-[#C5A059]" /> Witnesses:
                            </span>
                            {post.witnessUids.map((wUid) => {
                              const wu = users.find((u) => u.uid === wUid);
                              return (
                                <button
                                  key={wUid}
                                  type="button"
                                  onClick={() => openProfileModal(wUid)}
                                  className="underline font-semibold hover:text-[#C5A059] cursor-pointer"
                                >
                                  {wu?.displayName || wUid} ({wu?.uin || wUid})
                                </button>
                              );
                            })}
                          </div>
                        )}
                        {post.responsibleUid && (
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold inline-flex items-center gap-1 opacity-75">
                              <UserCheck className="w-3.5 h-3.5 text-[#C5A059]" /> Responsible:
                            </span>
                            <button
                              type="button"
                              onClick={() => openProfileModal(post.responsibleUid!)}
                              className="underline font-semibold hover:text-[#C5A059] cursor-pointer"
                            >
                              {post.responsibleName || post.responsibleUid}
                              {post.responsibleUin ? ` (${post.responsibleUin})` : ''}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {(Boolean(post.donationsTotalKaram) || Boolean(post.donationGoalKaram)) && (
                      <div className="p-2.5 rounded-lg border border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-2">
                        <div className="font-mono-num">
                          <strong className="text-[#C5A059]">Karam Donations:</strong>{' '}
                          {(post.donationsTotalKaram || 0).toLocaleString()} Karam raised
                          {post.donationGoalKaram ? ` / Goal: ${post.donationGoalKaram} Karam` : ''}
                          {post.donations && post.donations.length > 0 ? ` · ${post.donations.length} donor(s)` : ''}
                        </div>
                        {post.donations && post.donations[0]?.note && (
                          <span className="opacity-75 truncate max-w-xs">
                            Latest: {post.donations[0].donorName} — "{post.donations[0].note}"
                          </span>
                        )}
                      </div>
                    )}

                    {post.lawReferences && post.lawReferences.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="font-semibold inline-flex items-center gap-1 opacity-75">
                          <BookOpen className="w-3.5 h-3.5 text-[#C5A059]" /> Cited Law References ({post.lawReferences.length})
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {post.lawReferences.map((lr) => {
                            const safeHref = sanitizeHttpUrl(lr.url);
                            return (
                              <div key={lr.id} className="p-2 rounded-lg border border-[var(--ak-border)] flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-bold text-[#C5A059]">{lr.source}</div>
                                  <div className="truncate font-medium">{lr.title}</div>
                                  <div className="text-[11px] opacity-65">Added by {lr.addedByName}</div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {lr.peaceRecordId && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openPeaceSection({
                                          level: lr.peaceLevel || 'City',
                                          sectionType: lr.source === 'Peace Sovereign Law' ? 'SovereignLaw' : 'MajorityLaw',
                                          recordId: lr.peaceRecordId,
                                        })
                                      }
                                      className="px-2 py-1 rounded border border-[#C5A059] font-semibold cursor-pointer hover:bg-[#C5A059]/10"
                                    >
                                      Open Law
                                    </button>
                                  )}
                                  {safeHref && (
                                    <a
                                      href={safeHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-2 py-1 rounded border border-[var(--ak-border)] inline-flex items-center gap-1 hover:border-[#C5A059]"
                                    >
                                      Link <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {post.judicialEscalation && (
                      <div className="p-2.5 rounded-lg border border-[#C5A059]/60 bg-[#C5A059]/5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-[#C5A059] inline-flex items-center gap-1">
                            <Scale className="w-3.5 h-3.5" />
                            {post.judicialEscalation.mode === 'assigned_judge'
                              ? `Assigned to Peace Judge: ${post.judicialEscalation.assignedJudgeName} (${post.judicialEscalation.assignedJudgeUin})`
                              : `Escalated to ${post.judicialEscalation.courtLevel || 'City'} Peace Court`}
                          </span>
                          <p className="opacity-85 mt-0.5">
                            Reported by {post.judicialEscalation.escalatedByName}: {post.judicialEscalation.reason}
                          </p>
                        </div>
                        {post.judicialEscalation.mode === 'court' && post.judicialEscalation.courtRecordId && (
                          <button
                            type="button"
                            onClick={() =>
                              openPeaceSection({
                                level: post.judicialEscalation?.courtLevel || 'City',
                                sectionType: 'Court',
                                recordId: post.judicialEscalation?.courtRecordId,
                              })
                            }
                            className="px-2.5 py-1 rounded border border-[#C5A059] font-semibold cursor-pointer hover:bg-[#C5A059]/10"
                          >
                            Open in Peace Court
                          </button>
                        )}
                      </div>
                    )}

                    {post.judicialRulings && post.judicialRulings.length > 0 && (
                      <div className="space-y-1.5">
                        {post.judicialRulings.map((jr) => (
                          <div key={jr.id} className="p-3 rounded-lg border border-[#C5A059] bg-[#C5A059]/10 space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-[#C5A059] inline-flex flex-wrap items-center gap-1">
                                <Gavel className="w-3.5 h-3.5" />
                                <span>
                                  {jr.judgeRole === 'ElectedLeaderCourt' ? 'Peace Court Ruling' : 'Assigned Judge Public Ruling'} · {jr.judgeName} ({jr.judgeUin})
                                  {jr.benchSeatLabel ? ` · ${jr.benchSeatLabel}` : ''}
                                </span>
                              </span>
                              <span className="font-mono-num opacity-70">{new Date(jr.createdAt).toLocaleString()}</span>
                            </div>
                            <div className="font-bold text-sm">{jr.verdict}</div>
                            <p className="opacity-90">{jr.reasoning}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Author + Vote Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--ak-border)]">
                  <UserBadge
                    uid={post.ownerUid}
                    name={post.ownerName}
                    uin={post.ownerUin}
                    avatarUrl={post.ownerAvatar}
                    subtitle={`${post.district}, ${post.city}, ${post.country}`}
                    compact
                  />
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => handleVoteNews(post.id, true)}
                      className={`px-3 py-1.5 rounded-lg border inline-flex items-center gap-1 cursor-pointer font-mono-num ${
                        votedUp
                          ? 'ak-gold-btn border-transparent'
                          : 'border-[var(--ak-border)]'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" /> Vote Up ({post.votesFor.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVoteNews(post.id, false)}
                      className={`px-3 py-1.5 rounded-lg border inline-flex items-center gap-1 cursor-pointer font-mono-num ${
                        votedDown
                          ? 'border-red-500 text-red-500 font-bold'
                          : 'border-[var(--ak-border)]'
                      }`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" /> ({post.votesAgainst.length})
                    </button>
                    <span className="opacity-70 font-mono-num">
                      Score: {getPopularityScore(post)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDonateOpen((d) => ({ ...d, [post.id]: !d[post.id] }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#C5A059]/10"
                    >
                      <Coins className="w-3.5 h-3.5 text-[#C5A059]" /> Donate Karam
                    </button>
                    <button
                      type="button"
                      onClick={() => setLawDrawerOpen((l) => ({ ...l, [post.id]: !l[post.id] }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] font-semibold inline-flex items-center gap-1 cursor-pointer hover:border-[#C5A059]"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#C5A059]" /> + Law Link
                    </button>
                    <button
                      type="button"
                      onClick={() => setEscalateDrawerOpen((o) => ({ ...o, [post.id]: !o[post.id] }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] font-semibold inline-flex items-center gap-1 cursor-pointer hover:border-[#C5A059]"
                    >
                      <Gavel className="w-3.5 h-3.5 text-[#C5A059]" /> Court / Judge
                    </button>
                  </div>
                </div>

                {/* Inline Karam Donation Drawer */}
                {donateOpen[post.id] && (
                  <div className="p-3 rounded-xl border border-[#C5A059]/60 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold">Optional Karam Donation to {post.ownerName}:</span>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={donateAmounts[post.id] ?? 5}
                      onChange={(e) => setDonateAmounts((a) => ({ ...a, [post.id]: Number(e.target.value) }))}
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                    />
                    <input
                      type="text"
                      value={donateNotes[post.id] || ''}
                      onChange={(e) => setDonateNotes((n) => ({ ...n, [post.id]: e.target.value }))}
                      placeholder="Optional note..."
                      className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <button
                      type="button"
                      onClick={() => void handleDonateToNews(post)}
                      className="ak-gold-btn px-3 py-1.5 rounded-lg font-bold cursor-pointer"
                    >
                      Send Karam
                    </button>
                  </div>
                )}

                {/* Inline Attach Law Reference Drawer */}
                {lawDrawerOpen[post.id] && (
                  <div className="p-3 rounded-xl border border-[var(--ak-border)] space-y-2 text-xs">
                    <div className="font-semibold">Attach Law Reference Link (Akrmna.com, Majority Law, Sovereign Law, or Other)</div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <select
                        value={postLawSource[post.id] || 'Akrmna.com'}
                        onChange={(e) => {
                          setPostLawSource((s) => ({ ...s, [post.id]: e.target.value as NewsLawSource }));
                          setPostLawRecordId((r) => ({ ...r, [post.id]: '' }));
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                      >
                        {LAW_SOURCES.map((src) => (
                          <option key={src} value={src}>{src}</option>
                        ))}
                      </select>
                      {(postLawSource[post.id] === 'Peace Majority Law' || postLawSource[post.id] === 'Peace Sovereign Law') ? (
                        <select
                          value={postLawRecordId[post.id] || ''}
                          onChange={(e) => setPostLawRecordId((r) => ({ ...r, [post.id]: e.target.value }))}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                        >
                          <option value="">Select Peace Law...</option>
                          {(postLawSource[post.id] === 'Peace Majority Law' ? lawRecordsBySource.majority : lawRecordsBySource.sovereign).map((lr) => (
                            <option key={lr.id} value={lr.id}>[{lr.level}] {lr.title}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={postLawTitle[post.id] || ''}
                          onChange={(e) => setPostLawTitle((t) => ({ ...t, [post.id]: e.target.value }))}
                          placeholder="Law article / clause title..."
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                        />
                      )}
                      <input
                        type="url"
                        value={postLawUrl[post.id] || ''}
                        onChange={(e) => setPostLawUrl((u) => ({ ...u, [post.id]: e.target.value }))}
                        placeholder="URL (https://akrmna.com/...)"
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => handleAttachLawToPost(post)}
                        className="ak-gold-btn px-3 py-1.5 rounded-lg font-bold cursor-pointer"
                      >
                        Attach Law Link
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Report / Escalate to Peace Court or Assigned Judge Drawer */}
                {escalateDrawerOpen[post.id] && (
                  <div className="p-3 rounded-xl border border-[#C5A059]/60 space-y-2.5 text-xs">
                    <div className="font-bold flex items-center gap-1.5 text-[#C5A059]">
                      <ShieldAlert className="w-3.5 h-3.5" /> Report News to Assigned Peace Judge or Peace Court
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setEscalateMode((m) => ({ ...m, [post.id]: 'assigned_judge' }))}
                        className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                          (escalateMode[post.id] || 'assigned_judge') === 'assigned_judge'
                            ? 'ak-gold-btn'
                            : 'border border-[var(--ak-border)]'
                        }`}
                      >
                        Assign Judge (Public Ruling Here)
                      </button>
                      <button
                        type="button"
                        onClick={() => setEscalateMode((m) => ({ ...m, [post.id]: 'court' }))}
                        className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                          escalateMode[post.id] === 'court'
                            ? 'ak-gold-btn'
                            : 'border border-[var(--ak-border)]'
                        }`}
                      >
                        Report to Peace Court (Elected Leaders)
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(escalateMode[post.id] || 'assigned_judge') === 'assigned_judge' ? (
                        <select
                          value={escalateJudgeId[post.id] || approvedJudges[0]?.id || ''}
                          onChange={(e) => setEscalateJudgeId((j) => ({ ...j, [post.id]: e.target.value }))}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                        >
                          {approvedJudges.length === 0 ? (
                            <option value="">No Approved Judges Yet</option>
                          ) : (
                            approvedJudges.map((jd) => (
                              <option key={jd.id} value={jd.id}>
                                Judge {jd.name} ({jd.level}: {jd.areaLabel})
                              </option>
                            ))
                          )}
                        </select>
                      ) : (
                        <select
                          value={escalateCourtLevel[post.id] || 'City'}
                          onChange={(e) => setEscalateCourtLevel((l) => ({ ...l, [post.id]: e.target.value as PeaceLevel }))}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                        >
                          <option value="Family">Family Court</option>
                          <option value="District">District Court</option>
                          <option value="City">City Court</option>
                          <option value="National">National Court</option>
                          <option value="Global">Global Court</option>
                        </select>
                      )}
                      <input
                        type="text"
                        value={escalateReason[post.id] || ''}
                        onChange={(e) => setEscalateReason((r) => ({ ...r, [post.id]: e.target.value }))}
                        placeholder="Grounds / claim for Judge or Court review..."
                        className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleEscalateNews(post)}
                        className="ak-gold-btn px-3.5 py-1.5 rounded-lg font-bold cursor-pointer"
                      >
                        {(escalateMode[post.id] || 'assigned_judge') === 'assigned_judge'
                          ? 'Assign Peace Judge'
                          : 'Submit to Peace Court'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Assigned Judge Public Ruling Form (Visible on News when Assigned) */}
                {post.judicialEscalation?.mode === 'assigned_judge' &&
                  (post.judicialEscalation.assignedJudgeUid === currentUser.uid ||
                    approvedJudges.some((j) => j.uid === currentUser.uid) ||
                    isAdminUser) && (
                    <div className="p-3 rounded-xl border border-[#C5A059] space-y-2 text-xs">
                      <div className="font-bold flex items-center gap-1.5 text-[#C5A059]">
                        <Gavel className="w-3.5 h-3.5" /> Deliver Public Judge Ruling on This News
                      </div>
                      <input
                        type="text"
                        value={judgeVerdicts[post.id] || ''}
                        onChange={(e) => setJudgeVerdicts((v) => ({ ...v, [post.id]: e.target.value }))}
                        placeholder="Public Verdict (e.g., Complaint Upheld / Mediation Ordered / Dismissed)..."
                        className="w-full px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={judgeReasonings[post.id] || ''}
                          onChange={(e) => setJudgeReasonings((r) => ({ ...r, [post.id]: e.target.value }))}
                          placeholder="Public judicial reasoning & Peace Law basis..."
                          className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeliverPublicJudgeRuling(post)}
                          className="ak-gold-btn px-3.5 py-1.5 rounded-lg font-bold cursor-pointer"
                        >
                          Publish Public Ruling
                        </button>
                      </div>
                    </div>
                  )}

                {/* Edit / Log / Conditional Delete / Admin Delete / Report / Share & Bookmark */}
                <ParticipationControls
                  shareSection="news"
                  shareItemId={post.id}
                  shareTitle={post.title}
                  shareSummary={post.text}
                  isOwner={isOwner}
                  isAdmin={isAdminUser}
                  hasChildParticipation={hasChild}
                  editLog={post.editLog}
                  initialTitle={post.title}
                  titleLabel="Headline / Title"
                  textLabel="Post Content & Attachments / Video"
                  initialMedia={{
                    text: post.text,
                    ...(post.media || {}),
                  }}
                  initialExtraFields={[
                    {
                      key: 'category',
                      label: 'Category',
                      type: 'select',
                      value: post.category,
                      options: ECONOMIC_CATEGORIES_22.map((c) => ({ value: c.name, label: c.name })),
                    },
                    {
                      key: 'scope',
                      label: 'Area Scope',
                      type: 'select',
                      value: post.scope,
                      options: ['Global', 'Country', 'City', 'District', 'House'].map((s) => ({ value: s, label: s })),
                    },
                    {
                      key: 'isEmergency',
                      label: 'Mark as Emergency',
                      type: 'checkbox',
                      value: Boolean(post.isEmergency),
                      helpText: 'Also updates the linked map pin',
                    },
                  ]}
                  onSaveFullEdit={({ title, media, extraFields, summary }) => {
                    const updatedTitle = title || post.title;
                    const updatedText = media.text || post.text;
                    const updatedCategory = String(extraFields?.category ?? post.category);
                    const updatedScope = String(extraFields?.scope ?? post.scope) as AreaScope;
                    const updatedEmergency = Boolean(extraFields?.isEmergency ?? post.isEmergency);
                    const cleanMedia: MediaAttachment = {
                      videoUrl: media.videoUrl,
                      imageUrl: media.imageUrl,
                      documentUrl: media.documentUrl,
                      linkUrl: media.linkUrl,
                    };
                    setNewsPosts((prev) =>
                      prev.map((x) => {
                        if (x.id !== post.id) return x;
                        const prevSnap = buildSnapshot({
                          title: x.title,
                          text: x.text,
                          media: { ...(x.media || {}), text: x.text },
                          metadata: {
                            category: x.category,
                            scope: x.scope,
                            isEmergency: Boolean(x.isEmergency),
                          },
                        });
                        const nextSnap = buildSnapshot({
                          title: updatedTitle,
                          text: updatedText,
                          media: { ...cleanMedia, text: updatedText },
                          metadata: {
                            category: updatedCategory,
                            scope: updatedScope,
                            isEmergency: updatedEmergency,
                          },
                        });
                        const updated: NewsPost = {
                          ...x,
                          title: updatedTitle,
                          text: updatedText,
                          category: updatedCategory,
                          scope: updatedScope,
                          isEmergency: updatedEmergency,
                          media: cleanMedia,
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
                        void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
                        return updated;
                      })
                    );
                    if (post.pinId) {
                      setMapPins((prev) =>
                        prev.map((mp) => {
                          if (mp.id !== post.pinId) return mp;
                          const updatedPin = {
                            ...mp,
                            title: updatedTitle,
                            description: updatedText,
                            category: updatedCategory,
                            scope: updatedScope,
                            kind: updatedEmergency ? ('emergency' as const) : ('news' as const),
                            media: { ...cleanMedia, text: updatedText },
                          };
                          void addOrUpdateMapPin(updatedPin);
                          return updatedPin;
                        })
                      );
                    }
                    showToast('News post updated & previous version saved.', 'success');
                  }}
                  onRestoreVersion={(entry, idx) => {
                    const snap = entry.previousSnapshot;
                    if (!snap) return;
                    const restoredTitle = snap.title ?? post.title;
                    const restoredText = snap.text ?? snap.media?.text ?? post.text;
                    const restoredCategory = String(snap.metadata?.category ?? post.category);
                    const restoredScope = (String(snap.metadata?.scope ?? post.scope) as AreaScope);
                    const restoredEmergency =
                      typeof snap.metadata?.isEmergency === 'boolean'
                        ? snap.metadata.isEmergency
                        : post.isEmergency;
                    const restoredMedia: MediaAttachment = {
                      videoUrl: snap.media?.videoUrl,
                      imageUrl: snap.media?.imageUrl,
                      documentUrl: snap.media?.documentUrl,
                      linkUrl: snap.media?.linkUrl,
                    };
                    setNewsPosts((prev) =>
                      prev.map((x) => {
                        if (x.id !== post.id) return x;
                        const currentSnap = buildSnapshot({
                          title: x.title,
                          text: x.text,
                          media: { ...(x.media || {}), text: x.text },
                          metadata: {
                            category: x.category,
                            scope: x.scope,
                            isEmergency: Boolean(x.isEmergency),
                          },
                        });
                        const restored: NewsPost = {
                          ...x,
                          title: restoredTitle,
                          text: restoredText,
                          category: restoredCategory,
                          scope: restoredScope,
                          isEmergency: restoredEmergency,
                          media: restoredMedia,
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
                        void syncRecordToFirestore('news_post', restored.id, restored.title, restored, Boolean(restored.isMock), restored.ownerUid);
                        return restored;
                      })
                    );
                    if (post.pinId) {
                      setMapPins((prev) =>
                        prev.map((mp) => {
                          if (mp.id !== post.pinId) return mp;
                          const updatedPin = {
                            ...mp,
                            title: restoredTitle,
                            description: restoredText,
                            category: restoredCategory,
                            scope: restoredScope,
                            kind: restoredEmergency ? ('emergency' as const) : ('news' as const),
                            media: { ...restoredMedia, text: restoredText },
                          };
                          void addOrUpdateMapPin(updatedPin);
                          return updatedPin;
                        })
                      );
                    }
                    showToast('Restored previous news post version.', 'success');
                  }}
                  onDelete={() => {
                    setNewsPosts((prev) => prev.filter((x) => x.id !== post.id));
                    void deleteRecordFromFirestore('platform_records', post.id);
                    if (post.pinId) {
                      setMapPins((prev) => prev.filter((mp) => mp.id !== post.pinId));
                      void deleteRecordFromFirestore('map_pins', post.pinId);
                    }
                    showToast(`Deleted news "${post.title}".`, 'info');
                  }}
                  onReport={(reason) =>
                    submitReport('NewsPost', post.id, post.title, reason)
                  }
                />

                {/* Comments Section (Ranked by Newest or Most Liked) */}
                <div className="pt-3 border-t border-[var(--ak-border)] space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-[#C5A059]" />
                      Comments ({post.comments.length}) ·{' '}
                      <span className="opacity-70 font-normal">
                        Sorted by {rankTab === 'new' ? 'Newest First' : 'Most Liked First'}
                      </span>
                    </span>
                  </div>

                  {/* Comment Composer */}
                  <div className="p-3 rounded-xl border border-[var(--ak-border)] space-y-2 text-xs">
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={commentInputs[post.id] || ''}
                        onChange={(e) =>
                          setCommentInputs((p) => ({ ...p, [post.id]: e.target.value }))
                        }
                        placeholder="Write a comment (mention @UID or @UIN to notify)..."
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowCommentMedia((p) => ({ ...p, [post.id]: !p[post.id] }))
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] cursor-pointer"
                      >
                        {showCommentMedia[post.id] ? 'Hide Media' : '+ Media'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddComment(post)}
                        className="ak-gold-btn px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" /> Comment
                      </button>
                    </div>
                    {renderTagPicker(
                      post.id,
                      commentTaggedUids[post.id] || [],
                      setCommentTaggedUids,
                      commentUidInput,
                      setCommentUidInput
                    )}
                    {showCommentMedia[post.id] && (
                      <MediaAttachmentFields
                        compact
                        value={commentMedia[post.id] || {}}
                        onChange={(m) =>
                          setCommentMedia((p) => ({ ...p, [post.id]: m }))
                        }
                      />
                    )}
                  </div>

                  {/* Comment Cards */}
                  <div className="space-y-2.5">
                    {sortedComments.map((c, cIdx) => {
                      const commentLiked = c.likes.includes(currentUser.uid);
                      const commentDisliked = c.dislikes.includes(currentUser.uid);
                      const commentHasChild =
                        c.replies.length > 0 ||
                        c.likes.filter((u) => u !== c.authorUid).length > 0 ||
                        c.dislikes.length > 0;
                      const repliesVisible =
                        openReplies[c.id] ?? c.replies.length > 0;

                      const sortedReplies = [...c.replies].sort((a, b) => {
                        if (rankTab === 'new') {
                          return (
                            new Date(b.createdAt).getTime() -
                            new Date(a.createdAt).getTime()
                          );
                        }
                        return (
                          b.likes.length -
                          b.dislikes.length -
                          (a.likes.length - a.dislikes.length)
                        );
                      });

                      return (
                        <div
                          key={c.id}
                          className="rounded-xl border border-[var(--ak-border)] p-3 space-y-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-num font-bold text-[#C5A059]">
                                #{cIdx + 1}
                              </span>
                              <UserBadge
                                uid={c.authorUid}
                                name={c.authorName}
                                uin={c.authorUin}
                                avatarUrl={c.authorAvatar}
                                compact
                              />
                            </div>
                            <span className="opacity-60 font-mono-num">
                              {new Date(c.createdAt).toLocaleString()}
                            </span>
                          </div>

                          <p className="text-sm leading-relaxed whitespace-pre-wrap">
                            {c.text}
                          </p>
                          <MediaBlock media={c.media} compact />

                          {c.taggedUids.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="opacity-70">Tagged & Notified:</span>
                              {c.taggedUids.map((tUid) => {
                                const member = users.find((u) => u.uid === tUid);
                                return (
                                  <button
                                    key={tUid}
                                    type="button"
                                    onClick={() => openProfileModal(tUid)}
                                    className="px-2 py-0.5 rounded bg-[#C5A059]/20 border border-[#C5A059] font-semibold cursor-pointer hover:opacity-80"
                                  >
                                    @{tUid} ({member?.displayName || tUid})
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* Like / Dislike / Reply toggle */}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleLikeComment(post.id, c.id, true)}
                              className={`px-2.5 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer font-mono-num ${
                                commentLiked
                                  ? 'ak-gold-btn border-transparent'
                                  : 'border-[var(--ak-border)]'
                              }`}
                            >
                              <ThumbsUp className="w-3 h-3" /> Like ({c.likes.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => handleLikeComment(post.id, c.id, false)}
                              className={`px-2.5 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer font-mono-num ${
                                commentDisliked
                                  ? 'border-red-500 text-red-500 font-bold'
                                  : 'border-[var(--ak-border)]'
                              }`}
                            >
                              <ThumbsDown className="w-3 h-3" /> Dislike ({c.dislikes.length})
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setOpenReplies((p) => ({ ...p, [c.id]: !repliesVisible }))
                              }
                              className="px-2.5 py-1 rounded-lg border border-[var(--ak-border)] cursor-pointer"
                            >
                              Reply ({c.replies.length})
                            </button>
                          </div>

                          <ParticipationControls
                            compact
                            isOwner={c.authorUid === currentUser.uid}
                            isAdmin={isAdminUser}
                            hasChildParticipation={commentHasChild}
                            editLog={c.editLog}
                            initialMedia={{ text: c.text, ...(c.media || {}) }}
                            onSaveEdit={(nextMedia, summary) => {
                              setNewsPosts((prev) =>
                                prev.map((x) => {
                                  if (x.id !== post.id) return x;
                                  const updated: NewsPost = {
                                    ...x,
                                    comments: x.comments.map((cm) =>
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
                                  void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
                                  return updated;
                                })
                              );
                              showToast('Comment updated & logged.', 'success');
                            }}
                            onDelete={() => {
                              setNewsPosts((prev) =>
                                prev.map((x) => {
                                  if (x.id !== post.id) return x;
                                  const updated: NewsPost = {
                                    ...x,
                                    comments: x.comments.filter((cm) => cm.id !== c.id),
                                  };
                                  void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
                                  return updated;
                                })
                              );
                              showToast('Deleted comment.', 'info');
                            }}
                            onReport={(reason) =>
                              submitReport(
                                'NewsComment',
                                `${post.id}::${c.id}`,
                                c.text,
                                reason
                              )
                            }
                          />

                          {/* Replies */}
                          {repliesVisible && (
                            <div className="pl-3 sm:pl-4 space-y-2 pt-1">
                              {sortedReplies.map((rep) => {
                                const repLiked = rep.likes.includes(currentUser.uid);
                                const repDisliked = rep.dislikes.includes(currentUser.uid);
                                const repHasChild =
                                  rep.likes.filter((u) => u !== rep.authorUid).length > 0 ||
                                  rep.dislikes.length > 0;
                                return (
                                  <div
                                    key={rep.id}
                                    className="p-2.5 rounded-lg border border-[var(--ak-border)] space-y-1.5"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <UserBadge
                                        uid={rep.authorUid}
                                        name={rep.authorName}
                                        uin={rep.authorUin}
                                        avatarUrl={rep.authorAvatar}
                                        compact
                                      />
                                      <span className="opacity-60 font-mono-num">
                                        {new Date(rep.createdAt).toLocaleString()}
                                      </span>
                                    </div>
                                    <p className="text-xs whitespace-pre-wrap">{rep.text}</p>
                                    <MediaBlock media={rep.media} compact />
                                    {rep.taggedUids.length > 0 && (
                                      <div className="flex flex-wrap gap-1 text-[11px]">
                                        {rep.taggedUids.map((tUid) => (
                                          <button
                                            key={tUid}
                                            type="button"
                                            onClick={() => openProfileModal(tUid)}
                                            className="px-1.5 py-0.5 rounded bg-[#C5A059]/20 border border-[#C5A059] cursor-pointer"
                                          >
                                            @{tUid}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleLikeReply(post.id, c.id, rep.id, true)
                                        }
                                        className={`px-2 py-0.5 rounded border inline-flex items-center gap-1 cursor-pointer font-mono-num ${
                                          repLiked
                                            ? 'ak-gold-btn border-transparent'
                                            : 'border-[var(--ak-border)]'
                                        }`}
                                      >
                                        <ThumbsUp className="w-3 h-3" /> {rep.likes.length}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleLikeReply(post.id, c.id, rep.id, false)
                                        }
                                        className={`px-2 py-0.5 rounded border inline-flex items-center gap-1 cursor-pointer font-mono-num ${
                                          repDisliked
                                            ? 'border-red-500 text-red-500 font-bold'
                                            : 'border-[var(--ak-border)]'
                                        }`}
                                      >
                                        <ThumbsDown className="w-3 h-3" /> {rep.dislikes.length}
                                      </button>
                                    </div>
                                    <ParticipationControls
                                      compact
                                      isOwner={rep.authorUid === currentUser.uid}
                                      isAdmin={isAdminUser}
                                      hasChildParticipation={repHasChild}
                                      editLog={rep.editLog}
                                      initialMedia={{ text: rep.text, ...(rep.media || {}) }}
                                      onSaveEdit={(nextMedia, summary) => {
                                        setNewsPosts((prev) =>
                                          prev.map((x) => {
                                            if (x.id !== post.id) return x;
                                            const updated: NewsPost = {
                                              ...x,
                                              comments: x.comments.map((cm) =>
                                                cm.id !== c.id
                                                  ? cm
                                                  : {
                                                      ...cm,
                                                      replies: cm.replies.map((r) =>
                                                        r.id !== rep.id
                                                          ? r
                                                          : {
                                                              ...r,
                                                              text: nextMedia.text || r.text,
                                                              media: {
                                                                ...nextMedia,
                                                                text: undefined,
                                                              },
                                                              editLog: [
                                                                ...(r.editLog || []),
                                                                {
                                                                  editedAt:
                                                                    new Date().toISOString(),
                                                                  editorName:
                                                                    currentUser.displayName,
                                                                  editorUin: currentUser.uin,
                                                                  summary,
                                                                  previousText: r.text,
                                                                },
                                                              ],
                                                            }
                                                      ),
                                                    }
                                              ),
                                            };
                                            void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
                                            return updated;
                                          })
                                        );
                                        showToast('Reply updated & logged.', 'success');
                                      }}
                                      onDelete={() => {
                                        setNewsPosts((prev) =>
                                          prev.map((x) => {
                                            if (x.id !== post.id) return x;
                                            const updated: NewsPost = {
                                              ...x,
                                              comments: x.comments.map((cm) =>
                                                cm.id !== c.id
                                                  ? cm
                                                  : {
                                                      ...cm,
                                                      replies: cm.replies.filter(
                                                        (r) => r.id !== rep.id
                                                      ),
                                                    }
                                              ),
                                            };
                                            void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
                                            return updated;
                                          })
                                        );
                                        showToast('Deleted reply.', 'info');
                                      }}
                                      onReport={(reason) =>
                                        submitReport(
                                          'NewsReply',
                                          `${post.id}::${c.id}::${rep.id}`,
                                          rep.text,
                                          reason
                                        )
                                      }
                                    />
                                  </div>
                                );
                              })}

                              {/* Reply Composer */}
                              <div className="space-y-1.5 pt-1">
                                <div className="flex flex-wrap gap-1.5">
                                  <input
                                    type="text"
                                    value={replyInputs[c.id] || ''}
                                    onChange={(e) =>
                                      setReplyInputs((p) => ({ ...p, [c.id]: e.target.value }))
                                    }
                                    placeholder="Reply to comment (@UID to notify)..."
                                    className="flex-1 min-w-[160px] px-2.5 py-1 rounded-lg border border-[var(--ak-border)] bg-transparent"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setShowReplyMedia((p) => ({
                                        ...p,
                                        [c.id]: !p[c.id],
                                      }))
                                    }
                                    className="px-2 py-1 rounded-lg border border-[var(--ak-border)] cursor-pointer"
                                  >
                                    {showReplyMedia[c.id] ? 'Hide Media' : '+ Media'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAddReply(post, c)}
                                    className="ak-gold-btn px-2.5 py-1 rounded-lg cursor-pointer"
                                  >
                                    Reply
                                  </button>
                                </div>
                                {renderTagPicker(
                                  c.id,
                                  replyTaggedUids[c.id] || [],
                                  setReplyTaggedUids,
                                  replyUidInput,
                                  setReplyUidInput
                                )}
                                {showReplyMedia[c.id] && (
                                  <MediaAttachmentFields
                                    compact
                                    value={replyMedia[c.id] || {}}
                                    onChange={(m) =>
                                      setReplyMedia((p) => ({ ...p, [c.id]: m }))
                                    }
                                  />
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </article>
            );
          })}

          {rankedPosts.length === 0 && (
            <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-8 text-center text-sm opacity-70">
              No news items match the current filter. Click "Post News" to publish a report.
            </div>
          )}
        </div>

        {/* Right Column: Ranked People & Ranked Comments */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Ranked People */}
          <div className="ak-gold-container rounded-2xl p-4 space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-[#9C7A35]" />
              {rankTab === 'new'
                ? 'Ranked People — Most Recent Participation'
                : 'Ranked People — Most Participation'}
            </h3>
            <p className="text-[11px] opacity-80">
              {rankTab === 'new'
                ? 'Creators ranked by the latest participation in their content.'
                : 'Creators ranked by total votes, comments, replies, and likes in their content.'}
            </p>
            <div className="space-y-2">
              {rankedPeople.map((person, idx) => (
                <div
                  key={person.uid}
                  className="bg-white/80 text-[#1A1610] rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-num font-bold text-[#9C7A35] shrink-0">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPersonFilterUid(person.uid)}
                      className="text-left min-w-0 cursor-pointer hover:underline"
                    >
                      <div className="font-bold truncate">{person.name}</div>
                      <div className="text-[11px] opacity-70 font-mono-num">
                        {person.uin} · {person.uid}
                      </div>
                    </button>
                  </div>
                  <div className="text-right shrink-0 font-mono-num text-[11px]">
                    {rankTab === 'new' ? (
                      <span>{new Date(person.latestParticipationMs).toLocaleTimeString()}</span>
                    ) : (
                      <span className="font-bold">{person.totalParticipation} interactions</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Ranked Comments */}
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#C5A059]" />
              {rankTab === 'new'
                ? 'Ranked Comments — Newest on Top'
                : 'Ranked Comments — Most Liked on Top'}
            </h3>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {rankedCommentsSpotlight.length === 0 ? (
                <p className="text-xs opacity-65">No comments yet.</p>
              ) : (
                rankedCommentsSpotlight.map(({ post, comment }, idx) => (
                  <div
                    key={comment.id}
                    className="p-2.5 rounded-xl border border-[var(--ak-border)] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num font-bold text-[#C5A059]">
                        #{idx + 1} · {comment.authorName}
                      </span>
                      <span className="font-mono-num opacity-75">
                        {rankTab === 'new'
                          ? new Date(comment.createdAt).toLocaleTimeString()
                          : `${comment.likes.length} Likes / ${comment.dislikes.length} Dislikes`}
                      </span>
                    </div>
                    <p className="line-clamp-2 opacity-90">{comment.text}</p>
                    <p className="text-[11px] opacity-65 truncate">On: {post.title}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
