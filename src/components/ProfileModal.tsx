import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  HeartHandshake,
  MapPin,
  Share2,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Video,
  X,
  Award,
  Bell,
  FileText,
  Briefcase,
  GraduationCap,
  Target,
  Sparkles,
  Plus,
  Trash2,
  ExternalLink,
  Printer,
  Save,
  Shield,
  FlaskConical,
  Lock,
  DollarSign,
  MessageCircle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAkrmna } from '../context/AkrmnaContext';
import { ASSETS } from '../data/seedData';
import { ServiceLogMatcher } from './ServiceLogMatcher';
import { CertificatePreviewModal } from './CertificatePreviewModal';
import { MediaBlock, resolveDisplayImageUrl, sanitizeHttpUrl } from './MediaBlock';
import {
  computeAvailabilityMatch,
  evaluateRecognitionAntiCheat,
  parseThreeWords,
  resolveAppreciationConfirmation,
} from '../lib/serviceMatcher';
import {
  aggregateEntryQaSummary,
  calculateEntryCompleteness,
  QA_KARAM_CRITERIA_DEFS,
} from '../lib/qaCalculations';
import type { AkrmnaUser, AreaScope, CertificateRecord, UserResumeData } from '../types/akrmna';

function buildInitialResume(user?: {
  resume?: UserResumeData;
  publicContact?: string;
  district?: string;
  city?: string;
  country?: string;
  resumeSummary?: string;
}): UserResumeData {
  if (user?.resume) {
    return {
      contact: user.resume.contact || user.publicContact || '',
      address:
        user.resume.address ||
        [user.district, user.city, user.country].filter(Boolean).join(', '),
      summary: user.resume.summary || user.resumeSummary || '',
      targetedJobs: user.resume.targetedJobs || [],
      experiences: user.resume.experiences || [],
      education: user.resume.education || [],
      skills: user.resume.skills || [],
    };
  }
  return {
    contact: user?.publicContact || '',
    address: [user?.district, user?.city, user?.country].filter(Boolean).join(', '),
    summary: user?.resumeSummary || '',
    targetedJobs: [],
    experiences: [],
    education: [],
    skills: [],
  };
}

