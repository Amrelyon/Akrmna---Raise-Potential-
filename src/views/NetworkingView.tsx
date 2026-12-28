import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit3,
  HeartHandshake,
  MessageCircle,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Undo2,
  XCircle,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { SectionGuideButton } from '../components/SectionGuideButton';
import { UserBadge } from '../components/UserBadge';
import { MediaAttachmentFields, MediaBlock } from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';
import { buildEditLogEntry, buildSnapshot } from '../lib/editHistory';
import { ShareLinkButton } from '../components/ShareLinkButton';
import { ServiceLogMatcher } from '../components/ServiceLogMatcher';
import {
  computeAvailabilityMatch,
  evaluateRecognitionAntiCheat,
  parseThreeWords,
  resolveAppreciationConfirmation,
} from '../lib/serviceMatcher';
import type { AreaScope, InterestPost, InterestResponse, MediaAttachment, RecognitionRecord } from '../types/akrmna';

type NetTab = 'feed' | 'received' | 'sent' | 'recognitions';

export const NetworkingView: React.FC = () => {
  const {
    currentUser,
    isAdminUser,
    requireAuth,
    interestPosts,
    setInterestPosts,
    interestResponses,
    setInterestResponses,
    recognitions,
    setRecognitions,
    users,
    openProfileModal,
    associations,
    doctorProfiles,
    marketplaceListings,
    mapPins,
    rooms,
    peaceCandidates,
    peaceTasks,
    notifyTaggedUsers,
    addOrUpdateMapPin,
    voteServiceRecognition,
    tagVerifierLater,
    claimVerifiedKaram,
    submitReport,
    syncRecordToFirestore,
    deleteRecordFromFirestore,
    focusedShareItem,
    clearFocusedShareItem,
    showToast,
    globalSearch,
    openPrivateChat,
    unreadPrivateCount,
  } = useAkrmna();

  const [tab, setTab] = useState<NetTab>('feed');
  const [catFilter, setCatFilter] = useState<'all' | InterestPost['interestCategory']>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InterestResponse['status']>('all');
  const [focusedPostId, setFocusedPostId] = useState<string | null>(null);

  useEffect(() => {
    if (!focusedShareItem || focusedShareItem.section !== 'networking') return;
    const targetId = focusedShareItem.itemId;
    if (
      focusedShareItem.tab === 'feed' ||
      focusedShareItem.tab === 'received' ||
      focusedShareItem.tab === 'sent' ||
      focusedShareItem.tab === 'recognitions'
    ) {
      setTab(focusedShareItem.tab);
    } else if (targetId.startsWith('rec-')) {
      setTab('recognitions');
    } else if (targetId) {
      setTab('feed');
    }
    setCatFilter('all');
    setDateFilter('all');
    setFocusedPostId(targetId || null);
    const timer = window.setTimeout(() => {
      if (targetId) {
        const el =
          document.querySelector(`[data-share-id="${targetId}"]`) ||
          document.getElementById(`interest-post-${targetId}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      clearFocusedShareItem();
    }, 140);
    return () => window.clearTimeout(timer);
  }, [focusedShareItem, clearFocusedShareItem]);

  // Create Interest Post
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    interestCategory: 'Business' as InterestPost['interestCategory'],
    iAm: '',
    lookingFor: '',
    scope: 'City' as InterestPost['scope'],
    paymentType: 'One Time Payment' as InterestPost['paymentType'],
    optionalPrice: 50,
    optionalPaymentMethod: 'Akrmna Bank Karam',
    downPayment: 20,
    installmentAmount: 10,
    installmentPeriod: '3 Months',
    installmentTerms: 'Milestone verified',
    startingPrice: 50,
    auctionEndDate: '2027-01-15',
    obligation: '',
    videoUrl: '',
    imageUrl: '',
    documentUrl: '',
    linkUrl: '',
    pinToMap: true,
  });
  const [quizDrafts, setQuizDrafts] = useState<{ question: string; options: string; correctIndex: number }[]>([]);

  // Respond Modal
  const [respondingPost, setRespondingPost] = useState<InterestPost | null>(null);
  const [respNote, setRespNote] = useState('');
  const [respOffer, setRespOffer] = useState<number>(0);
  const [respPayMethod, setRespPayMethod] = useState('Akrmna Bank Karam');
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  // Negotiation chat input, sender edits, receiver notes, outcomes
  const [negChatInputs, setNegChatInputs] = useState<Record<string, string>>({});
  const [negChatMedia, setNegChatMedia] = useState<Record<string, MediaAttachment>>({});
  const [showNegMedia, setShowNegMedia] = useState<Record<string, boolean>>({});
  const [editingRespId, setEditingRespId] = useState<string | null>(null);
  const [editSenderFields, setEditSenderFields] = useState({ note: '', price: 0, method: '' });
  const [receiverNoteDrafts, setReceiverNoteDrafts] = useState<Record<string, string>>({});
  const [outcomeDrafts, setOutcomeDrafts] = useState<Record<string, string>>({});

  // Recognition & Service Log Matcher form
  const firstOtherMember = users.find((u) => u.uid !== currentUser.uid) || users[0];
  const [recTargetUin, setRecTargetUin] = useState('');
  const [recSentiment, setRecSentiment] = useState<'good' | 'bad'>('good');
  const [recServiceWords, setRecServiceWords] = useState('City Health Care');
  const [recAreaScope, setRecAreaScope] = useState<AreaScope>('City');
  const [recExtraSynonyms, setRecExtraSynonyms] = useState<string[]>([]);
  const [recNoNeed, setRecNoNeed] = useState(false);
  const [recWorkHours, setRecWorkHours] = useState(4);
  const [recAppreciation, setRecAppreciation] = useState(6);
  const [recAvailability, setRecAvailability] = useState(3);
  const [recPersonUid, setRecPersonUid] = useState('');
  const [lateTagDrafts, setLateTagDrafts] = useState<Record<string, string>>({});
  const [recEntityId, setRecEntityId] = useState(associations[0]?.id || '');
  const [recFamilyGroup, setRecFamilyGroup] = useState(currentUser.familyGroup || '');
  const [recDoctorUid, setRecDoctorUid] = useState(doctorProfiles[0]?.doctorUid || '');
  const [recComment, setRecComment] = useState('');
  const [recMedia, setRecMedia] = useState<MediaAttachment>({});
  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});
  const [replyMediaInputs, setReplyMediaInputs] = useState<Record<string, MediaAttachment>>({});
  const [showReplyMedia, setShowReplyMedia] = useState<Record<string, boolean>>({});

  const filteredPosts = useMemo(() => {
    const now = Date.now();
    return interestPosts.filter((p) => {
      if (catFilter !== 'all' && p.interestCategory !== catFilter) return false;
      if (dateFilter !== 'all') {
        const createdMs = new Date(p.createdAt).getTime();
        const diffDays = (now - createdMs) / 86400000;
        if (dateFilter === 'today' && diffDays > 1) return false;
        if (dateFilter === 'week' && diffDays > 7) return false;
        if (dateFilter === 'month' && diffDays > 30) return false;
        if (dateFilter === 'custom') {
          if (customFrom && createdMs < new Date(customFrom).getTime()) return false;
          if (customTo && createdMs > new Date(customTo).getTime() + 86400000) return false;
        }
      }
      if (globalSearch.trim()) {
        const hay = `${p.iAm} ${p.lookingFor} ${p.ownerName} ${p.obligation || ''}`.toLowerCase();
        if (!hay.includes(globalSearch.toLowerCase())) return false;
      }
      return true;
    });
  }, [interestPosts, catFilter, dateFilter, customFrom, customTo, globalSearch]);

  const receivedList = useMemo(
    () =>
      interestResponses.filter(
        (r) =>
          r.receiverUid === currentUser.uid &&
          !r.deletedByReceiver &&
          (statusFilter === 'all' || r.status === statusFilter)
      ),
    [interestResponses, currentUser.uid, statusFilter]
  );

  const sentList = useMemo(
    () =>
      interestResponses.filter(
        (r) =>
          r.senderUid === currentUser.uid &&
          !r.deletedBySender &&
          (statusFilter === 'all' || r.status === statusFilter)
      ),
    [interestResponses, currentUser.uid, statusFilter]
  );

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.iAm.trim() || !form.lookingFor.trim()) return;
    const validQuizzes = quizDrafts
      .filter((q) => q.question.trim())
      .map((q) => ({
        question: q.question.trim(),
        options: q.options.split(',').map((s) => s.trim()).filter(Boolean),
        correctIndex: q.correctIndex,
      }));
    const postId = `int-${Date.now()}`;
    const post: InterestPost = {
      id: postId,
      ownerUid: currentUser.uid,
      ownerUin: currentUser.uin,
      ownerName: currentUser.displayName,
      ownerAvatar: currentUser.avatarUrl,
      interestCategory: form.interestCategory,
      iAm: form.iAm.trim(),
      lookingFor: form.lookingFor.trim(),
      scope: form.scope,
      country: currentUser.country,
      city: currentUser.city,
      district: currentUser.district,
      paymentType: form.paymentType,
      optionalPrice: form.paymentType === 'Free' ? 0 : form.paymentType === 'Auction' ? Number(form.startingPrice) : Number(form.optionalPrice),
      optionalPaymentMethod: form.optionalPaymentMethod.trim() || undefined,
      installmentDetails:
        form.paymentType === 'Installments'
          ? {
              downPayment: Number(form.downPayment),
              installmentAmount: Number(form.installmentAmount),
              period: form.installmentPeriod,
              terms: form.installmentTerms,
            }
          : undefined,
      auctionDetails:
        form.paymentType === 'Auction'
          ? { startingPrice: Number(form.startingPrice), endDate: form.auctionEndDate }
          : undefined,
      obligation: form.obligation.trim() || undefined,
      media:
        form.videoUrl || form.imageUrl || form.documentUrl || form.linkUrl
          ? {
              videoUrl: form.videoUrl.trim() || undefined,
              imageUrl: form.imageUrl.trim() || undefined,
              documentUrl: form.documentUrl.trim() || undefined,
              linkUrl: form.linkUrl.trim() || undefined,
            }
          : undefined,
      editLog: [],
      quizQuestions: validQuizzes.length > 0 ? validQuizzes : undefined,
      createdAt: new Date().toISOString(),
      isMock: false,
    };
    setInterestPosts((prev) => [post, ...prev]);
    void syncRecordToFirestore('interest_post', post.id, post.lookingFor, post, false, currentUser.uid);

    if (form.pinToMap) {
      await addOrUpdateMapPin({
        id: `pin-${postId}`,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        ownerAvatar: currentUser.avatarUrl,
        kind: 'interest',
        category: 'Business',
        title: `${form.interestCategory}: ${form.lookingFor.slice(0, 60)}`,
        description: `I'm: ${form.iAm}`,
        lat: 21.57 + (Math.random() - 0.5) * 0.06,
        lng: 39.18 + (Math.random() - 0.5) * 0.06,
        scope: form.scope === 'Individual' ? 'District' : form.scope,
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        priceKaram: post.optionalPrice,
        media: post.media,
        expiresAt: new Date(Date.now() + 180 * 86400000).toISOString(),
        createdAt: post.createdAt,
        isMock: false,
      });
    }

    setShowCreate(false);
    setQuizDrafts([]);
    setForm((f) => ({ ...f, iAm: '', lookingFor: '', obligation: '', videoUrl: '', imageUrl: '', documentUrl: '', linkUrl: '' }));
    showToast('Interest post published to Community Feed & Front Map.', 'success');
  };

  const handleSubmitResponse = () => {
    if (!respondingPost || !respNote.trim()) return;
    const now = new Date().toISOString();
    const quizSummary = respondingPost.quizQuestions?.length
      ? ` | Quiz answers: ${respondingPost.quizQuestions.map((_, i) => `Q${i + 1}=#${(quizAnswers[i] ?? 0) + 1}`).join(', ')}`
      : '';
    const res: InterestResponse = {
      id: `ir-${Date.now()}`,
      interestNumber: `INT-${Math.floor(1000 + Math.random() * 8999)}`,
      postId: respondingPost.id,
      postSummary: respondingPost.lookingFor,
      senderUid: currentUser.uid,
      senderUin: currentUser.uin,
      senderName: currentUser.displayName,
      receiverUid: respondingPost.ownerUid,
      receiverUin: respondingPost.ownerUin,
      receiverName: respondingPost.ownerName,
      senderNote: `${respNote.trim()}${quizSummary}`,
      priceOffer: respOffer || respondingPost.optionalPrice,
      paymentMethod: respPayMethod || respondingPost.optionalPaymentMethod,
      status: 'Waiting',
      negotiationMessages: [],
      historyLog: [{ status: 'Waiting', note: 'Interest sent by responder', timestamp: now }],
      createdAt: now,
      updatedAt: now,
      isMock: false,
    };
    setInterestResponses((prev) => [res, ...prev]);
    void syncRecordToFirestore('interest_response', res.id, res.postSummary, res, false, currentUser.uid);
    setRespondingPost(null);
    setRespNote('');
    setQuizAnswers({});
    showToast(`Sent interest ${res.interestNumber} to ${respondingPost.ownerName}.`, 'success');
  };

  const updateResponseStatus = (id: string, status: InterestResponse['status'], note: string) => {
    const now = new Date().toISOString();
    setInterestResponses((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const updated: InterestResponse = {
          ...r,
          status,
          updatedAt: now,
          historyLog: [...r.historyLog, { status, note, timestamp: now }],
        };
        void syncRecordToFirestore('interest_response', updated.id, updated.postSummary, updated, Boolean(updated.isMock), updated.senderUid);
        return updated;
      })
    );
    showToast(`Updated interest status to ${status}.`, 'info');
  };

  const sendNegotiationMsg = (id: string) => {
    const text = (negChatInputs[id] || '').trim();
    const media = negChatMedia[id];
    const hasMedia = media && (media.videoUrl || media.imageUrl || media.documentUrl || media.linkUrl);
    if (!text && !hasMedia) return;
    const now = new Date().toISOString();
    setInterestResponses((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const updated: InterestResponse = {
          ...r,
          status: 'Negotiating',
          updatedAt: now,
          negotiationMessages: [
            ...r.negotiationMessages,
            {
              id: `nm-${Date.now()}`,
              senderUid: currentUser.uid,
              senderName: currentUser.displayName,
              text,
              media: hasMedia ? media : undefined,
              editLog: [],
              createdAt: now,
            },
          ],
        };
        void syncRecordToFirestore('interest_response', updated.id, updated.postSummary, updated, Boolean(updated.isMock), updated.senderUid);
        return updated;
      })
    );
    setNegChatInputs((prev) => ({ ...prev, [id]: '' }));
    setNegChatMedia((prev) => ({ ...prev, [id]: {} }));
    setShowNegMedia((prev) => ({ ...prev, [id]: false }));
  };

  const handleAddRecognition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('submit a service log and recognition')) return;
    const parsed = parseThreeWords(recServiceWords);
    if (!parsed.isValid || !parsed.hasValidScope || !parsed.hasValidIndustry) {
      showToast('Use 3 words: <Scope: Global/Country/City/District/House> <One-Word Industry> <Action>.', 'error');
      return;
    }
    const trimmedRecUin = recTargetUin.trim().toUpperCase();
    const target = trimmedRecUin
      ? users.find((u) => u.uin.toUpperCase() === trimmedRecUin)
      : currentUser;
    if (!target || !recComment.trim()) {
      showToast('Enter a valid optional Target UIN (or leave blank for your service) and a comment.', 'error');
      return;
    }
    const availMatch = computeAvailabilityMatch({
      serviceWordsRaw: recServiceWords,
      areaScope: recAreaScope,
      location: {
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        house: currentUser.familyGroup,
      },
      allPeopleServe: recNoNeed,
      extraSynonyms: recExtraSynonyms,
      users,
      marketplaceListings,
      associations,
      doctorProfiles,
      mapPins,
      recognitions,
      rooms,
    });
    const calculatedAvail = availMatch.computedScore;
    const finalAvail = Math.min(10, Math.max(1, Number(recAvailability || calculatedAvail)));
    const isAvailOverride = finalAvail !== calculatedAvail;

    const confirmRes = resolveAppreciationConfirmation({
      appreciationScore: recAppreciation,
      areaScope: availMatch.areaScope,
      currentUser,
      users,
      associations,
      doctorProfiles,
      peaceCandidates,
      selectedPersonUid: recPersonUid,
      selectedEntityId: recEntityId,
      selectedFamilyGroup: recFamilyGroup,
      selectedDoctorUid: recDoctorUid,
      selectedAvailability: finalAvail,
      calculatedAvailability: calculatedAvail,
    });

    const clampedHours = Math.min(12, Math.max(0.5, recWorkHours));
    const antiCheat = evaluateRecognitionAntiCheat({
      fromUser: currentUser,
      toUser: target,
      appreciationScore: recAppreciation,
      workHours: clampedHours,
      availabilityScore: finalAvail,
      sentiment: recSentiment,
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
    const hasMedia = recMedia.videoUrl || recMedia.imageUrl || recMedia.documentUrl || recMedia.linkUrl;
    const newRec: RecognitionRecord = {
      id: `rec-${Date.now()}`,
      fromUid: currentUser.uid,
      fromUin: currentUser.uin,
      fromName: currentUser.displayName,
      toUid: target.uid,
      toUin: target.uin,
      toName: target.displayName,
      sentiment: recSentiment,
      appreciationScore: recAppreciation,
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
      media: hasMedia ? recMedia : undefined,
      editLog: [],
      createdAt: new Date().toISOString(),
      isMock: false,
    };
    setRecognitions((prev) => [newRec, ...prev]);
    void syncRecordToFirestore('recognition_record', newRec.id, `Service Log: ${newRec.toName}`, newRec, false, currentUser.uid);
    if (antiCheat.notifyUids.length > 0) {
      notifyTaggedUsers(
        antiCheat.notifyUids,
        `Service Log (${parsed.normalized})`,
        `${confirmRes.ruleLabel} · ${karamVal} Karam (Awaiting Confirmation)`
      );
    }
    setRecComment('');
    setRecMedia({});
    showToast(
      confirmRes.noConfirmationNeeded
        ? 'Work help request broadcast to area entities.'
        : `Submitted ${recSentiment} log (+${karamVal} K in Unverified Karam) — can't deal until tagged verifier confirms.`,
      'success'
    );
  };

  const renderResponseCard = (r: InterestResponse, isReceiver: boolean) => {
    const isEditingThis = editingRespId === r.id;
    return (
      <div
        key={r.id}
        data-share-id={r.id}
        className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono-num text-xs font-bold text-[#C5A059]">{r.interestNumber}</span>
            <span className="mx-2 opacity-40">·</span>
            <span className="text-xs font-semibold">{r.status}</span>
            <h3 className="font-bold text-base mt-0.5">{r.postSummary}</h3>
          </div>
          <div className="flex items-center gap-2">
            {r.priceOffer !== undefined && r.priceOffer > 0 && (
              <span className="font-mono-num font-bold text-sm">
                {r.priceOffer} K {r.paymentMethod ? `(${r.paymentMethod})` : ''}
              </span>
            )}
            <ShareLinkButton
              section="networking"
              tab={isReceiver ? 'received' : 'sent'}
              itemId={r.id}
              title={r.postSummary}
              iconOnly
              compact
            />
            <button
              type="button"
              onClick={() => {
                setInterestResponses((prev) =>
                  prev.map((x) => {
                    if (x.id !== r.id) return x;
                    const updated: InterestResponse = {
                      ...x,
                      ...(isReceiver ? { deletedByReceiver: true } : { deletedBySender: true }),
                    };
                    void syncRecordToFirestore('interest_response', updated.id, updated.postSummary, updated, Boolean(updated.isMock), updated.senderUid);
                    return updated;
                  })
                );
                showToast(`Removed ${r.interestNumber} from your notifications.`, 'info');
              }}
              className="p-1.5 rounded-lg border border-[var(--ak-border)] text-red-500 cursor-pointer"
              title="Delete notification"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="opacity-70">From</span>
          <UserBadge uid={r.senderUid} name={r.senderName} uin={r.senderUin} compact />
          <span className="opacity-50">→</span>
          <span className="opacity-70">To</span>
          <UserBadge uid={r.receiverUid} name={r.receiverName} uin={r.receiverUin} compact />
        </div>

        {isEditingThis ? (
          <div className="ak-gold-container-soft rounded-xl p-3 space-y-2 text-xs">
            <textarea
              rows={2}
              value={editSenderFields.note}
              onChange={(e) => setEditSenderFields((f) => ({ ...f, note: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610]"
            />
            <div className="flex flex-wrap gap-2">
              <input
                type="number"
                value={editSenderFields.price}
                onChange={(e) => setEditSenderFields((f) => ({ ...f, price: Number(e.target.value) }))}
                placeholder="Offer (K)"
                className="w-28 px-2.5 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610] font-mono-num"
              />
              <input
                type="text"
                value={editSenderFields.method}
                onChange={(e) => setEditSenderFields((f) => ({ ...f, method: e.target.value }))}
                placeholder="Payment Method"
                className="flex-1 px-2.5 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610]"
              />
              <button
                type="button"
                onClick={() => {
                  const now = new Date().toISOString();
                  setInterestResponses((prev) =>
                    prev.map((x) => {
                      if (x.id !== r.id) return x;
                      const updated: InterestResponse = {
                        ...x,
                        senderNote: editSenderFields.note,
                        priceOffer: editSenderFields.price,
                        paymentMethod: editSenderFields.method,
                        updatedAt: now,
                        historyLog: [
                          ...x.historyLog,
                          { status: x.status, note: `Sender edited details (${editSenderFields.price} K)`, timestamp: now },
                        ],
                      };
                      void syncRecordToFirestore('interest_response', updated.id, updated.postSummary, updated, Boolean(updated.isMock), updated.senderUid);
                      return updated;
                    })
                  );
                  setEditingRespId(null);
                  showToast('Updated your interest submission.', 'success');
                }}
                className="ak-gold-btn px-3 py-1.5 rounded cursor-pointer"
              >
                Save Edits
              </button>
              <button type="button" onClick={() => setEditingRespId(null)} className="px-2.5 py-1.5 rounded border border-[#C5A059] cursor-pointer">
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm">{r.senderNote}</p>
        )}

        {r.receiverNote && (
          <p className="text-xs px-3 py-2 rounded-lg bg-black/5 dark:bg-white/5">
            <strong>Receiver Note:</strong> {r.receiverNote}
          </p>
        )}
        {r.negotiationOutcome && (
          <p className="text-xs px-3 py-2 rounded-lg border border-emerald-500/60 text-emerald-700 dark:text-emerald-300 font-semibold">
            Agreed Negotiation Outcome: {r.negotiationOutcome}
          </p>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2 text-xs">
          {isReceiver ? (
            <>
              <button type="button" onClick={() => updateResponseStatus(r.id, 'Accepted', 'Accepted by receiver')} className="ak-gold-btn px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer">
                <CheckCircle2 className="w-3.5 h-3.5" /> Accept
              </button>
              <button type="button" onClick={() => updateResponseStatus(r.id, 'Negotiating', 'Moved to negotiation')} className="px-3 py-1.5 rounded-lg border border-[#C5A059] flex items-center gap-1 cursor-pointer">
                <MessageCircle className="w-3.5 h-3.5" /> Negotiate
              </button>
              <button type="button" onClick={() => updateResponseStatus(r.id, 'Waiting', 'Returned to Waiting')} className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] flex items-center gap-1 cursor-pointer">
                <RotateCcw className="w-3.5 h-3.5" /> Return to Waiting
              </button>
              <button type="button" onClick={() => updateResponseStatus(r.id, 'Rejected', 'Declined by receiver')} className="px-3 py-1.5 rounded-lg border border-red-400 text-red-500 flex items-center gap-1 cursor-pointer">
                <XCircle className="w-3.5 h-3.5" /> Reject
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingRespId(r.id);
                  setEditSenderFields({ note: r.senderNote, price: r.priceOffer || 0, method: r.paymentMethod || '' });
                }}
                className="px-3 py-1.5 rounded-lg border border-[#C5A059] flex items-center gap-1 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit Interest
              </button>
              {r.status !== 'Withdrawn' ? (
                <button type="button" onClick={() => updateResponseStatus(r.id, 'Withdrawn', 'Withdrawn by sender')} className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] flex items-center gap-1 cursor-pointer">
                  <Undo2 className="w-3.5 h-3.5" /> Withdraw
                </button>
              ) : (
                <button type="button" onClick={() => updateResponseStatus(r.id, 'Waiting', 'Resubmitted by sender')} className="ak-gold-btn px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer">
                  Resubmit
                </button>
              )}
            </>
          )}
        </div>

        {isReceiver && (
          <div className="flex gap-2 text-xs">
            <input
              type="text"
              value={receiverNoteDrafts[r.id] ?? r.receiverNote ?? ''}
              onChange={(e) => setReceiverNoteDrafts((p) => ({ ...p, [r.id]: e.target.value }))}
              placeholder="Add receiver evaluation note..."
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent"
            />
            <button
              type="button"
              onClick={() => {
                const noteVal = (receiverNoteDrafts[r.id] ?? '').trim();
                setInterestResponses((prev) =>
                  prev.map((x) => {
                    if (x.id !== r.id) return x;
                    const updated: InterestResponse = { ...x, receiverNote: noteVal, updatedAt: new Date().toISOString() };
                    void syncRecordToFirestore('interest_response', updated.id, updated.postSummary, updated, Boolean(updated.isMock), updated.senderUid);
                    return updated;
                  })
                );
                showToast('Saved receiver note.', 'success');
              }}
              className="px-3 py-1.5 rounded-lg border border-[#C5A059] cursor-pointer"
            >
              Save Note
            </button>
          </div>
        )}

        {/* Negotiation Chat & Outcome */}
        <div className="ak-gold-container rounded-xl p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <p className="font-bold">Negotiation Thread ({r.negotiationMessages.length})</p>
            <button type="button" onClick={() => setShowNegMedia((p) => ({ ...p, [r.id]: !p[r.id] }))} className="underline text-[11px] cursor-pointer">
              {showNegMedia[r.id] ? 'Hide Media' : '+ Video/Image/Doc/Web Link'}
            </button>
          </div>
          {r.negotiationMessages.map((m, idx) => (
            <div key={m.id || idx} className="bg-white/80 text-[#1A1610] p-2 rounded-lg space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <UserBadge uid={m.senderUid} name={m.senderName} compact />
                <span className="text-xs">{m.text}</span>
              </div>
              <MediaBlock media={m.media} compact />
              <ParticipationControls
                compact
                isOwner={m.senderUid === currentUser.uid}
                isAdmin={isAdminUser}
                hasChildParticipation={idx < r.negotiationMessages.length - 1}
                editLog={m.editLog}
                initialMedia={{ text: m.text, ...(m.media || {}) }}
                onSaveEdit={(nextMedia, summary) => {
                  setInterestResponses((prev) =>
                    prev.map((x) => {
                      if (x.id !== r.id) return x;
                      const updated: InterestResponse = {
                        ...x,
                        negotiationMessages: x.negotiationMessages.map((nm, ni) =>
                          ni !== idx
                            ? nm
                            : {
                                ...nm,
                                text: nextMedia.text || nm.text,
                                media: { ...nextMedia, text: undefined },
                                editLog: [
                                  ...(nm.editLog || []),
                                  {
                                    editedAt: new Date().toISOString(),
                                    editorName: currentUser.displayName,
                                    editorUin: currentUser.uin,
                                    summary,
                                    previousText: nm.text,
                                  },
                                ],
                              }
                        ),
                      };
                      void syncRecordToFirestore('interest_response', updated.id, updated.postSummary, updated, Boolean(updated.isMock), updated.senderUid);
                      return updated;
                    })
                  );
                  showToast('Negotiation message updated & logged.', 'success');
                }}
                onDelete={() => {
                  setInterestResponses((prev) =>
                    prev.map((x) => {
                      if (x.id !== r.id) return x;
                      const updated: InterestResponse = {
                        ...x,
                        negotiationMessages: x.negotiationMessages.filter((_, ni) => ni !== idx),
                      };
                      void syncRecordToFirestore('interest_response', updated.id, updated.postSummary, updated, Boolean(updated.isMock), updated.senderUid);
                      return updated;
                    })
                  );
                  showToast('Deleted negotiation message.', 'info');
                }}
                onReport={(reason) => submitReport('NegotiationMessage', `${r.id}::${idx}`, m.text || 'Message', reason)}
              />
            </div>
          ))}
          {showNegMedia[r.id] && (
            <MediaAttachmentFields
              compact
              value={negChatMedia[r.id] || {}}
              onChange={(m) => setNegChatMedia((p) => ({ ...p, [r.id]: m }))}
            />
          )}
          <div className="flex gap-2">
            <input
              type="text"
              value={negChatInputs[r.id] || ''}
              onChange={(e) => setNegChatInputs((prev) => ({ ...prev, [r.id]: e.target.value }))}
              placeholder="Write negotiation message..."
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
            <button type="button" onClick={() => sendNegotiationMsg(r.id)} className="ak-gold-btn px-3 py-1.5 rounded-lg cursor-pointer">
              Send
            </button>
          </div>
          <div className="flex gap-2 pt-1 border-t border-[#C5A059]/30">
            <input
              type="text"
              value={outcomeDrafts[r.id] ?? r.negotiationOutcome ?? ''}
              onChange={(e) => setOutcomeDrafts((p) => ({ ...p, [r.id]: e.target.value }))}
              placeholder="Record agreed outcome (e.g. Confirmed 200 K milestone terms)"
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
            <button
              type="button"
              onClick={() => {
                const val = (outcomeDrafts[r.id] ?? '').trim();
                if (!val) return;
                const now = new Date().toISOString();
                setInterestResponses((prev) =>
                  prev.map((x) => {
                    if (x.id !== r.id) return x;
                    const updated: InterestResponse = {
                      ...x,
                      negotiationOutcome: val,
                      updatedAt: now,
                      historyLog: [...x.historyLog, { status: x.status, note: `Outcome recorded: ${val}`, timestamp: now }],
                    };
                    void syncRecordToFirestore('interest_response', updated.id, updated.postSummary, updated, Boolean(updated.isMock), updated.senderUid);
                    return updated;
                  })
                );
                showToast('Recorded negotiation outcome.', 'success');
              }}
              className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white font-semibold cursor-pointer"
            >
              Set Outcome
            </button>
          </div>
        </div>

        <details className="text-xs opacity-75">
          <summary className="cursor-pointer inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> Action History Log ({r.historyLog.length})
          </summary>
          <ul className="mt-1 pl-4 list-disc">
            {r.historyLog.map((h, i) => (
              <li key={i}>{new Date(h.timestamp).toLocaleString()} — {h.status}: {h.note}</li>
            ))}
          </ul>
        </details>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ak-border)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest opacity-60">Interests · Negotiation Lifecycle · Recognitions</p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">Networking & Community</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['feed', 'Interests Feed'],
              ['received', `Received (${receivedList.length})`],
              ['sent', `Sent (${sentList.length})`],
              ['recognitions', 'Recognitions'],
            ] as [NetTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-medium cursor-pointer ${
                tab === id ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
              }`}
            >
              {label}
            </button>
          ))}
          {tab === 'feed' && (
            <button
              type="button"
              onClick={() => setShowCreate((s) => !s)}
              className="ak-gold-btn px-3 py-2 rounded-lg text-xs sm:text-sm flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Post Interest
            </button>
          )}
          <button
            type="button"
            onClick={() => openPrivateChat()}
            className="px-3 py-2 rounded-lg text-xs sm:text-sm font-medium border border-[#C5A059] bg-[#C5A059]/10 hover:bg-[#C5A059]/20 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 text-[#B89246]" />
            <span>Private Messages</span>
            {unreadPrivateCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold font-mono-num">
                {unreadPrivateCount}
              </span>
            )}
          </button>
          <SectionGuideButton section="networking" />
        </div>
      </div>

      {tab === 'feed' && (
        <>
          {showCreate && (
            <form onSubmit={handleCreatePost} className="ak-gold-container rounded-2xl p-5 space-y-3">
              <h2 className="font-bold text-lg">Create Interest Post</h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <select
                  value={form.interestCategory}
                  onChange={(e) => setForm((f) => ({ ...f, interestCategory: e.target.value as InterestPost['interestCategory'] }))}
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                >
                  <option value="Business">Business</option>
                  <option value="Community">Community</option>
                  <option value="Personal">Personal</option>
                  <option value="Relationship">Relationship</option>
                </select>
                <select
                  value={form.scope}
                  onChange={(e) => setForm((f) => ({ ...f, scope: e.target.value as InterestPost['scope'] }))}
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                >
                  <option value="Individual">Individual</option>
                  <option value="City">City</option>
                  <option value="Country">Country</option>
                  <option value="Global">Global</option>
                </select>
                <select
                  value={form.paymentType}
                  onChange={(e) => setForm((f) => ({ ...f, paymentType: e.target.value as InterestPost['paymentType'] }))}
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                >
                  <option value="Free">Free</option>
                  <option value="One Time Payment">One Time Payment</option>
                  <option value="Installments">Installments</option>
                  <option value="Auction">Auction</option>
                </select>
                <input
                  type="number"
                  value={form.optionalPrice}
                  onChange={(e) => setForm((f) => ({ ...f, optionalPrice: Number(e.target.value) }))}
                  placeholder="Optional Karam"
                  className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                />
              </div>

              {form.paymentType === 'Installments' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-white/75 p-3 rounded-xl border border-[#C5A059]">
                  <input type="number" value={form.downPayment} onChange={(e) => setForm((f) => ({ ...f, downPayment: Number(e.target.value) }))} placeholder="Down Payment (K)" className="px-2.5 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610] font-mono-num" />
                  <input type="number" value={form.installmentAmount} onChange={(e) => setForm((f) => ({ ...f, installmentAmount: Number(e.target.value) }))} placeholder="Installment (K)" className="px-2.5 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610] font-mono-num" />
                  <input type="text" value={form.installmentPeriod} onChange={(e) => setForm((f) => ({ ...f, installmentPeriod: e.target.value }))} placeholder="Period (e.g. 6 Months)" className="px-2.5 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610]" />
                  <input type="text" value={form.installmentTerms} onChange={(e) => setForm((f) => ({ ...f, installmentTerms: e.target.value }))} placeholder="Terms" className="px-2.5 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610]" />
                </div>
              )}

              {form.paymentType === 'Auction' && (
                <div className="grid grid-cols-2 gap-2 text-xs bg-white/75 p-3 rounded-xl border border-[#C5A059]">
                  <input type="number" value={form.startingPrice} onChange={(e) => setForm((f) => ({ ...f, startingPrice: Number(e.target.value) }))} placeholder="Starting Auction Bid (K)" className="px-2.5 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610] font-mono-num" />
                  <input type="date" value={form.auctionEndDate} onChange={(e) => setForm((f) => ({ ...f, auctionEndDate: e.target.value }))} className="px-2.5 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610]" />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input type="text" required value={form.iAm} onChange={(e) => setForm((f) => ({ ...f, iAm: e.target.value }))} placeholder="I'm (e.g. Certified Robotics Engineer)" className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]" />
                <input type="text" required value={form.lookingFor} onChange={(e) => setForm((f) => ({ ...f, lookingFor: e.target.value }))} placeholder="Looking For (e.g. Hardware co-founder in Jeddah)" className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]" />
                <input type="text" value={form.obligation} onChange={(e) => setForm((f) => ({ ...f, obligation: e.target.value }))} placeholder="Optional Obligation (e.g. Weekly 4h sync)" className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]" />
                <input type="text" value={form.optionalPaymentMethod} onChange={(e) => setForm((f) => ({ ...f, optionalPaymentMethod: e.target.value }))} placeholder="Optional Payment Method (e.g. Akrmna Bank)" className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]" />
              </div>

              <MediaAttachmentFields
                compact
                value={{
                  videoUrl: form.videoUrl,
                  imageUrl: form.imageUrl,
                  documentUrl: form.documentUrl,
                  linkUrl: form.linkUrl,
                }}
                onChange={(m) =>
                  setForm((f) => ({
                    ...f,
                    videoUrl: m.videoUrl || '',
                    imageUrl: m.imageUrl || '',
                    documentUrl: m.documentUrl || '',
                    linkUrl: m.linkUrl || '',
                  }))
                }
              />

              {/* Multi-Question Screening Quiz Builder */}
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Optional Screening Quiz Questions ({quizDrafts.length})</span>
                  <button
                    type="button"
                    onClick={() => setQuizDrafts((q) => [...q, { question: '', options: 'Yes,No', correctIndex: 0 }])}
                    className="px-2.5 py-1 rounded border border-[#C5A059] bg-white cursor-pointer"
                  >
                    + Add Quiz Question
                  </button>
                </div>
                {quizDrafts.map((qd, qi) => (
                  <div key={qi} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input type="text" value={qd.question} onChange={(e) => setQuizDrafts((prev) => prev.map((x, idx) => (idx === qi ? { ...x, question: e.target.value } : x)))} placeholder={`Question ${qi + 1}`} className="sm:col-span-2 px-2.5 py-1.5 rounded bg-white text-[#1A1610] border border-[#C5A059]" />
                    <input type="text" value={qd.options} onChange={(e) => setQuizDrafts((prev) => prev.map((x, idx) => (idx === qi ? { ...x, options: e.target.value } : x)))} placeholder="Options (comma-separated)" className="px-2.5 py-1.5 rounded bg-white text-[#1A1610] border border-[#C5A059]" />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.pinToMap} onChange={(e) => setForm((f) => ({ ...f, pinToMap: e.target.checked }))} />
                  Pin Interest automatically to Front Map
                </label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer">
                    Publish Interest
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(['all', 'Business', 'Community', 'Personal', 'Relationship'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    catFilter === c ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                  }`}
                >
                  {c === 'all' ? 'All Categories' : c}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(['all', 'today', 'week', 'month', 'custom'] as const).map((df) => (
                <button
                  key={df}
                  type="button"
                  onClick={() => setDateFilter(df)}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                    dateFilter === df ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                  }`}
                >
                  {df === 'all' ? 'All Dates' : df === 'today' ? 'Today' : df === 'week' ? 'This Week' : df === 'month' ? 'This Month' : 'Custom'}
                </button>
              ))}
              {dateFilter === 'custom' && (
                <>
                  <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent text-xs" />
                  <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent text-xs" />
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredPosts.map((p) => {
              const hasResponses = interestResponses.some((ir) => ir.postId === p.id);
              const isFocused = focusedPostId === p.id;
              return (
              <div
                id={`interest-post-${p.id}`}
                data-share-id={p.id}
                key={p.id}
                className={`rounded-2xl border bg-[var(--ak-surface)] p-5 space-y-3 transition-shadow ${
                  isFocused ? 'border-[#C5A059] ring-2 ring-[#C5A059]' : 'border-[var(--ak-border)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#C5A059]">
                    {p.interestCategory} · {p.scope} · {p.paymentType}
                  </span>
                  {p.optionalPrice !== undefined && p.optionalPrice > 0 && (
                    <span className="font-mono-num font-bold text-sm">{p.optionalPrice} K</span>
                  )}
                </div>
                <div className="space-y-1 text-sm">
                  <p><strong>I&apos;m:</strong> {p.iAm}</p>
                  <p><strong>Looking For:</strong> {p.lookingFor}</p>
                  {p.obligation && <p className="text-xs opacity-75"><strong>Obligation:</strong> {p.obligation}</p>}
                  {p.installmentDetails && (
                    <p className="text-xs opacity-80 font-mono-num">
                      Down: {p.installmentDetails.downPayment} K · {p.installmentDetails.installmentAmount} K / {p.installmentDetails.period}
                    </p>
                  )}
                </div>
                <MediaBlock media={p.media} />
                <ParticipationControls
                  compact
                  shareSection="networking"
                  shareItemId={p.id}
                  shareTitle={p.lookingFor}
                  shareSummary={p.iAm}
                  isOwner={p.ownerUid === currentUser.uid}
                  isAdmin={isAdminUser}
                  hasChildParticipation={hasResponses}
                  editLog={p.editLog}
                  initialTitle={p.lookingFor}
                  titleLabel="Looking For"
                  textLabel="I Am / Details & Attachments / Video"
                  initialMedia={{ text: p.iAm, ...(p.media || {}) }}
                  initialExtraFields={[
                    {
                      key: 'interestCategory',
                      label: 'Category',
                      type: 'select',
                      value: p.interestCategory,
                      options: ['Relationship', 'Personal', 'Business', 'Community'].map((c) => ({ value: c, label: c })),
                    },
                    {
                      key: 'scope',
                      label: 'Scope',
                      type: 'select',
                      value: p.scope,
                      options: ['Individual', 'City', 'Country', 'Global'].map((s) => ({ value: s, label: s })),
                    },
                    {
                      key: 'paymentType',
                      label: 'Payment Type',
                      type: 'select',
                      value: p.paymentType,
                      options: ['Free', 'One Time Payment', 'Installments', 'Auction'].map((t) => ({ value: t, label: t })),
                    },
                    {
                      key: 'optionalPrice',
                      label: 'Price (Karam)',
                      type: 'number',
                      min: 0,
                      step: 'any',
                      value: p.optionalPrice ?? '',
                    },
                    {
                      key: 'obligation',
                      label: 'Obligation / Terms',
                      type: 'textarea',
                      value: p.obligation || '',
                    },
                  ]}
                  onSaveFullEdit={({ title, media, extraFields, summary }) => {
                    setInterestPosts((prev) =>
                      prev.map((x) => {
                        if (x.id !== p.id) return x;
                        const nextLookingFor = title || x.lookingFor;
                        const nextIAm = media.text || x.iAm;
                        const nextCategory = String(extraFields?.interestCategory ?? x.interestCategory) as InterestPost['interestCategory'];
                        const nextScope = String(extraFields?.scope ?? x.scope) as InterestPost['scope'];
                        const nextPaymentType = String(extraFields?.paymentType ?? x.paymentType) as InterestPost['paymentType'];
                        const nextPriceRaw = extraFields?.optionalPrice;
                        const nextPrice = nextPriceRaw === '' || nextPriceRaw === undefined ? undefined : Number(nextPriceRaw);
                        const nextObligation = String(extraFields?.obligation ?? x.obligation ?? '').trim() || undefined;
                        const prevSnap = buildSnapshot({
                          title: x.lookingFor,
                          text: x.iAm,
                          media: { ...(x.media || {}), text: x.iAm },
                          metadata: {
                            category: x.interestCategory,
                            scope: x.scope,
                            paymentType: x.paymentType,
                            price: x.optionalPrice,
                            obligation: x.obligation,
                          },
                        });
                        const nextSnap = buildSnapshot({
                          title: nextLookingFor,
                          text: nextIAm,
                          media: { ...media, text: nextIAm },
                          metadata: {
                            category: nextCategory,
                            scope: nextScope,
                            paymentType: nextPaymentType,
                            price: nextPrice,
                            obligation: nextObligation,
                          },
                        });
                        const updated: InterestPost = {
                          ...x,
                          lookingFor: nextLookingFor,
                          iAm: nextIAm,
                          interestCategory: nextCategory,
                          scope: nextScope,
                          paymentType: nextPaymentType,
                          optionalPrice: nextPrice,
                          obligation: nextObligation,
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
                        void syncRecordToFirestore('interest_post', updated.id, updated.lookingFor, updated, Boolean(updated.isMock), updated.ownerUid);
                        return updated;
                      })
                    );
                    showToast('Interest post updated & previous version saved.', 'success');
                  }}
                  onRestoreVersion={(entry, idx) => {
                    const snap = entry.previousSnapshot;
                    if (!snap) return;
                    setInterestPosts((prev) =>
                      prev.map((x) => {
                        if (x.id !== p.id) return x;
                        const currentSnap = buildSnapshot({
                          title: x.lookingFor,
                          text: x.iAm,
                          media: { ...(x.media || {}), text: x.iAm },
                          metadata: {
                            category: x.interestCategory,
                            scope: x.scope,
                            paymentType: x.paymentType,
                            price: x.optionalPrice,
                            obligation: x.obligation,
                          },
                        });
                        const restored: InterestPost = {
                          ...x,
                          lookingFor: snap.title ?? x.lookingFor,
                          iAm: snap.text ?? snap.media?.text ?? x.iAm,
                          interestCategory: (String(snap.metadata?.category ?? x.interestCategory) as InterestPost['interestCategory']),
                          scope: (String(snap.metadata?.scope ?? x.scope) as InterestPost['scope']),
                          paymentType: (String(snap.metadata?.paymentType ?? x.paymentType) as InterestPost['paymentType']),
                          optionalPrice: typeof snap.metadata?.price === 'number' ? snap.metadata.price : x.optionalPrice,
                          obligation: snap.metadata?.obligation !== undefined ? String(snap.metadata.obligation) || undefined : x.obligation,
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
                        void syncRecordToFirestore('interest_post', restored.id, restored.lookingFor, restored, Boolean(restored.isMock), restored.ownerUid);
                        return restored;
                      })
                    );
                    showToast('Restored previous interest post version.', 'success');
                  }}
                  onDelete={() => {
                    setInterestPosts((prev) => prev.filter((x) => x.id !== p.id));
                    void deleteRecordFromFirestore('platform_records', p.id);
                    showToast('Deleted Interest post.', 'info');
                  }}
                  onReport={(reason) => submitReport('InterestPost', p.id, p.lookingFor, reason)}
                />
                <div className="pt-3 border-t border-[var(--ak-border)] flex items-center justify-between">
                  <UserBadge uid={p.ownerUid} name={p.ownerName} uin={p.ownerUin} avatarUrl={p.ownerAvatar} compact />
                  <button
                    type="button"
                    onClick={() => {
                      setRespondingPost(p);
                      setRespOffer(p.optionalPrice || 0);
                    }}
                    className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> Send Interest
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        </>
      )}

      {(tab === 'received' || tab === 'sent') && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 text-xs">
            {(['all', 'Waiting', 'Negotiating', 'Accepted', 'Rejected', 'Withdrawn'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  statusFilter === st ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <div className="space-y-4">
            {(tab === 'received' ? receivedList : sentList).map((r) => renderResponseCard(r, tab === 'received'))}
          </div>
        </div>
      )}

      {tab === 'recognitions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleAddRecognition} className="lg:col-span-5 ak-gold-container rounded-2xl p-5 space-y-3 h-fit">
            <h2 className="font-bold text-lg flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-[#9C7A35]" /> Issue Authenticated Service Recognition
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <input
                type="text"
                value={recTargetUin}
                onChange={(e) => setRecTargetUin(e.target.value)}
                placeholder="Optional UIN (blank = your service)"
                title="Leave blank to provide a service without a target UID — only the tag verifies or denies it"
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
              />
              <select
                value={recSentiment}
                onChange={(e) => setRecSentiment(e.target.value as 'good' | 'bad')}
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              >
                <option value="good">Good</option>
                <option value="bad">Bad</option>
              </select>
              <input
                type="number"
                min={0.5}
                max={12}
                step={0.5}
                value={recWorkHours}
                onChange={(e) => setRecWorkHours(Number(e.target.value))}
                placeholder="Hours (≤12)"
                title="Work hours (max 12h)"
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
              />
            </div>

            <ServiceLogMatcher
              compact
              serviceWords={recServiceWords}
              onServiceWordsChange={setRecServiceWords}
              areaScope={recAreaScope}
              onAreaScopeChange={setRecAreaScope}
              noNeedInArea={recNoNeed}
              onNoNeedInAreaChange={setRecNoNeed}
              availability={recAvailability}
              onAvailabilityChange={setRecAvailability}
              appreciation={recAppreciation}
              onAppreciationChange={setRecAppreciation}
              selectedPersonUid={recPersonUid}
              onSelectedPersonUidChange={setRecPersonUid}
              selectedEntityId={recEntityId}
              onSelectedEntityIdChange={setRecEntityId}
              selectedFamilyGroup={recFamilyGroup}
              onSelectedFamilyGroupChange={setRecFamilyGroup}
              selectedDoctorUid={recDoctorUid}
              onSelectedDoctorUidChange={setRecDoctorUid}
              extraSynonyms={recExtraSynonyms}
              onExtraSynonymsChange={setRecExtraSynonyms}
            />

            <div className="text-xs font-mono-num font-bold text-[#8A6826]">
              Equation: ({Math.min(12, recWorkHours)}h × {recAppreciation} ÷ {recAvailability}) ={' '}
              {recSentiment === 'good'
                ? ((Math.min(12, recWorkHours) * recAppreciation) / Math.max(1, recAvailability)).toFixed(2)
                : '0.00'}{' '}
              Karam Impact
            </div>

            <textarea
              rows={2}
              required
              value={recComment}
              onChange={(e) => setRecComment(e.target.value)}
              placeholder="Describe the verified work or conduct..."
              className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
            />
            <MediaAttachmentFields compact value={recMedia} onChange={setRecMedia} />
            <button type="submit" className="w-full ak-gold-btn py-2.5 rounded-lg text-xs cursor-pointer">
              Publish Authenticated Recognition
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {recognitions.map((r) => {
              const isTaggedVoter = r.taggedConfirmationIds
                ? r.taggedConfirmationIds.includes(currentUser.uid)
                : r.toUid === currentUser.uid;
              const canVoteNow =
                !r.noConfirmationNeeded &&
                isTaggedVoter &&
                r.fromUid !== currentUser.uid &&
                r.confirmationStatus === 'Pending Confirmation';
              const hasConfirmed = r.confirmedByUids?.includes(currentUser.uid);
              const hasDenied = r.deniedByUids?.includes(currentUser.uid);
              const totalVoters = Math.max(1, r.taggedConfirmationIds?.length || 1);
              const majorityNeeded =
                r.minConfirmationsRequired || (r.requiresMajority ? Math.floor(totalVoters / 2) + 1 : 1);
              return (
              <div
                key={r.id}
                data-share-id={r.id}
                className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className={`font-bold flex items-center gap-1 ${r.sentiment === 'good' ? 'text-emerald-600' : 'text-red-500'}`}>
                    {r.sentiment === 'good' ? <ThumbsUp className="w-3.5 h-3.5" /> : <ThumbsDown className="w-3.5 h-3.5" />}
                    {r.sentiment.toUpperCase()} RECOGNITION
                  </span>
                  <div className="flex items-center gap-2">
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
                    <span className="font-mono-num opacity-70">{r.karamGenerated} K Impact</span>
                    <ShareLinkButton
                      section="networking"
                      tab="recognitions"
                      itemId={r.id}
                      title={`${r.sentiment.toUpperCase()} Recognition — ${r.toName}`}
                      summary={r.comment}
                      iconOnly
                      compact
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <UserBadge uid={r.fromUid} name={r.fromName} uin={r.fromUin} compact />
                  <span className="opacity-50">→</span>
                  <UserBadge uid={r.toUid} name={r.toName} uin={r.toUin} compact />
                  <span className="opacity-75">
                    {r.serviceWords ? ` · Service: "${r.serviceWords}"` : ''}
                    {r.areaScope ? ` · Scope: ${r.areaScope} (${r.matchedProviderCount ?? 0} matched)` : ''}
                    {` · Avail ${r.availabilityScore}/10`}
                    {r.availabilityOverrideRequested && r.calculatedAvailabilityScore
                      ? ` (Override vs Calc ${r.calculatedAvailabilityScore}/10 · Area Leader)`
                      : ''}
                  </span>
                </div>
                {(r.requiresMajority || (r.minConfirmationsRequired && r.minConfirmationsRequired > 1)) && (
                  <p className="text-[11px] font-mono-num opacity-75">
                    Quorum Vote: {r.confirmedByUids?.length || 0} Confirm / {r.deniedByUids?.length || 0} Deny (Need {majorityNeeded}/{totalVoters})
                  </p>
                )}
                {r.collusionFlagReason && (
                  <div className="p-2 rounded border border-amber-500/50 bg-amber-500/10 text-[11px] flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>{r.collusionFlagReason}</span>
                  </div>
                )}
                {r.matchedMeaningTerms && r.matchedMeaningTerms.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 text-[10px] opacity-75">
                    <span>Same-meaning matches:</span>
                    {r.matchedMeaningTerms.slice(0, 6).map((t) => (
                      <span key={t} className="px-1.5 py-0.5 rounded border border-[var(--ak-border)]">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                {r.confirmationRuleLabel && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="opacity-70">{r.confirmationRuleLabel}:</span>
                    {r.taggedConfirmationLabels?.map((lbl, idx) => {
                      const taggedId = r.taggedConfirmationIds?.[idx];
                      const matchedUser = taggedId ? users.find((u) => u.uid === taggedId) : undefined;
                      return matchedUser ? (
                        <button
                          key={`${lbl}-${idx}`}
                          type="button"
                          onClick={() => openProfileModal(matchedUser.uid)}
                          className="px-1.5 py-0.5 rounded border border-[var(--ak-border)] hover:border-[#C5A059] hover:underline cursor-pointer"
                          title={`View ${matchedUser.displayName}'s profile`}
                        >
                          {lbl}
                        </button>
                      ) : (
                        <span key={`${lbl}-${idx}`} className="px-1.5 py-0.5 rounded border border-[var(--ak-border)]">
                          {lbl}
                        </span>
                      );
                    })}
                  </div>
                )}
                {(canVoteNow || (r.toUid === currentUser.uid && r.confirmationStatus === 'Authenticated' && r.karamGenerated > 0)) && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {canVoteNow && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void voteServiceRecognition(r.id, 'confirm')}
                          className={`px-2 py-1 rounded inline-flex items-center gap-1 cursor-pointer ${
                            hasConfirmed ? 'bg-emerald-600 text-white font-semibold' : 'ak-gold-btn'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" /> {hasConfirmed ? 'Confirmed' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void voteServiceRecognition(r.id, 'deny')}
                          className={`px-2 py-1 rounded inline-flex items-center gap-1 cursor-pointer border ${
                            hasDenied ? 'bg-red-600 text-white border-red-600 font-semibold' : 'border-red-400 text-red-500'
                          }`}
                        >
                          {hasDenied ? 'Denied' : 'Deny'}
                        </button>
                      </div>
                    )}
                    {r.toUid === currentUser.uid && r.confirmationStatus === 'Authenticated' && r.karamGenerated > 0 && (
                      <div className="ml-auto flex items-center gap-1.5">
                        {r.recipientCredited ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                            <CheckCircle2 className="w-3 h-3" /> Claimed +{r.karamGenerated} K
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void claimVerifiedKaram(r.id)}
                            className="px-2.5 py-1 rounded text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ShieldCheck className="w-3 h-3" /> Claim +{r.karamGenerated} K
                          </button>
                        )}
                      </div>
                    )}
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
                          <div className="w-full pt-1.5 mt-1 border-t border-[var(--ak-border)] flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-amber-600">
                              {(r.taggedConfirmationIds?.length || 0) === 0
                                ? 'Tag Verifier Later:'
                                : 'Update Tagged Verifier:'}
                            </span>
                            {eligibleMembers.length === 0 ? (
                              <span className="text-[11px] opacity-70">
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
                <p className="text-sm">{r.comment}</p>
                <MediaBlock media={r.media} compact />
                <ParticipationControls
                  compact
                  isOwner={r.fromUid === currentUser.uid}
                  isAdmin={isAdminUser}
                  hasChildParticipation={
                    Boolean(r.reply) ||
                    r.confirmationStatus === 'Pending Confirmation' ||
                    (r.confirmedByUids?.length || 0) > 0 ||
                    (r.deniedByUids?.length || 0) > 0
                  }
                  editLog={r.editLog}
                  initialMedia={{ text: r.comment, ...(r.media || {}) }}
                  onSaveEdit={(nextMedia, summary) => {
                    setRecognitions((prev) =>
                      prev.map((x) => {
                        if (x.id !== r.id) return x;
                        const updated: RecognitionRecord = {
                          ...x,
                          comment: nextMedia.text || x.comment,
                          media: { ...nextMedia, text: undefined },
                          editLog: [
                            ...(x.editLog || []),
                            {
                              editedAt: new Date().toISOString(),
                              editorName: currentUser.displayName,
                              editorUin: currentUser.uin,
                              summary,
                              previousText: x.comment,
                            },
                          ],
                        };
                        void syncRecordToFirestore('recognition_record', updated.id, `Service Log: ${updated.toName}`, updated, Boolean(updated.isMock), updated.fromUid);
                        return updated;
                      })
                    );
                    showToast('Recognition updated & logged.', 'success');
                  }}
                  onDelete={() => {
                    if (!isAdminUser && r.confirmationStatus === 'Pending Confirmation') {
                      showToast('Unverified service logs stay until confirmed or denied.', 'info');
                      return;
                    }
                    setRecognitions((prev) => prev.filter((x) => x.id !== r.id));
                    void deleteRecordFromFirestore('platform_records', r.id);
                    showToast('Deleted recognition.', 'info');
                  }}
                  onReport={(reason) => submitReport('Recognition', r.id, r.comment, reason)}
                />
                {r.reply ? (
                  <div className="pl-3 border-l-2 border-[#C5A059] space-y-1.5">
                    <p className="text-xs opacity-85">
                      <strong>Reply:</strong> {r.reply}
                    </p>
                    <MediaBlock media={r.replyMedia} compact />
                    <ParticipationControls
                      compact
                      isOwner={r.toUid === currentUser.uid}
                      isAdmin={isAdminUser}
                      hasChildParticipation={false}
                      editLog={r.replyEditLog}
                      initialMedia={{ text: r.reply, ...(r.replyMedia || {}) }}
                      onSaveEdit={(nextMedia, summary) => {
                        setRecognitions((prev) =>
                          prev.map((x) => {
                            if (x.id !== r.id) return x;
                            const updated: RecognitionRecord = {
                              ...x,
                              reply: nextMedia.text || x.reply,
                              replyMedia: { ...nextMedia, text: undefined },
                              replyEditLog: [
                                ...(x.replyEditLog || []),
                                {
                                  editedAt: new Date().toISOString(),
                                  editorName: currentUser.displayName,
                                  editorUin: currentUser.uin,
                                  summary,
                                  previousText: x.reply,
                                },
                              ],
                            };
                            void syncRecordToFirestore('recognition_record', updated.id, `Service Log: ${updated.toName}`, updated, Boolean(updated.isMock), updated.fromUid);
                            return updated;
                          })
                        );
                        showToast('Recognition reply updated & logged.', 'success');
                      }}
                      onDelete={() => {
                        setRecognitions((prev) =>
                          prev.map((x) => {
                            if (x.id !== r.id) return x;
                            const updated: RecognitionRecord = { ...x, reply: undefined, replyMedia: undefined };
                            void syncRecordToFirestore('recognition_record', updated.id, `Service Log: ${updated.toName}`, updated, Boolean(updated.isMock), updated.fromUid);
                            return updated;
                          })
                        );
                        showToast('Deleted recognition reply.', 'info');
                      }}
                      onReport={(reason) => submitReport('RecognitionReply', r.id, r.reply || 'Reply', reason)}
                    />
                  </div>
                ) : (
                  r.toUid === currentUser.uid && (
                    <div className="space-y-2 pt-1">
                      {showReplyMedia[r.id] && (
                        <MediaAttachmentFields
                          compact
                          value={replyMediaInputs[r.id] || {}}
                          onChange={(m) => setReplyMediaInputs((prev) => ({ ...prev, [r.id]: m }))}
                        />
                      )}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={replyInputs[r.id] || ''}
                          onChange={(e) => setReplyInputs((prev) => ({ ...prev, [r.id]: e.target.value }))}
                          placeholder="Write reply..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowReplyMedia((p) => ({ ...p, [r.id]: !p[r.id] }))}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] text-xs cursor-pointer"
                        >
                          {showReplyMedia[r.id] ? 'Hide Media' : '+ Media'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const txt = (replyInputs[r.id] || '').trim();
                            const rm = replyMediaInputs[r.id];
                            const hasM = Boolean(rm && (rm.videoUrl || rm.imageUrl || rm.documentUrl || rm.linkUrl));
                            if (!txt && !hasM) return;
                            setRecognitions((prev) =>
                              prev.map((x) => {
                                if (x.id !== r.id) return x;
                                const updated: RecognitionRecord = {
                                  ...x,
                                  reply: txt || 'Media reply',
                                  replyMedia: hasM ? rm : undefined,
                                };
                                void syncRecordToFirestore('recognition_record', updated.id, `Service Log: ${updated.toName}`, updated, Boolean(updated.isMock), updated.fromUid);
                                return updated;
                              })
                            );
                            setReplyInputs((prev) => ({ ...prev, [r.id]: '' }));
                            setReplyMediaInputs((prev) => ({ ...prev, [r.id]: {} }));
                            setShowReplyMedia((prev) => ({ ...prev, [r.id]: false }));
                          }}
                          className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                        >
                          Reply
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>
              );
            })}
          </div>
        </div>
      )}

      {respondingPost && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain" onClick={() => setRespondingPost(null)}>
          <div className="ak-gold-container rounded-2xl w-full max-w-md p-4 sm:p-5 space-y-3 my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] overflow-y-auto overflow-x-hidden min-w-0" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-lg">Respond to Interest</h3>
            <div className="pb-1">
              <UserBadge
                uid={respondingPost.ownerUid}
                name={respondingPost.ownerName}
                uin={respondingPost.ownerUin}
                avatarUrl={respondingPost.ownerAvatar}
                compact
              />
            </div>
            <p className="text-xs opacity-80">{respondingPost.lookingFor}</p>
            {respondingPost.quizQuestions?.map((q, idx) => (
              <div key={idx} className="bg-white/80 p-3 rounded-lg border border-[#C5A059] text-xs space-y-1">
                <p className="font-semibold">Q{idx + 1}: {q.question}</p>
                {q.options.map((opt, oi) => (
                  <label key={oi} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name={`quiz-${idx}`}
                      checked={(quizAnswers[idx] ?? 0) === oi}
                      onChange={() => setQuizAnswers((prev) => ({ ...prev, [idx]: oi }))}
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            ))}
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={respOffer}
                onChange={(e) => setRespOffer(Number(e.target.value))}
                placeholder="Offer (Karam)"
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-sm font-mono-num"
              />
              <input
                type="text"
                value={respPayMethod}
                onChange={(e) => setRespPayMethod(e.target.value)}
                placeholder="Payment Method"
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-sm"
              />
            </div>
            <textarea
              rows={3}
              value={respNote}
              onChange={(e) => setRespNote(e.target.value)}
              placeholder="Introduce yourself and explain how you match..."
              className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRespondingPost(null)} className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={handleSubmitResponse} className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer">
                Submit Interest
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
