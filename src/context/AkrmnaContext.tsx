import React, { createContext, useContext, useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, authFetch, db, googleProvider, handleFirestoreError, OperationType, testFirestoreConnection } from '../lib/firebase';
import { applyConfirmationVote, resolveAreaLeaderForScope } from '../lib/serviceMatcher';
import { computeSnapshotChecksum, getUtf8ByteLength } from '../lib/exportUtils';
import { DEFAULT_GUIDE_BASELINE_ISO, GUIDE_SECTION_ORDER } from '../data/platformGuides';
import {
  buildShareUrl,
  findShareCardElement,
  highlightShareCardElement,
  isValidShareSection,
  SHARE_SECTION_LABELS,
  shareOrCopyLink,
  syncBrowserShareUrl,
} from '../lib/shareLinks';
import {
  computeCommunityFee,
  isDomainAllowedForPlatform,
  isOriginAllowedForDomain,
  isValidDomainHostname,
  normalizeDomain,
} from '../lib/communityPayDomain';
import {
  calculateContributionKaram,
  calculateStudentCompletionKaram,
  calculateSubjectParticipationReward,
  computeTwentyPercentInnovationShare,
  DEFAULT_QA_KARAM_CONFIG,
  extractMarketValueFromFields,
  extractPrimaryNameFromFields,
  extractUsageFromFields,
  generateQaCertificateNumber,
  generateSubjectApplicationCode,
  generateUniqueSubjectCode,
  mapCategoryToResearchCertificate,
  parseNumericMarketValue,
  runLocalInternalPatentScan,
} from '../lib/qaCalculations';
import {
  SEED_QA_AUDIT_LOGS,
  SEED_QA_CERTIFICATES,
  SEED_QA_CONTRIBUTIONS,
  SEED_QA_ENTRIES,
  SEED_QA_INVENTIONS,
  SEED_QA_LICENSES,
  SEED_QA_PROJECTS,
  SEED_QA_RESULTS,
  SEED_QA_REVIEWS,
  SEED_QA_REVISIONS,
  SEED_QA_ROYALTY_PAYOUTS,
  SEED_QA_SUBJECTS,
  SEED_QA_SUBJECT_APPLICATIONS,
  SEED_QA_SUBJECT_CONTACTS,
  SEED_QA_TESTIMONIES,
} from '../data/qaSeedData';
import {
  ASSETS,
  DEFAULT_ADMIN_CONFIG,
  DEFAULT_SCHEDULE_META,
  DEFAULT_WEEK_SCHEDULE,
  ECONOMIC_CATEGORIES_22,
  SEED_AI_FUNCTIONS,
  SEED_AOL_DEVICES,
  SEED_ASSOCIATIONS,
  SEED_DOCTOR_PROFILES,
  SEED_EDUCATION_LESSONS,
  SEED_HEALTH_GUIDES,
  SEED_INTEREST_POSTS,
  SEED_INTEREST_RESPONSES,
  SEED_LEDGER,
  SEED_LOGISTICS_PROVIDERS,
  SEED_MAP_PINS,
  SEED_MARKETPLACE_LISTINGS,
  SEED_NEWS_POSTS,
  SEED_PEACE_CANDIDATES,
  SEED_PEACE_FORCES,
  SEED_PEACE_RECORDS,
  SEED_PEACE_TASKS,
  SEED_PHYSICAL_PRODUCTS,
  SEED_RECOGNITIONS,
  SEED_ROOMS,
  SEED_SAVED_BATCHES,
  SEED_USERS,
} from '../data/seedData';
import type {
  ActiveWorkHourLog,
  AdminConfig,
  AdminReport,
  AIFunctionItem,
  AkrmnaPayLineItem,
  AkrmnaPayLink,
  AkrmnaPayLinkOptionType,
  AkrmnaPayOptionType,
  AkrmnaPayPlatform,
  AkrmnaPayProduct,
  AkrmnaPayReceiverAllocation,
  AkrmnaPaySubscription,
  AkrmnaPaySubscriptionPlan,
  AkrmnaPayTransaction,
  AkrmnaUser,
  AOLDevice,
  AOLWorkflowRun,
  AreaScope,
  Association,
  BlockedCommunityUin,
  CommunityFeeMode,
  CommunityPayLinkStatus,
  DaySchedule,
  DecisionEntry,
  DeliveryOrder,
  DoctorProfile,
  EducationLesson,
  EmergencyResponseLogEntry,
  EngineeringOrder,
  EngineeringOrderMode,
  GroupRoom,
  GuideSectionId,
  GuideSectionOverride,
  HealthGuide,
  InterestPost,
  InterestResponse,
  LedgerTransaction,
  LogisticsProvider,
  MapPin,
  MarketplaceListing,
  NavSection,
  NewsPost,
  P2PExchangeOrder,
  PeaceCandidate,
  PeaceForceMember,
  PeaceForceTask,
  PeaceLevel,
  PeaceRecord,
  PeaceSectionType,
  PersonLocation,
  PersonLocationVisibility,
  PhysicalEngineeringProduct,
  PlatformAnnouncement,
  PlatformGuideConfig,
  PlatformTheme,
  PlatformVersionSnapshotData,
  PostBookmark,
  PreviousVersionBackup,
  PrintedKaramVoucher,
  PrivateMessage,
  QaAuditLogEntry,
  QaCategory,
  QaCategoryFieldsUnion,
  QaCertificate,
  QaCertificateCategory,
  QaCertificateDistinction,
  QaCoInventor,
  QaContributionKind,
  QaEvidenceClassification,
  QaInventionRecord,
  QaKaramEvaluationConfig,
  QaKaramEvaluationScores,
  QaLicenseAgreement,
  QaPatentRecord,
  QaPatentStatus,
  QaResearchContribution,
  QaResearchEntry,
  QaReviewRecord,
  QaRevisionEntry,
  QaRole,
  QaRoleAssignment,
  QaRoyaltyPayout,
  QaSimilarInventionRef,
  QaStudentCompletion,
  QaSubjectApplication,
  QaSubjectOutcome,
  QaSubjectPrivateContact,
  QaSubjectRewardRuleApplied,
  QaSupportingReference,
  QaTestingProject,
  QaTestimony,
  QaTestResult,
  QaTestSubject,
  RecognitionRecord,
  SavedBatchPayment,
  ScheduleMeta,
  TravelAgencyInfo,
  TravelOffer,
  TravelRequest,
  UserResumeData,
} from '../types/akrmna';

export function getAssociationBin(assoc: Pick<Association, 'id' | 'bin'>, index = 0): string {
  if (assoc.bin && assoc.bin.trim()) return assoc.bin.trim().toUpperCase();
  const digits = String(assoc.id || '').replace(/\D/g, '');
  if (digits) {
    return `BIN-${digits.slice(-4)}`;
  }
  return `BIN-${101 + index}`;
}

export const PRIMARY_ADMIN_EMAIL = 'amrelyon@gmail.com';

export const GUEST_USER: AkrmnaUser = {
  uid: 'guest',
  uin: 'GUEST',
  email: '',
  displayName: 'Guest Viewer',
  avatarUrl: ASSETS.certificateSeal,
  country: 'Saudi Arabia',
  city: 'Jeddah',
  district: 'Al-Marwah',
  nationality: 'Global Visitor',
  familyGroup: 'Guest',
  bio: 'Viewing Akrmna in read-only guest mode. Sign in with Google to participate.',
  serviceProfile: 'Read-Only Guest',
  resumeSummary: '',
  publicContact: '',
  socialLinks: [],
  roles: ['guest'],
  isVerified: false,
  isBlocked: false,
  isMock: false,
  balanceKaram: 0,
  lockedTrialKaram: 0,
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
  createdAt: '2026-01-01T00:00:00Z',
};

interface PayParams {
  toUin: string;
  toName?: string;
  amountKaram: number;
  feeKaram?: number;
  type: LedgerTransaction['type'];
  description: string;
  scope?: AreaScope;
  monthlyObligationAdd?: number;
}

interface AkrmnaContextValue {
  theme: PlatformTheme;
  setTheme: (t: PlatformTheme) => void;
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  activeGuideTab: GuideSectionId;
  setActiveGuideTab: (tab: GuideSectionId) => void;
  openGuideTab: (tab: GuideSectionId) => void;
  guideConfig: PlatformGuideConfig;
  updateSectionGuideAdmin: (input: {
    sectionId: GuideSectionId;
    videoUrl?: string;
    videoTitle?: string;
    videoDescription?: string;
    guideNote?: string;
    updateVideoMeta?: boolean;
    updateGuideMeta?: boolean;
  }) => Promise<boolean>;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  currentUser: AkrmnaUser;
  isSignedIn: boolean;
  hasLivePicture: boolean;
  isAdminUser: boolean;
  authPromptReason: string | null;
  livePicturePromptOpen: boolean;
  openLivePicturePrompt: () => void;
  closeLivePicturePrompt: () => void;
  openAuthPrompt: (reason?: string) => void;
  closeAuthPrompt: () => void;
  requireAuth: (actionLabel?: string) => boolean;
  signInWithGoogle: () => Promise<void>;
  logoutUser: () => Promise<void>;
  updateCurrentUser: (patch: Partial<AkrmnaUser>) => Promise<void>;
  saveLiveVerificationPhoto: (dataUrl: string, thumbUrl?: string) => Promise<boolean>;
  users: AkrmnaUser[];
  setUsers: React.Dispatch<React.SetStateAction<AkrmnaUser[]>>;
  profileModalUid: string | null;
  openProfileModal: (uid: string | null) => void;
  emergencyOpen: boolean;
  setEmergencyOpen: (v: boolean) => void;
  activeSosPinId: string | null;
  sosLocating: boolean;
  sosFocusCoords: { lat: number; lng: number; nonce: number } | null;
  setSosFocusCoords: React.Dispatch<React.SetStateAction<{ lat: number; lng: number; nonce: number } | null>>;
  triggerEmergencySos: (options?: { targetType?: 'self' | 'other'; note?: string; forceRelocate?: boolean }) => Promise<MapPin | null>;
  updateActiveSosDetails: (targetType: 'self' | 'other', note: string) => Promise<void>;
  getEmergencyResponderEligibility: (
    target: { ownerUid?: string; city?: string },
    actor?: AkrmnaUser
  ) => { eligible: boolean; roleLabel: string; reason: string };
  respondToEmergencyPin: (pinId: string) => Promise<void>;
  toast: { message: string; kind: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, kind?: 'success' | 'error' | 'info') => void;

  // Domain Data
  mapPins: MapPin[];
  setMapPins: React.Dispatch<React.SetStateAction<MapPin[]>>;
  addOrUpdateMapPin: (pin: MapPin) => Promise<void>;
  newsPosts: NewsPost[];
  setNewsPosts: React.Dispatch<React.SetStateAction<NewsPost[]>>;
  newsFocusId: string | null;
  setNewsFocusId: React.Dispatch<React.SetStateAction<string | null>>;
  openNewsById: (newsId?: string) => void;
  notifyTaggedUsers: (taggedUids: string[], sourceTitle: string, previewText: string) => void;
  schedule: DaySchedule[];
  setSchedule: React.Dispatch<React.SetStateAction<DaySchedule[]>>;
  scheduleMeta: ScheduleMeta;
  setScheduleMeta: React.Dispatch<React.SetStateAction<ScheduleMeta>>;
  resetScheduleToDefault: () => void;
  scheduleVersionCount: number;
  setScheduleVersionCount: React.Dispatch<React.SetStateAction<number>>;
  scheduleSubTab: 'schedule' | 'mastery' | 'rooms';
  setScheduleSubTab: React.Dispatch<React.SetStateAction<'schedule' | 'mastery' | 'rooms'>>;
  selectedRoomId: string;
  setSelectedRoomId: React.Dispatch<React.SetStateAction<string>>;
  openRoomById: (roomId?: string) => void;
  rooms: GroupRoom[];
  setRooms: React.Dispatch<React.SetStateAction<GroupRoom[]>>;
  peaceRecords: PeaceRecord[];
  setPeaceRecords: React.Dispatch<React.SetStateAction<PeaceRecord[]>>;
  peaceCandidates: PeaceCandidate[];
  setPeaceCandidates: React.Dispatch<React.SetStateAction<PeaceCandidate[]>>;
  peaceForces: PeaceForceMember[];
  setPeaceForces: React.Dispatch<React.SetStateAction<PeaceForceMember[]>>;
  peaceTasks: PeaceForceTask[];
  setPeaceTasks: React.Dispatch<React.SetStateAction<PeaceForceTask[]>>;
  peaceFocusTarget: { level?: PeaceLevel; sectionType?: PeaceSectionType; recordId?: string; nonce: number } | null;
  setPeaceFocusTarget: React.Dispatch<React.SetStateAction<{ level?: PeaceLevel; sectionType?: PeaceSectionType; recordId?: string; nonce: number } | null>>;
  openPeaceSection: (target: { level?: PeaceLevel; sectionType?: PeaceSectionType; recordId?: string }) => void;
  interestPosts: InterestPost[];
  setInterestPosts: React.Dispatch<React.SetStateAction<InterestPost[]>>;
  interestResponses: InterestResponse[];
  setInterestResponses: React.Dispatch<React.SetStateAction<InterestResponse[]>>;
  educationLessons: EducationLesson[];
  setEducationLessons: React.Dispatch<React.SetStateAction<EducationLesson[]>>;
  aiFunctions: AIFunctionItem[];
  setAiFunctions: React.Dispatch<React.SetStateAction<AIFunctionItem[]>>;
  physicalProducts: PhysicalEngineeringProduct[];
  setPhysicalProducts: React.Dispatch<React.SetStateAction<PhysicalEngineeringProduct[]>>;
  engineeringOrders: EngineeringOrder[];
  setEngineeringOrders: React.Dispatch<React.SetStateAction<EngineeringOrder[]>>;
  placeEngineeringOrder: (productId: string, mode: EngineeringOrderMode) => Promise<EngineeringOrder | null>;
  markEngineeringOrderDelivered: (orderId: string, deliveryNote: string) => Promise<boolean>;
  confirmEngineeringFulfillment: (orderId: string) => Promise<boolean>;
  aolDevices: AOLDevice[];
  setAolDevices: React.Dispatch<React.SetStateAction<AOLDevice[]>>;
  aolWorkflows: AOLWorkflowRun[];
  setAolWorkflows: React.Dispatch<React.SetStateAction<AOLWorkflowRun[]>>;
  healthGuides: HealthGuide[];
  setHealthGuides: React.Dispatch<React.SetStateAction<HealthGuide[]>>;
  doctorProfiles: DoctorProfile[];
  setDoctorProfiles: React.Dispatch<React.SetStateAction<DoctorProfile[]>>;
  associations: Association[];
  setAssociations: React.Dispatch<React.SetStateAction<Association[]>>;
  marketplaceListings: MarketplaceListing[];
  setMarketplaceListings: React.Dispatch<React.SetStateAction<MarketplaceListing[]>>;
  logisticsProviders: LogisticsProvider[];
  setLogisticsProviders: React.Dispatch<React.SetStateAction<LogisticsProvider[]>>;
  deliveryOrders: DeliveryOrder[];
  setDeliveryOrders: React.Dispatch<React.SetStateAction<DeliveryOrder[]>>;
  ledger: LedgerTransaction[];
  setLedger: React.Dispatch<React.SetStateAction<LedgerTransaction[]>>;
  savedBatches: SavedBatchPayment[];
  setSavedBatches: React.Dispatch<React.SetStateAction<SavedBatchPayment[]>>;
  recognitions: RecognitionRecord[];
  setRecognitions: React.Dispatch<React.SetStateAction<RecognitionRecord[]>>;
  reports: AdminReport[];
  submitReport: (targetType: string, targetId: string, targetTitle: string, reason: string) => void;
  setReports: React.Dispatch<React.SetStateAction<AdminReport[]>>;
  adminConfig: AdminConfig;
  setAdminConfig: React.Dispatch<React.SetStateAction<AdminConfig>>;

  p2pOrders: P2PExchangeOrder[];
  setP2pOrders: React.Dispatch<React.SetStateAction<P2PExchangeOrder[]>>;
  createP2POrder: (input: {
    side: 'sell' | 'buy';
    karamAmount: number;
    fiatPriceTotal: number;
    fiatCurrency: string;
    paymentMethod: string;
    paymentDetails: string;
    notes?: string;
  }) => Promise<P2PExchangeOrder | null>;
  respondToP2PDeal: (orderId: string) => Promise<boolean>;
  attachP2PInvoice: (orderId: string, invoiceUrl: string, invoiceNote: string) => Promise<boolean>;
  confirmP2PRelease: (orderId: string) => Promise<boolean>;
  reportP2PFraud: (orderId: string, reason: string, evidenceUrl?: string) => Promise<boolean>;
  adminSettleP2PDispute: (orderId: string, decision: 'release_buyer' | 'refund_seller', resolutionNote: string) => Promise<boolean>;

  // Actions
  payKaram: (params: PayParams) => Promise<boolean>;
  creditKaramReward: (params: { toUid: string; toUin: string; toName: string; amountKaram: number; description: string; scope?: AreaScope }) => Promise<void>;
  logActiveWorkHours: (pinId: string, hours: number, note: string, dateStr?: string) => Promise<boolean>;
  completeActiveWorkAndTagBeneficiaries: (params: {
    pinId: string;
    beneficiaryUids: string[];
    appreciationScore: number;
    availabilityScore: number;
    calculatedAvailabilityScore?: number;
    completionNote?: string;
  }) => Promise<RecognitionRecord | null>;
  unverifiedKaram: number;
  verifiedUnclaimedKaram: number;
  voteServiceRecognition: (recId: string, decision: 'confirm' | 'deny') => Promise<boolean>;
  tagVerifierLater: (recId: string, verifierUids: string[]) => Promise<boolean>;
  claimVerifiedKaram: (recId: string) => Promise<boolean>;
  reconcilePendingKaram: () => Promise<number>;
  adminApproveDoctor: (doctorProfileId: string, decision: 'Approved' | 'Rejected') => Promise<void>;
  adminGraduateTrialCredit: (targetUid: string) => Promise<void>;
  adminDeleteAllMockData: () => Promise<void>;
  adminAddMockData: () => Promise<void>;
  syncRecordToFirestore: (domain: string, id: string, title: string, payload: unknown, isMock?: boolean, ownerUid?: string) => Promise<void>;
  deleteRecordFromFirestore: (collectionName: 'platform_records' | 'map_pins' | 'reports', id: string) => Promise<void>;

  // Share & Bookmarks
  bookmarks: PostBookmark[];
  isBookmarked: (section: NavSection, itemId: string) => boolean;
  toggleBookmark: (item: { section: NavSection; itemId: string; title: string; summary?: string }) => Promise<void>;
  sharePost: (item: { section: NavSection; itemId?: string; tab?: string; title?: string; summary?: string }) => Promise<void>;
  focusedShareItem: { section: NavSection; itemId: string; tab?: string; nonce: number } | null;
  setFocusedShareItem: React.Dispatch<React.SetStateAction<{ section: NavSection; itemId: string; tab?: string; nonce: number } | null>>;
  clearFocusedShareItem: () => void;

  // Platform Announcements
  announcements: PlatformAnnouncement[];
  setAnnouncements: React.Dispatch<React.SetStateAction<PlatformAnnouncement[]>>;

  // Decision Ledgers (Platform & Associations)
  decisionEntries: DecisionEntry[];
  setDecisionEntries: React.Dispatch<React.SetStateAction<DecisionEntry[]>>;

  // Single Previous-Version Recovery System
  previousVersionBackup: PreviousVersionBackup | null;
  saveAndReplacePreviousBackup: (label?: string) => Promise<PreviousVersionBackup | null>;
  restoreFromPreviousBackup: (options: {
    mode: 'full' | 'selective';
    selectiveKeys?: Record<string, string[]>;
    overwriteNewer?: boolean;
  }) => Promise<{ restoredCount: number; preservedNewerCount: number }>;

  // Akrmna Pay Unified UIN/PID/PN/TID, Subscriptions, Community Service & Printed Karam
  payPlatforms: AkrmnaPayPlatform[];
  payProducts: AkrmnaPayProduct[];
  paySubscriptionPlans: AkrmnaPaySubscriptionPlan[];
  paySubscriptions: AkrmnaPaySubscription[];
  payTransactions: AkrmnaPayTransaction[];
  payLinks: AkrmnaPayLink[];
  printedKaramVouchers: PrintedKaramVoucher[];
  createPayLink: (input: {
    optionType: AkrmnaPayLinkOptionType;
    pid?: string;
    pn?: string;
    subscriptionPlanId?: string;
    amountKaram?: number;
    reference: string;
  }) => Promise<AkrmnaPayLink | null>;
  deletePayLink: (linkId: string) => Promise<boolean>;
  createCommunityPayLink: (input: {
    pid: string;
    optionType: 'Option4' | 'Option5';
    amountKaram: number;
    reference: string;
    allowedDomain: string;
    parentOrigin?: string;
  }) => Promise<AkrmnaPayLink | null>;
  moderateCommunityPayLink: (
    linkId: string,
    decision: CommunityPayLinkStatus,
    opts?: { reason?: string; communityFeeMode?: CommunityFeeMode; communityFeeValue?: number }
  ) => Promise<boolean>;
  registerPayPlatform: (input: {
    pid: string;
    platformName: string;
    description?: string;
    defaultOptionMode?: 'Option1' | 'Option2' | 'Option3' | 'Option5';
    platformDomain?: string;
    communityLinksEnabled?: boolean;
    communityFeeMode?: CommunityFeeMode;
    communityFeeValue?: number;
  }) => Promise<AkrmnaPayPlatform | null>;
  updatePayPlatformCommunitySettings: (
    platformId: string,
    settings: {
      platformDomain?: string;
      communityLinksEnabled?: boolean;
      communityFeeMode?: CommunityFeeMode;
      communityFeeValue?: number;
    }
  ) => Promise<boolean>;
  blockCommunityUinOnPid: (platformId: string, targetUin: string, reason?: string) => Promise<boolean>;
  unblockCommunityUinOnPid: (platformId: string, targetUin: string) => Promise<boolean>;
  authorizePidReceiver: (platformId: string, receiverUin: string) => Promise<boolean>;
  removePidReceiver: (platformId: string, receiverUin: string) => Promise<boolean>;
  upsertPayProduct: (input: {
    id?: string;
    platformId: string;
    pn: string;
    name: string;
    description?: string;
    unitPriceKaram: number;
    isUnlimited: boolean;
    inventoryQty: number;
    optionMode: 'Option1' | 'Option2';
  }) => Promise<AkrmnaPayProduct | null>;
  executePidCheckout: (input: {
    pid?: string;
    optionType: AkrmnaPayOptionType;
    directReceiverUin?: string;
    items?: { productId?: string; pn: string; receiverUin: string; quantity: number }[];
    amountKaram?: number;
    purpose?: string;
    idempotencyKey?: string;
    payLinkId?: string;
    issuerUin?: string;
    parentOrigin?: string;
  }) => Promise<AkrmnaPayTransaction | null>;
  createSubscriptionPlan: (input: {
    platformId: string;
    planName: string;
    description?: string;
    priceKaram: number;
    billingPeriod: 'Weekly' | 'Monthly' | 'Yearly';
  }) => Promise<AkrmnaPaySubscriptionPlan | null>;
  updateSubscriptionPlanPrice: (planId: string, newPriceKaram: number) => Promise<boolean>;
  subscribeToPlan: (
    planId: string,
    idempotencyKey?: string,
    meta?: { payLinkId?: string; issuerUin?: string }
  ) => Promise<AkrmnaPaySubscription | null>;
  renewSubscriptionCycle: (subscriptionId: string, acknowledgePriceChange?: boolean) => Promise<boolean>;
  cancelSubscription: (subscriptionId: string) => Promise<boolean>;
  submitCommunityServiceDelivery: (tid: string, deliveryNote: string) => Promise<boolean>;
  confirmCommunityServiceDelivery: (tid: string, decision: 'confirm' | 'dispute') => Promise<boolean>;
  requestCommunityRefundExamination: (tid: string, reason: string) => Promise<boolean>;
  resolveCommunityRefundExamination: (tid: string, approve: boolean, note: string) => Promise<boolean>;
  issuePrintedKaram: (amountKaram: number) => Promise<PrintedKaramVoucher | null>;
  redeemPrintedKaram: (referenceCode: string) => Promise<{ ok: boolean; amountKaram?: number; message: string }>;
  // Akrmna Quality Assurance & Hands-On Services
  qaEntries: QaResearchEntry[];
  qaProjects: QaTestingProject[];
  qaSubjects: QaTestSubject[];
  qaSubjectApplications: QaSubjectApplication[];
  qaSubjectContacts: QaSubjectPrivateContact[];
  qaResults: QaTestResult[];
  qaTestimonies: QaTestimony[];
  qaReviews: QaReviewRecord[];
  qaRevisions: QaRevisionEntry[];
  qaAuditLogs: QaAuditLogEntry[];
  qaPermissions: QaRoleAssignment[];
  qaCompletions: QaStudentCompletion[];
  currentUserQaRoles: QaRole[];
  qaFocusEntryId: string | null;
  setQaFocusEntryId: React.Dispatch<React.SetStateAction<string | null>>;
  openQaEntryById: (entryIdOrSource: string) => void;
  saveQaResearchEntry: (
    draft: {
      id?: string;
      sourceNumber: string;
      category: QaCategory;
      fields: QaCategoryFieldsUnion;
      linkedSourceNumbers: string[];
      addedValueScore: number;
      ethicalReviewConfirmed?: boolean;
      ethicalReviewNote?: string;
      patentInfo?: QaPatentRecord;
      submitForReview?: boolean;
    },
    revisionReason?: string
  ) => Promise<QaResearchEntry | null>;
  submitQaEntryForReview: (entryId: string) => Promise<boolean>;
  deleteQaResearchEntry: (entryId: string) => Promise<boolean>;
  reviewQaEntry: (
    entryId: string,
    decision: 'Approved' | 'ChangesRequested' | 'Rejected',
    classificationGranted: QaEvidenceClassification,
    notes: string,
    ethicalApproved?: boolean
  ) => Promise<boolean>;
  runQaAiAssist: (params: {
    mode: 'research' | 'qa_audit' | 'explain';
    entry: QaResearchEntry;
    testingSummary?: Record<string, unknown>;
    testimonies?: QaTestimony[];
    userQuestion?: string;
  }) => Promise<{
    mode: string;
    headline: string;
    summary: string;
    findings: string[];
    missingOrWeakFields: string[];
    suggestedSourceNumbers: string[];
    guardrailNotice: string;
    generatedAt: string;
  } | null>;
  runQaPatentCheck: (params: {
    sourceNumber: string;
    category: QaCategory;
    name: string;
    summary: string;
    authorName?: string;
  }) => Promise<QaPatentRecord | null>;
  saveQaEntryPatentInfo: (entryId: string, patentInfo: QaPatentRecord) => Promise<boolean>;
  claimQaEntryPatent: (entryId: string) => Promise<boolean>;
  createQaTestingProject: (params: {
    entryId: string;
    title: string;
    testingMethodology: string;
    examinationPeriod: string;
    examStartDate: string;
    examEndDate?: string;
    eligibilityCriteria: string;
    supportingProofUrl?: string;
    testerNotes: string;
    ethicalApprovalRef?: string;
    applicationsOpen?: boolean;
    subjectRewardKaram?: number;
    partialRewardPct?: number;
    withdrawalRewardPct?: number;
    rewardTermsSummary?: string;
    rewardEthicallyReviewed?: boolean;
    ethicalRewardReviewNote?: string;
  }) => Promise<QaTestingProject | null>;
  configureQaExamSubjectReward: (params: {
    projectId: string;
    applicationsOpen: boolean;
    subjectRewardKaram: number;
    partialRewardPct: number;
    withdrawalRewardPct: number;
    rewardTermsSummary?: string;
    rewardEthicallyReviewed?: boolean;
    ethicalRewardReviewNote?: string;
  }) => Promise<boolean>;
  applyAsQaTestSubject: (params: {
    projectId: string;
    entryId: string;
    applicantName: string;
    contactChannel: string;
    eligibilityInfo: string;
    consentAgreed: boolean;
    healthcareMinimalDataConfirmed?: boolean;
    allowPublicAttribution?: boolean;
  }) => Promise<QaSubjectApplication | null>;
  reviewQaSubjectApplication: (params: {
    applicationId: string;
    decision: 'Approved' | 'Rejected';
    rejectionReason?: string;
  }) => Promise<boolean>;
  withdrawQaSubjectApplication: (applicationId: string, reason?: string) => Promise<boolean>;
  addQaPreRegisteredSubject: (params: {
    projectId: string;
    entryId: string;
    subjectCode: string;
    fullName?: string;
    contactChannel?: string;
    subjectUid?: string;
    consentGiven: boolean;
    allowPublicAttribution?: boolean;
    medicalPrivacyRestricted?: boolean;
  }) => Promise<boolean>;
  lockQaPreRegistration: (projectId: string) => Promise<boolean>;
  recordQaSubjectOutcome: (
    subjectId: string,
    status: QaSubjectOutcome,
    outcomeSummary: string,
    participationRequirementsFulfilled?: boolean
  ) => Promise<boolean>;
  saveQaTestResult: (
    params: {
      id?: string;
      projectId: string;
      entryId: string;
      registeredCount: number;
      successfulCount: number;
      failedCount: number;
      inconclusiveCount: number;
      incompleteCount: number;
      withdrawnCount: number;
      supportingProofUrl?: string;
      overallConclusion?: string;
      publishNow?: boolean;
    },
    revisionReason?: string
  ) => Promise<QaTestResult | null>;
  submitQaTestimony: (params: {
    projectId: string;
    entryId: string;
    authorType: 'Subject' | 'Tester';
    subjectCode?: string;
    displayLabel: string;
    statement: string;
    verificationUrl?: string;
    hasConsentedContact: boolean;
  }) => Promise<boolean>;
  assignQaRoles: (targetUid: string, roles: QaRole[]) => Promise<boolean>;
  completeQaResearchStudy: (entryId: string, reflectionNote?: string) => Promise<boolean>;
  // QA Sections 16-20: Student Research Rewards, SAIP Patents & 20% Licensing, Certifications
  qaKaramConfig: QaKaramEvaluationConfig;
  qaContributions: QaResearchContribution[];
  qaInventions: QaInventionRecord[];
  qaLicenses: QaLicenseAgreement[];
  qaRoyaltyPayouts: QaRoyaltyPayout[];
  qaCertificates: QaCertificate[];
  qaCertificateModalNumber: string | null;
  openQaCertificateModal: (certNumberOrId: string | null) => void;
  closeQaCertificateModal: () => void;
  updateQaKaramConfig: (
    nextConfig: Omit<QaKaramEvaluationConfig, 'id' | 'updatedByUid' | 'updatedByName' | 'updatedAt'>
  ) => Promise<boolean>;
  submitQaContribution: (params: {
    entryId: string;
    contributionKind: QaContributionKind;
    targetFieldKeys: string[];
    title: string;
    content: string;
    scientificExplanation?: string;
    referencesText?: string;
    practicalInstructions?: string;
    testingEvidenceUrl?: string;
  }) => Promise<QaResearchContribution | null>;
  evaluateQaContribution: (params: {
    contributionId: string;
    decision: 'Approved' | 'ChangesRequested' | 'Rejected';
    scores: QaKaramEvaluationScores;
    practicalAssessmentResult?: 'Passed' | 'NotApplicable' | 'NeedsImprovement';
    practicalExamScore?: number;
    reviewerNotes: string;
    applyChangesToEntry?: boolean;
    issueCertificateNow?: boolean;
  }) => Promise<boolean>;
  submitQaInvention: (params: {
    entryId: string;
    title: string;
    technicalSummary: string;
    noveltyClaims: string;
    isConfidential: boolean;
    legalNoticeAccepted: boolean;
    coInventors: QaCoInventor[];
    runAiSaipCheck?: boolean;
  }) => Promise<QaInventionRecord | null>;
  verifyQaInventionStatus: (params: {
    inventionId: string;
    nextStatus: QaPatentStatus;
    notes: string;
    filingOrGrantNumber?: string;
    markIndependentlyVerified?: boolean;
    issueInnovationCertificate?: boolean;
  }) => Promise<boolean>;
  createQaLicenseAgreement: (params: {
    inventionId: string;
    licenseeUin: string;
    licenseeName: string;
    eligibleRevenueDefinition: string;
    licenseeContractAccepted: boolean;
    activateImmediatelyIfOwnerOrReviewer?: boolean;
  }) => Promise<QaLicenseAgreement | null>;
  authorizeQaLicenseAgreement: (
    licenseId: string,
    status: 'Active' | 'Suspended' | 'Terminated'
  ) => Promise<boolean>;
  recordQaLicenseRevenueAndPayout: (params: {
    licenseId: string;
    eligibleRevenueKaram: number;
    notes?: string;
  }) => Promise<QaRoyaltyPayout | null>;
  issueQaCertificate: (params: {
    studentUid: string;
    certificateCategory: QaCertificateCategory;
    distinctionType: QaCertificateDistinction;
    entryId: string;
    contributionId?: string;
    inventionId?: string;
    contributionDescription: string;
    qaScore: number;
    practicalExamResult?: string;
  }) => Promise<QaCertificate | null>;
  revokeQaCertificate: (certificateId: string, reason: string) => Promise<boolean>;

  // Private Direct Messages & User Mute Controls
  privateMessages: PrivateMessage[];
  mutedChatUids: string[];
  privateChatOpen: boolean;
  activePrivateChatUid: string | null;
  unreadPrivateCount: number;
  openPrivateChat: (targetUid?: string) => void;
  closePrivateChat: () => void;
  sendPrivateMessage: (receiverUid: string, text: string) => Promise<boolean>;
  markPrivateThreadRead: (otherUid: string) => Promise<void>;
  toggleMuteChatUser: (targetUid: string, targetName?: string) => Promise<void>;

  // The Travel: Travel Requests, Travel Agency Associations & Offers
  travelRequests: TravelRequest[];
  travelOffers: TravelOffer[];
  createTravelRequest: (params: {
    origin?: string;
    destination: string;
    budgetKaram: number;
    budgetUsd?: number;
    periodStart: string;
    periodEnd: string;
    travelersCount: number;
    requirements: string;
  }) => Promise<TravelRequest | null>;
  cancelTravelRequest: (requestId: string) => Promise<boolean>;
  registerTravelAgencyAssociation: (params: {
    name: string;
    country?: string;
    city?: string;
    district?: string;
    travelAgencyInfo: TravelAgencyInfo;
  }) => Promise<Association | null>;
  submitTravelOffer: (params: {
    requestId: string;
    agencyId: string;
    quotedPriceKaram: number;
    servicesSummary: string;
    itineraryNotes?: string;
    inclusions?: string;
  }) => Promise<TravelOffer | null>;
  acceptTravelOffer: (requestId: string, offerId: string) => Promise<boolean>;
  declineTravelOffer: (offerId: string) => Promise<boolean>;
  withdrawTravelOffer: (offerId: string) => Promise<boolean>;
  submitTravelRecognition: (
    requestId: string,
    sentiment: 'good' | 'bad',
    comment: string
  ) => Promise<boolean>;

  // Person Location Locator & Director
  personLocations: PersonLocation[];
  savePersonLocation: (params: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
    visibility: PersonLocationVisibility;
    targetViewerUid?: string;
    basicBio: string;
    lookingFor: string;
    inReturnFor: string;
  }) => Promise<PersonLocation | null>;
  removePersonLocation: () => Promise<boolean>;
}

const QA_CERT_NON_GOV_DISCLAIMER =
  'Akrmna-issued research & practical competency certificate, not a government-recognized professional license unless separately accredited or authorized.';
const QA_HEALTHCARE_CERT_NOTICE =
  'Healthcare Research Notice: This certificate documents completion or evaluation of published healthcare research and does NOT authorize medical diagnosis, prescribing, treatment, or regulated clinical practice.';

const TREASURY_FEE_TYPES = new Set<LedgerTransaction['type']>([
  'CertificateUnlock',
  'RoomAdUnlock',
  'ScheduleExport',
  'EngineeringGuideSave',
]);

const CLAIMABLE_LEDGER_TYPES = new Set<LedgerTransaction['type']>([
  'Transfer',
  'BatchPay',
  'MarketplaceOrder',
  'LogisticsDelivery',
  'Investment',
  'DoctorConsult',
  'NewsDonation',
  'TechSubscription',
  'PatentRoyalty',
  'PidCheckout',
  'PaySubscription',
  'CommunityService',
  'QaStudentCompletion',
  'QaContributionReward',
]);

function toIsoDate(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

const AkrmnaContext = createContext<AkrmnaContextValue | null>(null);

function stripUndefinedDeep<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  // Preserve Firestore Timestamp / Date / sentinel objects (non-plain objects)
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== Array.prototype && proto !== null) {
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      clean[k] = stripUndefinedDeep(v);
    }
  }
  return clean as T;
}

function sanitizePinMedia(media?: MapPin['media']) {
  if (!media) return undefined;
  const clean: Record<string, string> = {};
  if (media.text) clean.text = media.text.slice(0, 2000);
  if (media.videoUrl) clean.videoUrl = media.videoUrl.slice(0, 1024);
  if (media.imageUrl) clean.imageUrl = media.imageUrl.slice(0, 1024);
  if (media.documentUrl) clean.documentUrl = media.documentUrl.slice(0, 1024);
  if (media.linkUrl) clean.linkUrl = media.linkUrl.slice(0, 1024);
  return Object.keys(clean).length > 0 ? clean : undefined;
}

function sanitizeResumeForFirestore(resume?: UserResumeData): UserResumeData | undefined {
  if (!resume) return undefined;
  return {
    contact: (resume.contact || '').slice(0, 240),
    address: (resume.address || '').slice(0, 300),
    summary: (resume.summary || '').slice(0, 4000),
    targetedJobs: (resume.targetedJobs || []).slice(0, 20).map((j) => ({
      id: String(j.id || `tj-${Date.now()}`).slice(0, 64),
      title: String(j.title || '').slice(0, 160),
      industryOrScope: String(j.industryOrScope || '').slice(0, 120),
      notes: String(j.notes || '').slice(0, 400),
      referenceUrl: String(j.referenceUrl || '').slice(0, 512),
    })),
    experiences: (resume.experiences || []).slice(0, 30).map((e) => ({
      id: String(e.id || `exp-${Date.now()}`).slice(0, 64),
      role: String(e.role || '').slice(0, 160),
      organization: String(e.organization || '').slice(0, 160),
      period: String(e.period || '').slice(0, 80),
      description: String(e.description || '').slice(0, 600),
      referenceUrl: String(e.referenceUrl || '').slice(0, 512),
    })),
    education: (resume.education || []).slice(0, 30).map((ed) => ({
      id: String(ed.id || `ed-${Date.now()}`).slice(0, 64),
      degree: String(ed.degree || '').slice(0, 160),
      institution: String(ed.institution || '').slice(0, 160),
      period: String(ed.period || '').slice(0, 80),
      details: String(ed.details || '').slice(0, 600),
      referenceUrl: String(ed.referenceUrl || '').slice(0, 512),
    })),
    skills: (resume.skills || []).slice(0, 40).map((s) => ({
      id: String(s.id || `sk-${Date.now()}`).slice(0, 64),
      name: String(s.name || '').slice(0, 120),
      level: String(s.level || '').slice(0, 60),
      referenceUrl: String(s.referenceUrl || '').slice(0, 512),
    })),
  };
}

const MOCK_DISABLED_STORAGE_KEY = 'akrmna_mock_data_disabled';
const MOCK_DISABLED_AT_KEY = 'akrmna_mock_disabled_at';

const SEED_MAP_PIN_ID_SET = new Set(SEED_MAP_PINS.map((p) => p.id));
const SEED_LEDGER_ID_SET = new Set(SEED_LEDGER.map((t) => t.id));
const SEED_RECORD_ID_SET = new Set<string>([
  ...SEED_NEWS_POSTS.map((x) => x.id),
  ...SEED_ROOMS.map((x) => x.id),
  ...SEED_PEACE_RECORDS.map((x) => x.id),
  ...SEED_PEACE_FORCES.map((x) => x.id),
  ...SEED_PEACE_TASKS.map((x) => x.id),
  ...SEED_INTEREST_POSTS.map((x) => x.id),
  ...SEED_INTEREST_RESPONSES.map((x) => x.id),
  ...SEED_EDUCATION_LESSONS.map((x) => x.id),
  ...SEED_AI_FUNCTIONS.map((x) => x.id),
  ...SEED_PHYSICAL_PRODUCTS.map((x) => x.id),
  ...SEED_AOL_DEVICES.map((x) => x.id),
  ...SEED_HEALTH_GUIDES.map((x) => x.id),
  ...SEED_DOCTOR_PROFILES.map((x) => x.id),
  ...SEED_ASSOCIATIONS.map((x) => x.id),
  ...SEED_MARKETPLACE_LISTINGS.map((x) => x.id),
  ...SEED_LOGISTICS_PROVIDERS.map((x) => x.id),
  ...SEED_SAVED_BATCHES.map((x) => x.id),
  ...SEED_RECOGNITIONS.map((x) => x.id),
  'pc-admin-1-City',
  'pc-admin-1-District',
  'pc-admin-1-Family',
  'pc-user-2-Global',
  'pc-user-2-Family',
]);

function isMockUserEntry(u: Partial<AkrmnaUser> & { uid?: string }): boolean {
  if (u.isMock) return true;
  if (u.uid === 'admin-1' || u.uid === 'user-2') return true;
  const mail = (u.email || '').toLowerCase();
  if (mail === 'layla.alharbi@akrmna.com' || mail === 'layla.alharbi@akrmna.org') return true;
  if (u.uin === 'UIN-2' && (u.displayName || '').includes('Layla Al-Harbi')) return true;
  return false;
}

function isMockRecordEntry(
  item: { id?: string; ownerUid?: string; fromUid?: string; uid?: string; isMock?: boolean },
  seedIds: Set<string> = SEED_RECORD_ID_SET
): boolean {
  if (item.isMock) return true;
  if (item.id && seedIds.has(item.id)) return true;
  if (item.ownerUid === 'admin-1' || item.ownerUid === 'user-2') return true;
  if (item.fromUid === 'admin-1' || item.fromUid === 'user-2') return true;
  if (item.uid === 'admin-1' || item.uid === 'user-2') return true;
  return false;
}

function isMockDataDisabledLocally(): boolean {
  try {
    return localStorage.getItem(MOCK_DISABLED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function mergeSeedById<T extends { id: string; isMock?: boolean }>(current: T[], seeds: T[]): T[] {
  const realItems = current.filter((item) => !item.isMock);
  const realIds = new Set(realItems.map((item) => item.id));
  return [...realItems, ...seeds.filter((s) => !realIds.has(s.id))];
}

function mergeMockUsers(current: AkrmnaUser[], seeds: AkrmnaUser[]): AkrmnaUser[] {
  const realUsers = current.filter((u) => !u.isMock && u.uid !== 'admin-1' && u.uid !== 'user-2');
  const realUids = new Set(realUsers.map((u) => u.uid));
  const realEmails = new Set(realUsers.map((u) => u.email.toLowerCase()).filter(Boolean));
  const realUins = new Set(realUsers.map((u) => u.uin.toUpperCase()).filter(Boolean));
  const mockToAdd = seeds.filter(
    (s) =>
      !realUids.has(s.uid) &&
      (!s.email || !realEmails.has(s.email.toLowerCase())) &&
      !realUins.has(s.uin.toUpperCase())
  );
  return [...realUsers, ...mockToAdd];
}

function mergePeaceCandidates(current: PeaceCandidate[], seeds: PeaceCandidate[]): PeaceCandidate[] {
  const realCandidates = current.filter((c) => !c.isMock && c.uid !== 'admin-1' && c.uid !== 'user-2');
  const keys = new Set(realCandidates.map((c) => `${c.uid}::${c.level}::${c.familyGroup || ''}`));
  return [
    ...realCandidates,
    ...seeds.filter((s) => !keys.has(`${s.uid}::${s.level}::${s.familyGroup || ''}`)),
  ];
}

export const AkrmnaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<PlatformTheme>(() => {
    const saved = localStorage.getItem('akrmna_theme') as PlatformTheme | null;
    return saved || 'light';
  });
  const [activeSection, _setActiveSection] = useState<NavSection>('map');
  const [activeGuideTab, setActiveGuideTab] = useState<GuideSectionId>('general');
  const [guideConfig, _setGuideConfig] = useState<PlatformGuideConfig>(() => {
    try {
      const raw = localStorage.getItem('akrmna_guide_config');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PlatformGuideConfig>;
        return {
          guidesUpdatedAt: parsed.guidesUpdatedAt || DEFAULT_GUIDE_BASELINE_ISO,
          sections: parsed.sections && typeof parsed.sections === 'object' ? parsed.sections : {},
        };
      }
    } catch {
      // ignore invalid saved guide config
    }
    return {
      guidesUpdatedAt: DEFAULT_GUIDE_BASELINE_ISO,
      sections: {},
    };
  });
  const [globalSearch, setGlobalSearch] = useState('');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [users, _setUsers] = useState<AkrmnaUser[]>(() => (isMockDataDisabledLocally() ? [] : SEED_USERS));
  const [currentUid, _setCurrentUid] = useState<string>('guest');
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);
  const [profileModalUid, setProfileModalUid] = useState<string | null>(null);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [activeSosPinId, setActiveSosPinId] = useState<string | null>(null);
  const [sosLocating, setSosLocating] = useState(false);
  const [sosFocusCoords, setSosFocusCoords] = useState<{ lat: number; lng: number; nonce: number } | null>(null);
  const [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' | 'info' } | null>(null);

  const [mapPins, _setMapPins] = useState<MapPin[]>(() => (isMockDataDisabledLocally() ? [] : SEED_MAP_PINS));
  const [newsPosts, _setNewsPosts] = useState<NewsPost[]>(() => (isMockDataDisabledLocally() ? [] : SEED_NEWS_POSTS));
  const [newsFocusId, setNewsFocusId] = useState<string | null>(null);
  const [p2pOrders, _setP2pOrders] = useState<P2PExchangeOrder[]>([]);
  const [payPlatforms, _setPayPlatforms] = useState<AkrmnaPayPlatform[]>([]);
  const [payProducts, _setPayProducts] = useState<AkrmnaPayProduct[]>([]);
  const [paySubscriptionPlans, _setPaySubscriptionPlans] = useState<AkrmnaPaySubscriptionPlan[]>([]);
  const [paySubscriptions, _setPaySubscriptions] = useState<AkrmnaPaySubscription[]>([]);
  const [payTransactions, _setPayTransactions] = useState<AkrmnaPayTransaction[]>([]);
  const [payLinks, _setPayLinks] = useState<AkrmnaPayLink[]>([]);
  const [printedKaramVouchers, _setPrintedKaramVouchers] = useState<PrintedKaramVoucher[]>([]);
  const payPlatformsRef = useRef<AkrmnaPayPlatform[]>(payPlatforms);
  payPlatformsRef.current = payPlatforms;
  const payProductsRef = useRef<AkrmnaPayProduct[]>(payProducts);
  payProductsRef.current = payProducts;
  const paySubscriptionPlansRef = useRef<AkrmnaPaySubscriptionPlan[]>(paySubscriptionPlans);
  paySubscriptionPlansRef.current = paySubscriptionPlans;
  const paySubscriptionsRef = useRef<AkrmnaPaySubscription[]>(paySubscriptions);
  paySubscriptionsRef.current = paySubscriptions;
  const payTransactionsRef = useRef<AkrmnaPayTransaction[]>(payTransactions);
  payTransactionsRef.current = payTransactions;
  const payLinksRef = useRef<AkrmnaPayLink[]>(payLinks);
  payLinksRef.current = payLinks;
  const printedKaramVouchersRef = useRef<PrintedKaramVoucher[]>(printedKaramVouchers);
  printedKaramVouchersRef.current = printedKaramVouchers;
  const idempotencyResultsRef = useRef<Map<string, AkrmnaPayTransaction>>(new Map());
  const inFlightKeysRef = useRef<Set<string>>(new Set());
  const autoClaimedRecIdsRef = useRef<Set<string>>(new Set());
  const [schedule, _setSchedule] = useState<DaySchedule[]>(DEFAULT_WEEK_SCHEDULE);
  const [scheduleMeta, _setScheduleMeta] = useState<ScheduleMeta>(DEFAULT_SCHEDULE_META);
  const [scheduleVersionCount, _setScheduleVersionCount] = useState(1);
  const [scheduleSubTab, setScheduleSubTab] = useState<'schedule' | 'mastery' | 'rooms'>('schedule');
  const schedulePersistTimerRef = useRef<number | null>(null);
  const scheduleRef = useRef<DaySchedule[]>(DEFAULT_WEEK_SCHEDULE);
  const scheduleMetaRef = useRef<ScheduleMeta>(DEFAULT_SCHEDULE_META);
  const scheduleVersionRef = useRef<number>(1);
  scheduleRef.current = schedule;
  scheduleMetaRef.current = scheduleMeta;
  scheduleVersionRef.current = scheduleVersionCount;
  const [rooms, _setRooms] = useState<GroupRoom[]>(() => (isMockDataDisabledLocally() ? [] : SEED_ROOMS));
  const [selectedRoomId, setSelectedRoomId] = useState<string>(() =>
    isMockDataDisabledLocally() ? '' : SEED_ROOMS[0]?.id || ''
  );
  const [peaceRecords, _setPeaceRecords] = useState<PeaceRecord[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_PEACE_RECORDS
  );
  const [peaceCandidates, _setPeaceCandidates] = useState<PeaceCandidate[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_PEACE_CANDIDATES
  );
  const [peaceForces, _setPeaceForces] = useState<PeaceForceMember[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_PEACE_FORCES
  );
  const [peaceTasks, _setPeaceTasks] = useState<PeaceForceTask[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_PEACE_TASKS
  );
  const [peaceFocusTarget, setPeaceFocusTarget] = useState<{
    level?: PeaceLevel;
    sectionType?: PeaceSectionType;
    recordId?: string;
    nonce: number;
  } | null>(null);
  const [interestPosts, _setInterestPosts] = useState<InterestPost[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_INTEREST_POSTS
  );
  const [interestResponses, _setInterestResponses] = useState<InterestResponse[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_INTEREST_RESPONSES
  );
  const [educationLessons, _setEducationLessons] = useState<EducationLesson[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_EDUCATION_LESSONS
  );
  const [aiFunctions, _setAiFunctions] = useState<AIFunctionItem[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_AI_FUNCTIONS
  );
  const [physicalProducts, _setPhysicalProducts] = useState<PhysicalEngineeringProduct[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_PHYSICAL_PRODUCTS
  );
  const [engineeringOrders, _setEngineeringOrders] = useState<EngineeringOrder[]>([]);
  const [aolDevices, _setAolDevices] = useState<AOLDevice[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_AOL_DEVICES
  );
  const [aolWorkflows, _setAolWorkflows] = useState<AOLWorkflowRun[]>([]);
  const [healthGuides, _setHealthGuides] = useState<HealthGuide[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_HEALTH_GUIDES
  );
  const [doctorProfiles, _setDoctorProfiles] = useState<DoctorProfile[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_DOCTOR_PROFILES
  );
  const [associations, _setAssociations] = useState<Association[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_ASSOCIATIONS
  );
  const [marketplaceListings, _setMarketplaceListings] = useState<MarketplaceListing[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_MARKETPLACE_LISTINGS
  );
  const [logisticsProviders, _setLogisticsProviders] = useState<LogisticsProvider[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_LOGISTICS_PROVIDERS
  );
  const [deliveryOrders, _setDeliveryOrders] = useState<DeliveryOrder[]>([]);
  const [ledger, _setLedger] = useState<LedgerTransaction[]>(() => (isMockDataDisabledLocally() ? [] : SEED_LEDGER));
  const [savedBatches, _setSavedBatches] = useState<SavedBatchPayment[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_SAVED_BATCHES
  );
  const [recognitions, _setRecognitions] = useState<RecognitionRecord[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_RECOGNITIONS
  );
  const [reports, _setReports] = useState<AdminReport[]>([]);
  const [bookmarks, _setBookmarks] = useState<PostBookmark[]>([]);
  const [focusedShareItem, setFocusedShareItem] = useState<{ section: NavSection; itemId: string; tab?: string; nonce: number } | null>(null);
  const [announcements, _setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [decisionEntries, _setDecisionEntries] = useState<DecisionEntry[]>([]);
  const [previousVersionBackup, _setPreviousVersionBackup] = useState<PreviousVersionBackup | null>(null);
  const [qaFocusEntryId, setQaFocusEntryId] = useState<string | null>(null);
  const [qaEntries, _setQaEntries] = useState<QaResearchEntry[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_ENTRIES
  );
  const [qaProjects, _setQaProjects] = useState<QaTestingProject[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_PROJECTS
  );
  const [qaSubjects, _setQaSubjects] = useState<QaTestSubject[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_SUBJECTS
  );
  const [qaSubjectApplications, _setQaSubjectApplications] = useState<QaSubjectApplication[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_SUBJECT_APPLICATIONS
  );
  const [qaSubjectContacts, _setQaSubjectContacts] = useState<QaSubjectPrivateContact[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_SUBJECT_CONTACTS
  );
  const [qaResults, _setQaResults] = useState<QaTestResult[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_RESULTS
  );
  const [qaTestimonies, _setQaTestimonies] = useState<QaTestimony[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_TESTIMONIES
  );
  const [qaReviews, _setQaReviews] = useState<QaReviewRecord[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_REVIEWS
  );
  const [qaRevisions, _setQaRevisions] = useState<QaRevisionEntry[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_REVISIONS
  );
  const [qaAuditLogs, _setQaAuditLogs] = useState<QaAuditLogEntry[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_AUDIT_LOGS
  );
  const [qaPermissions, _setQaPermissions] = useState<QaRoleAssignment[]>([]);
  const [qaCompletions, _setQaCompletions] = useState<QaStudentCompletion[]>([]);
  const [qaKaramConfig, _setQaKaramConfig] = useState<QaKaramEvaluationConfig>(DEFAULT_QA_KARAM_CONFIG);
  const [qaContributions, _setQaContributions] = useState<QaResearchContribution[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_CONTRIBUTIONS
  );
  const [qaInventions, _setQaInventions] = useState<QaInventionRecord[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_INVENTIONS
  );
  const [qaLicenses, _setQaLicenses] = useState<QaLicenseAgreement[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_LICENSES
  );
  const [qaRoyaltyPayouts, _setQaRoyaltyPayouts] = useState<QaRoyaltyPayout[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_ROYALTY_PAYOUTS
  );
  const [qaCertificates, _setQaCertificates] = useState<QaCertificate[]>(() =>
    isMockDataDisabledLocally() ? [] : SEED_QA_CERTIFICATES
  );
  const [qaCertificateModalNumber, setQaCertificateModalNumber] = useState<string | null>(null);

  // Private Direct Messages & User Mute Controls
  const [privateMessages, _setPrivateMessages] = useState<PrivateMessage[]>([]);
  const [mutedChatUids, _setMutedChatUids] = useState<string[]>([]);
  const [privateChatOpen, setPrivateChatOpen] = useState(false);
  const [activePrivateChatUid, setActivePrivateChatUid] = useState<string | null>(null);
  const mutedChatUidsRef = useRef<string[]>([]);
  mutedChatUidsRef.current = mutedChatUids;
  const activePrivateChatUidRef = useRef<string | null>(null);
  activePrivateChatUidRef.current = activePrivateChatUid;
  const privateChatOpenRef = useRef<boolean>(false);
  privateChatOpenRef.current = privateChatOpen;
  const seenPrivateMsgIdsRef = useRef<Set<string>>(new Set());
  const privateMsgsHydratedRef = useRef<boolean>(false);

  // The Travel: Requests & Offers
  const [travelRequests, _setTravelRequests] = useState<TravelRequest[]>([]);
  const [travelOffers, _setTravelOffers] = useState<TravelOffer[]>([]);
  const travelRequestsRef = useRef<TravelRequest[]>([]);
  travelRequestsRef.current = travelRequests;
  const travelOffersRef = useRef<TravelOffer[]>([]);
  travelOffersRef.current = travelOffers;

  // Person Location Locator & Director
  const [personLocations, _setPersonLocations] = useState<PersonLocation[]>([]);
  const personLocationsRef = useRef<PersonLocation[]>([]);
  personLocationsRef.current = personLocations;
  const [adminConfig, _setAdminConfig] = useState<AdminConfig>(() => {
    const mockDisabled = isMockDataDisabledLocally();
    try {
      const raw = localStorage.getItem('akrmna_admin_config');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AdminConfig>;
        const shouldStripMock = mockDisabled || Boolean(parsed.mockDataDisabled);
        const delegates = Array.isArray(parsed.delegates)
          ? parsed.delegates
          : DEFAULT_ADMIN_CONFIG.delegates;
        return {
          ...DEFAULT_ADMIN_CONFIG,
          ...parsed,
          mockDataDisabled: shouldStripMock,
          delegates: shouldStripMock
            ? delegates.filter((d) => !d.isMock && d.uid !== 'user-2')
            : delegates,
          successorEmail:
            shouldStripMock &&
            (parsed.successorEmail === 'layla.alharbi@akrmna.org' ||
              parsed.successorEmail === 'layla.alharbi@akrmna.com')
              ? ''
              : parsed.successorEmail ?? DEFAULT_ADMIN_CONFIG.successorEmail,
          basketCategories:
            Array.isArray(parsed.basketCategories) && parsed.basketCategories.length === 22
              ? parsed.basketCategories.map((c, idx) => ({
                  ...c,
                  name: ECONOMIC_CATEGORIES_22[idx]?.name || c.name,
                }))
              : DEFAULT_ADMIN_CONFIG.basketCategories,
        };
      }
    } catch {
      // ignore invalid saved config
    }
    return mockDisabled
      ? {
          ...DEFAULT_ADMIN_CONFIG,
          mockDataDisabled: true,
          delegates: [],
          successorEmail: '',
        }
      : DEFAULT_ADMIN_CONFIG;
  });

  // Live refs for closures in guarded setters and async listeners
  const firebaseUserRef = useRef<FirebaseUser | null>(null);
  const usersRef = useRef<AkrmnaUser[]>(users);
  const adminConfigRef = useRef<AdminConfig>(adminConfig);
  const peaceForcesRef = useRef<PeaceForceMember[]>(peaceForces);
  const peaceTasksRef = useRef<PeaceForceTask[]>(peaceTasks);
  const doctorProfilesRef = useRef<DoctorProfile[]>(doctorProfiles);
  const recognitionsRef = useRef<RecognitionRecord[]>(recognitions);
  const newsPostsRef = useRef<NewsPost[]>(newsPosts);
  const physicalProductsRef = useRef<PhysicalEngineeringProduct[]>(physicalProducts);
  const engineeringOrdersRef = useRef<EngineeringOrder[]>(engineeringOrders);
  const qaProjectsRef = useRef<QaTestingProject[]>(qaProjects);
  const qaSubjectsRef = useRef<QaTestSubject[]>(qaSubjects);
  const qaSubjectApplicationsRef = useRef<QaSubjectApplication[]>(qaSubjectApplications);
  const qaContributionsRef = useRef<QaResearchContribution[]>(qaContributions);
  const qaInventionsRef = useRef<QaInventionRecord[]>(qaInventions);
  const qaLicensesRef = useRef<QaLicenseAgreement[]>(qaLicenses);
  const qaCertificatesRef = useRef<QaCertificate[]>(qaCertificates);
  firebaseUserRef.current = firebaseUser;
  usersRef.current = users;
  adminConfigRef.current = adminConfig;
  peaceForcesRef.current = peaceForces;
  peaceTasksRef.current = peaceTasks;
  doctorProfilesRef.current = doctorProfiles;
  recognitionsRef.current = recognitions;
  newsPostsRef.current = newsPosts;
  physicalProductsRef.current = physicalProducts;
  engineeringOrdersRef.current = engineeringOrders;
  qaProjectsRef.current = qaProjects;
  qaSubjectsRef.current = qaSubjects;
  qaSubjectApplicationsRef.current = qaSubjectApplications;
  qaContributionsRef.current = qaContributions;
  qaInventionsRef.current = qaInventions;
  qaLicensesRef.current = qaLicenses;
  qaCertificatesRef.current = qaCertificates;

  const isSignedIn = Boolean(firebaseUser && firebaseUser.emailVerified);
  const isAdminUser = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL
  );
  const isAdminRef = useRef<boolean>(false);
  isAdminRef.current = isAdminUser;

  const showToast = useCallback((message: string, kind: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, kind });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  const [livePicturePromptOpen, setLivePicturePromptOpen] = useState(false);

  const openLivePicturePrompt = useCallback(() => {
    setLivePicturePromptOpen(true);
  }, []);

  const closeLivePicturePrompt = useCallback(() => {
    setLivePicturePromptOpen(false);
  }, []);

  const openAuthPrompt = useCallback((reason?: string) => {
    setAuthPromptReason(reason || 'participate, post, vote, comment, or transact on Akrmna');
  }, []);

  const closeAuthPrompt = useCallback(() => {
    setAuthPromptReason(null);
  }, []);

  const requireAuth = useCallback(
    (actionLabel?: string): boolean => {
      const fb = firebaseUserRef.current;
      if (!fb || !fb.emailVerified) {
        setAuthPromptReason(actionLabel || 'participate, post, vote, comment, or transact on Akrmna');
        showToast('Guest View-Only Mode: Sign in with your Google account to participate.', 'info');
        return false;
      }
      const active = usersRef.current.find((u) => u.uid === fb.uid);
      if (active?.isBlocked) {
        showToast('Your account is currently blocked. Contact the administrator.', 'error');
        return false;
      }
      if (!active || !Array.isArray(active.pictureHistory) || active.pictureHistory.length === 0) {
        setLivePicturePromptOpen(true);
        showToast('Live Picture Required: Capture your live verification photo to use Akrmna and Akrmna Bank.', 'info');
        return false;
      }
      return true;
    },
    [showToast]
  );

  // Guarded setter wrapper: prevents ANY domain mutation by unauthenticated guests
  const useGuardedSetter = <T,>(
    rawSetter: React.Dispatch<React.SetStateAction<T>>,
    actionLabel = 'participate on Akrmna'
  ): React.Dispatch<React.SetStateAction<T>> =>
    useCallback(
      (value: React.SetStateAction<T>) => {
        if (!requireAuth(actionLabel)) return;
        rawSetter(value);
      },
      [rawSetter, actionLabel]
    );

  const setUsers = useGuardedSetter(_setUsers, 'update member records');
  const setMapPins = useGuardedSetter(_setMapPins, 'modify map pins');
  const setNewsPosts = useGuardedSetter(_setNewsPosts, 'participate in the News Feed');
  const scheduleCloudSave = useCallback((nextSchedule: DaySchedule[], nextMeta: ScheduleMeta, nextVer: number) => {
    const fb = firebaseUserRef.current;
    if (fb) {
      try {
        localStorage.setItem(
          `akrmna_user_schedule_v2_${fb.uid}`,
          JSON.stringify({ schedule: nextSchedule, scheduleMeta: nextMeta, scheduleVersionCount: nextVer })
        );
      } catch {
        // ignore storage errors
      }
      if (fb.emailVerified) {
        if (schedulePersistTimerRef.current) {
          window.clearTimeout(schedulePersistTimerRef.current);
        }
        schedulePersistTimerRef.current = window.setTimeout(() => {
          void setDoc(doc(db, 'platform_records', `schedule-${fb.uid}`), {
            id: `schedule-${fb.uid}`,
            domain: 'user_schedule',
            ownerUid: fb.uid,
            title: 'Personal Life Mastery Schedule',
            payload: { schedule: nextSchedule, scheduleMeta: nextMeta, scheduleVersionCount: nextVer },
            isMock: false,
            updatedAt: new Date().toISOString(),
          }).catch((err) => handleFirestoreError(err, OperationType.WRITE, `platform_records/schedule-${fb.uid}`));
        }, 1000);
      }
    }
  }, []);

  const setSchedule: React.Dispatch<React.SetStateAction<DaySchedule[]>> = useCallback(
    (value) => {
      if (!requireAuth('customize your daily schedule')) return;
      _setSchedule((prev) => {
        const next = typeof value === 'function' ? value(prev) : value;
        scheduleCloudSave(next, scheduleMetaRef.current, scheduleVersionRef.current);
        return next;
      });
    },
    [requireAuth, scheduleCloudSave]
  );
  const setScheduleMeta: React.Dispatch<React.SetStateAction<ScheduleMeta>> = useCallback(
    (value) => {
      if (!requireAuth('edit schedule headers and notes')) return;
      _setScheduleMeta((prev) => {
        const next = typeof value === 'function' ? value(prev) : value;
        scheduleCloudSave(scheduleRef.current, next, scheduleVersionRef.current);
        return next;
      });
    },
    [requireAuth, scheduleCloudSave]
  );
  const resetScheduleToDefault = useCallback(() => {
    if (!requireAuth('reset your schedule to default')) return;
    const freshSchedule = DEFAULT_WEEK_SCHEDULE.map((d) => ({
      ...d,
      blocks: d.blocks.map((b) => ({ ...b, weeklyPlans: b.weeklyPlans ? { ...b.weeklyPlans } : undefined })),
    }));
    const freshMeta = { ...DEFAULT_SCHEDULE_META };
    _setSchedule(freshSchedule);
    _setScheduleMeta(freshMeta);
    scheduleCloudSave(freshSchedule, freshMeta, scheduleVersionRef.current);
  }, [requireAuth, scheduleCloudSave]);
  const setScheduleVersionCount = useGuardedSetter(_setScheduleVersionCount, 'customize your daily schedule');
  const setRooms = useGuardedSetter(_setRooms, 'participate in Rooms');
  const setPeaceRecords = useGuardedSetter(_setPeaceRecords, 'participate in The Peace governance');
  const setPeaceCandidates = useGuardedSetter(_setPeaceCandidates, 'participate in Peace elections');
  const setPeaceForces = useGuardedSetter(_setPeaceForces, 'participate in Forces of The Peace');
  const setPeaceTasks = useGuardedSetter(_setPeaceTasks, 'manage or report Peace Force tasks');
  const setInterestPosts = useGuardedSetter(_setInterestPosts, 'participate in Networking');
  const setInterestResponses = useGuardedSetter(_setInterestResponses, 'participate in Networking');
  const setEducationLessons = useGuardedSetter(_setEducationLessons, 'participate in Education');
  const setAiFunctions = useGuardedSetter(_setAiFunctions, 'participate in Technology & AI');
  const setPhysicalProducts = useGuardedSetter(_setPhysicalProducts, 'participate in Engineering');
  const setEngineeringOrders = useGuardedSetter(_setEngineeringOrders, 'manage Engineering fulfillment orders');
  const setAolDevices = useGuardedSetter(_setAolDevices, 'connect or manage devices in Akrmna Layer');
  const setAolWorkflows = useGuardedSetter(_setAolWorkflows, 'run Akrmna AI workflows');
  const setHealthGuides = useGuardedSetter(_setHealthGuides, 'participate in Healthcare');
  const setDoctorProfiles = useGuardedSetter(_setDoctorProfiles, 'book or manage consultations');
  const setAssociations = useGuardedSetter(_setAssociations, 'participate in Associations');
  const setMarketplaceListings = useGuardedSetter(_setMarketplaceListings, 'participate in Marketplace');
  const setLogisticsProviders = useGuardedSetter(_setLogisticsProviders, 'participate in Logistics');
  const setDeliveryOrders = useGuardedSetter(_setDeliveryOrders, 'place or manage delivery orders');
  const setLedger = useGuardedSetter(_setLedger, 'record transactions in Akrmna Bank');
  const setSavedBatches = useGuardedSetter(_setSavedBatches, 'manage batch payments');
  const setRecognitions = useGuardedSetter(_setRecognitions, 'submit or confirm service logs');
  const setP2pOrders = useGuardedSetter(_setP2pOrders, 'participate in Karam P2P exchange');
  const setDecisionEntries = useGuardedSetter(_setDecisionEntries, 'participate in the Decision Ledger');
  const setAnnouncements = useCallback<React.Dispatch<React.SetStateAction<PlatformAnnouncement[]>>>(
    (value) => {
      if (!isAdminRef.current) {
        showToast(`Restricted: Only administrator (${PRIMARY_ADMIN_EMAIL}) can manage announcements.`, 'error');
        return;
      }
      _setAnnouncements(value);
    },
    [showToast]
  );
  const setReports = useCallback<React.Dispatch<React.SetStateAction<AdminReport[]>>>(
    (value) => {
      if (!isAdminRef.current) {
        showToast(`Restricted: Only administrator (${PRIMARY_ADMIN_EMAIL}) can manage reports.`, 'error');
        return;
      }
      _setReports(value);
    },
    [showToast]
  );

  // Admin-only guarded setter for adminConfig + debounced Firestore persistence
  const configSyncTimerRef = useRef<number | null>(null);
  const setAdminConfig = useCallback<React.Dispatch<React.SetStateAction<AdminConfig>>>(
    (value) => {
      if (!isAdminRef.current) {
        showToast(`Restricted: Only administrator (${PRIMARY_ADMIN_EMAIL}) can modify admin settings.`, 'error');
        return;
      }
      _setAdminConfig((prev) => {
        const next = typeof value === 'function' ? (value as (p: AdminConfig) => AdminConfig)(prev) : value;
        if (configSyncTimerRef.current) {
          window.clearTimeout(configSyncTimerRef.current);
        }
        configSyncTimerRef.current = window.setTimeout(() => {
          const fb = firebaseUserRef.current;
          if (!fb || !isAdminRef.current) return;
          const nowIso = new Date().toISOString();
          void setDoc(doc(db, 'platform_config', 'exchange'), {
            id: 'exchange',
            domain: 'admin_config',
            ownerUid: fb.uid,
            title: 'Akrmna Exchange & 22-Category Basket',
            payload: {
              karamToUsd: next.karamToUsd,
              usdToSar: next.usdToSar,
              monthlyServiceFeePct: next.monthlyServiceFeePct,
              techFeePct: next.techFeePct,
              monthlyBasketWorkdays: next.monthlyBasketWorkdays,
              monthlyBasketDailyHours: next.monthlyBasketDailyHours,
              monthlyBasketAppreciation: next.monthlyBasketAppreciation,
              monthlyBasketAvailability: next.monthlyBasketAvailability,
              basketCategories: next.basketCategories,
              adminAbsent: next.adminAbsent,
              mockDataDisabled: Boolean(next.mockDataDisabled),
              platformVersion: next.platformVersion || '1.0.0',
              blockedAreas: next.blockedAreas || { countries: [], cities: [], families: [] },
            },
            isMock: false,
            updatedAt: nowIso,
          }).catch((err) => console.error('Config sync warning:', err));

          void setDoc(doc(db, 'platform_config', 'admin_private'), {
            id: 'admin_private',
            domain: 'admin_governance',
            ownerUid: fb.uid,
            title: 'Administrator Private Governance Settings',
            payload: {
              delegates: next.delegates,
              actingCeoEmail: next.actingCeoEmail || '',
              successorEmail: next.successorEmail || '',
              mutedUins: next.mutedUins || [],
              adminInbox: next.adminInbox || [],
            },
            isMock: false,
            updatedAt: nowIso,
          }).catch((err) => console.error('Admin private sync warning:', err));
        }, 1200);
        return next;
      });
    },
    [showToast]
  );

  const setActiveSection = useCallback(
    (section: NavSection) => {
      if (section === 'admin' && !isAdminRef.current) {
        if (!firebaseUserRef.current) {
          setAuthPromptReason(`sign in with the administrator Google account (${PRIMARY_ADMIN_EMAIL}) to open the Admin Panel`);
        } else {
          showToast(`Admin Panel is strictly restricted to ${PRIMARY_ADMIN_EMAIL}.`, 'error');
        }
        return;
      }
      _setActiveSection(section);
      syncBrowserShareUrl({ section });
    },
    [showToast]
  );

  const openGuideTab = useCallback((tab: GuideSectionId) => {
    setActiveGuideTab(tab);
    _setActiveSection('guide');
    syncBrowserShareUrl({ section: 'guide', tab });
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const updateSectionGuideAdmin = useCallback(
    async (input: {
      sectionId: GuideSectionId;
      videoUrl?: string;
      videoTitle?: string;
      videoDescription?: string;
      guideNote?: string;
      updateVideoMeta?: boolean;
      updateGuideMeta?: boolean;
    }): Promise<boolean> => {
      const fb = firebaseUserRef.current;
      if (!fb || !isAdminRef.current) {
        showToast(`Restricted: Only administrator (${PRIMARY_ADMIN_EMAIL}) can update guides and videos.`, 'error');
        return false;
      }

      const cleanVideoUrl = (input.videoUrl || '').trim();
      if (cleanVideoUrl) {
        try {
          const u = new URL(cleanVideoUrl);
          if (u.protocol !== 'http:' && u.protocol !== 'https:') {
            showToast('Explainer video URL must use http:// or https://.', 'error');
            return false;
          }
        } catch {
          showToast('Please enter a valid video URL (YouTube, Vimeo, or MP4/WebM).', 'error');
          return false;
        }
      }

      const nowIso = new Date().toISOString();
      const prevSection: GuideSectionOverride = guideConfig.sections?.[input.sectionId] || {
        sectionId: input.sectionId,
      };

      const nextVideoUrl = input.updateVideoMeta ? cleanVideoUrl.slice(0, 1024) : (prevSection.videoUrl || '');
      const nextVideoTitle = input.updateVideoMeta
        ? (input.videoTitle || '').trim().slice(0, 160)
        : (prevSection.videoTitle || '');
      const nextVideoDescription = input.updateVideoMeta
        ? (input.videoDescription || '').trim().slice(0, 600)
        : (prevSection.videoDescription || '');
      const nextGuideNote = input.updateGuideMeta
        ? (input.guideNote || '').trim().slice(0, 2000)
        : (prevSection.guideNote || '');

      const nextSection: GuideSectionOverride = {
        sectionId: input.sectionId,
        ...(nextVideoUrl ? { videoUrl: nextVideoUrl } : {}),
        ...(nextVideoTitle ? { videoTitle: nextVideoTitle } : {}),
        ...(nextVideoDescription ? { videoDescription: nextVideoDescription } : {}),
        ...(input.updateVideoMeta
          ? { videoUpdatedAt: nowIso }
          : prevSection.videoUpdatedAt
            ? { videoUpdatedAt: prevSection.videoUpdatedAt }
            : {}),
        ...(nextGuideNote ? { guideNote: nextGuideNote } : {}),
        ...(input.updateGuideMeta
          ? { guideUpdatedAt: nowIso }
          : prevSection.guideUpdatedAt
            ? { guideUpdatedAt: prevSection.guideUpdatedAt }
            : {}),
      };

      const nextConfig: PlatformGuideConfig = {
        guidesUpdatedAt: input.updateGuideMeta ? nowIso : guideConfig.guidesUpdatedAt || DEFAULT_GUIDE_BASELINE_ISO,
        sections: {
          ...(guideConfig.sections || {}),
          [input.sectionId]: nextSection,
        },
      };

      _setGuideConfig(nextConfig);
      try {
        localStorage.setItem('akrmna_guide_config', JSON.stringify(nextConfig));
      } catch {
        // ignore storage quota
      }

      try {
        await setDoc(doc(db, 'platform_config', 'guide_config'), {
          id: 'guide_config',
          domain: 'platform_guide',
          ownerUid: fb.uid,
          title: 'Akrmna Guide & Explainer Videos',
          payload: nextConfig,
          isMock: false,
          updatedAt: nowIso,
        });
        showToast(
          input.updateVideoMeta && input.updateGuideMeta
            ? 'Guide text & explainer video saved with fresh timestamps.'
            : input.updateVideoMeta
              ? 'Section explainer video saved & Video Last Updated timestamp recorded.'
              : 'Section guide note & Guide Last Updated timestamp saved.',
          'success'
        );
        return true;
      } catch (err) {
        console.error('Guide config sync failed:', err);
        showToast('Failed to sync guide update to Firestore.', 'error');
        return false;
      }
    },
    [guideConfig, showToast]
  );

  const openRoomById = useCallback((roomId?: string) => {
    _setActiveSection('schedule');
    setScheduleSubTab('rooms');
    if (roomId) {
      setSelectedRoomId(roomId);
    }
  }, []);

  const openPeaceSection = useCallback(
    (target: { level?: PeaceLevel; sectionType?: PeaceSectionType; recordId?: string }) => {
      setPeaceFocusTarget({ ...target, nonce: Date.now() });
      _setActiveSection('peace');
    },
    []
  );

  const openNewsById = useCallback((newsId?: string) => {
    if (newsId) {
      setNewsFocusId(newsId);
    }
    _setActiveSection('news');
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('akrmna_admin_config', JSON.stringify(adminConfig));
    } catch {
      // ignore storage quota issues
    }
  }, [adminConfig]);

  const setTheme = useCallback((t: PlatformTheme) => {
    setThemeState(t);
    localStorage.setItem('akrmna_theme', t);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.remove('theme-light', 'theme-dark-gray', 'theme-dark-green', 'theme-dark-blue', 'theme-dark-red', 'dark');
    html.classList.add(`theme-${theme}`);
    if (theme !== 'light') {
      html.classList.add('dark');
    }
  }, [theme]);

  // Test Firestore connection at boot
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Parse deep-link query params (?section=<sec>&tab=<tab>&item=<id> or ?profile=<uidOrUin>) for shared sections and cards
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('widgetCheckout') === '1' || params.get('payLink') === '1') return;
      const certParam = (params.get('cert') || '').trim();
      if (certParam) {
        setQaCertificateModalNumber(certParam);
      }
      const profileParam = (params.get('profile') || '').trim();
      if (profileParam) {
        setProfileModalUid(profileParam);
      }
      const sectionParam = params.get('section');
      const tabParam = (params.get('tab') || '').trim() || undefined;
      const itemParam = (params.get('item') || '').trim() || undefined;
      if (isValidShareSection(sectionParam)) {
        _setActiveSection(sectionParam);
        if (sectionParam === 'guide' && tabParam && GUIDE_SECTION_ORDER.includes(tabParam as GuideSectionId)) {
          setActiveGuideTab(tabParam as GuideSectionId);
        }
        if (sectionParam === 'schedule') {
          if (tabParam === 'schedule' || tabParam === 'rooms' || tabParam === 'mastery') {
            setScheduleSubTab(tabParam);
          } else if (itemParam && itemParam !== 'yearly-schedule' && itemParam !== 'weekly-schedule') {
            setScheduleSubTab('rooms');
            setSelectedRoomId(itemParam);
          }
        }
        if (itemParam || tabParam) {
          setFocusedShareItem({
            section: sectionParam,
            itemId: itemParam || '',
            tab: tabParam,
            nonce: Date.now(),
          });
        }
        if (itemParam) {
          if (sectionParam === 'news') setNewsFocusId(itemParam);
          if (sectionParam === 'peace') {
            setPeaceFocusTarget({ recordId: itemParam, nonce: Date.now() });
          }
          if (sectionParam === 'qa_services') {
            setQaFocusEntryId(itemParam);
          }
        }
      }
    } catch {
      // ignore invalid URL params
    }
  }, []);

  // Automatically scroll to and spotlight any card opened via a shared deep link (?section=...&item=...)
  useEffect(() => {
    if (!focusedShareItem || !focusedShareItem.itemId) return;
    let attempts = 0;
    const maxAttempts = 20;
    const timer = window.setInterval(() => {
      attempts += 1;
      const el = findShareCardElement(focusedShareItem.itemId);
      if (el) {
        highlightShareCardElement(el);
        window.clearInterval(timer);
        return;
      }
      if (attempts >= maxAttempts) {
        window.clearInterval(timer);
      }
    }, 150);
    return () => window.clearInterval(timer);
  }, [focusedShareItem]);

  // Real-time public listeners (available to Guests in view-only mode and synced instantaneously across accounts)
  useEffect(() => {
    const unsubs: Array<() => void> = [];
    let remoteMockDisabled = isMockDataDisabledLocally();
    let latestPins: MapPin[] = [];
    let latestRecordNewsIds = new Set<string>();
    let latestDirectNews: NewsPost[] = [];
    let latestGeneralRecs: RecognitionRecord[] = [];
    let latestDirectRecs: RecognitionRecord[] = [];
    let prevRemotePinIds = new Set<string>();
    let prevDirectNewsIds = new Set<string>();
    let prevCombinedRecIds = new Set<string>();
    const prevDomainIds: Record<string, Set<string>> = {};

    const syncMockVisibility = (nextDisabled: boolean, wasDisabledLocally: boolean) => {
      if (nextDisabled) {
        _setUsers((prev) => prev.filter((u) => !isMockUserEntry(u)));
        _setMapPins((prev) => prev.filter((p) => !isMockRecordEntry(p, SEED_MAP_PIN_ID_SET)));
        _setNewsPosts((prev) => prev.filter((n) => !isMockRecordEntry(n)));
        _setRooms((prev) => prev.filter((r) => !isMockRecordEntry(r)));
        _setPeaceRecords((prev) => prev.filter((p) => !isMockRecordEntry(p)));
        _setPeaceCandidates((prev) => prev.filter((c) => !c.isMock && c.uid !== 'admin-1' && c.uid !== 'user-2'));
        _setPeaceForces((prev) => prev.filter((f) => !isMockRecordEntry(f)));
        _setPeaceTasks((prev) => prev.filter((t) => !isMockRecordEntry(t)));
        _setInterestPosts((prev) => prev.filter((i) => !isMockRecordEntry(i)));
        _setInterestResponses((prev) => prev.filter((ir) => !isMockRecordEntry(ir)));
        _setEducationLessons((prev) => prev.filter((e) => !isMockRecordEntry(e)));
        _setAiFunctions((prev) => prev.filter((f) => !isMockRecordEntry(f)));
        _setPhysicalProducts((prev) => prev.filter((p) => !isMockRecordEntry(p)));
        _setEngineeringOrders((prev) => prev.filter((o) => !isMockRecordEntry(o)));
        _setAolDevices((prev) => prev.filter((d) => !isMockRecordEntry(d)));
        _setAolWorkflows((prev) => prev.filter((w) => !isMockRecordEntry(w)));
        _setHealthGuides((prev) => prev.filter((h) => !isMockRecordEntry(h)));
        _setDoctorProfiles((prev) => prev.filter((d) => !isMockRecordEntry(d)));
        _setAssociations((prev) => prev.filter((a) => !isMockRecordEntry(a)));
        _setMarketplaceListings((prev) => prev.filter((m) => !isMockRecordEntry(m)));
        _setLogisticsProviders((prev) => prev.filter((l) => !isMockRecordEntry(l)));
        _setDeliveryOrders((prev) => prev.filter((o) => !isMockRecordEntry(o)));
        _setLedger((prev) => prev.filter((t) => !isMockRecordEntry(t, SEED_LEDGER_ID_SET)));
        _setSavedBatches((prev) => prev.filter((b) => !isMockRecordEntry(b)));
        _setRecognitions((prev) => prev.filter((r) => !isMockRecordEntry(r)));
        _setP2pOrders((prev) => prev.filter((o) => !isMockRecordEntry(o)));
        _setQaEntries((prev) => prev.filter((x) => !x.isMock));
        _setQaProjects((prev) => prev.filter((x) => !x.isMock));
        _setQaSubjects((prev) => prev.filter((x) => !x.isMock));
        _setQaResults((prev) => prev.filter((x) => !x.isMock));
        _setQaTestimonies((prev) => prev.filter((x) => !x.isMock));
        _setQaReviews((prev) => prev.filter((x) => !x.isMock));
        _setQaContributions((prev) => prev.filter((x) => !x.isMock));
        _setQaInventions((prev) => prev.filter((x) => !x.isMock));
        _setQaLicenses((prev) => prev.filter((x) => !x.isMock));
        _setQaRoyaltyPayouts((prev) => prev.filter((x) => !x.isMock));
        _setQaCertificates((prev) => prev.filter((x) => !x.isMock));
      } else if (wasDisabledLocally) {
        _setUsers((prev) => mergeMockUsers(prev, SEED_USERS));
        _setMapPins((prev) => mergeSeedById(prev, SEED_MAP_PINS));
        _setNewsPosts((prev) => mergeSeedById(prev, SEED_NEWS_POSTS));
        _setRooms((prev) => mergeSeedById(prev, SEED_ROOMS));
        _setPeaceRecords((prev) => mergeSeedById(prev, SEED_PEACE_RECORDS));
        _setPeaceCandidates((prev) => mergePeaceCandidates(prev, SEED_PEACE_CANDIDATES));
        _setPeaceForces((prev) => mergeSeedById(prev, SEED_PEACE_FORCES));
        _setPeaceTasks((prev) => mergeSeedById(prev, SEED_PEACE_TASKS));
        _setInterestPosts((prev) => mergeSeedById(prev, SEED_INTEREST_POSTS));
        _setInterestResponses((prev) => mergeSeedById(prev, SEED_INTEREST_RESPONSES));
        _setEducationLessons((prev) => mergeSeedById(prev, SEED_EDUCATION_LESSONS));
        _setAiFunctions((prev) => mergeSeedById(prev, SEED_AI_FUNCTIONS));
        _setPhysicalProducts((prev) => mergeSeedById(prev, SEED_PHYSICAL_PRODUCTS));
        _setAolDevices((prev) => mergeSeedById(prev, SEED_AOL_DEVICES));
        _setHealthGuides((prev) => mergeSeedById(prev, SEED_HEALTH_GUIDES));
        _setDoctorProfiles((prev) => mergeSeedById(prev, SEED_DOCTOR_PROFILES));
        _setAssociations((prev) => mergeSeedById(prev, SEED_ASSOCIATIONS));
        _setMarketplaceListings((prev) => mergeSeedById(prev, SEED_MARKETPLACE_LISTINGS));
        _setLogisticsProviders((prev) => mergeSeedById(prev, SEED_LOGISTICS_PROVIDERS));
        _setLedger((prev) => mergeSeedById(prev, SEED_LEDGER));
        _setSavedBatches((prev) => mergeSeedById(prev, SEED_SAVED_BATCHES));
        _setRecognitions((prev) => mergeSeedById(prev, SEED_RECOGNITIONS));
        _setQaEntries((prev) => mergeSeedById(prev, SEED_QA_ENTRIES));
        _setQaProjects((prev) => mergeSeedById(prev, SEED_QA_PROJECTS));
        _setQaSubjects((prev) => mergeSeedById(prev, SEED_QA_SUBJECTS));
        _setQaSubjectApplications((prev) => mergeSeedById(prev, SEED_QA_SUBJECT_APPLICATIONS));
        _setQaSubjectContacts((prev) => mergeSeedById(prev, SEED_QA_SUBJECT_CONTACTS));
        _setQaResults((prev) => mergeSeedById(prev, SEED_QA_RESULTS));
        _setQaTestimonies((prev) => mergeSeedById(prev, SEED_QA_TESTIMONIES));
        _setQaReviews((prev) => mergeSeedById(prev, SEED_QA_REVIEWS));
        _setQaContributions((prev) => mergeSeedById(prev, SEED_QA_CONTRIBUTIONS));
        _setQaInventions((prev) => mergeSeedById(prev, SEED_QA_INVENTIONS));
        _setQaLicenses((prev) => mergeSeedById(prev, SEED_QA_LICENSES));
        _setQaRoyaltyPayouts((prev) => mergeSeedById(prev, SEED_QA_ROYALTY_PAYOUTS));
        _setQaCertificates((prev) => mergeSeedById(prev, SEED_QA_CERTIFICATES));
      }
    };

    const mergeDomain = <T extends { id: string }>(
      domainKey: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      loaded: T[]
    ) => {
      const prevIds = prevDomainIds[domainKey] || new Set<string>();
      const nextIds = new Set(loaded.map((x) => x.id));
      prevDomainIds[domainKey] = nextIds;
      if (loaded.length === 0 && prevIds.size === 0) return;
      setter((prev) => {
        const remaining = prev.filter((x) => !nextIds.has(x.id) && !prevIds.has(x.id));
        return [...loaded, ...remaining];
      });
    };

    const syncDirectAndOrphanedNews = () => {
      const knownIds = new Set<string>(latestRecordNewsIds);
      const merged: NewsPost[] = [];

      latestDirectNews.forEach((post) => {
        if (post?.id && !knownIds.has(post.id)) {
          knownIds.add(post.id);
        }
        if (post?.id) merged.push(post);
      });

      // Recover orphaned news/emergency pins whose news_post doc previously failed to write
      latestPins.forEach((pin) => {
        if (pin.kind !== 'news' && pin.kind !== 'emergency') return;
        const newsId = pin.linkedEntityId || `news-from-${pin.id}`;
        if (knownIds.has(newsId)) return;
        knownIds.add(newsId);
        merged.push({
          id: newsId,
          ownerUid: pin.ownerUid,
          ownerUin: pin.ownerUin,
          ownerName: pin.ownerName,
          ownerAvatar: pin.ownerAvatar,
          title: pin.title,
          text: pin.description,
          category: pin.category || 'Community',
          scope: pin.scope,
          country: pin.country,
          city: pin.city,
          district: pin.district,
          lat: pin.lat,
          lng: pin.lng,
          isEmergency: pin.kind === 'emergency',
          emergencyStatus: pin.emergencyStatus,
          emergencyTarget: pin.emergencyTarget,
          respondedByUid: pin.respondedByUid,
          respondedByName: pin.respondedByName,
          respondedByUin: pin.respondedByUin,
          respondedByRole: pin.respondedByRole,
          respondedAt: pin.respondedAt,
          media: pin.media,
          editLog: pin.editLog || [],
          votesFor: [pin.ownerUid],
          votesAgainst: [],
          comments: [],
          pinId: pin.id,
          createdAt: pin.createdAt,
          isMock: Boolean(pin.isMock),
        });
      });

      const nextIds = new Set(merged.map((x) => x.id));
      const removedIds = new Set<string>();
      prevDirectNewsIds.forEach((oldId) => {
        if (!nextIds.has(oldId) && !latestRecordNewsIds.has(oldId)) removedIds.add(oldId);
      });
      prevDirectNewsIds = nextIds;

      if (merged.length === 0 && removedIds.size === 0) return;
      _setNewsPosts((prev) => {
        const remaining = prev.filter((x) => !nextIds.has(x.id) && !removedIds.has(x.id));
        return [...merged, ...remaining];
      });
    };

    const syncDirectRecognitions = () => {
      const mergedMap = new Map<string, RecognitionRecord>();
      latestGeneralRecs.forEach((r) => {
        if (r?.id) mergedMap.set(r.id, r);
      });
      latestDirectRecs.forEach((r) => {
        if (r?.id) mergedMap.set(r.id, r);
      });
      const merged = Array.from(mergedMap.values());
      const nextIds = new Set(merged.map((x) => x.id));
      const removedIds = new Set<string>();
      prevCombinedRecIds.forEach((oldId) => {
        if (!nextIds.has(oldId)) removedIds.add(oldId);
      });
      prevCombinedRecIds = nextIds;

      if (merged.length === 0 && removedIds.size === 0) return;
      _setRecognitions((prev) => {
        const remaining = prev.filter((x) => !nextIds.has(x.id) && !removedIds.has(x.id));
        return [...merged, ...remaining];
      });
    };

    // 1. Live Exchange & Admin Public Config listener
    unsubs.push(
      onSnapshot(
        doc(db, 'platform_config', 'exchange'),
        (configSnap) => {
          if (!configSnap.exists()) return;
          const payload = configSnap.data()?.payload as (Partial<AdminConfig> & { mockStateUpdatedAt?: number }) | undefined;
          if (!payload) return;
          const wasDisabledLocally = isMockDataDisabledLocally();
          const prevDisabled = remoteMockDisabled;
          if (typeof payload.mockDataDisabled === 'boolean') {
            let localDisabledAt = 0;
            try {
              localDisabledAt = Number(localStorage.getItem(MOCK_DISABLED_AT_KEY) || 0);
            } catch {
              localDisabledAt = 0;
            }
            if (payload.mockDataDisabled) {
              remoteMockDisabled = true;
              try {
                localStorage.setItem(MOCK_DISABLED_STORAGE_KEY, 'true');
              } catch {
                // ignore storage errors
              }
            } else if (!wasDisabledLocally || Number(payload.mockStateUpdatedAt || 0) > localDisabledAt) {
              remoteMockDisabled = false;
              try {
                localStorage.removeItem(MOCK_DISABLED_STORAGE_KEY);
              } catch {
                // ignore storage errors
              }
            }
          }
          _setAdminConfig((prev) => ({
            ...prev,
            ...payload,
            mockDataDisabled: remoteMockDisabled,
            delegates: remoteMockDisabled
              ? (prev.delegates || []).filter((d) => !d.isMock && d.uid !== 'user-2' && !d.email?.toLowerCase().includes('layla.alharbi@akrmna'))
              : prev.delegates,
            successorEmail:
              remoteMockDisabled &&
              (prev.successorEmail === 'layla.alharbi@akrmna.org' ||
                prev.successorEmail === 'layla.alharbi@akrmna.com')
                ? ''
                : prev.successorEmail,
            basketCategories:
              Array.isArray(payload.basketCategories) && payload.basketCategories.length === 22
                ? payload.basketCategories.map((c, idx) => ({
                    ...c,
                    name: ECONOMIC_CATEGORIES_22[idx]?.name || c.name,
                  }))
                : prev.basketCategories,
          }));
          if (remoteMockDisabled || prevDisabled !== remoteMockDisabled) {
            syncMockVisibility(remoteMockDisabled, prevDisabled || wasDisabledLocally);
          }
        },
        (err) => {
          console.warn('Realtime config sync unavailable:', err?.message || err);
        }
      )
    );

    // 1b. Live Guide & Explainer Video Config listener
    unsubs.push(
      onSnapshot(
        doc(db, 'platform_config', 'guide_config'),
        (guideSnap) => {
          if (!guideSnap.exists()) return;
          const payload = guideSnap.data()?.payload as Partial<PlatformGuideConfig> | undefined;
          if (!payload) return;
          const next: PlatformGuideConfig = {
            guidesUpdatedAt: payload.guidesUpdatedAt || DEFAULT_GUIDE_BASELINE_ISO,
            sections: payload.sections && typeof payload.sections === 'object' ? payload.sections : {},
          };
          _setGuideConfig(next);
          try {
            localStorage.setItem('akrmna_guide_config', JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
        },
        (err) => {
          console.warn('Realtime guide config sync unavailable:', err?.message || err);
        }
      )
    );

    // 1c. Live Admin QA Contribution Karam Evaluation Rules listener
    unsubs.push(
      onSnapshot(
        doc(db, 'platform_config', 'qa_karam_rules'),
        (rulesSnap) => {
          if (!rulesSnap.exists()) return;
          const payload = rulesSnap.data()?.payload as Partial<QaKaramEvaluationConfig> | undefined;
          if (!payload) return;
          _setQaKaramConfig((prev) => ({
            ...prev,
            ...payload,
            weights: {
              ...prev.weights,
              ...(payload.weights || {}),
            },
          }));
        },
        () => {}
      )
    );

    // 2. Live Platform Records listener (chat rooms, associations, news, governance, marketplace, announcements, decisions, etc.)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'platform_records'), limit(500)),
        (recordsSnap) => {
          const newsLoaded: NewsPost[] = [];
          const roomsLoaded: GroupRoom[] = [];
          const peaceLoaded: PeaceRecord[] = [];
          const forcesLoaded: PeaceForceMember[] = [];
          const tasksLoaded: PeaceForceTask[] = [];
          const healthLoaded: HealthGuide[] = [];
          const doctorsLoaded: DoctorProfile[] = [];
          const assocLoaded: Association[] = [];
          const mktLoaded: MarketplaceListing[] = [];
          const p2pLoaded: P2PExchangeOrder[] = [];
          const eduLoaded: EducationLesson[] = [];
          const aiLoaded: AIFunctionItem[] = [];
          const physLoaded: PhysicalEngineeringProduct[] = [];
          const engOrdersLoaded: EngineeringOrder[] = [];
          const aolDevicesLoaded: AOLDevice[] = [];
          const aolWorkflowsLoaded: AOLWorkflowRun[] = [];
          const recLoaded: RecognitionRecord[] = [];
          const intPostsLoaded: InterestPost[] = [];
          const intRespLoaded: InterestResponse[] = [];
          const logProvLoaded: LogisticsProvider[] = [];
          const delivLoaded: DeliveryOrder[] = [];
          const batchesLoaded: SavedBatchPayment[] = [];
          const peaceCandLoaded: PeaceCandidate[] = [];
          const announcementsLoaded: PlatformAnnouncement[] = [];
          const decisionsLoaded: DecisionEntry[] = [];
          const payPlatLoaded: AkrmnaPayPlatform[] = [];
          const payProdLoaded: AkrmnaPayProduct[] = [];
          const payPlanLoaded: AkrmnaPaySubscriptionPlan[] = [];
          const paySubLoaded: AkrmnaPaySubscription[] = [];
          const payTxLoaded: AkrmnaPayTransaction[] = [];
          const payLinksLoaded: AkrmnaPayLink[] = [];
          const nextNewsIds = new Set<string>();

          recordsSnap.docs.forEach((d) => {
            const rec = d.data() as { id?: string; ownerUid?: string; domain?: string; isMock?: boolean; payload?: Record<string, unknown> };
            if (!rec?.payload) return;
            const pObj = rec.payload as { id?: string; ownerUid?: string; uid?: string; isMock?: boolean };
            if (
              remoteMockDisabled &&
              (rec.isMock ||
                pObj.isMock ||
                SEED_RECORD_ID_SET.has(d.id) ||
                SEED_RECORD_ID_SET.has(String(pObj.id || '')) ||
                rec.ownerUid === 'admin-1' ||
                rec.ownerUid === 'user-2' ||
                pObj.ownerUid === 'admin-1' ||
                pObj.ownerUid === 'user-2' ||
                pObj.uid === 'admin-1' ||
                pObj.uid === 'user-2')
            ) {
              return;
            }
            if (rec.domain === 'news_post') {
              const post = rec.payload as unknown as NewsPost;
              if (post.id) nextNewsIds.add(post.id);
              newsLoaded.push(post);
            }
            else if (rec.domain === 'group_room') roomsLoaded.push(rec.payload as unknown as GroupRoom);
            else if (rec.domain === 'peace_record') peaceLoaded.push(rec.payload as unknown as PeaceRecord);
            else if (rec.domain === 'peace_candidate') peaceCandLoaded.push(rec.payload as unknown as PeaceCandidate);
            else if (rec.domain === 'peace_force') forcesLoaded.push(rec.payload as unknown as PeaceForceMember);
            else if (rec.domain === 'peace_task') tasksLoaded.push(rec.payload as unknown as PeaceForceTask);
            else if (rec.domain === 'health_guide') healthLoaded.push(rec.payload as unknown as HealthGuide);
            else if (rec.domain === 'doctor_profile') doctorsLoaded.push(rec.payload as unknown as DoctorProfile);
            else if (rec.domain === 'association') {
              const rawAssoc = rec.payload as unknown as Association;
              assocLoaded.push({
                ...rawAssoc,
                bin: getAssociationBin(rawAssoc, assocLoaded.length),
                creatorUid: rawAssoc.creatorUid || rawAssoc.leaderUid,
                creatorUin: rawAssoc.creatorUin || rawAssoc.leaderUin,
                creatorName: rawAssoc.creatorName || rawAssoc.leaderName,
              });
            }
            else if (rec.domain === 'marketplace_listing') mktLoaded.push(rec.payload as unknown as MarketplaceListing);
            else if (rec.domain === 'p2p_exchange') p2pLoaded.push(rec.payload as unknown as P2PExchangeOrder);
            else if (rec.domain === 'education_lesson') eduLoaded.push(rec.payload as unknown as EducationLesson);
            else if (rec.domain === 'ai_function') aiLoaded.push(rec.payload as unknown as AIFunctionItem);
            else if (rec.domain === 'physical_product') physLoaded.push(rec.payload as unknown as PhysicalEngineeringProduct);
            else if (rec.domain === 'engineering_order') engOrdersLoaded.push(rec.payload as unknown as EngineeringOrder);
            else if (rec.domain === 'aol_device') aolDevicesLoaded.push(rec.payload as unknown as AOLDevice);
            else if (rec.domain === 'aol_workflow') aolWorkflowsLoaded.push(rec.payload as unknown as AOLWorkflowRun);
            else if (rec.domain === 'recognition_record') {
              const rPayload = rec.payload as unknown as RecognitionRecord & { claimableAfterTs?: unknown };
              recLoaded.push({
                ...rPayload,
                claimableAfter: toIsoDate(rPayload.claimableAfterTs) || rPayload.claimableAfter,
              });
            }
            else if (rec.domain === 'interest_post') intPostsLoaded.push(rec.payload as unknown as InterestPost);
            else if (rec.domain === 'interest_response') intRespLoaded.push(rec.payload as unknown as InterestResponse);
            else if (rec.domain === 'logistics_provider') logProvLoaded.push(rec.payload as unknown as LogisticsProvider);
            else if (rec.domain === 'delivery_order') delivLoaded.push(rec.payload as unknown as DeliveryOrder);
            else if (rec.domain === 'saved_batch') batchesLoaded.push(rec.payload as unknown as SavedBatchPayment);
            else if (rec.domain === 'platform_announcement') announcementsLoaded.push(rec.payload as unknown as PlatformAnnouncement);
            else if (rec.domain === 'decision_entry') decisionsLoaded.push(rec.payload as unknown as DecisionEntry);
            else if (rec.domain === 'pay_platform') payPlatLoaded.push(rec.payload as unknown as AkrmnaPayPlatform);
            else if (rec.domain === 'pay_product') payProdLoaded.push(rec.payload as unknown as AkrmnaPayProduct);
            else if (rec.domain === 'pay_subscription_plan') payPlanLoaded.push(rec.payload as unknown as AkrmnaPaySubscriptionPlan);
            else if (rec.domain === 'pay_subscription') paySubLoaded.push(rec.payload as unknown as AkrmnaPaySubscription);
            else if (rec.domain === 'pay_tx_record') payTxLoaded.push(rec.payload as unknown as AkrmnaPayTransaction);
            else if (rec.domain === 'pay_link') payLinksLoaded.push(rec.payload as unknown as AkrmnaPayLink);
          });

          latestRecordNewsIds = nextNewsIds;

          mergeDomain('news_post', _setNewsPosts, newsLoaded);
          mergeDomain('group_room', _setRooms, roomsLoaded);
          mergeDomain('peace_record', _setPeaceRecords, peaceLoaded);
          const prevCandKeys = prevDomainIds['peace_candidate'] || new Set<string>();
          const nextCandKeys = new Set(peaceCandLoaded.map((c) => `${c.uid}::${c.level}::${c.familyGroup || ''}`));
          prevDomainIds['peace_candidate'] = nextCandKeys;
          if (peaceCandLoaded.length > 0 || prevCandKeys.size > 0) {
            _setPeaceCandidates((prev) => [
              ...peaceCandLoaded,
              ...prev.filter((c) => {
                const key = `${c.uid}::${c.level}::${c.familyGroup || ''}`;
                return !nextCandKeys.has(key) && !prevCandKeys.has(key);
              }),
            ]);
          }
          mergeDomain('peace_force', _setPeaceForces, forcesLoaded);
          mergeDomain('peace_task', _setPeaceTasks, tasksLoaded);
          mergeDomain('health_guide', _setHealthGuides, healthLoaded);
          mergeDomain('doctor_profile', _setDoctorProfiles, doctorsLoaded);
          mergeDomain('association', _setAssociations, assocLoaded);
          mergeDomain('marketplace_listing', _setMarketplaceListings, mktLoaded);
          mergeDomain('p2p_exchange', _setP2pOrders, p2pLoaded);
          mergeDomain('education_lesson', _setEducationLessons, eduLoaded);
          mergeDomain('ai_function', _setAiFunctions, aiLoaded);
          mergeDomain('physical_product', _setPhysicalProducts, physLoaded);
          mergeDomain('engineering_order', _setEngineeringOrders, engOrdersLoaded);
          mergeDomain('aol_device', _setAolDevices, aolDevicesLoaded);
          mergeDomain('aol_workflow', _setAolWorkflows, aolWorkflowsLoaded);
          latestGeneralRecs = recLoaded;
          mergeDomain('interest_post', _setInterestPosts, intPostsLoaded);
          mergeDomain('interest_response', _setInterestResponses, intRespLoaded);
          mergeDomain('logistics_provider', _setLogisticsProviders, logProvLoaded);
          mergeDomain('delivery_order', _setDeliveryOrders, delivLoaded);
          mergeDomain('saved_batch', _setSavedBatches, batchesLoaded);
          mergeDomain('platform_announcement', _setAnnouncements, announcementsLoaded);
          mergeDomain('decision_entry', _setDecisionEntries, decisionsLoaded);
          mergeDomain('pay_platform', _setPayPlatforms, payPlatLoaded);
          mergeDomain('pay_product', _setPayProducts, payProdLoaded);
          mergeDomain('pay_subscription_plan', _setPaySubscriptionPlans, payPlanLoaded);
          mergeDomain('pay_subscription', _setPaySubscriptions, paySubLoaded);
          mergeDomain('pay_tx_record', _setPayTransactions, payTxLoaded);
          mergeDomain('pay_link', _setPayLinks, payLinksLoaded);

          syncDirectAndOrphanedNews();
          syncDirectRecognitions();
        },
        (err) => {
          console.warn('Realtime platform records sync unavailable:', err?.message || err);
        }
      )
    );

    // 3. Dedicated live news_post listener (guarantees news sync even beyond 500 general platform records)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'platform_records'), where('domain', '==', 'news_post'), limit(200)),
        (newsSnap) => {
          const direct: NewsPost[] = [];
          newsSnap.docs.forEach((d) => {
            const rec = d.data() as { ownerUid?: string; isMock?: boolean; payload?: Record<string, unknown> };
            if (!rec?.payload) return;
            const pObj = rec.payload as unknown as NewsPost;
            if (
              remoteMockDisabled &&
              (rec.isMock ||
                pObj.isMock ||
                SEED_RECORD_ID_SET.has(d.id) ||
                SEED_RECORD_ID_SET.has(String(pObj.id || '')) ||
                rec.ownerUid === 'admin-1' ||
                rec.ownerUid === 'user-2' ||
                pObj.ownerUid === 'admin-1' ||
                pObj.ownerUid === 'user-2')
            ) {
              return;
            }
            if (pObj.id) direct.push(pObj);
          });
          latestDirectNews = direct;
          syncDirectAndOrphanedNews();
        },
        (err) => {
          console.warn('Realtime news sync unavailable:', err?.message || err);
        }
      )
    );

    // 3b. Dedicated live recognition_record listener (ensures unverified & authenticated service logs always persist beyond 500 general platform records)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'platform_records'), where('domain', '==', 'recognition_record'), limit(500)),
        (recSnap) => {
          const direct: RecognitionRecord[] = [];
          recSnap.docs.forEach((d) => {
            const rec = d.data() as { ownerUid?: string; isMock?: boolean; payload?: Record<string, unknown> };
            if (!rec?.payload) return;
            const rPayload = rec.payload as unknown as RecognitionRecord & { claimableAfterTs?: unknown };
            if (
              remoteMockDisabled &&
              (rec.isMock ||
                rPayload.isMock ||
                SEED_RECORD_ID_SET.has(d.id) ||
                SEED_RECORD_ID_SET.has(String(rPayload.id || '')) ||
                rec.ownerUid === 'admin-1' ||
                rec.ownerUid === 'user-2' ||
                rPayload.fromUid === 'admin-1' ||
                rPayload.fromUid === 'user-2')
            ) {
              return;
            }
            if (rPayload.id) {
              direct.push({
                ...rPayload,
                claimableAfter: toIsoDate(rPayload.claimableAfterTs) || rPayload.claimableAfter,
              });
            }
          });
          latestDirectRecs = direct;
          syncDirectRecognitions();
        },
        (err) => {
          console.warn('Realtime recognition sync unavailable:', err?.message || err);
        }
      )
    );

    // 4. Live Map Pins listener + orphaned news/emergency pin recovery
    unsubs.push(
      onSnapshot(
        query(collection(db, 'map_pins'), limit(200)),
        (pinsSnap) => {
          const loadedPins = pinsSnap.docs
            .map((d) => d.data() as MapPin)
            .filter((p) => !(remoteMockDisabled && isMockRecordEntry(p, SEED_MAP_PIN_ID_SET)));
          latestPins = loadedPins;

          const nextIds = new Set(loadedPins.map((p) => p.id));
          const oldIds = prevRemotePinIds;
          prevRemotePinIds = nextIds;

          if (loadedPins.length > 0 || oldIds.size > 0) {
            _setMapPins((prev) => [
              ...loadedPins,
              ...prev.filter(
                (p) =>
                  !nextIds.has(p.id) &&
                  !oldIds.has(p.id) &&
                  !(remoteMockDisabled && isMockRecordEntry(p, SEED_MAP_PIN_ID_SET))
              ),
            ]);
          }
          syncDirectAndOrphanedNews();
        },
        (err) => {
          console.warn('Realtime map pins sync unavailable:', err?.message || err);
        }
      )
    );

    // 5. Live Public Member Profiles listener
    unsubs.push(
      onSnapshot(
        query(collection(db, 'users_public'), where('isBlocked', '==', false), limit(100)),
        (usersSnap) => {
          const loadedUsers = usersSnap.docs
            .map((d) => {
              const pub = d.data() as Partial<AkrmnaUser>;
              return {
                ...GUEST_USER,
                ...pub,
                uid: pub.uid || d.id,
                uin: pub.uin || 'UIN-2',
                displayName: pub.displayName || 'Akrmna Member',
                avatarUrl: pub.avatarUrl || ASSETS.certificateSeal,
                familyGroup: pub.familyGroup || 'Community Member',
                roles: Array.isArray(pub.roles) ? pub.roles : ['member'],
                socialLinks: Array.isArray(pub.socialLinks) ? pub.socialLinks : [],
                isEmergencyRespondent: Boolean(pub.isEmergencyRespondent),
                locationCooldownUntil: toIsoDate(pub.locationCooldownUntil),
                isMock: Boolean(pub.isMock || d.id === 'admin-1' || d.id === 'user-2'),
                pictureHistory: [],
                savedHealthGuideIds: [],
                enrolledCourseIds: [],
                earnedCertificates: [],
                notifications: [],
                masteryHours: { faith: 0, technology: 0, service: 0, health: 0, family: 0, community: 0, creativity: 0, home: 0 },
                leadershipHours: { faith: 0, technology: 0, service: 0, health: 0, family: 0, community: 0, creativity: 0, home: 0 },
              } as AkrmnaUser;
            })
            .filter((u) => !(remoteMockDisabled && isMockUserEntry(u)));
          if (loadedUsers.length === 0) return;
          _setUsers((prev) => {
            const loadedByUid = new Map(loadedUsers.map((u) => [u.uid, u]));
            const mergedExisting = prev.map((existing) => {
              const remote = loadedByUid.get(existing.uid);
              if (!remote) return existing;
              loadedByUid.delete(existing.uid);
              return {
                ...existing,
                ...remote,
                // Keep private hydrated fields intact if already loaded for the current user
                pictureHistory: existing.pictureHistory?.length ? existing.pictureHistory : remote.pictureHistory,
                savedHealthGuideIds: existing.savedHealthGuideIds?.length ? existing.savedHealthGuideIds : remote.savedHealthGuideIds,
                enrolledCourseIds: existing.enrolledCourseIds?.length ? existing.enrolledCourseIds : remote.enrolledCourseIds,
                earnedCertificates: existing.earnedCertificates?.length ? existing.earnedCertificates : remote.earnedCertificates,
                notifications: existing.notifications?.length ? existing.notifications : remote.notifications,
                masteryHours: existing.masteryHours || remote.masteryHours,
                leadershipHours: existing.leadershipHours || remote.leadershipHours,
              };
            });
            const combined = [...Array.from(loadedByUid.values()), ...mergedExisting].filter(
              (u) => !(remoteMockDisabled && isMockUserEntry(u))
            );
            const hasRealUin1 = combined.some((u) => !u.isMock && u.uin === 'UIN-1');
            return hasRealUin1 ? combined.filter((u) => u.uid !== 'admin-1') : combined;
          });
        },
        (err) => {
          console.warn('Realtime members sync unavailable:', err?.message || err);
        }
      )
    );

    // 6. QA & Hands-On Services public realtime listeners
    const subscribeQaCollection = <T extends { id: string; isMock?: boolean }>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      maxDocs = 200
    ) => {
      unsubs.push(
        onSnapshot(
          query(collection(db, colName), limit(maxDocs)),
          (snap) => {
            const loaded = snap.docs
              .map((d) => d.data() as T)
              .filter((item) => !(remoteMockDisabled && item.isMock));
            mergeDomain<T>(colName, setter, loaded);
          },
          (err) => {
            console.warn(`Realtime QA sync unavailable (${colName}):`, err?.message || err);
          }
        )
      );
    };

    subscribeQaCollection<QaResearchEntry>('qa_entries', _setQaEntries);
    subscribeQaCollection<QaTestingProject>('qa_testing_projects', _setQaProjects);
    subscribeQaCollection<QaTestSubject>('qa_test_subjects', _setQaSubjects);
    subscribeQaCollection<QaSubjectApplication>('qa_subject_applications', _setQaSubjectApplications);
    subscribeQaCollection<QaTestResult>('qa_test_results', _setQaResults);
    subscribeQaCollection<QaTestimony>('qa_testimonies', _setQaTestimonies);
    subscribeQaCollection<QaReviewRecord>('qa_reviews', _setQaReviews);
    subscribeQaCollection<QaRevisionEntry>('qa_revisions', _setQaRevisions);
    subscribeQaCollection<QaStudentCompletion>('qa_completions', _setQaCompletions);
    subscribeQaCollection<QaLicenseAgreement>('qa_licenses', _setQaLicenses);
    subscribeQaCollection<QaRoyaltyPayout>('qa_royalty_payouts', _setQaRoyaltyPayouts);
    subscribeQaCollection<QaCertificate>('qa_certificates', _setQaCertificates);

    unsubs.push(
      onSnapshot(
        query(collection(db, 'qa_contributions'), where('status', '==', 'Approved'), limit(250)),
        (snap) => {
          const loaded = snap.docs
            .map((d) => d.data() as QaResearchContribution)
            .filter((item) => !(remoteMockDisabled && item.isMock));
          mergeDomain<QaResearchContribution>('qa_contributions_approved', _setQaContributions, loaded);
        },
        (err) => {
          console.warn('Realtime QA approved contributions sync unavailable:', err?.message || err);
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'qa_inventions'), where('isConfidential', '==', false), limit(250)),
        (snap) => {
          const loaded = snap.docs
            .map((d) => d.data() as QaInventionRecord)
            .filter((item) => !(remoteMockDisabled && item.isMock));
          mergeDomain<QaInventionRecord>('qa_inventions_public', _setQaInventions, loaded);
        },
        (err) => {
          console.warn('Realtime QA public inventions sync unavailable:', err?.message || err);
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'travel_requests'), limit(150)),
        (snap) => {
          const loaded = snap.docs
            .map((d) => d.data() as TravelRequest)
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          _setTravelRequests(loaded);
        },
        (err) => {
          console.warn('Realtime travel_requests sync unavailable:', err?.message || err);
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'person_locations'),
          where('visibility', 'in', ['District', 'City', 'Country', 'Global']),
          limit(200)
        ),
        (snap) => {
          const loaded = snap.docs.map((d) => d.data() as PersonLocation);
          _setPersonLocations((prev) => {
            const loadedIds = new Set(loaded.map((l) => l.uid));
            const preservedPrivate = prev.filter((l) => l.visibility === 'Individual' && !loadedIds.has(l.uid));
            return [...loaded, ...preservedPrivate].sort((a, b) =>
              (b.updatedAt || '').localeCompare(a.updatedAt || '')
            );
          });
        },
        (err) => {
          console.warn('Realtime person_locations sync unavailable:', err?.message || err);
        }
      )
    );

    return () => {
      unsubs.forEach((unsub) => {
        try {
          unsub();
        } catch {
          // ignore cleanup errors
        }
      });
    };
  }, []);

  // Real-time signed-in user ledger, notifications, bookmarks, and admin reports listeners
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    const uid = firebaseUser.uid;
    const isFounder = firebaseUser.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'platform_records', `bookmarks-${uid}`),
        (bmSnap) => {
          if (!bmSnap.exists()) return;
          const items = (bmSnap.data()?.payload as { items?: PostBookmark[] } | undefined)?.items;
          if (Array.isArray(items)) _setBookmarks(items);
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'users_private', uid),
        (privSnap) => {
          if (!privSnap.exists()) return;
          const priv = privSnap.data() as Partial<AkrmnaUser>;
          if (Array.isArray(priv.mutedChatUids)) {
            const cleanMuted = Array.from(new Set(priv.mutedChatUids.filter((x): x is string => typeof x === 'string')));
            _setMutedChatUids(cleanMuted);
            try {
              localStorage.setItem(`akrmna_muted_chat_${uid}`, JSON.stringify(cleanMuted));
            } catch {
              // ignore storage errors
            }
          }
          _setUsers((prev) =>
            prev.map((u) =>
              u.uid !== uid
                ? u
                : {
                    ...u,
                    notifications: Array.isArray(priv.notifications) ? priv.notifications : u.notifications,
                    balanceKaram: typeof priv.balanceKaram === 'number' ? priv.balanceKaram : u.balanceKaram,
                    savedHealthGuideIds: Array.isArray(priv.savedHealthGuideIds) ? priv.savedHealthGuideIds : u.savedHealthGuideIds,
                    enrolledCourseIds: Array.isArray(priv.enrolledCourseIds) ? priv.enrolledCourseIds : u.enrolledCourseIds,
                    earnedCertificates: Array.isArray(priv.earnedCertificates) ? priv.earnedCertificates : u.earnedCertificates,
                    pictureHistory: Array.isArray(priv.pictureHistory) ? priv.pictureHistory : u.pictureHistory,
                    mutedChatUids: Array.isArray(priv.mutedChatUids) ? priv.mutedChatUids : u.mutedChatUids,
                  }
            )
          );
        },
        () => {}
      )
    );

    // Hydrate cached muted chat UIDs immediately for responsive UX
    try {
      const cachedMuted = JSON.parse(localStorage.getItem(`akrmna_muted_chat_${uid}`) || '[]');
      if (Array.isArray(cachedMuted)) {
        _setMutedChatUids(cachedMuted.filter((x): x is string => typeof x === 'string'));
      }
    } catch {
      // ignore invalid cache
    }

    // Signed-in user's private direct messages (strictly participant-isolated)
    privateMsgsHydratedRef.current = false;
    seenPrivateMsgIdsRef.current = new Set();
    unsubs.push(
      onSnapshot(
        query(collection(db, 'private_messages'), where('participants', 'array-contains', uid), limit(200)),
        (snap) => {
          const loaded = snap.docs
            .map((d) => d.data() as PrivateMessage)
            .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
          if (privateMsgsHydratedRef.current) {
            loaded.forEach((m) => {
              if (!seenPrivateMsgIdsRef.current.has(m.id)) {
                seenPrivateMsgIdsRef.current.add(m.id);
                const isMuted = mutedChatUidsRef.current.includes(m.senderUid);
                const viewingThread = privateChatOpenRef.current && activePrivateChatUidRef.current === m.senderUid;
                if (m.receiverUid === uid && !m.readByReceiver && !isMuted && !viewingThread) {
                  showToast(`New message from ${m.senderName}: ${m.text.slice(0, 60)}`, 'info');
                }
              }
            });
          } else {
            loaded.forEach((m) => seenPrivateMsgIdsRef.current.add(m.id));
            privateMsgsHydratedRef.current = true;
          }
          _setPrivateMessages(loaded);
        },
        (err) => {
          console.warn('Realtime private_messages sync unavailable:', err?.message || err);
        }
      )
    );

    // Signed-in user's travel offers (restricted to requester, agency owner, or admin)
    const mergeTravelOffers = (incoming: TravelOffer[]) => {
      if (incoming.length === 0) return;
      _setTravelOffers((prev) => {
        const ids = new Set(incoming.map((o) => o.id));
        return [...incoming, ...prev.filter((o) => !ids.has(o.id))].sort((a, b) =>
          (b.createdAt || '').localeCompare(a.createdAt || '')
        );
      });
    };
    if (isFounder) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'travel_offers'), limit(200)),
          (snap) => {
            const loaded = snap.docs
              .map((d) => d.data() as TravelOffer)
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
            _setTravelOffers(loaded);
          },
          () => {}
        )
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'travel_offers'), where('requesterUid', '==', uid), limit(100)),
          (snap) => mergeTravelOffers(snap.docs.map((d) => d.data() as TravelOffer)),
          () => {}
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'travel_offers'), where('agencyOwnerUid', '==', uid), limit(100)),
          (snap) => mergeTravelOffers(snap.docs.map((d) => d.data() as TravelOffer)),
          () => {}
        )
      );
    }

    // Person locations private streams (own doc + individually shared with me, or all for admin)
    const mergePersonLocations = (incoming: PersonLocation[]) => {
      if (incoming.length === 0) return;
      _setPersonLocations((prev) => {
        const ids = new Set(incoming.map((l) => l.uid));
        return [...incoming, ...prev.filter((l) => !ids.has(l.uid))].sort((a, b) =>
          (b.updatedAt || '').localeCompare(a.updatedAt || '')
        );
      });
    };
    if (isFounder) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'person_locations'), limit(250)),
          (snap) => {
            const loaded = snap.docs
              .map((d) => d.data() as PersonLocation)
              .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
            _setPersonLocations(loaded);
          },
          () => {}
        )
      );
    } else {
      unsubs.push(
        onSnapshot(
          doc(db, 'person_locations', uid),
          (snap) => {
            if (!snap.exists()) {
              _setPersonLocations((prev) => prev.filter((l) => l.uid !== uid));
              return;
            }
            mergePersonLocations([snap.data() as PersonLocation]);
          },
          () => {}
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'person_locations'), where('targetViewerUid', '==', uid), limit(100)),
          (snap) => mergePersonLocations(snap.docs.map((d) => d.data() as PersonLocation)),
          () => {}
        )
      );
    }

    unsubs.push(
      onSnapshot(
        query(collection(db, 'printed_karam'), where('issuerUid', '==', uid), limit(100)),
        (pkSnap) => {
          let localCodes: Record<string, string> = {};
          try {
            localCodes = JSON.parse(localStorage.getItem(`akrmna_pk_plain_${uid}`) || '{}') as Record<string, string>;
          } catch {
            localCodes = {};
          }
          const loaded = pkSnap.docs
            .map((d) => {
              const v = d.data() as PrintedKaramVoucher;
              return {
                ...v,
                localReferenceCode: v.status === 'Issued' ? localCodes[v.id] : undefined,
              };
            })
            .sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime());
          _setPrintedKaramVouchers(loaded);
        },
        () => {}
      )
    );

    if (isFounder) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'ledger'), limit(200)),
          (snap) => {
            const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
            const loaded = snap.docs
              .map((d) => d.data() as LedgerTransaction)
              .filter((t) => !(stripMockNow && isMockRecordEntry(t, SEED_LEDGER_ID_SET)));
            if (loaded.length === 0) return;
            _setLedger((prev) => {
              const ids = new Set(loaded.map((t) => t.id));
              return [...loaded, ...prev.filter((t) => !ids.has(t.id))];
            });
          },
          () => {}
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'reports'), limit(100)),
          (snap) => {
            const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
            const loaded = snap.docs
              .map((d) => d.data() as AdminReport)
              .filter((r) => !(stripMockNow && (r.reporterUin === 'UIN-2' || SEED_RECORD_ID_SET.has(r.targetId))));
            if (loaded.length === 0) return;
            _setReports((prev) => {
              const ids = new Set(loaded.map((r) => r.id));
              return [...loaded, ...prev.filter((r) => !ids.has(r.id))];
            });
          },
          () => {}
        )
      );
    } else {
      const mergeUserLedger = (docs: LedgerTransaction[]) => {
        const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
        const filtered = docs.filter((t) => !(stripMockNow && isMockRecordEntry(t, SEED_LEDGER_ID_SET)));
        if (filtered.length === 0) return;
        _setLedger((prev) => {
          const ids = new Set(filtered.map((t) => t.id));
          return [...filtered, ...prev.filter((t) => !ids.has(t.id))];
        });
      };
      unsubs.push(
        onSnapshot(
          query(collection(db, 'ledger'), where('fromUid', '==', uid), limit(100)),
          (snap) => mergeUserLedger(snap.docs.map((d) => d.data() as LedgerTransaction)),
          () => {}
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'ledger'), where('toUid', '==', uid), limit(100)),
          (snap) => mergeUserLedger(snap.docs.map((d) => d.data() as LedgerTransaction)),
          () => {}
        )
      );
    }

    // Signed-in user's own QA role assignment, consented contacts, and Reviewer/Admin audit logs
    unsubs.push(
      onSnapshot(
        doc(db, 'qa_permissions', uid),
        (permSnap) => {
          if (!permSnap.exists()) return;
          const rec = permSnap.data() as QaRoleAssignment;
          _setQaPermissions((prev) => [rec, ...prev.filter((p) => p.uid !== uid)]);
        },
        () => {}
      )
    );

    if (isFounder) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'qa_permissions'), limit(200)),
          (snap) => {
            const loaded = snap.docs.map((d) => d.data() as QaRoleAssignment);
            _setQaPermissions(loaded);
          },
          () => {}
        )
      );
    }

    unsubs.push(
      onSnapshot(
        isFounder
          ? query(collection(db, 'qa_subject_contacts'), limit(200))
          : query(collection(db, 'qa_subject_contacts'), where('testerUid', '==', uid), limit(200)),
        (snap) => {
          const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
          const loaded = snap.docs
            .map((d) => d.data() as QaSubjectPrivateContact)
            .filter((c) => !(stripMockNow && c.isMock));
          _setQaSubjectContacts((prev) => {
            const ids = new Set(loaded.map((c) => c.id));
            return [...loaded, ...prev.filter((c) => !ids.has(c.id))];
          });
        },
        () => {}
      )
    );

    if (!isFounder) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'qa_subject_contacts'), where('subjectUid', '==', uid), limit(200)),
          (snap) => {
            const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
            const loaded = snap.docs
              .map((d) => d.data() as QaSubjectPrivateContact)
              .filter((c) => !(stripMockNow && c.isMock));
            _setQaSubjectContacts((prev) => {
              const ids = new Set(loaded.map((c) => c.id));
              return [...loaded, ...prev.filter((c) => !ids.has(c.id))];
            });
          },
          () => {}
        )
      );
    }

    unsubs.push(
      onSnapshot(
        query(collection(db, 'qa_audit_logs'), limit(250)),
        (snap) => {
          const loaded = snap.docs
            .map((d) => d.data() as QaAuditLogEntry)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          _setQaAuditLogs((prev) => {
            const ids = new Set(loaded.map((l) => l.id));
            return [...loaded, ...prev.filter((l) => !ids.has(l.id))];
          });
        },
        () => {}
      )
    );

    // Signed-in contributor's own QA contributions (including pending/changes-requested)
    unsubs.push(
      onSnapshot(
        isFounder
          ? query(collection(db, 'qa_contributions'), limit(300))
          : query(collection(db, 'qa_contributions'), where('contributorUid', '==', uid), limit(200)),
        (snap) => {
          const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
          const loaded = snap.docs
            .map((d) => d.data() as QaResearchContribution)
            .filter((c) => !(stripMockNow && c.isMock));
          _setQaContributions((prev) => {
            const ids = new Set(loaded.map((c) => c.id));
            return [...loaded, ...prev.filter((c) => !ids.has(c.id))];
          });
        },
        () => {}
      )
    );

    // Signed-in inventor's own & co-inventor's confidential/private inventions
    unsubs.push(
      onSnapshot(
        isFounder
          ? query(collection(db, 'qa_inventions'), limit(300))
          : query(collection(db, 'qa_inventions'), where('inventorUid', '==', uid), limit(150)),
        (snap) => {
          const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
          const loaded = snap.docs
            .map((d) => d.data() as QaInventionRecord)
            .filter((inv) => !(stripMockNow && inv.isMock));
          _setQaInventions((prev) => {
            const ids = new Set(loaded.map((i) => i.id));
            return [...loaded, ...prev.filter((i) => !ids.has(i.id))];
          });
        },
        () => {}
      )
    );

    if (!isFounder) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'qa_inventions'), where('contributorUids', 'array-contains', uid), limit(150)),
          (snap) => {
            const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
            const loaded = snap.docs
              .map((d) => d.data() as QaInventionRecord)
              .filter((inv) => !(stripMockNow && inv.isMock));
            _setQaInventions((prev) => {
              const ids = new Set(loaded.map((i) => i.id));
              return [...loaded, ...prev.filter((i) => !ids.has(i.id))];
            });
          },
          () => {}
        )
      );
    }

    return () => {
      unsubs.forEach((unsub) => {
        try {
          unsub();
        } catch {
          // ignore cleanup errors
        }
      });
    };
  }, [firebaseUser]);

  // QA Reviewer & Administrator full queue sync (for non-founder appointed reviewers)
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    const isFounder = firebaseUser.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL;
    if (isFounder) return;
    const perm = qaPermissions.find((p) => p.uid === firebaseUser.uid);
    const isReviewer = Boolean(
      perm?.roles?.includes('Reviewer') || perm?.roles?.includes('Administrator')
    );
    if (!isReviewer) return;
    const unsubs: Array<() => void> = [];
    unsubs.push(
      onSnapshot(
        query(collection(db, 'qa_contributions'), limit(300)),
        (snap) => {
          const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
          const loaded = snap.docs
            .map((d) => d.data() as QaResearchContribution)
            .filter((c) => !(stripMockNow && c.isMock));
          _setQaContributions((prev) => {
            const ids = new Set(loaded.map((c) => c.id));
            return [...loaded, ...prev.filter((c) => !ids.has(c.id))];
          });
        },
        () => {}
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'qa_inventions'), limit(300)),
        (snap) => {
          const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
          const loaded = snap.docs
            .map((d) => d.data() as QaInventionRecord)
            .filter((inv) => !(stripMockNow && inv.isMock));
          _setQaInventions((prev) => {
            const ids = new Set(loaded.map((i) => i.id));
            return [...loaded, ...prev.filter((i) => !ids.has(i.id))];
          });
        },
        () => {}
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'qa_subject_contacts'), limit(200)),
        (snap) => {
          const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
          const loaded = snap.docs
            .map((d) => d.data() as QaSubjectPrivateContact)
            .filter((c) => !(stripMockNow && c.isMock));
          _setQaSubjectContacts((prev) => {
            const ids = new Set(loaded.map((c) => c.id));
            return [...loaded, ...prev.filter((c) => !ids.has(c.id))];
          });
        },
        () => {}
      )
    );
    return () => {
      unsubs.forEach((unsub) => {
        try {
          unsub();
        } catch {
          // ignore cleanup
        }
      });
    };
  }, [firebaseUser, qaPermissions]);

  // Firebase Auth listener & automatic UIN profile provisioning
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      firebaseUserRef.current = fbUser;

      if (!fbUser || !fbUser.emailVerified) {
        _setCurrentUid('guest');
        _setActiveSection((prev) => (prev === 'admin' ? 'map' : prev));
        setAuthReady(true);
        return;
      }

      const uid = fbUser.uid;
      const isFounder = fbUser.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL;
      if (!isFounder) {
        _setActiveSection((prev) => (prev === 'admin' ? 'map' : prev));
      }

      try {
        const pubRef = doc(db, 'users_public', uid);
        const privRef = doc(db, 'users_private', uid);
        const [pubSnap, privSnap] = await Promise.all([getDoc(pubRef), getDoc(privRef)]);
        const safePhoto =
          fbUser.photoURL && fbUser.photoURL.length <= 1024 ? fbUser.photoURL : ASSETS.certificateSeal;
        const safeName = (fbUser.displayName || fbUser.email?.split('@')[0] || 'Akrmna Member').slice(0, 120);

        let cachedLocal: Partial<AkrmnaUser> | null = null;
        try {
          const rawCache = localStorage.getItem(`akrmna_user_cache_${uid}`);
          if (rawCache) cachedLocal = JSON.parse(rawCache) as Partial<AkrmnaUser>;
        } catch {
          cachedLocal = null;
        }

        let hydratedUser: AkrmnaUser;
        if (pubSnap.exists() && privSnap.exists()) {
          const pub = pubSnap.data() as Partial<AkrmnaUser> & { locationCooldownUntil?: unknown };
          const priv = privSnap.data() as Partial<AkrmnaUser>;
          hydratedUser = {
            ...GUEST_USER,
            ...(cachedLocal || {}),
            ...pub,
            ...priv,
            uid,
            uin: isFounder ? 'UIN-1' : pub.uin || priv.uin || 'UIN-2',
            email: fbUser.email || priv.email || '',
            displayName: pub.displayName || safeName || 'Akrmna Member',
            avatarUrl: pub.avatarUrl || safePhoto || ASSETS.certificateSeal,
            familyGroup: pub.familyGroup || cachedLocal?.familyGroup || 'Community Member',
            introVideoUrl: pub.introVideoUrl || cachedLocal?.introVideoUrl,
            roles: isFounder
              ? ['admin', 'member']
              : ((Array.isArray(pub.roles) && pub.roles.length > 0 ? pub.roles : ['member']).filter((r) => r !== 'admin')),
            isEmergencyRespondent: Boolean(pub.isEmergencyRespondent),
            isVerified: isFounder ? true : Boolean(pub.isVerified),
            isBlocked: Boolean(pub.isBlocked),
            frozenUntil: pub.frozenUntil,
            subscriptionUntil: pub.subscriptionUntil,
            locationCooldownUntil: toIsoDate(pub.locationCooldownUntil),
            balanceKaram: Math.max(0, Number(priv.balanceKaram ?? 0)),
            lockedTrialKaram: Math.max(0, Number(priv.lockedTrialKaram ?? 0)),
            lastCreditClaimId: priv.lastCreditClaimId,
            isMock: false,
            pictureHistory: Array.isArray(priv.pictureHistory)
              ? priv.pictureHistory
              : Array.isArray(cachedLocal?.pictureHistory)
                ? cachedLocal.pictureHistory
                : [],
            savedHealthGuideIds: Array.isArray(priv.savedHealthGuideIds)
              ? priv.savedHealthGuideIds
              : Array.isArray(cachedLocal?.savedHealthGuideIds)
                ? cachedLocal.savedHealthGuideIds
                : [],
            enrolledCourseIds: Array.isArray(priv.enrolledCourseIds)
              ? priv.enrolledCourseIds
              : Array.isArray(cachedLocal?.enrolledCourseIds)
                ? cachedLocal.enrolledCourseIds
                : [],
            earnedCertificates: Array.isArray(priv.earnedCertificates)
              ? priv.earnedCertificates
              : Array.isArray(cachedLocal?.earnedCertificates)
                ? cachedLocal.earnedCertificates
                : [],
            notifications: Array.isArray(priv.notifications)
              ? priv.notifications
              : Array.isArray(cachedLocal?.notifications)
                ? cachedLocal.notifications
                : [],
            masteryHours:
              priv.masteryHours ||
              pubSnap.data()?.masteryHours ||
              cachedLocal?.masteryHours || {
                faith: 0,
                technology: 0,
                service: 0,
                health: 0,
                family: 0,
                community: 0,
                creativity: 0,
                home: 0,
              },
            leadershipHours:
              priv.leadershipHours ||
              cachedLocal?.leadershipHours || {
                faith: 0,
                technology: 0,
                service: 0,
                health: 0,
                family: 0,
                community: 0,
                creativity: 0,
                home: 0,
              },
          };
          _setUsers((prev) => [
            hydratedUser,
            ...prev.filter((u) => u.uid !== uid && !(isFounder && u.uid === 'admin-1')),
          ]);
          _setCurrentUid(uid);
        } else {
          const highestUinNum = usersRef.current.reduce((max, u) => {
            const parsedNum = Number(u.uin.replace(/^UIN-/i, ''));
            return Number.isFinite(parsedNum) ? Math.max(max, parsedNum) : max;
          }, 1);
          const nextUin = isFounder ? 'UIN-1' : `UIN-${Math.max(2, highestUinNum + 1)}`;
          const nowIso = new Date().toISOString();
          const initialCooldownTs = Timestamp.fromMillis(Date.now() + 30 * 86400 * 1000);
          hydratedUser = {
            uid,
            uin: nextUin,
            email: fbUser.email || '',
            displayName: safeName,
            avatarUrl: safePhoto,
            country: 'Saudi Arabia',
            city: 'Jeddah',
            district: 'Al-Marwah',
            nationality: 'Saudi Arabian',
            familyGroup: 'Community Member',
            bio: 'Verified Akrmna global member.',
            serviceProfile: 'General Services & Mastery Learner',
            resumeSummary: '',
            publicContact: (fbUser.email || '').slice(0, 200),
            socialLinks: [],
            roles: isFounder ? ['admin', 'member'] : ['member'],
            isEmergencyRespondent: false,
            isVerified: isFounder,
            isBlocked: false,
            isMock: false,
            balanceKaram: isFounder ? 100 : 0,
            lockedTrialKaram: isFounder ? 0 : 100,
            locationCooldownUntil: initialCooldownTs.toDate().toISOString(),
            monthlyIncomeKaram: 1000,
            monthlyObligationsKaram: 0,
            inactivityDaysThreshold: 365,
            wealthSuccessors: [],
            pictureHistory: [],
            savedHealthGuideIds: [],
            enrolledCourseIds: [],
            earnedCertificates: [],
            notifications: [
              {
                id: `welcome-${Date.now()}`,
                title: `Assigned ${nextUin}`,
                body: isFounder
                  ? 'Welcome to Akrmna — Founder UIN-1 Governance Console is active.'
                  : 'Welcome to Akrmna — Raise Potential. You received 100 Locked Trial Credits for platform fees (certificates, room ads, exports). Earn Spendable Karam via confirmed community service or P2P.',
                type: 'system',
                read: false,
                createdAt: nowIso,
              },
            ],
            masteryHours: { faith: 0, technology: 0, service: 0, health: 0, family: 0, community: 0, creativity: 0, home: 0 },
            leadershipHours: { faith: 0, technology: 0, service: 0, health: 0, family: 0, community: 0, creativity: 0, home: 0 },
            createdAt: nowIso,
          };

          await setDoc(pubRef, {
            uid,
            uin: hydratedUser.uin,
            displayName: hydratedUser.displayName,
            avatarUrl: hydratedUser.avatarUrl,
            country: hydratedUser.country,
            city: hydratedUser.city,
            district: hydratedUser.district,
            nationality: hydratedUser.nationality,
            familyGroup: hydratedUser.familyGroup,
            bio: hydratedUser.bio,
            serviceProfile: hydratedUser.serviceProfile,
            resumeSummary: hydratedUser.resumeSummary,
            publicContact: hydratedUser.publicContact,
            socialLinks: hydratedUser.socialLinks,
            roles: hydratedUser.roles,
            isEmergencyRespondent: false,
            isVerified: isFounder,
            isBlocked: false,
            isMock: false,
            masteryScore: 0,
            locationCooldownUntil: initialCooldownTs,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
          await setDoc(privRef, {
            uid,
            uin: hydratedUser.uin,
            email: hydratedUser.email.slice(0, 200),
            balanceKaram: hydratedUser.balanceKaram,
            lockedTrialKaram: hydratedUser.lockedTrialKaram ?? 0,
            monthlyIncomeKaram: hydratedUser.monthlyIncomeKaram,
            monthlyObligationsKaram: 0,
            inactivityDaysThreshold: 365,
            wealthSuccessors: [],
            pictureHistoryCount: 0,
            pictureHistory: [],
            savedHealthGuideIds: [],
            enrolledCourseIds: [],
            earnedCertificates: [],
            notifications: hydratedUser.notifications,
            masteryHours: hydratedUser.masteryHours,
            leadershipHours: hydratedUser.leadershipHours,
            updatedAt: nowIso,
          });

          _setUsers((prev) => [
            hydratedUser,
            ...prev.filter((u) => u.uid !== uid && !(isFounder && u.uid === 'admin-1')),
          ]);
          _setCurrentUid(uid);
        }

        // Load user's own outgoing & incoming ledger (or full admin data if primary admin)
        let incomingLedgerLoaded: LedgerTransaction[] = [];
        if (isFounder) {
          const [privConfigSnap, reportsSnap, ledgerSnap] = await Promise.all([
            getDoc(doc(db, 'platform_config', 'admin_private')).catch(() => null),
            getDocs(query(collection(db, 'reports'), limit(100))).catch(() => null),
            getDocs(query(collection(db, 'ledger'), limit(200))).catch(() => null),
          ]);
          const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
          if (privConfigSnap && privConfigSnap.exists()) {
            const p = privConfigSnap.data()?.payload as Partial<AdminConfig> | undefined;
            if (p) {
              _setAdminConfig((prev) => ({
                ...prev,
                ...p,
                delegates: stripMockNow && Array.isArray(p.delegates)
                  ? p.delegates.filter((d) => !d.isMock && d.uid !== 'user-2' && !d.email?.toLowerCase().includes('layla.alharbi@akrmna'))
                  : (p.delegates ?? prev.delegates),
                successorEmail:
                  stripMockNow &&
                  (p.successorEmail === 'layla.alharbi@akrmna.org' || p.successorEmail === 'layla.alharbi@akrmna.com')
                    ? ''
                    : (p.successorEmail ?? prev.successorEmail),
              }));
            }
          }
          if (reportsSnap && !reportsSnap.empty) {
            const loadedReports = reportsSnap.docs
              .map((d) => d.data() as AdminReport)
              .filter((r) => !(stripMockNow && (r.reporterUin === 'UIN-2' || SEED_RECORD_ID_SET.has(r.targetId))));
            _setReports((prev) => {
              const ids = new Set(loadedReports.map((r) => r.id));
              return [...loadedReports, ...prev.filter((r) => !ids.has(r.id))];
            });
          }
          // Load the single previous version backup (Admin-only)
          const backupSnap = await getDoc(doc(db, 'platform_config', 'previous_version_backup')).catch(() => null);
          if (backupSnap && backupSnap.exists()) {
            const bPayload = backupSnap.data()?.payload as PreviousVersionBackup | undefined;
            if (bPayload && bPayload.snapshot) {
              _setPreviousVersionBackup(bPayload);
            }
          }
          if (ledgerSnap && !ledgerSnap.empty) {
            const loadedLedger = ledgerSnap.docs
              .map((d) => d.data() as LedgerTransaction)
              .filter((t) => !(stripMockNow && isMockRecordEntry(t, SEED_LEDGER_ID_SET)));
            incomingLedgerLoaded = loadedLedger.filter((t) => t.toUid === uid && t.fromUid !== uid);
            _setLedger((prev) => {
              const ids = new Set(loadedLedger.map((t) => t.id));
              return [...loadedLedger, ...prev.filter((t) => !ids.has(t.id))];
            });
          }
        } else {
          const stripMockNow = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);
          const [outSnap, inSnap] = await Promise.all([
            getDocs(query(collection(db, 'ledger'), where('fromUid', '==', uid), limit(100))).catch(() => null),
            getDocs(query(collection(db, 'ledger'), where('toUid', '==', uid), limit(100))).catch(() => null),
          ]);
          const combined: LedgerTransaction[] = [];
          if (outSnap && !outSnap.empty) {
            combined.push(...outSnap.docs.map((d) => d.data() as LedgerTransaction));
          }
          if (inSnap && !inSnap.empty) {
            const inList = inSnap.docs.map((d) => d.data() as LedgerTransaction);
            incomingLedgerLoaded = inList;
            combined.push(...inList);
          }
          const filteredCombined = combined.filter((t) => !(stripMockNow && isMockRecordEntry(t, SEED_LEDGER_ID_SET)));
          if (filteredCombined.length > 0) {
            const seen = new Set<string>();
            const unique = filteredCombined.filter((t) => {
              if (seen.has(t.id)) return false;
              seen.add(t.id);
              return true;
            });
            _setLedger((prev) => {
              const ids = new Set(unique.map((t) => t.id));
              return [...unique, ...prev.filter((t) => !ids.has(t.id))];
            });
          }
        }

        // Load user's saved bookmarks
        try {
          const bmSnap = await getDoc(doc(db, 'platform_records', `bookmarks-${uid}`)).catch(() => null);
          if (bmSnap && bmSnap.exists()) {
            const items = (bmSnap.data()?.payload as { items?: PostBookmark[] } | undefined)?.items;
            if (Array.isArray(items)) _setBookmarks(items);
          } else {
            const rawLocal = localStorage.getItem(`akrmna_bookmarks_${uid}`);
            if (rawLocal) {
              const parsed = JSON.parse(rawLocal) as PostBookmark[];
              if (Array.isArray(parsed)) _setBookmarks(parsed);
            }
          }
        } catch {
          // ignore bookmark load errors
        }

        // Load P2P, Engineering, Recognition logs, QA Contributions, QA Subject Applications, and existing karam_claims to atomically reconcile pending server-verified payouts
        const [p2pSnap, engSnap, recSnap, myClaimsSnap, myQaContribSnap, myQaSubjectAppsSnap] = await Promise.all([
          getDocs(query(collection(db, 'platform_records'), where('domain', '==', 'p2p_exchange'), limit(150))).catch(() => null),
          getDocs(query(collection(db, 'platform_records'), where('domain', '==', 'engineering_order'), limit(150))).catch(() => null),
          getDocs(query(collection(db, 'platform_records'), where('domain', '==', 'recognition_record'), limit(200))).catch(() => null),
          getDocs(query(collection(db, 'karam_claims'), where('claimantUid', '==', uid), limit(200))).catch(() => null),
          getDocs(query(collection(db, 'qa_contributions'), where('contributorUid', '==', uid), limit(150))).catch(() => null),
          getDocs(query(collection(db, 'qa_subject_applications'), where('applicantUid', '==', uid), limit(150))).catch(() => null),
        ]);

        const claimedIds = new Set<string>(
          myClaimsSnap && !myClaimsSnap.empty ? myClaimsSnap.docs.map((d) => d.id) : []
        );
        const stripMockOnOrders = isMockDataDisabledLocally() || Boolean(adminConfigRef.current.mockDataDisabled);

        const loadedP2P = p2pSnap && !p2pSnap.empty
          ? p2pSnap.docs
              .map((d) => d.data()?.payload as P2PExchangeOrder | undefined)
              .filter((x): x is P2PExchangeOrder => Boolean(x) && !(stripMockOnOrders && isMockRecordEntry(x!)))
          : [];
        if (loadedP2P.length > 0) {
          _setP2pOrders((prev) => {
            const ids = new Set(loadedP2P.map((x) => x.id));
            return [...loadedP2P, ...prev.filter((x) => !ids.has(x.id))];
          });
        }

        const loadedEng = engSnap && !engSnap.empty
          ? engSnap.docs
              .map((d) => d.data()?.payload as EngineeringOrder | undefined)
              .filter((x): x is EngineeringOrder => Boolean(x) && !(stripMockOnOrders && isMockRecordEntry(x!)))
          : [];
        if (loadedEng.length > 0) {
          _setEngineeringOrders((prev) => {
            const ids = new Set(loadedEng.map((x) => x.id));
            return [...loadedEng, ...prev.filter((x) => !ids.has(x.id))];
          });
        }

        const loadedMyQaContribs = myQaContribSnap && !myQaContribSnap.empty
          ? myQaContribSnap.docs
              .map((d) => d.data() as QaResearchContribution)
              .filter((x) => !(stripMockOnOrders && x.isMock))
          : [];
        if (loadedMyQaContribs.length > 0) {
          _setQaContributions((prev) => {
            const ids = new Set(loadedMyQaContribs.map((x) => x.id));
            return [...loadedMyQaContribs, ...prev.filter((x) => !ids.has(x.id))];
          });
        }

        const loadedMySubjectApps = myQaSubjectAppsSnap && !myQaSubjectAppsSnap.empty
          ? myQaSubjectAppsSnap.docs
              .map((d) => d.data() as QaSubjectApplication)
              .filter((x) => !(stripMockOnOrders && x.isMock))
          : [];
        if (loadedMySubjectApps.length > 0) {
          _setQaSubjectApplications((prev) => {
            const ids = new Set(loadedMySubjectApps.map((x) => x.id));
            return [...loadedMySubjectApps, ...prev.filter((x) => !ids.has(x.id))];
          });
        }

        const loadedRecs = recSnap && !recSnap.empty
          ? recSnap.docs
              .map((d) => {
                const p = d.data()?.payload as (RecognitionRecord & { claimableAfterTs?: unknown }) | undefined;
                if (!p) return null;
                return {
                  ...p,
                  claimableAfter: toIsoDate(p.claimableAfterTs) || p.claimableAfter,
                } as RecognitionRecord;
              })
              .filter((x): x is RecognitionRecord => Boolean(x) && !(stripMockOnOrders && isMockRecordEntry(x!)))
          : [];
        if (loadedRecs.length > 0) {
          _setRecognitions((prev) => {
            const ids = new Set(loadedRecs.map((x) => x.id));
            return [...loadedRecs, ...prev.filter((x) => !ids.has(x.id))];
          });
        }

        // Atomic transaction claim queue (1 transaction = live users_private balance read + karam_claims receipt + single-flag dot patch)
        interface PendingClaimJob {
          claimId: string;
          sourceType: 'recognition' | 'ledger_transfer' | 'p2p_release' | 'p2p_refund' | 'engineering_release' | 'forces_reward' | 'qa_contribution_reward' | 'qa_subject_reward';
          sourceId: string;
          amountKaram: number;
          recordPatch?: { domain: 'p2p_exchange' | 'engineering_order' | 'recognition_record' | 'peace_task'; flagField: string; updatedPayload: unknown };
          qaContributionId?: string;
          qaSubjectAppId?: string;
          assignedSubjectId?: string;
        }
        const pendingJobs: PendingClaimJob[] = [];

        for (const ord of loadedP2P) {
          if ((ord.status === 'Completed' || ord.status === 'SettledReleaseBuyer') && ord.buyerUid === uid && !ord.buyerPrivCredited) {
            const cid = `claim_p2prel_${ord.id}_${uid}`;
            if (!claimedIds.has(cid)) {
              pendingJobs.push({
                claimId: cid,
                sourceType: 'p2p_release',
                sourceId: ord.id,
                amountKaram: ord.karamAmount,
                recordPatch: { domain: 'p2p_exchange', flagField: 'buyerPrivCredited', updatedPayload: { ...ord, buyerPrivCredited: true } },
              });
            }
          } else if (ord.status === 'SettledRefundSeller' && ord.sellerUid === uid && !ord.sellerPrivRefunded) {
            const cid = `claim_p2pref_${ord.id}_${uid}`;
            if (!claimedIds.has(cid)) {
              pendingJobs.push({
                claimId: cid,
                sourceType: 'p2p_refund',
                sourceId: ord.id,
                amountKaram: ord.karamAmount,
                recordPatch: { domain: 'p2p_exchange', flagField: 'sellerPrivRefunded', updatedPayload: { ...ord, sellerPrivRefunded: true } },
              });
            }
          }
        }

        for (const ord of loadedEng) {
          if (ord.status === 'FulfillmentConfirmed' && ord.engineerUid === uid && !ord.engineerPrivCredited) {
            const cid = `claim_eng_${ord.id}_${uid}`;
            if (!claimedIds.has(cid)) {
              pendingJobs.push({
                claimId: cid,
                sourceType: 'engineering_release',
                sourceId: ord.id,
                amountKaram: ord.priceKaram,
                recordPatch: { domain: 'engineering_order', flagField: 'engineerPrivCredited', updatedPayload: { ...ord, engineerPrivCredited: true } },
              });
            }
          }
        }

        for (const tx of incomingLedgerLoaded) {
          if (
            tx.toUid === uid &&
            tx.fromUid !== uid &&
            tx.amountKaram > 0 &&
            !tx.isMock &&
            CLAIMABLE_LEDGER_TYPES.has(tx.type)
          ) {
            const cid = `claim_ledger_${tx.id}_${uid}`;
            if (!claimedIds.has(cid)) {
              pendingJobs.push({
                claimId: cid,
                sourceType: 'ledger_transfer',
                sourceId: tx.id,
                amountKaram: tx.amountKaram,
              });
            }
          }
        }

        const nowMs = Date.now();
        const recPoolMap = new Map<string, RecognitionRecord>();
        recognitionsRef.current.forEach((r) => recPoolMap.set(r.id, r));
        loadedRecs.forEach((r) => recPoolMap.set(r.id, r));
        for (const rec of recPoolMap.values()) {
          if (
            !rec.isMock &&
            rec.toUid === uid &&
            rec.confirmationStatus === 'Authenticated' &&
            !rec.recipientCredited &&
            rec.karamGenerated > 0
          ) {
            const cid = `claim_recognition_${rec.id}_${uid}`;
            if (!claimedIds.has(cid)) {
              pendingJobs.push({
                claimId: cid,
                sourceType: 'recognition',
                sourceId: rec.id,
                amountKaram: rec.karamGenerated,
                recordPatch: { domain: 'recognition_record', flagField: 'recipientCredited', updatedPayload: { ...rec, recipientCredited: true } },
              });
            }
          }
        }

        for (const task of peaceTasksRef.current) {
          if (
            !task.isMock &&
            task.status === 'Rewarded' &&
            task.assigneeUid === uid &&
            task.leaderUid !== uid &&
            !task.assigneePrivCredited &&
            typeof task.rewardKaram === 'number' &&
            task.rewardKaram > 0
          ) {
            const cid = `claim_force_${task.id}_${uid}`;
            if (!claimedIds.has(cid)) {
              pendingJobs.push({
                claimId: cid,
                sourceType: 'forces_reward',
                sourceId: task.id,
                amountKaram: task.rewardKaram,
                recordPatch: { domain: 'peace_task', flagField: 'assigneePrivCredited', updatedPayload: { ...task, assigneePrivCredited: true } },
              });
            }
          }
        }

        for (const contrib of loadedMyQaContribs) {
          if (
            !contrib.isMock &&
            contrib.status === 'Approved' &&
            contrib.contributorUid === uid &&
            !contrib.rewardClaimed &&
            contrib.rewardKaram > 0
          ) {
            const cid = `claim_qacontrib_${contrib.id}_${uid}`;
            if (!claimedIds.has(cid)) {
              pendingJobs.push({
                claimId: cid,
                sourceType: 'qa_contribution_reward',
                sourceId: contrib.id,
                amountKaram: contrib.rewardKaram,
                qaContributionId: contrib.id,
              });
            }
          }
        }

        for (const app of loadedMySubjectApps) {
          if (
            !app.isMock &&
            (app.status === 'Approved' || app.status === 'Withdrawn') &&
            app.applicantUid === uid &&
            !app.rewardClaimed &&
            app.awardedKaram > 0
          ) {
            const cid = `claim_qasubj_${app.id}_${uid}`;
            if (!claimedIds.has(cid)) {
              pendingJobs.push({
                claimId: cid,
                sourceType: 'qa_subject_reward',
                sourceId: app.id,
                amountKaram: app.awardedKaram,
                qaSubjectAppId: app.id,
                assignedSubjectId: app.assignedSubjectId,
              });
            }
          }
        }

        let runningBal = hydratedUser.balanceKaram;
        const userEmailSafe = (fbUser.email || hydratedUser.email || '').slice(0, 200);
        for (const job of pendingJobs) {
          try {
            const nowIso = new Date().toISOString();
            const committedBal = await runTransaction(db, async (trx) => {
              const privRef = doc(db, 'users_private', uid);
              const privSnap = await trx.get(privRef);
              if (!privSnap.exists()) return null;
              const privData = privSnap.data() as { balanceKaram?: number; uin?: string; email?: string };
              const liveBal = typeof privData.balanceKaram === 'number' ? privData.balanceKaram : 0;
              const nextBal = Number((liveBal + job.amountKaram).toFixed(2));
              if (job.recordPatch) {
                const recSnapTx = await trx.get(doc(db, 'platform_records', job.sourceId));
                if (!recSnapTx.exists()) return null;
                const livePayload = recSnapTx.data()?.payload as Record<string, unknown> | undefined;
                if (livePayload && livePayload[job.recordPatch.flagField] === true) {
                  return null;
                }
              }
              trx.set(doc(db, 'karam_claims', job.claimId), {
                id: job.claimId,
                claimantUid: uid,
                sourceType: job.sourceType,
                sourceId: job.sourceId,
                amountKaram: job.amountKaram,
                createdAt: nowIso,
              });
              trx.set(
                privRef,
                {
                  uid,
                  uin: privData.uin || hydratedUser.uin,
                  email: (privData.email || userEmailSafe).slice(0, 200),
                  balanceKaram: nextBal,
                  lastCreditClaimId: job.claimId,
                  updatedAt: nowIso,
                },
                { merge: true }
              );
              if (job.recordPatch) {
                trx.update(doc(db, 'platform_records', job.sourceId), {
                  [`payload.${job.recordPatch.flagField}`]: true,
                  updatedAt: nowIso,
                });
              }
              if (job.qaContributionId) {
                trx.update(doc(db, 'qa_contributions', job.qaContributionId), {
                  rewardClaimed: true,
                  rewardClaimedAt: nowIso,
                  updatedAt: nowIso,
                });
              }
              if (job.qaSubjectAppId) {
                trx.update(doc(db, 'qa_subject_applications', job.qaSubjectAppId), {
                  rewardClaimed: true,
                  rewardClaimedAt: nowIso,
                  updatedAt: nowIso,
                });
                if (job.assignedSubjectId) {
                  trx.update(doc(db, 'qa_test_subjects', job.assignedSubjectId), {
                    rewardClaimed: true,
                  });
                }
              }
              return nextBal;
            });
            if (committedBal === null) continue;
            runningBal = committedBal;
            claimedIds.add(job.claimId);

            if (job.recordPatch?.domain === 'p2p_exchange') {
              const pOrd = job.recordPatch.updatedPayload as P2PExchangeOrder;
              _setP2pOrders((prev) => prev.map((o) => (o.id === pOrd.id ? pOrd : o)));
            } else if (job.recordPatch?.domain === 'engineering_order') {
              const eOrd = job.recordPatch.updatedPayload as EngineeringOrder;
              _setEngineeringOrders((prev) => prev.map((o) => (o.id === eOrd.id ? eOrd : o)));
            } else if (job.recordPatch?.domain === 'recognition_record') {
              const rUpd = job.recordPatch.updatedPayload as RecognitionRecord;
              autoClaimedRecIdsRef.current.add(rUpd.id);
              _setRecognitions((prev) => prev.map((r) => (r.id === rUpd.id ? rUpd : r)));
            } else if (job.recordPatch?.domain === 'peace_task') {
              const tUpd = job.recordPatch.updatedPayload as PeaceForceTask;
              _setPeaceTasks((prev) => prev.map((t) => (t.id === tUpd.id ? tUpd : t)));
            } else if (job.qaContributionId) {
              const qId = job.qaContributionId;
              _setQaContributions((prev) =>
                prev.map((c) => (c.id === qId ? { ...c, rewardClaimed: true, rewardClaimedAt: nowIso, updatedAt: nowIso } : c))
              );
            } else if (job.qaSubjectAppId) {
              const appId = job.qaSubjectAppId;
              const subjId = job.assignedSubjectId;
              _setQaSubjectApplications((prev) =>
                prev.map((a) => (a.id === appId ? { ...a, rewardClaimed: true, rewardClaimedAt: nowIso, updatedAt: nowIso } : a))
              );
              if (subjId) {
                _setQaSubjects((prev) => prev.map((s) => (s.id === subjId ? { ...s, rewardClaimed: true } : s)));
              }
            }
          } catch (claimErr) {
            console.warn('Auto-claim skipped:', job.claimId, claimErr);
          }
        }
        if (runningBal !== hydratedUser.balanceKaram) {
          usersRef.current = usersRef.current.map((u) => (u.uid === uid ? { ...u, balanceKaram: runningBal } : u));
          _setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, balanceKaram: runningBal } : u)));
        }

        // Load signed-in user's personalized schedule from Firestore or local cache
        const schedSnap = await getDoc(doc(db, 'platform_records', `schedule-${uid}`)).catch(() => null);
        let appliedSched = false;
        if (schedSnap && schedSnap.exists()) {
          const sp = schedSnap.data()?.payload as
            | { schedule?: DaySchedule[]; scheduleMeta?: Partial<ScheduleMeta>; scheduleVersionCount?: number }
            | undefined;
          if (sp && Array.isArray(sp.schedule) && sp.schedule.length > 0) {
            _setSchedule(sp.schedule);
            if (sp.scheduleMeta) _setScheduleMeta((prev) => ({ ...prev, ...sp.scheduleMeta }));
            if (typeof sp.scheduleVersionCount === 'number') _setScheduleVersionCount(sp.scheduleVersionCount);
            appliedSched = true;
          }
        }
        if (!appliedSched) {
          try {
            const rawLocalSched = localStorage.getItem(`akrmna_user_schedule_v2_${uid}`);
            if (rawLocalSched) {
              const parsedLocal = JSON.parse(rawLocalSched) as {
                schedule?: DaySchedule[];
                scheduleMeta?: Partial<ScheduleMeta>;
                scheduleVersionCount?: number;
              };
              if (Array.isArray(parsedLocal.schedule) && parsedLocal.schedule.length > 0) {
                _setSchedule(parsedLocal.schedule);
                if (parsedLocal.scheduleMeta) _setScheduleMeta((prev) => ({ ...prev, ...parsedLocal.scheduleMeta }));
                if (typeof parsedLocal.scheduleVersionCount === 'number') {
                  _setScheduleVersionCount(parsedLocal.scheduleVersionCount);
                }
              }
            }
          } catch {
            // ignore storage errors
          }
        }
      } catch (err) {
        console.error('Auth profile hydration issue:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const currentUser =
    isSignedIn && firebaseUser
      ? users.find((u) => u.uid === currentUid) || GUEST_USER
      : GUEST_USER;

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthPromptReason(null);
      showToast('Signed in with Google account.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Google sign-in canceled.', 'error');
    }
  }, [showToast]);

  const logoutUser = useCallback(async () => {
    await signOut(auth);
    _setCurrentUid('guest');
    _setActiveSection((prev) => (prev === 'admin' ? 'map' : prev));
    showToast('Signed out to Guest View-Only mode.', 'info');
  }, [showToast]);

  const updateCurrentUser = useCallback(
    async (patch: Partial<AkrmnaUser>) => {
      if (!requireAuth('update your profile')) return;
      const fb = firebaseUserRef.current!;
      const latest = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const isFounder = fb.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL;

      const sanitizedPatch: Partial<AkrmnaUser> = { ...patch };
      delete sanitizedPatch.uid;
      delete sanitizedPatch.uin;
      if (!isFounder) {
        delete sanitizedPatch.balanceKaram;
        delete sanitizedPatch.lockedTrialKaram;
        delete sanitizedPatch.lastCreditClaimId;
        delete sanitizedPatch.isVerified;
        delete sanitizedPatch.isBlocked;
        delete sanitizedPatch.frozenUntil;
        delete sanitizedPatch.subscriptionUntil;
        delete sanitizedPatch.locationCooldownUntil;
      }

      const locationChanged =
        (sanitizedPatch.country !== undefined && sanitizedPatch.country !== latest.country) ||
        (sanitizedPatch.city !== undefined && sanitizedPatch.city !== latest.city) ||
        (sanitizedPatch.district !== undefined && sanitizedPatch.district !== latest.district) ||
        (sanitizedPatch.familyGroup !== undefined && sanitizedPatch.familyGroup !== latest.familyGroup);

      if (locationChanged && !isFounder && latest.locationCooldownUntil) {
        const unlockAtMs = new Date(latest.locationCooldownUntil).getTime();
        if (Number.isFinite(unlockAtMs) && Date.now() < unlockAtMs) {
          showToast(
            `30-Day Residency Cooldown: You cannot change Country/City/District/Family until ${new Date(unlockAtMs).toLocaleDateString()}.`,
            'error'
          );
          sanitizedPatch.country = latest.country;
          sanitizedPatch.city = latest.city;
          sanitizedPatch.district = latest.district;
          sanitizedPatch.familyGroup = latest.familyGroup;
        }
      }

      const nextLocationChanged =
        (sanitizedPatch.country !== undefined && sanitizedPatch.country !== latest.country) ||
        (sanitizedPatch.city !== undefined && sanitizedPatch.city !== latest.city) ||
        (sanitizedPatch.district !== undefined && sanitizedPatch.district !== latest.district) ||
        (sanitizedPatch.familyGroup !== undefined && sanitizedPatch.familyGroup !== latest.familyGroup);

      const newCooldownTs =
        nextLocationChanged && !isFounder ? Timestamp.fromMillis(Date.now() + 30 * 86400 * 1000) : undefined;

      const allowedSelfRoles = ['member', 'developer', 'engineer', 'logistics', 'mentor', 'educator'];
      if (latest.roles.includes('doctor')) {
        allowedSelfRoles.push('doctor');
      }
      const nextRolesRaw = sanitizedPatch.roles ?? latest.roles;
      const safeRoles = isFounder
        ? Array.from(new Set(['admin', 'member', ...(nextRolesRaw || [])])).slice(0, 10)
        : (nextRolesRaw || ['member']).filter((r) => allowedSelfRoles.includes(r)).slice(0, 10);
      if (safeRoles.length === 0) safeRoles.push('member');

      const nextUser: AkrmnaUser = {
        ...latest,
        ...sanitizedPatch,
        roles: safeRoles,
        ...(newCooldownTs ? { locationCooldownUntil: newCooldownTs.toDate().toISOString() } : {}),
      };

      usersRef.current = usersRef.current.map((u) => (u.uid === fb.uid ? nextUser : u));
      _setUsers((prev) => prev.map((u) => (u.uid === fb.uid ? nextUser : u)));

      try {
        localStorage.setItem(`akrmna_user_cache_${fb.uid}`, JSON.stringify(nextUser));
      } catch {
        // ignore storage quota
      }

      try {
        const nowIso = new Date().toISOString();
        const safeUin = /^UIN-[0-9]+$/.test(nextUser.uin) ? nextUser.uin : isFounder ? 'UIN-1' : 'UIN-2';
        const nextResume = sanitizeResumeForFirestore(nextUser.resume);
        const masteryTotal = Object.values(nextUser.masteryHours || {}).reduce((s, v) => s + Number(v || 0), 0);

        const pubPayload: Record<string, unknown> = {
          uid: fb.uid,
          uin: safeUin,
          displayName: (nextUser.displayName || 'Akrmna Member').slice(0, 120),
          avatarUrl: (nextUser.avatarUrl || ASSETS.certificateSeal).slice(0, 1024),
          country: (nextUser.country || 'Saudi Arabia').slice(0, 80),
          city: (nextUser.city || 'Jeddah').slice(0, 80),
          district: (nextUser.district || 'Al-Marwah').slice(0, 80),
          nationality: (nextUser.nationality || 'Saudi Arabian').slice(0, 80),
          familyGroup: (nextUser.familyGroup || 'Community Member').slice(0, 120),
          bio: (nextUser.bio || '').slice(0, 2000),
          serviceProfile: (nextUser.serviceProfile || '').slice(0, 1000),
          resumeSummary: (nextUser.resumeSummary || '').slice(0, 4000),
          ...(nextResume ? { resume: nextResume } : {}),
          publicContact: (nextUser.publicContact || '').slice(0, 200),
          socialLinks: (nextUser.socialLinks || []).slice(0, 10),
          ...(nextUser.introVideoUrl ? { introVideoUrl: nextUser.introVideoUrl.slice(0, 1024) } : {}),
          roles: safeRoles,
          isEmergencyRespondent: Boolean(nextUser.isEmergencyRespondent),
          masteryScore: Number(masteryTotal.toFixed(2)),
          ...(newCooldownTs ? { locationCooldownUntil: newCooldownTs } : {}),
          updatedAt: nowIso,
        };

        await setDoc(doc(db, 'users_public', fb.uid), pubPayload, { merge: true });

        const privPayload: Record<string, unknown> = {
          uid: fb.uid,
          uin: safeUin,
          email: (fb.email || nextUser.email || '').slice(0, 200),
          monthlyIncomeKaram: Number(nextUser.monthlyIncomeKaram ?? 1000),
          monthlyObligationsKaram: Number(nextUser.monthlyObligationsKaram ?? 0),
          inactivityDaysThreshold: Number(nextUser.inactivityDaysThreshold ?? 365),
          wealthSuccessors: (nextUser.wealthSuccessors || []).slice(0, 20),
          pictureHistoryCount: (nextUser.pictureHistory || []).length,
          pictureHistory: (nextUser.pictureHistory || []).slice(0, 20),
          savedHealthGuideIds: (nextUser.savedHealthGuideIds || []).slice(0, 100),
          enrolledCourseIds: (nextUser.enrolledCourseIds || []).slice(0, 100),
          earnedCertificates: (nextUser.earnedCertificates || []).slice(0, 100),
          notifications: (nextUser.notifications || []).slice(0, 100),
          masteryHours: nextUser.masteryHours || {
            faith: 0,
            technology: 0,
            service: 0,
            health: 0,
            family: 0,
            community: 0,
            creativity: 0,
            home: 0,
          },
          leadershipHours: nextUser.leadershipHours || {
            faith: 0,
            technology: 0,
            service: 0,
            health: 0,
            family: 0,
            community: 0,
            creativity: 0,
            home: 0,
          },
          updatedAt: nowIso,
        };

        await setDoc(doc(db, 'users_private', fb.uid), privPayload, { merge: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users_public/${fb.uid}`);
      }
    },
    [currentUser, requireAuth, showToast]
  );

  const saveLiveVerificationPhoto = useCallback(
    async (dataUrl: string, thumbUrl?: string): Promise<boolean> => {
      const fb = firebaseUserRef.current;
      if (!fb || !fb.emailVerified) {
        setAuthPromptReason('complete live picture verification');
        return false;
      }
      if (!dataUrl || !dataUrl.startsWith('data:image/')) {
        showToast('Please capture a real live photo using your camera.', 'error');
        return false;
      }
      const latest = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const newEntry = {
        id: `pic-${Date.now()}`,
        imageUrl: dataUrl,
        capturedAt: new Date().toISOString(),
        note: `Live Camera Verification #${(latest.pictureHistory || []).length + 1}`,
      };
      const nextHistory = [newEntry, ...(latest.pictureHistory || [])].slice(0, 20);
      const nextAvatar =
        thumbUrl && thumbUrl.startsWith('data:image/') && thumbUrl.length <= 980
          ? thumbUrl
          : latest.avatarUrl;

      const nextUser: AkrmnaUser = {
        ...latest,
        avatarUrl: nextAvatar,
        pictureHistory: nextHistory,
      };

      usersRef.current = usersRef.current.map((u) => (u.uid === fb.uid ? nextUser : u));
      _setUsers((prev) => prev.map((u) => (u.uid === fb.uid ? nextUser : u)));
      setLivePicturePromptOpen(false);

      try {
        localStorage.setItem(`akrmna_user_cache_${fb.uid}`, JSON.stringify(nextUser));
      } catch {
        // ignore storage quota
      }

      try {
        const nowIso = new Date().toISOString();
        const isFounder = fb.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL;
        const safeUin = /^UIN-[0-9]+$/.test(nextUser.uin) ? nextUser.uin : isFounder ? 'UIN-1' : 'UIN-2';
        await Promise.all([
          setDoc(
            doc(db, 'users_private', fb.uid),
            {
              uid: fb.uid,
              uin: safeUin,
              email: (fb.email || nextUser.email || '').slice(0, 200),
              balanceKaram: Math.max(0, Number(nextUser.balanceKaram || 0)),
              pictureHistoryCount: nextHistory.length,
              pictureHistory: nextHistory,
              updatedAt: nowIso,
            },
            { merge: true }
          ),
          setDoc(
            doc(db, 'users_public', fb.uid),
            {
              uid: fb.uid,
              uin: safeUin,
              displayName: (nextUser.displayName || 'Akrmna Member').slice(0, 120),
              avatarUrl: (nextAvatar || ASSETS.certificateSeal).slice(0, 1024),
              country: (nextUser.country || 'Saudi Arabia').slice(0, 80),
              city: (nextUser.city || 'Jeddah').slice(0, 80),
              district: (nextUser.district || 'Al-Marwah').slice(0, 80),
              nationality: (nextUser.nationality || 'Saudi Arabian').slice(0, 80),
              updatedAt: nowIso,
            },
            { merge: true }
          ),
        ]);
        showToast('Live verification picture saved! Akrmna & Akrmna Bank are now unlocked.', 'success');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users_private/${fb.uid}`);
        showToast('Could not save your live picture. Please try again.', 'error');
        return false;
      }
    },
    [currentUser, showToast]
  );

  const addOrUpdateMapPin = useCallback(
    async (pin: MapPin) => {
      if (!requireAuth('pin or update items on the map')) return;
      _setMapPins((prev) => {
        const exists = prev.some((p) => p.id === pin.id);
        return exists ? prev.map((p) => (p.id === pin.id ? pin : p)) : [pin, ...prev];
      });
      const fb = firebaseUserRef.current;
      if (fb) {
        try {
          const cleanMedia = sanitizePinMedia(pin.media);
          const payload: Record<string, unknown> = {
            id: pin.id,
            ownerUid: pin.ownerUid,
            ownerUin: pin.ownerUin.slice(0, 32),
            ownerName: pin.ownerName.slice(0, 120),
            kind: pin.kind,
            category: pin.category.slice(0, 100),
            title: pin.title.slice(0, 180),
            description: pin.description.slice(0, 2000),
            lat: pin.lat,
            lng: pin.lng,
            scope: pin.scope,
            country: pin.country.slice(0, 80),
            city: pin.city.slice(0, 80),
            district: pin.district.slice(0, 80),
            priceKaram: pin.priceKaram ?? 0,
            expiresAt: pin.expiresAt,
            isMock: Boolean(pin.isMock),
            createdAt: pin.createdAt,
          };
          if (pin.ownerAvatar && pin.ownerAvatar.length <= 1024) {
            payload.ownerAvatar = pin.ownerAvatar;
          }
          if (pin.linkedEntityId && pin.linkedEntityId.length <= 128) {
            payload.linkedEntityId = pin.linkedEntityId;
          }
          if (pin.payload) {
            payload.payload = stripUndefinedDeep(pin.payload);
          }
          if (cleanMedia) {
            payload.media = cleanMedia;
          }
          if (pin.emergencyStatus) {
            payload.emergencyStatus = pin.emergencyStatus;
          }
          if (pin.emergencyTarget) {
            payload.emergencyTarget = pin.emergencyTarget;
          }
          if (pin.respondedByUid) {
            payload.respondedByUid = pin.respondedByUid;
          }
          if (pin.respondedByUin) {
            payload.respondedByUin = pin.respondedByUin.slice(0, 32);
          }
          if (pin.respondedByName) {
            payload.respondedByName = pin.respondedByName.slice(0, 120);
          }
          if (pin.respondedByRole) {
            payload.respondedByRole = pin.respondedByRole.slice(0, 120);
          }
          if (pin.respondedAt) {
            payload.respondedAt = pin.respondedAt.slice(0, 64);
          }
          await setDoc(doc(db, 'map_pins', pin.id), payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `map_pins/${pin.id}`);
        }
      }
    },
    [requireAuth]
  );

  const mapPinsRef = useRef<MapPin[]>(mapPins);
  mapPinsRef.current = mapPins;
  const activeSosPinIdRef = useRef<string | null>(activeSosPinId);
  activeSosPinIdRef.current = activeSosPinId;
  const sosInFlightRef = useRef<boolean>(false);

  const resolveCurrentCoords = (): Promise<{ lat: number; lng: number; gpsLocked: boolean }> =>
    new Promise((resolve) => {
      const fallback = { lat: 21.5433, lng: 39.1728, gpsLocked: false };
      if (!navigator.geolocation) {
        resolve(fallback);
        return;
      }
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(fallback);
        }
      }, 6500);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          resolve({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            gpsLocked: true,
          });
        },
        () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          resolve(fallback);
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 }
      );
    });

  const triggerEmergencySos = useCallback(
    async (options?: { targetType?: 'self' | 'other'; note?: string; forceRelocate?: boolean }): Promise<MapPin | null> => {
      setEmergencyOpen(true);
      if (!requireAuth('lock your live GPS location and post an Emergency SOS pin on the map')) {
        return null;
      }
      if (sosInFlightRef.current) return null;

      const existingActive = activeSosPinIdRef.current
        ? mapPinsRef.current.find(
            (p) => p.id === activeSosPinIdRef.current && p.kind === 'emergency' && p.emergencyStatus !== 'responded'
          )
        : undefined;

      if (existingActive && !options?.forceRelocate) {
        setSosFocusCoords({ lat: existingActive.lat, lng: existingActive.lng, nonce: Date.now() });
        return existingActive;
      }

      sosInFlightRef.current = true;
      setSosLocating(true);
      try {
        const { lat, lng, gpsLocked } = await resolveCurrentCoords();
        const fb = firebaseUserRef.current;
        if (!fb || !fb.emailVerified) return null;
        const activeMember = usersRef.current.find((u) => u.uid === fb.uid);
        const senderUid = fb.uid;
        const senderUin = activeMember?.uin || 'UIN-MEMBER';
        const senderName = activeMember?.displayName || fb.displayName || 'Akrmna Member';
        const senderAvatar = activeMember?.avatarUrl || ASSETS.certificateSeal;
        const senderCountry = activeMember?.country || 'Saudi Arabia';
        const senderCity = activeMember?.city || 'Jeddah';
        const senderDistrict = activeMember?.district || 'Al-Marwah';

        const target = options?.targetType || existingActive?.emergencyTarget || 'self';
        const noteText = options?.note?.trim();
        const nowIso = new Date().toISOString();
        const pinId = existingActive?.id || `pin-sos-${Date.now()}`;
        const newsId = existingActive?.linkedEntityId || `news-sos-${Date.now()}`;
        const mapsLink = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
        const desc =
          noteText ||
          existingActive?.description ||
          `URGENT SOS (${target === 'self' ? 'For Myself' : 'For Someone Else'}) from ${senderName} (${senderUin}) in ${senderDistrict}, ${senderCity}. Locked coordinates: ${lat}, ${lng}.`;

        const sosPin: MapPin = {
          id: pinId,
          ownerUid: senderUid,
          ownerUin: senderUin,
          ownerName: senderName,
          ownerAvatar: senderAvatar,
          kind: 'emergency',
          category: 'Safety',
          title: `EMERGENCY SOS (${target === 'self' ? 'Self' : 'Other'}): ${senderName} (${senderUin})`,
          description: desc,
          lat,
          lng,
          scope: 'District',
          country: senderCountry,
          city: senderCity,
          district: senderDistrict,
          priceKaram: 0,
          media: {
            text: desc,
            linkUrl: mapsLink,
          },
          editLog: existingActive?.editLog || [],
          linkedEntityId: newsId,
          emergencyStatus: 'active',
          emergencyTarget: target,
          expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
          createdAt: existingActive?.createdAt || nowIso,
          isMock: false,
        };

        await addOrUpdateMapPin(sosPin);
        setActiveSosPinId(pinId);
        setSosFocusCoords({ lat, lng, nonce: Date.now() });
        _setActiveSection('map');

        let createdNewsEntry: NewsPost | null = null;
        _setNewsPosts((prev) => {
          const exists = prev.some((n) => n.id === newsId);
          if (exists) {
            return prev.map((n) => {
              if (n.id !== newsId) return n;
              createdNewsEntry = {
                ...n,
                title: sosPin.title,
                text: desc,
                lat,
                lng,
                emergencyStatus: 'active',
                media: { linkUrl: mapsLink },
              };
              return createdNewsEntry;
            });
          }
          createdNewsEntry = {
            id: newsId,
            ownerUid: senderUid,
            ownerUin: senderUin,
            ownerName: senderName,
            ownerAvatar: senderAvatar,
            title: sosPin.title,
            text: desc,
            category: 'Safety',
            scope: 'District',
            country: senderCountry,
            city: senderCity,
            district: senderDistrict,
            lat,
            lng,
            isEmergency: true,
            emergencyStatus: 'active',
            emergencyResponseLogs: [],
            media: { linkUrl: mapsLink },
            editLog: [],
            votesFor: [senderUid],
            votesAgainst: [],
            comments: [],
            pinId,
            createdAt: nowIso,
            isMock: false,
          };
          return [createdNewsEntry, ...prev];
        });

        if (createdNewsEntry) {
          const entryToSync: NewsPost = createdNewsEntry;
          await setDoc(doc(db, 'platform_records', entryToSync.id), {
            id: entryToSync.id,
            domain: 'news_post',
            ownerUid: senderUid,
            title: entryToSync.title.slice(0, 240),
            payload: entryToSync,
            isMock: false,
            updatedAt: nowIso,
          }).catch(() => {});
        }

        showToast(
          gpsLocked
            ? 'Emergency SOS locked via GPS & pinned on the map until someone responds.'
            : 'Emergency SOS pinned on the map using district coordinates until someone responds.',
          'success'
        );
        return sosPin;
      } finally {
        sosInFlightRef.current = false;
        setSosLocating(false);
      }
    },
    [addOrUpdateMapPin, requireAuth, showToast]
  );

  const updateActiveSosDetails = useCallback(
    async (targetType: 'self' | 'other', note: string) => {
      if (!requireAuth('update active Emergency SOS details')) return;
      const currentPinId = activeSosPinIdRef.current;
      if (!currentPinId) {
        await triggerEmergencySos({ targetType, note, forceRelocate: true });
        return;
      }
      const existingPin = mapPinsRef.current.find((p) => p.id === currentPinId);
      if (!existingPin || existingPin.emergencyStatus === 'responded') {
        await triggerEmergencySos({ targetType, note, forceRelocate: true });
        return;
      }
      const cleanNote = note.trim();
      const mapsLink = `https://www.google.com/maps/dir/?api=1&destination=${existingPin.lat},${existingPin.lng}`;
      const nextDesc =
        cleanNote ||
        `URGENT SOS (${targetType === 'self' ? 'For Myself' : 'For Someone Else'}) from ${existingPin.ownerName} (${existingPin.ownerUin}) in ${existingPin.district}, ${existingPin.city}. Locked coordinates: ${existingPin.lat}, ${existingPin.lng}.`;
      const updatedPin: MapPin = {
        ...existingPin,
        title: `EMERGENCY SOS (${targetType === 'self' ? 'Self' : 'Other'}): ${existingPin.ownerName} (${existingPin.ownerUin})`,
        description: nextDesc,
        emergencyTarget: targetType,
        media: { ...(existingPin.media || {}), text: nextDesc, linkUrl: mapsLink },
      };
      await addOrUpdateMapPin(updatedPin);
      let updatedNewsEntry: NewsPost | null = null;
      _setNewsPosts((prev) =>
        prev.map((n) => {
          if (n.pinId !== existingPin.id && !(existingPin.linkedEntityId && n.id === existingPin.linkedEntityId)) {
            return n;
          }
          updatedNewsEntry = { ...n, title: updatedPin.title, text: nextDesc, media: { ...(n.media || {}), linkUrl: mapsLink } };
          return updatedNewsEntry;
        })
      );
      if (updatedNewsEntry) {
        const entryToSync: NewsPost = updatedNewsEntry;
        await setDoc(doc(db, 'platform_records', entryToSync.id), {
          id: entryToSync.id,
          domain: 'news_post',
          ownerUid: existingPin.ownerUid,
          title: entryToSync.title.slice(0, 240),
          payload: stripUndefinedDeep(entryToSync),
          isMock: false,
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
      showToast('Updated active Emergency SOS pin on the map.', 'success');
    },
    [addOrUpdateMapPin, requireAuth, showToast, triggerEmergencySos]
  );

  const syncRecordToFirestore = useCallback(
    async (domain: string, id: string, title: string, payload: unknown, isMock = false, ownerUid?: string) => {
      const fb = firebaseUserRef.current;
      if (!fb || !fb.emailVerified) return;
      const nowIso = new Date().toISOString();
      const safePayload = stripUndefinedDeep(payload);
      try {
        if (ownerUid && ownerUid !== fb.uid && !isAdminRef.current) {
          try {
            await updateDoc(doc(db, 'platform_records', id), {
              payload: safePayload,
              updatedAt: nowIso,
            });
            return;
          } catch (updateErr) {
            const msg = updateErr instanceof Error ? updateErr.message.toLowerCase() : '';
            if (!msg.includes('no document to update') && !msg.includes('not-found')) {
              handleFirestoreError(updateErr, OperationType.UPDATE, `platform_records/${id}`);
              return;
            }
          }
        }
        await setDoc(doc(db, 'platform_records', id), {
          id,
          domain: domain.slice(0, 64),
          ownerUid: ownerUid && isAdminRef.current ? ownerUid : fb.uid,
          title: title.slice(0, 240),
          payload: safePayload,
          isMock,
          updatedAt: nowIso,
        });
        if (domain === 'recognition_record' && !isMock) {
          const recObj = safePayload as Partial<RecognitionRecord>;
          if (recObj?.collusionFlagReason && recObj.confirmationStatus === 'Pending Confirmation') {
            const flagRepId = `rep-flag-${id}`;
            const flagRep: AdminReport = {
              id: flagRepId,
              reporterUin: 'SYSTEM-AUTO',
              targetType: 'ServiceLog',
              targetId: id,
              targetTitle: (recObj.serviceWords || recObj.comment || title || `Service Log ${id}`).slice(0, 240),
              reason: `Admin review notice (not held): ${recObj.collusionFlagReason}`.slice(0, 500),
              status: 'Open',
              createdAt: nowIso,
            };
            _setReports((prev) => (prev.some((r) => r.id === flagRepId) ? prev : [flagRep, ...prev]));
            void setDoc(doc(db, 'reports', flagRepId), {
              ...flagRep,
              reporterUid: fb.uid,
            }).catch(() => {});
          }
        }
      } catch (err) {
        showToast(`Could not sync ${domain.replace(/_/g, ' ')} to cloud.`, 'error');
        handleFirestoreError(err, OperationType.WRITE, `platform_records/${id}`);
      }
    },
    [showToast]
  );

  const deleteRecordFromFirestore = useCallback(
    async (collectionName: 'platform_records' | 'map_pins' | 'reports', id: string) => {
      const fb = firebaseUserRef.current;
      if (!fb || !fb.emailVerified) return;
      try {
        await deleteDoc(doc(db, collectionName, id));
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (!msg.includes('not-found')) {
          console.error(`Firestore delete warning (${collectionName}/${id}):`, err);
        }
      }
    },
    []
  );

  const getEmergencyResponderEligibility = useCallback(
    (
      target: { ownerUid?: string; city?: string },
      actorOverride?: AkrmnaUser
    ): { eligible: boolean; roleLabel: string; reason: string } => {
      const fb = firebaseUserRef.current;
      const actor =
        actorOverride ||
        (fb ? usersRef.current.find((u) => u.uid === fb.uid) : undefined) ||
        GUEST_USER;
      if (!actor || actor.uid === 'guest' || actor.isBlocked) {
        return {
          eligible: false,
          roleLabel: '',
          reason: 'Sign in with a verified account to respond to emergencies.',
        };
      }
      if (target.ownerUid && actor.uid === target.ownerUid) {
        return { eligible: true, roleLabel: 'Emergency Issuer', reason: '' };
      }
      if (actor.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL || isAdminRef.current) {
        return { eligible: true, roleLabel: 'Platform Administrator', reason: '' };
      }
      if (actor.isEmergencyRespondent) {
        return { eligible: true, roleLabel: 'Registered Health Emergency Respondent', reason: '' };
      }
      const emergencyCity = (target.city || '').trim().toLowerCase();
      const matchingPeaceForce = peaceForcesRef.current.find(
        (f) =>
          f.uid === actor.uid &&
          f.status === 'Approved' &&
          (!emergencyCity || f.city.trim().toLowerCase() === emergencyCity)
      );
      if (matchingPeaceForce) {
        return {
          eligible: true,
          roleLabel: `Forces of The Peace (${matchingPeaceForce.role} · ${matchingPeaceForce.city})`,
          reason: '',
        };
      }
      return {
        eligible: false,
        roleLabel: '',
        reason: `Restricted: Only the emergency issuer, a registered Emergency Respondent in Health, or an approved Forces of The Peace member in ${target.city || 'the issuer city'} can mark this emergency as responded.`,
      };
    },
    []
  );

  const respondToEmergencyPin = useCallback(
    async (pinId: string) => {
      if (!requireAuth('mark an Emergency SOS pin as responded')) return;
      const fb = firebaseUserRef.current;
      if (!fb || !fb.emailVerified) return;

      const responder = usersRef.current.find((u) => u.uid === fb.uid);
      const targetPin = mapPinsRef.current.find((p) => p.id === pinId);
      const matchingNews = newsPostsRef.current.find(
        (n) => n.pinId === pinId || (targetPin?.linkedEntityId && n.id === targetPin.linkedEntityId)
      );
      const emergencyCity = targetPin?.city || matchingNews?.city || responder?.city || '';
      const emergencyOwnerUid = targetPin?.ownerUid || matchingNews?.ownerUid;

      const eligibility = getEmergencyResponderEligibility(
        { ownerUid: emergencyOwnerUid, city: emergencyCity },
        responder
      );
      if (!eligibility.eligible) {
        showToast(eligibility.reason, 'error');
        return;
      }

      const responderUin = (responder?.uin || 'UIN-2').slice(0, 32);
      const responderName = (responder?.displayName || fb.displayName || 'Akrmna Responder').slice(0, 120);
      const responderRole = eligibility.roleLabel.slice(0, 120);
      const nowIso = new Date().toISOString();

      const logEntry: EmergencyResponseLogEntry = {
        id: `emlog-${Date.now()}`,
        responderUid: fb.uid,
        responderUin,
        responderName,
        responderRole,
        respondedAt: nowIso,
        note: `Emergency SOS in ${emergencyCity || 'area'} marked as responded.`,
      };

      _setMapPins((prev) =>
        prev.map((p) =>
          p.id === pinId
            ? {
                ...p,
                emergencyStatus: 'responded',
                respondedByUid: fb.uid,
                respondedByUin: responderUin,
                respondedByName: responderName,
                respondedByRole: responderRole,
                respondedAt: nowIso,
              }
            : p
        )
      );

      let updatedNewsToSync: NewsPost | null = null;
      _setNewsPosts((prev) =>
        prev.map((n) => {
          if (n.pinId !== pinId && !(targetPin?.linkedEntityId && n.id === targetPin.linkedEntityId)) {
            return n;
          }
          updatedNewsToSync = {
            ...n,
            emergencyStatus: 'responded',
            respondedByUid: fb.uid,
            respondedByName: responderName,
            respondedByUin: responderUin,
            respondedByRole: responderRole,
            respondedAt: nowIso,
            emergencyResponseLogs: [logEntry, ...(n.emergencyResponseLogs || [])],
          };
          return updatedNewsToSync;
        })
      );

      if (activeSosPinIdRef.current === pinId) {
        setActiveSosPinId(null);
      }

      try {
        await updateDoc(doc(db, 'map_pins', pinId), {
          emergencyStatus: 'responded',
          respondedByUid: fb.uid,
          respondedByUin: responderUin,
          respondedByName: responderName,
          respondedByRole: responderRole,
          respondedAt: nowIso,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (!msg.includes('no document to update') && !msg.includes('not-found')) {
          handleFirestoreError(err, OperationType.UPDATE, `map_pins/${pinId}`);
        }
      }

      if (updatedNewsToSync) {
        const syncedPost: NewsPost = updatedNewsToSync;
        await syncRecordToFirestore(
          'news_post',
          syncedPost.id,
          syncedPost.title,
          syncedPost,
          Boolean(syncedPost.isMock),
          syncedPost.ownerUid
        );
      }

      showToast(
        `Emergency marked as responded by ${responderName} (${responderRole}) and recorded in the News Feed log.`,
        'success'
      );
    },
    [getEmergencyResponderEligibility, requireAuth, showToast, syncRecordToFirestore]
  );

  const creditKaramReward = useCallback(
    async ({
      toUid,
      toUin,
      toName,
      amountKaram,
      description,
      scope = 'City',
    }: {
      toUid: string;
      toUin: string;
      toName: string;
      amountKaram: number;
      description: string;
      scope?: AreaScope;
    }) => {
      if (!requireAuth('reward Karam for Peace Force task completion')) return;
      const fb = firebaseUserRef.current!;
      if (toUid === fb.uid && !isAdminRef.current) {
        showToast('Security Policy: You cannot issue a Forces Reward to yourself.', 'error');
        return;
      }
      const rounded = Number(Math.min(120, Math.max(0.1, amountKaram)).toFixed(2));
      const nowIso = new Date().toISOString();
      const txId = `tx-reward-${Date.now()}`;
      const tx: LedgerTransaction = {
        id: txId,
        fromUid: fb.uid,
        fromUin: currentUser.uin,
        toUid,
        toUin: toUin.slice(0, 32),
        toName: toName.slice(0, 120),
        amountKaram: rounded,
        feeKaram: 0,
        type: 'ForcesReward',
        description: description.slice(0, 400),
        scope,
        country: currentUser.country.slice(0, 80),
        city: currentUser.city.slice(0, 80),
        district: currentUser.district.slice(0, 80),
        createdAt: nowIso,
        isMock: false,
      };
      _setUsers((prev) =>
        prev.map((u) =>
          u.uid === toUid || u.uin === toUin
            ? {
                ...u,
                balanceKaram: Number((u.balanceKaram + rounded).toFixed(2)),
                notifications: [
                  {
                    id: `rw-notif-${Date.now()}`,
                    title: `+${rounded} Karam Peace Force Reward`,
                    body: description.slice(0, 180),
                    type: 'payout',
                    read: false,
                    createdAt: nowIso,
                  },
                  ...u.notifications,
                ],
              }
            : u
        )
      );
      _setLedger((prev) => [tx, ...prev]);

      // Only Admin writes ForcesReward ledger directly; non-admin Leaders reward via peace_task record so assignee claims atomically via karam_claims.
      if (isAdminRef.current) {
        try {
          const targetObj = usersRef.current.find((u) => u.uid === toUid);
          const batch = writeBatch(db);
          batch.set(doc(db, 'ledger', txId), tx);
          batch.set(
            doc(db, 'users_private', toUid),
            {
              uid: toUid,
              uin: toUin,
              email: (targetObj?.email || '').slice(0, 200),
              balanceKaram: Number(((targetObj?.balanceKaram ?? 0) + rounded).toFixed(2)),
              updatedAt: nowIso,
            },
            { merge: true }
          );
          await batch.commit();
        } catch (err) {
          console.error('Admin reward ledger warning:', err);
        }
      }
      showToast(`Rewarded +${rounded} Karam to ${toName} (${toUin}) via Karam Equation.`, 'success');
    },
    [currentUser, requireAuth, showToast]
  );

  const payKaram = useCallback(
    async ({ toUin, toName, amountKaram, feeKaram = 0, type, description, scope = 'Global', monthlyObligationAdd = 0 }: PayParams): Promise<boolean> => {
      if (!requireAuth('send Karam or complete transactions')) return false;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      if (actor.isBlocked) {
        showToast('Account is blocked. Contact Admin.', 'error');
        return false;
      }
      const totalOut = Number((amountKaram + feeKaram).toFixed(2));
      if (amountKaram <= 0) {
        showToast('Amount must be greater than zero.', 'error');
        return false;
      }

      const isTreasuryFee = TREASURY_FEE_TYPES.has(type);
      const currentSpendable = Number(actor.balanceKaram || 0);
      const currentTrial = Number(actor.lockedTrialKaram || 0);
      const unverifiedBal = Number(
        recognitionsRef.current
          .filter(
            (r) =>
              !r.isMock &&
              r.toUid === actor.uid &&
              !r.recipientCredited &&
              r.confirmationStatus === 'Pending Confirmation' &&
              r.karamGenerated > 0
          )
          .reduce((sum, r) => sum + Number(r.karamGenerated || 0), 0)
          .toFixed(2)
      );

      if (isTreasuryFee) {
        if (currentSpendable + currentTrial < totalOut) {
          showToast(
            unverifiedBal > 0
              ? `Insufficient Verified Balance + Trial Credits (need ${totalOut} K). Your ${unverifiedBal} K in Unverified Karam cannot be dealt until verified.`
              : `Insufficient Balance + Trial Credits (need ${totalOut} K).`,
            'error'
          );
          return false;
        }
      } else if (currentSpendable < totalOut) {
        showToast(
          unverifiedBal > 0
            ? `Need ${totalOut} Verified Spendable Karam. Your ${unverifiedBal} K in Unverified Karam cannot be dealt with until tagged verifier(s) confirm it.`
            : currentTrial > 0
              ? `Need ${totalOut} Spendable Karam (your ${currentTrial} Locked Trial Credits can only pay platform fees).`
              : `Insufficient Spendable Karam balance (need ${totalOut} Karam).`,
          'error'
        );
        return false;
      }

      if (monthlyObligationAdd > 0) {
        const cap = actor.monthlyIncomeKaram * 0.5;
        if (actor.monthlyObligationsKaram + monthlyObligationAdd > cap) {
          showToast(
            `Obligation Cap Exceeded: Monthly obligations cannot exceed 50% of monthly income (${cap.toFixed(1)} Karam).`,
            'error'
          );
          return false;
        }
      }

      const trialUsed = isTreasuryFee ? Math.min(currentTrial, totalOut) : 0;
      const spendableUsed = Number((totalOut - trialUsed).toFixed(2));
      const nextTrial = Number((currentTrial - trialUsed).toFixed(2));
      const nextSpendable = Number((currentSpendable - spendableUsed).toFixed(2));
      const nextOblig = Number((actor.monthlyObligationsKaram + monthlyObligationAdd).toFixed(2));

      const recipientUser = usersRef.current.find(
        (u) => u.uin.toUpperCase() === toUin.trim().toUpperCase() || u.uid === toUin.trim()
      );
      const recipientUid =
        recipientUser && !recipientUser.isMock && recipientUser.uid !== fb.uid ? recipientUser.uid : undefined;

      const nowIso = new Date().toISOString();
      const txId = `tx-${Date.now()}`;
      const tx: LedgerTransaction = {
        id: txId,
        fromUid: fb.uid,
        fromUin: actor.uin,
        ...(recipientUid ? { toUid: recipientUid } : {}),
        toUin: toUin.slice(0, 32),
        toName: (toName || recipientUser?.displayName || toUin).slice(0, 120),
        amountKaram,
        feeKaram,
        type: type.slice(0, 64) as LedgerTransaction['type'],
        description: description.slice(0, 400),
        scope,
        country: actor.country.slice(0, 80),
        city: actor.city.slice(0, 80),
        district: actor.district.slice(0, 80),
        createdAt: nowIso,
        isMock: false,
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'ledger', txId), tx);
        const privPatch: Record<string, unknown> = {
          uid: fb.uid,
          uin: actor.uin,
          email: (fb.email || actor.email).slice(0, 200),
          balanceKaram: nextSpendable,
          monthlyObligationsKaram: nextOblig,
          updatedAt: nowIso,
        };
        if (trialUsed > 0) {
          privPatch.lockedTrialKaram = nextTrial;
        }
        batch.set(doc(db, 'users_private', fb.uid), privPatch, { merge: true });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `ledger/${txId}`);
        return false;
      }

      const updatedUsers = usersRef.current.map((u) => {
        if (u.uid === fb.uid) {
          return {
            ...u,
            balanceKaram: nextSpendable,
            lockedTrialKaram: nextTrial,
            monthlyObligationsKaram: nextOblig,
          };
        }
        if (u.uin === toUin && u.isMock) {
          return {
            ...u,
            balanceKaram: Number((u.balanceKaram + amountKaram).toFixed(2)),
          };
        }
        return u;
      });
      usersRef.current = updatedUsers;
      _setUsers(updatedUsers);
      _setLedger((prev) => [tx, ...prev]);

      showToast(
        trialUsed > 0
          ? `Confirmed ${amountKaram} K fee (${trialUsed} Trial Credit${spendableUsed > 0 ? ` + ${spendableUsed} Spendable` : ''}).`
          : `Confirmed ${amountKaram} Karam (${type}) to ${toUin}.`,
        'success'
      );
      return true;
    },
    [currentUser, requireAuth, showToast]
  );

  const submitReport = useCallback(
    (targetType: string, targetId: string, targetTitle: string, reason: string) => {
      if (!requireAuth('submit a moderation report')) return;
      const fb = firebaseUserRef.current!;
      const reportId = `rep-${Date.now()}`;
      const r: AdminReport = {
        id: reportId,
        reporterUin: currentUser.uin,
        targetType: targetType.slice(0, 64),
        targetId: targetId.slice(0, 200),
        targetTitle: targetTitle.slice(0, 240),
        reason: reason.slice(0, 500),
        status: 'Open',
        createdAt: new Date().toISOString(),
      };
      _setReports((prev) => [r, ...prev]);
      void setDoc(doc(db, 'reports', reportId), {
        ...r,
        reporterUid: fb.uid,
      }).catch((err) => console.error('Report write warning:', err));
      showToast('Report submitted to Akrmna Admin Panel.', 'info');
    },
    [currentUser.uin, requireAuth, showToast]
  );

  const notifyTaggedUsers = useCallback(
    (taggedUids: string[], sourceTitle: string, previewText: string) => {
      if (!firebaseUserRef.current) return;
      const uniqueTargets = Array.from(new Set(taggedUids.filter(Boolean)));
      if (uniqueTargets.length === 0) return;
      const nowIso = new Date().toISOString();
      _setUsers((prev) =>
        prev.map((u) =>
          uniqueTargets.includes(u.uid)
            ? {
                ...u,
                notifications: [
                  {
                    id: `tag-${Date.now()}-${u.uid}`,
                    title: `${currentUser.displayName} (${currentUser.uin}) tagged you in "${sourceTitle}"`,
                    body: previewText.slice(0, 180),
                    type: 'reply',
                    read: false,
                    createdAt: nowIso,
                  },
                  ...u.notifications,
                ],
              }
            : u
        )
      );
      const taggedNames = usersRef.current
        .filter((u) => uniqueTargets.includes(u.uid))
        .map((u) => `${u.displayName} (${u.uid})`)
        .join(', ');
      if (taggedNames) {
        showToast(`Notified tagged member(s): ${taggedNames}`, 'info');
      }
    },
    [currentUser.displayName, currentUser.uin, showToast]
  );

  const p2pOrdersRef = useRef<P2PExchangeOrder[]>(p2pOrders);
  p2pOrdersRef.current = p2pOrders;

  const createP2POrder = useCallback(
    async (input: {
      side: 'sell' | 'buy';
      karamAmount: number;
      fiatPriceTotal: number;
      fiatCurrency: string;
      paymentMethod: string;
      paymentDetails: string;
      notes?: string;
    }): Promise<P2PExchangeOrder | null> => {
      if (!requireAuth('post a Karam P2P exchange offer or request')) return null;
      const fb = firebaseUserRef.current!;
      const activeUser = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const amount = Number(Number(input.karamAmount).toFixed(2));
      const fiatTotal = Number(Number(input.fiatPriceTotal).toFixed(2));
      if (!Number.isFinite(amount) || amount <= 0) {
        showToast('Enter a valid Karam amount greater than 0.', 'error');
        return null;
      }
      if (!Number.isFinite(fiatTotal) || fiatTotal <= 0) {
        showToast('Enter a valid exchange total price.', 'error');
        return null;
      }
      if (!input.paymentMethod.trim() || !input.paymentDetails.trim()) {
        showToast('Provide an exchange/payment method and payment instructions.', 'error');
        return null;
      }

      if (input.side === 'sell' && activeUser.balanceKaram < amount) {
        const unverifiedBal = Number(
          recognitionsRef.current
            .filter(
              (r) =>
                !r.isMock &&
                r.toUid === activeUser.uid &&
                !r.recipientCredited &&
                r.confirmationStatus === 'Pending Confirmation' &&
                r.karamGenerated > 0
            )
            .reduce((sum, r) => sum + Number(r.karamGenerated || 0), 0)
            .toFixed(2)
        );
        showToast(
          unverifiedBal > 0
            ? `Insufficient Verified Karam to sell (${amount} K needed). Your ${unverifiedBal} K in Unverified Karam cannot be dealt until verified.`
            : `Insufficient Karam balance to escrow ${amount} Karam for a Sell order.`,
          'error'
        );
        return null;
      }

      const nowIso = new Date().toISOString();
      const orderId = `p2p-${Date.now()}`;
      const order: P2PExchangeOrder = {
        id: orderId,
        side: input.side,
        ownerUid: activeUser.uid,
        ownerUin: activeUser.uin,
        ownerName: activeUser.displayName,
        karamAmount: amount,
        fiatPriceTotal: fiatTotal,
        fiatCurrency: input.fiatCurrency.trim() || 'USD',
        paymentMethod: input.paymentMethod.trim().slice(0, 120),
        paymentDetails: input.paymentDetails.trim().slice(0, 400),
        notes: input.notes?.trim().slice(0, 400) || undefined,
        status: 'Open',
        karamEscrowed: input.side === 'sell',
        ...(input.side === 'sell'
          ? { sellerUid: activeUser.uid, sellerUin: activeUser.uin, sellerName: activeUser.displayName }
          : { buyerUid: activeUser.uid, buyerUin: activeUser.uin, buyerName: activeUser.displayName }),
        createdAt: nowIso,
        isMock: false,
      };

      if (input.side === 'sell') {
        const nextBal = Number((activeUser.balanceKaram - amount).toFixed(2));
        const txId = `tx-p2p-escrow-${Date.now()}`;
        const tx: LedgerTransaction = {
          id: txId,
          fromUid: fb.uid,
          fromUin: activeUser.uin,
          toUin: 'AKRMNA-P2P-ESCROW',
          toName: 'Akrmna P2P Escrow',
          amountKaram: amount,
          feeKaram: 0,
          type: 'P2PEscrow',
          description: `Escrowed ${amount} Karam for P2P Sell Order ${orderId}`,
          scope: 'Global',
          country: activeUser.country,
          city: activeUser.city,
          district: activeUser.district,
          createdAt: nowIso,
          isMock: false,
        };
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'ledger', txId), tx);
          batch.set(
            doc(db, 'users_private', fb.uid),
            { uid: fb.uid, uin: activeUser.uin, email: (fb.email || activeUser.email).slice(0, 200), balanceKaram: nextBal, updatedAt: nowIso },
            { merge: true }
          );
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `ledger/${txId}`);
          return null;
        }
        _setUsers((prev) => prev.map((u) => (u.uid === activeUser.uid ? { ...u, balanceKaram: nextBal } : u)));
        _setLedger((prev) => [tx, ...prev]);
      }

      _setP2pOrders((prev) => [order, ...prev]);
      await syncRecordToFirestore(
        'p2p_exchange',
        order.id,
        `P2P ${order.side === 'sell' ? 'Sell' : 'Buy'} ${order.karamAmount} Karam (${order.ownerUin})`,
        order,
        false,
        order.ownerUid
      );
      showToast(
        input.side === 'sell'
          ? `Posted Sell offer for ${amount} Karam (${amount} K placed in P2P Escrow).`
          : `Posted Buy request for ${amount} Karam.`,
        'success'
      );
      return order;
    },
    [currentUser, requireAuth, showToast, syncRecordToFirestore]
  );

  const respondToP2PDeal = useCallback(
    async (orderId: string): Promise<boolean> => {
      if (!requireAuth('respond to a P2P Karam deal')) return false;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const order = p2pOrdersRef.current.find((o) => o.id === orderId);
      if (!order || order.status !== 'Open') {
        showToast('This P2P request is no longer open.', 'error');
        return false;
      }
      if (order.ownerUid === actor.uid) {
        showToast('You cannot respond to your own P2P request.', 'error');
        return false;
      }

      const nowIso = new Date().toISOString();
      const actorIsSeller = order.side === 'buy';
      if (actorIsSeller && actor.balanceKaram < order.karamAmount) {
        const unverifiedBal = Number(
          recognitionsRef.current
            .filter(
              (r) =>
                !r.isMock &&
                r.toUid === actor.uid &&
                !r.recipientCredited &&
                r.confirmationStatus === 'Pending Confirmation' &&
                r.karamGenerated > 0
            )
            .reduce((sum, r) => sum + Number(r.karamGenerated || 0), 0)
            .toFixed(2)
        );
        showToast(
          unverifiedBal > 0
            ? `Need ${order.karamAmount} Verified Karam to deal. Your ${unverifiedBal} K in Unverified Karam cannot be dealt until verified.`
            : `You need ${order.karamAmount} Karam in balance to fulfill this Buy request.`,
          'error'
        );
        return false;
      }

      if (actorIsSeller) {
        const nextBal = Number((actor.balanceKaram - order.karamAmount).toFixed(2));
        const txId = `tx-p2p-escrow-${Date.now()}`;
        const tx: LedgerTransaction = {
          id: txId,
          fromUid: fb.uid,
          fromUin: actor.uin,
          toUin: 'AKRMNA-P2P-ESCROW',
          toName: 'Akrmna P2P Escrow',
          amountKaram: order.karamAmount,
          feeKaram: 0,
          type: 'P2PEscrow',
          description: `Seller escrowed ${order.karamAmount} Karam for P2P Deal ${order.id}`,
          scope: 'Global',
          country: actor.country,
          city: actor.city,
          district: actor.district,
          createdAt: nowIso,
          isMock: false,
        };
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'ledger', txId), tx);
          batch.set(
            doc(db, 'users_private', fb.uid),
            { uid: fb.uid, uin: actor.uin, email: (fb.email || actor.email).slice(0, 200), balanceKaram: nextBal, updatedAt: nowIso },
            { merge: true }
          );
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `ledger/${txId}`);
          return false;
        }
        _setUsers((prev) => prev.map((u) => (u.uid === actor.uid ? { ...u, balanceKaram: nextBal } : u)));
        _setLedger((prev) => [tx, ...prev]);
      }

      const updatedOrder: P2PExchangeOrder = {
        ...order,
        status: 'DealActive',
        karamEscrowed: true,
        dealStartedAt: nowIso,
        sellerUid: actorIsSeller ? actor.uid : order.sellerUid || order.ownerUid,
        sellerUin: actorIsSeller ? actor.uin : order.sellerUin || order.ownerUin,
        sellerName: actorIsSeller ? actor.displayName : order.sellerName || order.ownerName,
        buyerUid: actorIsSeller ? order.buyerUid || order.ownerUid : actor.uid,
        buyerUin: actorIsSeller ? order.buyerUin || order.ownerUin : actor.uin,
        buyerName: actorIsSeller ? order.buyerName || order.ownerName : actor.displayName,
      };

      _setP2pOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      notifyTaggedUsers(
        [order.ownerUid],
        `P2P Karam Deal Started (${order.karamAmount} K)`,
        `${actor.displayName} (${actor.uin}) accepted your ${order.side.toUpperCase()} request.`
      );
      await syncRecordToFirestore(
        'p2p_exchange',
        updatedOrder.id,
        `P2P Deal ${updatedOrder.karamAmount} Karam (${updatedOrder.sellerUin} -> ${updatedOrder.buyerUin})`,
        updatedOrder,
        false,
        updatedOrder.ownerUid
      );
      showToast('Deal activated! Buyer can now pay and attach payment invoice for Seller confirmation.', 'success');
      return true;
    },
    [currentUser, notifyTaggedUsers, requireAuth, showToast, syncRecordToFirestore]
  );

  const attachP2PInvoice = useCallback(
    async (orderId: string, invoiceUrl: string, invoiceNote: string): Promise<boolean> => {
      if (!requireAuth('attach a payment invoice to this P2P deal')) return false;
      const fb = firebaseUserRef.current!;
      const order = p2pOrdersRef.current.find((o) => o.id === orderId);
      if (!order) return false;
      if (order.buyerUid !== fb.uid && !isAdminRef.current) {
        showToast('Only the Buyer on this deal can attach the payment invoice.', 'error');
        return false;
      }
      if (order.status !== 'DealActive' && order.status !== 'InvoiceAttached') {
        showToast('Invoice can only be attached while deal is active.', 'error');
        return false;
      }
      if (!invoiceUrl.trim() && !invoiceNote.trim()) {
        showToast('Provide an invoice receipt link or transfer reference note.', 'error');
        return false;
      }
      const nowIso = new Date().toISOString();
      const updatedOrder: P2PExchangeOrder = {
        ...order,
        status: 'InvoiceAttached',
        invoiceUrl: invoiceUrl.trim().slice(0, 1024),
        invoiceNote: invoiceNote.trim().slice(0, 600),
        invoiceAttachedAt: nowIso,
      };
      _setP2pOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      if (order.sellerUid) {
        notifyTaggedUsers(
          [order.sellerUid],
          `Invoice Attached for P2P Deal (${order.karamAmount} K)`,
          `Buyer ${order.buyerName} attached payment invoice. Please verify and confirm Karam release.`
        );
      }
      await syncRecordToFirestore(
        'p2p_exchange',
        updatedOrder.id,
        `P2P Invoice Attached ${updatedOrder.karamAmount} Karam`,
        updatedOrder,
        false,
        updatedOrder.ownerUid
      );
      showToast('Payment invoice attached! Waiting for Seller confirmation.', 'success');
      return true;
    },
    [notifyTaggedUsers, requireAuth, showToast, syncRecordToFirestore]
  );

  const confirmP2PRelease = useCallback(
    async (orderId: string): Promise<boolean> => {
      if (!requireAuth('confirm payment and release Karam')) return false;
      const fb = firebaseUserRef.current!;
      const order = p2pOrdersRef.current.find((o) => o.id === orderId);
      if (!order || !order.buyerUid) return false;
      if (order.sellerUid !== fb.uid && !isAdminRef.current) {
        showToast('Only the Seller on this deal can confirm payment and release Karam.', 'error');
        return false;
      }
      if (order.status !== 'DealActive' && order.status !== 'InvoiceAttached') {
        showToast('This deal cannot be released in its current status.', 'error');
        return false;
      }

      const nowIso = new Date().toISOString();
      const canAdminCredit = isAdminRef.current;
      const updatedOrder: P2PExchangeOrder = {
        ...order,
        status: 'Completed',
        completedAt: nowIso,
        buyerPrivCredited: canAdminCredit,
      };

      const buyerObj = usersRef.current.find((u) => u.uid === order.buyerUid);
      const nextBuyerBal = Number(((buyerObj?.balanceKaram ?? 0) + order.karamAmount).toFixed(2));
      _setUsers((prev) =>
        prev.map((u) => (u.uid === order.buyerUid ? { ...u, balanceKaram: nextBuyerBal } : u))
      );

      const txId = `tx-p2p-release-${Date.now()}`;
      const tx: LedgerTransaction = {
        id: txId,
        fromUid: fb.uid,
        fromUin: order.sellerUin || currentUser.uin,
        toUid: order.buyerUid,
        toUin: order.buyerUin || 'BUYER',
        toName: order.buyerName || order.buyerUin,
        amountKaram: order.karamAmount,
        feeKaram: 0,
        type: 'P2PRelease',
        description: `Released ${order.karamAmount} Karam to ${order.buyerName} (${order.buyerUin}) after payment confirmation`,
        scope: 'Global',
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        createdAt: nowIso,
        isMock: false,
      };
      _setLedger((prev) => [tx, ...prev]);
      _setP2pOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));

      if (canAdminCredit) {
        const batch = writeBatch(db);
        batch.set(doc(db, 'ledger', txId), tx);
        batch.set(
          doc(db, 'users_private', order.buyerUid),
          {
            uid: order.buyerUid,
            uin: order.buyerUin || 'UIN-BUYER',
            email: (buyerObj?.email || '').slice(0, 200),
            balanceKaram: nextBuyerBal,
            updatedAt: nowIso,
          },
          { merge: true }
        );
        void batch.commit().catch(() => {});
      }

      notifyTaggedUsers(
        [order.buyerUid],
        `Received +${order.karamAmount} Karam (P2P Exchange Complete)`,
        `Seller ${order.sellerName} confirmed your invoice and released ${order.karamAmount} Karam.`
      );
      await syncRecordToFirestore(
        'p2p_exchange',
        updatedOrder.id,
        `P2P Completed ${updatedOrder.karamAmount} Karam`,
        updatedOrder,
        false,
        updatedOrder.ownerUid
      );
      showToast(`Confirmed payment & transferred ${order.karamAmount} Karam to ${order.buyerName}!`, 'success');
      return true;
    },
    [currentUser.city, currentUser.country, currentUser.district, currentUser.uin, notifyTaggedUsers, requireAuth, showToast, syncRecordToFirestore]
  );

  const reportP2PFraud = useCallback(
    async (orderId: string, reason: string, evidenceUrl?: string): Promise<boolean> => {
      if (!requireAuth('report fraud or theft on a P2P deal')) return false;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const order = p2pOrdersRef.current.find((o) => o.id === orderId);
      if (!order) return false;
      if (order.buyerUid !== fb.uid && order.sellerUid !== fb.uid && !isAdminRef.current) {
        showToast('Only participants on this deal can raise a fraud or theft report.', 'error');
        return false;
      }
      if (!reason.trim()) {
        showToast('Please describe the fraud/theft issue for Admin settlement.', 'error');
        return false;
      }

      const nowIso = new Date().toISOString();
      const reportId = `rep-p2p-${Date.now()}`;
      const rep: AdminReport = {
        id: reportId,
        reporterUin: actor.uin,
        targetType: 'P2PExchangeOrder',
        targetId: order.id,
        targetTitle: `P2P Fraud/Theft Dispute (${order.karamAmount} Karam · ${order.sellerUin || '?'} vs ${order.buyerUin || '?'})`,
        reason: `${reason.trim()}${evidenceUrl?.trim() ? ` | Evidence: ${evidenceUrl.trim()}` : ''}`.slice(0, 500),
        status: 'Open',
        createdAt: nowIso,
      };
      _setReports((prev) => [rep, ...prev]);
      void setDoc(doc(db, 'reports', reportId), { ...rep, reporterUid: fb.uid }).catch(() => {});

      const updatedOrder: P2PExchangeOrder = {
        ...order,
        status: 'Disputed',
        disputeReportedByUid: actor.uid,
        disputeReportedByUin: actor.uin,
        disputeReportedByName: actor.displayName,
        disputeReason: reason.trim().slice(0, 600),
        disputeEvidenceUrl: evidenceUrl?.trim().slice(0, 1024) || undefined,
        disputeReportedAt: nowIso,
        disputeReportId: reportId,
      };
      _setP2pOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      await syncRecordToFirestore(
        'p2p_exchange',
        updatedOrder.id,
        `DISPUTED P2P ${updatedOrder.karamAmount} Karam`,
        updatedOrder,
        false,
        updatedOrder.ownerUid
      );
      showToast('Fraud/theft dispute escalated to Akrmna Admin Panel for escrow settlement.', 'info');
      return true;
    },
    [currentUser, requireAuth, showToast, syncRecordToFirestore]
  );

  const adminSettleP2PDispute = useCallback(
    async (
      orderId: string,
      decision: 'release_buyer' | 'refund_seller',
      resolutionNote: string
    ): Promise<boolean> => {
      if (!isAdminRef.current) {
        showToast(`Restricted: Only administrator (${PRIMARY_ADMIN_EMAIL}) can settle P2P fraud disputes.`, 'error');
        return false;
      }
      const fb = firebaseUserRef.current!;
      const order = p2pOrdersRef.current.find((o) => o.id === orderId);
      if (!order) return false;
      const targetUid = decision === 'release_buyer' ? order.buyerUid : order.sellerUid;
      const targetUin = decision === 'release_buyer' ? order.buyerUin : order.sellerUin;
      const targetName = decision === 'release_buyer' ? order.buyerName : order.sellerName;
      if (!targetUid || !targetUin) {
        showToast('Missing Buyer or Seller UIN on this order.', 'error');
        return false;
      }

      const nowIso = new Date().toISOString();
      const targetUser = usersRef.current.find((u) => u.uid === targetUid);
      let currentPrivBal = targetUser?.balanceKaram ?? 0;
      try {
        const privSnap = await getDoc(doc(db, 'users_private', targetUid));
        if (privSnap.exists() && typeof privSnap.data()?.balanceKaram === 'number') {
          currentPrivBal = Number(privSnap.data().balanceKaram);
        }
      } catch {
        // fallback to in-memory balance
      }
      const nextBal = Number((currentPrivBal + order.karamAmount).toFixed(2));

      _setUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, balanceKaram: nextBal } : u))
      );

      await setDoc(
        doc(db, 'users_private', targetUid),
        { uid: targetUid, uin: targetUin, balanceKaram: nextBal, updatedAt: nowIso },
        { merge: true }
      ).catch((err) => console.error('Admin P2P settlement balance update warning:', err));

      const txId = `tx-p2p-settle-${Date.now()}`;
      const tx: LedgerTransaction = {
        id: txId,
        fromUid: fb.uid,
        fromUin: 'AKRMNA-ADMIN-ESCROW',
        toUin: targetUin,
        toName: targetName || targetUin,
        amountKaram: order.karamAmount,
        feeKaram: 0,
        type: 'P2PDisputeSettle',
        description: `Admin P2P Dispute Settlement (${decision}): ${order.karamAmount} Karam to ${targetUin}. Note: ${resolutionNote || 'Settled by Admin'}`,
        scope: 'Global',
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        createdAt: nowIso,
        isMock: false,
      };
      _setLedger((prev) => [tx, ...prev]);
      void setDoc(doc(db, 'ledger', txId), tx).catch(() => {});

      const updatedOrder: P2PExchangeOrder = {
        ...order,
        status: decision === 'release_buyer' ? 'SettledReleaseBuyer' : 'SettledRefundSeller',
        adminDecision: decision,
        adminResolutionNote: resolutionNote.trim().slice(0, 600),
        resolvedByEmail: fb.email || PRIMARY_ADMIN_EMAIL,
        resolvedAt: nowIso,
        buyerPrivCredited: decision === 'release_buyer' ? true : order.buyerPrivCredited,
        sellerPrivRefunded: decision === 'refund_seller' ? true : order.sellerPrivRefunded,
      };
      _setP2pOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));

      if (order.disputeReportId) {
        _setReports((prev) =>
          prev.map((r) => (r.id === order.disputeReportId ? { ...r, status: 'Resolved' } : r))
        );
        void updateDoc(doc(db, 'reports', order.disputeReportId), { status: 'Resolved' }).catch(() => {});
      }

      notifyTaggedUsers(
        [order.buyerUid || '', order.sellerUid || ''].filter(Boolean),
        `Admin Settled P2P Dispute (${order.karamAmount} K)`,
        `Decision: ${decision === 'release_buyer' ? 'Released Karam to Buyer' : 'Refunded Karam to Seller'}. ${resolutionNote}`
      );

      await syncRecordToFirestore(
        'p2p_exchange',
        updatedOrder.id,
        `Admin Settled P2P ${updatedOrder.karamAmount} Karam`,
        updatedOrder,
        false,
        updatedOrder.ownerUid
      );
      showToast(
        `Admin settled P2P dispute: ${order.karamAmount} Karam ${decision === 'release_buyer' ? 'released to Buyer' : 'refunded to Seller'}.`,
        'success'
      );
      return true;
    },
    [currentUser.city, currentUser.country, currentUser.district, notifyTaggedUsers, showToast, syncRecordToFirestore]
  );

  const placeEngineeringOrder = useCallback(
    async (productId: string, mode: EngineeringOrderMode): Promise<EngineeringOrder | null> => {
      if (!requireAuth('place an escrowed Physical Engineering order')) return null;
      const fb = firebaseUserRef.current!;
      const buyer = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const product = physicalProductsRef.current.find((p) => p.id === productId);
      if (!product) {
        showToast('Physical engineering product not found.', 'error');
        return null;
      }

      const price =
        mode === 'guide'
          ? product.guidePriceKaram
          : mode === 'hire'
            ? product.hirePriceKaram
            : product.productPriceKaram;
      const feeKaram = Number(((price * adminConfigRef.current.techFeePct) / 100).toFixed(2));
      const totalPaid = Number((price + feeKaram).toFixed(2));

      if (buyer.balanceKaram < totalPaid) {
        const unverifiedBal = Number(
          recognitionsRef.current
            .filter(
              (r) =>
                !r.isMock &&
                r.toUid === buyer.uid &&
                !r.recipientCredited &&
                r.confirmationStatus === 'Pending Confirmation' &&
                r.karamGenerated > 0
            )
            .reduce((sum, r) => sum + Number(r.karamGenerated || 0), 0)
            .toFixed(2)
        );
        showToast(
          unverifiedBal > 0
            ? `Insufficient Verified Karam (need ${totalPaid} K). Your ${unverifiedBal} K in Unverified Karam cannot be dealt until verified.`
            : `Insufficient Karam balance (need ${totalPaid} Karam including tech fee).`,
          'error'
        );
        return null;
      }

      const nowIso = new Date().toISOString();
      const nextBuyerBal = Number((buyer.balanceKaram - totalPaid).toFixed(2));
      const orderId = `engord-${Date.now()}`;
      const order: EngineeringOrder = {
        id: orderId,
        productId: product.id,
        productTitle: product.title,
        mode,
        buyerUid: buyer.uid,
        buyerUin: buyer.uin,
        buyerName: buyer.displayName,
        engineerUid: product.engineerUid,
        engineerUin: product.engineerUin,
        engineerName: product.engineerName,
        priceKaram: price,
        feeKaram,
        totalPaidKaram: totalPaid,
        status: 'EscrowedPendingFulfillment',
        engineerPrivCredited: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        isMock: false,
      };

      const txId = `tx-eng-escrow-${Date.now()}`;
      const tx: LedgerTransaction = {
        id: txId,
        fromUid: fb.uid,
        fromUin: buyer.uin,
        toUin: 'AKRMNA-ESCROW',
        toName: 'Akrmna Engineering Escrow',
        amountKaram: price,
        feeKaram,
        type: 'EngineeringEscrow',
        description: `Escrowed ${price} Karam (${mode}) for "${product.title}" — held until buyer confirms fulfillment`,
        scope: 'Global',
        country: buyer.country,
        city: buyer.city,
        district: buyer.district,
        createdAt: nowIso,
        isMock: false,
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'ledger', txId), tx);
        batch.set(
          doc(db, 'users_private', fb.uid),
          {
            uid: fb.uid,
            uin: buyer.uin,
            email: (fb.email || buyer.email).slice(0, 200),
            balanceKaram: nextBuyerBal,
            updatedAt: nowIso,
          },
          { merge: true }
        );
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `ledger/${txId}`);
        return null;
      }

      _setUsers((prev) => prev.map((u) => (u.uid === buyer.uid ? { ...u, balanceKaram: nextBuyerBal } : u)));
      _setLedger((prev) => [tx, ...prev]);
      _setEngineeringOrders((prev) => [order, ...prev]);

      await syncRecordToFirestore(
        'engineering_order',
        order.id,
        `Engineering Order (${mode}): ${product.title}`,
        order,
        false,
        order.buyerUid
      );

      notifyTaggedUsers(
        [product.engineerUid],
        `New Engineering Escrow Order (${mode.toUpperCase()})`,
        `${buyer.displayName} (${buyer.uin}) escrowed ${price} Karam for "${product.title}". Mark fulfilled once delivered.`
      );
      showToast(
        `Order placed in Akrmna Escrow (${totalPaid} Karam). Blueprint/Product unlocks once fulfilled & confirmed.`,
        'success'
      );
      return order;
    },
    [currentUser, notifyTaggedUsers, requireAuth, showToast, syncRecordToFirestore]
  );

  const markEngineeringOrderDelivered = useCallback(
    async (orderId: string, deliveryNote: string): Promise<boolean> => {
      if (!requireAuth('mark an engineering order as delivered')) return false;
      const fb = firebaseUserRef.current!;
      const order = engineeringOrdersRef.current.find((o) => o.id === orderId);
      if (!order) return false;
      if (order.engineerUid !== fb.uid && !isAdminRef.current) {
        showToast('Only the Engineer on this product (or Admin) can mark fulfillment ready.', 'error');
        return false;
      }
      if (order.status !== 'EscrowedPendingFulfillment') {
        showToast('This order is already marked delivered or confirmed.', 'info');
        return false;
      }
      const nowIso = new Date().toISOString();
      const updatedOrder: EngineeringOrder = {
        ...order,
        status: 'DeliveredAwaitingConfirmation',
        deliveryNote: (deliveryNote || 'Guide package / engineering service / shipment delivered. Ready for buyer confirmation.').trim().slice(0, 500),
        updatedAt: nowIso,
      };
      _setEngineeringOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      await syncRecordToFirestore(
        'engineering_order',
        updatedOrder.id,
        `Engineering Delivered: ${updatedOrder.productTitle}`,
        updatedOrder,
        false,
        updatedOrder.buyerUid
      );
      notifyTaggedUsers(
        [order.buyerUid],
        `Engineering Order Ready: ${order.productTitle}`,
        `${order.engineerName} marked your ${order.mode} order delivered. Confirm fulfillment to unlock & release Karam.`
      );
      showToast('Marked delivered! Awaiting buyer fulfillment confirmation.', 'success');
      return true;
    },
    [notifyTaggedUsers, requireAuth, showToast, syncRecordToFirestore]
  );

  const confirmEngineeringFulfillment = useCallback(
    async (orderId: string): Promise<boolean> => {
      if (!requireAuth('confirm engineering order fulfillment')) return false;
      const fb = firebaseUserRef.current!;
      const order = engineeringOrdersRef.current.find((o) => o.id === orderId);
      if (!order) return false;
      if (order.buyerUid !== fb.uid && !isAdminRef.current) {
        showToast('Only the Buyer on this order (or Admin) can confirm fulfillment.', 'error');
        return false;
      }
      if (order.status === 'FulfillmentConfirmed') {
        showToast('Order fulfillment is already confirmed.', 'info');
        return false;
      }

      const nowIso = new Date().toISOString();
      const canAdminCredit = isAdminRef.current;
      const updatedOrder: EngineeringOrder = {
        ...order,
        status: 'FulfillmentConfirmed',
        confirmedAt: nowIso,
        updatedAt: nowIso,
        engineerPrivCredited: canAdminCredit,
      };

      const engUser = usersRef.current.find((u) => u.uid === order.engineerUid);
      const nextEngBal = Number(((engUser?.balanceKaram ?? 0) + order.priceKaram).toFixed(2));
      _setUsers((prev) =>
        prev.map((u) => (u.uid === order.engineerUid ? { ...u, balanceKaram: nextEngBal } : u))
      );

      const txId = `tx-eng-release-${Date.now()}`;
      const tx: LedgerTransaction = {
        id: txId,
        fromUid: fb.uid,
        fromUin: 'AKRMNA-ESCROW',
        toUid: order.engineerUid,
        toUin: order.engineerUin,
        toName: order.engineerName,
        amountKaram: order.priceKaram,
        feeKaram: 0,
        type: 'EngineeringRelease',
        description: `Released ${order.priceKaram} Karam to ${order.engineerName} (${order.engineerUin}) after Buyer confirmed fulfillment of "${order.productTitle}"`,
        scope: 'Global',
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        createdAt: nowIso,
        isMock: false,
      };
      _setLedger((prev) => [tx, ...prev]);
      _setEngineeringOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));

      if (canAdminCredit) {
        const batch = writeBatch(db);
        batch.set(doc(db, 'ledger', txId), tx);
        batch.set(
          doc(db, 'users_private', order.engineerUid),
          {
            uid: order.engineerUid,
            uin: order.engineerUin,
            email: (engUser?.email || '').slice(0, 200),
            balanceKaram: nextEngBal,
            updatedAt: nowIso,
          },
          { merge: true }
        );
        void batch.commit().catch(() => {});
      }

      // Unlock the blueprint / deliverable for the buyer on the PhysicalEngineeringProduct
      let updatedProduct: PhysicalEngineeringProduct | null = null;
      _setPhysicalProducts((prev) =>
        prev.map((prod) => {
          if (prod.id !== order.productId) return prod;
          const nextUnlockedUins = Array.from(new Set([...(prod.unlockedByUins || []), order.buyerUin]));
          const nextUnlockedUids = Array.from(new Set([...(prod.unlockedByUids || []), order.buyerUid]));
          const nextDeliveredUins =
            order.mode === 'product' || order.mode === 'hire'
              ? Array.from(new Set([...(prod.deliveredToUins || []), order.buyerUin]))
              : prod.deliveredToUins || [];
          updatedProduct = {
            ...prod,
            unlockedByUins: nextUnlockedUins,
            unlockedByUids: nextUnlockedUids,
            deliveredToUins: nextDeliveredUins,
          };
          return updatedProduct;
        })
      );

      await syncRecordToFirestore(
        'engineering_order',
        updatedOrder.id,
        `Engineering Confirmed: ${updatedOrder.productTitle}`,
        updatedOrder,
        false,
        updatedOrder.buyerUid
      );
      if (updatedProduct) {
        const pSync: PhysicalEngineeringProduct = updatedProduct;
        await syncRecordToFirestore(
          'physical_product',
          pSync.id,
          pSync.title,
          pSync,
          Boolean(pSync.isMock),
          pSync.engineerUid
        );
      }

      notifyTaggedUsers(
        [order.engineerUid],
        `+${order.priceKaram} Karam Released (${order.productTitle})`,
        `${order.buyerName} confirmed fulfillment. Escrowed Karam has been released.`
      );
      showToast(
        `Fulfillment confirmed! Released ${order.priceKaram} Karam to ${order.engineerName} & unlocked full guide/BOM.`,
        'success'
      );
      return true;
    },
    [currentUser.city, currentUser.country, currentUser.district, notifyTaggedUsers, requireAuth, showToast, syncRecordToFirestore]
  );

  const logActiveWorkHours = useCallback(
    async (pinId: string, hours: number, note: string, dateStr?: string): Promise<boolean> => {
      if (!requireAuth('log daily hours on active online work')) return false;
      const fb = firebaseUserRef.current!;
      const pin = mapPinsRef.current.find((p) => p.id === pinId);
      if (!pin || pin.kind !== 'service') return false;
      if (pin.ownerUid !== fb.uid) {
        showToast('Only the worker who pinned this active work can log daily hours.', 'error');
        return false;
      }
      if (pin.payload?.workStatus === 'Completed') {
        showToast('This active work is already marked completed and sent to beneficiaries.', 'info');
        return false;
      }
      const cleanHours = Number(Number(hours).toFixed(2));
      if (!Number.isFinite(cleanHours) || cleanHours < 0.25 || cleanHours > 12) {
        showToast('Enter valid hours between 0.25 and 12 hours per day.', 'error');
        return false;
      }
      const logDate = (dateStr || new Date().toISOString().slice(0, 10)).slice(0, 16);
      const existingLogs = pin.payload?.dailyHourLogs || [];
      const hoursToday = existingLogs
        .filter((l) => l.date === logDate)
        .reduce((s, l) => s + Number(l.hours || 0), 0);
      if (hoursToday + cleanHours > 12.01) {
        showToast(`Daily 12-hour cap reached for ${logDate} (${hoursToday.toFixed(1)}h already logged).`, 'error');
        return false;
      }

      const entry: ActiveWorkHourLog = {
        id: `wh-${Date.now()}`,
        date: logDate,
        hours: cleanHours,
        note: (note || pin.payload?.workFocus || pin.title).trim().slice(0, 240),
        loggedAt: new Date().toISOString(),
      };
      const nextLogs = [...existingLogs, entry];
      const nextTotalHours = Number(nextLogs.reduce((s, l) => s + Number(l.hours || 0), 0).toFixed(2));
      const appScore = pin.payload?.appreciationScore || 5;
      const availScore = Math.max(1, pin.payload?.availabilityScore || 3);
      const nextComputedKaram = Number(((nextTotalHours * appScore) / availScore).toFixed(2));

      const updatedPin: MapPin = {
        ...pin,
        priceKaram: nextComputedKaram,
        payload: {
          workStatus: pin.payload?.workStatus || 'ActiveOnline',
          jobName: pin.payload?.jobName || pin.title,
          serviceWords: pin.payload?.serviceWords || '',
          workFocus: pin.payload?.workFocus || pin.description,
          appreciationScore: appScore,
          availabilityScore: availScore,
          calculatedAvailabilityScore: pin.payload?.calculatedAvailabilityScore,
          availabilityOverrideRequested: pin.payload?.availabilityOverrideRequested,
          dailyHourLogs: nextLogs,
          totalLoggedHours: nextTotalHours,
          computedKaram: nextComputedKaram,
          beneficiaryUids: pin.payload?.beneficiaryUids || [],
          linkedRecognitionId: pin.payload?.linkedRecognitionId,
          completedAt: pin.payload?.completedAt,
        },
      };
      await addOrUpdateMapPin(updatedPin);
      showToast(`Logged ${cleanHours}h on ${logDate} for "${updatedPin.title}".`, 'success');
      return true;
    },
    [addOrUpdateMapPin, requireAuth, showToast]
  );

  const completeActiveWorkAndTagBeneficiaries = useCallback(
    async (params: {
      pinId: string;
      beneficiaryUids: string[];
      appreciationScore: number;
      availabilityScore: number;
      calculatedAvailabilityScore?: number;
      completionNote?: string;
    }): Promise<RecognitionRecord | null> => {
      if (!requireAuth('complete active work and tag beneficiaries for confirmation')) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const pin = mapPinsRef.current.find((p) => p.id === params.pinId);
      if (!pin || pin.kind !== 'service') return null;
      if (pin.ownerUid !== fb.uid) {
        showToast('Only the worker who pinned this active work can complete it.', 'error');
        return null;
      }
      if (pin.payload?.workStatus === 'Completed' && pin.payload?.linkedRecognitionId) {
        showToast('Beneficiaries have already been tagged for this completed job.', 'info');
        return null;
      }

      const cleanBeneficiaries = Array.from(
        new Set(params.beneficiaryUids.filter((id) => Boolean(id) && id !== fb.uid))
      );

      const logs = pin.payload?.dailyHourLogs || [];
      if (logs.length === 0) {
        showToast('Log at least one day of worked hours before completing and saving this job.', 'error');
        return null;
      }

      const totalHours = Number(
        Math.min(360, logs.reduce((s, l) => s + Math.min(12, Math.max(0.25, Number(l.hours || 0))), 0)).toFixed(2)
      );
      const appScore = Math.min(10, Math.max(1, Math.round(params.appreciationScore || pin.payload?.appreciationScore || 5)));
      const availScore = Math.min(10, Math.max(1, Math.round(params.availabilityScore || pin.payload?.availabilityScore || 3)));
      const calcScore = Math.min(
        10,
        Math.max(
          1,
          Math.round(
            params.calculatedAvailabilityScore ??
              pin.payload?.calculatedAvailabilityScore ??
              availScore
          )
        )
      );
      const isOverride = availScore !== calcScore;
      const karamVal = Number(((totalHours * appScore) / availScore).toFixed(2));
      const nowIso = new Date().toISOString();
      const recId = `rec-work-${Date.now()}`;

      const beneficiaryLabels = cleanBeneficiaries.map((bUid) => {
        const u = usersRef.current.find((x) => x.uid === bUid);
        return u ? `Beneficiary: ${u.displayName} (${u.uin})` : `Beneficiary (${bUid})`;
      });

      const taggedIds = [...cleanBeneficiaries];
      const taggedLabels =
        cleanBeneficiaries.length > 0
          ? [...beneficiaryLabels]
          : ['Beneficiary Absent / Not Yet on Platform — Tag Later to Verify'];
      let areaLeaderUid: string | undefined;
      let areaLeaderLabel: string | undefined;

      if (isOverride) {
        const leaderRes = resolveAreaLeaderForScope({
          areaScope: pin.scope,
          currentUser: actor,
          users: usersRef.current,
          peaceCandidates,
          excludeUids: new Set([actor.uid]),
        });
        if (leaderRes) {
          areaLeaderUid = leaderRes.uid;
          areaLeaderLabel = leaderRes.label;
          if (!taggedIds.includes(leaderRes.uid)) {
            taggedIds.push(leaderRes.uid);
          }
          taggedLabels.push(
            `Availability Override (${availScore}/10 vs calc ${calcScore}/10) — ${leaderRes.label}`
          );
        }
      }

      const baseBeneficiaryMin = Math.max(1, Math.floor(cleanBeneficiaries.length / 2) + 1);
      const minConfirm =
        cleanBeneficiaries.length === 0
          ? isOverride && areaLeaderUid
            ? 2
            : 1
          : isOverride && areaLeaderUid && !cleanBeneficiaries.includes(areaLeaderUid)
            ? Math.max(baseBeneficiaryMin + 1, taggedIds.length)
            : baseBeneficiaryMin;

      const logsSummary = logs.map((l) => `${l.date}: ${l.hours}h (${l.note})`).join(' | ');
      const serviceWords =
        pin.payload?.serviceWords ||
        `${pin.scope} ${pin.category.split(/\s+/)[0] || 'Service'} ${(pin.payload?.jobName || pin.title).split(/\s+/)[2] || (pin.payload?.jobName || pin.title).split(/\s+/)[0] || 'Work'}`;
      const rec: RecognitionRecord = {
        id: recId,
        fromUid: actor.uid,
        fromUin: actor.uin,
        fromName: actor.displayName,
        toUid: actor.uid,
        toUin: actor.uin,
        toName: actor.displayName,
        sentiment: 'good',
        appreciationScore: appScore,
        availabilityScore: availScore,
        calculatedAvailabilityScore: calcScore,
        availabilityOverrideRequested: isOverride,
        areaLeaderApprovalUid: areaLeaderUid,
        areaLeaderApprovalLabel: areaLeaderLabel,
        workHours: totalHours,
        karamGenerated: karamVal,
        serviceWords,
        serviceIndustry: pin.category,
        serviceAction: serviceWords.split(/\s+/)[2] || undefined,
        areaScope: pin.scope,
        confirmationTargetType: 'beneficiary',
        confirmationRuleLabel: isOverride
          ? 'Active Work Completed — Tagged Beneficiaries + Area Leader Availability Override Approval'
          : 'Active Work Completed — Tagged Beneficiaries Confirm or Deny',
        taggedConfirmationIds: taggedIds,
        taggedConfirmationLabels: taggedLabels,
        notifiedUids: taggedIds,
        confirmedByUids: [],
        deniedByUids: [],
        requiresMajority: cleanBeneficiaries.length > 1,
        minConfirmationsRequired: minConfirm,
        collusionFlagReason: isOverride
          ? `Availability Override Selected (${availScore}/10 vs calculated ${calcScore}/10): Requires Area Leader approval.`
          : undefined,
        recipientCredited: false,
        noConfirmationNeeded: false,
        confirmationStatus: 'Pending Confirmation',
        workFocus: pin.payload?.workFocus || pin.description,
        dailyHourLogs: logs,
        comment: `${pin.payload?.jobName || pin.title} — ${pin.payload?.workFocus || pin.description}. Daily Logs [${totalHours}h total]: ${logsSummary}${params.completionNote ? `. Note: ${params.completionNote}` : ''}`.slice(0, 1800),
        createdAt: nowIso,
        isMock: false,
      };

      _setRecognitions((prev) => [rec, ...prev]);
      await syncRecordToFirestore('recognition_record', rec.id, rec.serviceWords || pin.title, rec, false, actor.uid);

      const completedPin: MapPin = {
        ...pin,
        priceKaram: karamVal,
        payload: {
          workStatus: 'Completed',
          jobName: pin.payload?.jobName || pin.title,
          serviceWords: rec.serviceWords,
          workFocus: pin.payload?.workFocus || pin.description,
          appreciationScore: appScore,
          availabilityScore: availScore,
          calculatedAvailabilityScore: calcScore,
          availabilityOverrideRequested: isOverride,
          dailyHourLogs: logs,
          totalLoggedHours: totalHours,
          computedKaram: karamVal,
          beneficiaryUids: cleanBeneficiaries,
          linkedRecognitionId: rec.id,
          completedAt: nowIso,
        },
      };
      await addOrUpdateMapPin(completedPin);

      if (taggedIds.length > 0) {
        notifyTaggedUsers(
          taggedIds,
          `Confirm Active Work: ${completedPin.title}`,
          `${actor.displayName} (${actor.uin}) finished ${totalHours}h (${karamVal} K).${isOverride ? ' Includes Area Leader Availability Override approval.' : ''} Confirm or deny if true.`
        );
      }
      showToast(
        cleanBeneficiaries.length > 0
          ? `Active work completed (${totalHours}h · ${karamVal} K) and sent to ${cleanBeneficiaries.length} beneficiary(ies)${isOverride ? ' + Area Leader for Availability Override approval' : ''}.`
          : `Active work completed (${totalHours}h · ${karamVal} K) and saved in Unverified Karam. Tag beneficiary(ies) later whenever you want to verify it.`,
        'success'
      );
      return rec;
    },
    [addOrUpdateMapPin, currentUser, notifyTaggedUsers, peaceCandidates, requireAuth, showToast, syncRecordToFirestore]
  );

  const tagVerifierLater = useCallback(
    async (recId: string, verifierUids: string[]): Promise<boolean> => {
      if (!requireAuth('tag a verifier to verify your Unverified Karam')) return false;
      const fb = firebaseUserRef.current!;
      const rec = recognitionsRef.current.find((r) => r.id === recId);
      if (!rec) return false;
      if (rec.noConfirmationNeeded) return false;
      if (rec.fromUid !== fb.uid) {
        showToast('Only the creator of this unverified service log can attach verifiers.', 'error');
        return false;
      }
      if (rec.confirmationStatus !== 'Pending Confirmation') {
        showToast(`This service log is already ${rec.confirmationStatus} and cannot be re-tagged.`, 'info');
        return false;
      }
      if ((rec.confirmedByUids?.length || 0) > 0 || (rec.deniedByUids?.length || 0) > 0) {
        showToast('Cannot change tagged verifiers after a vote has already been cast.', 'error');
        return false;
      }

      const cleanVerifiers = Array.from(
        new Set(
          verifierUids.filter((id) => {
            if (!id || id === fb.uid || id === rec.fromUid) return false;
            if (rec.fromUid === rec.toUid && id === rec.toUid) return false;
            const u = usersRef.current.find((x) => x.uid === id);
            return Boolean(u && !u.isBlocked);
          })
        )
      ).slice(0, 45);

      if (cleanVerifiers.length === 0) {
        showToast('Select at least 1 valid independent member on the platform to tag.', 'error');
        return false;
      }

      const labelPrefix = rec.confirmationTargetType === 'beneficiary' ? 'Beneficiary' : 'Person';
      const nextIds = [...cleanVerifiers];
      const nextLabels = cleanVerifiers.map((uid) => {
        const u = usersRef.current.find((x) => x.uid === uid);
        return u ? `${labelPrefix}: ${u.displayName} (${u.uin})` : `${labelPrefix} (${uid})`;
      });

      const hasOverrideLeader =
        Boolean(rec.availabilityOverrideRequested) &&
        Boolean(rec.areaLeaderApprovalUid) &&
        rec.areaLeaderApprovalUid !== fb.uid &&
        !nextIds.includes(rec.areaLeaderApprovalUid!);

      if (hasOverrideLeader && rec.areaLeaderApprovalUid) {
        nextIds.push(rec.areaLeaderApprovalUid);
        nextLabels.push(
          `Availability Override Approval — ${rec.areaLeaderApprovalLabel || rec.areaLeaderApprovalUid}`
        );
      }

      const baseMin = cleanVerifiers.length > 1 ? Math.floor(cleanVerifiers.length / 2) + 1 : 1;
      const nextMin = hasOverrideLeader ? Math.max(baseMin + 1, nextIds.length) : baseMin;
      const nextRequiresMajority = cleanVerifiers.length > 1;
      const nextRuleLabel =
        rec.confirmationRuleLabel ||
        (rec.confirmationTargetType === 'beneficiary'
          ? 'Active Work Completed — Tagged Beneficiaries Confirm or Deny'
          : 'Tagged Person Confirms or Denies');
      const nowIso = new Date().toISOString();

      if (!rec.isMock) {
        try {
          await updateDoc(doc(db, 'platform_records', recId), {
            'payload.taggedConfirmationIds': nextIds,
            'payload.taggedConfirmationLabels': nextLabels,
            'payload.notifiedUids': nextIds,
            'payload.requiresMajority': nextRequiresMajority,
            'payload.minConfirmationsRequired': nextMin,
            'payload.confirmationRuleLabel': nextRuleLabel,
            updatedAt: nowIso,
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `platform_records/${recId}`);
          return false;
        }
      }

      const updatedRec: RecognitionRecord = {
        ...rec,
        taggedConfirmationIds: nextIds,
        taggedConfirmationLabels: nextLabels,
        notifiedUids: nextIds,
        requiresMajority: nextRequiresMajority,
        minConfirmationsRequired: nextMin,
        confirmationRuleLabel: nextRuleLabel,
      };
      _setRecognitions((prev) => prev.map((r) => (r.id === recId ? updatedRec : r)));

      const linkedPin = mapPinsRef.current.find(
        (p) => p.kind === 'service' && p.payload?.linkedRecognitionId === recId
      );
      if (linkedPin && linkedPin.payload) {
        void addOrUpdateMapPin({
          ...linkedPin,
          payload: {
            ...linkedPin.payload,
            beneficiaryUids: cleanVerifiers,
          },
        });
      }

      notifyTaggedUsers(
        nextIds,
        `Confirm Service Log: ${rec.serviceWords || rec.workFocus || 'Completed Service'}`,
        `${rec.fromName} (${rec.fromUin}) tagged you to verify ${rec.workHours}h (${rec.karamGenerated} K). Confirm or deny if true.`
      );
      showToast(
        `Tagged ${cleanVerifiers.length} verifier${cleanVerifiers.length === 1 ? '' : 's'} — notification sent to verify your Unverified Karam.`,
        'success'
      );
      return true;
    },
    [addOrUpdateMapPin, notifyTaggedUsers, requireAuth, showToast]
  );

  const voteServiceRecognition = useCallback(
    async (recId: string, decision: 'confirm' | 'deny'): Promise<boolean> => {
      if (!requireAuth('confirm or deny a service log')) return false;
      const fb = firebaseUserRef.current!;
      const rec = recognitionsRef.current.find((r) => r.id === recId);
      if (!rec) return false;
      if (rec.noConfirmationNeeded) return false;
      const isSelfOrBeneficiaryLog = rec.fromUid === rec.toUid || rec.confirmationTargetType === 'beneficiary';
      if ((!isSelfOrBeneficiaryLog && rec.fromUid === fb.uid) || (isSelfOrBeneficiaryLog && (rec.fromUid === fb.uid || rec.toUid === fb.uid))) {
        showToast('Security Policy: You cannot vote on your own service log.', 'error');
        return false;
      }
      if (rec.confirmationStatus === 'Authenticated' || rec.confirmationStatus === 'Denied') {
        showToast(`This service log is locked as ${rec.confirmationStatus}.`, 'info');
        return false;
      }
      if (Array.isArray(rec.taggedConfirmationIds) && !rec.taggedConfirmationIds.includes(fb.uid)) {
        showToast('Only designated tagged verifiers can vote on this service log.', 'error');
        return false;
      }

      const updated = applyConfirmationVote(rec, fb.uid, decision);
      const nowIso = new Date().toISOString();
      const voteId = `${recId}_${fb.uid}`;

      const firestorePayload: Record<string, unknown> = {
        ...updated,
      };

      if (!rec.isMock) {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'service_votes', voteId), {
            id: voteId,
            recId,
            voterUid: fb.uid,
            decision,
            createdAt: nowIso,
          });
          batch.update(doc(db, 'platform_records', recId), {
            payload: stripUndefinedDeep(firestorePayload),
            updatedAt: nowIso,
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `platform_records/${recId}`);
          return false;
        }
      }

      _setRecognitions((prev) => prev.map((r) => (r.id === recId ? updated : r)));

      const denyCount = updated.deniedByUids?.length || 0;
      const confirmCount = updated.confirmedByUids?.length || 0;
      if (updated.confirmationStatus === 'Denied' && denyCount > confirmCount) {
        const autoRepId = `rep-deny-${rec.id}`;
        const autoRep: AdminReport = {
          id: autoRepId,
          reporterUin: 'SYSTEM-AUTO',
          targetType: 'ServiceLog',
          targetId: rec.id,
          targetTitle: (updated.serviceWords || updated.comment || `Service Log ${rec.id}`).slice(0, 240),
          reason: `Auto-reported: Denials (${denyCount}) exceeded confirmations (${confirmCount}) for ${updated.toName} (${updated.toUin}).`,
          status: 'Open',
          createdAt: nowIso,
        };
        _setReports((prev) => [autoRep, ...prev.filter((r) => r.id !== autoRepId)]);
        if (!rec.isMock) {
          void setDoc(doc(db, 'reports', autoRepId), {
            ...autoRep,
            reporterUid: fb.uid,
          }).catch((err) => console.error('Auto-report write warning:', err));
        }
      }

      if (
        updated.confirmationStatus === 'Authenticated' &&
        (updated.collusionFlagReason || updated.karamGenerated >= 15)
      ) {
        const flagRepId = `rep-flag-${rec.id}`;
        const flagRep: AdminReport = {
          id: flagRepId,
          reporterUin: 'SYSTEM-AUTO',
          targetType: 'ServiceLog',
          targetId: rec.id,
          targetTitle: (updated.serviceWords || updated.comment || `Service Log ${rec.id}`).slice(0, 240),
          reason: `Verified service log (+${updated.karamGenerated} K for ${updated.toName}) released without escrow hold. ${updated.collusionFlagReason || 'High-value log (>=15 K): Admin notified for review.'}`.slice(0, 500),
          status: 'Open',
          createdAt: nowIso,
        };
        _setReports((prev) => [flagRep, ...prev.filter((r) => r.id !== flagRepId)]);
        if (!rec.isMock) {
          void setDoc(doc(db, 'reports', flagRepId), {
            ...flagRep,
            reporterUid: fb.uid,
          }).catch((err) => console.error('Admin notice write warning:', err));
        }
      }

      showToast(
        updated.confirmationStatus === 'Authenticated'
          ? `Authenticated! ${updated.toName} can now immediately claim +${updated.karamGenerated} K${updated.collusionFlagReason || updated.karamGenerated >= 15 ? ' (Admin notified for review).' : '.'}`
          : updated.confirmationStatus === 'Denied'
            ? 'Service log denied, locked, and automatically reported to Admin.'
            : decision === 'confirm'
              ? 'Recorded your confirmation vote.'
              : 'Recorded your denial vote.',
        decision === 'confirm' ? 'success' : 'info'
      );
      return true;
    },
    [requireAuth, showToast]
  );

  const claimVerifiedKaram = useCallback(
    async (recId: string): Promise<boolean> => {
      if (!requireAuth('claim verified Karam payout')) return false;
      const fb = firebaseUserRef.current!;
      const rec = recognitionsRef.current.find((r) => r.id === recId);
      if (!rec) return false;
      if (rec.toUid !== fb.uid) {
        showToast('Only the verified recipient can claim this Karam payout.', 'error');
        return false;
      }
      if (rec.confirmationStatus !== 'Authenticated' || rec.karamGenerated <= 0) {
        showToast('This log must reach Authenticated confirmation before claiming Karam.', 'error');
        return false;
      }
      if (rec.recipientCredited) {
        showToast('This Karam reward has already been claimed.', 'info');
        return false;
      }

      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const claimId = `claim_recognition_${rec.id}_${fb.uid}`;
      const nowIso = new Date().toISOString();
      const updatedRec: RecognitionRecord = { ...rec, recipientCredited: true };
      let finalBal = Number((actor.balanceKaram + rec.karamGenerated).toFixed(2));
      let claimedAmount = rec.karamGenerated;

      if (!rec.isMock) {
        try {
          const result = await runTransaction(db, async (trx) => {
            const privRef = doc(db, 'users_private', fb.uid);
            const recRef = doc(db, 'platform_records', rec.id);
            const [privSnap, recSnap] = await Promise.all([trx.get(privRef), trx.get(recRef)]);

            if (!recSnap.exists()) {
              throw new Error('This service log no longer exists in Firestore.');
            }
            const livePayload = recSnap.data()?.payload as (RecognitionRecord & { claimableAfterTs?: unknown }) | undefined;
            if (!livePayload || livePayload.confirmationStatus !== 'Authenticated') {
              throw new Error('This log must reach Authenticated confirmation before claiming Karam.');
            }
            if (livePayload.recipientCredited) {
              return { alreadyClaimed: true as const, nextBal: 0, amount: 0 };
            }
            const liveAmount = Number(livePayload.karamGenerated || rec.karamGenerated || 0);
            if (!Number.isFinite(liveAmount) || liveAmount <= 0) {
              throw new Error('Invalid Karam amount on this service log.');
            }
            if (!privSnap.exists()) {
              throw new Error('Your wallet profile is still initializing. Please reload and try again.');
            }
            const privData = privSnap.data() as { balanceKaram?: number; uin?: string; email?: string };
            const liveBal = typeof privData.balanceKaram === 'number' ? privData.balanceKaram : 0;
            const nextBal = Number((liveBal + liveAmount).toFixed(2));

            trx.set(doc(db, 'karam_claims', claimId), {
              id: claimId,
              claimantUid: fb.uid,
              sourceType: 'recognition',
              sourceId: rec.id,
              amountKaram: liveAmount,
              createdAt: nowIso,
            });
            trx.set(
              privRef,
              {
                uid: fb.uid,
                uin: privData.uin || actor.uin,
                email: (privData.email || fb.email || actor.email).slice(0, 200),
                balanceKaram: nextBal,
                lastCreditClaimId: claimId,
                updatedAt: nowIso,
              },
              { merge: true }
            );
            // Dot-notation update touches ONLY payload.recipientCredited so claimableAfterTs and all other keys stay intact.
            trx.update(recRef, {
              'payload.recipientCredited': true,
              updatedAt: nowIso,
            });

            return { alreadyClaimed: false as const, nextBal, amount: liveAmount };
          });

          if (result.alreadyClaimed) {
            autoClaimedRecIdsRef.current.add(rec.id);
            _setRecognitions((prev) => prev.map((r) => (r.id === recId ? updatedRec : r)));
            showToast('This Karam reward has already been claimed.', 'info');
            return false;
          }
          finalBal = result.nextBal;
          claimedAmount = result.amount;
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('Authenticated confirmation') || msg.includes('still initializing')) {
            showToast(msg, 'info');
          } else {
            handleFirestoreError(err, OperationType.CREATE, `karam_claims/${claimId}`);
          }
          return false;
        }
      }

      autoClaimedRecIdsRef.current.add(rec.id);
      usersRef.current = usersRef.current.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: finalBal } : u));
      _setUsers((prev) => prev.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: finalBal } : u)));
      _setRecognitions((prev) => prev.map((r) => (r.id === recId ? updatedRec : r)));
      showToast(`Claimed +${claimedAmount} Spendable Karam!`, 'success');
      return true;
    },
    [currentUser, requireAuth, showToast]
  );

  // Automatically credit verified service logs immediately when they arrive live in state (once per log ID).
  useEffect(() => {
    if (!isSignedIn || !currentUser.uid) return;
    const readyRec = recognitions.find(
      (r) =>
        !r.isMock &&
        r.toUid === currentUser.uid &&
        r.confirmationStatus === 'Authenticated' &&
        !r.recipientCredited &&
        r.karamGenerated > 0 &&
        !autoClaimedRecIdsRef.current.has(r.id)
    );
    if (!readyRec) return;
    autoClaimedRecIdsRef.current.add(readyRec.id);
    void claimVerifiedKaram(readyRec.id);
  }, [claimVerifiedKaram, currentUser.uid, isSignedIn, recognitions]);

  const reconcilePendingKaram = useCallback(async (): Promise<number> => {
    if (!requireAuth('sync and claim verified Karam payouts')) return 0;
    const fb = firebaseUserRef.current!;
    const uid = fb.uid;
    const actor = usersRef.current.find((u) => u.uid === uid) || currentUser;

    const [myClaimsSnap, inLedgerSnap, recSnap, myQaContribSnap, myQaSubjectAppsSnap] = await Promise.all([
      getDocs(query(collection(db, 'karam_claims'), where('claimantUid', '==', uid), limit(200))).catch(() => null),
      getDocs(query(collection(db, 'ledger'), where('toUid', '==', uid), limit(100))).catch(() => null),
      getDocs(query(collection(db, 'platform_records'), where('domain', '==', 'recognition_record'), limit(200))).catch(() => null),
      getDocs(query(collection(db, 'qa_contributions'), where('contributorUid', '==', uid), limit(150))).catch(() => null),
      getDocs(query(collection(db, 'qa_subject_applications'), where('applicantUid', '==', uid), limit(150))).catch(() => null),
    ]);
    const claimedIds = new Set<string>(
      myClaimsSnap && !myClaimsSnap.empty ? myClaimsSnap.docs.map((d) => d.id) : []
    );
    const inLedger = inLedgerSnap && !inLedgerSnap.empty
      ? inLedgerSnap.docs.map((d) => d.data() as LedgerTransaction)
      : [];
    const loadedRecs = recSnap && !recSnap.empty
      ? recSnap.docs
          .map((d) => {
            const p = d.data()?.payload as (RecognitionRecord & { claimableAfterTs?: unknown }) | undefined;
            if (!p) return null;
            return {
              ...p,
              claimableAfter: toIsoDate(p.claimableAfterTs) || p.claimableAfter,
            } as RecognitionRecord;
          })
          .filter((x): x is RecognitionRecord => Boolean(x))
      : [];
    const loadedQaContribs = myQaContribSnap && !myQaContribSnap.empty
      ? myQaContribSnap.docs.map((d) => d.data() as QaResearchContribution)
      : qaContributionsRef.current.filter((c) => c.contributorUid === uid);
    const loadedQaSubjectApps = myQaSubjectAppsSnap && !myQaSubjectAppsSnap.empty
      ? myQaSubjectAppsSnap.docs.map((d) => d.data() as QaSubjectApplication)
      : qaSubjectApplicationsRef.current.filter((a) => a.applicantUid === uid);

    if (inLedger.length > 0) {
      _setLedger((prev) => {
        const ids = new Set(inLedger.map((t) => t.id));
        return [...inLedger, ...prev.filter((t) => !ids.has(t.id))];
      });
    }
    if (loadedRecs.length > 0) {
      _setRecognitions((prev) => {
        const ids = new Set(loadedRecs.map((x) => x.id));
        return [...loadedRecs, ...prev.filter((x) => !ids.has(x.id))];
      });
    }

    interface ClaimJob {
      claimId: string;
      sourceType: 'recognition' | 'ledger_transfer' | 'p2p_release' | 'p2p_refund' | 'engineering_release' | 'forces_reward' | 'qa_contribution_reward' | 'qa_subject_reward';
      sourceId: string;
      amountKaram: number;
      recordPatch?: { domain: 'p2p_exchange' | 'engineering_order' | 'recognition_record' | 'peace_task'; flagField: string; updatedPayload: unknown };
      qaContributionId?: string;
      qaSubjectAppId?: string;
      assignedSubjectId?: string;
    }
    const jobs: ClaimJob[] = [];
    const nowMs = Date.now();

    const recPoolMap = new Map<string, RecognitionRecord>();
    recognitionsRef.current.forEach((r) => recPoolMap.set(r.id, r));
    loadedRecs.forEach((r) => recPoolMap.set(r.id, r));

    for (const rec of recPoolMap.values()) {
      if (
        !rec.isMock &&
        rec.toUid === uid &&
        rec.confirmationStatus === 'Authenticated' &&
        !rec.recipientCredited &&
        rec.karamGenerated > 0
      ) {
        const cid = `claim_recognition_${rec.id}_${uid}`;
        if (!claimedIds.has(cid)) {
          jobs.push({
            claimId: cid,
            sourceType: 'recognition',
            sourceId: rec.id,
            amountKaram: rec.karamGenerated,
            recordPatch: { domain: 'recognition_record', flagField: 'recipientCredited', updatedPayload: { ...rec, recipientCredited: true } },
          });
        }
      }
    }
    for (const tx of inLedger) {
      if (tx.toUid === uid && tx.fromUid !== uid && tx.amountKaram > 0 && !tx.isMock && CLAIMABLE_LEDGER_TYPES.has(tx.type)) {
        const cid = `claim_ledger_${tx.id}_${uid}`;
        if (!claimedIds.has(cid)) {
          jobs.push({ claimId: cid, sourceType: 'ledger_transfer', sourceId: tx.id, amountKaram: tx.amountKaram });
        }
      }
    }
    for (const ord of p2pOrdersRef.current) {
      if ((ord.status === 'Completed' || ord.status === 'SettledReleaseBuyer') && ord.buyerUid === uid && !ord.buyerPrivCredited) {
        const cid = `claim_p2prel_${ord.id}_${uid}`;
        if (!claimedIds.has(cid)) {
          jobs.push({
            claimId: cid,
            sourceType: 'p2p_release',
            sourceId: ord.id,
            amountKaram: ord.karamAmount,
            recordPatch: { domain: 'p2p_exchange', flagField: 'buyerPrivCredited', updatedPayload: { ...ord, buyerPrivCredited: true } },
          });
        }
      } else if (ord.status === 'SettledRefundSeller' && ord.sellerUid === uid && !ord.sellerPrivRefunded) {
        const cid = `claim_p2pref_${ord.id}_${uid}`;
        if (!claimedIds.has(cid)) {
          jobs.push({
            claimId: cid,
            sourceType: 'p2p_refund',
            sourceId: ord.id,
            amountKaram: ord.karamAmount,
            recordPatch: { domain: 'p2p_exchange', flagField: 'sellerPrivRefunded', updatedPayload: { ...ord, sellerPrivRefunded: true } },
          });
        }
      }
    }
    for (const ord of engineeringOrdersRef.current) {
      if (ord.status === 'FulfillmentConfirmed' && ord.engineerUid === uid && !ord.engineerPrivCredited) {
        const cid = `claim_eng_${ord.id}_${uid}`;
        if (!claimedIds.has(cid)) {
          jobs.push({
            claimId: cid,
            sourceType: 'engineering_release',
            sourceId: ord.id,
            amountKaram: ord.priceKaram,
            recordPatch: { domain: 'engineering_order', flagField: 'engineerPrivCredited', updatedPayload: { ...ord, engineerPrivCredited: true } },
          });
        }
      }
    }
    for (const task of peaceTasksRef.current) {
      if (
        !task.isMock &&
        task.status === 'Rewarded' &&
        task.assigneeUid === uid &&
        task.leaderUid !== uid &&
        !task.assigneePrivCredited &&
        typeof task.rewardKaram === 'number' &&
        task.rewardKaram > 0
      ) {
        const cid = `claim_force_${task.id}_${uid}`;
        if (!claimedIds.has(cid)) {
          jobs.push({
            claimId: cid,
            sourceType: 'forces_reward',
            sourceId: task.id,
            amountKaram: task.rewardKaram,
            recordPatch: { domain: 'peace_task', flagField: 'assigneePrivCredited', updatedPayload: { ...task, assigneePrivCredited: true } },
          });
        }
      }
    }
    for (const contrib of loadedQaContribs) {
      if (
        !contrib.isMock &&
        contrib.status === 'Approved' &&
        contrib.contributorUid === uid &&
        !contrib.rewardClaimed &&
        contrib.rewardKaram > 0
      ) {
        const cid = `claim_qacontrib_${contrib.id}_${uid}`;
        if (!claimedIds.has(cid)) {
          jobs.push({
            claimId: cid,
            sourceType: 'qa_contribution_reward',
            sourceId: contrib.id,
            amountKaram: contrib.rewardKaram,
            qaContributionId: contrib.id,
          });
        }
      }
    }
    for (const app of loadedQaSubjectApps) {
      if (
        !app.isMock &&
        (app.status === 'Approved' || app.status === 'Withdrawn') &&
        app.applicantUid === uid &&
        !app.rewardClaimed &&
        app.awardedKaram > 0
      ) {
        const cid = `claim_qasubj_${app.id}_${uid}`;
        if (!claimedIds.has(cid)) {
          jobs.push({
            claimId: cid,
            sourceType: 'qa_subject_reward',
            sourceId: app.id,
            amountKaram: app.awardedKaram,
            qaSubjectAppId: app.id,
            assignedSubjectId: app.assignedSubjectId,
          });
        }
      }
    }

    let runningBal = actor.balanceKaram;
    let totalClaimed = 0;
    let failedCount = 0;
    for (const job of jobs) {
      try {
        const nowIso = new Date().toISOString();
        const committedBal = await runTransaction(db, async (trx) => {
          const privRef = doc(db, 'users_private', uid);
          const privSnap = await trx.get(privRef);
          if (!privSnap.exists()) return null;
          const privData = privSnap.data() as { balanceKaram?: number; uin?: string; email?: string };
          const liveBal = typeof privData.balanceKaram === 'number' ? privData.balanceKaram : 0;
          const nextBal = Number((liveBal + job.amountKaram).toFixed(2));
          if (job.recordPatch) {
            const recSnapTx = await trx.get(doc(db, 'platform_records', job.sourceId));
            if (!recSnapTx.exists()) return null;
            const livePayload = recSnapTx.data()?.payload as Record<string, unknown> | undefined;
            if (livePayload && livePayload[job.recordPatch.flagField] === true) {
              return null;
            }
          }
          trx.set(doc(db, 'karam_claims', job.claimId), {
            id: job.claimId,
            claimantUid: uid,
            sourceType: job.sourceType,
            sourceId: job.sourceId,
            amountKaram: job.amountKaram,
            createdAt: nowIso,
          });
          trx.set(
            privRef,
            {
              uid,
              uin: privData.uin || actor.uin,
              email: (privData.email || fb.email || actor.email).slice(0, 200),
              balanceKaram: nextBal,
              lastCreditClaimId: job.claimId,
              updatedAt: nowIso,
            },
            { merge: true }
          );
          if (job.recordPatch) {
            trx.update(doc(db, 'platform_records', job.sourceId), {
              [`payload.${job.recordPatch.flagField}`]: true,
              updatedAt: nowIso,
            });
          }
          if (job.qaContributionId) {
            trx.update(doc(db, 'qa_contributions', job.qaContributionId), {
              rewardClaimed: true,
              rewardClaimedAt: nowIso,
              updatedAt: nowIso,
            });
          }
          if (job.qaSubjectAppId) {
            trx.update(doc(db, 'qa_subject_applications', job.qaSubjectAppId), {
              rewardClaimed: true,
              rewardClaimedAt: nowIso,
              updatedAt: nowIso,
            });
            if (job.assignedSubjectId) {
              trx.update(doc(db, 'qa_test_subjects', job.assignedSubjectId), {
                rewardClaimed: true,
              });
            }
          }
          return nextBal;
        });
        if (committedBal === null) continue;
        runningBal = committedBal;
        totalClaimed = Number((totalClaimed + job.amountKaram).toFixed(2));
        if (job.recordPatch?.domain === 'recognition_record') {
          const rUpd = job.recordPatch.updatedPayload as RecognitionRecord;
          autoClaimedRecIdsRef.current.add(rUpd.id);
          _setRecognitions((prev) => prev.map((r) => (r.id === rUpd.id ? rUpd : r)));
        } else if (job.recordPatch?.domain === 'p2p_exchange') {
          const pUpd = job.recordPatch.updatedPayload as P2PExchangeOrder;
          _setP2pOrders((prev) => prev.map((o) => (o.id === pUpd.id ? pUpd : o)));
        } else if (job.recordPatch?.domain === 'engineering_order') {
          const eUpd = job.recordPatch.updatedPayload as EngineeringOrder;
          _setEngineeringOrders((prev) => prev.map((o) => (o.id === eUpd.id ? eUpd : o)));
        } else if (job.recordPatch?.domain === 'peace_task') {
          const tUpd = job.recordPatch.updatedPayload as PeaceForceTask;
          _setPeaceTasks((prev) => prev.map((t) => (t.id === tUpd.id ? tUpd : t)));
        } else if (job.qaContributionId) {
          const qId = job.qaContributionId;
          _setQaContributions((prev) =>
            prev.map((c) => (c.id === qId ? { ...c, rewardClaimed: true, rewardClaimedAt: nowIso, updatedAt: nowIso } : c))
          );
        } else if (job.qaSubjectAppId) {
          const appId = job.qaSubjectAppId;
          const subjId = job.assignedSubjectId;
          _setQaSubjectApplications((prev) =>
            prev.map((a) => (a.id === appId ? { ...a, rewardClaimed: true, rewardClaimedAt: nowIso, updatedAt: nowIso } : a))
          );
          if (subjId) {
            _setQaSubjects((prev) => prev.map((s) => (s.id === subjId ? { ...s, rewardClaimed: true } : s)));
          }
        }
      } catch (claimErr) {
        failedCount += 1;
        console.warn('Reconcile claim failed:', job.claimId, claimErr);
      }
    }

    if (totalClaimed > 0) {
      usersRef.current = usersRef.current.map((u) => (u.uid === uid ? { ...u, balanceKaram: runningBal } : u));
      _setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, balanceKaram: runningBal } : u)));
      showToast(`Synced & claimed +${totalClaimed} verified Spendable Karam!`, 'success');
    } else if (failedCount > 0) {
      showToast(`${failedCount} verified payout(s) could not be claimed yet. Please check the escrow hold or retry.`, 'error');
    } else {
      showToast('Wallet synced — no new ready Karam payouts pending right now.', 'info');
    }
    return totalClaimed;
  }, [currentUser, requireAuth, showToast]);

  const adminApproveDoctor = useCallback(
    async (doctorProfileId: string, decision: 'Approved' | 'Rejected') => {
      if (!isAdminRef.current) {
        showToast(`Restricted: Only administrator (${PRIMARY_ADMIN_EMAIL}) can approve doctor licenses.`, 'error');
        return;
      }
      const fb = firebaseUserRef.current!;
      const docProf = doctorProfilesRef.current.find((d) => d.id === doctorProfileId);
      if (!docProf) return;
      const nowIso = new Date().toISOString();
      const updatedDoc: DoctorProfile = {
        ...docProf,
        verificationStatus: decision,
        verifiedByAdminEmail: fb.email || PRIMARY_ADMIN_EMAIL,
      };
      _setDoctorProfiles((prev) => prev.map((d) => (d.id === doctorProfileId ? updatedDoc : d)));
      await syncRecordToFirestore(
        'doctor_profile',
        updatedDoc.id,
        updatedDoc.doctorName,
        updatedDoc,
        Boolean(updatedDoc.isMock),
        updatedDoc.doctorUid
      );

      const docUser = usersRef.current.find((u) => u.uid === docProf.doctorUid);
      if (docUser) {
        const nextRoles =
          decision === 'Approved'
            ? Array.from(new Set([...(docUser.roles || ['member']), 'doctor']))
            : (docUser.roles || ['member']).filter((r) => r !== 'doctor');
        _setUsers((prev) => prev.map((u) => (u.uid === docProf.doctorUid ? { ...u, roles: nextRoles } : u)));
        if (!docUser.isMock) {
          void setDoc(
            doc(db, 'users_public', docProf.doctorUid),
            { roles: nextRoles, updatedAt: nowIso },
            { merge: true }
          ).catch(() => {});
        }
      }
      notifyTaggedUsers(
        [docProf.doctorUid],
        `Medical Certification ${decision}`,
        `Admin reviewed your medical license (${docProf.certification?.licenseNumber || 'Registry'}): ${decision}.`
      );
      showToast(`${docProf.doctorName} doctor certification ${decision.toLowerCase()}.`, decision === 'Approved' ? 'success' : 'info');
    },
    [notifyTaggedUsers, showToast, syncRecordToFirestore]
  );

  const adminGraduateTrialCredit = useCallback(
    async (targetUid: string) => {
      if (!isAdminRef.current) {
        showToast(`Restricted: Only administrator (${PRIMARY_ADMIN_EMAIL}) can graduate trial credits.`, 'error');
        return;
      }
      const target = usersRef.current.find((u) => u.uid === targetUid);
      if (!target) return;
      const trialAmt = Number(target.lockedTrialKaram || 0);
      if (trialAmt <= 0) {
        showToast(`${target.displayName} has 0 locked trial credits remaining.`, 'info');
        return;
      }
      const nowIso = new Date().toISOString();
      const nextSpendable = Number((target.balanceKaram + trialAmt).toFixed(2));
      _setUsers((prev) =>
        prev.map((u) =>
          u.uid === targetUid ? { ...u, balanceKaram: nextSpendable, lockedTrialKaram: 0, isVerified: true } : u
        )
      );
      if (!target.isMock) {
        try {
          const batch = writeBatch(db);
          batch.set(
            doc(db, 'users_private', targetUid),
            {
              uid: targetUid,
              uin: target.uin,
              email: (target.email || '').slice(0, 200),
              balanceKaram: nextSpendable,
              lockedTrialKaram: 0,
              updatedAt: nowIso,
            },
            { merge: true }
          );
          batch.set(
            doc(db, 'users_public', targetUid),
            { isVerified: true, updatedAt: nowIso },
            { merge: true }
          );
          await batch.commit();
        } catch (err) {
          console.error('Trial graduation error:', err);
        }
      }
      showToast(`Graduated ${trialAmt} Trial Credits -> Spendable Karam & Verified ${target.displayName}.`, 'success');
    },
    [showToast]
  );

  const adminDeleteAllMockData = useCallback(async () => {
    if (!isAdminRef.current) {
      showToast(`Restricted: Only administrator (${PRIMARY_ADMIN_EMAIL}) can delete mock data.`, 'error');
      return;
    }

    if (configSyncTimerRef.current) {
      window.clearTimeout(configSyncTimerRef.current);
      configSyncTimerRef.current = null;
    }

    const nowMs = Date.now();
    try {
      localStorage.setItem(MOCK_DISABLED_STORAGE_KEY, 'true');
      localStorage.setItem(MOCK_DISABLED_AT_KEY, String(nowMs));
      localStorage.removeItem('akrmna_user_cache_admin-1');
      localStorage.removeItem('akrmna_user_cache_user-2');
    } catch {
      // ignore storage quota errors
    }

    _setUsers((prev) => prev.filter((u) => !isMockUserEntry(u)));
    _setMapPins((prev) => prev.filter((p) => !isMockRecordEntry(p, SEED_MAP_PIN_ID_SET)));
    _setNewsPosts((prev) => prev.filter((n) => !isMockRecordEntry(n)));
    _setRooms((prev) => prev.filter((r) => !isMockRecordEntry(r)));
    _setPeaceRecords((prev) => prev.filter((p) => !isMockRecordEntry(p)));
    _setPeaceCandidates((prev) => prev.filter((c) => !c.isMock && c.uid !== 'admin-1' && c.uid !== 'user-2'));
    _setPeaceForces((prev) => prev.filter((f) => !isMockRecordEntry(f)));
    _setPeaceTasks((prev) => prev.filter((t) => !isMockRecordEntry(t)));
    _setInterestPosts((prev) => prev.filter((i) => !isMockRecordEntry(i)));
    _setInterestResponses((prev) => prev.filter((ir) => !isMockRecordEntry(ir)));
    _setEducationLessons((prev) => prev.filter((e) => !isMockRecordEntry(e)));
    _setAiFunctions((prev) => prev.filter((f) => !isMockRecordEntry(f)));
    _setPhysicalProducts((prev) => prev.filter((p) => !isMockRecordEntry(p)));
    _setEngineeringOrders((prev) => prev.filter((o) => !isMockRecordEntry(o)));
    _setAolDevices((prev) => prev.filter((d) => !isMockRecordEntry(d)));
    _setAolWorkflows((prev) => prev.filter((w) => !isMockRecordEntry(w)));
    _setHealthGuides((prev) => prev.filter((h) => !isMockRecordEntry(h)));
    _setDoctorProfiles((prev) => prev.filter((d) => !isMockRecordEntry(d)));
    _setAssociations((prev) => prev.filter((a) => !isMockRecordEntry(a)));
    _setMarketplaceListings((prev) => prev.filter((m) => !isMockRecordEntry(m)));
    _setLogisticsProviders((prev) => prev.filter((l) => !isMockRecordEntry(l)));
    _setDeliveryOrders((prev) => prev.filter((o) => !isMockRecordEntry(o)));
    _setLedger((prev) => prev.filter((t) => !isMockRecordEntry(t, SEED_LEDGER_ID_SET)));
    _setSavedBatches((prev) => prev.filter((b) => !isMockRecordEntry(b)));
    _setRecognitions((prev) => prev.filter((r) => !isMockRecordEntry(r)));
    _setP2pOrders((prev) => prev.filter((o) => !isMockRecordEntry(o)));
    _setQaEntries((prev) => prev.filter((x) => !x.isMock));
    _setQaProjects((prev) => prev.filter((x) => !x.isMock));
    _setQaSubjects((prev) => prev.filter((x) => !x.isMock));
    _setQaSubjectApplications((prev) => prev.filter((x) => !x.isMock));
    _setQaSubjectContacts((prev) => prev.filter((x) => !x.isMock));
    _setQaResults((prev) => prev.filter((x) => !x.isMock));
    _setQaTestimonies((prev) => prev.filter((x) => !x.isMock));
    _setQaReviews((prev) => prev.filter((x) => !x.isMock));
    _setQaContributions((prev) => prev.filter((x) => !x.isMock));
    _setQaInventions((prev) => prev.filter((x) => !x.isMock));
    _setQaLicenses((prev) => prev.filter((x) => !x.isMock));
    _setQaRoyaltyPayouts((prev) => prev.filter((x) => !x.isMock));
    _setQaCertificates((prev) => prev.filter((x) => !x.isMock));
    _setReports((prev) => prev.filter((r) => r.reporterUin !== 'UIN-2' && !SEED_RECORD_ID_SET.has(r.targetId)));

    const nextCfg: AdminConfig = {
      ...adminConfigRef.current,
      mockDataDisabled: true,
      delegates: (adminConfigRef.current.delegates || []).filter(
        (d) => !d.isMock && d.uid !== 'user-2' && !d.email?.toLowerCase().includes('layla.alharbi@akrmna')
      ),
      successorEmail:
        adminConfigRef.current.successorEmail === 'layla.alharbi@akrmna.org' ||
        adminConfigRef.current.successorEmail === 'layla.alharbi@akrmna.com'
          ? ''
          : adminConfigRef.current.successorEmail,
    };
    _setAdminConfig(nextCfg);
    try {
      localStorage.setItem('akrmna_admin_config', JSON.stringify(nextCfg));
    } catch {
      // ignore storage errors
    }

    const fb = firebaseUserRef.current;
    try {
      const [
        mockPins,
        mockRecords,
        mockUsers,
        mockLedger,
        ownerMockPins,
        ownerMockRecords,
        ownerMockLedger,
        allReports,
      ] = await Promise.all([
        getDocs(query(collection(db, 'map_pins'), where('isMock', '==', true), limit(400))),
        getDocs(query(collection(db, 'platform_records'), where('isMock', '==', true), limit(400))),
        getDocs(query(collection(db, 'users_public'), where('isMock', '==', true), limit(300))),
        getDocs(query(collection(db, 'ledger'), where('isMock', '==', true), limit(400))),
        getDocs(query(collection(db, 'map_pins'), where('ownerUid', 'in', ['admin-1', 'user-2']), limit(300))).catch(() => null),
        getDocs(query(collection(db, 'platform_records'), where('ownerUid', 'in', ['admin-1', 'user-2']), limit(300))).catch(() => null),
        getDocs(query(collection(db, 'ledger'), where('fromUid', 'in', ['admin-1', 'user-2']), limit(300))).catch(() => null),
        getDocs(query(collection(db, 'reports'), limit(300))).catch(() => null),
      ]);

      const seedDeletes: Promise<unknown>[] = [
        ...Array.from(SEED_MAP_PIN_ID_SET).map((id) => deleteDoc(doc(db, 'map_pins', id)).catch(() => {})),
        ...Array.from(SEED_RECORD_ID_SET).map((id) => deleteDoc(doc(db, 'platform_records', id)).catch(() => {})),
        ...Array.from(SEED_LEDGER_ID_SET).map((id) => deleteDoc(doc(db, 'ledger', id)).catch(() => {})),
        deleteDoc(doc(db, 'users_public', 'admin-1')).catch(() => {}),
        deleteDoc(doc(db, 'users_public', 'user-2')).catch(() => {}),
        deleteDoc(doc(db, 'users_private', 'admin-1')).catch(() => {}),
        deleteDoc(doc(db, 'users_private', 'user-2')).catch(() => {}),
      ];

      await Promise.all([
        ...mockPins.docs.map((d) => deleteDoc(d.ref).catch(() => {})),
        ...mockRecords.docs.map((d) => deleteDoc(d.ref).catch(() => {})),
        ...mockUsers.docs.map((d) => deleteDoc(d.ref).catch(() => {})),
        ...mockLedger.docs.map((d) => deleteDoc(d.ref).catch(() => {})),
        ...(ownerMockPins ? ownerMockPins.docs.map((d) => deleteDoc(d.ref).catch(() => {})) : []),
        ...(ownerMockRecords ? ownerMockRecords.docs.map((d) => deleteDoc(d.ref).catch(() => {})) : []),
        ...(ownerMockLedger ? ownerMockLedger.docs.map((d) => deleteDoc(d.ref).catch(() => {})) : []),
        ...(allReports
          ? allReports.docs
              .filter((d) => {
                const r = d.data() as Partial<AdminReport> & { reporterUid?: string };
                return (
                  r.reporterUid === 'admin-1' ||
                  r.reporterUid === 'user-2' ||
                  r.reporterUin === 'UIN-2' ||
                  SEED_RECORD_ID_SET.has(String(r.targetId || ''))
                );
              })
              .map((d) => deleteDoc(d.ref).catch(() => {}))
          : []),
        ...seedDeletes,
      ]);

      if (fb) {
        const nowIso = new Date().toISOString();
        await Promise.all([
          setDoc(doc(db, 'platform_config', 'exchange'), {
            id: 'exchange',
            domain: 'admin_config',
            ownerUid: fb.uid,
            title: 'Akrmna Exchange & 22-Category Basket',
            payload: {
              karamToUsd: nextCfg.karamToUsd,
              usdToSar: nextCfg.usdToSar,
              monthlyServiceFeePct: nextCfg.monthlyServiceFeePct,
              techFeePct: nextCfg.techFeePct,
              monthlyBasketWorkdays: nextCfg.monthlyBasketWorkdays,
              monthlyBasketDailyHours: nextCfg.monthlyBasketDailyHours,
              monthlyBasketAppreciation: nextCfg.monthlyBasketAppreciation,
              monthlyBasketAvailability: nextCfg.monthlyBasketAvailability,
              basketCategories: nextCfg.basketCategories,
              adminAbsent: nextCfg.adminAbsent,
              mockDataDisabled: true,
              mockStateUpdatedAt: nowMs,
              blockedAreas: nextCfg.blockedAreas || { countries: [], cities: [], families: [] },
            },
            isMock: false,
            updatedAt: nowIso,
          }),
          setDoc(doc(db, 'platform_config', 'admin_private'), {
            id: 'admin_private',
            domain: 'admin_governance',
            ownerUid: fb.uid,
            title: 'Administrator Private Governance Settings',
            payload: {
              delegates: nextCfg.delegates,
              actingCeoEmail: nextCfg.actingCeoEmail || '',
              successorEmail: nextCfg.successorEmail || '',
              mutedUins: nextCfg.mutedUins || [],
              adminInbox: nextCfg.adminInbox || [],
            },
            isMock: false,
            updatedAt: nowIso,
          }),
        ]);
      }
    } catch (err) {
      console.error('Firestore mock cleanup warning:', err);
    }
    showToast('All mock users, cards, numbers, and platform data permanently deleted.', 'success');
  }, [showToast]);

  const adminAddMockData = useCallback(async () => {
    if (!isAdminRef.current) {
      showToast(`Restricted: Only administrator (${PRIMARY_ADMIN_EMAIL}) can restore mock data.`, 'error');
      return;
    }

    if (configSyncTimerRef.current) {
      window.clearTimeout(configSyncTimerRef.current);
      configSyncTimerRef.current = null;
    }

    const nowMs = Date.now();
    try {
      localStorage.removeItem(MOCK_DISABLED_STORAGE_KEY);
      localStorage.removeItem(MOCK_DISABLED_AT_KEY);
    } catch {
      // ignore storage quota errors
    }

    const realUsers = usersRef.current.filter((u) => !isMockUserEntry(u));
    const mergedUsers = mergeMockUsers(realUsers, SEED_USERS);
    const addedMockUsers = mergedUsers.filter((u) => u.isMock);

    _setUsers(mergedUsers);
    _setMapPins((prev) => mergeSeedById(prev, SEED_MAP_PINS));
    _setNewsPosts((prev) => mergeSeedById(prev, SEED_NEWS_POSTS));
    _setRooms((prev) => mergeSeedById(prev, SEED_ROOMS));
    _setPeaceRecords((prev) => mergeSeedById(prev, SEED_PEACE_RECORDS));
    _setPeaceCandidates((prev) => mergePeaceCandidates(prev, SEED_PEACE_CANDIDATES));
    _setPeaceForces((prev) => mergeSeedById(prev, SEED_PEACE_FORCES));
    _setPeaceTasks((prev) => mergeSeedById(prev, SEED_PEACE_TASKS));
    _setInterestPosts((prev) => mergeSeedById(prev, SEED_INTEREST_POSTS));
    _setInterestResponses((prev) => mergeSeedById(prev, SEED_INTEREST_RESPONSES));
    _setEducationLessons((prev) => mergeSeedById(prev, SEED_EDUCATION_LESSONS));
    _setAiFunctions((prev) => mergeSeedById(prev, SEED_AI_FUNCTIONS));
    _setPhysicalProducts((prev) => mergeSeedById(prev, SEED_PHYSICAL_PRODUCTS));
    _setAolDevices((prev) => mergeSeedById(prev, SEED_AOL_DEVICES));
    _setHealthGuides((prev) => mergeSeedById(prev, SEED_HEALTH_GUIDES));
    _setDoctorProfiles((prev) => mergeSeedById(prev, SEED_DOCTOR_PROFILES));
    _setAssociations((prev) => mergeSeedById(prev, SEED_ASSOCIATIONS));
    _setMarketplaceListings((prev) => mergeSeedById(prev, SEED_MARKETPLACE_LISTINGS));
    _setLogisticsProviders((prev) => mergeSeedById(prev, SEED_LOGISTICS_PROVIDERS));
    _setLedger((prev) => mergeSeedById(prev, SEED_LEDGER));
    _setSavedBatches((prev) => mergeSeedById(prev, SEED_SAVED_BATCHES));
    _setRecognitions((prev) => mergeSeedById(prev, SEED_RECOGNITIONS));
    _setQaEntries((prev) => mergeSeedById(prev, SEED_QA_ENTRIES));
    _setQaProjects((prev) => mergeSeedById(prev, SEED_QA_PROJECTS));
    _setQaSubjects((prev) => mergeSeedById(prev, SEED_QA_SUBJECTS));
    _setQaSubjectApplications((prev) => mergeSeedById(prev, SEED_QA_SUBJECT_APPLICATIONS));
    _setQaSubjectContacts((prev) => mergeSeedById(prev, SEED_QA_SUBJECT_CONTACTS));
    _setQaResults((prev) => mergeSeedById(prev, SEED_QA_RESULTS));
    _setQaTestimonies((prev) => mergeSeedById(prev, SEED_QA_TESTIMONIES));
    _setQaReviews((prev) => mergeSeedById(prev, SEED_QA_REVIEWS));
    _setQaContributions((prev) => mergeSeedById(prev, SEED_QA_CONTRIBUTIONS));
    _setQaInventions((prev) => mergeSeedById(prev, SEED_QA_INVENTIONS));
    _setQaLicenses((prev) => mergeSeedById(prev, SEED_QA_LICENSES));
    _setQaRoyaltyPayouts((prev) => mergeSeedById(prev, SEED_QA_ROYALTY_PAYOUTS));
    _setQaCertificates((prev) => mergeSeedById(prev, SEED_QA_CERTIFICATES));

    const existingRealDelegates = (adminConfigRef.current.delegates || []).filter(
      (d) => !d.isMock && d.uid !== 'user-2'
    );
    const existingDelegateUids = new Set(existingRealDelegates.map((d) => d.uid));
    const restoredDelegates = [
      ...existingRealDelegates,
      ...DEFAULT_ADMIN_CONFIG.delegates.filter((d) => !existingDelegateUids.has(d.uid)),
    ];
    const nextCfg: AdminConfig = {
      ...adminConfigRef.current,
      mockDataDisabled: false,
      delegates: restoredDelegates,
      successorEmail: adminConfigRef.current.successorEmail || DEFAULT_ADMIN_CONFIG.successorEmail,
    };
    _setAdminConfig(nextCfg);

    const fb = firebaseUserRef.current;
    try {
      const nowIso = new Date().toISOString();
      await Promise.all([
        ...SEED_MAP_PINS.map((pin) =>
          setDoc(doc(db, 'map_pins', pin.id), {
            id: pin.id,
            ownerUid: pin.ownerUid,
            ownerUin: pin.ownerUin,
            ownerName: pin.ownerName,
            kind: pin.kind,
            category: pin.category,
            title: pin.title,
            description: pin.description,
            lat: pin.lat,
            lng: pin.lng,
            scope: pin.scope,
            country: pin.country,
            city: pin.city,
            district: pin.district,
            priceKaram: pin.priceKaram ?? 0,
            expiresAt: pin.expiresAt,
            isMock: Boolean(pin.isMock),
            createdAt: pin.createdAt,
            ...(sanitizePinMedia(pin.media) ? { media: sanitizePinMedia(pin.media) } : {}),
            ...(pin.linkedEntityId ? { linkedEntityId: pin.linkedEntityId } : {}),
          })
        ),
        ...addedMockUsers.map((mu) =>
          setDoc(doc(db, 'users_public', mu.uid), {
            uid: mu.uid,
            uin: mu.uin,
            displayName: mu.displayName.slice(0, 120),
            avatarUrl: mu.avatarUrl.slice(0, 1024),
            country: mu.country.slice(0, 80),
            city: mu.city.slice(0, 80),
            district: mu.district.slice(0, 80),
            nationality: mu.nationality.slice(0, 80),
            bio: mu.bio.slice(0, 2000),
            serviceProfile: mu.serviceProfile.slice(0, 1000),
            resumeSummary: mu.resumeSummary.slice(0, 4000),
            publicContact: mu.publicContact.slice(0, 200),
            socialLinks: mu.socialLinks.slice(0, 10),
            roles: mu.roles.slice(0, 10),
            isVerified: Boolean(mu.isVerified),
            isBlocked: Boolean(mu.isBlocked),
            isMock: true,
            masteryScore: 0,
            createdAt: mu.createdAt,
            updatedAt: nowIso,
          })
        ),
        ...(fb
          ? [
              setDoc(doc(db, 'platform_config', 'exchange'), {
                id: 'exchange',
                domain: 'admin_config',
                ownerUid: fb.uid,
                title: 'Akrmna Exchange & 22-Category Basket',
                payload: {
                  karamToUsd: nextCfg.karamToUsd,
                  usdToSar: nextCfg.usdToSar,
                  monthlyServiceFeePct: nextCfg.monthlyServiceFeePct,
                  techFeePct: nextCfg.techFeePct,
                  monthlyBasketWorkdays: nextCfg.monthlyBasketWorkdays,
                  monthlyBasketDailyHours: nextCfg.monthlyBasketDailyHours,
                  monthlyBasketAppreciation: nextCfg.monthlyBasketAppreciation,
                  monthlyBasketAvailability: nextCfg.monthlyBasketAvailability,
                  basketCategories: nextCfg.basketCategories,
                  adminAbsent: nextCfg.adminAbsent,
                  mockDataDisabled: false,
                  mockStateUpdatedAt: nowMs,
                  blockedAreas: nextCfg.blockedAreas || { countries: [], cities: [], families: [] },
                },
                isMock: false,
                updatedAt: nowIso,
              }),
              setDoc(doc(db, 'platform_config', 'admin_private'), {
                id: 'admin_private',
                domain: 'admin_governance',
                ownerUid: fb.uid,
                title: 'Administrator Private Governance Settings',
                payload: {
                  delegates: nextCfg.delegates,
                  actingCeoEmail: nextCfg.actingCeoEmail || '',
                  successorEmail: nextCfg.successorEmail || '',
                  mutedUins: nextCfg.mutedUins || [],
                  adminInbox: nextCfg.adminInbox || [],
                },
                isMock: false,
                updatedAt: nowIso,
              }),
            ]
          : []),
      ]);
    } catch (err) {
      console.error('Firestore mock seed warning:', err);
    }
    showToast('Global Akrmna mock users and dataset restored.', 'success');
  }, [showToast]);

  const unverifiedKaram = useMemo(
    () =>
      isSignedIn
        ? Number(
            recognitions
              .filter(
                (r) =>
                  !r.isMock &&
                  r.toUid === currentUser.uid &&
                  !r.recipientCredited &&
                  r.confirmationStatus === 'Pending Confirmation' &&
                  r.karamGenerated > 0
              )
              .reduce((sum, r) => sum + Number(r.karamGenerated || 0), 0)
              .toFixed(2)
          )
        : 0,
    [currentUser.uid, isSignedIn, recognitions]
  );

  const verifiedUnclaimedKaram = useMemo(
    () =>
      isSignedIn
        ? Number(
            recognitions
              .filter(
                (r) =>
                  !r.isMock &&
                  r.toUid === currentUser.uid &&
                  !r.recipientCredited &&
                  r.confirmationStatus === 'Authenticated' &&
                  r.karamGenerated > 0
              )
              .reduce((sum, r) => sum + Number(r.karamGenerated || 0), 0)
              .toFixed(2)
          )
        : 0,
    [currentUser.uid, isSignedIn, recognitions]
  );

  const clearFocusedShareItem = useCallback(() => setFocusedShareItem(null), []);

  const isBookmarked = useCallback(
    (section: NavSection, itemId: string) =>
      bookmarks.some((b) => b.section === section && b.itemId === itemId),
    [bookmarks]
  );

  const toggleBookmark = useCallback(
    async (item: { section: NavSection; itemId: string; title: string; summary?: string }) => {
      if (!requireAuth('bookmark posts across Akrmna')) return;
      const uid = firebaseUserRef.current?.uid;
      if (!uid) return;
      let nextItems: PostBookmark[] = [];
      let added = false;
      _setBookmarks((prev) => {
        const exists = prev.some((b) => b.section === item.section && b.itemId === item.itemId);
        if (exists) {
          nextItems = prev.filter((b) => !(b.section === item.section && b.itemId === item.itemId));
          added = false;
        } else {
          const entry: PostBookmark = {
            id: `${item.section}::${item.itemId}`,
            section: item.section,
            itemId: item.itemId,
            title: (item.title || 'Untitled post').slice(0, 180),
            summary: (item.summary || '').slice(0, 280),
            createdAt: new Date().toISOString(),
          };
          nextItems = [entry, ...prev].slice(0, 250);
          added = true;
        }
        return nextItems;
      });
      try {
        localStorage.setItem(`akrmna_bookmarks_${uid}`, JSON.stringify(nextItems));
      } catch {
        // ignore storage errors
      }
      await syncRecordToFirestore(
        'user_bookmarks',
        `bookmarks-${uid}`,
        'User Bookmarks',
        { items: nextItems },
        false,
        uid
      );
      showToast(added ? 'Saved to your bookmarks.' : 'Removed from bookmarks.', added ? 'success' : 'info');
    },
    [requireAuth, showToast, syncRecordToFirestore]
  );

  const sharePost = useCallback(
    async (item: { section: NavSection; itemId?: string; tab?: string; title?: string; summary?: string }) => {
      const shareUrl = buildShareUrl({
        section: item.section,
        itemId: item.itemId,
        tab: item.tab,
      });
      syncBrowserShareUrl({
        section: item.section,
        itemId: item.itemId,
        tab: item.tab,
      });
      const fallbackLabel = SHARE_SECTION_LABELS[item.section] || 'Akrmna';
      const result = await shareOrCopyLink(
        shareUrl,
        item.title || (item.itemId ? `${fallbackLabel} Card` : `${fallbackLabel} Section`),
        item.summary
      );
      if (result === 'shared') {
        showToast(item.itemId ? 'Card link shared.' : `${fallbackLabel} link shared.`, 'success');
      } else if (result === 'copied') {
        showToast(
          item.itemId ? 'Card share link copied to clipboard.' : `${fallbackLabel} share link copied to clipboard.`,
          'success'
        );
      } else if (result === 'fallback') {
        showToast(`Share URL: ${shareUrl}`, 'info');
      }
    },
    [showToast]
  );

  const buildLiveSnapshot = useCallback((): PlatformVersionSnapshotData => {
    const clean = <T extends { isMock?: boolean }>(arr: T[]) => arr.filter((x) => !x.isMock);
    return {
      adminConfig: adminConfigRef.current,
      newsPosts: clean(newsPosts),
      mapPins: clean(mapPins),
      rooms: clean(rooms),
      peaceRecords: clean(peaceRecords),
      interestPosts: clean(interestPosts),
      interestResponses: clean(interestResponses),
      educationLessons: clean(educationLessons),
      aiFunctions: clean(aiFunctions),
      physicalProducts: clean(physicalProducts),
      healthGuides: clean(healthGuides),
      doctorProfiles: clean(doctorProfiles),
      associations: clean(associations),
      marketplaceListings: clean(marketplaceListings),
      logisticsProviders: clean(logisticsProviders),
      recognitions: clean(recognitions),
      announcements,
      decisionEntries,
    };
  }, [
    newsPosts, mapPins, rooms, peaceRecords, interestPosts, interestResponses,
    educationLessons, aiFunctions, physicalProducts, healthGuides, doctorProfiles,
    associations, marketplaceListings, logisticsProviders, recognitions, announcements, decisionEntries,
  ]);

  const saveAndReplacePreviousBackup = useCallback(
    async (label = 'Pre-update verified snapshot'): Promise<PreviousVersionBackup | null> => {
      if (!isAdminRef.current || !firebaseUserRef.current) {
        showToast('Only the primary administrator can create or replace the backup.', 'error');
        return null;
      }
      const snapshot = buildLiveSnapshot();
      const serialized = JSON.stringify(snapshot);
      const byteSize = getUtf8ByteLength(serialized);
      const checksum = computeSnapshotChecksum(serialized);
      const counts: Record<string, number> = {
        newsPosts: snapshot.newsPosts.length,
        mapPins: snapshot.mapPins.length,
        rooms: snapshot.rooms.length,
        peaceRecords: snapshot.peaceRecords.length,
        interestPosts: snapshot.interestPosts.length,
        interestResponses: snapshot.interestResponses.length,
        educationLessons: snapshot.educationLessons.length,
        aiFunctions: snapshot.aiFunctions.length,
        physicalProducts: snapshot.physicalProducts.length,
        healthGuides: snapshot.healthGuides.length,
        doctorProfiles: snapshot.doctorProfiles.length,
        associations: snapshot.associations.length,
        marketplaceListings: snapshot.marketplaceListings.length,
        logisticsProviders: snapshot.logisticsProviders.length,
        recognitions: snapshot.recognitions.length,
        announcements: snapshot.announcements.length,
        decisionEntries: snapshot.decisionEntries.length,
      };
      const backup: PreviousVersionBackup = {
        version: adminConfigRef.current.platformVersion || '1.0.0',
        label: label.slice(0, 140),
        savedAt: new Date().toISOString(),
        savedByEmail: firebaseUserRef.current.email || PRIMARY_ADMIN_EMAIL,
        checksum,
        byteSize,
        counts,
        snapshot,
      };
      // Verify integrity before replacing the single previous backup doc
      const verifySerialized = JSON.stringify(backup.snapshot);
      if (computeSnapshotChecksum(verifySerialized) !== checksum) {
        showToast('Backup verification failed (checksum mismatch). Existing backup preserved.', 'error');
        return null;
      }
      if (byteSize > 950_000) {
        showToast(
          `Snapshot is ${(byteSize / 1024).toFixed(0)} KB (near 1 MB cloud doc limit). Download JSON backup before updating.`,
          'error'
        );
        return null;
      }
      try {
        // Strictly overwrite the SINGLE document so storage never multiplies
        await setDoc(doc(db, 'platform_config', 'previous_version_backup'), {
          id: 'previous_version_backup',
          domain: 'admin_backup',
          ownerUid: firebaseUserRef.current.uid,
          title: `Previous Working Version Backup (${backup.version})`,
          payload: backup,
          isMock: false,
          updatedAt: backup.savedAt,
        });
        _setPreviousVersionBackup(backup);
        showToast(`Verified & replaced single previous backup (v${backup.version}).`, 'success');
        return backup;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'platform_config/previous_version_backup');
        return null;
      }
    },
    [buildLiveSnapshot, showToast]
  );

  const restoreFromPreviousBackup = useCallback(
    async (options: {
      mode: 'full' | 'selective';
      selectiveKeys?: Record<string, string[]>;
      overwriteNewer?: boolean;
    }): Promise<{ restoredCount: number; preservedNewerCount: number }> => {
      if (!isAdminRef.current || !firebaseUserRef.current) {
        showToast('Only the primary administrator can restore from backup.', 'error');
        return { restoredCount: 0, preservedNewerCount: 0 };
      }
      const backup = previousVersionBackup;
      if (!backup?.snapshot) {
        showToast('No previous version backup available.', 'error');
        return { restoredCount: 0, preservedNewerCount: 0 };
      }
      const verifyChecksum = computeSnapshotChecksum(JSON.stringify(backup.snapshot));
      if (verifyChecksum !== backup.checksum) {
        showToast('Backup integrity check failed. Restore aborted.', 'error');
        return { restoredCount: 0, preservedNewerCount: 0 };
      }

      const snap = backup.snapshot;
      let restoredCount = 0;
      let preservedNewerCount = 0;
      const backupTimeMs = Date.parse(backup.savedAt) || 0;

      const mergeDomain = <T extends { id: string; createdAt?: string; updatedAt?: string }>(
        domainKey: keyof PlatformVersionSnapshotData,
        liveArr: T[],
        backupArr: T[],
        setter: React.Dispatch<React.SetStateAction<T[]>>,
        firestoreDomain: string
      ) => {
        const selectedIds = options.selectiveKeys?.[domainKey]
          ? new Set(options.selectiveKeys[domainKey])
          : null;
        const liveById = new Map(liveArr.map((x) => [x.id, x]));
        const toRestore: T[] = [];

        if (options.mode === 'selective') {
          for (const item of backupArr) {
            if (selectedIds && !selectedIds.has(item.id)) continue;
            if (!liveById.has(item.id)) {
              toRestore.push(item);
              restoredCount += 1;
            }
          }
          if (toRestore.length === 0) return;
          setter((prev) => {
            const ids = new Set(prev.map((p) => p.id));
            return [...toRestore.filter((r) => !ids.has(r.id)), ...prev];
          });
        } else {
          // Full restore: by default preserve newer records created after backupTimeMs
          const backupIds = new Set(backupArr.map((x) => x.id));
          const preservedNewer: T[] = [];
          if (!options.overwriteNewer) {
            for (const liveItem of liveArr) {
              const itemTs = Date.parse(liveItem.updatedAt || liveItem.createdAt || '') || 0;
              if (!backupIds.has(liveItem.id) || itemTs > backupTimeMs) {
                preservedNewer.push(liveItem);
                preservedNewerCount += 1;
              }
            }
          }
          const preservedIds = new Set(preservedNewer.map((p) => p.id));
          const finalBackupItems = backupArr.filter((b) => !preservedIds.has(b.id));
          toRestore.push(...finalBackupItems);
          restoredCount += finalBackupItems.length;
          setter([...preservedNewer, ...finalBackupItems]);
        }

        toRestore.forEach((item) => {
          const itemTitle = String(
            (item as { title?: string; name?: string; serviceWords?: string }).title ||
              (item as { name?: string }).name ||
              (item as { serviceWords?: string }).serviceWords ||
              firestoreDomain
          );
          if (firestoreDomain === 'map_pins') {
            void addOrUpdateMapPin(item as unknown as MapPin);
          } else {
            void syncRecordToFirestore(
              firestoreDomain,
              item.id,
              itemTitle,
              item,
              false,
              (item as { ownerUid?: string; authorUid?: string; creatorUid?: string }).ownerUid ||
                (item as { authorUid?: string }).authorUid ||
                (item as { creatorUid?: string }).creatorUid ||
                firebaseUserRef.current?.uid
            );
          }
        });
      };

      if (options.mode === 'full' && snap.adminConfig) {
        setAdminConfig({
          ...snap.adminConfig,
          platformVersion: backup.version,
        });
      }

      mergeDomain('newsPosts', newsPosts, snap.newsPosts || [], _setNewsPosts, 'news_post');
      mergeDomain('mapPins', mapPins, snap.mapPins || [], _setMapPins, 'map_pins');
      mergeDomain('rooms', rooms, snap.rooms || [], _setRooms, 'group_room');
      mergeDomain('peaceRecords', peaceRecords, snap.peaceRecords || [], _setPeaceRecords, 'peace_record');
      mergeDomain('interestPosts', interestPosts, snap.interestPosts || [], _setInterestPosts, 'interest_post');
      mergeDomain('interestResponses', interestResponses, snap.interestResponses || [], _setInterestResponses, 'interest_response');
      mergeDomain('educationLessons', educationLessons, snap.educationLessons || [], _setEducationLessons, 'education_lesson');
      mergeDomain('aiFunctions', aiFunctions, snap.aiFunctions || [], _setAiFunctions, 'ai_function');
      mergeDomain('physicalProducts', physicalProducts, snap.physicalProducts || [], _setPhysicalProducts, 'physical_product');
      mergeDomain('healthGuides', healthGuides, snap.healthGuides || [], _setHealthGuides, 'health_guide');
      mergeDomain('doctorProfiles', doctorProfiles, snap.doctorProfiles || [], _setDoctorProfiles, 'doctor_profile');
      mergeDomain('associations', associations, snap.associations || [], _setAssociations, 'association');
      mergeDomain('marketplaceListings', marketplaceListings, snap.marketplaceListings || [], _setMarketplaceListings, 'marketplace_listing');
      mergeDomain('logisticsProviders', logisticsProviders, snap.logisticsProviders || [], _setLogisticsProviders, 'logistics_provider');
      mergeDomain('recognitions', recognitions, snap.recognitions || [], _setRecognitions, 'recognition_record');
      mergeDomain('announcements', announcements, snap.announcements || [], _setAnnouncements, 'platform_announcement');
      mergeDomain('decisionEntries', decisionEntries, snap.decisionEntries || [], _setDecisionEntries, 'decision_entry');

      showToast(
        options.mode === 'selective'
          ? `Recovered ${restoredCount} missing record(s) without overwriting newer data.`
          : `Restored v${backup.version}: ${restoredCount} item(s) restored, ${preservedNewerCount} newer item(s) preserved.`,
        'success'
      );
      return { restoredCount, preservedNewerCount };
    },
    [
      previousVersionBackup, newsPosts, mapPins, rooms, peaceRecords, interestPosts, interestResponses,
      educationLessons, aiFunctions, physicalProducts, healthGuides, doctorProfiles,
      associations, marketplaceListings, logisticsProviders, recognitions, announcements, decisionEntries,
      addOrUpdateMapPin, setAdminConfig, showToast, syncRecordToFirestore,
    ]
  );

  // ==================== AKRMNA PAY BIG UPDATE ACTIONS ====================
  const hashVoucherReferenceHex = async (rawCode: string): Promise<string> => {
    const cleaned = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const enc = new TextEncoder().encode(cleaned);
    const digest = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  };

  const generatePrintedKaramCode = (): { plain: string; masked: string } => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
    const g1 = chars.slice(0, 4).join('');
    const g2 = chars.slice(4, 8).join('');
    const g3 = chars.slice(8, 12).join('');
    const g4 = chars.slice(12, 16).join('');
    return {
      plain: `AKP-${g1}-${g2}-${g3}-${g4}`,
      masked: `AKP-${g1}-••••-••••-${g4}`,
    };
  };

  const nextBillingDateIso = (fromIso: string, period: 'Weekly' | 'Monthly' | 'Yearly'): string => {
    const d = new Date(fromIso);
    if (period === 'Weekly') d.setDate(d.getDate() + 7);
    else if (period === 'Monthly') d.setMonth(d.getMonth() + 1);
    else d.setFullYear(d.getFullYear() + 1);
    return d.toISOString();
  };

  const createPayLink = useCallback(
    async (input: {
      optionType: AkrmnaPayLinkOptionType;
      pid?: string;
      pn?: string;
      subscriptionPlanId?: string;
      amountKaram?: number;
      reference: string;
    }): Promise<AkrmnaPayLink | null> => {
      if (!requireAuth('create a UIN-locked Akrmna Pay link')) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      if (!/^Option[1-5]$/.test(input.optionType)) {
        showToast('Invalid Akrmna Pay option selected.', 'error');
        return null;
      }
      const cleanPid = input.pid?.trim().slice(0, 64) || undefined;
      const cleanPn = input.pn?.trim().slice(0, 64) || undefined;
      const cleanPlanId = input.subscriptionPlanId?.trim().slice(0, 100) || undefined;
      const matchedPlan = cleanPlanId
        ? paySubscriptionPlansRef.current.find((pl) => pl.id === cleanPlanId)
        : undefined;
      const cleanAmount =
        typeof input.amountKaram === 'number' && Number.isFinite(input.amountKaram) && input.amountKaram > 0
          ? Number(Math.min(1_000_000, input.amountKaram).toFixed(2))
          : undefined;

      if ((input.optionType === 'Option1' || input.optionType === 'Option2') && !cleanPid) {
        showToast('Select a Platform ID (PID) for Option 1 or Option 2 pay links.', 'error');
        return null;
      }
      if (input.optionType === 'Option3' && !cleanPlanId && !cleanPid) {
        showToast('Select a Subscription Plan or PID for an Option 3 pay link.', 'error');
        return null;
      }

      const nowMs = Date.now();
      const randHex = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
      const id = `PLK-${nowMs}-${randHex}`;
      const cleanRef =
        input.reference.trim().slice(0, 160) ||
        `${input.optionType} Pay Link (${actor.uin})`;

      const link: AkrmnaPayLink = {
        id,
        optionType: input.optionType,
        issuerUid: actor.uid,
        issuerUin: actor.uin,
        issuerName: actor.displayName,
        receiverUin: actor.uin,
        pid: cleanPid || matchedPlan?.pid,
        pn: cleanPn,
        subscriptionPlanId: matchedPlan?.id || cleanPlanId,
        subscriptionPlanName: matchedPlan?.planName,
        amountKaram: input.optionType === 'Option3' && matchedPlan ? matchedPlan.priceKaram : cleanAmount,
        reference: cleanRef,
        createdAt: new Date(nowMs).toISOString(),
        isMock: false,
      };

      const cleanedPayload = stripUndefinedDeep(link);
      _setPayLinks((prev) => [link, ...prev.filter((l) => l.id !== link.id)]);
      await syncRecordToFirestore(
        'pay_link',
        link.id,
        `${link.id} · ${link.optionType} · ${link.issuerUin}`,
        cleanedPayload,
        false,
        actor.uid
      );
      showToast(`Created locked ${link.optionType} Pay Link for ${actor.uin}.`, 'success');
      return link;
    },
    [currentUser, requireAuth, showToast, syncRecordToFirestore]
  );

  const deletePayLink = useCallback(
    async (linkId: string): Promise<boolean> => {
      if (!requireAuth('revoke an Akrmna Pay link')) return false;
      const fb = firebaseUserRef.current!;
      const existing = payLinksRef.current.find((l) => l.id === linkId);
      if (!existing) return false;
      if (existing.issuerUid !== fb.uid && !isAdminRef.current) {
        showToast('Only the issuing UIN owner can revoke this pay link.', 'error');
        return false;
      }
      try {
        await deleteDoc(doc(db, 'platform_records', linkId));
        _setPayLinks((prev) => prev.filter((l) => l.id !== linkId));
        showToast(`Revoked Pay Link ${linkId}.`, 'info');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not revoke pay link.', 'error');
        return false;
      }
    },
    [requireAuth, showToast]
  );

  const moderateCommunityPayLink = useCallback(
    async (
      linkId: string,
      decision: CommunityPayLinkStatus,
      opts?: { reason?: string; communityFeeMode?: CommunityFeeMode; communityFeeValue?: number }
    ): Promise<boolean> => {
      if (!requireAuth('review a community payment link')) return false;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const existing = payLinksRef.current.find((l) => l.id === linkId);
      if (!existing || !existing.isCommunityLink) {
        showToast('Community payment link not found.', 'error');
        return false;
      }
      const isPidOwner = existing.pidOwnerUid === fb.uid;
      if (!isPidOwner && !isAdminRef.current) {
        showToast('Only the main PID owner can approve, reject, or block community payment links.', 'error');
        return false;
      }

      const matchedPlat = existing.pid
        ? payPlatformsRef.current.find((p) => p.pid.toUpperCase() === existing.pid!.toUpperCase())
        : undefined;
      const feeMode: CommunityFeeMode =
        opts?.communityFeeMode ?? existing.communityFeeMode ?? matchedPlat?.communityFeeMode ?? 'none';
      const rawFeeVal =
        typeof opts?.communityFeeValue === 'number' && Number.isFinite(opts.communityFeeValue)
          ? Math.max(0, Number(opts.communityFeeValue.toFixed(2)))
          : existing.communityFeeValue ?? matchedPlat?.communityFeeValue ?? 0;
      const feeValue = feeMode === 'none' ? 0 : feeMode === 'percentage' ? Math.min(99, rawFeeVal) : rawFeeVal;
      const gross = Number(existing.amountKaram || 0);
      const { feeKaram, netToMemberKaram } = computeCommunityFee(gross, feeMode, feeValue);
      const nowIso = new Date().toISOString();

      try {
        const recRef = doc(db, 'platform_records', linkId);
        const recSnap = await getDoc(recRef);
        const basePayload = recSnap.exists() && recSnap.data().payload && typeof recSnap.data().payload === 'object'
          ? { ...(recSnap.data().payload as Record<string, unknown>) }
          : (stripUndefinedDeep(existing) as unknown as Record<string, unknown>);

        const nextPayload: Record<string, unknown> = {
          ...basePayload,
          approvalStatus: decision,
          communityFeeMode: feeMode,
          communityFeeValue: feeValue,
          communityFeeKaram: feeKaram,
          netReceiverKaram: netToMemberKaram,
          updatedAt: nowIso,
        };
        if (decision === 'Approved') {
          nextPayload.approvedAt = nowIso;
          nextPayload.approvedByUid = actor.uid;
          nextPayload.approvedByUin = actor.uin;
          nextPayload.rejectionReason = '';
        } else if (decision === 'Rejected' || decision === 'Blocked') {
          nextPayload.rejectionReason = (opts?.reason || '').trim().slice(0, 240);
        } else if (opts?.reason !== undefined) {
          nextPayload.rejectionReason = opts.reason.trim().slice(0, 240);
        }

        await updateDoc(recRef, {
          payload: nextPayload,
          updatedAt: nowIso,
        });

        const updatedLocal: AkrmnaPayLink = {
          ...existing,
          ...(nextPayload as Partial<AkrmnaPayLink>),
        };
        _setPayLinks((prev) => prev.map((l) => (l.id === linkId ? updatedLocal : l)));
        showToast(
          decision === 'Approved'
            ? `Approved ${existing.issuerUin}'s link (${gross} K · Fee ${feeKaram} K · Net ${netToMemberKaram} K).`
            : `Updated ${existing.issuerUin}'s link status to ${decision}.`,
          decision === 'Approved' ? 'success' : 'info'
        );
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not update community payment link.', 'error');
        return false;
      }
    },
    [currentUser, requireAuth, showToast]
  );

  const createCommunityPayLink = useCallback(
    async (input: {
      pid: string;
      optionType: 'Option4' | 'Option5';
      amountKaram: number;
      reference: string;
      allowedDomain: string;
      parentOrigin?: string;
    }): Promise<AkrmnaPayLink | null> => {
      if (!requireAuth('generate a community payment link under a PID')) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const cleanPid = input.pid.trim();
      const plat = payPlatformsRef.current.find((p) => p.pid.toUpperCase() === cleanPid.toUpperCase());
      if (!plat) {
        showToast(`PID "${cleanPid}" was not found.`, 'error');
        return null;
      }

      const isOwner = plat.ownerUid === fb.uid;
      if (!isOwner && plat.communityLinksEnabled === false) {
        showToast(`Community link generation is currently paused for PID "${plat.pid}".`, 'error');
        return null;
      }

      const blockedList = plat.blockedCommunityUins || [];
      const blockedEntry = blockedList.find(
        (b) => b.uin.toUpperCase() === actor.uin.toUpperCase() || (b.uid && b.uid === actor.uid)
      );
      if (!isOwner && blockedEntry) {
        showToast(
          `Your UIN (${actor.uin}) is blocked from using PID "${plat.pid}"${blockedEntry.reason ? `: ${blockedEntry.reason}` : '.'}`,
          'error'
        );
        return null;
      }

      const normPlatDomain = normalizeDomain(plat.platformDomain);
      const normAllowedDomain = normalizeDomain(input.allowedDomain || plat.platformDomain);
      if (!normAllowedDomain || !isValidDomainHostname(normAllowedDomain)) {
        showToast('Enter a valid platform domain or subdomain for the invoice (e.g. shop.example.com).', 'error');
        return null;
      }
      if (normPlatDomain && !isDomainAllowedForPlatform(normAllowedDomain, normPlatDomain)) {
        showToast(
          `Domain "${normAllowedDomain}" must match "${normPlatDomain}" or be a subdomain (*.${normPlatDomain}).`,
          'error'
        );
        return null;
      }

      const originCheck = isOriginAllowedForDomain({
        parentOrigin: input.parentOrigin,
        referrer: typeof document !== 'undefined' ? document.referrer : '',
        allowedDomain: normAllowedDomain,
        platformDomain: normPlatDomain || normAllowedDomain,
      });
      if (!originCheck.allowed) {
        showToast(originCheck.reason || 'External domain is not allowed for this PID.', 'error');
        return null;
      }

      const cleanAmount = Number(Number(input.amountKaram || 0).toFixed(2));
      if (!Number.isFinite(cleanAmount) || cleanAmount <= 0 || cleanAmount > 1_000_000) {
        showToast('Enter a valid Karam price between 0.01 and 1,000,000 K.', 'error');
        return null;
      }
      const cleanRef = input.reference.trim().slice(0, 160);
      if (!cleanRef) {
        showToast('Describe the purpose of this payment invoice.', 'error');
        return null;
      }

      const feeMode: CommunityFeeMode = plat.communityFeeMode || 'none';
      const feeValue = feeMode === 'none' ? 0 : Math.max(0, Number(plat.communityFeeValue || 0));
      const { feeKaram, netToMemberKaram } = computeCommunityFee(cleanAmount, feeMode, feeValue);

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const randHex = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
      const id = `PLK-COM-${nowMs}-${randHex}`;

      const link: AkrmnaPayLink = {
        id,
        optionType: input.optionType === 'Option4' ? 'Option4' : 'Option5',
        issuerUid: actor.uid,
        issuerUin: actor.uin,
        issuerName: actor.displayName,
        receiverUin: actor.uin,
        pid: plat.pid,
        amountKaram: cleanAmount,
        reference: cleanRef,
        createdAt: nowIso,
        updatedAt: nowIso,
        isMock: false,
        isCommunityLink: true,
        pidOwnerUid: plat.ownerUid,
        pidOwnerUin: plat.ownerUin,
        pidOwnerName: plat.ownerName,
        allowedDomain: normAllowedDomain,
        platformDomain: normPlatDomain || normAllowedDomain,
        approvalStatus: isOwner ? 'Approved' : 'Pending',
        approvedAt: isOwner ? nowIso : undefined,
        approvedByUid: isOwner ? actor.uid : undefined,
        approvedByUin: isOwner ? actor.uin : undefined,
        communityFeeMode: feeMode,
        communityFeeValue: feeValue,
        communityFeeKaram: feeKaram,
        netReceiverKaram: netToMemberKaram,
      };

      const cleanedPayload = stripUndefinedDeep(link);
      _setPayLinks((prev) => [link, ...prev.filter((l) => l.id !== link.id)]);
      await syncRecordToFirestore(
        'pay_link',
        link.id,
        `${link.id} · ${plat.pid} · ${actor.uin}`,
        cleanedPayload,
        false,
        actor.uid
      );
      showToast(
        isOwner
          ? `Community link ${link.id} created & auto-approved on ${normAllowedDomain}.`
          : `Submitted ${link.id} (${cleanAmount} K on ${normAllowedDomain}) for ${plat.ownerUin}'s approval.`,
        'success'
      );
      return link;
    },
    [currentUser, requireAuth, showToast, syncRecordToFirestore]
  );

  const registerPayPlatform = useCallback(
    async (input: {
      pid: string;
      platformName: string;
      description?: string;
      defaultOptionMode?: 'Option1' | 'Option2' | 'Option3' | 'Option5';
      platformDomain?: string;
      communityLinksEnabled?: boolean;
      communityFeeMode?: CommunityFeeMode;
      communityFeeValue?: number;
    }): Promise<AkrmnaPayPlatform | null> => {
      if (!requireAuth('register an Akrmna Pay Platform ID (PID)')) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const cleanPid = input.pid.trim();
      if (!/^[a-zA-Z0-9_-]{2,48}$/.test(cleanPid)) {
        showToast('PID must be 2–48 letters, numbers, hyphens, or underscores.', 'error');
        return null;
      }
      const dup = payPlatformsRef.current.find(
        (p) => p.ownerUid === actor.uid && p.pid.toUpperCase() === cleanPid.toUpperCase()
      );
      if (dup) {
        showToast(`PID "${cleanPid}" already exists under your UIN (${actor.uin}). Pick a unique PID.`, 'error');
        return null;
      }
      const normDom = input.platformDomain ? normalizeDomain(input.platformDomain) : undefined;
      if (normDom && !isValidDomainHostname(normDom)) {
        showToast('Please enter a valid platform domain (e.g. myplatform.com).', 'error');
        return null;
      }
      const feeMode: CommunityFeeMode = input.communityFeeMode || 'none';
      const rawFee = Number(input.communityFeeValue || 0);
      const feeVal =
        feeMode === 'none' || !Number.isFinite(rawFee) || rawFee <= 0
          ? 0
          : feeMode === 'percentage'
            ? Math.min(99, Number(rawFee.toFixed(2)))
            : Number(rawFee.toFixed(2));
      const nowIso = new Date().toISOString();
      const id = `payplat-${actor.uid}-${cleanPid.toLowerCase()}`;
      const plat: AkrmnaPayPlatform = {
        id,
        pid: cleanPid,
        ownerUid: actor.uid,
        ownerUin: actor.uin,
        ownerName: actor.displayName,
        platformName: input.platformName.trim().slice(0, 120) || cleanPid,
        description: input.description?.trim().slice(0, 400),
        defaultOptionMode: input.defaultOptionMode || 'Option1',
        authorizedReceivers: [
          { uid: actor.uid, uin: actor.uin, name: actor.displayName, authorizedAt: nowIso },
        ],
        platformDomain: normDom,
        communityLinksEnabled: input.communityLinksEnabled ?? Boolean(normDom),
        communityFeeMode: feeMode,
        communityFeeValue: feeVal,
        blockedCommunityUins: [],
        createdAt: nowIso,
        updatedAt: nowIso,
        isMock: false,
      };
      const cleanedPlat = stripUndefinedDeep(plat);
      _setPayPlatforms((prev) => [plat, ...prev.filter((p) => p.id !== plat.id)]);
      await syncRecordToFirestore('pay_platform', plat.id, `${plat.pid} · ${plat.platformName}`, cleanedPlat, false, actor.uid);
      showToast(`Registered Platform ID ${plat.pid} under ${actor.uin}.`, 'success');
      return plat;
    },
    [currentUser, requireAuth, showToast, syncRecordToFirestore]
  );

  const updatePayPlatformCommunitySettings = useCallback(
    async (
      platformId: string,
      settings: {
        platformDomain?: string;
        communityLinksEnabled?: boolean;
        communityFeeMode?: CommunityFeeMode;
        communityFeeValue?: number;
      }
    ): Promise<boolean> => {
      if (!requireAuth('update PID community link settings')) return false;
      const fb = firebaseUserRef.current!;
      const plat = payPlatformsRef.current.find((p) => p.id === platformId);
      if (!plat || (plat.ownerUid !== fb.uid && !isAdminRef.current)) {
        showToast('Only the PID owner can modify community link settings.', 'error');
        return false;
      }
      let nextDomain = plat.platformDomain;
      if (settings.platformDomain !== undefined) {
        const trimmed = settings.platformDomain.trim();
        if (!trimmed) {
          nextDomain = '';
        } else {
          const norm = normalizeDomain(trimmed);
          if (!isValidDomainHostname(norm)) {
            showToast('Enter a valid domain hostname (e.g. myplatform.com).', 'error');
            return false;
          }
          nextDomain = norm;
        }
      }
      const nextFeeMode: CommunityFeeMode = settings.communityFeeMode ?? plat.communityFeeMode ?? 'none';
      const rawFee = settings.communityFeeValue !== undefined ? Number(settings.communityFeeValue) : Number(plat.communityFeeValue || 0);
      const nextFeeValue =
        nextFeeMode === 'none' || !Number.isFinite(rawFee) || rawFee <= 0
          ? 0
          : nextFeeMode === 'percentage'
            ? Math.min(99, Number(rawFee.toFixed(2)))
            : Number(rawFee.toFixed(2));
      const nowIso = new Date().toISOString();
      const updated: AkrmnaPayPlatform = {
        ...plat,
        platformDomain: nextDomain,
        communityLinksEnabled: settings.communityLinksEnabled ?? plat.communityLinksEnabled ?? false,
        communityFeeMode: nextFeeMode,
        communityFeeValue: nextFeeValue,
        updatedAt: nowIso,
      };
      const cleanedUpdated = stripUndefinedDeep(updated);
      _setPayPlatforms((prev) => prev.map((p) => (p.id === plat.id ? updated : p)));
      await syncRecordToFirestore('pay_platform', plat.id, `${plat.pid} · ${plat.platformName}`, cleanedUpdated, false, plat.ownerUid);
      showToast(`Saved community link settings for PID ${plat.pid}.`, 'success');
      return true;
    },
    [requireAuth, showToast, syncRecordToFirestore]
  );

  const blockCommunityUinOnPid = useCallback(
    async (platformId: string, targetUin: string, reason?: string): Promise<boolean> => {
      if (!requireAuth('block a UIN from your PID community links')) return false;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const plat = payPlatformsRef.current.find((p) => p.id === platformId);
      if (!plat || (plat.ownerUid !== fb.uid && !isAdminRef.current)) {
        showToast('Only the PID owner can block community UINs.', 'error');
        return false;
      }
      const cleanUin = targetUin.trim().toUpperCase();
      if (!cleanUin) {
        showToast('Provide a valid UIN to block.', 'error');
        return false;
      }
      if (cleanUin === plat.ownerUin.toUpperCase()) {
        showToast('You cannot block the PID owner UIN.', 'error');
        return false;
      }
      const targetUser = usersRef.current.find((u) => u.uin.toUpperCase() === cleanUin);
      const existingList = plat.blockedCommunityUins || [];
      if (existingList.some((b) => b.uin.toUpperCase() === cleanUin)) {
        showToast(`${cleanUin} is already blocked under ${plat.pid}.`, 'info');
        return true;
      }
      const nowIso = new Date().toISOString();
      const entry: BlockedCommunityUin = {
        uin: targetUser?.uin || cleanUin,
        ...(targetUser?.uid ? { uid: targetUser.uid } : {}),
        ...(targetUser?.displayName ? { name: targetUser.displayName } : {}),
        reason: (reason || 'Blocked by PID owner').trim().slice(0, 200),
        blockedAt: nowIso,
        blockedByUin: actor.uin,
      };
      const updated: AkrmnaPayPlatform = {
        ...plat,
        blockedCommunityUins: [entry, ...existingList],
        updatedAt: nowIso,
      };
      _setPayPlatforms((prev) => prev.map((p) => (p.id === plat.id ? updated : p)));
      await syncRecordToFirestore(
        'pay_platform',
        plat.id,
        `${plat.pid} · ${plat.platformName}`,
        stripUndefinedDeep(updated),
        false,
        plat.ownerUid
      );
      // Also block any existing community links created by this UIN under this PID
      const matchingLinks = payLinksRef.current.filter(
        (l) =>
          l.isCommunityLink &&
          l.pid?.toUpperCase() === plat.pid.toUpperCase() &&
          l.issuerUin.toUpperCase() === cleanUin &&
          l.approvalStatus !== 'Blocked'
      );
      for (const link of matchingLinks) {
        await moderateCommunityPayLink(link.id, 'Blocked', { reason: entry.reason });
      }
      showToast(`Blocked ${entry.uin} from using PID ${plat.pid} (${matchingLinks.length} link(s) blocked).`, 'info');
      return true;
    },
    [currentUser, moderateCommunityPayLink, requireAuth, showToast, syncRecordToFirestore]
  );

  const unblockCommunityUinOnPid = useCallback(
    async (platformId: string, targetUin: string): Promise<boolean> => {
      if (!requireAuth('unblock a UIN on your PID')) return false;
      const fb = firebaseUserRef.current!;
      const plat = payPlatformsRef.current.find((p) => p.id === platformId);
      if (!plat || (plat.ownerUid !== fb.uid && !isAdminRef.current)) {
        showToast('Only the PID owner can unblock community UINs.', 'error');
        return false;
      }
      const cleanUin = targetUin.trim().toUpperCase();
      const updated: AkrmnaPayPlatform = {
        ...plat,
        blockedCommunityUins: (plat.blockedCommunityUins || []).filter((b) => b.uin.toUpperCase() !== cleanUin),
        updatedAt: new Date().toISOString(),
      };
      _setPayPlatforms((prev) => prev.map((p) => (p.id === plat.id ? updated : p)));
      await syncRecordToFirestore(
        'pay_platform',
        plat.id,
        `${plat.pid} · ${plat.platformName}`,
        stripUndefinedDeep(updated),
        false,
        plat.ownerUid
      );
      showToast(`Unblocked ${cleanUin} on PID ${plat.pid}. You can now re-approve their links if desired.`, 'success');
      return true;
    },
    [requireAuth, showToast, syncRecordToFirestore]
  );

  const authorizePidReceiver = useCallback(
    async (platformId: string, receiverUin: string): Promise<boolean> => {
      if (!requireAuth('authorize a receiving UIN under this PID')) return false;
      const fb = firebaseUserRef.current!;
      const plat = payPlatformsRef.current.find((p) => p.id === platformId);
      if (!plat || plat.ownerUid !== fb.uid) {
        showToast('Only the PID owner can authorize receiving UINs.', 'error');
        return false;
      }
      const target = usersRef.current.find((u) => u.uin.toUpperCase() === receiverUin.trim().toUpperCase() && !u.isMock);
      if (!target) {
        showToast(`Verified user ${receiverUin} not found.`, 'error');
        return false;
      }
      if (plat.authorizedReceivers.some((r) => r.uid === target.uid)) {
        showToast(`${target.uin} is already an authorized receiver under ${plat.pid}.`, 'info');
        return false;
      }
      const nowIso = new Date().toISOString();
      const updated: AkrmnaPayPlatform = {
        ...plat,
        authorizedReceivers: [
          ...plat.authorizedReceivers,
          { uid: target.uid, uin: target.uin, name: target.displayName, authorizedAt: nowIso },
        ],
        updatedAt: nowIso,
      };
      _setPayPlatforms((prev) => prev.map((p) => (p.id === plat.id ? updated : p)));
      await syncRecordToFirestore('pay_platform', plat.id, `${plat.pid} · ${plat.platformName}`, updated, false, plat.ownerUid);
      showToast(`Authorized ${target.displayName} (${target.uin}) as receiver under ${plat.pid}.`, 'success');
      return true;
    },
    [requireAuth, showToast, syncRecordToFirestore]
  );

  const removePidReceiver = useCallback(
    async (platformId: string, receiverUin: string): Promise<boolean> => {
      if (!requireAuth('remove an authorized receiver')) return false;
      const fb = firebaseUserRef.current!;
      const plat = payPlatformsRef.current.find((p) => p.id === platformId);
      if (!plat || plat.ownerUid !== fb.uid) return false;
      if (plat.ownerUin.toUpperCase() === receiverUin.trim().toUpperCase()) {
        showToast('Cannot remove the primary PID owner receiver.', 'error');
        return false;
      }
      const updated: AkrmnaPayPlatform = {
        ...plat,
        authorizedReceivers: plat.authorizedReceivers.filter((r) => r.uin.toUpperCase() !== receiverUin.trim().toUpperCase()),
        updatedAt: new Date().toISOString(),
      };
      _setPayPlatforms((prev) => prev.map((p) => (p.id === plat.id ? updated : p)));
      await syncRecordToFirestore('pay_platform', plat.id, `${plat.pid} · ${plat.platformName}`, updated, false, plat.ownerUid);
      showToast(`Removed ${receiverUin} from authorized receivers for ${plat.pid}.`, 'info');
      return true;
    },
    [requireAuth, showToast, syncRecordToFirestore]
  );

  const upsertPayProduct = useCallback(
    async (input: {
      id?: string;
      platformId: string;
      pn: string;
      name: string;
      description?: string;
      unitPriceKaram: number;
      isUnlimited: boolean;
      inventoryQty: number;
      optionMode: 'Option1' | 'Option2';
    }): Promise<AkrmnaPayProduct | null> => {
      if (!requireAuth('register or update an Akrmna Pay product')) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const plat = payPlatformsRef.current.find((p) => p.id === input.platformId || p.pid.toUpperCase() === input.platformId.toUpperCase());
      if (!plat) {
        showToast('Target Platform ID (PID) not found.', 'error');
        return null;
      }
      const isAuthorizedReceiver =
        plat.ownerUid === actor.uid || plat.authorizedReceivers.some((r) => r.uid === actor.uid);
      if (!isAuthorizedReceiver) {
        showToast(`Your UIN (${actor.uin}) is not authorized under PID "${plat.pid}".`, 'error');
        return null;
      }
      const cleanPn = input.pn.trim();
      if (!/^[a-zA-Z0-9_-]{1,48}$/.test(cleanPn)) {
        showToast('PN (Product Number) must be 1–48 letters, numbers, hyphens, or underscores.', 'error');
        return null;
      }
      const cleanPrice = Number(Number(input.unitPriceKaram).toFixed(2));
      const cleanQty = input.isUnlimited ? 0 : Math.max(0, Math.floor(Number(input.inventoryQty)));
      if (!Number.isFinite(cleanPrice) || cleanPrice <= 0) {
        showToast('Unit price must be greater than zero Karam.', 'error');
        return null;
      }
      const existing = input.id ? payProductsRef.current.find((x) => x.id === input.id) : undefined;
      if (existing && existing.receiverUid !== actor.uid) {
        showToast('You can only edit PN products belonging to your own receiving UIN.', 'error');
        return null;
      }
      const duplicatePn = payProductsRef.current.find(
        (x) =>
          x.platformRecordId === plat.id &&
          x.receiverUid === actor.uid &&
          x.pn.toUpperCase() === cleanPn.toUpperCase() &&
          x.id !== existing?.id
      );
      if (duplicatePn) {
        showToast(`PN "${cleanPn}" already exists under ${plat.pid} for ${actor.uin}.`, 'error');
        return null;
      }
      const nowIso = new Date().toISOString();
      const prodId = existing?.id || `paypn-${plat.id}-${actor.uid.slice(0, 8)}-${cleanPn.toLowerCase()}`;
      const product: AkrmnaPayProduct = {
        id: prodId,
        pn: cleanPn,
        pid: plat.pid,
        platformRecordId: plat.id,
        platformOwnerUid: plat.ownerUid,
        platformOwnerUin: plat.ownerUin,
        receiverUid: actor.uid,
        receiverUin: actor.uin,
        receiverName: actor.displayName,
        name: input.name.trim().slice(0, 120) || cleanPn,
        description: input.description?.trim().slice(0, 400),
        unitPriceKaram: cleanPrice,
        isUnlimited: Boolean(input.isUnlimited),
        inventoryQty: cleanQty,
        optionMode: input.optionMode,
        priceVersion: (existing?.priceVersion || 0) + 1,
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
        isMock: false,
      };
      _setPayProducts((prev) => [product, ...prev.filter((p) => p.id !== product.id)]);
      await syncRecordToFirestore(
        'pay_product',
        product.id,
        `${product.pid} · ${product.pn} · ${product.name}`,
        product,
        false,
        actor.uid
      );
      showToast(`Saved ${product.name} (${product.pn}) under ${product.pid} at ${product.unitPriceKaram} K.`, 'success');
      return product;
    },
    [currentUser, requireAuth, showToast, syncRecordToFirestore]
  );

  const executePidCheckout = useCallback(
    async (input: {
      pid?: string;
      optionType: AkrmnaPayOptionType;
      directReceiverUin?: string;
      items?: { productId?: string; pn: string; receiverUin: string; quantity: number }[];
      amountKaram?: number;
      purpose?: string;
      idempotencyKey?: string;
      payLinkId?: string;
      issuerUin?: string;
      parentOrigin?: string;
    }): Promise<AkrmnaPayTransaction | null> => {
      if (!requireAuth('authorize this Akrmna Pay transaction')) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const idemKey = input.idempotencyKey?.trim();
      if (idemKey) {
        const cached = idempotencyResultsRef.current.get(idemKey);
        if (cached) {
          showToast(`Duplicate submit ignored — Transaction ${cached.tid} already completed.`, 'info');
          return cached;
        }
        if (inFlightKeysRef.current.has(idemKey)) {
          showToast('Transaction is already processing. Please wait.', 'info');
          return null;
        }
        inFlightKeysRef.current.add(idemKey);
      }

      try {
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const randHex = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase();
        const tid = `TID-${nowMs}-${randHex}`;
        const feePct = (adminConfig.monthlyServiceFeePct ?? 1) / 100;

        if (input.items && input.items.length > 0 && (input.optionType === 'Option1' || input.optionType === 'Option2')) {
          const matchedPlatform = input.pid
            ? payPlatformsRef.current.find((p) => p.pid.toUpperCase() === input.pid!.trim().toUpperCase())
            : undefined;

          // Resolve product docs upfront
          const resolvedRefs: { prodDocId: string; quantity: number }[] = [];
          for (const item of input.items) {
            const qty = Math.floor(Number(item.quantity || 0));
            if (qty <= 0) {
              showToast(`Quantity for ${item.pn} must be at least 1.`, 'error');
              return null;
            }
            const candidate = payProductsRef.current.find(
              (p) =>
                (item.productId && p.id === item.productId) ||
                ((!input.pid || p.pid.toUpperCase() === input.pid.trim().toUpperCase()) &&
                  p.pn.toUpperCase() === item.pn.trim().toUpperCase() &&
                  (!item.receiverUin || p.receiverUin.toUpperCase() === item.receiverUin.trim().toUpperCase()))
            );
            if (!candidate) {
              showToast(`Product PN "${item.pn}" could not be verified for PID "${input.pid || ''}".`, 'error');
              return null;
            }
            if (candidate.receiverUid === actor.uid) {
              showToast(`Cannot purchase your own PN product (${candidate.pn}).`, 'error');
              return null;
            }
            resolvedRefs.push({ prodDocId: candidate.id, quantity: qty });
          }

          let committedTx: AkrmnaPayTransaction | null = null;
          const updatedProductsLocal: AkrmnaPayProduct[] = [];
          const createdLedgersLocal: LedgerTransaction[] = [];
          let nextSenderBal = actor.balanceKaram;

          await runTransaction(db, async (trx) => {
            const privRef = doc(db, 'users_private', fb.uid);
            const privSnap = await trx.get(privRef);
            const liveBal = privSnap.exists() ? Number(privSnap.data().balanceKaram || 0) : actor.balanceKaram;

            const prodSnaps = await Promise.all(
              resolvedRefs.map(async ({ prodDocId, quantity }) => ({
                snap: await trx.get(doc(db, 'platform_records', prodDocId)),
                prodDocId,
                quantity,
              }))
            );

            const lineItems: AkrmnaPayLineItem[] = [];
            const allocMap = new Map<string, AkrmnaPayReceiverAllocation>();
            let subtotal = 0;

            for (const entry of prodSnaps) {
              if (!entry.snap.exists()) {
                throw new Error('One of the selected products no longer exists.');
              }
              const rec = entry.snap.data() as { payload?: AkrmnaPayProduct };
              const prod = rec.payload;
              if (!prod) throw new Error('Invalid product payload.');

              if (!prod.isUnlimited && Number(prod.inventoryQty || 0) < entry.quantity) {
                throw new Error(`Insufficient inventory for "${prod.name}" (${prod.pn}). Available: ${prod.inventoryQty}.`);
              }

              const lineTotal = Number((Number(prod.unitPriceKaram) * entry.quantity).toFixed(2));
              subtotal = Number((subtotal + lineTotal).toFixed(2));
              lineItems.push({
                productId: prod.id,
                pn: prod.pn,
                productName: prod.name,
                receiverUid: prod.receiverUid,
                receiverUin: prod.receiverUin,
                receiverName: prod.receiverName,
                quantity: entry.quantity,
                unitPriceKaram: Number(prod.unitPriceKaram),
                lineTotalKaram: lineTotal,
              });

              const existingAlloc = allocMap.get(prod.receiverUid);
              if (existingAlloc) {
                existingAlloc.subtotalKaram = Number((existingAlloc.subtotalKaram + lineTotal).toFixed(2));
                existingAlloc.feeKaram = Number((existingAlloc.subtotalKaram * feePct).toFixed(2));
              } else {
                allocMap.set(prod.receiverUid, {
                  receiverUid: prod.receiverUid,
                  receiverUin: prod.receiverUin,
                  receiverName: prod.receiverName,
                  subtotalKaram: lineTotal,
                  feeKaram: Number((lineTotal * feePct).toFixed(2)),
                });
              }

              if (!prod.isUnlimited) {
                const nextQty = Number(prod.inventoryQty) - entry.quantity;
                const nextProd: AkrmnaPayProduct = { ...prod, inventoryQty: nextQty, updatedAt: nowIso };
                updatedProductsLocal.push(nextProd);
                trx.update(doc(db, 'platform_records', prod.id), {
                  payload: nextProd,
                  updatedAt: nowIso,
                });
              }
            }

            const totalFee = Number((subtotal * feePct).toFixed(2));
            const totalRequired = Number((subtotal + totalFee).toFixed(2));
            if (liveBal < totalRequired) {
              throw new Error(`Insufficient Spendable Karam balance (need ${totalRequired.toFixed(2)} K).`);
            }
            nextSenderBal = Number((liveBal - totalRequired).toFixed(2));

            trx.set(
              privRef,
              {
                uid: fb.uid,
                uin: actor.uin,
                email: (fb.email || actor.email).slice(0, 200),
                balanceKaram: nextSenderBal,
                updatedAt: nowIso,
              },
              { merge: true }
            );

            const allocations = Array.from(allocMap.values());
            allocations.forEach((alloc, idx) => {
              const lId = `tx-${nowMs}-${idx}-${randHex.slice(0, 4)}`;
              alloc.ledgerTxId = lId;
              const lTx: LedgerTransaction = {
                id: lId,
                fromUid: fb.uid,
                fromUin: actor.uin,
                toUid: alloc.receiverUid,
                toUin: alloc.receiverUin,
                toName: alloc.receiverName,
                amountKaram: alloc.subtotalKaram,
                feeKaram: alloc.feeKaram,
                type: 'PidCheckout',
                tid,
                pid: input.pid || matchedPlatform?.pid || lineItems[0]?.pn,
                pn: lineItems.filter((li) => li.receiverUid === alloc.receiverUid).map((li) => li.pn).join(',').slice(0, 120),
                description: `${input.optionType} Checkout (${tid}) · ${input.purpose || matchedPlatform?.platformName || input.pid || 'Products'}`.slice(0, 380),
                scope: 'Global',
                country: actor.country,
                city: actor.city,
                district: actor.district,
                createdAt: nowIso,
                isMock: false,
              };
              createdLedgersLocal.push(lTx);
              trx.set(doc(db, 'ledger', lId), lTx);
            });

            committedTx = {
              id: tid,
              tid,
              optionType: input.optionType,
              pid: input.pid || matchedPlatform?.pid,
              platformRecordId: matchedPlatform?.id,
              payLinkId: input.payLinkId,
              issuerUin: input.issuerUin,
              senderUid: fb.uid,
              senderUin: actor.uin,
              senderName: actor.displayName,
              receiverUid: allocations.length === 1 ? allocations[0].receiverUid : undefined,
              receiverUin: allocations.map((a) => a.receiverUin).join(', '),
              receiverName: allocations.map((a) => a.receiverName).join(', '),
              receiverAllocations: allocations,
              items: lineItems,
              purpose: (input.purpose || `${input.optionType} PID Checkout`).slice(0, 240),
              subtotalKaram: subtotal,
              feeKaram: totalFee,
              totalAmountKaram: totalRequired,
              paymentStatus: 'Successful',
              serviceStatus: 'NotApplicable',
              subscriptionStatus: 'None',
              refundStatus: 'None',
              idempotencyKey: idemKey,
              createdAt: nowIso,
              updatedAt: nowIso,
              isMock: false,
            };

            trx.set(doc(db, 'platform_records', tid), {
              id: tid,
              domain: 'pay_tx_record',
              ownerUid: fb.uid,
              title: `${tid} · ${committedTx.pid || 'Akrmna Pay'}`,
              payload: stripUndefinedDeep(committedTx),
              isMock: false,
              updatedAt: nowIso,
            });
          });

          if (!committedTx) return null;
          usersRef.current = usersRef.current.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: nextSenderBal } : u));
          _setUsers((prev) => prev.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: nextSenderBal } : u)));
          if (updatedProductsLocal.length > 0) {
            const updMap = new Map(updatedProductsLocal.map((p) => [p.id, p]));
            _setPayProducts((prev) => prev.map((p) => updMap.get(p.id) || p));
          }
          _setLedger((prev) => [...createdLedgersLocal, ...prev]);
          _setPayTransactions((prev) => [committedTx!, ...prev]);
          if (idemKey) idempotencyResultsRef.current.set(idemKey, committedTx);
          showToast(`Checkout completed! TID: ${tid}`, 'success');
          return committedTx;
        }

        // Option 4 (P2P) or Option 5 (Community Service) — supports Community PID Links with approval, domain lock & fee split
        let canonicalLink: AkrmnaPayLink | undefined;
        if (input.payLinkId) {
          canonicalLink = payLinksRef.current.find((l) => l.id === input.payLinkId);
          if (!canonicalLink) {
            try {
              const linkSnap = await getDoc(doc(db, 'platform_records', input.payLinkId));
              if (linkSnap.exists() && linkSnap.data().domain === 'pay_link') {
                canonicalLink = linkSnap.data().payload as AkrmnaPayLink;
              }
            } catch {
              // fallback handled below
            }
          }
        }

        const isCommunityPidLink = Boolean(canonicalLink?.isCommunityLink);
        const matchedCommunityPid = isCommunityPidLink && canonicalLink?.pid
          ? payPlatformsRef.current.find((p) => p.pid.toUpperCase() === canonicalLink!.pid!.toUpperCase())
          : input.pid
            ? payPlatformsRef.current.find((p) => p.pid.toUpperCase() === input.pid!.trim().toUpperCase())
            : undefined;

        if (isCommunityPidLink && canonicalLink) {
          if (canonicalLink.approvalStatus !== 'Approved') {
            showToast(
              `This community payment link is ${canonicalLink.approvalStatus || 'Pending'} and cannot accept payments yet.`,
              'error'
            );
            return null;
          }
          const blockedEntry = (matchedCommunityPid?.blockedCommunityUins || []).find(
            (b) =>
              b.uin.toUpperCase() === canonicalLink!.issuerUin.toUpperCase() ||
              (b.uid && b.uid === canonicalLink!.issuerUid)
          );
          if (blockedEntry) {
            showToast(`UIN ${canonicalLink.issuerUin} is currently blocked from using PID "${canonicalLink.pid}".`, 'error');
            return null;
          }
          const originCheck = isOriginAllowedForDomain({
            parentOrigin: input.parentOrigin,
            referrer: typeof document !== 'undefined' ? document.referrer : '',
            allowedDomain: canonicalLink.allowedDomain,
            platformDomain: matchedCommunityPid?.platformDomain || canonicalLink.platformDomain,
          });
          if (!originCheck.allowed) {
            showToast(originCheck.reason || 'This payment link cannot be used on this external domain.', 'error');
            return null;
          }
        }

        const cleanReceiverUin = (
          isCommunityPidLink && canonicalLink ? canonicalLink.receiverUin || canonicalLink.issuerUin : input.directReceiverUin || ''
        ).trim();
        const receiverUser = usersRef.current.find(
          (u) => u.uin.toUpperCase() === cleanReceiverUin.toUpperCase() || u.uid === cleanReceiverUin
        );
        if (!receiverUser || receiverUser.uid === fb.uid) {
          showToast('Please select a valid receiving UIN other than your own.', 'error');
          return null;
        }
        const subtotal = isCommunityPidLink && canonicalLink?.amountKaram
          ? Number(Number(canonicalLink.amountKaram).toFixed(2))
          : Number(Number(input.amountKaram || 0).toFixed(2));
        if (!Number.isFinite(subtotal) || subtotal <= 0) {
          showToast('Please enter a valid positive Karam amount.', 'error');
          return null;
        }
        const totalFee = Number((subtotal * feePct).toFixed(2));
        const totalRequired = Number((subtotal + totalFee).toFixed(2));

        // Community PID fee cut from the member's gross payment -> routed directly to PID owner UIN
        const effCommunityFeeMode: CommunityFeeMode = isCommunityPidLink
          ? canonicalLink?.communityFeeMode ?? matchedCommunityPid?.communityFeeMode ?? 'none'
          : 'none';
        const effCommunityFeeValue = isCommunityPidLink
          ? canonicalLink?.communityFeeValue ?? matchedCommunityPid?.communityFeeValue ?? 0
          : 0;
        const communitySplit = isCommunityPidLink
          ? computeCommunityFee(subtotal, effCommunityFeeMode, effCommunityFeeValue)
          : { feeKaram: 0, netToMemberKaram: subtotal, clamped: false };
        const communityOwnerUid = isCommunityPidLink
          ? canonicalLink?.pidOwnerUid || matchedCommunityPid?.ownerUid
          : undefined;
        const communityOwnerUin = isCommunityPidLink
          ? canonicalLink?.pidOwnerUin || matchedCommunityPid?.ownerUin
          : undefined;
        const communityOwnerName = isCommunityPidLink
          ? canonicalLink?.pidOwnerName || matchedCommunityPid?.ownerName
          : undefined;
        const shouldCreditOwnerFee = Boolean(
          isCommunityPidLink &&
            communitySplit.feeKaram > 0 &&
            communityOwnerUid &&
            communityOwnerUid !== receiverUser.uid &&
            communityOwnerUid !== fb.uid
        );
        const appliedCommunityFeeKaram = shouldCreditOwnerFee ? communitySplit.feeKaram : 0;
        const netToMemberKaram = Number((subtotal - appliedCommunityFeeKaram).toFixed(2));

        const isCommunity = input.optionType === 'Option5';
        const cleanPurpose = (
          (isCommunityPidLink && canonicalLink?.reference) ||
          input.purpose ||
          (isCommunity ? 'Community service request' : 'P2P Karam transfer')
        )
          .trim()
          .slice(0, 240);

        let committedDirectTx: AkrmnaPayTransaction | null = null;
        const createdDirectLedgers: LedgerTransaction[] = [];
        let nextSenderBal = actor.balanceKaram;

        await runTransaction(db, async (trx) => {
          const privRef = doc(db, 'users_private', fb.uid);
          const privSnap = await trx.get(privRef);
          const liveBal = privSnap.exists() ? Number(privSnap.data().balanceKaram || 0) : actor.balanceKaram;
          if (liveBal < totalRequired) {
            throw new Error(`Insufficient Spendable Karam balance (need ${totalRequired.toFixed(2)} K).`);
          }
          nextSenderBal = Number((liveBal - totalRequired).toFixed(2));
          trx.set(
            privRef,
            {
              uid: fb.uid,
              uin: actor.uin,
              email: (fb.email || actor.email).slice(0, 200),
              balanceKaram: nextSenderBal,
              updatedAt: nowIso,
            },
            { merge: true }
          );

          const lId = `tx-${nowMs}-${randHex.slice(0, 6)}`;
          const memberLedger: LedgerTransaction = {
            id: lId,
            fromUid: fb.uid,
            fromUin: actor.uin,
            ...(receiverUser.isMock ? {} : { toUid: receiverUser.uid }),
            toUin: receiverUser.uin,
            toName: receiverUser.displayName,
            amountKaram: netToMemberKaram,
            feeKaram: totalFee,
            type: isCommunity ? 'CommunityService' : 'Transfer',
            tid,
            ...(input.pid || canonicalLink?.pid ? { pid: input.pid || canonicalLink?.pid } : {}),
            description: `${isCommunityPidLink ? 'Community PID Direct Pay' : isCommunity ? 'Community Service' : 'Akrmna Pay P2P'} (${tid}): ${cleanPurpose}`.slice(0, 380),
            scope: 'Global',
            country: actor.country,
            city: actor.city,
            district: actor.district,
            createdAt: nowIso,
            isMock: false,
          };
          trx.set(doc(db, 'ledger', lId), memberLedger);
          createdDirectLedgers.push(memberLedger);

          let feeLedgerId: string | undefined;
          const allocations: AkrmnaPayReceiverAllocation[] = [
            {
              receiverUid: receiverUser.uid,
              receiverUin: receiverUser.uin,
              receiverName: receiverUser.displayName,
              subtotalKaram: netToMemberKaram,
              feeKaram: totalFee,
              ledgerTxId: lId,
            },
          ];

          if (shouldCreditOwnerFee && communityOwnerUid && communityOwnerUin) {
            feeLedgerId = `tx-${nowMs}-${randHex.slice(0, 4)}-CF`;
            const ownerFeeLedger: LedgerTransaction = {
              id: feeLedgerId,
              fromUid: fb.uid,
              fromUin: actor.uin,
              toUid: communityOwnerUid,
              toUin: communityOwnerUin,
              toName: communityOwnerName || communityOwnerUin,
              amountKaram: appliedCommunityFeeKaram,
              feeKaram: 0,
              type: 'Transfer',
              tid,
              ...(canonicalLink?.pid ? { pid: canonicalLink.pid } : {}),
              description: `Community PID Fee (${canonicalLink?.pid || input.pid || 'PID'}) · ${tid} · from payment to ${receiverUser.uin}`.slice(0, 380),
              scope: 'Global',
              country: actor.country,
              city: actor.city,
              district: actor.district,
              createdAt: nowIso,
              isMock: false,
            };
            trx.set(doc(db, 'ledger', feeLedgerId), ownerFeeLedger);
            createdDirectLedgers.push(ownerFeeLedger);
            allocations.push({
              receiverUid: communityOwnerUid,
              receiverUin: communityOwnerUin,
              receiverName: `${communityOwnerName || communityOwnerUin} (PID Fee)`,
              subtotalKaram: appliedCommunityFeeKaram,
              feeKaram: 0,
              ledgerTxId: feeLedgerId,
            });
          }

          committedDirectTx = {
            id: tid,
            tid,
            optionType: input.optionType,
            pid: canonicalLink?.pid || input.pid,
            payLinkId: canonicalLink?.id || input.payLinkId,
            issuerUin: canonicalLink?.issuerUin || input.issuerUin,
            senderUid: fb.uid,
            senderUin: actor.uin,
            senderName: actor.displayName,
            receiverUid: receiverUser.uid,
            receiverUin: receiverUser.uin,
            receiverName: receiverUser.displayName,
            receiverAllocations: allocations,
            items: [],
            purpose: cleanPurpose,
            subtotalKaram: subtotal,
            feeKaram: totalFee,
            totalAmountKaram: totalRequired,
            paymentStatus: 'Successful',
            serviceStatus: isCommunity ? 'Awaiting Delivery' : 'NotApplicable',
            serviceConfirmation: isCommunity ? 'Pending' : undefined,
            subscriptionStatus: 'None',
            refundStatus: isCommunity ? 'NotEligibleBeforeConfirmation' : 'None',
            idempotencyKey: idemKey,
            isCommunityPidLink: isCommunityPidLink || undefined,
            pidOwnerUid: isCommunityPidLink ? communityOwnerUid : undefined,
            pidOwnerUin: isCommunityPidLink ? communityOwnerUin : undefined,
            allowedDomain: isCommunityPidLink ? canonicalLink?.allowedDomain : undefined,
            communityFeeMode: isCommunityPidLink ? effCommunityFeeMode : undefined,
            communityFeeValue: isCommunityPidLink ? effCommunityFeeValue : undefined,
            communityFeeKaram: isCommunityPidLink ? appliedCommunityFeeKaram : undefined,
            netReceiverKaram: isCommunityPidLink ? netToMemberKaram : undefined,
            communityFeeLedgerTxId: feeLedgerId,
            createdAt: nowIso,
            updatedAt: nowIso,
            isMock: false,
          };

          trx.set(doc(db, 'platform_records', tid), {
            id: tid,
            domain: 'pay_tx_record',
            ownerUid: fb.uid,
            title: `${tid} · ${isCommunityPidLink ? `Community PID (${canonicalLink?.pid || ''})` : isCommunity ? 'Community Service' : 'P2P Payment'}`,
            payload: stripUndefinedDeep(committedDirectTx),
            isMock: false,
            updatedAt: nowIso,
          });
        });

        if (!committedDirectTx) return null;
        usersRef.current = usersRef.current.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: nextSenderBal } : u));
        _setUsers((prev) => prev.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: nextSenderBal } : u)));
        if (createdDirectLedgers.length > 0) _setLedger((prev) => [...createdDirectLedgers, ...prev]);
        _setPayTransactions((prev) => [committedDirectTx!, ...prev]);
        if (idemKey) idempotencyResultsRef.current.set(idemKey, committedDirectTx);
        showToast(
          isCommunityPidLink
            ? `Paid ${netToMemberKaram} K directly to ${receiverUser.uin}${appliedCommunityFeeKaram > 0 ? ` (+ ${appliedCommunityFeeKaram} K PID fee to ${communityOwnerUin})` : ''}. TID: ${tid}`
            : isCommunity
              ? `Community payment sent (${tid}). Awaiting service delivery from ${receiverUser.uin}.`
              : `Sent ${subtotal} K to ${receiverUser.uin}. TID: ${tid}`,
          'success'
        );
        return committedDirectTx;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Akrmna Pay transaction failed.';
        showToast(msg, 'error');
        return null;
      } finally {
        if (idemKey) inFlightKeysRef.current.delete(idemKey);
      }
    },
    [adminConfig.monthlyServiceFeePct, currentUser, requireAuth, showToast]
  );

  const createSubscriptionPlan = useCallback(
    async (input: {
      platformId: string;
      planName: string;
      description?: string;
      priceKaram: number;
      billingPeriod: 'Weekly' | 'Monthly' | 'Yearly';
    }): Promise<AkrmnaPaySubscriptionPlan | null> => {
      if (!requireAuth('create a subscription plan under a PID')) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const plat = payPlatformsRef.current.find((p) => p.id === input.platformId);
      if (!plat || plat.ownerUid !== actor.uid) {
        showToast('Only the PID owner can create subscription plans for this platform.', 'error');
        return null;
      }
      const cleanPrice = Number(Number(input.priceKaram).toFixed(2));
      if (!Number.isFinite(cleanPrice) || cleanPrice <= 0) {
        showToast('Subscription price must be positive.', 'error');
        return null;
      }
      const nowIso = new Date().toISOString();
      const id = `paysubplan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const plan: AkrmnaPaySubscriptionPlan = {
        id,
        pid: plat.pid,
        platformRecordId: plat.id,
        ownerUid: actor.uid,
        ownerUin: actor.uin,
        ownerName: actor.displayName,
        planName: input.planName.trim().slice(0, 120) || `${plat.pid} Plan`,
        description: input.description?.trim().slice(0, 400),
        priceKaram: cleanPrice,
        billingPeriod: input.billingPeriod,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
        isMock: false,
      };
      _setPaySubscriptionPlans((prev) => [plan, ...prev]);
      await syncRecordToFirestore('pay_subscription_plan', plan.id, `${plan.pid} · ${plan.planName}`, plan, false, actor.uid);
      showToast(`Created ${plan.billingPeriod} subscription "${plan.planName}" under ${plan.pid}.`, 'success');
      return plan;
    },
    [currentUser, requireAuth, showToast, syncRecordToFirestore]
  );

  const updateSubscriptionPlanPrice = useCallback(
    async (planId: string, newPriceKaram: number): Promise<boolean> => {
      if (!requireAuth('update subscription plan pricing')) return false;
      const fb = firebaseUserRef.current!;
      const plan = paySubscriptionPlansRef.current.find((p) => p.id === planId);
      if (!plan || plan.ownerUid !== fb.uid) return false;
      const cleanPrice = Number(Number(newPriceKaram).toFixed(2));
      if (!Number.isFinite(cleanPrice) || cleanPrice <= 0) return false;
      const nowIso = new Date().toISOString();
      const updated: AkrmnaPaySubscriptionPlan = {
        ...plan,
        previousPriceKaram: plan.priceKaram,
        priceKaram: cleanPrice,
        priceChangedAt: nowIso,
        updatedAt: nowIso,
      };
      _setPaySubscriptionPlans((prev) => prev.map((p) => (p.id === planId ? updated : p)));
      await syncRecordToFirestore('pay_subscription_plan', plan.id, `${plan.pid} · ${plan.planName}`, updated, false, plan.ownerUid);
      showToast(`Updated plan price to ${cleanPrice} K. Existing subscribers will receive advance price-change disclosure before renewal.`, 'info');
      return true;
    },
    [requireAuth, showToast, syncRecordToFirestore]
  );

  const subscribeToPlan = useCallback(
    async (
      planId: string,
      idempotencyKey?: string,
      meta?: { payLinkId?: string; issuerUin?: string }
    ): Promise<AkrmnaPaySubscription | null> => {
      if (!requireAuth('authorize a recurring subscription')) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const plan = paySubscriptionPlansRef.current.find((p) => p.id === planId);
      if (!plan) {
        showToast('Subscription plan not found.', 'error');
        return null;
      }
      if (plan.ownerUid === actor.uid) {
        showToast('You cannot subscribe to your own plan.', 'error');
        return null;
      }
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const randHex = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
      const tid = `TID-${nowMs}-${randHex}`;
      const subId = `paysub-${nowMs}-${randHex.slice(0, 4)}`;
      const feePct = (adminConfig.monthlyServiceFeePct ?? 1) / 100;
      const feeKaram = Number((plan.priceKaram * feePct).toFixed(2));
      const totalRequired = Number((plan.priceKaram + feeKaram).toFixed(2));
      const nextDate = nextBillingDateIso(nowIso, plan.billingPeriod);

      let nextBal = actor.balanceKaram;
      let createdSub: AkrmnaPaySubscription | null = null;
      let createdLedger: LedgerTransaction | null = null;
      let createdTx: AkrmnaPayTransaction | null = null;

      try {
        await runTransaction(db, async (trx) => {
          const privRef = doc(db, 'users_private', fb.uid);
          const privSnap = await trx.get(privRef);
          const liveBal = privSnap.exists() ? Number(privSnap.data().balanceKaram || 0) : actor.balanceKaram;
          if (liveBal < totalRequired) {
            throw new Error(`Insufficient Spendable Karam to start subscription (need ${totalRequired.toFixed(2)} K).`);
          }
          nextBal = Number((liveBal - totalRequired).toFixed(2));
          trx.set(
            privRef,
            {
              uid: fb.uid,
              uin: actor.uin,
              email: (fb.email || actor.email).slice(0, 200),
              balanceKaram: nextBal,
              updatedAt: nowIso,
            },
            { merge: true }
          );

          const lId = `tx-${nowMs}-${randHex.slice(0, 6)}`;
          createdLedger = {
            id: lId,
            fromUid: fb.uid,
            fromUin: actor.uin,
            toUid: plan.ownerUid,
            toUin: plan.ownerUin,
            toName: plan.ownerName,
            amountKaram: plan.priceKaram,
            feeKaram,
            type: 'PaySubscription',
            tid,
            pid: plan.pid,
            description: `Subscription "${plan.planName}" (${plan.billingPeriod}) · PID ${plan.pid} · ${tid}`,
            scope: 'Global',
            country: actor.country,
            city: actor.city,
            district: actor.district,
            createdAt: nowIso,
            isMock: false,
          };
          trx.set(doc(db, 'ledger', lId), createdLedger);

          createdSub = {
            id: subId,
            planId: plan.id,
            pid: plan.pid,
            platformRecordId: plan.platformRecordId,
            ownerUid: plan.ownerUid,
            ownerUin: plan.ownerUin,
            ownerName: plan.ownerName,
            subscriberUid: fb.uid,
            subscriberUin: actor.uin,
            subscriberName: actor.displayName,
            planName: plan.planName,
            priceKaram: plan.priceKaram,
            billingPeriod: plan.billingPeriod,
            status: 'Active',
            nextPaymentDate: nextDate,
            paidThroughDate: nextDate,
            history: [
              {
                tid,
                chargedAt: nowIso,
                amountKaram: plan.priceKaram,
                feeKaram,
                status: 'Successful',
                note: `Initial authorization (${plan.billingPeriod})`,
              },
            ],
            createdAt: nowIso,
            updatedAt: nowIso,
            isMock: false,
          };
          trx.set(doc(db, 'platform_records', subId), {
            id: subId,
            domain: 'pay_subscription',
            ownerUid: fb.uid,
            title: `${plan.pid} · ${plan.planName}`,
            payload: stripUndefinedDeep(createdSub),
            isMock: false,
            updatedAt: nowIso,
          });

          createdTx = {
            id: tid,
            tid,
            optionType: 'Option3',
            pid: plan.pid,
            platformRecordId: plan.platformRecordId,
            payLinkId: meta?.payLinkId,
            issuerUin: meta?.issuerUin || plan.ownerUin,
            senderUid: fb.uid,
            senderUin: actor.uin,
            senderName: actor.displayName,
            receiverUid: plan.ownerUid,
            receiverUin: plan.ownerUin,
            receiverName: plan.ownerName,
            receiverAllocations: [
              {
                receiverUid: plan.ownerUid,
                receiverUin: plan.ownerUin,
                receiverName: plan.ownerName,
                subtotalKaram: plan.priceKaram,
                feeKaram,
                ledgerTxId: lId,
              },
            ],
            items: [],
            purpose: `Subscription: ${plan.planName} (${plan.billingPeriod})`,
            subtotalKaram: plan.priceKaram,
            feeKaram,
            totalAmountKaram: totalRequired,
            paymentStatus: 'Successful',
            serviceStatus: 'NotApplicable',
            subscriptionId: subId,
            subscriptionStatus: 'Active',
            refundStatus: 'None',
            idempotencyKey,
            createdAt: nowIso,
            updatedAt: nowIso,
            isMock: false,
          };
          trx.set(doc(db, 'platform_records', tid), {
            id: tid,
            domain: 'pay_tx_record',
            ownerUid: fb.uid,
            title: `${tid} · ${plan.planName}`,
            payload: stripUndefinedDeep(createdTx),
            isMock: false,
            updatedAt: nowIso,
          });
        });

        usersRef.current = usersRef.current.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: nextBal } : u));
        _setUsers((prev) => prev.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: nextBal } : u)));
        if (createdLedger) _setLedger((prev) => [createdLedger!, ...prev]);
        if (createdSub) _setPaySubscriptions((prev) => [createdSub!, ...prev]);
        if (createdTx) _setPayTransactions((prev) => [createdTx!, ...prev]);
        showToast(`Authorized ${plan.planName} (${plan.billingPeriod})! TID: ${tid}`, 'success');
        return createdSub;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Subscription authorization failed.', 'error');
        return null;
      }
    },
    [adminConfig.monthlyServiceFeePct, currentUser, requireAuth, showToast]
  );

  const renewSubscriptionCycle = useCallback(
    async (subscriptionId: string, acknowledgePriceChange = false): Promise<boolean> => {
      if (!requireAuth('process subscription renewal')) return false;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const sub = paySubscriptionsRef.current.find((s) => s.id === subscriptionId);
      if (!sub || sub.subscriberUid !== fb.uid) return false;
      if (sub.status === 'Cancelled') {
        showToast('Subscription is cancelled — no further payments can be collected.', 'error');
        return false;
      }
      const plan = paySubscriptionPlansRef.current.find((p) => p.id === sub.planId);
      const effectivePrice = plan ? plan.priceKaram : sub.priceKaram;
      if (plan && plan.priceKaram !== sub.priceKaram && !acknowledgePriceChange) {
        showToast(
          `Price change disclosure: "${sub.planName}" changed from ${sub.priceKaram} K to ${plan.priceKaram} K. Please confirm the new price before renewal.`,
          'info'
        );
        return false;
      }

      const feePct = (adminConfig.monthlyServiceFeePct ?? 1) / 100;
      const feeKaram = Number((effectivePrice * feePct).toFixed(2));
      const totalRequired = Number((effectivePrice + feeKaram).toFixed(2));
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const randHex = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
      const tid = `TID-${nowMs}-${randHex}`;

      try {
        let nextBal = actor.balanceKaram;
        let updatedSub: AkrmnaPaySubscription | null = null;
        let ledgerTxLocal: LedgerTransaction | null = null;
        let payTxLocal: AkrmnaPayTransaction | null = null;

        await runTransaction(db, async (trx) => {
          const privRef = doc(db, 'users_private', fb.uid);
          const privSnap = await trx.get(privRef);
          const liveBal = privSnap.exists() ? Number(privSnap.data().balanceKaram || 0) : actor.balanceKaram;
          if (liveBal < totalRequired) {
            // Failed renewal must NEVER record Successful
            const failedSub: AkrmnaPaySubscription = {
              ...sub,
              status: 'PaymentFailed',
              lastError: `Insufficient Spendable Balance (needed ${totalRequired.toFixed(2)} K)`,
              history: [
                {
                  tid,
                  chargedAt: nowIso,
                  amountKaram: effectivePrice,
                  feeKaram,
                  status: 'Failed',
                  note: 'Failed renewal: insufficient balance',
                },
                ...sub.history,
              ],
              updatedAt: nowIso,
            };
            updatedSub = failedSub;
            trx.update(doc(db, 'platform_records', sub.id), {
              payload: stripUndefinedDeep(failedSub),
              updatedAt: nowIso,
            });
            payTxLocal = {
              id: tid,
              tid,
              optionType: 'Option3',
              pid: sub.pid,
              platformRecordId: sub.platformRecordId,
              senderUid: fb.uid,
              senderUin: actor.uin,
              senderName: actor.displayName,
              receiverUid: sub.ownerUid,
              receiverUin: sub.ownerUin,
              receiverName: sub.ownerName,
              receiverAllocations: [],
              items: [],
              purpose: `Failed renewal: ${sub.planName}`,
              subtotalKaram: effectivePrice,
              feeKaram,
              totalAmountKaram: totalRequired,
              paymentStatus: 'Failed',
              serviceStatus: 'NotApplicable',
              subscriptionId: sub.id,
              subscriptionStatus: 'PaymentFailed',
              refundStatus: 'None',
              createdAt: nowIso,
              updatedAt: nowIso,
              isMock: false,
            };
            trx.set(doc(db, 'platform_records', tid), {
              id: tid,
              domain: 'pay_tx_record',
              ownerUid: fb.uid,
              title: `${tid} · Failed Renewal`,
              payload: stripUndefinedDeep(payTxLocal),
              isMock: false,
              updatedAt: nowIso,
            });
            return;
          }

          nextBal = Number((liveBal - totalRequired).toFixed(2));
          trx.set(
            privRef,
            {
              uid: fb.uid,
              uin: actor.uin,
              email: (fb.email || actor.email).slice(0, 200),
              balanceKaram: nextBal,
              updatedAt: nowIso,
            },
            { merge: true }
          );

          const lId = `tx-${nowMs}-${randHex.slice(0, 6)}`;
          ledgerTxLocal = {
            id: lId,
            fromUid: fb.uid,
            fromUin: actor.uin,
            toUid: sub.ownerUid,
            toUin: sub.ownerUin,
            toName: sub.ownerName,
            amountKaram: effectivePrice,
            feeKaram,
            type: 'PaySubscription',
            tid,
            pid: sub.pid,
            description: `Renewal "${sub.planName}" · PID ${sub.pid} · ${tid}`,
            scope: 'Global',
            country: actor.country,
            city: actor.city,
            district: actor.district,
            createdAt: nowIso,
            isMock: false,
          };
          trx.set(doc(db, 'ledger', lId), ledgerTxLocal);

          const nextDate = nextBillingDateIso(sub.paidThroughDate || nowIso, sub.billingPeriod);
          updatedSub = {
            ...sub,
            priceKaram: effectivePrice,
            pendingNewPriceKaram: undefined,
            status: 'Active',
            lastError: undefined,
            nextPaymentDate: nextDate,
            paidThroughDate: nextDate,
            history: [
              {
                tid,
                chargedAt: nowIso,
                amountKaram: effectivePrice,
                feeKaram,
                status: 'Successful',
                note: `Cycle renewed (${sub.billingPeriod})`,
              },
              ...sub.history,
            ],
            updatedAt: nowIso,
          };
          trx.update(doc(db, 'platform_records', sub.id), {
            payload: stripUndefinedDeep(updatedSub),
            updatedAt: nowIso,
          });

          payTxLocal = {
            id: tid,
            tid,
            optionType: 'Option3',
            pid: sub.pid,
            platformRecordId: sub.platformRecordId,
            senderUid: fb.uid,
            senderUin: actor.uin,
            senderName: actor.displayName,
            receiverUid: sub.ownerUid,
            receiverUin: sub.ownerUin,
            receiverName: sub.ownerName,
            receiverAllocations: [
              {
                receiverUid: sub.ownerUid,
                receiverUin: sub.ownerUin,
                receiverName: sub.ownerName,
                subtotalKaram: effectivePrice,
                feeKaram,
                ledgerTxId: lId,
              },
            ],
            items: [],
            purpose: `Subscription Renewal: ${sub.planName}`,
            subtotalKaram: effectivePrice,
            feeKaram,
            totalAmountKaram: totalRequired,
            paymentStatus: 'Successful',
            serviceStatus: 'NotApplicable',
            subscriptionId: sub.id,
            subscriptionStatus: 'Active',
            refundStatus: 'None',
            createdAt: nowIso,
            updatedAt: nowIso,
            isMock: false,
          };
          trx.set(doc(db, 'platform_records', tid), {
            id: tid,
            domain: 'pay_tx_record',
            ownerUid: fb.uid,
            title: `${tid} · ${sub.planName}`,
            payload: stripUndefinedDeep(payTxLocal),
            isMock: false,
            updatedAt: nowIso,
          });
        });

        if (updatedSub) {
          const finalSub = updatedSub as AkrmnaPaySubscription;
          _setPaySubscriptions((prev) => prev.map((s) => (s.id === sub.id ? finalSub : s)));
          if (payTxLocal) _setPayTransactions((prev) => [payTxLocal!, ...prev]);
          if (finalSub.status === 'PaymentFailed') {
            showToast(`Renewal failed (${tid}): ${finalSub.lastError}`, 'error');
            return false;
          }
          usersRef.current = usersRef.current.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: nextBal } : u));
          _setUsers((prev) => prev.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: nextBal } : u)));
          if (ledgerTxLocal) _setLedger((prev) => [ledgerTxLocal!, ...prev]);
          showToast(`Subscription renewed! TID: ${tid}`, 'success');
          return true;
        }
        return false;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Subscription renewal failed.', 'error');
        return false;
      }
    },
    [adminConfig.monthlyServiceFeePct, currentUser, requireAuth, showToast]
  );

  const cancelSubscription = useCallback(
    async (subscriptionId: string): Promise<boolean> => {
      if (!requireAuth('cancel a subscription')) return false;
      const fb = firebaseUserRef.current!;
      const sub = paySubscriptionsRef.current.find((s) => s.id === subscriptionId);
      if (!sub || sub.subscriberUid !== fb.uid) return false;
      if (sub.status === 'Cancelled') return true;
      const nowIso = new Date().toISOString();
      const updated: AkrmnaPaySubscription = {
        ...sub,
        status: 'Cancelled',
        cancelledAt: nowIso,
        history: [
          {
            tid: `CANCEL-${Date.now()}`,
            chargedAt: nowIso,
            amountKaram: 0,
            feeKaram: 0,
            status: 'Cancelled',
            note: `Cancelled by customer; access retained through ${new Date(sub.paidThroughDate).toLocaleDateString()}`,
          },
          ...sub.history,
        ],
        updatedAt: nowIso,
      };
      _setPaySubscriptions((prev) => prev.map((s) => (s.id === sub.id ? updated : s)));
      await updateDoc(doc(db, 'platform_records', sub.id), {
        payload: stripUndefinedDeep(updated),
        updatedAt: nowIso,
      });
      showToast(`Subscription cancelled. Next scheduled payment stopped; access retained through ${new Date(sub.paidThroughDate).toLocaleDateString()}.`, 'info');
      return true;
    },
    [requireAuth, showToast]
  );

  const submitCommunityServiceDelivery = useCallback(
    async (tid: string, deliveryNote: string): Promise<boolean> => {
      if (!requireAuth('submit community service delivery')) return false;
      const fb = firebaseUserRef.current!;
      const tx = payTransactionsRef.current.find((t) => t.tid === tid || t.id === tid);
      if (!tx || tx.optionType !== 'Option5') return false;
      if (tx.receiverUid !== fb.uid) {
        showToast('Only the designated service receiver can submit delivery.', 'error');
        return false;
      }
      if (tx.serviceStatus !== 'Awaiting Delivery') {
        showToast(`Cannot submit delivery while service status is ${tx.serviceStatus}.`, 'error');
        return false;
      }
      const nowIso = new Date().toISOString();
      const note = deliveryNote.trim().slice(0, 400) || 'Service delivered';
      await updateDoc(doc(db, 'platform_records', tx.id), {
        'payload.serviceStatus': 'Delivery Submitted',
        'payload.deliveryNote': note,
        'payload.deliverySubmittedAt': nowIso,
        'payload.updatedAt': nowIso,
        updatedAt: nowIso,
      });
      _setPayTransactions((prev) =>
        prev.map((p) =>
          p.id === tx.id
            ? { ...p, serviceStatus: 'Delivery Submitted', deliveryNote: note, deliverySubmittedAt: nowIso, updatedAt: nowIso }
            : p
        )
      );
      showToast(`Service delivery submitted for ${tx.tid}. Waiting for sender examination & confirmation.`, 'success');
      return true;
    },
    [requireAuth, showToast]
  );

  const confirmCommunityServiceDelivery = useCallback(
    async (tid: string, decision: 'confirm' | 'dispute'): Promise<boolean> => {
      if (!requireAuth('confirm or dispute community service delivery')) return false;
      const fb = firebaseUserRef.current!;
      const tx = payTransactionsRef.current.find((t) => t.tid === tid || t.id === tid);
      if (!tx || tx.optionType !== 'Option5') return false;
      if (tx.senderUid !== fb.uid) {
        showToast('Only the sender can examine and confirm or dispute this service.', 'error');
        return false;
      }
      if (tx.serviceStatus !== 'Awaiting Delivery' && tx.serviceStatus !== 'Delivery Submitted') {
        showToast(`Service status is already ${tx.serviceStatus}.`, 'info');
        return false;
      }
      const nowIso = new Date().toISOString();
      const isConfirm = decision === 'confirm';
      const nextServiceStatus = isConfirm ? 'Completed' : 'Disputed';
      const nextConfirmation = isConfirm ? 'Confirmed' : 'Disputed';
      const nextRefundStatus = isConfirm ? 'Eligible' : 'NotEligibleBeforeConfirmation';

      await updateDoc(doc(db, 'platform_records', tx.id), {
        'payload.serviceStatus': nextServiceStatus,
        'payload.serviceConfirmation': nextConfirmation,
        'payload.serviceConfirmedAt': nowIso,
        'payload.refundStatus': nextRefundStatus,
        'payload.updatedAt': nowIso,
        updatedAt: nowIso,
      });
      _setPayTransactions((prev) =>
        prev.map((p) =>
          p.id === tx.id
            ? {
                ...p,
                serviceStatus: nextServiceStatus,
                serviceConfirmation: nextConfirmation,
                serviceConfirmedAt: nowIso,
                refundStatus: nextRefundStatus,
                updatedAt: nowIso,
              }
            : p
        )
      );
      showToast(
        isConfirm
          ? `Service confirmed & Completed (${tx.tid}). Post-confirmation refund examination is now available if needed.`
          : `Service marked Disputed (${tx.tid}). Refund examination remains blocked until service is confirmed.`,
        isConfirm ? 'success' : 'info'
      );
      return true;
    },
    [requireAuth, showToast]
  );

  const requestCommunityRefundExamination = useCallback(
    async (tid: string, reason: string): Promise<boolean> => {
      if (!requireAuth('request post-confirmation refund examination')) return false;
      const fb = firebaseUserRef.current!;
      const tx = payTransactionsRef.current.find((t) => t.tid === tid || t.id === tid);
      if (!tx || tx.optionType !== 'Option5') return false;
      if (tx.senderUid !== fb.uid) {
        showToast('Only the sender can request a refund examination.', 'error');
        return false;
      }
      if (tx.serviceStatus !== 'Completed' || tx.serviceConfirmation !== 'Confirmed') {
        showToast('Refund examination is NOT permitted before service delivery has been confirmed by the sender.', 'error');
        return false;
      }
      const nowIso = new Date().toISOString();
      const cleanReason = reason.trim().slice(0, 300) || 'Post-confirmation quality/delivery review';
      await updateDoc(doc(db, 'platform_records', tx.id), {
        'payload.refundStatus': 'Examining',
        'payload.refundReason': cleanReason,
        'payload.updatedAt': nowIso,
        updatedAt: nowIso,
      });
      _setPayTransactions((prev) =>
        prev.map((p) =>
          p.id === tx.id ? { ...p, refundStatus: 'Examining', refundReason: cleanReason, updatedAt: nowIso } : p
        )
      );
      showToast(`Refund examination opened for ${tx.tid} (subject to review — does not guarantee refund).`, 'info');
      return true;
    },
    [requireAuth, showToast]
  );

  const resolveCommunityRefundExamination = useCallback(
    async (tid: string, approve: boolean, note: string): Promise<boolean> => {
      if (!requireAuth('resolve refund examination')) return false;
      const fb = firebaseUserRef.current!;
      const tx = payTransactionsRef.current.find((t) => t.tid === tid || t.id === tid);
      if (!tx || tx.optionType !== 'Option5' || tx.receiverUid !== fb.uid) return false;
      if (tx.serviceStatus !== 'Completed' || tx.refundStatus !== 'Examining') return false;
      const nowIso = new Date().toISOString();
      const nextRefundStatus = approve ? 'RefundApproved' : 'RefundDenied';
      const nextPayStatus = approve ? 'Reversed' : tx.paymentStatus;
      const cleanReason = note.trim().slice(0, 300) || (approve ? 'Approved after review' : 'Denied after review');

      await updateDoc(doc(db, 'platform_records', tx.id), {
        'payload.refundStatus': nextRefundStatus,
        'payload.paymentStatus': nextPayStatus,
        'payload.refundReason': cleanReason,
        'payload.updatedAt': nowIso,
        updatedAt: nowIso,
      });
      _setPayTransactions((prev) =>
        prev.map((p) =>
          p.id === tx.id
            ? { ...p, refundStatus: nextRefundStatus, paymentStatus: nextPayStatus, refundReason: cleanReason, updatedAt: nowIso }
            : p
        )
      );
      showToast(approve ? `Refund approved for ${tx.tid}.` : `Refund denied for ${tx.tid} after review.`, 'info');
      return true;
    },
    [requireAuth, showToast]
  );

  const issuePrintedKaram = useCallback(
    async (amountKaram: number): Promise<PrintedKaramVoucher | null> => {
      if (!requireAuth('issue self-printed Karam from your balance')) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const cleanAmt = Number(Number(amountKaram).toFixed(2));
      if (!Number.isFinite(cleanAmt) || cleanAmt <= 0 || cleanAmt > 100_000) {
        showToast('Printed Karam amount must be between 0.01 and 100,000 K.', 'error');
        return null;
      }

      const { plain, masked } = generatePrintedKaramCode();
      const voucherHash = await hashVoucherReferenceHex(plain);
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const ledgerId = `tx-pkissue-${nowMs}`;

      try {
        let nextBal = actor.balanceKaram;
        await runTransaction(db, async (trx) => {
          const privRef = doc(db, 'users_private', fb.uid);
          const privSnap = await trx.get(privRef);
          const liveBal = privSnap.exists() ? Number(privSnap.data().balanceKaram || 0) : actor.balanceKaram;
          if (liveBal < cleanAmt) {
            throw new Error(`Insufficient Spendable Karam balance (need ${cleanAmt.toFixed(2)} K).`);
          }
          nextBal = Number((liveBal - cleanAmt).toFixed(2));
          trx.set(
            privRef,
            {
              uid: fb.uid,
              uin: actor.uin,
              email: (fb.email || actor.email).slice(0, 200),
              balanceKaram: nextBal,
              updatedAt: nowIso,
            },
            { merge: true }
          );

          trx.set(doc(db, 'printed_karam', voucherHash), {
            id: voucherHash,
            voucherHash,
            maskedHint: masked,
            issuerUid: fb.uid,
            issuerUin: actor.uin,
            issuerName: actor.displayName.slice(0, 120),
            amountKaram: cleanAmt,
            status: 'Issued',
            issuedAt: nowIso,
          });

          const lTx: LedgerTransaction = {
            id: ledgerId,
            fromUid: fb.uid,
            fromUin: actor.uin,
            toUin: 'PRINTED-KARAM',
            toName: 'Self-Printed Karam Voucher',
            amountKaram: cleanAmt,
            feeKaram: 0,
            type: 'PrintedKaramIssue',
            description: `Issued Printed Karam (${masked})`,
            scope: 'Global',
            country: actor.country,
            city: actor.city,
            district: actor.district,
            createdAt: nowIso,
            isMock: false,
          };
          trx.set(doc(db, 'ledger', ledgerId), lTx);
        });

        try {
          const prevLocal = JSON.parse(localStorage.getItem(`akrmna_pk_plain_${fb.uid}`) || '{}') as Record<string, string>;
          prevLocal[voucherHash] = plain;
          localStorage.setItem(`akrmna_pk_plain_${fb.uid}`, JSON.stringify(prevLocal));
        } catch {
          // ignore quota error
        }

        const voucher: PrintedKaramVoucher = {
          id: voucherHash,
          voucherHash,
          maskedHint: masked,
          issuerUid: fb.uid,
          issuerUin: actor.uin,
          issuerName: actor.displayName,
          amountKaram: cleanAmt,
          status: 'Issued',
          issuedAt: nowIso,
          localReferenceCode: plain,
        };

        usersRef.current = usersRef.current.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: nextBal } : u));
        _setUsers((prev) => prev.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: nextBal } : u)));
        _setPrintedKaramVouchers((prev) => [voucher, ...prev.filter((v) => v.id !== voucherHash)]);
        showToast(`Printed ${cleanAmt} Karam! Copy or print your reference code safely.`, 'success');
        return voucher;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to issue Printed Karam.', 'error');
        return null;
      }
    },
    [currentUser, requireAuth, showToast]
  );

  const redeemPrintedKaram = useCallback(
    async (referenceCode: string): Promise<{ ok: boolean; amountKaram?: number; message: string }> => {
      if (!requireAuth('redeem a Printed Karam reference number')) {
        return { ok: false, message: 'Please sign in first.' };
      }
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const cleanedInput = referenceCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
      if (cleanedInput.length < 10) {
        const msg = 'Enter a valid Printed Karam reference number (e.g. AKP-XXXX-XXXX-XXXX-XXXX).';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }
      const voucherHash = await hashVoucherReferenceHex(cleanedInput);
      const claimId = `claim_pk_${voucherHash}_${fb.uid}`;
      const nowIso = new Date().toISOString();

      try {
        let redeemedAmt = 0;
        let nextBal = actor.balanceKaram;

        await runTransaction(db, async (trx) => {
          const vRef = doc(db, 'printed_karam', voucherHash);
          const vSnap = await trx.get(vRef);
          if (!vSnap.exists()) {
            throw new Error('Invalid Printed Karam reference number.');
          }
          const vData = vSnap.data() as PrintedKaramVoucher;
          if (vData.status !== 'Issued') {
            throw new Error('This Printed Karam reference number has already been redeemed.');
          }

          const privRef = doc(db, 'users_private', fb.uid);
          const privSnap = await trx.get(privRef);
          const liveBal = privSnap.exists() ? Number(privSnap.data().balanceKaram || 0) : actor.balanceKaram;

          redeemedAmt = Number(vData.amountKaram);
          nextBal = Number((liveBal + redeemedAmt).toFixed(2));

          trx.set(doc(db, 'karam_claims', claimId), {
            id: claimId,
            claimantUid: fb.uid,
            sourceType: 'printed_karam_redeem',
            sourceId: voucherHash,
            amountKaram: redeemedAmt,
            createdAt: nowIso,
          });

          trx.update(vRef, {
            status: 'Redeemed',
            redeemedByUid: fb.uid,
            redeemedByUin: actor.uin,
            redeemedByName: actor.displayName.slice(0, 120),
            redeemedAt: nowIso,
          });

          trx.set(
            privRef,
            {
              uid: fb.uid,
              uin: actor.uin,
              email: (fb.email || actor.email).slice(0, 200),
              balanceKaram: nextBal,
              lastCreditClaimId: claimId,
              updatedAt: nowIso,
            },
            { merge: true }
          );
        });

        usersRef.current = usersRef.current.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: nextBal } : u));
        _setUsers((prev) => prev.map((u) => (u.uid === fb.uid ? { ...u, balanceKaram: nextBal } : u)));
        _setPrintedKaramVouchers((prev) =>
          prev.map((v) =>
            v.id === voucherHash
              ? {
                  ...v,
                  status: 'Redeemed',
                  redeemedByUid: fb.uid,
                  redeemedByUin: actor.uin,
                  redeemedByName: actor.displayName,
                  redeemedAt: nowIso,
                  localReferenceCode: undefined,
                }
              : v
          )
        );
        try {
          const prevLocal = JSON.parse(localStorage.getItem(`akrmna_pk_plain_${fb.uid}`) || '{}') as Record<string, string>;
          delete prevLocal[voucherHash];
          localStorage.setItem(`akrmna_pk_plain_${fb.uid}`, JSON.stringify(prevLocal));
        } catch {
          // ignore
        }

        const okMsg = `Redeemed +${redeemedAmt} Karam into ${actor.uin}! Reference number deactivated.`;
        showToast(okMsg, 'success');
        return { ok: true, amountKaram: redeemedAmt, message: okMsg };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to redeem Printed Karam.';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }
    },
    [currentUser, requireAuth, showToast]
  );

  // -------------------------------------------------------------------------
  // Akrmna Quality Assurance & Hands-On Services Actions
  // -------------------------------------------------------------------------

  const currentUserQaRoles = useMemo<QaRole[]>(() => {
    if (!isSignedIn) return ['Visitor'];
    const base: Set<QaRole> = new Set(['RegisteredUser', 'Contributor', 'Tester', 'TestSubject']);
    if (isAdminUser) {
      base.add('Reviewer');
      base.add('Administrator');
    }
    const perm = qaPermissions.find((p) => p.uid === currentUser.uid);
    if (perm?.roles) {
      perm.roles.forEach((r) => base.add(r));
    }
    return Array.from(base);
  }, [currentUser.uid, isAdminUser, isSignedIn, qaPermissions]);

  const appendQaAuditLog = useCallback(
    async (params: {
      action: string;
      targetType: QaAuditLogEntry['targetType'];
      targetId: string;
      summary: string;
    }) => {
      const fb = firebaseUserRef.current;
      const actor = fb ? usersRef.current.find((u) => u.uid === fb.uid) || currentUser : currentUser;
      const logEntry: QaAuditLogEntry = {
        id: `qaaudit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId,
        actorUid: fb?.uid || actor.uid,
        actorUin: actor.uin,
        actorName: actor.displayName,
        summary: params.summary.slice(0, 400),
        createdAt: new Date().toISOString(),
      };
      _setQaAuditLogs((prev) => [logEntry, ...prev]);
      if (fb) {
        try {
          await setDoc(doc(db, 'qa_audit_logs', logEntry.id), stripUndefinedDeep(logEntry));
        } catch (err) {
          console.warn('QA audit log sync warning:', err);
        }
      }
    },
    [currentUser]
  );

  const openQaEntryById = useCallback(
    (entryIdOrSource: string) => {
      const target = qaEntries.find(
        (e) =>
          e.id === entryIdOrSource ||
          e.sourceNumber.toLowerCase() === entryIdOrSource.trim().toLowerCase()
      );
      setQaFocusEntryId(target ? target.id : entryIdOrSource);
      _setActiveSection('qa_services');
    },
    [qaEntries]
  );

  const saveQaResearchEntry = useCallback(
    async (
      draft: {
        id?: string;
        sourceNumber: string;
        category: QaCategory;
        fields: QaCategoryFieldsUnion;
        linkedSourceNumbers: string[];
        addedValueScore: number;
        ethicalReviewConfirmed?: boolean;
        ethicalReviewNote?: string;
        patentInfo?: QaPatentRecord;
        submitForReview?: boolean;
      },
      revisionReason?: string
    ): Promise<QaResearchEntry | null> => {
      if (!requireAuth('create or update a Quality Assurance research entry')) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;

      const cleanSource = draft.sourceNumber.trim().toUpperCase();
      if (!cleanSource || cleanSource.length < 3) {
        showToast('A unique Source Number (e.g. SRC-MAT-002) is required.', 'error');
        return null;
      }

      const duplicateSource = qaEntries.find(
        (e) => e.sourceNumber.toUpperCase() === cleanSource && e.id !== draft.id
      );
      if (duplicateSource) {
        showToast(`Source Number ${cleanSource} already belongs to "${duplicateSource.name}". Cross-link to it instead of overwriting.`, 'error');
        return null;
      }

      const existing = draft.id ? qaEntries.find((e) => e.id === draft.id) : undefined;
      const name = extractPrimaryNameFromFields(draft.category, draft.fields).trim();
      if (!name) {
        showToast('Please enter the primary name/title in Field #2.', 'error');
        return null;
      }

      const nowIso = new Date().toISOString();
      const clampedScore = Math.max(1, Math.min(10, Math.round(draft.addedValueScore || 5)));
      const feeKaram = calculateStudentCompletionKaram(clampedScore);
      const marketVal = extractMarketValueFromFields(draft.category, draft.fields).trim() || 'Not Specified';
      const fRec = draft.fields as unknown as Record<string, string>;
      const loc = (fRec.location || actor.city || 'Global').trim();
      const usageSummary = extractUsageFromFields(draft.category, draft.fields).trim() || name;

      const nextStatus: QaResearchEntry['workflowStatus'] = draft.submitForReview
        ? 'SubmittedForReview'
        : existing?.workflowStatus === 'Approved'
          ? 'Approved'
          : 'Draft';

      // Automatically run internal Akrmna non-exclusive profit-share patent check on save if not already checked
      let resolvedPatentInfo: QaPatentRecord | undefined = draft.patentInfo ?? existing?.patentInfo;
      if (!resolvedPatentInfo && name.length >= 2) {
        const candidates = [
          ...qaEntries
            .filter(
              (e) =>
                e.patentInfo?.isPatented &&
                e.id !== existing?.id &&
                e.sourceNumber.trim().toUpperCase() !== cleanSource
            )
            .map((e) => ({
              title: e.name,
              description: e.usageSummary,
              patentOwnerName: e.patentInfo?.patentOwnerName || e.authorName,
              patentOwnerUid: e.patentInfo?.patentOwnerUid || e.authorUid,
              patentOwnerUin: e.patentInfo?.patentOwnerUin || e.authorUin,
              patentNumberOrRef: e.patentInfo?.patentNumberOrRef,
              patentSummary: e.patentInfo?.patentSummary,
            })),
          ...qaInventionsRef.current
            .filter(
              (inv) =>
                !inv.isConfidential &&
                inv.entrySourceNumber.trim().toUpperCase() !== cleanSource
            )
            .map((inv) => ({
              title: inv.title,
              description: inv.technicalSummary,
              patentOwnerName: inv.inventorName,
              patentOwnerUid: inv.inventorUid,
              patentOwnerUin: inv.inventorUin,
              patentNumberOrRef: inv.filingOrGrantNumber || inv.id,
              patentSummary: inv.originalityAssessment,
            })),
          ...physicalProducts
            .filter((p) => p.patentInfo?.isPatented)
            .map((p) => ({
              title: p.title,
              description: p.description,
              patentOwnerName: p.patentInfo?.patentOwnerName || p.engineerName,
              patentOwnerUid: p.patentInfo?.patentOwnerUid || p.engineerUid,
              patentOwnerUin: p.patentInfo?.patentOwnerUin || p.engineerUin,
              patentNumberOrRef: p.patentInfo?.patentNumberOrRef,
              patentSummary: p.patentInfo?.patentSummary,
            })),
          ...marketplaceListings
            .filter((l) => l.patentInfo?.isPatented)
            .map((l) => ({
              title: l.title,
              description: l.description,
              patentOwnerName: l.patentInfo?.patentOwnerName || l.ownerName,
              patentOwnerUid: l.patentInfo?.patentOwnerUid || l.ownerUid,
              patentOwnerUin: l.patentInfo?.patentOwnerUin || l.ownerUin,
              patentNumberOrRef: l.patentInfo?.patentNumberOrRef || l.id,
              patentSummary: l.patentInfo?.patentSummary,
            })),
        ].slice(0, 80);
        const autoScan = runLocalInternalPatentScan({
          title: name,
          summary: usageSummary,
          authorName: existing?.authorName || actor.displayName,
          platformPatents: candidates,
          mode: 'qa',
        });
        resolvedPatentInfo = {
          checkedAt: autoScan.checkedAt,
          isPatented: autoScan.isPatented,
          patentStatusLabel: autoScan.patentStatusLabel,
          patentOwnerName: autoScan.patentOwnerName,
          patentOwnerUid: autoScan.patentOwnerUid,
          patentOwnerUin: autoScan.patentOwnerUin,
          patentNumberOrRef: autoScan.patentNumberOrRef,
          patentSummary: autoScan.patentSummary,
          royaltySharePct: autoScan.royaltySharePct,
          patentSource: autoScan.patentSource,
        };
      }

      const entry: QaResearchEntry = {
        id: existing?.id || `qa-entry-${Date.now()}`,
        sourceNumber: cleanSource,
        category: draft.category,
        name,
        usageSummary,
        location: loc,
        marketValue: marketVal,
        marketValueNumeric: parseNumericMarketValue(marketVal),
        fields: { ...draft.fields, sourceNumber: cleanSource } as QaCategoryFieldsUnion,
        linkedSourceNumbers: Array.from(
          new Set(draft.linkedSourceNumbers.map((s) => s.trim().toUpperCase()).filter((s) => s && s !== cleanSource))
        ),
        workflowStatus: nextStatus,
        evidenceClassification:
          existing?.evidenceClassification ||
          (draft.fields && Object.values(draft.fields).some((v) => String(v).length > 20)
            ? 'UnverifiedClaim'
            : 'UnverifiedClaim'),
        ethicalReviewConfirmed:
          draft.category === 'Healthcare' ? Boolean(draft.ethicalReviewConfirmed) : undefined,
        ethicalReviewNote: draft.ethicalReviewNote?.trim() || existing?.ethicalReviewNote,
        addedValueScore: clampedScore,
        studentCompletionFeeKaram: feeKaram,
        completionCount: existing?.completionCount ?? 0,
        totalFundedKaram: existing?.totalFundedKaram ?? 0,
        patentInfo: resolvedPatentInfo,
        authorUid: existing?.authorUid || fb.uid,
        authorUin: existing?.authorUin || actor.uin,
        authorName: existing?.authorName || actor.displayName,
        lastUpdated: nowIso,
        createdAt: existing?.createdAt || nowIso,
        isMock: false,
      };

      try {
        await setDoc(doc(db, 'qa_entries', entry.id), stripUndefinedDeep(entry));
        _setQaEntries((prev) => [entry, ...prev.filter((x) => x.id !== entry.id)]);

        const categoryChanged = Boolean(existing && existing.category !== entry.category);
        if (existing && (existing.workflowStatus === 'Approved' || revisionReason || categoryChanged)) {
          const rev: QaRevisionEntry = {
            id: `qarev-${Date.now()}`,
            targetType: 'entry',
            targetId: entry.id,
            entryId: entry.id,
            fieldChanged: categoryChanged ? 'Category & Research Record' : 'Research Entry Record',
            previousValue: categoryChanged
              ? `${existing.category} · ${existing.name}`
              : `${existing.name} (${existing.lastUpdated})`,
            newValue: categoryChanged
              ? `${entry.category} · ${entry.name}`
              : `${entry.name} (${nowIso})`,
            reason: (
              revisionReason ||
              (categoryChanged
                ? `Recategorized from ${existing.category} to ${entry.category}`
                : 'Contributor updated research fields')
            ).slice(0, 300),
            editorUid: fb.uid,
            editorUin: actor.uin,
            editorName: actor.displayName,
            createdAt: nowIso,
          };
          await setDoc(doc(db, 'qa_revisions', rev.id), stripUndefinedDeep(rev));
          _setQaRevisions((prev) => [rev, ...prev]);
        }

        await appendQaAuditLog({
          action: existing ? (categoryChanged ? 'ENTRY_RECATEGORIZED' : 'ENTRY_UPDATED') : 'ENTRY_CREATED',
          targetType: 'entry',
          targetId: entry.id,
          summary: categoryChanged && existing
            ? `Recategorized ${entry.sourceNumber} (${entry.name}) from ${existing.category} to ${entry.category} [${entry.workflowStatus}].`
            : `${existing ? 'Updated' : 'Created'} ${entry.category} entry ${entry.sourceNumber} (${entry.name}) [${entry.workflowStatus}].`,
        });

        showToast(
          categoryChanged && existing
            ? `Moved ${entry.sourceNumber} from ${existing.category} to ${entry.category}.`
            : draft.submitForReview
              ? `Saved & submitted ${entry.sourceNumber} for independent review.`
              : `Saved ${entry.sourceNumber} (${entry.name}).`,
          'success'
        );
        return entry;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to save QA research entry.', 'error');
        return null;
      }
    },
    [appendQaAuditLog, currentUser, marketplaceListings, physicalProducts, qaEntries, requireAuth, showToast]
  );

  const deleteQaResearchEntry = useCallback(
    async (entryId: string): Promise<boolean> => {
      if (!requireAuth('delete a Quality Assurance research entry')) return false;
      const entry = qaEntries.find((e) => e.id === entryId);
      if (!entry) return false;
      const fb = firebaseUserRef.current!;
      const canDelete =
        entry.authorUid === fb.uid ||
        isAdminRef.current ||
        currentUserQaRoles.includes('Administrator');
      if (!canDelete) {
        showToast('Only the entry author or administrator can delete this research entry.', 'error');
        return false;
      }
      try {
        await deleteDoc(doc(db, 'qa_entries', entryId));
        _setQaEntries((prev) => prev.filter((e) => e.id !== entryId));
        setQaFocusEntryId((curr) => (curr === entryId ? null : curr));
        await appendQaAuditLog({
          action: 'ENTRY_DELETED',
          targetType: 'entry',
          targetId: entryId,
          summary: `Deleted ${entry.category} entry ${entry.sourceNumber} (${entry.name}).`,
        });
        showToast(`Deleted ${entry.sourceNumber} (${entry.name}).`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to delete QA research entry.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUserQaRoles, qaEntries, requireAuth, showToast]
  );

  const submitQaEntryForReview = useCallback(
    async (entryId: string): Promise<boolean> => {
      if (!requireAuth('submit this research entry for independent review')) return false;
      const entry = qaEntries.find((e) => e.id === entryId);
      if (!entry) return false;
      const fb = firebaseUserRef.current!;
      if (entry.authorUid !== fb.uid && !isAdminRef.current) {
        showToast('Only the research entry author or administrator can submit it for review.', 'error');
        return false;
      }
      const nowIso = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'qa_entries', entryId), {
          workflowStatus: 'SubmittedForReview',
          lastUpdated: nowIso,
        });
        _setQaEntries((prev) =>
          prev.map((e) => (e.id === entryId ? { ...e, workflowStatus: 'SubmittedForReview', lastUpdated: nowIso } : e))
        );
        await appendQaAuditLog({
          action: 'ENTRY_SUBMITTED_FOR_REVIEW',
          targetType: 'entry',
          targetId: entryId,
          summary: `Submitted ${entry.sourceNumber} (${entry.name}) for independent review.`,
        });
        showToast(`Submitted ${entry.sourceNumber} to reviewers.`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to submit for review.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, qaEntries, requireAuth, showToast]
  );

  const reviewQaEntry = useCallback(
    async (
      entryId: string,
      decision: 'Approved' | 'ChangesRequested' | 'Rejected',
      classificationGranted: QaEvidenceClassification,
      notes: string,
      ethicalApproved?: boolean
    ): Promise<boolean> => {
      if (!requireAuth('review and verify QA research entries')) return false;
      if (!currentUserQaRoles.includes('Reviewer') && !currentUserQaRoles.includes('Administrator')) {
        showToast('Restricted: Only qualified QA Reviewers or Administrators can sign off entries.', 'error');
        return false;
      }
      const entry = qaEntries.find((e) => e.id === entryId);
      if (!entry) return false;
      if (entry.category === 'Healthcare' && decision === 'Approved' && !ethicalApproved && !entry.ethicalReviewConfirmed) {
        showToast('Healthcare entries require explicit Ethical Review & Qualified Professional notice confirmation before Approval.', 'error');
        return false;
      }

      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const nowIso = new Date().toISOString();

      const reviewRec: QaReviewRecord = {
        id: `qarevrec-${Date.now()}`,
        entryId,
        reviewerUid: fb.uid,
        reviewerUin: actor.uin,
        reviewerName: actor.displayName,
        decision,
        classificationGranted,
        notes: notes.trim() || `Marked ${decision} (${classificationGranted}).`,
        createdAt: nowIso,
        isMock: false,
      };

      try {
        await Promise.all([
          setDoc(doc(db, 'qa_reviews', reviewRec.id), stripUndefinedDeep(reviewRec)),
          updateDoc(doc(db, 'qa_entries', entryId), {
            workflowStatus: decision,
            evidenceClassification: classificationGranted,
            ...(entry.category === 'Healthcare' ? { ethicalReviewConfirmed: Boolean(ethicalApproved ?? entry.ethicalReviewConfirmed) } : {}),
            lastUpdated: nowIso,
          }),
        ]);
        _setQaReviews((prev) => [reviewRec, ...prev]);
        _setQaEntries((prev) =>
          prev.map((e) =>
            e.id === entryId
              ? {
                  ...e,
                  workflowStatus: decision,
                  evidenceClassification: classificationGranted,
                  ethicalReviewConfirmed:
                    entry.category === 'Healthcare' ? Boolean(ethicalApproved ?? e.ethicalReviewConfirmed) : e.ethicalReviewConfirmed,
                  lastUpdated: nowIso,
                }
              : e
          )
        );
        await appendQaAuditLog({
          action: `REVIEW_${decision.toUpperCase()}`,
          targetType: 'review',
          targetId: entryId,
          summary: `Reviewer ${actor.uin} marked ${entry.sourceNumber} as ${decision} (${classificationGranted}).`,
        });
        showToast(`Entry ${entry.sourceNumber} marked ${decision}.`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Review sign-off failed.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUser, currentUserQaRoles, qaEntries, requireAuth, showToast]
  );

  const runQaAiAssist = useCallback(
    async (params: {
      mode: 'research' | 'qa_audit' | 'explain';
      entry: QaResearchEntry;
      testingSummary?: Record<string, unknown>;
      testimonies?: QaTestimony[];
      userQuestion?: string;
    }) => {
      if (!requireAuth('use the AI Research & QA Assistant')) return null;
      const fb = firebaseUserRef.current!;
      try {
        const token = await fb.getIdToken();
        const res = await fetch('/api/qa/ai-assist', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            mode: params.mode,
            category: params.entry.category,
            sourceNumber: params.entry.sourceNumber,
            entryName: params.entry.name,
            fields: params.entry.fields,
            testingSummary: params.testingSummary || {},
            testimonies: (params.testimonies || []).map((t) => ({
              authorType: t.authorType,
              displayLabel: t.displayLabel,
              statement: t.statement,
              verificationUrl: t.verificationUrl,
            })),
            catalogSources: qaEntries
              .filter((e) => e.id !== params.entry.id)
              .map((e) => ({
                sourceNumber: e.sourceNumber,
                category: e.category,
                name: e.name,
              })),
            userQuestion: params.userQuestion || '',
          }),
        });
        const data = (await res.json()) as {
          assistance?: {
            mode: string;
            headline: string;
            summary: string;
            findings: string[];
            missingOrWeakFields: string[];
            suggestedSourceNumbers: string[];
            guardrailNotice: string;
            generatedAt: string;
          };
          error?: string;
        };
        if (!res.ok || !data.assistance) {
          showToast(data.error || 'AI Assistant could not analyze this entry.', 'error');
          return null;
        }
        return data.assistance;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Network error calling QA AI Assistant.', 'error');
        return null;
      }
    },
    [qaEntries, requireAuth, showToast]
  );

  const runQaPatentCheck = useCallback(
    async (params: {
      sourceNumber: string;
      category: QaCategory;
      name: string;
      summary: string;
      authorName?: string;
    }): Promise<QaPatentRecord | null> => {
      if (!requireAuth('run an AI Patent Check')) return null;
      const cleanName = (params.name || '').trim();
      if (cleanName.length < 2) {
        showToast('Enter a research title (at least 2 characters) before running the patent check.', 'error');
        return null;
      }
      const cleanSource = (params.sourceNumber || '').trim().toUpperCase();
      const existingPatents = [
        ...qaEntries
          .filter(
            (e) =>
              e.patentInfo?.isPatented &&
              (!cleanSource || e.sourceNumber.trim().toUpperCase() !== cleanSource)
          )
          .map((e) => ({
            title: e.name,
            description: e.usageSummary,
            patentOwnerName: e.patentInfo?.patentOwnerName || e.authorName,
            patentOwnerUid: e.patentInfo?.patentOwnerUid || e.authorUid,
            patentOwnerUin: e.patentInfo?.patentOwnerUin || e.authorUin,
            patentNumberOrRef: e.patentInfo?.patentNumberOrRef,
            patentSummary: e.patentInfo?.patentSummary,
          })),
        ...qaInventionsRef.current
          .filter(
            (inv) =>
              !inv.isConfidential &&
              (!cleanSource || inv.entrySourceNumber.trim().toUpperCase() !== cleanSource)
          )
          .map((inv) => ({
            title: inv.title,
            description: inv.technicalSummary,
            patentOwnerName: inv.inventorName,
            patentOwnerUid: inv.inventorUid,
            patentOwnerUin: inv.inventorUin,
            patentNumberOrRef: inv.filingOrGrantNumber || inv.id,
            patentSummary: inv.originalityAssessment,
          })),
        ...physicalProducts
          .filter((p) => p.patentInfo?.isPatented)
          .map((p) => ({
            title: p.title,
            description: p.description,
            patentOwnerName: p.patentInfo?.patentOwnerName || p.engineerName,
            patentOwnerUid: p.patentInfo?.patentOwnerUid || p.engineerUid,
            patentOwnerUin: p.patentInfo?.patentOwnerUin || p.engineerUin,
            patentNumberOrRef: p.patentInfo?.patentNumberOrRef,
            patentSummary: p.patentInfo?.patentSummary,
          })),
        ...marketplaceListings
          .filter((l) => l.patentInfo?.isPatented)
          .map((l) => ({
            title: l.title,
            description: l.description,
            patentOwnerName: l.patentInfo?.patentOwnerName || l.ownerName,
            patentOwnerUid: l.patentInfo?.patentOwnerUid || l.ownerUid,
            patentOwnerUin: l.patentInfo?.patentOwnerUin || l.ownerUin,
            patentNumberOrRef: l.patentInfo?.patentNumberOrRef || l.id,
            patentSummary: l.patentInfo?.patentSummary,
          })),
      ].slice(0, 80);

      try {
        const res = await authFetch('/api/qa/patent-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceNumber: cleanSource,
            category: params.category,
            name: cleanName,
            summary: (params.summary || cleanName).trim(),
            authorName: params.authorName || currentUser.displayName,
            platformPatents: existingPatents,
          }),
        });
        const rawText = await res.text();
        let data: { patentInfo?: QaPatentRecord; error?: string } = {};
        try {
          data = rawText ? (JSON.parse(rawText) as { patentInfo?: QaPatentRecord; error?: string }) : {};
        } catch {
          data = {};
        }
        if (res.ok && data.patentInfo) {
          showToast(`Automated patent check complete: ${data.patentInfo.patentStatusLabel}`, 'info');
          return data.patentInfo;
        }
      } catch {
        // Fall through to deterministic automated in-platform scan
      }

      const localScan = runLocalInternalPatentScan({
        title: cleanName,
        summary: (params.summary || cleanName).trim(),
        authorName: params.authorName || currentUser.displayName,
        platformPatents: existingPatents,
        mode: 'qa',
      });
      const fallbackRecord: QaPatentRecord = {
        checkedAt: localScan.checkedAt,
        isPatented: localScan.isPatented,
        patentStatusLabel: localScan.patentStatusLabel,
        patentOwnerName: localScan.patentOwnerName,
        patentOwnerUid: localScan.patentOwnerUid,
        patentOwnerUin: localScan.patentOwnerUin,
        patentNumberOrRef: localScan.patentNumberOrRef,
        patentSummary: localScan.patentSummary,
        royaltySharePct: localScan.royaltySharePct,
        patentSource: localScan.patentSource,
      };
      showToast(`Automated internal patent check complete: ${fallbackRecord.patentStatusLabel}`, 'info');
      return fallbackRecord;
    },
    [currentUser.displayName, marketplaceListings, physicalProducts, qaEntries, requireAuth, showToast]
  );

  const saveQaEntryPatentInfo = useCallback(
    async (entryId: string, patentInfo: QaPatentRecord): Promise<boolean> => {
      if (!requireAuth('save patent check results')) return false;
      const entry = qaEntries.find((e) => e.id === entryId);
      if (!entry) return false;
      const fb = firebaseUserRef.current!;
      const canSave =
        entry.authorUid === fb.uid ||
        isAdminRef.current ||
        currentUserQaRoles.includes('Reviewer') ||
        currentUserQaRoles.includes('Administrator');
      if (!canSave) return false;
      const nowIso = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'qa_entries', entryId), {
          patentInfo: stripUndefinedDeep(patentInfo),
          lastUpdated: nowIso,
        });
        _setQaEntries((prev) =>
          prev.map((e) => (e.id === entryId ? { ...e, patentInfo, lastUpdated: nowIso } : e))
        );
        await appendQaAuditLog({
          action: 'PATENT_CHECK_SAVED',
          targetType: 'patent',
          targetId: entryId,
          summary: `Internal Akrmna patent check saved for ${entry.sourceNumber}: ${patentInfo.patentStatusLabel}.`,
        });
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to save patent check result.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUserQaRoles, qaEntries, requireAuth, showToast]
  );

  const claimQaEntryPatent = useCallback(
    async (entryId: string): Promise<boolean> => {
      if (!requireAuth('register your 20% Akrmna Patent')) return false;
      const entry = qaEntries.find((e) => e.id === entryId);
      if (!entry) return false;
      const fb = firebaseUserRef.current!;
      if (entry.authorUid !== fb.uid && !isAdminRef.current) {
        showToast('Only the research entry discoverer/author can register an unpatented finding as their Akrmna Patent.', 'error');
        return false;
      }
      if (entry.patentInfo?.isPatented && entry.patentInfo.patentSource === 'external') {
        showToast('Cannot override an existing external patent.', 'error');
        return false;
      }
      const nowIso = new Date().toISOString();
      const patRef = `AKRMNA-PAT-${entry.sourceNumber.replace(/[^A-Z0-9-]/gi, '')}`;
      const claimedPatent: QaPatentRecord = {
        checkedAt: nowIso,
        isPatented: true,
        patentStatusLabel: 'Non-Exclusive 20% Profit-Share Patent (Not Exclusive)',
        patentOwnerName: entry.authorName,
        patentOwnerUid: entry.authorUid,
        patentOwnerUin: entry.authorUin,
        patentNumberOrRef: patRef,
        patentSummary:
          `${entry.name} (${entry.sourceNumber}) registered as a non-exclusive Akrmna profit-share record — anyone may still build, use, or commercialize it, and 20% of commercial net profit goes to ${entry.authorName} (${entry.authorUin}).`,
        royaltySharePct: 20,
        patentSource: 'creator_claimed',
        claimedByAuthor: true,
      };
      try {
        await updateDoc(doc(db, 'qa_entries', entryId), {
          patentInfo: stripUndefinedDeep(claimedPatent),
          lastUpdated: nowIso,
        });
        _setQaEntries((prev) =>
          prev.map((e) => (e.id === entryId ? { ...e, patentInfo: claimedPatent, lastUpdated: nowIso } : e))
        );
        await appendQaAuditLog({
          action: 'PATENT_REGISTERED_20PCT',
          targetType: 'patent',
          targetId: entryId,
          summary: `${entry.authorUin} registered ${patRef} on ${entry.sourceNumber} (20% commercial share).`,
        });
        showToast(`Patent ${patRef} registered to ${entry.authorUin} (20% royalty on commercialization)!`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to register creator patent.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, qaEntries, requireAuth, showToast]
  );

  const createQaTestingProject = useCallback(
    async (params: {
      entryId: string;
      title: string;
      testingMethodology: string;
      examinationPeriod: string;
      examStartDate: string;
      examEndDate?: string;
      eligibilityCriteria: string;
      supportingProofUrl?: string;
      testerNotes: string;
      ethicalApprovalRef?: string;
      applicationsOpen?: boolean;
      subjectRewardKaram?: number;
      partialRewardPct?: number;
      withdrawalRewardPct?: number;
      rewardTermsSummary?: string;
      rewardEthicallyReviewed?: boolean;
      ethicalRewardReviewNote?: string;
    }): Promise<QaTestingProject | null> => {
      if (!requireAuth('create a pre-registered QA testing project')) return null;
      const entry = qaEntries.find((e) => e.id === params.entryId);
      if (!entry) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const isAdminCapable = isAdminRef.current || currentUserQaRoles.includes('Administrator');
      const nowIso = new Date().toISOString();

      const configuredReward =
        isAdminCapable && typeof params.subjectRewardKaram === 'number'
          ? Math.max(0, Math.min(1000, Number(params.subjectRewardKaram)))
          : 0;
      const partialPct = Math.max(0, Math.min(100, Number(params.partialRewardPct ?? 50)));
      const withdrawalPct = Math.max(0, Math.min(100, Number(params.withdrawalRewardPct ?? 0)));

      const project: QaTestingProject = {
        id: `qaproj-${Date.now()}`,
        entryId: entry.id,
        entrySourceNumber: entry.sourceNumber,
        entryName: entry.name,
        category: entry.category,
        title: params.title.trim(),
        testingMethodology: params.testingMethodology.trim(),
        examinationPeriod: params.examinationPeriod.trim(),
        examStartDate: params.examStartDate,
        examEndDate: params.examEndDate || undefined,
        eligibilityCriteria: params.eligibilityCriteria.trim(),
        testingStatus: 'InProgress',
        preRegistrationLocked: false,
        applicationsOpen: params.applicationsOpen !== false,
        subjectRewardKaram: configuredReward,
        partialRewardPct: partialPct,
        withdrawalRewardPct: withdrawalPct,
        rewardTermsSummary:
          params.rewardTermsSummary?.trim() ||
          (configuredReward > 0
            ? `Full ${configuredReward} K upon completed participation (Success, Failed, or Inconclusive w/ requirements fulfilled). Partial: ${partialPct}%. Withdrawal: ${withdrawalPct}%.`
            : 'Administrator sets final Karam reward per examination before paid participation begins.'),
        rewardEthicallyReviewed:
          entry.category === 'Healthcare' ? Boolean(params.rewardEthicallyReviewed && isAdminCapable) : true,
        ethicalRewardReviewNote: params.ethicalRewardReviewNote?.trim() || undefined,
        rewardConfiguredByUid: configuredReward > 0 && isAdminCapable ? fb.uid : undefined,
        rewardConfiguredByName: configuredReward > 0 && isAdminCapable ? actor.displayName : undefined,
        rewardConfiguredAt: configuredReward > 0 && isAdminCapable ? nowIso : undefined,
        isPublished: false,
        testerUid: fb.uid,
        testerUin: actor.uin,
        testerName: actor.displayName,
        supportingProofUrl: params.supportingProofUrl?.trim() || undefined,
        testerNotes: params.testerNotes.trim(),
        overallConclusion: 'Pre-registration opened — applicants may apply before roster is locked.',
        ethicalApprovalRef: params.ethicalApprovalRef?.trim() || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
        isMock: false,
      };

      try {
        await setDoc(doc(db, 'qa_testing_projects', project.id), stripUndefinedDeep(project));
        _setQaProjects((prev) => [project, ...prev]);
        await appendQaAuditLog({
          action: 'TESTING_PROJECT_CREATED',
          targetType: 'project',
          targetId: project.id,
          summary: `Created testing project "${project.title}" for ${entry.sourceNumber} (applications ${project.applicationsOpen ? 'Open' : 'Closed'}).`,
        });
        showToast('Pre-registration study opened. Test subjects can now apply before the roster is locked.', 'success');
        return project;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to create QA testing project.', 'error');
        return null;
      }
    },
    [appendQaAuditLog, currentUser, currentUserQaRoles, qaEntries, requireAuth, showToast]
  );

  const configureQaExamSubjectReward = useCallback(
    async (params: {
      projectId: string;
      applicationsOpen: boolean;
      subjectRewardKaram: number;
      partialRewardPct: number;
      withdrawalRewardPct: number;
      rewardTermsSummary?: string;
      rewardEthicallyReviewed?: boolean;
      ethicalRewardReviewNote?: string;
    }): Promise<boolean> => {
      if (!requireAuth('configure examination test subject Karam reward')) return false;
      if (!isAdminRef.current && !currentUserQaRoles.includes('Administrator')) {
        showToast('Only an Administrator can configure test subject Karam rewards per examination.', 'error');
        return false;
      }
      const proj = qaProjectsRef.current.find((p) => p.id === params.projectId);
      if (!proj) {
        showToast('Testing examination not found.', 'error');
        return false;
      }
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const nowIso = new Date().toISOString();
      const rewardK = Math.max(0, Math.min(1000, Number(params.subjectRewardKaram || 0)));
      const partialPct = Math.max(0, Math.min(100, Number(params.partialRewardPct ?? 50)));
      const wdPct = Math.max(0, Math.min(100, Number(params.withdrawalRewardPct ?? 0)));

      if (proj.category === 'Healthcare' && rewardK > 0 && !params.rewardEthicallyReviewed) {
        showToast('Healthcare studies require ethical review confirming the reward does not create undue risk influence.', 'error');
        return false;
      }

      const patch: Partial<QaTestingProject> = {
        applicationsOpen: Boolean(params.applicationsOpen),
        subjectRewardKaram: rewardK,
        partialRewardPct: partialPct,
        withdrawalRewardPct: wdPct,
        rewardTermsSummary:
          params.rewardTermsSummary?.trim() ||
          `Full ${rewardK} K for completed participation (Success, Failed, or fulfilled Inconclusive). Partial: ${partialPct}%. Withdrawal: ${wdPct}%.`,
        rewardEthicallyReviewed: proj.category === 'Healthcare' ? Boolean(params.rewardEthicallyReviewed) : true,
        ethicalRewardReviewNote: params.ethicalRewardReviewNote?.trim() || undefined,
        rewardConfiguredByUid: fb.uid,
        rewardConfiguredByName: actor.displayName,
        rewardConfiguredAt: nowIso,
        updatedAt: nowIso,
      };

      try {
        await updateDoc(doc(db, 'qa_testing_projects', proj.id), stripUndefinedDeep(patch));
        _setQaProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, ...patch } : p)));
        await appendQaAuditLog({
          action: 'ADMIN_SUBJECT_REWARD_CONFIGURED',
          targetType: 'subject_reward',
          targetId: proj.id,
          summary: `Administrator ${actor.uin} set test subject participation reward to ${rewardK} K (Partial ${partialPct}%, Withdrawal ${wdPct}%) on "${proj.title}".`,
        });
        showToast(`Examination subject reward configured: ${rewardK} K (Partial ${partialPct}%, Withdrawal ${wdPct}%).`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to save examination reward configuration.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUser, currentUserQaRoles, requireAuth, showToast]
  );

  const applyAsQaTestSubject = useCallback(
    async (params: {
      projectId: string;
      entryId: string;
      applicantName: string;
      contactChannel: string;
      eligibilityInfo: string;
      consentAgreed: boolean;
      healthcareMinimalDataConfirmed?: boolean;
      allowPublicAttribution?: boolean;
    }): Promise<QaSubjectApplication | null> => {
      if (!requireAuth('apply as a test subject')) return null;
      const proj = qaProjectsRef.current.find((p) => p.id === params.projectId);
      const entry = qaEntries.find((e) => e.id === params.entryId);
      if (!proj || !entry) {
        showToast('Research entry or testing examination not found.', 'error');
        return null;
      }
      if (proj.applicationsOpen === false || proj.preRegistrationLocked) {
        showToast('Applications for this examination are closed or pre-registration is already locked.', 'error');
        return null;
      }
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;

      const duplicate = qaSubjectApplicationsRef.current.find(
        (a) =>
          a.projectId === proj.id &&
          a.applicantUid === fb.uid &&
          (a.status === 'Pending' || a.status === 'Approved')
      );
      if (duplicate) {
        showToast(`You already have an active (${duplicate.status}) application (${duplicate.applicationCode}) for this study.`, 'info');
        return null;
      }

      if (!params.applicantName.trim() || !params.contactChannel.trim() || !params.eligibilityInfo.trim()) {
        showToast('Provide Applicant Name, authorized Contact Information, and Eligibility Information.', 'error');
        return null;
      }
      if (!params.consentAgreed) {
        showToast('You must confirm Informed Consent before submitting a test subject application.', 'error');
        return null;
      }
      if (entry.category === 'Healthcare') {
        if (!params.healthcareMinimalDataConfirmed) {
          showToast('For Healthcare research, confirm minimal data collection and qualified oversight terms.', 'error');
          return null;
        }
        if (!entry.ethicalReviewConfirmed && !proj.ethicalApprovalRef) {
          showToast('Healthcare enrollment requires prior ethical oversight confirmation on the study.', 'error');
          return null;
        }
      }

      const nowIso = new Date().toISOString();
      const appId = `qaapp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const appCode = generateSubjectApplicationCode();
      const agreedKaram = Math.max(0, Number(proj.subjectRewardKaram || 0));
      const partialPct = Math.max(0, Math.min(100, Number(proj.partialRewardPct ?? 50)));
      const wdPct = Math.max(0, Math.min(100, Number(proj.withdrawalRewardPct ?? 0)));

      const application: QaSubjectApplication = {
        id: appId,
        applicationCode: appCode,
        entryId: entry.id,
        entrySourceNumber: entry.sourceNumber,
        entryName: entry.name,
        category: entry.category,
        projectId: proj.id,
        projectTitle: proj.title,
        testerUid: proj.testerUid,
        applicantUid: fb.uid,
        applicantUin: actor.uin,
        applicationDate: nowIso.slice(0, 10),
        status: 'Pending',
        consentAgreed: true,
        healthcareMinimalDataConfirmed: entry.category === 'Healthcare' ? true : undefined,
        agreedRewardKaram: agreedKaram,
        partialRewardPct: partialPct,
        withdrawalRewardPct: wdPct,
        ethicalRewardReviewed: proj.category === 'Healthcare' ? Boolean(proj.rewardEthicallyReviewed) : true,
        awardedKaram: 0,
        rewardRuleApplied: 'ApplicationSubmitted',
        rewardClaimed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        isMock: false,
      };

      const privateContact: QaSubjectPrivateContact = {
        id: `qacontact-${appId}`,
        subjectId: `pending-${appId}`,
        subjectCode: appCode,
        projectId: proj.id,
        entryId: entry.id,
        applicationId: appId,
        subjectUid: fb.uid,
        testerUid: proj.testerUid,
        fullName: params.applicantName.trim().slice(0, 120),
        contactChannel: params.contactChannel.trim().slice(0, 200),
        eligibilityInfo: params.eligibilityInfo.trim().slice(0, 800),
        consentGiven: true,
        allowPublicAttribution: Boolean(params.allowPublicAttribution),
        medicalPrivacyRestricted: entry.category === 'Healthcare',
        createdAt: nowIso,
        updatedAt: nowIso,
        isMock: false,
      };

      try {
        await setDoc(doc(db, 'qa_subject_applications', appId), stripUndefinedDeep(application));
        await setDoc(doc(db, 'qa_subject_contacts', privateContact.id), stripUndefinedDeep(privateContact));
        _setQaSubjectApplications((prev) => [application, ...prev]);
        _setQaSubjectContacts((prev) => [privateContact, ...prev]);
        await appendQaAuditLog({
          action: 'SUBJECT_APPLICATION_SUBMITTED',
          targetType: 'application',
          targetId: appId,
          summary: `${actor.uin} submitted test subject application ${appCode} for "${proj.title}" (agreed participation reward: ${agreedKaram} K, PII isolated).`,
        });
        notifyTaggedUsers(
          [proj.testerUid],
          `QA Study: ${proj.title}`,
          `New Test Subject Application ${appCode} (${actor.uin}) awaits eligibility review.`
        );
        showToast(`Application ${appCode} submitted! Agreed participation reward: ${agreedKaram} K. Pending review.`, 'success');
        return application;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to submit test subject application.', 'error');
        return null;
      }
    },
    [appendQaAuditLog, currentUser, notifyTaggedUsers, qaEntries, requireAuth, showToast]
  );

  const reviewQaSubjectApplication = useCallback(
    async (params: {
      applicationId: string;
      decision: 'Approved' | 'Rejected';
      rejectionReason?: string;
    }): Promise<boolean> => {
      if (!requireAuth('review a test subject application')) return false;
      const app = qaSubjectApplicationsRef.current.find((a) => a.id === params.applicationId);
      if (!app) return false;
      const proj = qaProjectsRef.current.find((p) => p.id === app.projectId);
      const entry = qaEntries.find((e) => e.id === app.entryId);
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;

      const canReview =
        isAdminRef.current ||
        currentUserQaRoles.includes('Reviewer') ||
        currentUserQaRoles.includes('Administrator') ||
        app.testerUid === fb.uid;
      if (!canReview) {
        showToast('Only the assigned study Tester, QA Reviewer, or Administrator can review applications.', 'error');
        return false;
      }
      if (app.applicantUid === fb.uid && !isAdminRef.current) {
        showToast('Reviewers cannot approve or reject their own test subject application.', 'error');
        return false;
      }
      if (app.status !== 'Pending') {
        showToast(`Application ${app.applicationCode} has already been processed (${app.status}).`, 'info');
        return false;
      }
      if (params.decision === 'Rejected' && (!params.rejectionReason || params.rejectionReason.trim().length < 3)) {
        showToast('Every rejection requires a clear documented eligibility or safety reason.', 'error');
        return false;
      }

      if (params.decision === 'Approved' && app.category === 'Healthcare') {
        if (!entry?.ethicalReviewConfirmed && !proj?.ethicalApprovalRef) {
          showToast('Healthcare approval blocked: study requires ethical oversight reference first.', 'error');
          return false;
        }
        if (app.agreedRewardKaram > 0 && !app.ethicalRewardReviewed && !proj?.rewardEthicallyReviewed) {
          showToast('Healthcare approval blocked: Administrator must ethically review the Karam reward first.', 'error');
          return false;
        }
      }

      const nowIso = new Date().toISOString();

      try {
        if (params.decision === 'Approved') {
          const existingCodes = qaSubjectsRef.current
            .filter((s) => s.projectId === app.projectId)
            .map((s) => s.subjectCode);
          const subjectCode = generateUniqueSubjectCode(app.category, existingCodes);
          const subjId = `qasubj-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

          const newSubject: QaTestSubject = {
            id: subjId,
            projectId: app.projectId,
            entryId: app.entryId,
            subjectCode,
            preRegistered: true,
            locked: Boolean(proj?.preRegistrationLocked),
            status: 'Registered',
            applicationId: app.id,
            agreedRewardKaram: app.agreedRewardKaram,
            partialRewardPct: app.partialRewardPct,
            withdrawalRewardPct: app.withdrawalRewardPct,
            awardedKaram: 0,
            rewardStatus: 'Eligible',
            rewardClaimed: false,
            createdAt: nowIso,
            isMock: false,
          };

          const appPatch: Partial<QaSubjectApplication> = {
            status: 'Approved',
            reviewedByUid: fb.uid,
            reviewedByUin: actor.uin,
            reviewedByName: actor.displayName,
            reviewedAt: nowIso,
            assignedSubjectId: subjId,
            assignedSubjectCode: subjectCode,
            rewardRuleApplied: 'ApplicationApproved',
            updatedAt: nowIso,
          };

          await setDoc(doc(db, 'qa_test_subjects', subjId), stripUndefinedDeep(newSubject));
          await updateDoc(doc(db, 'qa_subject_applications', app.id), stripUndefinedDeep(appPatch));
          await updateDoc(doc(db, 'qa_subject_contacts', `qacontact-${app.id}`), {
            subjectId: subjId,
            subjectCode,
            updatedAt: nowIso,
          }).catch(() => {});

          _setQaSubjects((prev) => [...prev, newSubject]);
          _setQaSubjectApplications((prev) => prev.map((a) => (a.id === app.id ? { ...a, ...appPatch } : a)));
          _setQaSubjectContacts((prev) =>
            prev.map((c) =>
              c.applicationId === app.id ? { ...c, subjectId: subjId, subjectCode, updatedAt: nowIso } : c
            )
          );

          await appendQaAuditLog({
            action: 'SUBJECT_APPLICATION_APPROVED',
            targetType: 'application',
            targetId: app.id,
            summary: `Approved ${app.applicationCode} (${app.applicantUin}); assigned ${subjectCode} & locked ${app.agreedRewardKaram} K eligibility before testing.`,
          });
          notifyTaggedUsers(
            [app.applicantUid],
            app.projectTitle,
            `Application ${app.applicationCode} APPROVED! Assigned ID: ${subjectCode}. Agreed reward: ${app.agreedRewardKaram} K.`
          );
          showToast(`Approved ${app.applicationCode} — registered ${subjectCode} (${app.agreedRewardKaram} K eligible).`, 'success');
          return true;
        }

        const reason = params.rejectionReason!.trim();
        const rejectPatch: Partial<QaSubjectApplication> = {
          status: 'Rejected',
          rejectionReason: reason,
          reviewedByUid: fb.uid,
          reviewedByUin: actor.uin,
          reviewedByName: actor.displayName,
          reviewedAt: nowIso,
          awardedKaram: 0,
          rewardRuleApplied: 'ApplicationSubmitted',
          updatedAt: nowIso,
        };
        await updateDoc(doc(db, 'qa_subject_applications', app.id), stripUndefinedDeep(rejectPatch));
        _setQaSubjectApplications((prev) => prev.map((a) => (a.id === app.id ? { ...a, ...rejectPatch } : a)));

        await appendQaAuditLog({
          action: 'SUBJECT_APPLICATION_REJECTED',
          targetType: 'application',
          targetId: app.id,
          summary: `Rejected ${app.applicationCode} (${app.applicantUin}) with documented reason: "${reason.slice(0, 120)}".`,
        });
        notifyTaggedUsers(
          [app.applicantUid],
          app.projectTitle,
          `Application ${app.applicationCode} Rejected: ${reason}`
        );
        showToast(`Application ${app.applicationCode} rejected with documented reason.`, 'info');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to process test subject application review.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUser, currentUserQaRoles, notifyTaggedUsers, qaEntries, requireAuth, showToast]
  );

  const withdrawQaSubjectApplication = useCallback(
    async (applicationId: string, reason?: string): Promise<boolean> => {
      if (!requireAuth('withdraw a test subject application')) return false;
      const app = qaSubjectApplicationsRef.current.find((a) => a.id === applicationId);
      if (!app) return false;
      const fb = firebaseUserRef.current!;
      if (app.applicantUid !== fb.uid && !isAdminRef.current) {
        showToast('Only the applicant can withdraw their application.', 'error');
        return false;
      }
      if (app.status !== 'Pending' && app.status !== 'Approved') {
        showToast(`Cannot withdraw an application that is already ${app.status}.`, 'info');
        return false;
      }

      const nowIso = new Date().toISOString();
      const wdReason = (reason?.trim() || 'Participant voluntarily withdrew prior to test completion.').slice(0, 400);
      const patch: Partial<QaSubjectApplication> = {
        status: 'Withdrawn',
        withdrawalReason: wdReason,
        outcomeRecorded: 'Withdrawn',
        awardedKaram: 0,
        rewardRuleApplied: 'WithdrawalTerms',
        updatedAt: nowIso,
      };

      try {
        await updateDoc(doc(db, 'qa_subject_applications', app.id), stripUndefinedDeep(patch));
        _setQaSubjectApplications((prev) => prev.map((a) => (a.id === app.id ? { ...a, ...patch } : a)));

        if (app.assignedSubjectId) {
          await updateDoc(doc(db, 'qa_test_subjects', app.assignedSubjectId), {
            status: 'Withdrawn',
            outcomeSummary: wdReason,
            recordedByUid: fb.uid,
            recordedByUin: currentUser.uin,
            recordedAt: nowIso,
          }).catch(() => {});
          _setQaSubjects((prev) =>
            prev.map((s) =>
              s.id === app.assignedSubjectId
                ? {
                    ...s,
                    status: 'Withdrawn',
                    outcomeSummary: wdReason,
                    recordedByUid: fb.uid,
                    recordedByUin: currentUser.uin,
                    recordedAt: nowIso,
                  }
                : s
            )
          );
        }

        await appendQaAuditLog({
          action: 'SUBJECT_APPLICATION_WITHDRAWN',
          targetType: 'application',
          targetId: app.id,
          summary: `${app.applicantUin} withdrew ${app.applicationCode} (${app.assignedSubjectCode || 'Pending'}) — retained in No Subject Exclusion log.`,
        });
        showToast(
          app.withdrawalRewardPct > 0 && app.status === 'Approved'
            ? `Application ${app.applicationCode} marked Withdrawn. Tester may finalize ${app.withdrawalRewardPct}% withdrawal terms if partial study effort occurred.`
            : `Application ${app.applicationCode} withdrawn and documented transparently.`,
          'info'
        );
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to withdraw application.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUser.uin, requireAuth, showToast]
  );

  const addQaPreRegisteredSubject = useCallback(
    async (params: {
      projectId: string;
      entryId: string;
      subjectCode: string;
      fullName?: string;
      contactChannel?: string;
      subjectUid?: string;
      consentGiven: boolean;
      allowPublicAttribution?: boolean;
      medicalPrivacyRestricted?: boolean;
    }): Promise<boolean> => {
      if (!requireAuth('register a QA test subject')) return false;
      const proj = qaProjects.find((p) => p.id === params.projectId);
      if (!proj) return false;
      const code = params.subjectCode.trim().toUpperCase();
      if (!code) {
        showToast('Provide a Subject Identification Code (e.g. SUBJ-001).', 'error');
        return false;
      }
      if (qaSubjects.some((s) => s.projectId === params.projectId && s.subjectCode.toUpperCase() === code)) {
        showToast(`Subject code ${code} is already registered in this study.`, 'error');
        return false;
      }

      const fb = firebaseUserRef.current!;
      const nowIso = new Date().toISOString();
      const subjId = `qasubj-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

      const publicSubject: QaTestSubject = {
        id: subjId,
        projectId: params.projectId,
        entryId: params.entryId,
        subjectCode: code,
        preRegistered: !proj.preRegistrationLocked,
        locked: proj.preRegistrationLocked,
        status: 'Registered',
        agreedRewardKaram: proj.subjectRewardKaram ?? 0,
        partialRewardPct: proj.partialRewardPct ?? 50,
        withdrawalRewardPct: proj.withdrawalRewardPct ?? 0,
        rewardStatus: (proj.subjectRewardKaram ?? 0) > 0 ? 'Eligible' : 'NoReward',
        createdAt: nowIso,
        isMock: false,
      };

      const hasContactInfo = Boolean(params.fullName?.trim() || params.contactChannel?.trim());
      const privateContact: QaSubjectPrivateContact | null = hasContactInfo
        ? {
            id: `qacontact-${subjId}`,
            subjectId: subjId,
            subjectCode: code,
            projectId: params.projectId,
            entryId: params.entryId,
            subjectUid: params.subjectUid?.trim() || undefined,
            testerUid: fb.uid,
            fullName: (params.fullName || code).trim().slice(0, 120),
            contactChannel: (params.contactChannel || '').trim().slice(0, 200),
            consentGiven: Boolean(params.consentGiven),
            allowPublicAttribution: Boolean(params.allowPublicAttribution),
            medicalPrivacyRestricted: Boolean(params.medicalPrivacyRestricted ?? proj.category === 'Healthcare'),
            createdAt: nowIso,
            updatedAt: nowIso,
          }
        : null;

      try {
        await setDoc(doc(db, 'qa_test_subjects', subjId), stripUndefinedDeep(publicSubject));
        _setQaSubjects((prev) => [...prev, publicSubject]);
        if (privateContact) {
          await setDoc(doc(db, 'qa_subject_contacts', privateContact.id), stripUndefinedDeep(privateContact));
          _setQaSubjectContacts((prev) => [...prev, privateContact]);
        }
        await appendQaAuditLog({
          action: 'SUBJECT_PRE_REGISTERED',
          targetType: 'subject',
          targetId: subjId,
          summary: `Pre-registered coded subject ${code} under study ${proj.title} (PII isolated).`,
        });
        showToast(`Registered ${code} (contact details isolated securely).`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to register test subject.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, qaProjects, qaSubjects, requireAuth, showToast]
  );

  const lockQaPreRegistration = useCallback(
    async (projectId: string): Promise<boolean> => {
      if (!requireAuth('lock pre-registered subjects')) return false;
      const proj = qaProjects.find((p) => p.id === projectId);
      if (!proj) return false;
      const fb = firebaseUserRef.current!;
      if (proj.testerUid !== fb.uid && !currentUserQaRoles.includes('Reviewer') && !isAdminRef.current) {
        showToast('Only the assigned study Tester, Reviewer, or Administrator can lock pre-registration.', 'error');
        return false;
      }
      const nowIso = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'qa_testing_projects', projectId), {
          preRegistrationLocked: true,
          preRegistrationLockedAt: nowIso,
          updatedAt: nowIso,
        });
        const projSubjects = qaSubjects.filter((s) => s.projectId === projectId && !s.locked);
        await Promise.all(
          projSubjects.map((s) =>
            updateDoc(doc(db, 'qa_test_subjects', s.id), { locked: true, preRegistered: true }).catch(() => {})
          )
        );
        _setQaProjects((prev) =>
          prev.map((p) =>
            p.id === projectId
              ? { ...p, preRegistrationLocked: true, preRegistrationLockedAt: nowIso, updatedAt: nowIso }
              : p
          )
        );
        _setQaSubjects((prev) =>
          prev.map((s) => (s.projectId === projectId ? { ...s, locked: true, preRegistered: true } : s))
        );
        await appendQaAuditLog({
          action: 'PRE_REGISTRATION_LOCKED',
          targetType: 'project',
          targetId: projectId,
          summary: `Locked pre-registered roster (${projSubjects.length} subjects) for study "${proj.title}".`,
        });
        showToast('Pre-registration list is now locked. All subjects must be accounted for.', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to lock pre-registration.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUserQaRoles, qaProjects, qaSubjects, requireAuth, showToast]
  );

  const recordQaSubjectOutcome = useCallback(
    async (
      subjectId: string,
      status: QaSubjectOutcome,
      outcomeSummary: string,
      participationRequirementsFulfilled = true
    ): Promise<boolean> => {
      if (!requireAuth('record a subject test outcome')) return false;
      const subj = qaSubjectsRef.current.find((s) => s.id === subjectId);
      if (!subj) return false;
      const proj = qaProjectsRef.current.find((p) => p.id === subj.projectId);
      const linkedApp = subj.applicationId
        ? qaSubjectApplicationsRef.current.find((a) => a.id === subj.applicationId)
        : qaSubjectApplicationsRef.current.find((a) => a.assignedSubjectId === subj.id);
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const nowIso = new Date().toISOString();

      const agreedReward = linkedApp?.agreedRewardKaram ?? subj.agreedRewardKaram ?? proj?.subjectRewardKaram ?? 0;
      const partialPct = linkedApp?.partialRewardPct ?? subj.partialRewardPct ?? proj?.partialRewardPct ?? 50;
      const wdPct = linkedApp?.withdrawalRewardPct ?? subj.withdrawalRewardPct ?? proj?.withdrawalRewardPct ?? 0;

      const calc = calculateSubjectParticipationReward({
        outcome: status,
        agreedRewardKaram: agreedReward,
        partialRewardPct: partialPct,
        withdrawalRewardPct: wdPct,
        participationRequirementsFulfilled,
      });

      if (
        proj?.category === 'Healthcare' &&
        calc.awardedKaram > 0 &&
        !(linkedApp?.ethicalRewardReviewed || proj.rewardEthicallyReviewed)
      ) {
        showToast('Healthcare safety gate: Administrator must ethically approve the reward before crediting participants.', 'error');
        return false;
      }

      try {
        await updateDoc(doc(db, 'qa_test_subjects', subjectId), stripUndefinedDeep({
          status,
          outcomeSummary: outcomeSummary.trim(),
          participationRequirementsFulfilled,
          awardedKaram: calc.awardedKaram,
          rewardStatus: calc.rewardStatus,
          recordedByUid: fb.uid,
          recordedByUin: actor.uin,
          recordedAt: nowIso,
        }));
        _setQaSubjects((prev) =>
          prev.map((s) =>
            s.id === subjectId
              ? {
                  ...s,
                  status,
                  outcomeSummary: outcomeSummary.trim(),
                  participationRequirementsFulfilled,
                  awardedKaram: calc.awardedKaram,
                  rewardStatus: calc.rewardStatus,
                  recordedByUid: fb.uid,
                  recordedByUin: actor.uin,
                  recordedAt: nowIso,
                }
              : s
          )
        );

        if (linkedApp) {
          const nextAppStatus =
            status === 'Withdrawn'
              ? 'Withdrawn'
              : linkedApp.status === 'Withdrawn'
                ? 'Withdrawn'
                : 'Approved';
          const appUpdate: Partial<QaSubjectApplication> = {
            status: nextAppStatus,
            outcomeRecorded: status,
            participationRequirementsFulfilled,
            awardedKaram: calc.awardedKaram,
            rewardRuleApplied: calc.ruleApplied as QaSubjectRewardRuleApplied,
            updatedAt: nowIso,
          };
          await updateDoc(doc(db, 'qa_subject_applications', linkedApp.id), stripUndefinedDeep(appUpdate));
          _setQaSubjectApplications((prev) =>
            prev.map((a) => (a.id === linkedApp.id ? { ...a, ...appUpdate } : a))
          );
          if (calc.awardedKaram > 0) {
            notifyTaggedUsers(
              [linkedApp.applicantUid],
              linkedApp.projectTitle,
              `+${calc.awardedKaram} Karam earned for test subject participation (${subj.subjectCode} — ${status}).`
            );
          }
        }

        await appendQaAuditLog({
          action: calc.awardedKaram > 0 ? 'SUBJECT_PARTICIPATION_REWARDED' : 'SUBJECT_OUTCOME_RECORDED',
          targetType: 'subject',
          targetId: subjectId,
          summary: `Recorded "${status}" for ${subj.subjectCode}. ${calc.explanation}`,
        });

        showToast(
          calc.awardedKaram > 0
            ? `Recorded ${status} for ${subj.subjectCode} (+${calc.awardedKaram} K participation reward authorized).`
            : `Recorded ${status} outcome for ${subj.subjectCode}.`,
          'success'
        );

        if (linkedApp && linkedApp.applicantUid === fb.uid && calc.awardedKaram > 0 && !linkedApp.rewardClaimed) {
          void reconcilePendingKaram();
        }
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to record subject outcome.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUser, notifyTaggedUsers, reconcilePendingKaram, requireAuth, showToast]
  );

  const saveQaTestResult = useCallback(
    async (
      params: {
        id?: string;
        projectId: string;
        entryId: string;
        registeredCount: number;
        successfulCount: number;
        failedCount: number;
        inconclusiveCount: number;
        incompleteCount: number;
        withdrawnCount: number;
        supportingProofUrl?: string;
        overallConclusion?: string;
        publishNow?: boolean;
      },
      revisionReason?: string
    ): Promise<QaTestResult | null> => {
      if (!requireAuth('record QA test statistics')) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const existing = params.id
        ? qaResults.find((r) => r.id === params.id)
        : qaResults.find((r) => r.projectId === params.projectId);

      if (existing?.isPublished) {
        if (!currentUserQaRoles.includes('Reviewer') && !currentUserQaRoles.includes('Administrator')) {
          showToast('Published results are immutable. Only Reviewers/Administrators can log a documented Revision.', 'error');
          return null;
        }
        if (!revisionReason?.trim()) {
          showToast('Updating published test results requires a documented Revision Reason (preserved transparently).', 'error');
          return null;
        }
      }

      const nowIso = new Date().toISOString();
      const willPublish = Boolean(params.publishNow ?? existing?.isPublished);

      const resultDoc: QaTestResult = {
        id: existing?.id || `qares-${Date.now()}`,
        projectId: params.projectId,
        entryId: params.entryId,
        registeredCount: Math.max(0, Math.round(params.registeredCount)),
        successfulCount: Math.max(0, Math.round(params.successfulCount)),
        failedCount: Math.max(0, Math.round(params.failedCount)),
        inconclusiveCount: Math.max(0, Math.round(params.inconclusiveCount)),
        incompleteCount: Math.max(0, Math.round(params.incompleteCount)),
        withdrawnCount: Math.max(0, Math.round(params.withdrawnCount)),
        supportingProofUrl: params.supportingProofUrl?.trim() || existing?.supportingProofUrl,
        isPublished: willPublish,
        publishedAt: willPublish ? existing?.publishedAt || nowIso : existing?.publishedAt,
        recordedByUid: existing?.recordedByUid || fb.uid,
        recordedByUin: existing?.recordedByUin || actor.uin,
        recordedByName: existing?.recordedByName || actor.displayName,
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
        isMock: false,
      };

      try {
        await setDoc(doc(db, 'qa_test_results', resultDoc.id), stripUndefinedDeep(resultDoc));
        _setQaResults((prev) => [resultDoc, ...prev.filter((r) => r.id !== resultDoc.id)]);

        const nextTestingStatus =
          resultDoc.successfulCount + resultDoc.failedCount > 0 && willPublish
            ? 'Completed'
            : resultDoc.registeredCount > 0
              ? 'InProgress'
              : 'InsufficientData';

        await updateDoc(doc(db, 'qa_testing_projects', params.projectId), {
          isPublished: willPublish,
          ...(willPublish ? { publishedAt: resultDoc.publishedAt } : {}),
          testingStatus: nextTestingStatus,
          ...(params.supportingProofUrl?.trim() ? { supportingProofUrl: params.supportingProofUrl.trim() } : {}),
          ...(params.overallConclusion?.trim() ? { overallConclusion: params.overallConclusion.trim() } : {}),
          updatedAt: nowIso,
        });
        _setQaProjects((prev) =>
          prev.map((p) =>
            p.id === params.projectId
              ? {
                  ...p,
                  isPublished: willPublish,
                  publishedAt: willPublish ? resultDoc.publishedAt : p.publishedAt,
                  testingStatus: nextTestingStatus,
                  supportingProofUrl: params.supportingProofUrl?.trim() || p.supportingProofUrl,
                  overallConclusion: params.overallConclusion?.trim() || p.overallConclusion,
                  updatedAt: nowIso,
                }
              : p
          )
        );

        if (existing?.isPublished && revisionReason?.trim()) {
          const rev: QaRevisionEntry = {
            id: `qarev-res-${Date.now()}`,
            targetType: 'result',
            targetId: resultDoc.id,
            entryId: resultDoc.entryId,
            fieldChanged: 'Published Test Outcomes',
            previousValue: `Reg:${existing.registeredCount} Ok:${existing.successfulCount} Fail:${existing.failedCount} Inc:${existing.inconclusiveCount} Wd:${existing.withdrawnCount}`,
            newValue: `Reg:${resultDoc.registeredCount} Ok:${resultDoc.successfulCount} Fail:${resultDoc.failedCount} Inc:${resultDoc.inconclusiveCount} Wd:${resultDoc.withdrawnCount}`,
            reason: revisionReason.trim(),
            editorUid: fb.uid,
            editorUin: actor.uin,
            editorName: actor.displayName,
            createdAt: nowIso,
          };
          await setDoc(doc(db, 'qa_revisions', rev.id), stripUndefinedDeep(rev));
          _setQaRevisions((prev) => [rev, ...prev]);
        }

        await appendQaAuditLog({
          action: existing?.isPublished ? 'PUBLISHED_RESULT_REVISED' : willPublish ? 'TEST_RESULT_PUBLISHED' : 'TEST_RESULT_SAVED',
          targetType: 'result',
          targetId: resultDoc.id,
          summary: `${willPublish ? 'Published' : 'Saved'} outcomes (Reg ${resultDoc.registeredCount}, Ok ${resultDoc.successfulCount}, Fail ${resultDoc.failedCount}).`,
        });

        showToast(willPublish ? 'Test results published (immutable baseline locked).' : 'Test outcomes updated.', 'success');
        return resultDoc;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to save QA test result.', 'error');
        return null;
      }
    },
    [appendQaAuditLog, currentUser, currentUserQaRoles, qaResults, requireAuth, showToast]
  );

  const submitQaTestimony = useCallback(
    async (params: {
      projectId: string;
      entryId: string;
      authorType: 'Subject' | 'Tester';
      subjectCode?: string;
      displayLabel: string;
      statement: string;
      verificationUrl?: string;
      hasConsentedContact: boolean;
    }): Promise<boolean> => {
      if (!requireAuth('submit a QA testimony')) return false;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      if (!params.statement.trim()) {
        showToast('Enter the testimony text before submitting.', 'error');
        return false;
      }
      const nowIso = new Date().toISOString();
      const testimony: QaTestimony = {
        id: `qatest-${Date.now()}`,
        projectId: params.projectId,
        entryId: params.entryId,
        authorType: params.authorType,
        subjectCode: params.subjectCode?.trim().toUpperCase() || undefined,
        displayLabel:
          params.displayLabel.trim() ||
          (params.authorType === 'Subject' && params.subjectCode ? `Participant · ${params.subjectCode.trim().toUpperCase()}` : actor.displayName),
        authorUid: fb.uid,
        authorUin: actor.uin,
        statement: params.statement.trim(),
        verificationUrl: params.verificationUrl?.trim() || undefined,
        hasConsentedContact: Boolean(params.hasConsentedContact),
        consentVerifiedByReviewer: false,
        createdAt: nowIso,
        isMock: false,
      };
      try {
        await setDoc(doc(db, 'qa_testimonies', testimony.id), stripUndefinedDeep(testimony));
        _setQaTestimonies((prev) => [testimony, ...prev]);
        await appendQaAuditLog({
          action: 'TESTIMONY_SUBMITTED',
          targetType: 'testimony',
          targetId: testimony.id,
          summary: `${testimony.authorType} testimony added (${testimony.displayLabel}).`,
        });
        showToast('Testimony added and linked to verification record.', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to submit testimony.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUser, requireAuth, showToast]
  );

  const assignQaRoles = useCallback(
    async (targetUid: string, roles: QaRole[]): Promise<boolean> => {
      if (!requireAuth('manage QA role assignments')) return false;
      if (!isAdminRef.current) {
        showToast('Restricted: Only Administrators can assign QA roles.', 'error');
        return false;
      }
      const targetUser = usersRef.current.find((u) => u.uid === targetUid);
      if (!targetUser) return false;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const cleanRoles: QaRole[] = Array.from(new Set(['RegisteredUser', ...roles]));
      const rec: QaRoleAssignment = {
        uid: targetUid,
        uin: targetUser.uin,
        displayName: targetUser.displayName,
        roles: cleanRoles,
        grantedByUid: fb.uid,
        grantedByName: actor.displayName,
        updatedAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'qa_permissions', targetUid), stripUndefinedDeep(rec));
        _setQaPermissions((prev) => [rec, ...prev.filter((p) => p.uid !== targetUid)]);
        await appendQaAuditLog({
          action: 'ROLES_UPDATED',
          targetType: 'role',
          targetId: targetUid,
          summary: `Assigned QA roles [${cleanRoles.join(', ')}] to ${targetUser.uin} (${targetUser.displayName}).`,
        });
        showToast(`Updated QA roles for ${targetUser.displayName} (${targetUser.uin}).`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to update QA role permissions.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUser, requireAuth, showToast]
  );

  const completeQaResearchStudy = useCallback(
    async (entryId: string, reflectionNote?: string): Promise<boolean> => {
      if (!requireAuth('complete this research study and fund the researcher')) return false;
      const entry = qaEntries.find((e) => e.id === entryId);
      if (!entry) return false;
      if (entry.workflowStatus !== 'Approved') {
        showToast('Students can fund and complete Approved research entries only.', 'error');
        return false;
      }

      const fb = firebaseUserRef.current!;
      const student = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;

      if (qaCompletions.some((c) => c.entryId === entryId && c.studentUid === fb.uid)) {
        showToast('You have already completed and funded this research entry.', 'info');
        return false;
      }

      const feeKaram = entry.studentCompletionFeeKaram || calculateStudentCompletionKaram(entry.addedValueScore || 5);
      const isSelfAuthor = entry.authorUid === fb.uid;

      if (!isSelfAuthor) {
        const paid = await payKaram({
          toUin: entry.authorUin,
          amountKaram: feeKaram,
          type: 'QaStudentCompletion',
          description: `Student completion funding for ${entry.sourceNumber} (${entry.name}) — Value Score ${entry.addedValueScore}/10`,
        });
        if (!paid) return false;
      }

      const nowIso = new Date().toISOString();
      const completion: QaStudentCompletion = {
        id: `qacomp-${entryId}-${fb.uid}-${Date.now()}`,
        entryId: entry.id,
        entrySourceNumber: entry.sourceNumber,
        entryName: entry.name,
        studentUid: fb.uid,
        studentUin: student.uin,
        studentName: student.displayName,
        authorUid: entry.authorUid,
        authorUin: entry.authorUin,
        authorName: entry.authorName,
        addedValueScore: entry.addedValueScore,
        feeKaram: isSelfAuthor ? 0 : feeKaram,
        reflectionNote: reflectionNote?.trim() || undefined,
        completedAt: nowIso,
      };

      try {
        await Promise.all([
          setDoc(doc(db, 'qa_completions', completion.id), stripUndefinedDeep(completion)),
          updateDoc(doc(db, 'qa_entries', entry.id), {
            completionCount: (entry.completionCount || 0) + 1,
            totalFundedKaram: Number(((entry.totalFundedKaram || 0) + (isSelfAuthor ? 0 : feeKaram)).toFixed(2)),
          }),
        ]);
        _setQaCompletions((prev) => [completion, ...prev]);
        _setQaEntries((prev) =>
          prev.map((e) =>
            e.id === entry.id
              ? {
                  ...e,
                  completionCount: (e.completionCount || 0) + 1,
                  totalFundedKaram: Number(((e.totalFundedKaram || 0) + (isSelfAuthor ? 0 : feeKaram)).toFixed(2)),
                }
              : e
          )
        );
        await appendQaAuditLog({
          action: 'STUDENT_COMPLETED_RESEARCH',
          targetType: 'completion',
          targetId: entry.id,
          summary: `${student.uin} completed ${entry.sourceNumber} (${isSelfAuthor ? 'self-study' : `${feeKaram} Karam funded to ${entry.authorUin}`}).`,
        });
        showToast(
          isSelfAuthor
            ? `Logged your study completion for ${entry.sourceNumber}.`
            : `Study completed! Funded +${feeKaram} Karam to researcher ${entry.authorName} (${entry.authorUin}) based on Value Score ${entry.addedValueScore}/10.`,
          'success'
        );
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to log research completion.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUser, payKaram, qaCompletions, qaEntries, requireAuth, showToast]
  );

  // -------------------------------------------------------------------------
  // 16-20. Student Research Contributions, Karam Rules, SAIP Patents, 20% Licensing & Certificates
  // -------------------------------------------------------------------------

  const openQaCertificateModal = useCallback((certNumberOrId: string | null) => {
    setQaCertificateModalNumber(certNumberOrId);
  }, []);

  const closeQaCertificateModal = useCallback(() => {
    setQaCertificateModalNumber(null);
  }, []);

  const updateQaKaramConfig = useCallback(
    async (
      nextConfig: Omit<QaKaramEvaluationConfig, 'id' | 'updatedByUid' | 'updatedByName' | 'updatedAt'>
    ): Promise<boolean> => {
      if (!requireAuth('update Student Karam evaluation rules')) return false;
      if (!isAdminRef.current) {
        showToast('Restricted: Only Administrators can modify Karam evaluation rules & rewards.', 'error');
        return false;
      }
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const nowIso = new Date().toISOString();
      const updated: QaKaramEvaluationConfig = {
        ...nextConfig,
        id: 'qa_karam_rules',
        updatedByUid: fb.uid,
        updatedByName: actor.displayName,
        updatedAt: nowIso,
      };
      try {
        await setDoc(doc(db, 'platform_config', 'qa_karam_rules'), {
          id: 'qa_karam_rules',
          domain: 'qa_karam_rules',
          ownerUid: fb.uid,
          title: 'QA Student Research 7-Criterion Karam Evaluation Rules',
          payload: stripUndefinedDeep(updated),
          isMock: false,
          updatedAt: nowIso,
        });
        _setQaKaramConfig(updated);
        await appendQaAuditLog({
          action: 'KARAM_RULES_UPDATED',
          targetType: 'role',
          targetId: 'qa_karam_rules',
          summary: `Admin ${actor.uin} updated 7-criterion Karam reward rules (Range ${updated.minRewardKaram}-${updated.maxRewardKaram} Karam).`,
        });
        showToast('Updated Student Research Karam evaluation rules.', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to save Karam evaluation rules.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUser, requireAuth, showToast]
  );

  const submitQaContribution = useCallback(
    async (params: {
      entryId: string;
      contributionKind: QaContributionKind;
      targetFieldKeys: string[];
      title: string;
      content: string;
      scientificExplanation?: string;
      referencesText?: string;
      practicalInstructions?: string;
      testingEvidenceUrl?: string;
    }): Promise<QaResearchContribution | null> => {
      if (!requireAuth('submit a student research contribution')) return null;
      const entry = qaEntries.find((e) => e.id === params.entryId);
      if (!entry) return null;
      if (!params.title.trim() || !params.content.trim()) {
        showToast('Enter a clear title and added research value before submitting.', 'error');
        return null;
      }
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const nowIso = new Date().toISOString();
      const contrib: QaResearchContribution = {
        id: `qacontrib-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        entryId: entry.id,
        entrySourceNumber: entry.sourceNumber,
        entryName: entry.name,
        category: entry.category,
        contributorUid: fb.uid,
        contributorUin: actor.uin,
        contributorName: actor.displayName,
        contributionKind: params.contributionKind,
        targetFieldKeys: params.targetFieldKeys.length > 0 ? params.targetFieldKeys : ['scientificPrinciples'],
        title: params.title.trim().slice(0, 180),
        content: params.content.trim(),
        scientificExplanation: params.scientificExplanation?.trim() || undefined,
        referencesText: params.referencesText?.trim() || undefined,
        practicalInstructions: params.practicalInstructions?.trim() || undefined,
        testingEvidenceUrl: params.testingEvidenceUrl?.trim() || undefined,
        status: 'SubmittedForReview',
        rewardKaram: 0,
        rewardClaimed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        isMock: false,
      };
      try {
        await setDoc(doc(db, 'qa_contributions', contrib.id), stripUndefinedDeep(contrib));
        _setQaContributions((prev) => [contrib, ...prev]);
        await appendQaAuditLog({
          action: 'CONTRIBUTION_SUBMITTED',
          targetType: 'contribution',
          targetId: contrib.id,
          summary: `${actor.uin} submitted ${contrib.contributionKind} contribution on ${entry.sourceNumber} for QA review.`,
        });
        showToast('Contribution submitted for independent QA value evaluation.', 'success');
        return contrib;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to submit contribution.', 'error');
        return null;
      }
    },
    [appendQaAuditLog, currentUser, qaEntries, requireAuth, showToast]
  );

  const issueQaCertificateInternal = useCallback(
    async (params: {
      studentUid: string;
      certificateCategory: QaCertificateCategory;
      distinctionType: QaCertificateDistinction;
      entry: QaResearchEntry;
      contributionId?: string;
      inventionId?: string;
      contributionDescription: string;
      qaScore: number;
      practicalExamResult?: string;
      verifierUid: string;
      verifierName: string;
    }): Promise<QaCertificate | null> => {
      const student = usersRef.current.find((u) => u.uid === params.studentUid);
      const studentUin = student?.uin || 'UIN-2';
      const studentName = student?.displayName || 'Akrmna Student Researcher';
      const certNum = generateQaCertificateNumber(params.certificateCategory);
      const nowIso = new Date().toISOString();
      const baseOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://akrmna.com';
      const verificationUrl = `${baseOrigin}/?cert=${encodeURIComponent(certNum)}`;
      const isHealthcare =
        params.certificateCategory === 'Healthcare Research Certificate' ||
        params.entry.category === 'Healthcare';
      const cert: QaCertificate = {
        id: `qacert-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        certificateNumber: certNum,
        studentUid: params.studentUid,
        studentUin,
        studentName,
        certificateCategory: params.certificateCategory,
        distinctionType: params.distinctionType,
        entryId: params.entry.id,
        entryName: params.entry.name,
        sourceNumber: params.entry.sourceNumber,
        contributionId: params.contributionId,
        inventionId: params.inventionId,
        contributionDescription: params.contributionDescription.trim().slice(0, 600),
        qaScore: Math.max(0, Math.min(100, Math.round(params.qaScore))),
        practicalExamResult: params.practicalExamResult?.trim() || undefined,
        certificationDate: nowIso.slice(0, 10),
        issuingOrganization: 'Akrmna',
        verificationUrl,
        status: 'Active',
        verifiedByUid: params.verifierUid,
        verifiedByName: params.verifierName,
        medicalDisclaimer: isHealthcare ? QA_HEALTHCARE_CERT_NOTICE : undefined,
        credentialDisclaimer: QA_CERT_NON_GOV_DISCLAIMER,
        createdAt: nowIso,
        isMock: false,
      };
      await setDoc(doc(db, 'qa_certificates', cert.id), stripUndefinedDeep(cert));
      _setQaCertificates((prev) => [cert, ...prev]);
      await appendQaAuditLog({
        action: 'CERTIFICATE_ISSUED',
        targetType: 'certificate',
        targetId: cert.id,
        summary: `Issued ${cert.certificateCategory} (${cert.certificateNumber}) to ${cert.studentUin} on ${cert.sourceNumber}.`,
      });
      notifyTaggedUsers(
        [params.studentUid],
        `Certificate Issued: ${cert.certificateCategory}`,
        `Verified certificate ${cert.certificateNumber} is now active for ${cert.sourceNumber}. Open your Research Dashboard to share/verify.`
      );
      return cert;
    },
    [appendQaAuditLog, notifyTaggedUsers]
  );

  const issueQaCertificate = useCallback(
    async (params: {
      studentUid: string;
      certificateCategory: QaCertificateCategory;
      distinctionType: QaCertificateDistinction;
      entryId: string;
      contributionId?: string;
      inventionId?: string;
      contributionDescription: string;
      qaScore: number;
      practicalExamResult?: string;
    }): Promise<QaCertificate | null> => {
      if (!requireAuth('issue an Akrmna Student Certificate')) return null;
      if (!currentUserQaRoles.includes('Reviewer') && !currentUserQaRoles.includes('Administrator')) {
        showToast('Restricted: Only verified QA Reviewers or Administrators can issue certificates.', 'error');
        return null;
      }
      const entry = qaEntries.find((e) => e.id === params.entryId);
      if (!entry) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      try {
        const cert = await issueQaCertificateInternal({
          studentUid: params.studentUid,
          certificateCategory: params.certificateCategory,
          distinctionType: params.distinctionType,
          entry,
          contributionId: params.contributionId,
          inventionId: params.inventionId,
          contributionDescription: params.contributionDescription,
          qaScore: params.qaScore,
          practicalExamResult: params.practicalExamResult,
          verifierUid: fb.uid,
          verifierName: actor.displayName,
        });
        if (cert) {
          showToast(`Issued ${cert.certificateNumber} (${cert.certificateCategory}).`, 'success');
        }
        return cert;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to issue certificate.', 'error');
        return null;
      }
    },
    [currentUser, currentUserQaRoles, issueQaCertificateInternal, qaEntries, requireAuth, showToast]
  );

  const revokeQaCertificate = useCallback(
    async (certificateId: string, reason: string): Promise<boolean> => {
      if (!requireAuth('revoke a certificate')) return false;
      if (!currentUserQaRoles.includes('Reviewer') && !currentUserQaRoles.includes('Administrator')) {
        showToast('Restricted: Only QA Reviewers or Administrators can revoke certificates.', 'error');
        return false;
      }
      const cert = qaCertificatesRef.current.find((c) => c.id === certificateId);
      if (!cert) return false;
      try {
        await updateDoc(doc(db, 'qa_certificates', certificateId), {
          status: 'Revoked',
          credentialDisclaimer: `${cert.credentialDisclaimer} [Revoked: ${reason.trim() || 'Administrative review'}]`,
        });
        _setQaCertificates((prev) =>
          prev.map((c) => (c.id === certificateId ? { ...c, status: 'Revoked' } : c))
        );
        await appendQaAuditLog({
          action: 'CERTIFICATE_REVOKED',
          targetType: 'certificate',
          targetId: certificateId,
          summary: `Revoked ${cert.certificateNumber}: ${reason.trim() || 'Administrative review'}`,
        });
        showToast(`Certificate ${cert.certificateNumber} revoked.`, 'info');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to revoke certificate.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUserQaRoles, requireAuth, showToast]
  );

  const evaluateQaContribution = useCallback(
    async (params: {
      contributionId: string;
      decision: 'Approved' | 'ChangesRequested' | 'Rejected';
      scores: QaKaramEvaluationScores;
      practicalAssessmentResult?: 'Passed' | 'NotApplicable' | 'NeedsImprovement';
      practicalExamScore?: number;
      reviewerNotes: string;
      applyChangesToEntry?: boolean;
      issueCertificateNow?: boolean;
    }): Promise<boolean> => {
      if (!requireAuth('evaluate student research contributions')) return false;
      if (!currentUserQaRoles.includes('Reviewer') && !currentUserQaRoles.includes('Administrator')) {
        showToast('Restricted: Only QA Reviewers or Administrators can evaluate and reward contributions.', 'error');
        return false;
      }
      const contrib = qaContributionsRef.current.find((c) => c.id === params.contributionId);
      if (!contrib) return false;
      const fb = firebaseUserRef.current!;
      if (contrib.contributorUid === fb.uid && !isAdminRef.current) {
        showToast('Self-approval prevented: Another QA Reviewer or Administrator must approve your contribution.', 'error');
        return false;
      }
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const practicalPassed = params.practicalAssessmentResult === 'Passed';
      const evalCalc = calculateContributionKaram(params.scores, qaKaramConfig, practicalPassed);
      if (params.decision === 'Approved' && !evalCalc.eligible) {
        showToast(
          `Weighted QA score (${evalCalc.weightedScore}/10) is below the required minimum (${qaKaramConfig.minWeightedScoreToApprove}/10) for Karam rewards.`,
          'error'
        );
        return false;
      }
      const finalRewardKaram = params.decision === 'Approved' ? evalCalc.rewardKaram : 0;
      const nowIso = new Date().toISOString();

      try {
        await updateDoc(doc(db, 'qa_contributions', contrib.id), stripUndefinedDeep({
          status: params.decision,
          evaluationScores: params.scores,
          weightedScore: evalCalc.weightedScore,
          rewardKaram: finalRewardKaram,
          practicalAssessmentResult: params.practicalAssessmentResult || 'NotApplicable',
          practicalExamScore:
            typeof params.practicalExamScore === 'number' ? params.practicalExamScore : undefined,
          reviewerUid: fb.uid,
          reviewerUin: actor.uin,
          reviewerName: actor.displayName,
          reviewerNotes: params.reviewerNotes.trim() || `Marked ${params.decision} (Score ${evalCalc.weightedScore}/10).`,
          reviewedAt: nowIso,
          updatedAt: nowIso,
        }));

        _setQaContributions((prev) =>
          prev.map((c) =>
            c.id === contrib.id
              ? {
                  ...c,
                  status: params.decision,
                  evaluationScores: params.scores,
                  weightedScore: evalCalc.weightedScore,
                  rewardKaram: finalRewardKaram,
                  practicalAssessmentResult: params.practicalAssessmentResult || 'NotApplicable',
                  practicalExamScore: params.practicalExamScore,
                  reviewerUid: fb.uid,
                  reviewerUin: actor.uin,
                  reviewerName: actor.displayName,
                  reviewerNotes: params.reviewerNotes.trim() || `Marked ${params.decision}.`,
                  reviewedAt: nowIso,
                  updatedAt: nowIso,
                }
              : c
          )
        );

        const entry = qaEntries.find((e) => e.id === contrib.entryId);
        if (entry && params.decision === 'Approved') {
          if (params.applyChangesToEntry !== false) {
            const nextFields = { ...(entry.fields as unknown as Record<string, string>) };
            const combinedAdd = [
              contrib.content,
              contrib.scientificExplanation ? `Scientific Explanation: ${contrib.scientificExplanation}` : '',
              contrib.practicalInstructions ? `Practical Steps: ${contrib.practicalInstructions}` : '',
              contrib.referencesText ? `References: ${contrib.referencesText}` : '',
            ]
              .filter(Boolean)
              .join('\n\n');
            for (const fKey of contrib.targetFieldKeys) {
              const prevVal = String(nextFields[fKey] || '').trim();
              nextFields[fKey] = prevVal
                ? `${prevVal}\n\n[Contributor ${contrib.contributorUin}]: ${combinedAdd}`
                : combinedAdd;
            }
            const nextTypedFields = nextFields as unknown as QaCategoryFieldsUnion;
            const nextMarket = extractMarketValueFromFields(entry.category, nextTypedFields) || entry.marketValue;
            await updateDoc(doc(db, 'qa_entries', entry.id), {
              fields: nextTypedFields,
              marketValue: nextMarket,
              lastUpdated: nowIso,
            });
            _setQaEntries((prev) =>
              prev.map((e) =>
                e.id === entry.id
                  ? { ...e, fields: nextTypedFields, marketValue: nextMarket, lastUpdated: nowIso }
                  : e
              )
            );
            const rev: QaRevisionEntry = {
              id: `qarev-contrib-${Date.now()}`,
              targetType: 'entry',
              targetId: entry.id,
              entryId: entry.id,
              fieldChanged: contrib.targetFieldKeys.join(', '),
              previousValue: 'Prior field content before student contribution merge',
              newValue: `Merged contribution ${contrib.title} by ${contrib.contributorUin}`,
              reason: `QA-approved contribution (${evalCalc.weightedScore}/10)`,
              editorUid: contrib.contributorUid,
              editorUin: contrib.contributorUin,
              editorName: contrib.contributorName,
              createdAt: nowIso,
            };
            await setDoc(doc(db, 'qa_revisions', rev.id), stripUndefinedDeep(rev));
            _setQaRevisions((prev) => [rev, ...prev]);
          }

          if (params.issueCertificateNow !== false) {
            const alreadyIssued = qaCertificatesRef.current.some(
              (cert) => cert.contributionId === contrib.id && cert.status === 'Active'
            );
            if (!alreadyIssued) {
              const qaPct = Math.round(evalCalc.weightedScore * 10);
              await issueQaCertificateInternal({
                studentUid: contrib.contributorUid,
                certificateCategory: mapCategoryToResearchCertificate(entry.category),
                distinctionType: 'Research Completion',
                entry,
                contributionId: contrib.id,
                contributionDescription: `${contrib.title}: ${contrib.content.slice(0, 220)}`,
                qaScore: qaPct,
                practicalExamResult: practicalPassed
                  ? `Passed Practical Assessment${typeof params.practicalExamScore === 'number' ? ` (${params.practicalExamScore}%)` : ''}`
                  : 'Research Verification Completed (No Practical Exam)',
                verifierUid: fb.uid,
                verifierName: actor.displayName,
              });
              if (practicalPassed) {
                await issueQaCertificateInternal({
                  studentUid: contrib.contributorUid,
                  certificateCategory: 'Practical Implementation Certificate',
                  distinctionType: 'Practical Competency',
                  entry,
                  contributionId: `${contrib.id}-prac`,
                  contributionDescription: `Demonstrated evaluated practical competency on ${entry.sourceNumber} (${contrib.title}).`,
                  qaScore: typeof params.practicalExamScore === 'number' ? params.practicalExamScore : qaPct,
                  practicalExamResult: `Competent (${typeof params.practicalExamScore === 'number' ? params.practicalExamScore : qaPct}%)`,
                  verifierUid: fb.uid,
                  verifierName: actor.displayName,
                });
              }
            }
          }
        }

        await appendQaAuditLog({
          action: `CONTRIBUTION_${params.decision.toUpperCase()}`,
          targetType: 'contribution',
          targetId: contrib.id,
          summary: `${actor.uin} evaluated ${contrib.contributorUin}'s contribution on ${contrib.entrySourceNumber}: ${params.decision} (Weighted ${evalCalc.weightedScore}/10 -> ${finalRewardKaram} Karam).`,
        });

        if (params.decision === 'Approved') {
          notifyTaggedUsers(
            [contrib.contributorUid],
            `Contribution Approved (+${finalRewardKaram} Karam)`,
            `Your contribution "${contrib.title}" on ${contrib.entrySourceNumber} scored ${evalCalc.weightedScore}/10 and earned +${finalRewardKaram} Karam! Sign in or sync your wallet to claim.`
          );
          if (contrib.contributorUid === fb.uid) {
            void reconcilePendingKaram();
          }
        }
        showToast(
          params.decision === 'Approved'
            ? `Approved contribution (${evalCalc.weightedScore}/10) -> +${finalRewardKaram} Karam awarded!`
            : `Contribution marked ${params.decision}.`,
          params.decision === 'Approved' ? 'success' : 'info'
        );
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to evaluate contribution.', 'error');
        return false;
      }
    },
    [
      appendQaAuditLog,
      currentUser,
      currentUserQaRoles,
      issueQaCertificateInternal,
      notifyTaggedUsers,
      qaEntries,
      qaKaramConfig,
      reconcilePendingKaram,
      requireAuth,
      showToast,
    ]
  );

  const submitQaInvention = useCallback(
    async (params: {
      entryId: string;
      title: string;
      technicalSummary: string;
      noveltyClaims: string;
      isConfidential: boolean;
      legalNoticeAccepted: boolean;
      coInventors: QaCoInventor[];
      runAiSaipCheck?: boolean;
    }): Promise<QaInventionRecord | null> => {
      if (!requireAuth('submit an invention & run AI SAIP patent check')) return null;
      if (!params.legalNoticeAccepted) {
        showToast('Please acknowledge the non-legal-advice notice before running patent check.', 'error');
        return null;
      }
      const entry = qaEntries.find((e) => e.id === params.entryId);
      if (!entry) return null;
      const shareSum = params.coInventors.reduce((acc, c) => acc + Number(c.sharePct || 0), 0);
      if (params.coInventors.length === 0 || Math.abs(shareSum - 100) > 0.2) {
        showToast(`Co-inventor ownership shares must total 100% (currently ${shareSum}%).`, 'error');
        return null;
      }

      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const nowIso = new Date().toISOString();

      const resolvedCoInventors: QaCoInventor[] = params.coInventors.map((c) => {
        const matched = usersRef.current.find((u) => u.uin.toUpperCase() === c.uin.trim().toUpperCase());
        return {
          uid: c.uid || matched?.uid,
          uin: c.uin.trim().toUpperCase(),
          name: c.name.trim() || matched?.displayName || c.uin.trim(),
          sharePct: Number(c.sharePct),
        };
      });
      const contributorUids = Array.from(
        new Set([fb.uid, ...resolvedCoInventors.map((c) => c.uid).filter((x): x is string => Boolean(x))])
      );

      let patentStatus: QaPatentStatus = 'Requires Examination';
      let originalityAssessment =
        'Preliminary submission saved. Independent technical and legal prior-art examination is required before filing.';
      let similarInventions: QaSimilarInventionRef[] = [];
      let saipUrl = '';
      let supportingReferences: QaSupportingReference[] = [
        {
          title: `Internal Akrmna Patent Registry Check: ${params.title.trim()}`,
          source: 'Internal Akrmna Patent Registry',
          url: '',
        },
      ];
      let saipChecked = false;

      if (params.runAiSaipCheck !== false) {
        const platformPatents = [
          ...qaEntries
            .filter(
              (e) =>
                e.patentInfo?.isPatented &&
                e.sourceNumber.trim().toUpperCase() !== entry.sourceNumber.trim().toUpperCase()
            )
            .map((e) => ({
              title: e.name,
              description: e.usageSummary,
              patentOwnerName: e.patentInfo?.patentOwnerName,
              patentNumberOrRef: e.patentInfo?.patentNumberOrRef,
            })),
          ...qaInventionsRef.current
            .filter((inv) => !inv.isConfidential)
            .map((inv) => ({
              title: inv.title,
              description: inv.technicalSummary,
              patentOwnerName: inv.inventorName,
              patentNumberOrRef: inv.filingOrGrantNumber || inv.id,
            })),
          ...physicalProducts
            .filter((p) => p.patentInfo?.isPatented)
            .map((p) => ({
              title: p.title,
              description: p.description,
              patentOwnerName: p.patentInfo?.patentOwnerName || p.engineerName,
              patentNumberOrRef: p.patentInfo?.patentNumberOrRef || p.id,
            })),
          ...marketplaceListings
            .filter((l) => l.patentInfo?.isPatented)
            .map((l) => ({
              title: l.title,
              description: l.description,
              patentOwnerName: l.patentInfo?.patentOwnerName || l.ownerName,
              patentNumberOrRef: l.patentInfo?.patentNumberOrRef || l.id,
            })),
        ].slice(0, 80);

        const applyLocalScanFallback = () => {
          const localScan = runLocalInternalPatentScan({
            title: params.title.trim(),
            summary: `${params.technicalSummary.trim()} | Novelty: ${params.noveltyClaims.trim()}`,
            authorName: actor.displayName,
            platformPatents: platformPatents.map((p) => ({
              title: p.title,
              description: p.description,
              patentOwnerName: p.patentOwnerName || 'Akrmna Creator',
              patentNumberOrRef: p.patentNumberOrRef,
            })),
            mode: 'qa',
          });
          patentStatus = localScan.patentStatus;
          originalityAssessment = localScan.originalityAssessment;
          similarInventions = localScan.similarInventions;
          supportingReferences = localScan.supportingReferences;
          saipChecked = true;
        };

        try {
          const res = await authFetch('/api/qa/patent-check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sourceNumber: entry.sourceNumber,
              category: entry.category,
              name: params.title.trim(),
              summary: `${params.technicalSummary.trim()} | Novelty: ${params.noveltyClaims.trim()}`,
              authorName: actor.displayName,
              platformPatents,
            }),
          });
          const rawText = await res.text();
          let data: {
            patentInfo?: QaPatentRecord & {
              patentStatus?: QaPatentStatus;
              originalityAssessment?: string;
              similarInventions?: QaSimilarInventionRef[];
              supportingReferences?: QaSupportingReference[];
              saipSearchQueryUrl?: string;
            };
            error?: string;
          } = {};
          try {
            data = rawText ? (JSON.parse(rawText) as typeof data) : {};
          } catch {
            data = {};
          }
          if (res.ok && data.patentInfo) {
            const rawStatus = data.patentInfo.patentStatus;
            if (
              rawStatus === 'Existing Invention' ||
              rawStatus === 'Potentially Original' ||
              rawStatus === 'Requires Examination' ||
              rawStatus === 'Patent Application Submitted'
            ) {
              patentStatus = rawStatus;
            } else {
              patentStatus = 'Requires Examination';
            }
            if (data.patentInfo.originalityAssessment) {
              originalityAssessment = data.patentInfo.originalityAssessment;
            }
            if (Array.isArray(data.patentInfo.similarInventions)) {
              similarInventions = data.patentInfo.similarInventions;
            }
            if (Array.isArray(data.patentInfo.supportingReferences) && data.patentInfo.supportingReferences.length > 0) {
              supportingReferences = data.patentInfo.supportingReferences;
            }
            if (data.patentInfo.saipSearchQueryUrl) {
              saipUrl = data.patentInfo.saipSearchQueryUrl;
            }
            saipChecked = true;
          }
          if (!saipChecked) {
            applyLocalScanFallback();
          }
        } catch {
          applyLocalScanFallback();
        }
      }

      const inv: QaInventionRecord = {
        id: `qainv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        entryId: entry.id,
        entrySourceNumber: entry.sourceNumber,
        entryName: entry.name,
        category: entry.category,
        inventorUid: fb.uid,
        inventorUin: actor.uin,
        inventorName: actor.displayName,
        coInventors: resolvedCoInventors,
        contributorUids,
        title: params.title.trim(),
        technicalSummary: params.technicalSummary.trim(),
        noveltyClaims: params.noveltyClaims.trim(),
        isConfidential: Boolean(params.isConfidential),
        patentStatus,
        originalityAssessment,
        similarInventions,
        supportingReferences,
        saipSearchQueryUrl: saipUrl,
        saipChecked,
        legalNoticeAccepted: true,
        independentVerified: false,
        checkedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
        isMock: false,
      };

      try {
        await setDoc(doc(db, 'qa_inventions', inv.id), stripUndefinedDeep(inv));
        _setQaInventions((prev) => [inv, ...prev]);
        await appendQaAuditLog({
          action: 'INVENTION_SUBMITTED',
          targetType: 'invention',
          targetId: inv.id,
          summary: `${actor.uin} submitted invention "${inv.title}" (${inv.patentStatus}${inv.isConfidential ? ', Confidential Pre-Publication' : ''}).`,
        });
        showToast(
          `Invention recorded [${inv.patentStatus}]${inv.isConfidential ? ' — Confidentially isolated from public browse.' : '.'}`,
          'success'
        );
        return inv;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to save invention record.', 'error');
        return null;
      }
    },
    [appendQaAuditLog, currentUser, marketplaceListings, physicalProducts, qaEntries, requireAuth, showToast]
  );

  const verifyQaInventionStatus = useCallback(
    async (params: {
      inventionId: string;
      nextStatus: QaPatentStatus;
      notes: string;
      filingOrGrantNumber?: string;
      markIndependentlyVerified?: boolean;
      issueInnovationCertificate?: boolean;
    }): Promise<boolean> => {
      if (!requireAuth('examine and update invention patent status')) return false;
      if (!currentUserQaRoles.includes('Reviewer') && !currentUserQaRoles.includes('Administrator')) {
        showToast('Restricted: Only QA Reviewers or Administrators can independently verify invention patent status.', 'error');
        return false;
      }
      const inv = qaInventionsRef.current.find((i) => i.id === params.inventionId);
      if (!inv) return false;
      if (params.nextStatus === 'Patent Granted' && !params.filingOrGrantNumber?.trim() && !inv.filingOrGrantNumber) {
        showToast('Marking Patent Granted requires a verified official patent grant or filing reference number.', 'error');
        return false;
      }
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const nowIso = new Date().toISOString();
      const verifiedFlag = Boolean(params.markIndependentlyVerified ?? true);
      const refNum = params.filingOrGrantNumber?.trim() || inv.filingOrGrantNumber;

      try {
        await updateDoc(doc(db, 'qa_inventions', inv.id), stripUndefinedDeep({
          patentStatus: params.nextStatus,
          independentVerified: verifiedFlag,
          independentVerifierUid: fb.uid,
          independentVerifierName: actor.displayName,
          independentVerificationNotes: params.notes.trim(),
          filingOrGrantNumber: refNum,
          verifiedAt: nowIso,
          updatedAt: nowIso,
        }));
        _setQaInventions((prev) =>
          prev.map((i) =>
            i.id === inv.id
              ? {
                  ...i,
                  patentStatus: params.nextStatus,
                  independentVerified: verifiedFlag,
                  independentVerifierUid: fb.uid,
                  independentVerifierName: actor.displayName,
                  independentVerificationNotes: params.notes.trim(),
                  filingOrGrantNumber: refNum,
                  verifiedAt: nowIso,
                  updatedAt: nowIso,
                }
              : i
          )
        );

        const entry = qaEntries.find((e) => e.id === inv.entryId);
        if (entry && (params.nextStatus === 'Patent Granted' || params.nextStatus === 'Patent Application Submitted')) {
          const updatedPatentInfo: QaPatentRecord = {
            checkedAt: nowIso,
            isPatented: params.nextStatus === 'Patent Granted',
            patentStatusLabel: `${params.nextStatus} (20% Commercial Policy)`,
            patentOwnerName: inv.inventorName,
            patentOwnerUid: inv.inventorUid,
            patentOwnerUin: inv.inventorUin,
            patentNumberOrRef: refNum || inv.id,
            patentSummary: inv.technicalSummary,
            royaltySharePct: 20,
            patentSource: 'creator_claimed',
            claimedByAuthor: true,
          };
          await updateDoc(doc(db, 'qa_entries', entry.id), {
            patentInfo: stripUndefinedDeep(updatedPatentInfo),
            lastUpdated: nowIso,
          });
          _setQaEntries((prev) =>
            prev.map((e) => (e.id === entry.id ? { ...e, patentInfo: updatedPatentInfo, lastUpdated: nowIso } : e))
          );
        }

        if (
          entry &&
          params.issueInnovationCertificate &&
          verifiedFlag &&
          ['Potentially Original', 'Patent Application Submitted', 'Patent Granted'].includes(params.nextStatus)
        ) {
          await issueQaCertificateInternal({
            studentUid: inv.inventorUid,
            certificateCategory: 'Research Innovation Certificate',
            distinctionType: 'Original Innovation',
            entry,
            inventionId: inv.id,
            contributionDescription: `Original innovation verified (${params.nextStatus}): ${inv.title}`,
            qaScore: params.nextStatus === 'Patent Granted' ? 98 : 90,
            practicalExamResult: refNum ? `Ref: ${refNum}` : params.nextStatus,
            verifierUid: fb.uid,
            verifierName: actor.displayName,
          });
        }

        await appendQaAuditLog({
          action: 'INVENTION_EXAMINED',
          targetType: 'invention',
          targetId: inv.id,
          summary: `${actor.uin} set invention "${inv.title}" to [${params.nextStatus}]${refNum ? ` (${refNum})` : ''}.`,
        });
        showToast(`Invention updated to ${params.nextStatus}.`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to update invention verification.', 'error');
        return false;
      }
    },
    [
      appendQaAuditLog,
      currentUser,
      currentUserQaRoles,
      issueQaCertificateInternal,
      qaEntries,
      requireAuth,
      showToast,
    ]
  );

  const createQaLicenseAgreement = useCallback(
    async (params: {
      inventionId: string;
      licenseeUin: string;
      licenseeName: string;
      eligibleRevenueDefinition: string;
      licenseeContractAccepted: boolean;
      activateImmediatelyIfOwnerOrReviewer?: boolean;
    }): Promise<QaLicenseAgreement | null> => {
      if (!requireAuth('create a 20% commercial licensing agreement')) return null;
      const inv = qaInventionsRef.current.find((i) => i.id === params.inventionId);
      if (!inv) return null;
      if (!params.licenseeContractAccepted) {
        showToast(
          'Commercial licensee must explicitly accept the contractual 20% policy and legal distinction disclaimer.',
          'error'
        );
        return null;
      }
      if (!params.eligibleRevenueDefinition.trim()) {
        showToast('Define eligible commercial revenue upfront before creating the license.', 'error');
        return null;
      }
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const cleanUin = params.licenseeUin.trim().toUpperCase() || actor.uin;
      const licenseeUser = usersRef.current.find((u) => u.uin.toUpperCase() === cleanUin);
      const canActivate =
        Boolean(params.activateImmediatelyIfOwnerOrReviewer) &&
        (inv.inventorUid === fb.uid || currentUserQaRoles.includes('Reviewer') || isAdminRef.current);
      const nowIso = new Date().toISOString();

      const lic: QaLicenseAgreement = {
        id: `qalic-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        inventionId: inv.id,
        entryId: inv.entryId,
        entrySourceNumber: inv.entrySourceNumber,
        inventionTitle: inv.title,
        legalProtectionStatus: inv.patentStatus,
        licenseeUid: licenseeUser?.uid || fb.uid,
        licenseeUin: cleanUin,
        licenseeName: params.licenseeName.trim() || licenseeUser?.displayName || actor.displayName,
        agreementRef: `LIC-AKR-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        eligibleRevenueDefinition: params.eligibleRevenueDefinition.trim(),
        royaltyRatePct: 20,
        status: canActivate ? 'Active' : 'PendingAuthorization',
        ...(canActivate ? { authorizedByUid: fb.uid, authorizedByName: actor.displayName } : {}),
        licenseeContractAccepted: true,
        totalEligibleRevenueUsd: 0,
        totalEligibleRevenueKaram: 0,
        totalInventor20PctUsd: 0,
        totalInventor20PctKaram: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
        isMock: false,
      };
      try {
        await setDoc(doc(db, 'qa_licenses', lic.id), stripUndefinedDeep(lic));
        _setQaLicenses((prev) => [lic, ...prev]);
        await appendQaAuditLog({
          action: 'LICENSE_AGREEMENT_CREATED',
          targetType: 'license',
          targetId: lic.id,
          summary: `Created 20% license ${lic.agreementRef} for "${inv.title}" (${lic.licenseeUin}) [${lic.status}].`,
        });
        showToast(
          `License ${lic.agreementRef} created (${lic.status}).`,
          lic.status === 'Active' ? 'success' : 'info'
        );
        return lic;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to create license agreement.', 'error');
        return null;
      }
    },
    [appendQaAuditLog, currentUser, currentUserQaRoles, requireAuth, showToast]
  );

  const authorizeQaLicenseAgreement = useCallback(
    async (licenseId: string, status: 'Active' | 'Suspended' | 'Terminated'): Promise<boolean> => {
      if (!requireAuth('authorize or update a commercial license')) return false;
      const lic = qaLicensesRef.current.find((l) => l.id === licenseId);
      if (!lic) return false;
      const inv = qaInventionsRef.current.find((i) => i.id === lic.inventionId);
      const fb = firebaseUserRef.current!;
      const isAuthorizedActor =
        inv?.inventorUid === fb.uid ||
        currentUserQaRoles.includes('Reviewer') ||
        isAdminRef.current;
      if (!isAuthorizedActor) {
        showToast('Only the primary inventor, QA Reviewer, or Administrator can authorize this license.', 'error');
        return false;
      }
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const nowIso = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'qa_licenses', licenseId), {
          status,
          authorizedByUid: fb.uid,
          authorizedByName: actor.displayName,
          updatedAt: nowIso,
        });
        _setQaLicenses((prev) =>
          prev.map((l) =>
            l.id === licenseId
              ? { ...l, status, authorizedByUid: fb.uid, authorizedByName: actor.displayName, updatedAt: nowIso }
              : l
          )
        );
        await appendQaAuditLog({
          action: `LICENSE_${status.toUpperCase()}`,
          targetType: 'license',
          targetId: licenseId,
          summary: `${actor.uin} set license ${lic.agreementRef} to ${status}.`,
        });
        showToast(`License ${lic.agreementRef} is now ${status}.`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to update license authorization.', 'error');
        return false;
      }
    },
    [appendQaAuditLog, currentUser, currentUserQaRoles, requireAuth, showToast]
  );

  const recordQaLicenseRevenueAndPayout = useCallback(
    async (params: {
      licenseId: string;
      eligibleRevenueKaram: number;
      notes?: string;
    }): Promise<QaRoyaltyPayout | null> => {
      if (!requireAuth('distribute 20% commercial innovation revenue')) return null;
      const lic = qaLicensesRef.current.find((l) => l.id === params.licenseId);
      if (!lic) return null;
      if (lic.status !== 'Active' || !lic.licenseeContractAccepted) {
        showToast('Royalty payouts require an Active, contractually confirmed license agreement.', 'error');
        return null;
      }
      const inv = qaInventionsRef.current.find((i) => i.id === lic.inventionId);
      if (!inv) {
        showToast('Linked invention record is required to calculate co-inventor splits.', 'error');
        return null;
      }
      const revKaram = Number(params.eligibleRevenueKaram);
      if (!Number.isFinite(revKaram) || revKaram <= 0) {
        showToast('Enter a positive eligible commercial revenue amount.', 'error');
        return null;
      }

      const fb = firebaseUserRef.current!;
      const payer = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const rateUsd = adminConfigRef.current.karamToUsd || 16;
      const calc = computeTwentyPercentInnovationShare({
        eligibleRevenueKaram: revKaram,
        karamToUsd: rateUsd,
        coInventors: inv.coInventors,
      });

      const txIds: string[] = [];
      for (const split of calc.splits) {
        if (split.amountKaram <= 0) continue;
        if (split.uin.toUpperCase() === payer.uin.toUpperCase()) continue;
        const ok = await payKaram({
          toUin: split.uin,
          amountKaram: split.amountKaram,
          type: 'PatentRoyalty',
          description: `20% Innovation Revenue Share (${split.sharePct}%) — ${lic.agreementRef} (${inv.entrySourceNumber})`,
        });
        if (!ok) {
          showToast(`Payment halted for ${split.uin}: verify sufficient Karam balance before settling.`, 'error');
          return null;
        }
        txIds.push(`tx-roy-${Date.now()}-${split.uin}`);
      }

      const nowIso = new Date().toISOString();
      const payout: QaRoyaltyPayout = {
        id: `qapay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        licenseId: lic.id,
        inventionId: inv.id,
        entryId: inv.entryId,
        entrySourceNumber: inv.entrySourceNumber,
        payerUid: fb.uid,
        payerUin: payer.uin,
        payerName: payer.displayName,
        eligibleRevenueKaram: revKaram,
        eligibleRevenueUsd: calc.eligibleRevenueUsd,
        royaltySharePct: 20,
        totalInventor20PctKaram: calc.totalInventor20PctKaram,
        totalInventor20PctUsd: calc.totalInventor20PctUsd,
        splits: calc.splits,
        ledgerTxIds: txIds,
        notes: params.notes?.trim() || `20% commercial innovation royalty payout under ${lic.agreementRef}.`,
        createdAt: nowIso,
        isMock: false,
      };

      try {
        const nextTotalRevUsd = Number((lic.totalEligibleRevenueUsd + calc.eligibleRevenueUsd).toFixed(2));
        const nextTotalRevKaram = Number((lic.totalEligibleRevenueKaram + revKaram).toFixed(2));
        const nextTotal20Usd = Number((lic.totalInventor20PctUsd + calc.totalInventor20PctUsd).toFixed(2));
        const nextTotal20Karam = Number((lic.totalInventor20PctKaram + calc.totalInventor20PctKaram).toFixed(2));

        await Promise.all([
          setDoc(doc(db, 'qa_royalty_payouts', payout.id), stripUndefinedDeep(payout)),
          updateDoc(doc(db, 'qa_licenses', lic.id), {
            totalEligibleRevenueUsd: nextTotalRevUsd,
            totalEligibleRevenueKaram: nextTotalRevKaram,
            totalInventor20PctUsd: nextTotal20Usd,
            totalInventor20PctKaram: nextTotal20Karam,
            updatedAt: nowIso,
          }),
        ]);
        _setQaRoyaltyPayouts((prev) => [payout, ...prev]);
        _setQaLicenses((prev) =>
          prev.map((l) =>
            l.id === lic.id
              ? {
                  ...l,
                  totalEligibleRevenueUsd: nextTotalRevUsd,
                  totalEligibleRevenueKaram: nextTotalRevKaram,
                  totalInventor20PctUsd: nextTotal20Usd,
                  totalInventor20PctKaram: nextTotal20Karam,
                  updatedAt: nowIso,
                }
              : l
          )
        );
        await appendQaAuditLog({
          action: 'ROYALTY_20PCT_DISTRIBUTED',
          targetType: 'royalty',
          targetId: payout.id,
          summary: `${payer.uin} settled ${revKaram} Karam revenue -> distributed ${calc.totalInventor20PctKaram} Karam (20%) across ${calc.splits.length} inventor(s).`,
        });
        notifyTaggedUsers(
          calc.splits.map((s) => s.uid).filter((u): u is string => Boolean(u && u !== fb.uid)),
          `20% Innovation Revenue Paid (+${calc.totalInventor20PctKaram} Karam pool)`,
          `${lic.agreementRef} distributed your 20% innovation share for "${inv.title}". Sync wallet to claim.`
        );
        showToast(
          `Distributed 20% (${calc.totalInventor20PctKaram} Karam / $${calc.totalInventor20PctUsd}) across co-inventors!`,
          'success'
        );
        return payout;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to log royalty payout.', 'error');
        return null;
      }
    },
    [appendQaAuditLog, currentUser, notifyTaggedUsers, payKaram, requireAuth, showToast]
  );

  // -------------------------------------------------------------------------
  // 23. Private Direct Messages & User Mute Controls
  // -------------------------------------------------------------------------

  const unreadPrivateCount = useMemo(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return 0;
    const myUid = firebaseUser.uid;
    return privateMessages.filter(
      (m) => m.receiverUid === myUid && !m.readByReceiver && !mutedChatUids.includes(m.senderUid)
    ).length;
  }, [firebaseUser, mutedChatUids, privateMessages]);

  const markPrivateThreadRead = useCallback(
    async (otherUid: string): Promise<void> => {
      const fb = firebaseUserRef.current;
      if (!fb || !fb.emailVerified || !otherUid) return;
      const unreadIds = privateMessages
        .filter((m) => m.senderUid === otherUid && m.receiverUid === fb.uid && !m.readByReceiver)
        .map((m) => m.id);
      if (unreadIds.length === 0) return;
      _setPrivateMessages((prev) =>
        prev.map((m) => (unreadIds.includes(m.id) ? { ...m, readByReceiver: true } : m))
      );
      await Promise.all(
        unreadIds.map((id) =>
          updateDoc(doc(db, 'private_messages', id), { readByReceiver: true }).catch(() => {})
        )
      );
    },
    [privateMessages]
  );

  const openPrivateChat = useCallback(
    (targetUid?: string) => {
      if (!requireAuth('open Private Messages')) return;
      if (targetUid && targetUid !== firebaseUserRef.current?.uid) {
        setActivePrivateChatUid(targetUid);
        void markPrivateThreadRead(targetUid);
      }
      setPrivateChatOpen(true);
    },
    [markPrivateThreadRead, requireAuth]
  );

  const closePrivateChat = useCallback(() => {
    setPrivateChatOpen(false);
  }, []);

  const sendPrivateMessage = useCallback(
    async (receiverUid: string, rawText: string): Promise<boolean> => {
      if (!requireAuth('send a private message')) return false;
      const fb = firebaseUserRef.current!;
      const text = rawText.trim().slice(0, 2000);
      if (!text) return false;
      if (!receiverUid || receiverUid === fb.uid) {
        showToast('Choose another Akrmna member to message.', 'error');
        return false;
      }
      const sender = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const receiver = usersRef.current.find((u) => u.uid === receiverUid);
      const participants = [fb.uid, receiverUid].sort();
      const threadId = `${participants[0]}__${participants[1]}`;
      const msg: PrivateMessage = {
        id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        threadId,
        participants,
        senderUid: fb.uid,
        senderUin: sender.uin || currentUser.uin,
        senderName: sender.displayName || currentUser.displayName,
        receiverUid,
        receiverUin: receiver?.uin || 'USER',
        receiverName: receiver?.displayName || 'Member',
        text,
        readByReceiver: false,
        createdAt: new Date().toISOString(),
        isMock: false,
      };
      try {
        seenPrivateMsgIdsRef.current.add(msg.id);
        _setPrivateMessages((prev) => [...prev, msg]);
        await setDoc(doc(db, 'private_messages', msg.id), stripUndefinedDeep(msg));
        return true;
      } catch (err) {
        _setPrivateMessages((prev) => prev.filter((m) => m.id !== msg.id));
        showToast(err instanceof Error ? err.message : 'Failed to send private message.', 'error');
        return false;
      }
    },
    [currentUser, requireAuth, showToast]
  );

  const toggleMuteChatUser = useCallback(
    async (targetUid: string, targetName?: string): Promise<void> => {
      if (!requireAuth('mute or unmute a member')) return;
      const fb = firebaseUserRef.current!;
      if (!targetUid || targetUid === fb.uid) return;
      const currentlyMuted = mutedChatUidsRef.current.includes(targetUid);
      const nextMuted = currentlyMuted
        ? mutedChatUidsRef.current.filter((id) => id !== targetUid)
        : [...mutedChatUidsRef.current, targetUid].slice(0, 200);
      _setMutedChatUids(nextMuted);
      try {
        localStorage.setItem(`akrmna_muted_chat_${fb.uid}`, JSON.stringify(nextMuted));
      } catch {
        // ignore storage errors
      }
      try {
        await setDoc(
          doc(db, 'users_private', fb.uid),
          { mutedChatUids: nextMuted },
          { merge: true }
        );
      } catch (err) {
        console.warn('Could not persist mutedChatUids remotely:', err);
      }
      showToast(
        currentlyMuted
          ? `Unmuted ${targetName || 'member'}. Messages and alerts resumed.`
          : `Muted ${targetName || 'member'}. Their alerts are silenced.`,
        'info'
      );
    },
    [requireAuth, showToast]
  );

  // -------------------------------------------------------------------------
  // 24. The Travel: Requests, Travel Agency Associations, Offers & Recognition
  // -------------------------------------------------------------------------

  const createTravelRequest = useCallback(
    async (params: {
      origin?: string;
      destination: string;
      budgetKaram: number;
      budgetUsd?: number;
      periodStart: string;
      periodEnd: string;
      travelersCount: number;
      requirements: string;
    }): Promise<TravelRequest | null> => {
      if (!requireAuth('post a travel request')) return null;
      const fb = firebaseUserRef.current!;
      const destination = params.destination.trim();
      if (!destination || !params.periodStart || !params.periodEnd) {
        showToast('Destination, start date, and end date are required.', 'error');
        return null;
      }
      if (params.periodEnd < params.periodStart) {
        showToast('End date must be on or after the start date.', 'error');
        return null;
      }
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const nowIso = new Date().toISOString();
      const req: TravelRequest = {
        id: `treq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        requesterUid: fb.uid,
        requesterUin: actor.uin,
        requesterName: actor.displayName,
        origin: params.origin?.trim() || undefined,
        destination,
        budgetKaram: Math.max(1, Number(params.budgetKaram || 0)),
        budgetUsd: params.budgetUsd && Number(params.budgetUsd) > 0 ? Number(params.budgetUsd) : undefined,
        periodStart: params.periodStart,
        periodEnd: params.periodEnd,
        travelersCount: Math.max(1, Math.min(100, Math.round(Number(params.travelersCount || 1)))),
        requirements: params.requirements.trim().slice(0, 2000),
        status: 'Open',
        createdAt: nowIso,
        updatedAt: nowIso,
        isMock: false,
      };
      try {
        await setDoc(doc(db, 'travel_requests', req.id), stripUndefinedDeep(req));
        _setTravelRequests((prev) => [req, ...prev.filter((x) => x.id !== req.id)]);
        showToast(`Travel request to "${req.destination}" published for Travel Agency Associations.`, 'success');
        return req;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to create travel request.', 'error');
        return null;
      }
    },
    [currentUser, requireAuth, showToast]
  );

  const cancelTravelRequest = useCallback(
    async (requestId: string): Promise<boolean> => {
      if (!requireAuth('cancel a travel request')) return false;
      const fb = firebaseUserRef.current!;
      const req = travelRequestsRef.current.find((r) => r.id === requestId);
      if (!req || (req.requesterUid !== fb.uid && !isAdminRef.current)) return false;
      const nowIso = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'travel_requests', requestId), {
          status: 'Cancelled',
          updatedAt: nowIso,
        });
        _setTravelRequests((prev) =>
          prev.map((r) => (r.id === requestId ? { ...r, status: 'Cancelled', updatedAt: nowIso } : r))
        );
        showToast('Travel request cancelled.', 'info');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to cancel travel request.', 'error');
        return false;
      }
    },
    [requireAuth, showToast]
  );

  const registerTravelAgencyAssociation = useCallback(
    async (params: {
      name: string;
      country?: string;
      city?: string;
      district?: string;
      travelAgencyInfo: TravelAgencyInfo;
    }): Promise<Association | null> => {
      if (!requireAuth('register a Travel Agency Association')) return null;
      const fb = firebaseUserRef.current!;
      if (!params.name.trim()) {
        showToast('Agency name is required.', 'error');
        return null;
      }
      if (!(params.travelAgencyInfo.contactPhone || '').trim()) {
        showToast('Contact phone is required so approved travelers can reach your agency.', 'error');
        return null;
      }
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const id = `assoc-trv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const lat = 21.56 + (Math.random() - 0.5) * 0.06;
      const lng = 39.18 + (Math.random() - 0.5) * 0.06;
      const nowIso = new Date().toISOString();
      const binCode = `BIN-${101 + associations.length}`;
      const country = params.country?.trim() || actor.country || 'Saudi Arabia';
      const city = params.city?.trim() || actor.city || 'Jeddah';
      const district = params.district?.trim() || actor.district || 'Central';
      const created: Association = {
        id,
        bin: binCode,
        name: params.name.trim(),
        entityCategory: 'Travel Agency',
        travelAgencyInfo: {
          contactPhone: (params.travelAgencyInfo.contactPhone || '').trim(),
          contactEmail: (params.travelAgencyInfo.contactEmail || '').trim() || actor.email || '',
          officeAddress: (params.travelAgencyInfo.officeAddress || '').trim() || `${district}, ${city}, ${country}`,
          websiteOrLink: params.travelAgencyInfo.websiteOrLink?.trim() || undefined,
          servicesOffered: (params.travelAgencyInfo.servicesOffered || '').trim() || 'Flights, hotels, visas, ground transfers & itinerary planning',
          operatingRegions: params.travelAgencyInfo.operatingRegions?.trim() || `${country} & International`,
          licenseRef: params.travelAgencyInfo.licenseRef?.trim() || undefined,
        },
        country,
        city,
        district,
        lat,
        lng,
        creatorUid: fb.uid,
        creatorUin: actor.uin,
        creatorName: actor.displayName,
        leaderUid: fb.uid,
        leaderUin: actor.uin,
        leaderName: actor.displayName,
        memberUids: [fb.uid],
        pendingRequestUids: [],
        leaderVotes: { [fb.uid]: fb.uid },
        binPermissions: [
          {
            uid: fb.uid,
            uin: actor.uin,
            name: actor.displayName,
            canPurchase: true,
            canSell: true,
            grantedByUid: fb.uid,
            grantedByName: actor.displayName,
            updatedAt: nowIso,
          },
        ],
        memberStaffRoles: { [fb.uid]: 'Leader' },
        profitDistributions: [],
        areaScopes: [
          {
            scopeName: `${district} Travel Hub`,
            country,
            city,
            district,
            scopeLeaderUid: fb.uid,
            scopeLeaderName: actor.displayName,
          },
        ],
        scopeChat: [],
        projects: [],
        totalIncomeKaram: 0,
        totalSpendingKaram: 0,
        isMock: false,
      };
      _setAssociations((prev) => [created, ...prev]);
      await syncRecordToFirestore('association', created.id, created.name, created, false, fb.uid);
      await addOrUpdateMapPin({
        id: `pin-${id}`,
        ownerUid: fb.uid,
        ownerUin: actor.uin,
        ownerName: actor.displayName,
        ownerAvatar: actor.avatarUrl,
        kind: 'entity',
        category: 'Business',
        title: created.name,
        description: `Travel Agency Association (${binCode}) — ${created.travelAgencyInfo?.servicesOffered}`,
        lat,
        lng,
        scope: 'City',
        country,
        city,
        district,
        expiresAt: new Date(Date.now() + 365 * 86400000).toISOString(),
        createdAt: nowIso,
        isMock: false,
        linkedEntityId: id,
      });
      showToast(`Registered Travel Agency Association "${created.name}" (${binCode}). You can now reply to travel requests!`, 'success');
      return created;
    },
    [addOrUpdateMapPin, associations.length, currentUser, requireAuth, showToast, syncRecordToFirestore]
  );

  const submitTravelOffer = useCallback(
    async (params: {
      requestId: string;
      agencyId: string;
      quotedPriceKaram: number;
      servicesSummary: string;
      itineraryNotes?: string;
      inclusions?: string;
    }): Promise<TravelOffer | null> => {
      if (!requireAuth('reply with a Travel Agency offer')) return null;
      const fb = firebaseUserRef.current!;
      const req = travelRequestsRef.current.find((r) => r.id === params.requestId);
      if (!req || req.status !== 'Open') {
        showToast('This travel request is no longer open for offers.', 'error');
        return null;
      }
      const agency = associations.find((a) => a.id === params.agencyId && a.entityCategory === 'Travel Agency');
      if (!agency) {
        showToast('Register or select a valid Travel Agency Association first.', 'error');
        return null;
      }
      if (agency.leaderUid !== fb.uid && agency.creatorUid !== fb.uid && !agency.memberUids.includes(fb.uid) && !isAdminRef.current) {
        showToast('You can only submit offers on behalf of a Travel Agency Association you belong to.', 'error');
        return null;
      }
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const nowIso = new Date().toISOString();
      const offer: TravelOffer = {
        id: `tofr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        requestId: req.id,
        requesterUid: req.requesterUid,
        requesterUin: req.requesterUin,
        requesterName: req.requesterName,
        agencyId: agency.id,
        agencyName: agency.name,
        agencyBin: getAssociationBin(agency),
        agencyOwnerUid: fb.uid,
        agencyOwnerUin: actor.uin,
        agencyOwnerName: actor.displayName,
        quotedPriceKaram: Math.max(0, Number(params.quotedPriceKaram || 0)),
        servicesSummary: params.servicesSummary.trim().slice(0, 2500),
        itineraryNotes: params.itineraryNotes?.trim().slice(0, 2000) || undefined,
        inclusions: params.inclusions?.trim().slice(0, 1000) || undefined,
        contactPhone: agency.travelAgencyInfo?.contactPhone || actor.publicContact || '',
        contactEmail: agency.travelAgencyInfo?.contactEmail || actor.email || '',
        officeAddress: agency.travelAgencyInfo?.officeAddress || `${agency.district}, ${agency.city}, ${agency.country}`,
        websiteOrLink: agency.travelAgencyInfo?.websiteOrLink || undefined,
        status: 'Pending',
        createdAt: nowIso,
        updatedAt: nowIso,
        isMock: false,
      };
      try {
        await setDoc(doc(db, 'travel_offers', offer.id), stripUndefinedDeep(offer));
        _setTravelOffers((prev) => [offer, ...prev.filter((o) => o.id !== offer.id)]);
        notifyTaggedUsers(
          [req.requesterUid],
          `New Travel Offer from ${agency.name}`,
          `${agency.name} replied to your trip to ${req.destination} (${offer.quotedPriceKaram} Karam).`
        );
        showToast(`Offer sent to ${req.requesterName} from ${agency.name}.`, 'success');
        return offer;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to submit travel offer.', 'error');
        return null;
      }
    },
    [associations, currentUser, notifyTaggedUsers, requireAuth, showToast]
  );

  const acceptTravelOffer = useCallback(
    async (requestId: string, offerId: string): Promise<boolean> => {
      if (!requireAuth('accept a travel agency offer')) return false;
      const fb = firebaseUserRef.current!;
      const req = travelRequestsRef.current.find((r) => r.id === requestId);
      const offer = travelOffersRef.current.find((o) => o.id === offerId && o.requestId === requestId);
      if (!req || !offer) return false;
      if (req.requesterUid !== fb.uid && !isAdminRef.current) {
        showToast('Only the travel requester can approve an offer.', 'error');
        return false;
      }
      const nowIso = new Date().toISOString();
      const otherPending = travelOffersRef.current.filter(
        (o) => o.requestId === requestId && o.id !== offerId && o.status === 'Pending'
      );
      try {
        await Promise.all([
          updateDoc(doc(db, 'travel_requests', requestId), {
            status: 'Approved',
            acceptedOfferId: offer.id,
            acceptedAgencyId: offer.agencyId,
            acceptedAgencyName: offer.agencyName,
            acceptedAgencyOwnerUid: offer.agencyOwnerUid,
            acceptedAgencyOwnerUin: offer.agencyOwnerUin,
            updatedAt: nowIso,
          }),
          updateDoc(doc(db, 'travel_offers', offer.id), {
            status: 'Approved',
            updatedAt: nowIso,
          }),
          ...otherPending.map((o) =>
            updateDoc(doc(db, 'travel_offers', o.id), { status: 'Declined', updatedAt: nowIso }).catch(() => {})
          ),
        ]);
        _setTravelRequests((prev) =>
          prev.map((r) =>
            r.id === requestId
              ? {
                  ...r,
                  status: 'Approved',
                  acceptedOfferId: offer.id,
                  acceptedAgencyId: offer.agencyId,
                  acceptedAgencyName: offer.agencyName,
                  acceptedAgencyOwnerUid: offer.agencyOwnerUid,
                  acceptedAgencyOwnerUin: offer.agencyOwnerUin,
                  updatedAt: nowIso,
                }
              : r
          )
        );
        _setTravelOffers((prev) =>
          prev.map((o) => {
            if (o.id === offer.id) return { ...o, status: 'Approved', updatedAt: nowIso };
            if (o.requestId === requestId && o.status === 'Pending') return { ...o, status: 'Declined', updatedAt: nowIso };
            return o;
          })
        );
        notifyTaggedUsers(
          [offer.agencyOwnerUid],
          `Offer Approved for ${req.destination}!`,
          `${req.requesterName} accepted ${offer.agencyName}'s offer. Full contact info is now shared.`
        );
        showToast(`Approved "${offer.agencyName}"! Their contact info is now unlocked.`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to approve travel offer.', 'error');
        return false;
      }
    },
    [notifyTaggedUsers, requireAuth, showToast]
  );

  const declineTravelOffer = useCallback(
    async (offerId: string): Promise<boolean> => {
      if (!requireAuth('decline a travel offer')) return false;
      const fb = firebaseUserRef.current!;
      const offer = travelOffersRef.current.find((o) => o.id === offerId);
      if (!offer || (offer.requesterUid !== fb.uid && !isAdminRef.current)) return false;
      const nowIso = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'travel_offers', offerId), { status: 'Declined', updatedAt: nowIso });
        _setTravelOffers((prev) =>
          prev.map((o) => (o.id === offerId ? { ...o, status: 'Declined', updatedAt: nowIso } : o))
        );
        showToast('Offer declined.', 'info');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to decline offer.', 'error');
        return false;
      }
    },
    [requireAuth, showToast]
  );

  const withdrawTravelOffer = useCallback(
    async (offerId: string): Promise<boolean> => {
      if (!requireAuth('withdraw a travel offer')) return false;
      const fb = firebaseUserRef.current!;
      const offer = travelOffersRef.current.find((o) => o.id === offerId);
      if (!offer || (offer.agencyOwnerUid !== fb.uid && !isAdminRef.current)) return false;
      const nowIso = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'travel_offers', offerId), { status: 'Withdrawn', updatedAt: nowIso });
        _setTravelOffers((prev) =>
          prev.map((o) => (o.id === offerId ? { ...o, status: 'Withdrawn', updatedAt: nowIso } : o))
        );
        showToast('Offer withdrawn.', 'info');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to withdraw offer.', 'error');
        return false;
      }
    },
    [requireAuth, showToast]
  );

  const submitTravelRecognition = useCallback(
    async (requestId: string, sentiment: 'good' | 'bad', comment: string): Promise<boolean> => {
      if (!requireAuth('submit post-trip service recognition')) return false;
      const fb = firebaseUserRef.current!;
      const req = travelRequestsRef.current.find((r) => r.id === requestId);
      if (!req || req.status !== 'Approved' || !req.acceptedAgencyOwnerUid) {
        showToast('Only an approved trip can receive post-trip recognition.', 'error');
        return false;
      }
      if (req.requesterUid !== fb.uid && !isAdminRef.current) {
        showToast('Only the traveler who booked the trip can record recognition.', 'error');
        return false;
      }
      const endDate = new Date(`${req.periodEnd}T00:00:00`);
      if (new Date() < endDate) {
        showToast(`Recognition unlocks after the travel period ends (${req.periodEnd}).`, 'error');
        return false;
      }
      const cleanComment = comment.trim().slice(0, 1500);
      if (!cleanComment) {
        showToast('Please explain your Good or Bad recognition report.', 'error');
        return false;
      }
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const agencyOwner = usersRef.current.find((u) => u.uid === req.acceptedAgencyOwnerUid);
      const nowIso = new Date().toISOString();
      const rec: RecognitionRecord = {
        id: `rec-trv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        fromUid: fb.uid,
        fromUin: actor.uin,
        fromName: actor.displayName,
        toUid: req.acceptedAgencyOwnerUid,
        toUin: req.acceptedAgencyOwnerUin || agencyOwner?.uin || 'USER',
        toName: req.acceptedAgencyName || agencyOwner?.displayName || 'Travel Agency',
        sentiment,
        appreciationScore: sentiment === 'good' ? 9 : 2,
        availabilityScore: sentiment === 'good' ? 9 : 3,
        workHours: 1,
        karamGenerated: 0,
        serviceWords: 'Global Travel Fulfillment',
        serviceIndustry: 'Travel',
        serviceAction: 'Fulfillment',
        areaScope: 'Global',
        confirmationStatus: 'Authenticated',
        noConfirmationNeeded: true,
        comment: `[Travel ${req.periodStart} → ${req.periodEnd} | ${req.destination} | ${req.acceptedAgencyName}] ${sentiment.toUpperCase()} recognition: ${cleanComment}`,
        createdAt: nowIso,
        isMock: false,
      };
      try {
        await updateDoc(doc(db, 'travel_requests', requestId), {
          status: 'Completed',
          recognitionId: rec.id,
          recognitionSentiment: sentiment,
          recognitionComment: cleanComment,
          recognitionSubmittedAt: nowIso,
          updatedAt: nowIso,
        });
        _setRecognitions((prev) => [rec, ...prev]);
        await syncRecordToFirestore('recognition_record', rec.id, rec.serviceWords || req.destination, rec, false, fb.uid);
        _setTravelRequests((prev) =>
          prev.map((r) =>
            r.id === requestId
              ? {
                  ...r,
                  status: 'Completed',
                  recognitionId: rec.id,
                  recognitionSentiment: sentiment,
                  recognitionComment: cleanComment,
                  recognitionSubmittedAt: nowIso,
                  updatedAt: nowIso,
                }
              : r
          )
        );
        notifyTaggedUsers(
          [req.acceptedAgencyOwnerUid],
          `${sentiment === 'good' ? 'Good' : 'Bad'} Travel Recognition Received`,
          `${actor.displayName} submitted ${sentiment} recognition for ${req.acceptedAgencyName} (${req.destination}).`
        );
        showToast(`Recorded ${sentiment} recognition for ${req.acceptedAgencyName}.`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to submit recognition.', 'error');
        return false;
      }
    },
    [currentUser, notifyTaggedUsers, requireAuth, showToast, syncRecordToFirestore]
  );

  // -------------------------------------------------------------------------
  // 25. Person Location Locator & Director
  // -------------------------------------------------------------------------

  const savePersonLocation = useCallback(
    async (params: {
      lat: number;
      lng: number;
      accuracyMeters?: number;
      visibility: PersonLocationVisibility;
      targetViewerUid?: string;
      basicBio: string;
      lookingFor: string;
      inReturnFor: string;
    }): Promise<PersonLocation | null> => {
      if (!requireAuth('share your live GPS location on the map')) return null;
      const fb = firebaseUserRef.current!;
      const actor = usersRef.current.find((u) => u.uid === fb.uid) || currentUser;
      const existing = personLocationsRef.current.find((l) => l.uid === fb.uid);
      const nowIso = new Date().toISOString();
      const targetUser =
        params.visibility === 'Individual' && params.targetViewerUid
          ? usersRef.current.find((u) => u.uid === params.targetViewerUid)
          : undefined;
      const payload: PersonLocation = {
        uid: fb.uid,
        uin: actor.uin,
        displayName: actor.displayName,
        avatarUrl: actor.avatarUrl || undefined,
        roles: Array.isArray(actor.roles) ? actor.roles.slice(0, 12) : undefined,
        isVerified: Boolean(actor.isVerified),
        basicBio: (params.basicBio || actor.bio || actor.serviceProfile || '').trim().slice(0, 500),
        lookingFor: params.lookingFor.trim().slice(0, 500),
        inReturnFor: params.inReturnFor.trim().slice(0, 500),
        visibility: params.visibility,
        targetViewerUid: targetUser?.uid || undefined,
        targetViewerUin: targetUser?.uin || undefined,
        targetViewerName: targetUser?.displayName || undefined,
        country: actor.country || 'Saudi Arabia',
        city: actor.city || 'Jeddah',
        district: actor.district || 'Central',
        lat: Number(Number(params.lat).toFixed(6)),
        lng: Number(Number(params.lng).toFixed(6)),
        accuracyMeters:
          typeof params.accuracyMeters === 'number' && Number.isFinite(params.accuracyMeters)
            ? Math.max(0, Math.round(params.accuracyMeters))
            : undefined,
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
        isMock: false,
      };
      try {
        await setDoc(doc(db, 'person_locations', fb.uid), stripUndefinedDeep(payload));
        _setPersonLocations((prev) => [payload, ...prev.filter((l) => l.uid !== fb.uid)]);
        if (targetUser && targetUser.uid !== fb.uid) {
          notifyTaggedUsers(
            [targetUser.uid],
            `${actor.displayName} shared their live location with you`,
            `Looking for: ${payload.lookingFor || 'Open to connect'} — open the Front Map to view profile or get directions.`
          );
        }
        showToast(
          `Your location is now live (${payload.visibility}${targetUser ? ` → ${targetUser.displayName}` : ''}).`,
          'success'
        );
        return payload;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to save your location.', 'error');
        return null;
      }
    },
    [currentUser, notifyTaggedUsers, requireAuth, showToast]
  );

  const removePersonLocation = useCallback(async (): Promise<boolean> => {
    if (!requireAuth('remove your shared location')) return false;
    const fb = firebaseUserRef.current!;
    try {
      await deleteDoc(doc(db, 'person_locations', fb.uid));
      _setPersonLocations((prev) => prev.filter((l) => l.uid !== fb.uid));
      showToast('Your location pin has been removed from the map.', 'info');
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove your location.', 'error');
      return false;
    }
  }, [requireAuth, showToast]);

  return (
    <AkrmnaContext.Provider
      value={{
        theme,
        setTheme,
        activeSection,
        setActiveSection,
        activeGuideTab,
        setActiveGuideTab,
        openGuideTab,
        guideConfig,
        updateSectionGuideAdmin,
        globalSearch,
        setGlobalSearch,
        authReady,
        firebaseUser,
        currentUser,
        isSignedIn,
        hasLivePicture: isSignedIn && Array.isArray(currentUser.pictureHistory) && currentUser.pictureHistory.length > 0,
        isAdminUser,
        authPromptReason,
        livePicturePromptOpen,
        openLivePicturePrompt,
        closeLivePicturePrompt,
        openAuthPrompt,
        closeAuthPrompt,
        requireAuth,
        signInWithGoogle,
        logoutUser,
        updateCurrentUser,
        saveLiveVerificationPhoto,
        users,
        setUsers,
        profileModalUid,
        openProfileModal: setProfileModalUid,
        emergencyOpen,
        setEmergencyOpen,
        activeSosPinId,
        sosLocating,
        sosFocusCoords,
        setSosFocusCoords,
        triggerEmergencySos,
        updateActiveSosDetails,
        getEmergencyResponderEligibility,
        respondToEmergencyPin,
        toast,
        showToast,
        mapPins,
        setMapPins,
        addOrUpdateMapPin,
        newsPosts,
        setNewsPosts,
        newsFocusId,
        setNewsFocusId,
        openNewsById,
        notifyTaggedUsers,
        schedule,
        setSchedule,
        scheduleMeta,
        setScheduleMeta,
        resetScheduleToDefault,
        scheduleVersionCount,
        setScheduleVersionCount,
        scheduleSubTab,
        setScheduleSubTab,
        selectedRoomId,
        setSelectedRoomId,
        openRoomById,
        rooms,
        setRooms,
        peaceRecords,
        setPeaceRecords,
        peaceCandidates,
        setPeaceCandidates,
        peaceForces,
        setPeaceForces,
        peaceTasks,
        setPeaceTasks,
        peaceFocusTarget,
        setPeaceFocusTarget,
        openPeaceSection,
        interestPosts,
        setInterestPosts,
        interestResponses,
        setInterestResponses,
        educationLessons,
        setEducationLessons,
        aiFunctions,
        setAiFunctions,
        physicalProducts,
        setPhysicalProducts,
        engineeringOrders,
        setEngineeringOrders,
        placeEngineeringOrder,
        markEngineeringOrderDelivered,
        confirmEngineeringFulfillment,
        aolDevices,
        setAolDevices,
        aolWorkflows,
        setAolWorkflows,
        healthGuides,
        setHealthGuides,
        doctorProfiles,
        setDoctorProfiles,
        associations,
        setAssociations,
        marketplaceListings,
        setMarketplaceListings,
        logisticsProviders,
        setLogisticsProviders,
        deliveryOrders,
        setDeliveryOrders,
        ledger,
        setLedger,
        savedBatches,
        setSavedBatches,
        recognitions,
        setRecognitions,
        reports,
        submitReport,
        setReports,
        adminConfig,
        setAdminConfig,
        p2pOrders,
        setP2pOrders,
        createP2POrder,
        respondToP2PDeal,
        attachP2PInvoice,
        confirmP2PRelease,
        reportP2PFraud,
        adminSettleP2PDispute,
        payKaram,
        creditKaramReward,
        logActiveWorkHours,
        completeActiveWorkAndTagBeneficiaries,
        unverifiedKaram,
        verifiedUnclaimedKaram,
        voteServiceRecognition,
        tagVerifierLater,
        claimVerifiedKaram,
        reconcilePendingKaram,
        adminApproveDoctor,
        adminGraduateTrialCredit,
        adminDeleteAllMockData,
        adminAddMockData,
        syncRecordToFirestore,
        deleteRecordFromFirestore,
        bookmarks,
        isBookmarked,
        toggleBookmark,
        sharePost,
        focusedShareItem,
        setFocusedShareItem,
        clearFocusedShareItem,
        announcements,
        setAnnouncements,
        decisionEntries,
        setDecisionEntries,
        previousVersionBackup,
        saveAndReplacePreviousBackup,
        restoreFromPreviousBackup,
        payPlatforms,
        payProducts,
        paySubscriptionPlans,
        paySubscriptions,
        payTransactions,
        payLinks,
        printedKaramVouchers,
        createPayLink,
        deletePayLink,
        createCommunityPayLink,
        moderateCommunityPayLink,
        registerPayPlatform,
        updatePayPlatformCommunitySettings,
        blockCommunityUinOnPid,
        unblockCommunityUinOnPid,
        authorizePidReceiver,
        removePidReceiver,
        upsertPayProduct,
        executePidCheckout,
        createSubscriptionPlan,
        updateSubscriptionPlanPrice,
        subscribeToPlan,
        renewSubscriptionCycle,
        cancelSubscription,
        submitCommunityServiceDelivery,
        confirmCommunityServiceDelivery,
        requestCommunityRefundExamination,
        resolveCommunityRefundExamination,
        issuePrintedKaram,
        redeemPrintedKaram,
        qaEntries,
        qaProjects,
        qaSubjects,
        qaSubjectApplications,
        qaSubjectContacts,
        qaResults,
        qaTestimonies,
        qaReviews,
        qaRevisions,
        qaAuditLogs,
        qaPermissions,
        qaCompletions,
        currentUserQaRoles,
        qaFocusEntryId,
        setQaFocusEntryId,
        openQaEntryById,
        saveQaResearchEntry,
        deleteQaResearchEntry,
        submitQaEntryForReview,
        reviewQaEntry,
        runQaAiAssist,
        runQaPatentCheck,
        saveQaEntryPatentInfo,
        claimQaEntryPatent,
        createQaTestingProject,
        configureQaExamSubjectReward,
        applyAsQaTestSubject,
        reviewQaSubjectApplication,
        withdrawQaSubjectApplication,
        addQaPreRegisteredSubject,
        lockQaPreRegistration,
        recordQaSubjectOutcome,
        saveQaTestResult,
        submitQaTestimony,
        assignQaRoles,
        completeQaResearchStudy,
        qaKaramConfig,
        qaContributions,
        qaInventions,
        qaLicenses,
        qaRoyaltyPayouts,
        qaCertificates,
        qaCertificateModalNumber,
        openQaCertificateModal,
        closeQaCertificateModal,
        updateQaKaramConfig,
        submitQaContribution,
        evaluateQaContribution,
        submitQaInvention,
        verifyQaInventionStatus,
        createQaLicenseAgreement,
        authorizeQaLicenseAgreement,
        recordQaLicenseRevenueAndPayout,
        issueQaCertificate,
        revokeQaCertificate,
        privateMessages,
        mutedChatUids,
        privateChatOpen,
        activePrivateChatUid,
        unreadPrivateCount,
        openPrivateChat,
        closePrivateChat,
        sendPrivateMessage,
        markPrivateThreadRead,
        toggleMuteChatUser,
        travelRequests,
        travelOffers,
        createTravelRequest,
        cancelTravelRequest,
        registerTravelAgencyAssociation,
        submitTravelOffer,
        acceptTravelOffer,
        declineTravelOffer,
        withdrawTravelOffer,
        submitTravelRecognition,
        personLocations,
        savePersonLocation,
        removePersonLocation,
      }}
    >
      {children}
    </AkrmnaContext.Provider>
  );
};

export function useAkrmna() {
  const ctx = useContext(AkrmnaContext);
  if (!ctx) throw new Error('useAkrmna must be used within AkrmnaProvider');
  return ctx;
}