export const ProfileModal: React.FC = () => {
  const {
    profileModalUid,
    openProfileModal,
    users,
    setUsers,
    currentUser,
    isSignedIn,
    isAdminUser,
    requireAuth,
    updateCurrentUser,
    saveLiveVerificationPhoto,
    recognitions,
    setRecognitions,
    mapPins,
    associations,
    doctorProfiles,
    marketplaceListings,
    rooms,
    educationLessons,
    interestPosts,
    peaceCandidates,
    peaceTasks,
    notifyTaggedUsers,
    payKaram,
    unverifiedKaram,
    verifiedUnclaimedKaram,
    voteServiceRecognition,
    tagVerifierLater,
    claimVerifiedKaram,
    submitReport,
    syncRecordToFirestore,
    setActiveSection,
    setFocusedShareItem,
    sharePost,
    showToast,
    ledger,
    adminConfig,
    reconcilePendingKaram,
    qaEntries,
    qaProjects,
    qaResults,
    qaSubjects,
    qaContributions,
    qaInventions,
    qaLicenses,
    qaRoyaltyPayouts,
    qaCertificates,
    qaSubjectApplications,
    withdrawQaSubjectApplication,
    currentUserQaRoles,
    openQaEntryById,
    openQaCertificateModal,
    openPrivateChat,
    mutedChatUids,
    toggleMuteChatUser,
  } = useAkrmna();

  const [tab, setTab] = useState<'overview' | 'resume' | 'pictures' | 'recognitions' | 'certificates' | 'research' | 'notifications'>('overview');
  const [editing, setEditing] = useState(false);
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);

  // Camera live capture state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);

  // Recognition & Service Log Matcher form
  const [sentiment, setSentiment] = useState<'good' | 'bad'>('good');
  const [serviceWords, setServiceWords] = useState('City Health Care');
  const [serviceAreaScope, setServiceAreaScope] = useState<AreaScope>('City');
  const [noNeedInArea, setNoNeedInArea] = useState(false);
  const [appreciation, setAppreciation] = useState(6);
  const [availability, setAvailability] = useState(3);
  const [workHours, setWorkHours] = useState(4);
  const [selectedPersonUid, setSelectedPersonUid] = useState('');
  const [lateTagDrafts, setLateTagDrafts] = useState<Record<string, string>>({});
  const [selectedEntityId, setSelectedEntityId] = useState(associations[0]?.id || '');
  const [selectedFamilyGroup, setSelectedFamilyGroup] = useState(currentUser.familyGroup || '');
  const [selectedDoctorUid, setSelectedDoctorUid] = useState(doctorProfiles[0]?.doctorUid || '');
  const [extraSynonyms, setExtraSynonyms] = useState<string[]>([]);
  const [recComment, setRecComment] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const [fetchedUser, setFetchedUser] = useState<AkrmnaUser | null>(null);

  // Edit profile state — match by UID or UIN, falling back to on-demand public profile fetch
  const localMatchedUser = profileModalUid
    ? users.find(
        (u) =>
          u.uid === profileModalUid ||
          u.uin.toUpperCase() === profileModalUid.toUpperCase()
      )
    : undefined;
  const user =
    localMatchedUser ||
    (fetchedUser && fetchedUser.uid === profileModalUid ? fetchedUser : undefined);

  const [editDraft, setEditDraft] = useState({
    displayName: '',
    country: '',
    city: '',
    district: '',
    nationality: '',
    familyGroup: '',
    bio: '',
    serviceProfile: '',
    resumeSummary: '',
    publicContact: '',
    socialLink: '',
    introVideoUrl: '',
  });

  // Editable Resume Builder state
  const [resumeDraft, setResumeDraft] = useState<UserResumeData>(() => buildInitialResume(user));
  const [newJob, setNewJob] = useState({ title: '', industryOrScope: '', notes: '', referenceUrl: '' });
  const [newExp, setNewExp] = useState({ role: '', organization: '', period: '', description: '', referenceUrl: '' });
  const [newEdu, setNewEdu] = useState({ degree: '', institution: '', period: '', details: '', referenceUrl: '' });
  const [newSkill, setNewSkill] = useState({ name: '', level: 'Advanced', referenceUrl: '' });
  const [savingResume, setSavingResume] = useState(false);

  useEffect(() => {
    setResumeDraft(buildInitialResume(user));
    setEditing(false);
    setTab('overview');
  }, [profileModalUid, user?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let cancelled = false;
    if (!profileModalUid || localMatchedUser || profileModalUid === 'guest') {
      setFetchedUser(null);
      return;
    }
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'users_public', profileModalUid));
        if (cancelled) return;
        if (snap.exists()) {
          const pub = snap.data() as Partial<AkrmnaUser>;
          setFetchedUser({
            uid: pub.uid || snap.id,
            uin: pub.uin || 'UIN-2',
            email: '',
            displayName: pub.displayName || 'Akrmna Member',
            avatarUrl: pub.avatarUrl || ASSETS.certificateSeal,
            country: pub.country || 'Global',
            city: pub.city || '',
            district: pub.district || '',
            nationality: pub.nationality || '',
            familyGroup: pub.familyGroup || 'Community Member',
            bio: pub.bio || '',
            serviceProfile: pub.serviceProfile || '',
            resumeSummary: pub.resumeSummary || '',
            resume: pub.resume,
            publicContact: pub.publicContact || '',
            socialLinks: Array.isArray(pub.socialLinks) ? pub.socialLinks : [],
            introVideoUrl: pub.introVideoUrl,
            roles: Array.isArray(pub.roles) ? pub.roles : ['member'],
            isEmergencyRespondent: Boolean(pub.isEmergencyRespondent),
            isVerified: Boolean(pub.isVerified),
            isBlocked: Boolean(pub.isBlocked),
            isMock: Boolean(pub.isMock),
            balanceKaram: 0,
            monthlyIncomeKaram: 0,
            monthlyObligationsKaram: 0,
            inactivityDaysThreshold: 365,
            wealthSuccessors: [],
            pictureHistory: [],
            savedHealthGuideIds: [],
            enrolledCourseIds: [],
            earnedCertificates: [],
            notifications: [],
            masteryHours: { faith: 0, technology: 0, service: 0, health: 0, family: 0, community: 0, creativity: 0, home: 0 },
            leadershipHours: { faith: 0, technology: 0, service: 0, health: 0, family: 0, community: 0, creativity: 0, home: 0 },
            createdAt: typeof pub.createdAt === 'string' ? pub.createdAt : new Date().toISOString(),
          });
        } else {
          showToast('Member profile is unavailable.', 'info');
          openProfileModal(null);
        }
      } catch {
        if (!cancelled) {
          showToast('Could not load member profile right now.', 'info');
          openProfileModal(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profileModalUid, localMatchedUser]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!profileModalUid || !user) return null;
  const isSelf = isSignedIn && user.uid === currentUser.uid;
  const displayedResume = isSelf ? resumeDraft : buildInitialResume(user);
  const profileShareUrl = `${window.location.origin}/?profile=${encodeURIComponent(user.uid)}`;

  const handleCloseProfile = () => {
    stopCamera();
    openProfileModal(null);
    if (window.location.search.includes('profile=')) {
      try {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.delete('profile');
        const cleaned = `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`;
        window.history.replaceState({}, '', cleaned || '/');
      } catch {
        // ignore URL cleanup error
      }
    }
  };

  const handleShareProfile = async (preferCopyOnly = false) => {
    if (!preferCopyOnly && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${user.displayName} (${user.uin}) — Akrmna Profile`,
          text: `${user.displayName} (${user.uin}) on Akrmna`,
          url: profileShareUrl,
        });
        showToast('Profile shared.', 'success');
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(profileShareUrl);
        showToast('Profile share link copied to clipboard.', 'success');
        return;
      }
    } catch {
      // fall through to textarea fallback
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = profileShareUrl;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('Profile share link copied to clipboard.', 'success');
    } catch {
      showToast(`Profile Link: ${profileShareUrl}`, 'info');
    }
  };

  const persistResume = async (next: UserResumeData, toastMsg?: string) => {
    setResumeDraft(next);
    setSavingResume(true);
    try {
      await updateCurrentUser({
        resume: next,
        publicContact: next.contact,
        resumeSummary: next.summary,
      });
      if (toastMsg) showToast(toastMsg, 'success');
    } finally {
      setSavingResume(false);
    }
  };

  const startEdit = () => {
    setEditDraft({
      displayName: user.displayName,
      country: user.country,
      city: user.city,
      district: user.district,
      nationality: user.nationality,
      familyGroup: user.familyGroup,
      bio: user.bio,
      serviceProfile: user.serviceProfile,
      resumeSummary: user.resumeSummary,
      publicContact: user.publicContact,
      socialLink: user.socialLinks[0] || '',
      introVideoUrl: user.introVideoUrl || '',
    });
    setEditing(true);
  };

  const saveEdit = async () => {
    await updateCurrentUser({
      displayName: editDraft.displayName,
      country: editDraft.country,
      city: editDraft.city,
      district: editDraft.district,
      nationality: editDraft.nationality,
      familyGroup: editDraft.familyGroup,
      bio: editDraft.bio,
      serviceProfile: editDraft.serviceProfile,
      resumeSummary: editDraft.resumeSummary,
      publicContact: editDraft.publicContact,
      socialLinks: editDraft.socialLink ? [editDraft.socialLink] : [],
      introVideoUrl: editDraft.introVideoUrl,
    });
    setEditing(false);
    showToast('Profile & location updated.', 'success');
  };

  const startCamera = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast('Live camera access is not supported in this browser context.', 'error');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      showToast('Camera permission denied or unavailable. Allow camera access to take a live picture.', 'error');
    }
  };

  const captureLivePhoto = async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
      showToast('Camera preview is not ready yet. Please wait a second and try again.', 'error');
      return;
    }

    let dataUrl = '';
    let thumbUrl = '';
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    }
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 72;
    thumbCanvas.height = 54;
    const tctx = thumbCanvas.getContext('2d');
    if (tctx) {
      tctx.drawImage(video, 0, 0, thumbCanvas.width, thumbCanvas.height);
      thumbUrl = thumbCanvas.toDataURL('image/jpeg', 0.45);
    }

    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      showToast('Could not capture live camera frame. Please retry.', 'error');
      return;
    }

    stopCamera();
    if (user.uid === currentUser.uid) {
      await saveLiveVerificationPhoto(dataUrl, thumbUrl);
    } else {
      const newEntry = {
        id: `pic-${Date.now()}`,
        imageUrl: dataUrl,
        capturedAt: new Date().toISOString(),
        note: `Live Camera Verification #${user.pictureHistory.length + 1}`,
      };
      const nextHistory = [newEntry, ...user.pictureHistory];
      const nextAvatar = thumbUrl.length <= 980 ? thumbUrl : user.avatarUrl;
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === user.uid
            ? { ...u, avatarUrl: nextAvatar, pictureHistory: nextHistory }
            : u
        )
      );
      showToast('Live verification photo added to immutable Picture History Log.', 'success');
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const handleSubmitRecognition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recComment.trim()) return;
    const parsed = parseThreeWords(serviceWords);
    if (!parsed.isValid || !parsed.hasValidScope || !parsed.hasValidIndustry) {
      showToast('Use 3 words: <Scope: Global/Country/City/District/House> <One-Word Industry> <Action>.', 'error');
      return;
    }

    const availMatch = computeAvailabilityMatch({
      serviceWordsRaw: serviceWords,
      areaScope: serviceAreaScope,
      location: {
        country: user.country,
        city: user.city,
        district: user.district,
        house: user.familyGroup,
      },
      allPeopleServe: noNeedInArea,
      extraSynonyms,
      users,
      marketplaceListings,
      associations,
      doctorProfiles,
      mapPins,
      recognitions,
      rooms,
    });
    const calculatedAvail = availMatch.computedScore;
    const finalAvail = Math.min(10, Math.max(1, Number(availability || calculatedAvail)));
    const isAvailOverride = finalAvail !== calculatedAvail;

    const confirmRes = resolveAppreciationConfirmation({
      appreciationScore: appreciation,
      areaScope: availMatch.areaScope,
      currentUser,
      users,
      associations,
      doctorProfiles,
      peaceCandidates,
      selectedPersonUid: selectedPersonUid || (isSelf ? '' : user.uid),
      selectedEntityId,
      selectedFamilyGroup,
      selectedDoctorUid,
      selectedAvailability: finalAvail,
      calculatedAvailability: calculatedAvail,
    });

    const clampedHours = Math.min(12, Math.max(0.5, workHours));
    const antiCheat = evaluateRecognitionAntiCheat({
      fromUser: currentUser,
      toUser: user,
      appreciationScore: appreciation,
      workHours: clampedHours,
      availabilityScore: finalAvail,
      sentiment,
      confirmationRes: confirmRes,
      recognitions,
      peaceTasks,
      users,
      peaceCandidates,
    });
    if (!antiCheat.allowed) {
      showToast(antiCheat.blockReason || 'Anti-cheat policy blocked this submission.', 'error');
      return;
    }

    const karamVal = antiCheat.karamVal;
    const rec: typeof recognitions[number] = {
      id: `rec-${Date.now()}`,
      fromUid: currentUser.uid,
      fromUin: currentUser.uin,
      fromName: currentUser.displayName,
      toUid: user.uid,
      toUin: user.uin,
      toName: user.displayName,
      sentiment,
      appreciationScore: appreciation,
      availabilityScore: finalAvail,
      calculatedAvailabilityScore: calculatedAvail,
      availabilityOverrideRequested: isAvailOverride,
      areaLeaderApprovalUid: confirmRes.areaLeaderApprovalUid,
      areaLeaderApprovalLabel: confirmRes.areaLeaderApprovalLabel,
      workHours: clampedHours,
      karamGenerated: karamVal,
      serviceWords: parsed.normalized,
      serviceIndustry: parsed.industryWord || undefined,
      serviceAction: parsed.actionWord || undefined,
      areaScope: availMatch.areaScope,
      matchedProviderCount: availMatch.scopeCount,
      matchedMeaningTerms: availMatch.matchedMeaningTerms,
      confirmationTargetType: confirmRes.targetType,
      confirmationRuleLabel: confirmRes.ruleLabel,
      taggedConfirmationIds: antiCheat.taggedUids,
      taggedConfirmationLabels: antiCheat.taggedLabels,
      notifiedUids: antiCheat.notifyUids,
      confirmedByUids: [],
      deniedByUids: [],
      requiresMajority: confirmRes.majorityRequired,
      minConfirmationsRequired: antiCheat.minConfirmationsRequired,
      collusionFlagReason: antiCheat.collusionFlagReason,
      recipientCredited: false,
      noConfirmationNeeded: confirmRes.noConfirmationNeeded,
      confirmationStatus: confirmRes.noConfirmationNeeded
        ? 'Help Requested (No Confirmation Needed)'
        : 'Pending Confirmation',
      comment: recComment.trim(),
      createdAt: new Date().toISOString(),
      isMock: false,
    };
    setRecognitions((prev) => [rec, ...prev]);
    void syncRecordToFirestore(
      'recognition_record',
      rec.id,
      rec.serviceWords || rec.comment.slice(0, 40),
      rec,
      false,
      rec.fromUid
    );
    if (antiCheat.notifyUids.length > 0) {
      notifyTaggedUsers(
        antiCheat.notifyUids,
        `Service Log (${parsed.normalized})`,
        `${confirmRes.ruleLabel} · ${karamVal} Karam (Awaiting Confirmation)`
      );
    }
    setRecComment('');
    showToast(
      confirmRes.noConfirmationNeeded
        ? 'Work help request broadcast to area entities.'
        : karamVal > 0
          ? `Service Log posted (+${karamVal} K in Unverified Karam) — can't deal until tagged verifier confirms.`
          : 'Recognition feedback posted for confirmation.',
      'success'
    );
  };

  const userPins = mapPins.filter((p) => p.ownerUid === user.uid);
  const userLessons = educationLessons.filter((l) => l.ownerUid === user.uid);
  const userInterestPosts = [...interestPosts]
    .filter((p) => p.ownerUid === user.uid || p.ownerUin.toUpperCase() === user.uin.toUpperCase())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const receivedRecognitions = recognitions.filter((r) => r.toUid === user.uid);
  const givenRecognitions = recognitions.filter((r) => r.fromUid === user.uid);

  const unlockCertificate = async (certId: string, certName: string) => {
    const ok = await payKaram({
      toUin: 'AKRMNA-TREASURY',
      toName: 'Akrmna Certification Authority',
      amountKaram: 50,
      type: 'CertificateUnlock',
      description: `Unlock certificate: ${certName}`,
      scope: 'Global',
    });
    if (!ok) return;
    if (user.uid === currentUser.uid) {
      await updateCurrentUser({
        earnedCertificates: user.earnedCertificates.map((c) =>
          c.id === certId ? { ...c, unlocked: true } : c
        ),
      });
    } else {
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === user.uid
            ? {
                ...u,
                earnedCertificates: u.earnedCertificates.map((c) =>
                  c.id === certId ? { ...c, unlocked: true } : c
                ),
              }
            : u
        )
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2.5 sm:p-5 overflow-y-auto overscroll-contain"
      onClick={handleCloseProfile}
    >
      <div
        className="w-full max-w-4xl ak-surface border rounded-xl shadow-2xl overflow-hidden my-auto max-h-[calc(100dvh-1.25rem)] sm:max-h-[90dvh] flex flex-col min-w-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="ak-gold-container px-4 sm:px-5 py-3 sm:py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={resolveDisplayImageUrl(user.avatarUrl) || ASSETS.certificateSeal}
              alt={user.displayName}
              referrerPolicy="no-referrer"
              onError={(e) => {
                const img = e.currentTarget;
                if (img.dataset.fallbackApplied) return;
                img.dataset.fallbackApplied = '1';
                img.src = ASSETS.certificateSeal;
              }}
              className="w-14 h-14 rounded-full object-cover border-2 border-[#96722D]"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-cinzel font-bold text-lg sm:text-xl truncate">{user.displayName}</h2>
                <span className="font-mono-num text-xs font-semibold">{user.uin}</span>
                {user.isVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                  </span>
                )}
              </div>
              <p className="text-xs ak-container-muted truncate">
                {user.nationality} · {user.district}, {user.city}, {user.country}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleShareProfile(false)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#96722D]/60 bg-white/75 text-[#1A1610] hover:bg-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title="Share Profile Link"
            >
              <Share2 className="w-3.5 h-3.5 text-[#96722D]" /> Share Profile
            </button>
            {isSelf ? (
              <button
                type="button"
                onClick={() => (editing ? setEditing(false) : startEdit())}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold ak-gold-btn cursor-pointer whitespace-nowrap shrink-0"
              >
                {editing ? 'Cancel Edit' : 'Edit Profile'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!requireAuth('send a direct private message')) return;
                    handleCloseProfile();
                    openPrivateChat(user.uid);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold ak-gold-btn inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Direct Message
                </button>
                <button
                  type="button"
                  onClick={() => void toggleMuteChatUser(user.uid, user.displayName)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                    mutedChatUids.includes(user.uid)
                      ? 'border-amber-500/70 bg-amber-500/15 text-amber-800 hover:bg-amber-500/25'
                      : 'border-[var(--ak-border)] hover:border-[#C5A059]'
                  }`}
                  title={mutedChatUids.includes(user.uid) ? 'Unmute private messages from this user' : 'Mute private messages from this user'}
                >
                  {mutedChatUids.includes(user.uid) ? (
                    <><Volume2 className="w-3.5 h-3.5" /> Unmute</>
                  ) : (
                    <><VolumeX className="w-3.5 h-3.5" /> Mute</>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!requireAuth('request a live video verification call')) return;
                    showToast(`Video verification call request sent to ${user.displayName} & Admin.`, 'info');
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#C5A059] hover:bg-[#C5A059]/10 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Video className="w-3.5 h-3.5" /> Video Verify
                </button>
                <button
                  type="button"
                  onClick={() => submitReport('User', user.uid, user.displayName, 'Profile verification audit requested')}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-red-600/50 text-red-700 hover:bg-red-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Report
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleCloseProfile}
              aria-label="Close profile"
              className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-[var(--ak-border)] overflow-x-auto text-xs font-medium">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'resume', label: isSelf ? 'Resume Builder' : 'Resume & Credentials' },
            { id: 'pictures', label: `Live Picture Log (${user.pictureHistory.length})` },
            { id: 'recognitions', label: `Recognitions (${receivedRecognitions.length})` },
            { id: 'certificates', label: `Certificates (${user.earnedCertificates.length})` },
            { id: 'research', label: 'Research Dashboard' },
            ...(isSelf ? [{ id: 'notifications', label: `Notifications (${user.notifications.length})` }] : []),
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                tab === t.id ? 'ak-gold-btn' : 'hover:opacity-80'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {editing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {currentUser.locationCooldownUntil &&
                !isAdminUser &&
                Date.now() < new Date(currentUser.locationCooldownUntil).getTime() && (
                  <div className="sm:col-span-2 p-3 rounded-lg border border-amber-500/60 bg-amber-500/10 text-xs flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      <strong>30-Day Location Lock Active:</strong> Country, City, District, and Family Group can be changed again on{' '}
                      <strong>{new Date(currentUser.locationCooldownUntil).toLocaleDateString()}</strong>.
                    </span>
                  </div>
                )}
              {[
                { key: 'displayName', label: 'Full Name' },
                { key: 'nationality', label: 'Nationality (Peace Election Eligibility)' },
                { key: 'country', label: 'Country (Current Location)' },
                { key: 'city', label: 'City' },
                { key: 'district', label: 'District' },
                { key: 'familyGroup', label: 'Family Group' },
                { key: 'publicContact', label: 'Public Contact Info' },
                { key: 'socialLink', label: 'Social / Website Link' },
                { key: 'introVideoUrl', label: 'Introduction Video URL' },
                { key: 'serviceProfile', label: 'Service Profile' },
              ].map((f) => (
                <label key={f.key} className="block space-y-1">
                  <span className="text-xs font-medium ak-text-muted">{f.label}</span>
                  <input
                    type="text"
                    value={(editDraft as Record<string, string>)[f.key] || ''}
                    onChange={(e) => setEditDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                  />
                </label>
              ))}
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs font-medium ak-text-muted">Bio</span>
                <textarea
                  rows={2}
                  value={editDraft.bio}
                  onChange={(e) => setEditDraft((d) => ({ ...d, bio: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs font-medium ak-text-muted">Resume & Qualifications</span>
                <textarea
                  rows={3}
                  value={editDraft.resumeSummary}
                  onChange={(e) => setEditDraft((d) => ({ ...d, resumeSummary: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </label>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2 rounded-lg border border-[var(--ak-border)] text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveEdit}
                  className="px-4 py-2 rounded-lg text-xs font-semibold ak-gold-btn cursor-pointer"
                >
                  Save Profile & Location
                </button>
              </div>
            </div>
          ) : tab === 'overview' ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="ak-gold-container-soft rounded-xl p-4 space-y-1">
                  <div className="text-xs ak-container-muted">Service Profile</div>
                  <div className="text-sm font-semibold">{user.serviceProfile || 'Member'}</div>
                </div>
                <div className="ak-gold-container-soft rounded-xl p-4 space-y-1">
                  <div className="text-xs ak-container-muted">Public Contact & Links</div>
                  <div className="text-sm font-medium break-all">{user.publicContact || 'Not listed'}</div>
                  {user.socialLinks.map((lnk) => {
                    const safeHref = sanitizeHttpUrl(lnk);
                    return safeHref ? (
                      <a key={lnk} href={safeHref} target="_blank" rel="noopener noreferrer" className="text-xs underline block truncate">
                        {lnk}
                      </a>
                    ) : null;
                  })}
                </div>
                <div className="ak-gold-container-soft rounded-xl p-4 space-y-1">
                  <div className="text-xs ak-container-muted">Total Mastery Hours</div>
                  <div className="text-xl font-bold font-mono-num">
                    {Object.values(user.masteryHours).reduce((a, b) => a + b, 0).toLocaleString()} h
                  </div>
                  {isSelf && (
                    <div className="text-[11px] font-mono-num ak-container-muted pt-1 space-y-0.5">
                      <div>
                        Verified Spendable: <strong>{user.balanceKaram.toLocaleString()} K</strong>
                      </div>
                      <div className="text-amber-700 dark:text-amber-300 font-semibold">
                        Unverified: <strong>{unverifiedKaram.toLocaleString()} K</strong> (Can&apos;t Deal Until Verified)
                      </div>
                      {verifiedUnclaimedKaram > 0 && (
                        <div className="text-emerald-700 dark:text-emerald-300 font-semibold">
                          Verified Ready to Claim: <strong>{verifiedUnclaimedKaram.toLocaleString()} K</strong>
                        </div>
                      )}
                      {(user.lockedTrialKaram || 0) > 0 && (
                        <div>Trial (Fees Only): <strong>{user.lockedTrialKaram} K</strong></div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Shareable Profile Link */}
              <div className="p-3.5 rounded-xl border border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-semibold text-[#B89246]">Share Profile Link</div>
                  <div className="font-mono-num ak-text-muted break-all">{profileShareUrl}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleShareProfile(true)}
                  className="px-3 py-1.5 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1.5 hover:bg-[#C5A059]/10 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Copy className="w-3.5 h-3.5 text-[#B89246]" /> Copy Profile Link
                </button>
              </div>

              {/* Current Interest Network Posts (What They Are Looking For) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold flex items-center gap-1.5">
                    <HeartHandshake className="w-4 h-4 text-[#B89246]" /> Current Interest Network Posts ({userInterestPosts.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      handleCloseProfile();
                      setActiveSection('networking');
                    }}
                    className="px-3 py-1 rounded-md border border-[#C5A059] text-xs font-semibold cursor-pointer hover:bg-[#C5A059]/10 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" /> {isSelf ? 'Manage in Network' : 'Open Interest Network'}
                  </button>
                </div>
                {userInterestPosts.length === 0 ? (
                  <p className="text-xs ak-text-muted">
                    {isSelf
                      ? 'You have no active Interest Network posts yet. Publish what you are and what you are looking for in the Interest Network.'
                      : `${user.displayName} has no active Interest Network posts right now.`}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {userInterestPosts.map((post) => (
                      <div key={post.id} className="p-3.5 rounded-xl border border-[var(--ak-border)] space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#C5A059]">
                            {post.interestCategory} · {post.scope} · {post.paymentType}
                          </span>
                          <span className="font-mono-num ak-text-muted">
                            {post.optionalPrice !== undefined && post.optionalPrice > 0
                              ? `${post.optionalPrice} K · `
                              : ''}
                            {new Date(post.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="space-y-1 text-sm">
                          <p>
                            <strong>I&apos;m:</strong> {post.iAm}
                          </p>
                          <p>
                            <strong>Looking For:</strong> {post.lookingFor}
                          </p>
                          {post.obligation && (
                            <p className="text-xs opacity-75">
                              <strong>Obligation:</strong> {post.obligation}
                            </p>
                          )}
                        </div>
                        <MediaBlock media={post.media} compact />
                        <div className="pt-2 border-t border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void sharePost({
                                section: 'networking',
                                itemId: post.id,
                                title: post.lookingFor,
                                summary: post.iAm,
                              })
                            }
                            className="px-2.5 py-1 rounded border border-[var(--ak-border)] font-medium inline-flex items-center gap-1 hover:border-[#C5A059] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Share2 className="w-3 h-3" /> Share
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFocusedShareItem({ section: 'networking', itemId: post.id, nonce: Date.now() });
                              handleCloseProfile();
                              setActiveSection('networking');
                            }}
                            className="px-2.5 py-1 rounded ak-gold-btn font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" /> {isSelf ? 'View Post' : 'Open & Respond'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#B89246]" /> Biography & Resume Snapshot
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('resume')}
                    className="px-3 py-1 rounded-md border border-[#C5A059] text-xs font-semibold cursor-pointer hover:bg-[#C5A059]/10"
                  >
                    {isSelf ? 'Open Resume Builder' : 'View Full Resume'}
                  </button>
                </div>
                <p className="text-sm leading-relaxed">{user.bio}</p>
                {displayedResume.summary && (
                  <div className="p-3.5 rounded-lg border border-[var(--ak-border)] text-sm space-y-2">
                    <div>{displayedResume.summary}</div>
                    <div className="text-xs ak-text-muted font-mono-num">
                      {displayedResume.targetedJobs.length} Targeted Jobs · {displayedResume.experiences.length} Experiences · {displayedResume.education.length} Education · {displayedResume.skills.length} Skills
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider ak-text-muted flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> Pinned Map Items ({userPins.length})
                  </h4>
                  {userPins.length === 0 ? (
                    <p className="text-xs ak-text-muted">No active pins on map.</p>
                  ) : (
                    <ul className="space-y-1.5 text-sm">
                      {userPins.map((p) => (
                        <li key={p.id} className="p-2.5 rounded-lg border border-[var(--ak-border)] flex justify-between gap-2">
                          <span className="truncate font-medium">{p.title}</span>
                          <span className="text-xs ak-text-muted shrink-0">{p.kind}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider ak-text-muted">
                    Published Knowledge Lessons ({userLessons.length})
                  </h4>
                  {userLessons.length === 0 ? (
                    <p className="text-xs ak-text-muted">No lessons published yet.</p>
                  ) : (
                    <ul className="space-y-1.5 text-sm">
                      {userLessons.map((l) => (
                        <li key={l.id} className="p-2.5 rounded-lg border border-[var(--ak-border)]">
                          <div className="font-medium">{l.title}</div>
                          <div className="text-xs ak-text-muted">{l.path.subject} · {l.path.category}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          ) : tab === 'resume' ? (
            <div className="space-y-5 text-sm">
              {/* Header Bar */}
              <div className="ak-gold-container rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-cinzel font-bold text-base">
                    {isSelf ? 'Interactive Resume Builder' : `${user.displayName} — Curriculum Vitae`}
                  </h3>
                  <p className="text-xs ak-container-muted">
                    Attached to profile & Forces of The Peace applications with verifiable reference links per entry.
                  </p>
                </div>
                {isSelf && (
                  <button
                    type="button"
                    disabled={savingResume}
                    onClick={() => void persistResume(resumeDraft, 'Resume saved to your public profile.')}
                    className="ak-gold-btn px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" /> {savingResume ? 'Saving...' : 'Save Resume'}
                  </button>
                )}
              </div>

              {/* 1. Attached Contact, Address & Summary */}
              <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider ak-text-muted">
                  Contact, Address & Executive Summary
                </div>
                {isSelf ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="block space-y-1">
                      <span className="font-semibold">Attached Contact</span>
                      <input
                        type="text"
                        placeholder="Email, phone, or verified contact handle..."
                        value={resumeDraft.contact}
                        onChange={(e) => setResumeDraft((r) => ({ ...r, contact: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-semibold">Address / Area Location</span>
                      <input
                        type="text"
                        placeholder="District, City, Country..."
                        value={resumeDraft.address}
                        onChange={(e) => setResumeDraft((r) => ({ ...r, address: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                    </label>
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="font-semibold">Professional Summary</span>
                      <textarea
                        rows={3}
                        placeholder="Summarize your background, civic readiness, and core mission..."
                        value={resumeDraft.summary}
                        onChange={(e) => setResumeDraft((r) => ({ ...r, summary: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="space-y-2 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <span className="ak-text-muted block">Contact</span>
                        <span className="font-semibold">{displayedResume.contact || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="ak-text-muted block">Address</span>
                        <span className="font-semibold">{displayedResume.address || 'Not provided'}</span>
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed pt-1 border-t border-[var(--ak-border)]">
                      {displayedResume.summary || 'No resume summary provided yet.'}
                    </p>
                  </div>
                )}
              </div>

              {/* 2. Targeted Jobs */}
              <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-sm flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-[#B89246]" /> Targeted Jobs ({displayedResume.targetedJobs.length})
                  </h4>
                </div>
                {displayedResume.targetedJobs.length === 0 ? (
                  <p className="text-xs ak-text-muted">No targeted jobs added yet.</p>
                ) : (
                  <div className="space-y-2">
                    {displayedResume.targetedJobs.map((job) => {
                      const refUrl = sanitizeHttpUrl(job.referenceUrl);
                      return (
                        <div key={job.id} className="p-3 rounded-lg border border-[var(--ak-border)] flex items-start justify-between gap-3 text-xs">
                          <div className="space-y-1 min-w-0">
                            <div className="font-bold text-sm">{job.title}</div>
                            {job.industryOrScope && (
                              <div className="ak-text-muted font-medium">{job.industryOrScope}</div>
                            )}
                            {job.notes && <p className="opacity-85">{job.notes}</p>}
                            {refUrl && (
                              <a
                                href={refUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#B89246] underline break-all"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" /> Reference Link
                              </a>
                            )}
                          </div>
                          {isSelf && (
                            <button
                              type="button"
                              onClick={() => {
                                const next: UserResumeData = {
                                  ...resumeDraft,
                                  targetedJobs: resumeDraft.targetedJobs.filter((x) => x.id !== job.id),
                                };
                                void persistResume(next, 'Targeted job removed.');
                              }}
                              className="p-1.5 rounded border border-red-500/40 text-red-500 hover:bg-red-500/10 cursor-pointer shrink-0"
                              title="Remove targeted job"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {isSelf && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[var(--ak-border)] text-xs">
                    <input
                      type="text"
                      placeholder="Targeted job title (e.g., Peace Judge / Systems Architect)"
                      value={newJob.title}
                      onChange={(e) => setNewJob((j) => ({ ...j, title: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <input
                      type="text"
                      placeholder="Industry or Area Scope (e.g., Justice · City)"
                      value={newJob.industryOrScope}
                      onChange={(e) => setNewJob((j) => ({ ...j, industryOrScope: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <input
                      type="text"
                      placeholder="Notes / availability details"
                      value={newJob.notes}
                      onChange={(e) => setNewJob((j) => ({ ...j, notes: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="Reference link (https://...)"
                        value={newJob.referenceUrl}
                        onChange={(e) => setNewJob((j) => ({ ...j, referenceUrl: e.target.value }))}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newJob.title.trim()) return;
                          const next: UserResumeData = {
                            ...resumeDraft,
                            targetedJobs: [
                              ...resumeDraft.targetedJobs,
                              {
                                id: `tj-${Date.now()}`,
                                title: newJob.title.trim(),
                                industryOrScope: newJob.industryOrScope.trim() || undefined,
                                notes: newJob.notes.trim() || undefined,
                                referenceUrl: newJob.referenceUrl.trim() || undefined,
                              },
                            ],
                          };
                          setNewJob({ title: '', industryOrScope: '', notes: '', referenceUrl: '' });
                          void persistResume(next, 'Targeted job added.');
                        }}
                        className="px-3 py-1.5 rounded-lg ak-gold-btn font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Experience */}
              <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-3">
                <h4 className="font-semibold text-sm flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-[#B89246]" /> Experience ({displayedResume.experiences.length})
                </h4>
                {displayedResume.experiences.length === 0 ? (
                  <p className="text-xs ak-text-muted">No experience entries added yet.</p>
                ) : (
                  <div className="space-y-2">
                    {displayedResume.experiences.map((exp) => {
                      const refUrl = sanitizeHttpUrl(exp.referenceUrl);
                      return (
                        <div key={exp.id} className="p-3 rounded-lg border border-[var(--ak-border)] flex items-start justify-between gap-3 text-xs">
                          <div className="space-y-1 min-w-0">
                            <div className="font-bold text-sm">{exp.role}</div>
                            <div className="ak-text-muted font-medium">
                              {exp.organization} · <span className="font-mono-num">{exp.period}</span>
                            </div>
                            {exp.description && <p className="opacity-85">{exp.description}</p>}
                            {refUrl && (
                              <a
                                href={refUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#B89246] underline break-all"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" /> Reference Link
                              </a>
                            )}
                          </div>
                          {isSelf && (
                            <button
                              type="button"
                              onClick={() => {
                                const next: UserResumeData = {
                                  ...resumeDraft,
                                  experiences: resumeDraft.experiences.filter((x) => x.id !== exp.id),
                                };
                                void persistResume(next, 'Experience removed.');
                              }}
                              className="p-1.5 rounded border border-red-500/40 text-red-500 hover:bg-red-500/10 cursor-pointer shrink-0"
                              title="Remove experience"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {isSelf && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--ak-border)] text-xs">
                    <input
                      type="text"
                      placeholder="Role / Position"
                      value={newExp.role}
                      onChange={(e) => setNewExp((x) => ({ ...x, role: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <input
                      type="text"
                      placeholder="Organization / Entity"
                      value={newExp.organization}
                      onChange={(e) => setNewExp((x) => ({ ...x, organization: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <input
                      type="text"
                      placeholder="Period (e.g., 2022–Present)"
                      value={newExp.period}
                      onChange={(e) => setNewExp((x) => ({ ...x, period: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <input
                      type="text"
                      placeholder="Key responsibilities & outcomes"
                      value={newExp.description}
                      onChange={(e) => setNewExp((x) => ({ ...x, description: e.target.value }))}
                      className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="Reference link (https://...)"
                        value={newExp.referenceUrl}
                        onChange={(e) => setNewExp((x) => ({ ...x, referenceUrl: e.target.value }))}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newExp.role.trim() || !newExp.organization.trim()) return;
                          const next: UserResumeData = {
                            ...resumeDraft,
                            experiences: [
                              ...resumeDraft.experiences,
                              {
                                id: `exp-${Date.now()}`,
                                role: newExp.role.trim(),
                                organization: newExp.organization.trim(),
                                period: newExp.period.trim() || 'Present',
                                description: newExp.description.trim() || undefined,
                                referenceUrl: newExp.referenceUrl.trim() || undefined,
                              },
                            ],
                          };
                          setNewExp({ role: '', organization: '', period: '', description: '', referenceUrl: '' });
                          void persistResume(next, 'Experience added.');
                        }}
                        className="px-3 py-1.5 rounded-lg ak-gold-btn font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Education */}
              <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-3">
                <h4 className="font-semibold text-sm flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-[#B89246]" /> Education ({displayedResume.education.length})
                </h4>
                {displayedResume.education.length === 0 ? (
                  <p className="text-xs ak-text-muted">No education entries added yet.</p>
                ) : (
                  <div className="space-y-2">
                    {displayedResume.education.map((ed) => {
                      const refUrl = sanitizeHttpUrl(ed.referenceUrl);
                      return (
                        <div key={ed.id} className="p-3 rounded-lg border border-[var(--ak-border)] flex items-start justify-between gap-3 text-xs">
                          <div className="space-y-1 min-w-0">
                            <div className="font-bold text-sm">{ed.degree}</div>
                            <div className="ak-text-muted font-medium">
                              {ed.institution} · <span className="font-mono-num">{ed.period}</span>
                            </div>
                            {ed.details && <p className="opacity-85">{ed.details}</p>}
                            {refUrl && (
                              <a
                                href={refUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#B89246] underline break-all"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" /> Reference Link
                              </a>
                            )}
                          </div>
                          {isSelf && (
                            <button
                              type="button"
                              onClick={() => {
                                const next: UserResumeData = {
                                  ...resumeDraft,
                                  education: resumeDraft.education.filter((x) => x.id !== ed.id),
                                };
                                void persistResume(next, 'Education entry removed.');
                              }}
                              className="p-1.5 rounded border border-red-500/40 text-red-500 hover:bg-red-500/10 cursor-pointer shrink-0"
                              title="Remove education entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {isSelf && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--ak-border)] text-xs">
                    <input
                      type="text"
                      placeholder="Degree / Certificate"
                      value={newEdu.degree}
                      onChange={(e) => setNewEdu((ed) => ({ ...ed, degree: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <input
                      type="text"
                      placeholder="Institution / Academy"
                      value={newEdu.institution}
                      onChange={(e) => setNewEdu((ed) => ({ ...ed, institution: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <input
                      type="text"
                      placeholder="Period (e.g., 2016–2020)"
                      value={newEdu.period}
                      onChange={(e) => setNewEdu((ed) => ({ ...ed, period: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <input
                      type="text"
                      placeholder="Focus / Honors details"
                      value={newEdu.details}
                      onChange={(e) => setNewEdu((ed) => ({ ...ed, details: e.target.value }))}
                      className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="Reference link (https://...)"
                        value={newEdu.referenceUrl}
                        onChange={(e) => setNewEdu((ed) => ({ ...ed, referenceUrl: e.target.value }))}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newEdu.degree.trim() || !newEdu.institution.trim()) return;
                          const next: UserResumeData = {
                            ...resumeDraft,
                            education: [
                              ...resumeDraft.education,
                              {
                                id: `ed-${Date.now()}`,
                                degree: newEdu.degree.trim(),
                                institution: newEdu.institution.trim(),
                                period: newEdu.period.trim() || 'Completed',
                                details: newEdu.details.trim() || undefined,
                                referenceUrl: newEdu.referenceUrl.trim() || undefined,
                              },
                            ],
                          };
                          setNewEdu({ degree: '', institution: '', period: '', details: '', referenceUrl: '' });
                          void persistResume(next, 'Education added.');
                        }}
                        className="px-3 py-1.5 rounded-lg ak-gold-btn font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Skills */}
              <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-3">
                <h4 className="font-semibold text-sm flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#B89246]" /> Skills & Reference Links ({displayedResume.skills.length})
                </h4>
                {displayedResume.skills.length === 0 ? (
                  <p className="text-xs ak-text-muted">No skills added yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {displayedResume.skills.map((sk) => {
                      const refUrl = sanitizeHttpUrl(sk.referenceUrl);
                      return (
                        <div key={sk.id} className="p-2.5 rounded-lg border border-[var(--ak-border)] flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-bold truncate">{sk.name}</div>
                            <div className="ak-text-muted">
                              {sk.level || 'Proficient'}
                              {refUrl && (
                                <>
                                  {' · '}
                                  <a
                                    href={refUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#B89246] underline inline-flex items-center gap-0.5"
                                  >
                                    Reference <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                </>
                              )}
                            </div>
                          </div>
                          {isSelf && (
                            <button
                              type="button"
                              onClick={() => {
                                const next: UserResumeData = {
                                  ...resumeDraft,
                                  skills: resumeDraft.skills.filter((x) => x.id !== sk.id),
                                };
                                void persistResume(next, 'Skill removed.');
                              }}
                              className="p-1.5 rounded border border-red-500/40 text-red-500 hover:bg-red-500/10 cursor-pointer shrink-0"
                              title="Remove skill"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {isSelf && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--ak-border)] text-xs">
                    <input
                      type="text"
                      placeholder="Skill name (e.g., Mediation Law)"
                      value={newSkill.name}
                      onChange={(e) => setNewSkill((s) => ({ ...s, name: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                    />
                    <select
                      value={newSkill.level}
                      onChange={(e) => setNewSkill((s) => ({ ...s, level: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                    >
                      <option value="Starter">Starter</option>
                      <option value="Proficient">Proficient</option>
                      <option value="Advanced">Advanced</option>
                      <option value="Expert">Expert</option>
                    </select>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="Reference link (https://...)"
                        value={newSkill.referenceUrl}
                        onChange={(e) => setNewSkill((s) => ({ ...s, referenceUrl: e.target.value }))}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newSkill.name.trim()) return;
                          const next: UserResumeData = {
                            ...resumeDraft,
                            skills: [
                              ...resumeDraft.skills,
                              {
                                id: `sk-${Date.now()}`,
                                name: newSkill.name.trim(),
                                level: newSkill.level,
                                referenceUrl: newSkill.referenceUrl.trim() || undefined,
                              },
                            ],
                          };
                          setNewSkill({ name: '', level: 'Advanced', referenceUrl: '' });
                          void persistResume(next, 'Skill added.');
                        }}
                        className="px-3 py-1.5 rounded-lg ak-gold-btn font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : tab === 'pictures' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm ak-text-muted">
                  Live camera captures prevent duplicate or impersonated accounts. Every verification photo remains in the immutable log.
                </p>
                {isSelf && !cameraActive && (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="px-4 py-2 rounded-lg text-xs font-semibold ak-gold-btn inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" /> Take Live Picture
                  </button>
                )}
              </div>

              {cameraActive && (
                <div className="p-4 rounded-xl border border-[#C5A059] space-y-3">
                  <video ref={videoRef} autoPlay playsInline className="w-full max-w-md rounded-lg bg-black" />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={captureLivePhoto}
                      className="px-4 py-2 rounded-lg text-xs font-semibold ak-gold-btn cursor-pointer"
                    >
                      Capture & Save to History Log
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-4 py-2 rounded-lg text-xs border border-[var(--ak-border)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {user.pictureHistory.map((pic) => (
                  <div key={pic.id} className="rounded-xl border border-[var(--ak-border)] overflow-hidden">
                    <img
                      src={resolveDisplayImageUrl(pic.imageUrl) || ASSETS.certificateSeal}
                      alt={pic.note}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fallbackApplied) return;
                        img.dataset.fallbackApplied = '1';
                        img.src = ASSETS.certificateSeal;
                      }}
                      className="w-full h-40 object-cover"
                    />
                    <div className="p-2.5 text-xs">
                      <div className="font-semibold">{pic.note}</div>
                      <div className="ak-text-muted font-mono-num">{new Date(pic.capturedAt).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'recognitions' ? (
            <div className="space-y-5">
              {!isSignedIn ? (
                <div className="ak-gold-container-soft rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span>Sign in with your Google account to submit service logs or recognize {user.displayName}.</span>
                  <button
                    type="button"
                    onClick={() => requireAuth(`recognize ${user.displayName}`)}
                    className="ak-gold-btn px-3 py-1.5 rounded-lg font-semibold cursor-pointer"
                  >
                    Sign in to Participate
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitRecognition} className="ak-gold-container-soft rounded-xl p-4 space-y-3">
                  <h4 className="text-sm font-semibold">
                    {isSelf
                      ? 'Provide Service Log (No Target UID Needed — Only Tag Verifies or Denies into Spendable Karam)'
                      : `Recognize ${user.displayName} (Calculates Karam Value)`}
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSentiment('good')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        sentiment === 'good' ? 'bg-emerald-700 text-white' : 'border border-[#C5A059]'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" /> Good Recognition
                    </button>
                    <button
                      type="button"
                      onClick={() => setSentiment('bad')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        sentiment === 'bad' ? 'bg-red-700 text-white' : 'border border-[#C5A059]'
                      }`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" /> Bad Recognition
                    </button>
                  </div>
                  <div className="text-xs">
                    <label className="block space-y-1">
                      <span className="font-medium">Work Hours (max 12h)</span>
                      <input
                        type="number"
                        min={0.5}
                        max={12}
                        step={0.5}
                        value={workHours}
                        onChange={(e) => setWorkHours(Number(e.target.value))}
                        className="w-36 px-2.5 py-1.5 rounded-lg border border-[#C5A059]/60 bg-white text-neutral-900"
                      />
                    </label>
                  </div>

                  <ServiceLogMatcher
                    compact
                    serviceWords={serviceWords}
                    onServiceWordsChange={setServiceWords}
                    areaScope={serviceAreaScope}
                    onAreaScopeChange={setServiceAreaScope}
                    noNeedInArea={noNeedInArea}
                    onNoNeedInAreaChange={setNoNeedInArea}
                    availability={availability}
                    onAvailabilityChange={setAvailability}
                    appreciation={appreciation}
                    onAppreciationChange={setAppreciation}
                    selectedPersonUid={selectedPersonUid || (isSelf ? '' : user.uid)}
                    onSelectedPersonUidChange={setSelectedPersonUid}
                    selectedEntityId={selectedEntityId}
                    onSelectedEntityIdChange={setSelectedEntityId}
                    selectedFamilyGroup={selectedFamilyGroup}
                    onSelectedFamilyGroupChange={setSelectedFamilyGroup}
                    selectedDoctorUid={selectedDoctorUid}
                    onSelectedDoctorUidChange={setSelectedDoctorUid}
                    extraSynonyms={extraSynonyms}
                    onExtraSynonymsChange={setExtraSynonyms}
                  />

                  <div className="text-xs font-mono-num font-semibold">
                    Computed Karam = ({workHours} × {appreciation}) ÷ {availability} ={' '}
                    {sentiment === 'good' ? ((workHours * appreciation) / Math.max(1, availability)).toFixed(2) : '0.00'} Karam
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Add service log / recognition comment..."
                      value={recComment}
                      onChange={(e) => setRecComment(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-lg border border-[#C5A059]/60 bg-white text-neutral-900 text-sm"
                    />
                    <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold ak-gold-btn cursor-pointer">
                      Submit
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider ak-text-muted">
                    People Who Recognized {user.displayName} ({receivedRecognitions.length})
                  </h4>
                  {receivedRecognitions.map((r) => {
                    const isTaggedVoter = r.taggedConfirmationIds
                      ? r.taggedConfirmationIds.includes(currentUser.uid)
                      : r.toUid === currentUser.uid;
                    const canVoteNow =
                      !r.noConfirmationNeeded &&
                      isSignedIn &&
                      isTaggedVoter &&
                      r.fromUid !== currentUser.uid &&
                      r.confirmationStatus === 'Pending Confirmation';
                    const hasConfirmed = r.confirmedByUids?.includes(currentUser.uid);
                    const hasDenied = r.deniedByUids?.includes(currentUser.uid);
                    const totalVoters = Math.max(1, r.taggedConfirmationIds?.length || 1);
                    const majorityNeeded =
                      r.minConfirmationsRequired || (r.requiresMajority ? Math.floor(totalVoters / 2) + 1 : 1);
                    const holdMs = r.claimableAfter ? new Date(r.claimableAfter).getTime() : 0;
                    const isEscrowHeld = Number.isFinite(holdMs) && Date.now() < holdMs;
                    return (
                      <div key={r.id} className="p-3 rounded-lg border border-[var(--ak-border)] space-y-2 text-sm">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-semibold">{r.fromName} ({r.fromUin})</span>
                          <span className={r.sentiment === 'good' ? 'text-emerald-600 font-semibold' : 'text-red-500 font-semibold'}>
                            {r.sentiment === 'good' ? `+${r.karamGenerated} Karam` : 'Negative Flag'}
                          </span>
                        </div>
                        {(r.serviceWords || r.confirmationRuleLabel) && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            {r.serviceWords && (
                              <span className="px-2 py-0.5 rounded bg-[#C5A059]/20 border border-[#C5A059] font-semibold">
                                {r.serviceWords}
                              </span>
                            )}
                            {r.confirmationStatus && (
                              <span
                                className={`px-2 py-0.5 rounded font-semibold ${
                                  r.confirmationStatus === 'Authenticated'
                                    ? 'bg-emerald-600/15 text-emerald-600'
                                    : r.confirmationStatus === 'Denied'
                                      ? 'bg-red-600/15 text-red-600'
                                      : r.confirmationStatus === 'Help Requested (No Confirmation Needed)'
                                        ? 'bg-sky-600/15 text-sky-600'
                                        : 'bg-amber-500/15 text-amber-600'
                                }`}
                              >
                                {r.confirmationStatus === 'Pending Confirmation'
                                  ? (r.taggedConfirmationIds?.length || 0) === 0
                                    ? 'Unverified (Pending Tag) — Stays Until Verified or Denied'
                                    : 'Pending Confirmation — Awaiting Verifier'
                                  : r.confirmationStatus}
                              </span>
                            )}
                            {r.availabilityOverrideRequested && (
                              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-400 font-semibold">
                                Avail {r.availabilityScore}/10 Override (Calc {r.calculatedAvailabilityScore}/10 · Area Leader)
                              </span>
                            )}
                          </div>
                        )}
                        {((r.taggedConfirmationIds?.length || 0) > 0 && !r.noConfirmationNeeded) && (
                          <p className="text-[11px] font-mono-num ak-text-muted">
                            {r.confirmationTargetType === 'area' || r.confirmationTargetType === 'entity'
                              ? 'Leader Verification'
                              : r.confirmationTargetType === 'beneficiary'
                                ? 'Beneficiary Vote'
                                : 'Quorum Vote'}
                            : {r.confirmedByUids?.length || 0} Confirm / {r.deniedByUids?.length || 0} Deny (Need {majorityNeeded}/{totalVoters})
                          </p>
                        )}
                        {r.workFocus && (
                          <p className="text-xs ak-text-muted">
                            <strong>Work Focus:</strong> {r.workFocus}
                            {r.dailyHourLogs && r.dailyHourLogs.length > 0 && (
                              <span> · {r.dailyHourLogs.length} daily logs ({r.workHours}h)</span>
                            )}
                          </p>
                        )}
                        {r.collusionFlagReason && (
                          <div className="p-2 rounded border border-amber-500/50 bg-amber-500/10 text-[11px] flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                            <span>{r.collusionFlagReason}</span>
                          </div>
                        )}
                        {r.taggedConfirmationLabels && r.taggedConfirmationLabels.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 text-[11px]">
                            <span className="ak-text-muted">{r.noConfirmationNeeded ? 'Help Tagged:' : 'Tagged Voters:'}</span>
                            {r.taggedConfirmationLabels.map((lbl, idx) => (
                              <span key={`${lbl}-${idx}`} className="px-1.5 py-0.5 rounded border border-[var(--ak-border)]">
                                {lbl}
                              </span>
                            ))}
                          </div>
                        )}
                        <p>{r.comment}</p>
                        {canVoteNow && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void voteServiceRecognition(r.id, 'confirm')}
                              className={`px-2.5 py-1 rounded text-xs inline-flex items-center gap-1 cursor-pointer ${
                                hasConfirmed ? 'bg-emerald-600 text-white font-semibold' : 'ak-gold-btn'
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3" /> {hasConfirmed ? 'Confirmed' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void voteServiceRecognition(r.id, 'deny')}
                              className={`px-2.5 py-1 rounded text-xs inline-flex items-center gap-1 cursor-pointer border ${
                                hasDenied ? 'bg-red-600 text-white border-red-600 font-semibold' : 'border-red-400 text-red-500'
                              }`}
                            >
                              {hasDenied ? 'Denied' : 'Deny'}
                            </button>
                          </div>
                        )}
                        {r.fromUid === currentUser.uid &&
                          !r.noConfirmationNeeded &&
                          r.confirmationStatus === 'Pending Confirmation' &&
                          (r.confirmedByUids?.length || 0) === 0 &&
                          (r.deniedByUids?.length || 0) === 0 && (() => {
                            const eligibleMembers = users.filter(
                              (u) => u.uid !== currentUser.uid && u.uid !== r.fromUid && !u.isBlocked && !u.isMock
                            );
                            const chosenUid = lateTagDrafts[r.id] || eligibleMembers[0]?.uid || '';
                            return (
                              <div className="pt-1.5 border-t border-[var(--ak-border)] flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="font-semibold text-amber-600">
                                  {(r.taggedConfirmationIds?.length || 0) === 0
                                    ? 'Tag Verifier Later:'
                                    : 'Update Tagged Verifier:'}
                                </span>
                                {eligibleMembers.length === 0 ? (
                                  <span className="ak-text-muted">
                                    No other members joined yet — tag them once they join to verify.
                                  </span>
                                ) : (
                                  <>
                                    <select
                                      value={chosenUid}
                                      onChange={(e) =>
                                        setLateTagDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                                      }
                                      className="px-2 py-1 rounded border border-[var(--ak-border)] bg-white text-neutral-900 text-[11px]"
                                    >
                                      {eligibleMembers.map((u) => (
                                        <option key={u.uid} value={u.uid}>
                                          {u.displayName} ({u.uin})
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (chosenUid) void tagVerifierLater(r.id, [chosenUid]);
                                      }}
                                      className="px-2.5 py-1 rounded ak-gold-btn text-[11px] cursor-pointer"
                                    >
                                      Tag to Verify
                                    </button>
                                  </>
                                )}
                              </div>
                            );
                          })()}
                        {isSelf && r.toUid === currentUser.uid && r.confirmationStatus === 'Authenticated' && r.karamGenerated > 0 && (
                          <div className="flex items-center gap-2 pt-1">
                            {r.recipientCredited ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Claimed +{r.karamGenerated} K
                              </span>
                            ) : isEscrowHeld ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                                <Clock className="w-3.5 h-3.5" /> 24h Escrow Hold · Claimable {new Date(holdMs).toLocaleString()}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void claimVerifiedKaram(r.id)}
                                className="px-2.5 py-1 rounded text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 cursor-pointer"
                              >
                                <ShieldCheck className="w-3.5 h-3.5" /> Claim +{r.karamGenerated} K
                              </button>
                            )}
                          </div>
                        )}
                        {r.reply && (
                          <div className="pl-3 border-l border-[#C5A059] text-xs ak-text-muted">
                            Reply: {r.reply}
                          </div>
                        )}
                      {isSelf && !r.reply && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Reply to recognition..."
                            value={replyDrafts[r.id] || ''}
                            onChange={(e) => setReplyDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                            className="flex-1 px-2.5 py-1 rounded border border-[var(--ak-border)] bg-transparent text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const txt = replyDrafts[r.id]?.trim();
                              if (!txt) return;
                              setRecognitions((prev) =>
                                prev.map((x) => {
                                  if (x.id !== r.id) return x;
                                  const updated = { ...x, reply: txt };
                                  void syncRecordToFirestore(
                                    'recognition_record',
                                    updated.id,
                                    updated.serviceWords || updated.comment.slice(0, 40),
                                    updated,
                                    Boolean(updated.isMock),
                                    updated.fromUid
                                  );
                                  return updated;
                                })
                              );
                            }}
                            className="px-2.5 py-1 rounded text-xs ak-gold-btn cursor-pointer"
                          >
                            Reply
                          </button>
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider ak-text-muted">
                    Recognized By {user.displayName} ({givenRecognitions.length})
                  </h4>
                  {givenRecognitions.length === 0 ? (
                    <p className="text-xs ak-text-muted">No outgoing recognitions recorded yet.</p>
                  ) : (
                    givenRecognitions.map((r) => (
                      <div key={r.id} className="p-3 rounded-lg border border-[var(--ak-border)] text-sm space-y-1.5">
                        <div className="flex justify-between items-center text-xs font-semibold">
                          <span>To: {r.toName} ({r.toUin})</span>
                          <span>{r.karamGenerated} Karam</span>
                        </div>
                        {r.confirmationStatus && (
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                              r.confirmationStatus === 'Authenticated'
                                ? 'bg-emerald-600/15 text-emerald-600'
                                : r.confirmationStatus === 'Denied'
                                  ? 'bg-red-600/15 text-red-600'
                                  : r.confirmationStatus === 'Help Requested (No Confirmation Needed)'
                                    ? 'bg-sky-600/15 text-sky-600'
                                    : 'bg-amber-500/15 text-amber-600'
                            }`}
                          >
                            {r.confirmationStatus === 'Pending Confirmation'
                              ? (r.taggedConfirmationIds?.length || 0) === 0
                                ? 'Unverified (Pending Tag) — Stays Until Verified or Denied'
                                : 'Pending Confirmation — Awaiting Verifier'
                              : r.confirmationStatus}
                          </span>
                        )}
                        <p className="text-xs ak-text-muted">{r.comment}</p>
                        {r.fromUid === currentUser.uid &&
                          !r.noConfirmationNeeded &&
                          r.confirmationStatus === 'Pending Confirmation' &&
                          (r.confirmedByUids?.length || 0) === 0 &&
                          (r.deniedByUids?.length || 0) === 0 && (() => {
                            const eligibleMembers = users.filter(
                              (u) => u.uid !== currentUser.uid && u.uid !== r.fromUid && !u.isBlocked && !u.isMock
                            );
                            const chosenUid = lateTagDrafts[r.id] || eligibleMembers[0]?.uid || '';
                            return (
                              <div className="pt-1 border-t border-[var(--ak-border)] flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="font-semibold text-amber-600">
                                  {(r.taggedConfirmationIds?.length || 0) === 0
                                    ? 'Tag Verifier Later:'
                                    : 'Update Tagged Verifier:'}
                                </span>
                                {eligibleMembers.length === 0 ? (
                                  <span className="ak-text-muted">No other members joined yet.</span>
                                ) : (
                                  <>
                                    <select
                                      value={chosenUid}
                                      onChange={(e) =>
                                        setLateTagDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                                      }
                                      className="px-2 py-1 rounded border border-[var(--ak-border)] bg-white text-neutral-900 text-[11px]"
                                    >
                                      {eligibleMembers.map((u) => (
                                        <option key={u.uid} value={u.uid}>
                                          {u.displayName} ({u.uin})
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (chosenUid) void tagVerifierLater(r.id, [chosenUid]);
                                      }}
                                      className="px-2.5 py-1 rounded ak-gold-btn text-[11px] cursor-pointer"
                                    >
                                      Tag to Verify
                                    </button>
                                  </>
                                )}
                              </div>
                            );
                          })()}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : tab === 'certificates' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {user.earnedCertificates.length === 0 ? (
                <p className="text-sm ak-text-muted">No certificates earned yet. Complete lessons or Mastery milestones.</p>
              ) : (
                    user.earnedCertificates.map((c) => (
                  <div key={c.id} className="ak-gold-container rounded-xl p-4 flex gap-3 items-start">
                    <img src={ASSETS.certificateSeal} alt="Certificate Seal" className="w-14 h-14 rounded-lg object-cover shrink-0" />
                    <div className="flex-1 min-w-0 space-y-1 text-xs">
                      <div className="font-cinzel font-bold text-sm">{c.certificateName}</div>
                      <div>Graduate: {c.studentName} ({c.studentUin})</div>
                      <div className="font-mono-num">UID: {c.studentUid || user.uid}</div>
                      <div>Course Author: {c.creatorName}</div>
                      <div className="font-mono-num">Score: {c.score}% · Graduated: {c.completionDate}</div>
                      <div className="font-mono-num opacity-75">ID: {c.verificationId}</div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => setPreviewCert({ ...c, studentUid: c.studentUid || user.uid })}
                          className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#FAF5E8]"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#96722D]" /> Print / Share
                        </button>
                        {!c.unlocked && isSelf && (
                          <button
                            type="button"
                            onClick={() => unlockCertificate(c.id, c.certificateName)}
                            className="px-3 py-1.5 rounded-lg ak-gold-btn inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Award className="w-3.5 h-3.5" /> Unlock Certificate (50 Karam)
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : tab === 'research' ? (() => {
            const targetUid = user.uid;
            const targetUinUpper = user.uin.toUpperCase();
            const isQaReviewerOrAdmin =
              isAdminUser ||
              currentUserQaRoles.includes('Reviewer') ||
              currentUserQaRoles.includes('Administrator');
            const myResearchEntries = qaEntries.filter(
              (e) =>
                (e.authorUid === targetUid || e.authorUin.toUpperCase() === targetUinUpper) &&
                (e.workflowStatus === 'Approved' || isSelf || isQaReviewerOrAdmin)
            );
            const myContributions = qaContributions.filter(
              (c) => c.contributorUid === targetUid || c.contributorUin.toUpperCase() === targetUinUpper
            );
            const approvedContributions = myContributions.filter((c) => c.status === 'Approved');
            const unclaimedQaKaram = approvedContributions
              .filter((c) => !c.rewardClaimed)
              .reduce((sum, c) => sum + (c.rewardKaram || 0), 0);
            const totalContribKaramEarned = approvedContributions.reduce(
              (sum, c) => sum + (c.rewardKaram || 0),
              0
            );
            const researchLedgerTx = ledger.filter(
              (tx) =>
                (tx.toUid === targetUid || tx.toUin?.toUpperCase() === targetUinUpper) &&
                (tx.type === 'QaStudentCompletion' ||
                  tx.type === 'QaContributionReward' ||
                  tx.type === 'PatentRoyalty')
            );
            const mySubjectApplications = qaSubjectApplications.filter(
              (a) => a.applicantUid === targetUid || a.applicantUin.toUpperCase() === targetUinUpper
            );
            const unclaimedSubjectKaram = mySubjectApplications
              .filter(
                (a) =>
                  (a.status === 'Approved' || a.status === 'Withdrawn') &&
                  !a.rewardClaimed &&
                  (a.awardedKaram || 0) > 0
              )
              .reduce((sum, a) => sum + (a.awardedKaram || 0), 0);
            const totalSubjectKaramEarned = mySubjectApplications
              .filter((a) => (a.status === 'Approved' || a.status === 'Withdrawn') && (a.awardedKaram || 0) > 0)
              .reduce((sum, a) => sum + (a.awardedKaram || 0), 0);
            const totalUnclaimedAllQa = Number((unclaimedQaKaram + unclaimedSubjectKaram).toFixed(2));
            const myCertificates = qaCertificates.filter(
              (cert) => cert.studentUid === targetUid || cert.studentUin.toUpperCase() === targetUinUpper
            );
            const rawMyInventions = qaInventions.filter(
              (inv) =>
                inv.inventorUid === targetUid ||
                inv.inventorUin.toUpperCase() === targetUinUpper ||
                inv.coInventors.some(
                  (ci) => ci.uid === targetUid || ci.uin.toUpperCase() === targetUinUpper
                )
            );
            const visibleInventions = rawMyInventions.filter((inv) => {
              if (!inv.isConfidential) return true;
              if (isSelf || isQaReviewerOrAdmin) return true;
              const viewerUid = currentUser.uid;
              return (
                inv.inventorUid === viewerUid ||
                inv.contributorUids.includes(viewerUid) ||
                inv.coInventors.some((ci) => ci.uid === viewerUid)
              );
            });
            const hiddenConfidentialCount = rawMyInventions.length - visibleInventions.length;
            const visibleInventionIds = new Set(visibleInventions.map((i) => i.id));
            const myLicenses = qaLicenses.filter(
              (lic) =>
                visibleInventionIds.has(lic.inventionId) ||
                ((isSelf || isQaReviewerOrAdmin) &&
                  (lic.licenseeUid === targetUid || lic.licenseeUin.toUpperCase() === targetUinUpper))
            );
            const myLicenseIds = new Set(myLicenses.map((l) => l.id));
            const myRoyaltySplits = qaRoyaltyPayouts
              .filter((p) => visibleInventionIds.has(p.inventionId) || myLicenseIds.has(p.licenseId))
              .flatMap((payout) =>
                payout.splits
                  .filter((sp) => sp.uid === targetUid || sp.uin.toUpperCase() === targetUinUpper)
                  .map((sp) => ({
                    payoutId: payout.id,
                    licenseId: payout.licenseId,
                    periodLabel: payout.notes || '20% Innovation Royalty Distribution',
                    recordedAt: payout.createdAt,
                    eligibleRevenueKaram: payout.eligibleRevenueKaram,
                    sharePct: sp.sharePct,
                    amountKaram: sp.amountKaram,
                    amountUsd: sp.amountUsd,
                    inventionTitle:
                      visibleInventions.find((i) => i.id === payout.inventionId)?.title || 'Licensed Innovation',
                  }))
              );
            const total20PctKaram = myRoyaltySplits.reduce((s, x) => s + x.amountKaram, 0);
            const total20PctUsd = myRoyaltySplits.reduce((s, x) => s + x.amountUsd, 0);
            const karamUsdRate = adminConfig.karamToUsd || 16;

            return (
              <div className="space-y-5">
                <div className="p-3.5 rounded-xl ak-gold-container flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 font-cinzel font-bold text-sm">
                      <FlaskConical className="w-4 h-4 text-[#96722D]" />
                      Student Research, Patent & Certification Dashboard
                    </div>
                    <p className="text-xs ak-container-muted mt-0.5">
                      Verified QA contributions, 7-criterion Karam rewards, internal Akrmna patent evaluations, 20% contractual licensing revenue, and official certificates.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      handleCloseProfile();
                      setActiveSection('qa_services');
                    }}
                    className="px-3 py-1.5 rounded-lg ak-gold-btn text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    Open QA & Services <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* 3. Karam Balance & 11. My 20% Earnings Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1">
                    <div className="text-[11px] uppercase tracking-wider ak-text-muted font-semibold">
                      Karam Balance
                    </div>
                    {isSelf ? (
                      <>
                        <div className="font-mono-num text-lg font-bold text-[#96722D]">
                          {user.balanceKaram.toFixed(2)} K
                        </div>
                        <div className="text-[11px] ak-text-muted">
                          ≈ ${(user.balanceKaram * karamUsdRate).toLocaleString()} USD
                        </div>
                        <div className="text-[10px] ak-text-muted font-mono-num">
                          Researcher Earned: {totalContribKaramEarned.toFixed(2)} K (Pending: {unclaimedQaKaram.toFixed(2)} K)
                        </div>
                        <div className="text-[10px] ak-text-muted font-mono-num">
                          Subject Participation: {totalSubjectKaramEarned.toFixed(2)} K (Pending: {unclaimedSubjectKaram.toFixed(2)} K)
                        </div>
                        {totalUnclaimedAllQa > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              void reconcilePendingKaram().then((credited) => {
                                showToast(
                                  credited > 0
                                    ? `Synced & credited ${credited.toFixed(2)} Karam from QA research & test subject rewards.`
                                    : 'No pending Karam rewards left to claim.',
                                  'success'
                                );
                              });
                            }}
                            className="mt-1 px-2.5 py-1 rounded ak-gold-btn text-[11px] cursor-pointer"
                          >
                            Sync & Claim {totalUnclaimedAllQa.toFixed(2)} K
                          </button>
                        )}
                      </>
                    ) : (
                      <div className="space-y-1 text-xs ak-text-muted">
                        <div>
                          Researcher QA Earned: <strong className="text-[var(--ak-text)] font-mono-num">{totalContribKaramEarned.toFixed(2)} K</strong>
                        </div>
                        <div>
                          Test Subject Participation: <strong className="text-[var(--ak-text)] font-mono-num">{totalSubjectKaramEarned.toFixed(2)} K</strong>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1">
                    <div className="text-[11px] uppercase tracking-wider ak-text-muted font-semibold">
                      My 20% Innovation Earnings
                    </div>
                    <div className="font-mono-num text-lg font-bold text-emerald-700">
                      {total20PctKaram.toFixed(2)} K
                    </div>
                    <div className="text-[11px] ak-text-muted">
                      ≈ ${total20PctUsd.toLocaleString()} USD across {myRoyaltySplits.length} royalty payout(s)
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1">
                    <div className="text-[11px] uppercase tracking-wider ak-text-muted font-semibold">
                      Research & Contributions
                    </div>
                    <div className="font-mono-num text-lg font-bold">
                      {myResearchEntries.length} Entries · {myContributions.length} Contribs
                    </div>
                    <div className="text-[11px] ak-text-muted">
                      {approvedContributions.length} approved by QA Reviewer
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border border-[var(--ak-border)] space-y-1">
                    <div className="text-[11px] uppercase tracking-wider ak-text-muted font-semibold">
                      Innovations & Certificates
                    </div>
                    <div className="font-mono-num text-lg font-bold">
                      {visibleInventions.length} Patents · {myCertificates.filter((c) => c.status === 'Active').length} Certs
                    </div>
                    <div className="text-[11px] ak-text-muted">
                      {myLicenses.length} licensing agreement(s)
                    </div>
                  </div>
                </div>

                {/* 1. My Research */}
                <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-cinzel font-bold text-sm">1. My Research Entries ({myResearchEntries.length})</h3>
                    <span className="text-[11px] ak-text-muted">Click any entry to inspect QA & contributions</span>
                  </div>
                  {myResearchEntries.length === 0 ? (
                    <p className="text-xs ak-text-muted">No authored QA research entries yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {myResearchEntries.map((entry) => {
                        const comp = calculateEntryCompleteness(entry);
                        const qaSum = aggregateEntryQaSummary(entry.id, qaProjects, qaResults, qaSubjects);
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => {
                              handleCloseProfile();
                              setActiveSection('qa_services');
                              openQaEntryById(entry.id);
                            }}
                            className="text-left p-3 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] transition-colors space-y-1 cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-num text-[11px] font-bold text-[#96722D]">{entry.sourceNumber}</span>
                              <span className="text-[11px] px-1.5 py-0.5 rounded bg-black/5 font-semibold">{entry.workflowStatus}</span>
                            </div>
                            <div className="font-semibold text-xs truncate">{entry.name}</div>
                            <div className="text-[11px] ak-text-muted">
                              {entry.category} · Completeness {comp.completenessPct}% · Tested: {qaSum.metrics.evaluatedCount} ({qaSum.metrics.successRatePct !== null ? `${qaSum.metrics.successRatePct}%` : 'Untested'})
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2. Research Contributions & 12. Quality Assurance Results */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-2.5">
                    <h3 className="font-cinzel font-bold text-sm">2. Research Contributions ({myContributions.length})</h3>
                    {myContributions.length === 0 ? (
                      <p className="text-xs ak-text-muted">No student research contributions submitted yet.</p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {myContributions.map((c) => (
                          <div key={c.id} className="p-2.5 rounded-lg border border-[var(--ak-border)] text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold truncate">{c.entryName}</span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                  c.status === 'Approved'
                                    ? 'bg-emerald-600/15 text-emerald-700'
                                    : c.status === 'Rejected'
                                      ? 'bg-red-600/15 text-red-700'
                                      : 'bg-amber-500/15 text-amber-700'
                                }`}
                              >
                                {c.status}
                              </span>
                            </div>
                            <div className="text-[11px] ak-text-muted">
                              {c.entrySourceNumber} · Kind: {c.contributionKind} · Target: {c.targetFieldKeys.join(', ') || 'General'}
                            </div>
                            <div className="flex items-center justify-between text-[11px] font-mono-num">
                              <span>Weighted Quality: {c.weightedScore ?? 'Pending'}/10</span>
                              <span className="font-bold text-[#96722D]">Reward: {c.rewardKaram ? `${c.rewardKaram} K` : 'Pending'}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-2.5">
                    <h3 className="font-cinzel font-bold text-sm">12. Quality Assurance Results</h3>
                    {myContributions.filter((c) => c.evaluationScores).length === 0 && myResearchEntries.length === 0 ? (
                      <p className="text-xs ak-text-muted">No evaluated QA scores recorded yet.</p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1 text-xs">
                        {myContributions
                          .filter((c) => c.evaluationScores)
                          .map((c) => (
                            <div key={`qa-${c.id}`} className="p-2.5 rounded-lg border border-[var(--ak-border)] space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold truncate">{c.entryName}</span>
                                <span className="font-mono-num text-[11px] font-bold">
                                  Score {c.weightedScore}/10
                                  {c.practicalExamScore !== undefined ? ` · Practical ${c.practicalExamScore}%` : ''}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[10px]">
                                {QA_KARAM_CRITERIA_DEFS.map((def) => (
                                  <div key={def.key} className="px-1.5 py-0.5 rounded bg-black/5 flex items-center justify-between">
                                    <span className="truncate">{def.label}</span>
                                    <strong className="font-mono-num ml-1">{c.evaluationScores?.[def.key] ?? 0}</strong>
                                  </div>
                                ))}
                              </div>
                              {c.practicalAssessmentResult && (
                                <div className="text-[11px] text-emerald-700 font-semibold">
                                  Practical Competency: {c.practicalAssessmentResult}
                                </div>
                              )}
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. Karam History (Researcher vs Test Subject Participation Separated) */}
                <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-cinzel font-bold text-sm">4. QA Karam History (Researcher vs. Test Subject Participation)</h3>
                    <div className="flex flex-wrap gap-2 text-[11px] font-mono-num">
                      <span className="px-2 py-0.5 rounded bg-[#C5A059]/15 text-[#96722D] font-semibold">
                        Researcher: {totalContribKaramEarned.toFixed(2)} K
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-600/15 text-emerald-700 font-semibold">
                        Test Subject Participation: {totalSubjectKaramEarned.toFixed(2)} K
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider ak-text-muted">
                        Researcher Contributions & Completions
                      </div>
                      {researchLedgerTx.length === 0 && approvedContributions.length === 0 ? (
                        <p className="text-xs ak-text-muted">No researcher Karam rewards recorded yet.</p>
                      ) : (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                          {researchLedgerTx.map((tx) => (
                            <div key={tx.id} className="p-2 rounded-lg border border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-semibold">{tx.type}</span>
                                <span className="ak-text-muted ml-2">{tx.description}</span>
                              </div>
                              <div className="font-mono-num font-bold text-[#96722D]">
                                +{tx.amountKaram.toFixed(2)} K · {new Date(tx.createdAt).toLocaleDateString()}
                              </div>
                            </div>
                          ))}
                          {approvedContributions
                            .filter((c) => !researchLedgerTx.some((tx) => tx.description?.includes(c.id)))
                            .map((c) => (
                              <div key={`cr-${c.id}`} className="p-2 rounded-lg border border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="font-semibold">QaContributionReward</span>
                                  <span className="ak-text-muted ml-2">{c.entryName} ({c.entrySourceNumber})</span>
                                </div>
                                <div className="font-mono-num font-bold text-[#96722D]">
                                  +{Number(c.rewardKaram || 0).toFixed(2)} K · {c.rewardClaimed ? 'Claimed' : 'Ready to Claim'}
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider ak-text-muted">
                        Test Subject Participation Rewards (Result-Independent)
                      </div>
                      {mySubjectApplications.filter((a) => (a.awardedKaram || 0) > 0).length === 0 ? (
                        <p className="text-xs ak-text-muted">
                          No test subject participation Karam credited yet. Rewards follow pre-agreed participation rules independent of study outcome.
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                          {mySubjectApplications
                            .filter((a) => (a.awardedKaram || 0) > 0)
                            .map((app) => (
                              <div key={`sr-${app.id}`} className="p-2 rounded-lg border border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="font-semibold text-emerald-700">QaSubjectReward</span>
                                  <span className="ak-text-muted ml-2">
                                    {app.applicationCode} · {app.entryName} ({app.rewardRuleApplied})
                                  </span>
                                </div>
                                <div className="font-mono-num font-bold text-emerald-700">
                                  +{Number(app.awardedKaram || 0).toFixed(2)} K · {app.rewardClaimed ? 'Credited' : 'Ready to Claim'}
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 5. My Certificates & 6. Certificate Verification Links */}
                <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-2.5">
                  <h3 className="font-cinzel font-bold text-sm">
                    5 & 6. My Certificates & Verification Links ({myCertificates.length})
                  </h3>
                  {myCertificates.length === 0 ? (
                    <p className="text-xs ak-text-muted">
                      No QA student certificates issued yet. Complete approved research entries, pass Practical Competency assessments, or publish verified innovations.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {myCertificates.map((cert) => (
                        <div key={cert.id} className="ak-gold-container rounded-xl p-3.5 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-cinzel font-bold text-sm">{cert.certificateCategory}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                cert.status === 'Active'
                                  ? 'bg-emerald-600/20 text-emerald-900'
                                  : 'bg-red-600/20 text-red-900'
                              }`}
                            >
                              {cert.status}
                            </span>
                          </div>
                          <div>Field: <strong>{cert.entryName}</strong> · Verified by {cert.verifiedByName}</div>
                          <div className="font-mono-num text-[11px]">
                            ID: {cert.certificateNumber} · Issued: {new Date(cert.certificationDate).toLocaleDateString()}
                          </div>
                          {cert.certificateCategory === 'Healthcare Research Certificate' && (
                            <p className="text-[10px] text-amber-950 bg-amber-500/20 px-2 py-1 rounded">
                              Research knowledge certificate only — does not authorize clinical diagnosis, prescribing, or regulated practice.
                            </p>
                          )}
                          <div className="text-[11px] font-mono-num break-all bg-white/70 text-[#1A1610] px-2 py-1 rounded border border-[#96722D]/30">
                            {cert.verificationUrl}
                          </div>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => openQaCertificateModal(cert.certificateNumber)}
                              className="px-2.5 py-1 rounded ak-gold-btn text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Award className="w-3 h-3" /> Open Diploma
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(cert.verificationUrl);
                                showToast('Verification link copied to clipboard.', 'success');
                              }}
                              className="px-2.5 py-1 rounded border border-[#96722D] bg-white text-[#1A1610] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" /> Copy Verification Link
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 7. My Innovations, 8. Patent Check Results, 9. Patent Status */}
                <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-cinzel font-bold text-sm flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-[#96722D]" />
                      7, 8 & 9. My Innovations, Internal Akrmna Patent Checks & Status ({visibleInventions.length})
                    </h3>
                    {hiddenConfidentialCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 font-semibold">
                        <Lock className="w-3 h-3" /> {hiddenConfidentialCount} Confidential Pre-Publication record(s) protected
                      </span>
                    )}
                  </div>
                  {visibleInventions.length === 0 ? (
                    <p className="text-xs ak-text-muted">
                      {hiddenConfidentialCount > 0
                        ? 'This researcher holds confidential pre-publication inventions restricted to authorized inventors and reviewers.'
                        : 'No submitted inventions yet.'}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {visibleInventions.map((inv) => (
                        <div key={inv.id} className="p-3 rounded-lg border border-[var(--ak-border)] text-xs space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-semibold flex items-center gap-1.5">
                              {inv.isConfidential && <Lock className="w-3.5 h-3.5 text-amber-600" />}
                              <span>{inv.title}</span>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-[#C5A059]/20 text-[#96722D] font-semibold text-[11px]">
                              {inv.patentStatus}
                            </span>
                          </div>
                          <p className="text-[11px] ak-text-muted">{inv.originalityAssessment}</p>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] ak-text-muted">
                            <span>Internal Registry Checked: <strong>{inv.saipChecked ? 'Yes' : 'No'}</strong></span>
                            <span>Internal Matches: <strong>{inv.similarInventions.length}</strong></span>
                            <span>Independent Exam: <strong>{inv.independentVerified ? 'Verified' : 'Pending'}</strong></span>
                            {inv.filingOrGrantNumber && (
                              <span className="font-mono-num">Ref: <strong>{inv.filingOrGrantNumber}</strong></span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="px-2.5 py-1 rounded border border-[var(--ak-border)] text-[11px] inline-flex items-center gap-1 ak-text-muted">
                              <Shield className="w-3 h-3 text-[#96722D]" /> Internal Akrmna Patent Registry
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                handleCloseProfile();
                                setActiveSection('qa_services');
                                openQaEntryById(inv.entryId);
                              }}
                              className="px-2.5 py-1 rounded ak-gold-btn text-[11px] cursor-pointer"
                            >
                              View Invention & Licensing
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 10. Licensing Revenue & 11. My 20% Earnings Ledger */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-2.5">
                    <h3 className="font-cinzel font-bold text-sm flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4 text-[#96722D]" />
                      10. Licensing Revenue ({myLicenses.length})
                    </h3>
                    {myLicenses.length === 0 ? (
                      <p className="text-xs ak-text-muted">No commercial licensing agreements associated with your innovations yet.</p>
                    ) : (
                      <div className="space-y-2 text-xs">
                        {myLicenses.map((lic) => (
                          <div key={lic.id} className="p-2.5 rounded-lg border border-[var(--ak-border)] space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-num font-bold">{lic.agreementRef}</span>
                              <span className="px-1.5 py-0.5 rounded bg-black/5 text-[10px] font-semibold">{lic.status}</span>
                            </div>
                            <div className="font-semibold">{lic.inventionTitle}</div>
                            <div className="text-[11px] ak-text-muted">
                              Licensee: {lic.licenseeName} ({lic.licenseeUin}) · Revenue Base: {lic.eligibleRevenueDefinition}
                            </div>
                            <div className="font-mono-num text-[11px]">
                              Eligible Revenue: <strong>{lic.totalEligibleRevenueKaram.toFixed(2)} K</strong> · 20% Contractual Pool:{' '}
                              <strong className="text-emerald-700">{lic.totalInventor20PctKaram.toFixed(2)} K</strong>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-2.5">
                    <h3 className="font-cinzel font-bold text-sm">11. My 20% Royalty Payout Splits</h3>
                    {myRoyaltySplits.length === 0 ? (
                      <p className="text-xs ak-text-muted">No 20% innovation royalty distributions recorded yet.</p>
                    ) : (
                      <div className="space-y-2 text-xs">
                        {myRoyaltySplits.map((sp, idx) => (
                          <div key={`${sp.payoutId}-${idx}`} className="p-2.5 rounded-lg border border-[var(--ak-border)] space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold truncate">{sp.inventionTitle}</span>
                              <span className="font-mono-num font-bold text-emerald-700">
                                +{sp.amountKaram.toFixed(2)} K (${sp.amountUsd.toLocaleString()})
                              </span>
                            </div>
                            <div className="text-[11px] ak-text-muted">
                              {sp.periodLabel} · Ownership Split: {sp.sharePct}% of 20% Pool · {new Date(sp.recordedAt).toLocaleDateString()}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 13. Test Subject Applications & Participation Rewards */}
                <div className="p-4 rounded-xl border border-[var(--ak-border)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-cinzel font-bold text-sm flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#96722D]" />
                      13. Test Subject Applications & Participation Rewards ({mySubjectApplications.length})
                    </h3>
                    <span className="text-[11px] ak-text-muted">
                      Pre-agreed participation Karam is strictly independent of Positive or Negative study outcomes.
                    </span>
                  </div>
                  {mySubjectApplications.length === 0 ? (
                    <p className="text-xs ak-text-muted">
                      No QA test subject applications submitted yet. Visit any QA & Hands-On Services study with open enrollment to apply.
                    </p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {mySubjectApplications.map((app) => (
                        <div key={app.id} className="p-3 rounded-lg border border-[var(--ak-border)] space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-semibold flex flex-wrap items-center gap-2">
                              <span className="font-mono-num text-[11px] text-[#96722D]">{app.applicationCode}</span>
                              <span>{app.projectTitle}</span>
                              <span className="text-[11px] ak-text-muted">({app.entrySourceNumber})</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {app.assignedSubjectCode && (
                                <span className="px-1.5 py-0.5 rounded bg-black/5 font-mono-num text-[10px] font-semibold">
                                  Subject: {app.assignedSubjectCode}
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  app.status === 'Approved'
                                    ? 'bg-emerald-600/15 text-emerald-700'
                                    : app.status === 'Rejected'
                                      ? 'bg-red-600/15 text-red-700'
                                      : app.status === 'Withdrawn'
                                        ? 'bg-slate-500/15 text-slate-700 dark:text-slate-300'
                                        : 'bg-amber-500/15 text-amber-700'
                                }`}
                              >
                                {app.status}
                              </span>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] ak-text-muted">
                            <span>Category: <strong>{app.category}</strong></span>
                            <span>Pre-Agreed Reward: <strong className="font-mono-num">{app.agreedRewardKaram.toFixed(2)} K</strong></span>
                            <span>
                              Awarded:{' '}
                              <strong className="font-mono-num text-emerald-700">
                                {app.awardedKaram > 0 ? `${app.awardedKaram.toFixed(2)} K` : '0.00 K'}
                              </strong>
                            </span>
                            <span>Rule: <strong>{app.rewardRuleApplied}</strong></span>
                            <span>
                              Payout:{' '}
                              <strong>
                                {app.rewardClaimed
                                  ? 'Credited to Balance'
                                  : app.awardedKaram > 0
                                    ? 'Ready to Claim'
                                    : app.status === 'Approved'
                                      ? 'Eligible Upon Completion'
                                      : 'N/A'}
                              </strong>
                            </span>
                          </div>
                          {app.status === 'Rejected' && app.rejectionReason && (
                            <p className="text-[11px] text-red-700 bg-red-500/10 px-2 py-1 rounded">
                              Documented Rejection Reason: {app.rejectionReason}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                handleCloseProfile();
                                setActiveSection('qa_services');
                                openQaEntryById(app.entryId);
                              }}
                              className="px-2.5 py-1 rounded ak-gold-btn text-[11px] cursor-pointer"
                            >
                              Open Research Study
                            </button>
                            {isSelf && (app.status === 'Pending' || app.status === 'Approved') && (
                              <button
                                type="button"
                                onClick={() =>
                                  void withdrawQaSubjectApplication(app.id, 'Withdrawn by applicant from Profile dashboard')
                                }
                                className="px-2.5 py-1 rounded border border-[var(--ak-border)] text-[11px] hover:border-red-500 text-red-700 cursor-pointer"
                              >
                                Withdraw Application
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })() : (
            <div className="space-y-2">
              {user.notifications.length === 0 ? (
                <p className="text-sm ak-text-muted">No notifications.</p>
              ) : (
                user.notifications.map((n) => (
                  <div key={n.id} className="p-3 rounded-lg border border-[var(--ak-border)] flex items-start gap-2.5 text-sm">
                    <Bell className="w-4 h-4 text-[#B89246] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">{n.title}</div>
                      <p className="text-xs ak-text-muted">{n.body}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
      <CertificatePreviewModal
        certificate={previewCert}
        fallbackUid={user.uid}
        onClose={() => setPreviewCert(null)}
        onToast={showToast}
      />
    </div>
  );
};
