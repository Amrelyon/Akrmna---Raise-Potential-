import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Ban,
  CheckCircle2,
  Database,
  ExternalLink,
  Lock,
  Mail,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sliders,
  Trash2,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { PRIMARY_ADMIN_EMAIL, useAkrmna } from '../context/AkrmnaContext';
import { DEFAULT_ADMIN_CONFIG, ECONOMIC_CATEGORIES_22 } from '../data/seedData';
import { UserBadge } from '../components/UserBadge';
import { sanitizeHttpUrl } from '../components/MediaBlock';
import { AdminAnnouncementsPanel } from '../components/AdminAnnouncementsPanel';
import { AdminGuideManagerPanel } from '../components/AdminGuideManagerPanel';
import { AdminUpdateRecoveryPanel } from '../components/AdminUpdateRecoveryPanel';
import { DecisionLedgerPanel } from '../components/DecisionLedgerPanel';
import { SectionGuideButton } from '../components/SectionGuideButton';
import type { AdminReport, EconomicCategoryDef } from '../types/akrmna';

export const AdminPanelView: React.FC = () => {
  const {
    currentUser,
    isSignedIn,
    isAdminUser,
    signInWithGoogle,
    setActiveSection,
    users,
    setUsers,
    adminConfig,
    setAdminConfig,
    reports,
    setReports,
    mapPins,
    setMapPins,
    newsPosts,
    setNewsPosts,
    rooms,
    setRooms,
    interestPosts,
    setInterestPosts,
    interestResponses,
    setInterestResponses,
    recognitions,
    setRecognitions,
    peaceRecords,
    setPeaceRecords,
    educationLessons,
    setEducationLessons,
    setMarketplaceListings,
    setLogisticsProviders,
    aiFunctions,
    setAiFunctions,
    setPhysicalProducts,
    setHealthGuides,
    doctorProfiles,
    setDoctorProfiles,
    associations,
    setAssociations,
    p2pOrders,
    adminApproveDoctor,
    adminGraduateTrialCredit,
    adminSettleP2PDispute,
    adminDeleteAllMockData,
    adminAddMockData,
    syncRecordToFirestore,
    deleteRecordFromFirestore,
    showToast,
  } = useAkrmna();

  const [delegateEmail, setDelegateEmail] = useState('');
  const [delegatePerms, setDelegatePerms] = useState('Reports, Education');
  const [actingCeoEmail, setActingCeoEmail] = useState(adminConfig.actingCeoEmail || '');
  const [successorEmail, setSuccessorEmail] = useState(adminConfig.successorEmail || '');
  const [blockAreaType, setBlockAreaType] = useState<'countries' | 'cities' | 'families'>('countries');
  const [blockAreaValue, setBlockAreaValue] = useState('');
  const [p2pNoteInputs, setP2pNoteInputs] = useState<Record<string, string>>({});

  const basketCategories: EconomicCategoryDef[] =
    adminConfig.basketCategories?.length === 22
      ? adminConfig.basketCategories
      : ECONOMIC_CATEGORIES_22;

  const basketTotalKaram = Number(
    basketCategories.reduce((sum, c) => sum + (Number(c.karamPerMonth) || 0), 0).toFixed(2)
  );
  const [targetBasketKaram, setTargetBasketKaram] = useState<number>(basketTotalKaram || 88);

  const workdays = Math.max(1, adminConfig.monthlyBasketWorkdays || 22);
  const dailyHours = Math.min(12, Math.max(0.5, adminConfig.monthlyBasketDailyHours || 4));
  const basketApp = Math.min(10, Math.max(1, adminConfig.monthlyBasketAppreciation || 5));
  const basketAvail = Math.min(10, Math.max(1, adminConfig.monthlyBasketAvailability || 5));
  const dailyFeasibleKaram = Number(((dailyHours * basketApp) / basketAvail).toFixed(2));
  const monthlyFeasibleKaram = Number((dailyFeasibleKaram * workdays).toFixed(2));

  const recalculatePct = (items: EconomicCategoryDef[]): EconomicCategoryDef[] => {
    const total = items.reduce((sum, item) => sum + (Number(item.karamPerMonth) || 0), 0);
    return items.map((item) => ({
      ...item,
      pct: total > 0 ? Number(((item.karamPerMonth / total) * 100).toFixed(2)) : 0,
    }));
  };

  const handleUpdateBasketCategory = (
    id: number,
    patch: Partial<EconomicCategoryDef>,
    recomputeShare = false
  ) => {
    setAdminConfig((prev) => {
      const current =
        prev.basketCategories?.length === 22
          ? prev.basketCategories
          : ECONOMIC_CATEGORIES_22;
      const updated = current.map((cat) =>
        cat.id === id ? { ...cat, ...patch } : cat
      );
      return {
        ...prev,
        basketCategories: recomputeShare ? recalculatePct(updated) : updated,
      };
    });
  };

  const handleScaleBasketToTarget = (desiredTotal: number) => {
    const safeTarget = Math.max(1, Number(desiredTotal) || 88);
    const currentTotal = basketCategories.reduce(
      (sum, c) => sum + (Number(c.karamPerMonth) || 0),
      0
    );
    const ratio = currentTotal > 0 ? safeTarget / currentTotal : 1;
    let running = 0;
    const scaled = basketCategories.map((cat, idx) => {
      if (idx === basketCategories.length - 1) {
        const remainder = Math.max(0, Number((safeTarget - running).toFixed(2)));
        return { ...cat, karamPerMonth: remainder };
      }
      const val = Number((cat.karamPerMonth * ratio).toFixed(2));
      running += val;
      return { ...cat, karamPerMonth: val };
    });
    setAdminConfig((prev) => ({
      ...prev,
      basketCategories: recalculatePct(scaled),
    }));
    setTargetBasketKaram(safeTarget);
    showToast(`Scaled 22-category basket to ${safeTarget} Karam/Month.`, 'success');
  };

  const handleResetBasketDefaults = () => {
    setAdminConfig((prev) => ({
      ...prev,
      karamToUsd: DEFAULT_ADMIN_CONFIG.karamToUsd,
      usdToSar: DEFAULT_ADMIN_CONFIG.usdToSar,
      monthlyBasketWorkdays: DEFAULT_ADMIN_CONFIG.monthlyBasketWorkdays,
      monthlyBasketDailyHours: DEFAULT_ADMIN_CONFIG.monthlyBasketDailyHours,
      monthlyBasketAppreciation: DEFAULT_ADMIN_CONFIG.monthlyBasketAppreciation,
      monthlyBasketAvailability: DEFAULT_ADMIN_CONFIG.monthlyBasketAvailability,
      basketCategories: ECONOMIC_CATEGORIES_22.map((c) => ({ ...c })),
    }));
    setTargetBasketKaram(88);
    showToast('Reset 22-category basket to 88 Karam/Month and 1 Karam = $16 USD.', 'success');
  };

  if (!isSignedIn || !isAdminUser) {
    return (
      <div className="max-w-2xl mx-auto p-6">
        <div className="ak-gold-container rounded-2xl p-6 text-center space-y-3">
          <ShieldCheck className="w-9 h-9 mx-auto text-[#9C7A35]" />
          <h2 className="font-bold text-xl">
            {!isSignedIn ? 'Administrator Google Sign-In Required' : 'Administrator Access Restricted'}
          </h2>
          <p className="text-sm opacity-85">
            {!isSignedIn
              ? `Sign in with the authorized administrator Google account (${PRIMARY_ADMIN_EMAIL}) to open the Akrmna Admin Panel.`
              : `Signed in as ${currentUser.email}. Access to the Akrmna Admin Panel is strictly restricted to ${PRIMARY_ADMIN_EMAIL}.`}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {!isSignedIn && (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="ak-gold-btn px-4 py-2 rounded-lg text-xs font-bold cursor-pointer"
              >
                Sign in with Google ({PRIMARY_ADMIN_EMAIL})
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveSection('map')}
              className="px-4 py-2 rounded-lg border border-[#C5A059] text-xs font-semibold cursor-pointer"
            >
              Return to Front Map
            </button>
          </div>
        </div>
      </div>
    );
  }

  const toggleUserFlag = (uid: string, field: 'isVerified' | 'isBlocked') => {
    const existing = users.find((u) => u.uid === uid);
    const nextVal = existing ? !existing[field] : true;
    setUsers((prev) =>
      prev.map((u) => (u.uid === uid ? { ...u, [field]: nextVal } : u))
    );
    void setDoc(
      doc(db, 'users_public', uid),
      { [field]: nextVal, updatedAt: new Date().toISOString() },
      { merge: true }
    ).catch(() => {});
    showToast('Updated member status.', 'success');
  };

  const freezeUserDays = (uid: string, days: number) => {
    const until = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
    setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, frozenUntil: until } : u)));
    void setDoc(
      doc(db, 'users_public', uid),
      { frozenUntil: until, updatedAt: new Date().toISOString() },
      { merge: true }
    ).catch(() => {});
    showToast(`Account frozen until ${until}.`, 'info');
  };

  const grantFreeSubscriptionDays = (uid: string, days: number) => {
    const until = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
    setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, subscriptionUntil: until } : u)));
    void setDoc(
      doc(db, 'users_public', uid),
      { subscriptionUntil: until, updatedAt: new Date().toISOString() },
      { merge: true }
    ).catch(() => {});
    showToast(`Granted free platform subscription until ${until}.`, 'success');
  };

  const toggleMuteUser = (uin: string, name: string) => {
    const isMuted = Boolean(adminConfig.mutedUins?.includes(uin));
    setAdminConfig((prev) => {
      const current = prev.mutedUins || [];
      return {
        ...prev,
        mutedUins: isMuted ? current.filter((id) => id !== uin) : [...current, uin],
      };
    });
    showToast(isMuted ? `Unmuted ${name} (${uin}).` : `Muted ${name} (${uin}) from admin appeals.`, 'info');
  };

  const handleAddBlockedArea = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = blockAreaValue.trim();
    if (!cleaned) return;
    setAdminConfig((prev) => {
      const areas = prev.blockedAreas || { countries: [], cities: [], families: [] };
      const existing = areas[blockAreaType] || [];
      if (existing.includes(cleaned)) return prev;
      return {
        ...prev,
        blockedAreas: {
          ...areas,
          [blockAreaType]: [...existing, cleaned],
        },
      };
    });
    setBlockAreaValue('');
    showToast(`Blocked ${blockAreaType.slice(0, -1)}: ${cleaned}`, 'info');
  };

  const handleRemoveBlockedArea = (areaType: 'countries' | 'cities' | 'families', name: string) => {
    setAdminConfig((prev) => {
      const areas = prev.blockedAreas || { countries: [], cities: [], families: [] };
      return {
        ...prev,
        blockedAreas: {
          ...areas,
          [areaType]: (areas[areaType] || []).filter((item) => item !== name),
        },
      };
    });
    showToast(`Restored access for ${name}.`, 'success');
  };

  const handleDeleteReportedContent = (rep: AdminReport) => {
    const parts = rep.targetId.split('::');
    switch (rep.targetType) {
      case 'PeaceRecord':
        setPeaceRecords((prev) => prev.filter((r) => r.id !== rep.targetId));
        void deleteRecordFromFirestore('platform_records', rep.targetId);
        break;
      case 'PeaceComment': {
        const target = peaceRecords.find((r) => r.id === parts[0]);
        if (target) {
          const updated = { ...target, comments: target.comments.filter((c) => c.id !== parts[1]) };
          setPeaceRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          void syncRecordToFirestore('peace_record', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        }
        break;
      }
      case 'PeaceReply': {
        const target = peaceRecords.find((r) => r.id === parts[0]);
        if (target) {
          const updated = {
            ...target,
            comments: target.comments.map((c) =>
              c.id === parts[1] ? { ...c, replies: c.replies.filter((rp) => rp.id !== parts[2]) } : c
            ),
          };
          setPeaceRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          void syncRecordToFirestore('peace_record', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        }
        break;
      }
      case 'InterestPost':
        setInterestPosts((prev) => prev.filter((p) => p.id !== rep.targetId));
        void deleteRecordFromFirestore('platform_records', rep.targetId);
        break;
      case 'NegotiationMessage': {
        const msgIdx = Number(parts[1]);
        const target = interestResponses.find((resp) => resp.id === parts[0]);
        if (target) {
          const updated = {
            ...target,
            negotiationMessages: target.negotiationMessages.filter((_, idx) => idx !== msgIdx),
          };
          setInterestResponses((prev) => prev.map((resp) => (resp.id === updated.id ? updated : resp)));
          void syncRecordToFirestore('interest_response', updated.id, `Response ${updated.senderName}`, updated, Boolean(updated.isMock), updated.senderUid);
        }
        break;
      }
      case 'ServiceLog':
      case 'Recognition':
        setRecognitions((prev) => prev.filter((r) => r.id !== rep.targetId));
        void deleteRecordFromFirestore('platform_records', rep.targetId);
        break;
      case 'RecognitionReply': {
        const target = recognitions.find((r) => r.id === rep.targetId);
        if (target) {
          const updated = { ...target, reply: undefined, replyMedia: undefined };
          setRecognitions((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          void syncRecordToFirestore('recognition_record', updated.id, `Recognition ${updated.toName}`, updated, Boolean(updated.isMock), updated.fromUid);
        }
        break;
      }
      case 'RoomChat': {
        const target = rooms.find((rm) => rm.id === parts[0]);
        if (target) {
          const updated = { ...target, chatMessages: target.chatMessages.filter((m) => m.id !== parts[1]) };
          setRooms((prev) => prev.map((rm) => (rm.id === updated.id ? updated : rm)));
          void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
        }
        break;
      }
      case 'RoomListing': {
        const target = rooms.find((rm) => rm.id === parts[0]);
        if (target) {
          const updated = { ...target, linkedListings: target.linkedListings.filter((dl) => dl.id !== parts[1]) };
          setRooms((prev) => prev.map((rm) => (rm.id === updated.id ? updated : rm)));
          void syncRecordToFirestore('group_room', updated.id, updated.title, updated, Boolean(updated.isMock), updated.leaderUid);
        }
        break;
      }
      case 'EducationLesson':
        setEducationLessons((prev) => prev.filter((l) => l.id !== rep.targetId));
        void deleteRecordFromFirestore('platform_records', rep.targetId);
        break;
      case 'EducationDebate': {
        const target = educationLessons.find((l) => l.id === parts[0]);
        if (target) {
          const updated = { ...target, debates: target.debates.filter((d) => d.id !== parts[1]) };
          setEducationLessons((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
          void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        }
        break;
      }
      case 'EducationEvidence': {
        const evIdx = Number(parts[2]);
        const target = educationLessons.find((l) => l.id === parts[0]);
        if (target) {
          const updated = {
            ...target,
            debates: target.debates.map((d) =>
              d.id === parts[1]
                ? { ...d, evidenceComments: d.evidenceComments.filter((_, i) => i !== evIdx) }
                : d
            ),
          };
          setEducationLessons((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
          void syncRecordToFirestore('education_lesson', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        }
        break;
      }
      case 'AIFunction':
        setAiFunctions((prev) => prev.filter((fn) => fn.id !== rep.targetId));
        void deleteRecordFromFirestore('platform_records', rep.targetId);
        break;
      case 'AIFunctionReview': {
        const rIdx = Number(parts[1]);
        const target = aiFunctions.find((fn) => fn.id === parts[0]);
        if (target) {
          const updated = { ...target, reviews: target.reviews.filter((_, i) => i !== rIdx) };
          setAiFunctions((prev) => prev.map((fn) => (fn.id === updated.id ? updated : fn)));
          void syncRecordToFirestore('ai_function', updated.id, updated.title, updated, Boolean(updated.isMock), updated.developerUid);
        }
        break;
      }
      case 'PhysicalProduct':
        setPhysicalProducts((prev) => prev.filter((p) => p.id !== rep.targetId));
        void deleteRecordFromFirestore('platform_records', rep.targetId);
        break;
      case 'HealthGuide':
        setHealthGuides((prev) => prev.filter((g) => g.id !== rep.targetId));
        void deleteRecordFromFirestore('platform_records', rep.targetId);
        break;
      case 'ConsultationChat': {
        const target = doctorProfiles.find((d) => d.id === parts[0]);
        if (target) {
          const updated = {
            ...target,
            bookings: target.bookings.map((bk) =>
              bk.id === parts[1]
                ? { ...bk, consultationChat: (bk.consultationChat || []).filter((cm) => cm.id !== parts[2]) }
                : bk
            ),
          };
          setDoctorProfiles((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
          void syncRecordToFirestore('doctor_profile', updated.id, updated.doctorName, updated, Boolean(updated.isMock), updated.doctorUid);
        }
        break;
      }
      case 'AssociationProject': {
        const target = associations.find((a) => a.id === parts[0]);
        if (target) {
          const updated = { ...target, projects: target.projects.filter((p) => p.id !== parts[1]) };
          setAssociations((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
          void syncRecordToFirestore('association', updated.id, updated.name, updated, Boolean(updated.isMock), updated.leaderUid);
        }
        break;
      }
      case 'AssociationGuide': {
        const target = associations.find((a) => a.id === parts[0]);
        if (target) {
          const updated = {
            ...target,
            projects: target.projects.map((p) =>
              p.id === parts[1]
                ? {
                    ...p,
                    functions: p.functions.map((f) =>
                      f.id === parts[2] ? { ...f, guides: f.guides.filter((g) => g.id !== parts[3]) } : f
                    ),
                  }
                : p
            ),
          };
          setAssociations((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
          void syncRecordToFirestore('association', updated.id, updated.name, updated, Boolean(updated.isMock), updated.leaderUid);
        }
        break;
      }
      case 'AssociationExecLog': {
        const exIdx = Number(parts[4]);
        const target = associations.find((a) => a.id === parts[0]);
        if (target) {
          const updated = {
            ...target,
            projects: target.projects.map((p) =>
              p.id === parts[1]
                ? {
                    ...p,
                    functions: p.functions.map((f) =>
                      f.id === parts[2]
                        ? {
                            ...f,
                            guides: f.guides.map((g) =>
                              g.id === parts[3]
                                ? { ...g, executionLogs: g.executionLogs.filter((_, i) => i !== exIdx) }
                                : g
                            ),
                          }
                        : f
                    ),
                  }
                : p
            ),
          };
          setAssociations((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
          void syncRecordToFirestore('association', updated.id, updated.name, updated, Boolean(updated.isMock), updated.leaderUid);
        }
        break;
      }
      case 'AssociationGuideComment': {
        const cmIdx = Number(parts[4]);
        const target = associations.find((a) => a.id === parts[0]);
        if (target) {
          const updated = {
            ...target,
            projects: target.projects.map((p) =>
              p.id === parts[1]
                ? {
                    ...p,
                    functions: p.functions.map((f) =>
                      f.id === parts[2]
                        ? {
                            ...f,
                            guides: f.guides.map((g) =>
                              g.id === parts[3]
                                ? { ...g, comments: g.comments.filter((_, i) => i !== cmIdx) }
                                : g
                            ),
                          }
                        : f
                    ),
                  }
                : p
            ),
          };
          setAssociations((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
          void syncRecordToFirestore('association', updated.id, updated.name, updated, Boolean(updated.isMock), updated.leaderUid);
        }
        break;
      }
      case 'AssociationScopeChat': {
        const target = associations.find((a) => a.id === parts[0]);
        if (target) {
          const updated = { ...target, scopeChat: target.scopeChat.filter((s) => s.id !== parts[1]) };
          setAssociations((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
          void syncRecordToFirestore('association', updated.id, updated.name, updated, Boolean(updated.isMock), updated.leaderUid);
        }
        break;
      }
      case 'AssociationInvestorChat': {
        const target = associations.find((a) => a.id === parts[0]);
        if (target) {
          const updated = {
            ...target,
            projects: target.projects.map((p) =>
              p.id === parts[1] && p.investmentRequest
                ? {
                    ...p,
                    investmentRequest: {
                      ...p.investmentRequest,
                      investorChat: p.investmentRequest.investorChat.filter((c) => c.id !== parts[2]),
                    },
                  }
                : p
            ),
          };
          setAssociations((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
          void syncRecordToFirestore('association', updated.id, updated.name, updated, Boolean(updated.isMock), updated.leaderUid);
        }
        break;
      }
      case 'AssociationPrivateChat': {
        const target = associations.find((a) => a.id === parts[0]);
        if (target) {
          const updated = {
            ...target,
            projects: target.projects.map((p) =>
              p.id === parts[1] && p.investmentRequest
                ? {
                    ...p,
                    investmentRequest: {
                      ...p.investmentRequest,
                      privateLeaderChat: (p.investmentRequest.privateLeaderChat || []).filter((c) => c.id !== parts[2]),
                    },
                  }
                : p
            ),
          };
          setAssociations((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
          void syncRecordToFirestore('association', updated.id, updated.name, updated, Boolean(updated.isMock), updated.leaderUid);
        }
        break;
      }
      case 'MarketplaceListing':
        setMarketplaceListings((prev) => prev.filter((m) => m.id !== rep.targetId));
        void deleteRecordFromFirestore('platform_records', rep.targetId);
        break;
      case 'LogisticsProvider':
        setLogisticsProviders((prev) => prev.filter((lp) => lp.id !== rep.targetId));
        void deleteRecordFromFirestore('platform_records', rep.targetId);
        break;
      case 'MapPin':
        setMapPins((prev) => prev.filter((pin) => pin.id !== rep.targetId));
        void deleteRecordFromFirestore('map_pins', rep.targetId);
        break;
      case 'NewsPost': {
        const linkedPins = mapPins.filter((pin) => pin.linkedEntityId === rep.targetId || pin.id === `pin-${rep.targetId}`);
        setNewsPosts((prev) => prev.filter((p) => p.id !== rep.targetId));
        setMapPins((prev) => prev.filter((pin) => pin.linkedEntityId !== rep.targetId && pin.id !== `pin-${rep.targetId}`));
        void deleteRecordFromFirestore('platform_records', rep.targetId);
        linkedPins.forEach((pin) => void deleteRecordFromFirestore('map_pins', pin.id));
        break;
      }
      case 'NewsComment': {
        const target = newsPosts.find((p) => p.id === parts[0]);
        if (target) {
          const updated = { ...target, comments: target.comments.filter((c) => c.id !== parts[1]) };
          setNewsPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        }
        break;
      }
      case 'NewsReply': {
        const target = newsPosts.find((p) => p.id === parts[0]);
        if (target) {
          const updated = {
            ...target,
            comments: target.comments.map((c) =>
              c.id === parts[1] ? { ...c, replies: c.replies.filter((rp) => rp.id !== parts[2]) } : c
            ),
          };
          setNewsPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          void syncRecordToFirestore('news_post', updated.id, updated.title, updated, Boolean(updated.isMock), updated.ownerUid);
        }
        break;
      }
      case 'User':
        setUsers((prev) => prev.map((u) => (u.uid === rep.targetId ? { ...u, isBlocked: true } : u)));
        void setDoc(
          doc(db, 'users_public', rep.targetId),
          { isBlocked: true, updatedAt: new Date().toISOString() },
          { merge: true }
        ).catch(() => {});
        break;
      default:
        break;
    }
    setReports((prev) => prev.map((r) => (r.id === rep.id ? { ...r, status: 'Resolved' } : r)));
    void setDoc(doc(db, 'reports', rep.id), { status: 'Resolved' }, { merge: true }).catch(() => {});
    showToast(`Removed reported ${rep.targetType} (${rep.targetTitle}) and resolved report.`, 'success');
  };

  const handleAddDelegate = (e: React.FormEvent) => {
    e.preventDefault();
    const matched = users.find((u) => u.email.toLowerCase() === delegateEmail.trim().toLowerCase());
    if (!matched) {
      showToast('No registered member matches that email.', 'error');
      return;
    }
    setAdminConfig((prev) => ({
      ...prev,
      delegates: [
        ...prev.delegates.filter((d) => d.uid !== matched.uid),
        {
          uid: matched.uid,
          uin: matched.uin,
          email: matched.email,
          name: matched.displayName,
          permissions: delegatePerms.split(',').map((s) => s.trim()).filter(Boolean),
          votesForActingCeo: [],
        },
      ],
    }));
    setDelegateEmail('');
    showToast(`Delegated admin permissions to ${matched.displayName}.`, 'success');
  };

  const handleVoteActingCeo = (delegateUid: string) => {
    setAdminConfig((prev) => ({
      ...prev,
      delegates: prev.delegates.map((d) => {
        const clean = d.votesForActingCeo.filter((v) => v !== currentUser.uid);
        return d.uid === delegateUid ? { ...d, votesForActingCeo: [...clean, currentUser.uid] } : { ...d, votesForActingCeo: clean };
      }),
    }));
    showToast('Recorded Acting CEO delegate vote.', 'success');
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ak-border)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest opacity-60">UIN-1 Control Console · Governance · Mock Data · Exchange</p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">Akrmna Admin Panel</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <SectionGuideButton section="admin" />
          <button
            type="button"
            onClick={() => void adminAddMockData()}
            className="px-4 py-2 rounded-lg border border-[#C5A059] text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-[#C5A059]/10"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#C5A059]" /> Add Mock Data
          </button>
          <button
            type="button"
            onClick={() => void adminDeleteAllMockData()}
            className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-red-700"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete All Mock Data
          </button>
        </div>
      </div>

      {/* Exchange & Fee Controls + Absence & Delegation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="ak-gold-container rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <Sliders className="w-5 h-5 text-[#9C7A35]" /> Economy Exchange & Fee Controls
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold block mb-1">1 Karam = USD (Default $16)</label>
              <input
                type="number"
                min={0.1}
                step={0.5}
                value={adminConfig.karamToUsd}
                onChange={(e) =>
                  setAdminConfig((p) => ({ ...p, karamToUsd: Math.max(0.1, Number(e.target.value) || 16) }))
                }
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">1 USD = SAR</label>
              <input
                type="number"
                min={0.1}
                step={0.05}
                value={adminConfig.usdToSar}
                onChange={(e) =>
                  setAdminConfig((p) => ({ ...p, usdToSar: Math.max(0.1, Number(e.target.value) || 3.75) }))
                }
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Monthly Service Fee (%)</label>
              <input
                type="number"
                step={0.5}
                value={adminConfig.monthlyServiceFeePct}
                onChange={(e) => setAdminConfig((p) => ({ ...p, monthlyServiceFeePct: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Tech & Engineering Fee (%)</label>
              <input
                type="number"
                step={1}
                value={adminConfig.techFeePct}
                onChange={(e) => setAdminConfig((p) => ({ ...p, techFeePct: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white/75 text-[#1A1610] border border-[#C5A059] text-xs flex flex-wrap items-center justify-between gap-2 font-mono-num">
            <span>
              Live Rate: <strong>1 K = ${adminConfig.karamToUsd} USD</strong> ({(adminConfig.karamToUsd * adminConfig.usdToSar).toFixed(2)} SAR)
            </span>
            <span>
              Basket ({basketTotalKaram} K): <strong>${(basketTotalKaram * adminConfig.karamToUsd).toLocaleString()} USD/Mo</strong>
            </span>
          </div>

          <div className="pt-2 border-t border-[#C5A059]/40 space-y-2 text-xs">
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={adminConfig.adminAbsent}
                onChange={(e) => setAdminConfig((p) => ({ ...p, adminAbsent: e.target.checked }))}
              />
              Mark Founder Absent (Activates Acting CEO / Successor Protocol)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="email"
                value={successorEmail}
                onChange={(e) => setSuccessorEmail(e.target.value)}
                placeholder="Absence Successor Email"
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
              <input
                type="email"
                value={actingCeoEmail}
                onChange={(e) => setActingCeoEmail(e.target.value)}
                placeholder="Acting CEO Email"
                className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setAdminConfig((p) => ({ ...p, successorEmail, actingCeoEmail }));
                showToast('Saved Administrator succession & fee configuration.', 'success');
              }}
              className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer"
            >
              Save Admin Settings
            </button>
          </div>
        </div>

        {/* Task Delegation & Acting CEO Election */}
        <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <Users className="w-5 h-5 text-[#C5A059]" /> Task Delegation & Acting CEO Election
          </h2>
          <form onSubmit={handleAddDelegate} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <input
              type="email"
              required
              value={delegateEmail}
              onChange={(e) => setDelegateEmail(e.target.value)}
              placeholder="Member email"
              className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
            />
            <input
              type="text"
              value={delegatePerms}
              onChange={(e) => setDelegatePerms(e.target.value)}
              placeholder="Permissions"
              className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
            />
            <button type="submit" className="ak-gold-btn px-3 py-2 rounded-lg cursor-pointer">
              Add Delegate
            </button>
          </form>

          <div className="space-y-2 text-xs">
            {adminConfig.delegates.map((d) => (
              <div key={d.uid} className="p-3 rounded-xl border border-[var(--ak-border)] flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold">{d.name} ({d.uin})</p>
                  <p className="opacity-70">{d.email} · Perms: {d.permissions.join(', ')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleVoteActingCeo(d.uid)}
                  className="ak-gold-btn px-3 py-1.5 rounded-lg cursor-pointer font-mono-num"
                >
                  Vote Acting CEO ({d.votesForActingCeo.length})
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Adjustable 22-Category Living Basket & Feasible Calculation */}
      <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ak-border)] pb-3">
          <div>
            <h2 className="font-bold text-lg">
              22-Category Living Basket & Feasible Calculation (Default: 88 Karam/Mo @ $16 USD)
            </h2>
            <p className="text-xs opacity-70">
              Adjust any category allocation, USD reference, or monthly earning benchmark. Shares update automatically across Akrmna Bank & all categories.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetBasketDefaults}
            className="px-3 py-1.5 rounded-lg border border-[#C5A059] text-xs font-semibold cursor-pointer hover:bg-[#C5A059]/10"
          >
            Reset to 88 K / $16 Default
          </button>
        </div>

        {/* Feasible Calculation & Proportional Scaling Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-7 ak-gold-container rounded-xl p-4 space-y-3">
            <p className="font-bold uppercase tracking-wider">Feasible Monthly Earning Calculation</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label className="space-y-1">
                <span className="font-semibold block">Workdays / Mo</span>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={workdays}
                  onChange={(e) =>
                    setAdminConfig((p) => ({ ...p, monthlyBasketWorkdays: Math.max(1, Number(e.target.value) || 22) }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold block">Daily Hours (≤12)</span>
                <input
                  type="number"
                  min={0.5}
                  max={12}
                  step={0.5}
                  value={dailyHours}
                  onChange={(e) =>
                    setAdminConfig((p) => ({
                      ...p,
                      monthlyBasketDailyHours: Math.min(12, Math.max(0.5, Number(e.target.value) || 4)),
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold block">Appreciation (1–10)</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={basketApp}
                  onChange={(e) =>
                    setAdminConfig((p) => ({
                      ...p,
                      monthlyBasketAppreciation: Math.min(10, Math.max(1, Number(e.target.value) || 5)),
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold block">Availability (1–10)</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={basketAvail}
                  onChange={(e) =>
                    setAdminConfig((p) => ({
                      ...p,
                      monthlyBasketAvailability: Math.min(10, Math.max(1, Number(e.target.value) || 5)),
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                />
              </label>
            </div>
            <div className="p-2.5 rounded-lg bg-white/80 text-[#1A1610] border border-[#C5A059] flex flex-wrap items-center justify-between gap-2 font-mono-num">
              <span>
                ({dailyHours}h × {basketApp} ÷ {basketAvail}) = <strong>{dailyFeasibleKaram} K/day</strong> × {workdays}d ={' '}
                <strong>{monthlyFeasibleKaram} K/Mo</strong> (${(monthlyFeasibleKaram * adminConfig.karamToUsd).toLocaleString()} USD)
              </span>
              <span
                className={`font-bold ${
                  monthlyFeasibleKaram >= basketTotalKaram ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {monthlyFeasibleKaram >= basketTotalKaram
                  ? `Feasible (+${(monthlyFeasibleKaram - basketTotalKaram).toFixed(2)} K surplus)`
                  : `Deficit (${(monthlyFeasibleKaram - basketTotalKaram).toFixed(2)} K)`}
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-[var(--ak-border)] p-4 space-y-3">
            <p className="font-bold uppercase tracking-wider opacity-80">Scale Entire 22-Category Basket</p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={1}
                step={1}
                value={targetBasketKaram}
                onChange={(e) => setTargetBasketKaram(Number(e.target.value))}
                className="w-28 px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
              />
              <button
                type="button"
                onClick={() => handleScaleBasketToTarget(targetBasketKaram)}
                className="ak-gold-btn px-3 py-2 rounded-lg cursor-pointer"
              >
                Scale to Target (K/Mo)
              </button>
              <button
                type="button"
                onClick={() => handleScaleBasketToTarget(monthlyFeasibleKaram)}
                className="px-3 py-2 rounded-lg border border-[var(--ak-border)] cursor-pointer hover:border-[#C5A059]"
              >
                Match {monthlyFeasibleKaram} K
              </button>
            </div>
            <p className="text-[11px] opacity-75 font-mono-num">
              Current Basket Total: <strong>{basketTotalKaram} K/Mo</strong> = ${(basketTotalKaram * adminConfig.karamToUsd).toLocaleString()} USD ={' '}
              {(basketTotalKaram * adminConfig.karamToUsd * adminConfig.usdToSar).toLocaleString()} SAR · 50% Cap = {(basketTotalKaram * 0.5).toFixed(1)} K
            </p>
          </div>
        </div>

        {/* Editable 22-Category Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--ak-border)] uppercase opacity-70">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">Category Name</th>
                <th className="py-2 pr-2">Karam / Mo</th>
                <th className="py-2 pr-2">Share (%)</th>
                <th className="py-2 pr-2">USD / Mo</th>
                <th className="py-2 pr-2">Time Covered</th>
                <th className="py-2 pr-2">Payment Type</th>
                <th className="py-2">Example</th>
              </tr>
            </thead>
            <tbody>
              {basketCategories.map((cat) => (
                <tr key={cat.id} className="border-b border-[var(--ak-border)]/60">
                  <td className="py-1.5 pr-2 font-mono-num opacity-70">{cat.id}</td>
                  <td className="py-1.5 pr-2">
                    <input
                      type="text"
                      value={cat.name}
                      onChange={(e) => handleUpdateBasketCategory(cat.id, { name: e.target.value })}
                      className="w-44 px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent font-medium"
                    />
                  </td>
                  <td className="py-1.5 pr-2">
                    <input
                      type="number"
                      min={0}
                      step={0.25}
                      value={cat.karamPerMonth}
                      onChange={(e) =>
                        handleUpdateBasketCategory(
                          cat.id,
                          { karamPerMonth: Math.max(0, Number(e.target.value) || 0) },
                          true
                        )
                      }
                      className="w-20 px-2 py-1 rounded border border-[#C5A059] bg-transparent font-mono-num font-bold text-[#B38834]"
                    />
                  </td>
                  <td className="py-1.5 pr-2 font-mono-num">{cat.pct}%</td>
                  <td className="py-1.5 pr-2 font-mono-num">
                    ${(cat.karamPerMonth * adminConfig.karamToUsd).toFixed(2)}
                  </td>
                  <td className="py-1.5 pr-2">
                    <input
                      type="text"
                      value={cat.typicalTimeCovered}
                      onChange={(e) =>
                        handleUpdateBasketCategory(cat.id, { typicalTimeCovered: e.target.value })
                      }
                      className="w-32 px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent"
                    />
                  </td>
                  <td className="py-1.5 pr-2">
                    <input
                      type="text"
                      value={cat.paymentType}
                      onChange={(e) =>
                        handleUpdateBasketCategory(cat.id, { paymentType: e.target.value })
                      }
                      className="w-36 px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent"
                    />
                  </td>
                  <td className="py-1.5">
                    <input
                      type="text"
                      value={cat.example}
                      onChange={(e) =>
                        handleUpdateBasketCategory(cat.id, { example: e.target.value })
                      }
                      className="w-44 px-2 py-1 rounded border border-[var(--ak-border)] bg-transparent"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#C5A059] font-bold font-mono-num">
                <td className="py-2 pr-2" colSpan={2}>Total 22-Category Monthly Basket</td>
                <td className="py-2 pr-2 text-[#B38834]">{basketTotalKaram} K</td>
                <td className="py-2 pr-2">
                  {basketCategories.reduce((s, c) => s + c.pct, 0).toFixed(1)}%
                </td>
                <td className="py-2 pr-2">
                  ${(basketTotalKaram * adminConfig.karamToUsd).toLocaleString()}
                </td>
                <td className="py-2" colSpan={3}>
                  {(basketTotalKaram * adminConfig.karamToUsd * adminConfig.usdToSar).toLocaleString()} SAR / Mo
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Doctor License Verification Queue */}
      {(() => {
        const pendingDoctors = [...doctorProfiles]
          .filter((d) => d.verificationStatus === 'Pending' || d.verificationStatus === 'Rejected' || d.verificationStatus === 'Approved')
          .sort((a, b) => (a.verificationStatus === 'Pending' ? -1 : b.verificationStatus === 'Pending' ? 1 : 0));
        const unflaggedQueue = doctorProfiles.filter((d) => !d.isMock && !d.verificationStatus);
        const queue = [...pendingDoctors, ...unflaggedQueue];
        const pendingCount = queue.filter((d) => d.verificationStatus !== 'Approved').length;
        return (
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-lg flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#C5A059]" /> Certified Doctor License Queue ({pendingCount} Pending)
              </h2>
              <span className="text-xs opacity-70">
                Verify medical board licenses before granting the Doctor role &amp; patient fee minting privileges.
              </span>
            </div>
            {queue.length === 0 ? (
              <p className="text-xs opacity-65">No pending or submitted doctor license applications.</p>
            ) : (
              <div className="space-y-2.5">
                {queue.map((d) => {
                  const certHref = sanitizeHttpUrl(d.certification?.documentUrl);
                  return (
                    <div key={d.id} className="p-3 rounded-xl border border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm">{d.doctorName} ({d.doctorUin})</span>
                          <span
                            className={`px-2 py-0.5 rounded font-semibold ${
                              d.verificationStatus === 'Approved'
                                ? 'bg-emerald-600/15 text-emerald-600'
                                : d.verificationStatus === 'Rejected'
                                  ? 'bg-red-600/15 text-red-600'
                                  : 'bg-amber-500/15 text-amber-600'
                            }`}
                          >
                            {d.verificationStatus || 'Pending'}
                          </span>
                        </div>
                        <p className="opacity-80">
                          Specialty: <strong>{d.specialty}</strong> · {d.city}, {d.country}
                        </p>
                        {d.certification && (
                          <p className="font-mono-num opacity-75">
                            License: {d.certification.licenseNumber} · Board: {d.certification.authority}
                            {certHref && (
                              <>
                                {' · '}
                                <a href={certHref} target="_blank" rel="noopener noreferrer" className="text-[#C5A059] underline inline-flex items-center gap-0.5">
                                  Registry Doc <ExternalLink className="w-3 h-3" />
                                </a>
                              </>
                            )}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {d.verificationStatus !== 'Approved' && (
                          <button
                            type="button"
                            onClick={() => void adminApproveDoctor(d.id, 'Approved')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve Doctor
                          </button>
                        )}
                        {d.verificationStatus !== 'Rejected' && (
                          <button
                            type="button"
                            onClick={() => void adminApproveDoctor(d.id, 'Rejected')}
                            className="px-3 py-1.5 rounded-lg border border-red-500 text-red-500 font-semibold cursor-pointer hover:bg-red-500/10"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* Anti-Cheat Flagged & Escrow-Held Service Logs Audit */}
      {(() => {
        const auditLogs = recognitions.filter(
          (r) =>
            !r.isMock &&
            (Boolean(r.collusionFlagReason) || r.confirmationStatus === 'Pending Confirmation')
        );
        return (
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-lg flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-[#C5A059]" /> Anti-Cheat &amp; 24h Escrow Service Log Audit ({auditLogs.length})
              </h2>
              <span className="text-xs opacity-70">
                Review high-value, repeat-pair, small-entity, or newly created service logs before claims release.
              </span>
            </div>
            {auditLogs.length === 0 ? (
              <p className="text-xs opacity-65">No flagged or pending service logs right now.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1 text-xs">
                {auditLogs.map((r) => (
                  <div key={r.id} className="p-3 rounded-xl border border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold">{r.fromName} → {r.toName}</span>
                        <span className="font-mono-num font-bold text-[#B38834]">+{r.karamGenerated} K</span>
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 font-semibold">
                          {r.confirmationStatus}
                        </span>
                      </div>
                      {r.collusionFlagReason && (
                        <p className="text-amber-600 font-medium">{r.collusionFlagReason}</p>
                      )}
                      <p className="opacity-75">
                        {r.serviceWords} · Confirmations: {r.confirmedByUids?.length || 0} / {r.minConfirmationsRequired || 1}
                        {r.claimableAfter ? ` · Claimable After: ${new Date(r.claimableAfter).toLocaleString()}` : ''}
                      </p>
                    </div>
                    {r.confirmationStatus !== 'Denied' && (
                      <button
                        type="button"
                        onClick={() => {
                          const updated = { ...r, confirmationStatus: 'Denied' as const };
                          setRecognitions((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
                          void syncRecordToFirestore('recognition_record', updated.id, updated.serviceWords || 'Denied Log', updated, false, updated.fromUid);
                          showToast(`Denied & froze Karam claim for ${r.toName}.`, 'info');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold cursor-pointer hover:bg-red-700"
                      >
                        Force Deny &amp; Freeze
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* User Directory & Verification */}
      <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <Database className="w-5 h-5 text-[#C5A059]" /> Global Member Registry ({users.length})
          </h2>
          <span className="text-xs opacity-75 font-mono-num">
            Real Accounts: {users.filter((u) => !u.isMock).length} · Mock Accounts: {users.filter((u) => u.isMock).length}
          </span>
        </div>
        {users.length === 0 ? (
          <p className="text-xs opacity-65">No member accounts loaded. Signed-in Google accounts appear here automatically.</p>
        ) : (
        <div className="space-y-2">
          {users.map((u) => {
            const isMuted = Boolean(adminConfig.mutedUins?.includes(u.uin));
            return (
              <div key={u.uid} className="p-3 rounded-xl border border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-3">
                <UserBadge
                  uid={u.uid}
                  name={u.displayName}
                  uin={u.uin}
                  avatarUrl={u.avatarUrl}
                  subtitle={`${u.isMock ? '[Mock Account] · ' : '[Google Account] · '}${u.email} · ${u.city}, ${u.country} · ${u.balanceKaram} K · Trial: ${u.lockedTrialKaram || 0} K${u.subscriptionUntil ? ` · Sub: ${u.subscriptionUntil}` : ''}`}
                />
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {(u.lockedTrialKaram || 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => void adminGraduateTrialCredit(u.uid)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" /> Graduate Trial &amp; Verify
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleUserFlag(u.uid, 'isVerified')}
                    className={`px-3 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer ${
                      u.isVerified ? 'border-emerald-500 text-emerald-500 font-semibold' : 'border-[var(--ak-border)]'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" /> {u.isVerified ? 'Verified' : 'Verify'}
                  </button>
                  <button
                    type="button"
                    onClick={() => grantFreeSubscriptionDays(u.uid, 30)}
                    className="px-3 py-1.5 rounded-lg border border-[#C5A059] text-[#C5A059] flex items-center gap-1 cursor-pointer hover:bg-[#C5A059]/10"
                  >
                    <Award className="w-3.5 h-3.5" /> {u.subscriptionUntil ? 'Extend 30d Sub' : 'Grant 30d Sub'}
                  </button>
                  <button
                    type="button"
                    onClick={() => freezeUserDays(u.uid, 7)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] cursor-pointer"
                  >
                    {u.frozenUntil ? `Frozen (${u.frozenUntil})` : 'Freeze 7d'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMuteUser(u.uin, u.displayName)}
                    className={`px-3 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer ${
                      isMuted ? 'border-amber-500 text-amber-500 font-semibold' : 'border-[var(--ak-border)]'
                    }`}
                  >
                    {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    {isMuted ? 'Muted' : 'Mute'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleUserFlag(u.uid, 'isBlocked')}
                    className={`px-3 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer ${
                      u.isBlocked ? 'border-red-500 text-red-500 font-semibold' : 'border-[var(--ak-border)]'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" /> {u.isBlocked ? 'Blocked' : 'Block'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </div>

      {/* Group/Area Blocking & Blocked Appeals Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#C5A059]" /> Group & Area Blocking (Countries · Cities · Families)
          </h2>
          <form onSubmit={handleAddBlockedArea} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <select
              value={blockAreaType}
              onChange={(e) => setBlockAreaType(e.target.value as 'countries' | 'cities' | 'families')}
              className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
            >
              <option value="countries">Country</option>
              <option value="cities">City</option>
              <option value="families">Family Group</option>
            </select>
            <input
              type="text"
              required
              value={blockAreaValue}
              onChange={(e) => setBlockAreaValue(e.target.value)}
              placeholder="Exact area or family name"
              className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
            />
            <button type="submit" className="px-3 py-2 rounded-lg bg-red-600 text-white font-semibold cursor-pointer hover:bg-red-700">
              Block Area
            </button>
          </form>

          <div className="space-y-2 text-xs">
            {(['countries', 'cities', 'families'] as const).map((areaKey) => {
              const items = adminConfig.blockedAreas?.[areaKey] || [];
              if (items.length === 0) return null;
              return (
                <div key={areaKey} className="p-2.5 rounded-xl border border-[var(--ak-border)] space-y-1.5">
                  <p className="font-bold uppercase tracking-wider text-[11px] opacity-70">Blocked {areaKey}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((name) => (
                      <span
                        key={name}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/15 text-red-500 font-semibold"
                      >
                        {name}
                        <button
                          type="button"
                          onClick={() => handleRemoveBlockedArea(areaKey, name)}
                          className="underline cursor-pointer text-[11px]"
                        >
                          Unblock
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
            {(!adminConfig.blockedAreas?.countries?.length &&
              !adminConfig.blockedAreas?.cities?.length &&
              !adminConfig.blockedAreas?.families?.length) && (
              <p className="text-xs opacity-65">No countries, cities, or family groups are currently blocked.</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-lg flex items-center gap-2">
              <Mail className="w-5 h-5 text-[#C5A059]" /> Blocked User Appeals Inbox ({adminConfig.adminInbox?.length || 0})
            </h2>
            {(adminConfig.adminInbox?.length || 0) > 0 && (
              <button
                type="button"
                onClick={() => {
                  setAdminConfig((prev) => ({ ...prev, adminInbox: [] }));
                  showToast('Cleared admin appeals inbox.', 'info');
                }}
                className="px-2.5 py-1 rounded-lg border border-[var(--ak-border)] text-xs cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>
          {!adminConfig.adminInbox || adminConfig.adminInbox.length === 0 ? (
            <p className="text-xs opacity-65">No appeals from blocked users or groups.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {adminConfig.adminInbox.map((msg) => (
                <div key={msg.id} className="p-3 rounded-xl border border-[var(--ak-border)] text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{msg.fromName} ({msg.fromUin})</span>
                    <span className="opacity-60">{new Date(msg.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="opacity-90">{msg.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* P2P Karam Exchange Fraud & Theft Settlement */}
      {(() => {
        const disputeOrders = [...p2pOrders]
          .filter((o) => o.status === 'Disputed' || o.status === 'SettledReleaseBuyer' || o.status === 'SettledRefundSeller')
          .sort((a, b) => (a.status === 'Disputed' && b.status !== 'Disputed' ? -1 : a.status !== 'Disputed' && b.status === 'Disputed' ? 1 : 0));
        const openDisputeCount = disputeOrders.filter((o) => o.status === 'Disputed').length;

        return (
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-lg flex items-center gap-2">
                <Scale className="w-5 h-5 text-[#C5A059]" /> P2P Karam Exchange Fraud & Theft Disputes ({openDisputeCount} Open)
              </h2>
              <span className="text-xs opacity-70">
                Inspect attached payment invoices & dispute evidence, then release escrowed Karam to Buyer or refund Seller.
              </span>
            </div>

            {disputeOrders.length === 0 ? (
              <p className="text-xs opacity-65">No P2P Karam exchange fraud or theft disputes at this time.</p>
            ) : (
              <div className="space-y-3">
                {disputeOrders.map((ord) => {
                  const safeInv = sanitizeHttpUrl(ord.invoiceUrl);
                  const safeEv = sanitizeHttpUrl(ord.disputeEvidenceUrl);
                  const noteVal = p2pNoteInputs[ord.id] || '';
                  return (
                    <div key={ord.id} className="ak-gold-container rounded-2xl p-4 space-y-3 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-sm font-mono-num">
                            {ord.karamAmount} Karam ⇄ {ord.fiatPriceTotal} {ord.fiatCurrency} ({ord.paymentMethod})
                          </p>
                          <p className="opacity-80">
                            Order ID: <span className="font-mono-num">{ord.id}</span> · Seller: <strong>{ord.sellerName || '?'} ({ord.sellerUin || '?'})</strong> · Buyer:{' '}
                            <strong>{ord.buyerName || '?'} ({ord.buyerUin || '?'})</strong>
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg font-bold ${
                            ord.status === 'Disputed' ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {ord.status}
                        </span>
                      </div>

                      <div className="bg-white/80 rounded-xl p-3 border border-[#C5A059]/40 text-[#1A1610] space-y-1.5">
                        <p><strong>Payment Account / Method:</strong> {ord.paymentDetails}</p>
                        {ord.invoiceNote && <p><strong>Buyer Invoice Note:</strong> {ord.invoiceNote}</p>}
                        {safeInv && (
                          <p>
                            <a href={safeInv} target="_blank" rel="noopener noreferrer" className="text-[#9C7A35] underline font-semibold inline-flex items-center gap-1">
                              Inspect Buyer Payment Invoice <ExternalLink className="w-3 h-3" />
                            </a>
                          </p>
                        )}
                        <div className="pt-1.5 border-t border-black/10">
                          <p className="font-bold text-red-700 flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" /> Fraud / Theft Report by {ord.disputeReportedByName || 'Participant'} ({ord.disputeReportedByUin || '—'}):
                          </p>
                          <p className="mt-0.5">{ord.disputeReason}</p>
                          {safeEv && (
                            <a href={safeEv} target="_blank" rel="noopener noreferrer" className="text-[#9C7A35] underline font-semibold inline-flex items-center gap-1 mt-1">
                              Inspect Dispute Evidence <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      {ord.status === 'Disputed' ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={noteVal}
                            onChange={(e) => setP2pNoteInputs((p) => ({ ...p, [ord.id]: e.target.value }))}
                            placeholder="Admin verdict / settlement note..."
                            className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                          />
                          <button
                            type="button"
                            onClick={() => void adminSettleP2PDispute(ord.id, 'release_buyer', noteVal)}
                            className="ak-gold-btn px-3.5 py-2 rounded-lg font-bold cursor-pointer"
                          >
                            Release {ord.karamAmount} K to Buyer
                          </button>
                          <button
                            type="button"
                            onClick={() => void adminSettleP2PDispute(ord.id, 'refund_seller', noteVal)}
                            className="px-3.5 py-2 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] font-bold cursor-pointer"
                          >
                            Refund {ord.karamAmount} K to Seller
                          </button>
                        </div>
                      ) : (
                        <p className="font-semibold text-emerald-700">
                          Resolved by {ord.resolvedByEmail || PRIMARY_ADMIN_EMAIL} on {ord.resolvedAt ? new Date(ord.resolvedAt).toLocaleString() : '—'}
                          {ord.adminResolutionNote ? ` · Verdict: ${ord.adminResolutionNote}` : ''}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* Admin Platform Announcements */}
      <AdminAnnouncementsPanel />

      {/* Admin Guide & Optional Explainer Videos */}
      <AdminGuideManagerPanel />

      {/* Admin Update Preview Sandbox & Single Previous-Version Recovery System */}
      <AdminUpdateRecoveryPanel />

      {/* Public Platform Decision Ledger (Admin view with official decision controls) */}
      <DecisionLedgerPanel
        scope="platform"
        canDecide={isAdminUser}
        canParticipate={isAdminUser || isSignedIn}
        decisionMakerLabel="Admin"
        participantLabel="Users"
        title="Public Platform Decision Ledger"
      />

      {/* Reports Queue */}
      <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3">
        <h2 className="font-bold text-lg">Community Reports Moderation Queue ({reports.length})</h2>
        {reports.length === 0 ? (
          <p className="text-xs opacity-65">No open moderation reports.</p>
        ) : (
          reports.map((rep) => (
            <div key={rep.id} className="p-3 rounded-xl border border-[var(--ak-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold">[{rep.targetType}] {rep.targetTitle}</p>
                <p className="opacity-75">Reported by {rep.reporterUin}: {rep.reason} · Status: <strong>{rep.status}</strong></p>
              </div>
              <div className="flex flex-wrap gap-2">
                {rep.status === 'Open' && (
                  <button
                    type="button"
                    onClick={() => handleDeleteReportedContent(rep)}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white flex items-center gap-1 cursor-pointer hover:bg-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Content & Resolve
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setReports((prev) => prev.map((r) => (r.id === rep.id ? { ...r, status: 'Resolved' } : r)));
                    void setDoc(doc(db, 'reports', rep.id), { status: 'Resolved' }, { merge: true }).catch(() => {});
                  }}
                  className="ak-gold-btn px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReports((prev) => prev.map((r) => (r.id === rep.id ? { ...r, status: 'Dismissed' } : r)));
                    void setDoc(doc(db, 'reports', rep.id), { status: 'Dismissed' }, { merge: true }).catch(() => {});
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
