import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testFirestoreConnection } from '../lib/firebase';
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
  AdminConfig,
  AdminReport,
  AIFunctionItem,
  AkrmnaUser,
  AOLDevice,
  AOLWorkflowRun,
  AreaScope,
  Association,
  DaySchedule,
  DeliveryOrder,
  DoctorProfile,
  EducationLesson,
  EmergencyResponseLogEntry,
  EngineeringOrder,
  EngineeringOrderMode,
  GroupRoom,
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
  PhysicalEngineeringProduct,
  PlatformTheme,
  RecognitionRecord,
  SavedBatchPayment,
  ScheduleMeta,
  UserResumeData,
} from '../types/akrmna';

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
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  currentUser: AkrmnaUser;
  isSignedIn: boolean;
  isAdminUser: boolean;
  authPromptReason: string | null;
  openAuthPrompt: (reason?: string) => void;
  closeAuthPrompt: () => void;
  requireAuth: (actionLabel?: string) => boolean;
  signInWithGoogle: () => Promise<void>;
  logoutUser: () => Promise<void>;
  updateCurrentUser: (patch: Partial<AkrmnaUser>) => Promise<void>;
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
  adminDeleteAllMockData: () => Promise<void>;
  adminAddMockData: () => Promise<void>;
  syncRecordToFirestore: (domain: string, id: string, title: string, payload: unknown, isMock?: boolean, ownerUid?: string) => Promise<void>;
  deleteRecordFromFirestore: (collectionName: 'platform_records' | 'map_pins' | 'reports', id: string) => Promise<void>;
}

const AkrmnaContext = createContext<AkrmnaContextValue | null>(null);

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
  const newsPostsRef = useRef<NewsPost[]>(newsPosts);
  const physicalProductsRef = useRef<PhysicalEngineeringProduct[]>(physicalProducts);
  const engineeringOrdersRef = useRef<EngineeringOrder[]>(engineeringOrders);
  firebaseUserRef.current = firebaseUser;
  usersRef.current = users;
  adminConfigRef.current = adminConfig;
  peaceForcesRef.current = peaceForces;
  newsPostsRef.current = newsPosts;
  physicalProductsRef.current = physicalProducts;
  engineeringOrdersRef.current = engineeringOrders;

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
    },
    [showToast]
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

  // Load public pins, public exchange/basket config, public members, and platform records on mount (available to Guests in view-only mode)
  useEffect(() => {
    const loadPublicData = async () => {
      try {
        const [configSnap, pinsSnap, usersSnap, recordsSnap] = await Promise.all([
          getDoc(doc(db, 'platform_config', 'exchange')).catch(() => null),
          getDocs(query(collection(db, 'map_pins'), limit(200))).catch(() => null),
          getDocs(query(collection(db, 'users_public'), where('isBlocked', '==', false), limit(100))).catch(() => null),
          getDocs(query(collection(db, 'platform_records'), limit(500))).catch(() => null),
        ]);

        const wasDisabledLocally = isMockDataDisabledLocally();
        let remoteMockDisabled = wasDisabledLocally;

        if (configSnap && configSnap.exists()) {
          const payload = configSnap.data()?.payload as Partial<AdminConfig> | undefined;
          if (payload) {
            if (typeof payload.mockDataDisabled === 'boolean') {
              remoteMockDisabled = payload.mockDataDisabled;
              try {
                if (payload.mockDataDisabled) {
                  localStorage.setItem(MOCK_DISABLED_STORAGE_KEY, 'true');
                } else {
                  localStorage.removeItem(MOCK_DISABLED_STORAGE_KEY);
                }
              } catch {
                // ignore storage errors
              }
            }
            _setAdminConfig((prev) => ({
              ...prev,
              ...payload,
              mockDataDisabled: remoteMockDisabled,
              delegates: remoteMockDisabled
                ? (prev.delegates || []).filter((d) => !d.isMock && d.uid !== 'user-2')
                : prev.delegates,
              basketCategories:
                Array.isArray(payload.basketCategories) && payload.basketCategories.length === 22
                  ? payload.basketCategories.map((c, idx) => ({
                      ...c,
                      name: ECONOMIC_CATEGORIES_22[idx]?.name || c.name,
                    }))
                  : prev.basketCategories,
            }));
          }
        }

        if (remoteMockDisabled) {
          _setUsers((prev) => prev.filter((u) => !u.isMock && u.uid !== 'admin-1' && u.uid !== 'user-2'));
          _setMapPins((prev) => prev.filter((p) => !p.isMock));
          _setNewsPosts((prev) => prev.filter((n) => !n.isMock));
          _setRooms((prev) => prev.filter((r) => !r.isMock));
          _setPeaceRecords((prev) => prev.filter((p) => !p.isMock));
          _setPeaceCandidates((prev) => prev.filter((c) => !c.isMock && c.uid !== 'admin-1' && c.uid !== 'user-2'));
          _setPeaceForces((prev) => prev.filter((f) => !f.isMock));
          _setPeaceTasks((prev) => prev.filter((t) => !t.isMock));
          _setInterestPosts((prev) => prev.filter((i) => !i.isMock));
          _setInterestResponses((prev) => prev.filter((ir) => !ir.isMock));
          _setEducationLessons((prev) => prev.filter((e) => !e.isMock));
          _setAiFunctions((prev) => prev.filter((f) => !f.isMock));
          _setPhysicalProducts((prev) => prev.filter((p) => !p.isMock));
          _setEngineeringOrders((prev) => prev.filter((o) => !o.isMock));
          _setAolDevices((prev) => prev.filter((d) => !d.isMock));
          _setAolWorkflows((prev) => prev.filter((w) => !w.isMock));
          _setHealthGuides((prev) => prev.filter((h) => !h.isMock));
          _setDoctorProfiles((prev) => prev.filter((d) => !d.isMock));
          _setAssociations((prev) => prev.filter((a) => !a.isMock));
          _setMarketplaceListings((prev) => prev.filter((m) => !m.isMock));
          _setLogisticsProviders((prev) => prev.filter((l) => !l.isMock));
          _setDeliveryOrders((prev) => prev.filter((o) => !o.isMock));
          _setLedger((prev) => prev.filter((t) => !t.isMock));
          _setSavedBatches((prev) => prev.filter((b) => !b.isMock && b.id !== 'batch-1'));
          _setRecognitions((prev) => prev.filter((r) => !r.isMock && r.id !== 'rec-1'));
          _setP2pOrders((prev) => prev.filter((o) => !o.isMock));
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
        }

        if (recordsSnap && !recordsSnap.empty) {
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

          recordsSnap.docs.forEach((d) => {
            const rec = d.data() as { domain?: string; isMock?: boolean; payload?: unknown };
            if (!rec?.payload || (remoteMockDisabled && rec.isMock)) return;
            if (rec.domain === 'news_post') newsLoaded.push(rec.payload as NewsPost);
            else if (rec.domain === 'group_room') roomsLoaded.push(rec.payload as GroupRoom);
            else if (rec.domain === 'peace_record') peaceLoaded.push(rec.payload as PeaceRecord);
            else if (rec.domain === 'peace_candidate') peaceCandLoaded.push(rec.payload as PeaceCandidate);
            else if (rec.domain === 'peace_force') forcesLoaded.push(rec.payload as PeaceForceMember);
            else if (rec.domain === 'peace_task') tasksLoaded.push(rec.payload as PeaceForceTask);
            else if (rec.domain === 'health_guide') healthLoaded.push(rec.payload as HealthGuide);
            else if (rec.domain === 'doctor_profile') doctorsLoaded.push(rec.payload as DoctorProfile);
            else if (rec.domain === 'association') assocLoaded.push(rec.payload as Association);
            else if (rec.domain === 'marketplace_listing') mktLoaded.push(rec.payload as MarketplaceListing);
            else if (rec.domain === 'p2p_exchange') p2pLoaded.push(rec.payload as P2PExchangeOrder);
            else if (rec.domain === 'education_lesson') eduLoaded.push(rec.payload as EducationLesson);
            else if (rec.domain === 'ai_function') aiLoaded.push(rec.payload as AIFunctionItem);
            else if (rec.domain === 'physical_product') physLoaded.push(rec.payload as PhysicalEngineeringProduct);
            else if (rec.domain === 'engineering_order') engOrdersLoaded.push(rec.payload as EngineeringOrder);
            else if (rec.domain === 'aol_device') aolDevicesLoaded.push(rec.payload as AOLDevice);
            else if (rec.domain === 'aol_workflow') aolWorkflowsLoaded.push(rec.payload as AOLWorkflowRun);
            else if (rec.domain === 'recognition_record') recLoaded.push(rec.payload as RecognitionRecord);
            else if (rec.domain === 'interest_post') intPostsLoaded.push(rec.payload as InterestPost);
            else if (rec.domain === 'interest_response') intRespLoaded.push(rec.payload as InterestResponse);
            else if (rec.domain === 'logistics_provider') logProvLoaded.push(rec.payload as LogisticsProvider);
            else if (rec.domain === 'delivery_order') delivLoaded.push(rec.payload as DeliveryOrder);
            else if (rec.domain === 'saved_batch') batchesLoaded.push(rec.payload as SavedBatchPayment);
          });

          const mergeLoaded = <T extends { id: string }>(
            setter: React.Dispatch<React.SetStateAction<T[]>>,
            loaded: T[]
          ) => {
            if (loaded.length === 0) return;
            setter((prev) => {
              const ids = new Set(loaded.map((x) => x.id));
              return [...loaded, ...prev.filter((x) => !ids.has(x.id))];
            });
          };

          mergeLoaded(_setNewsPosts, newsLoaded);
          mergeLoaded(_setRooms, roomsLoaded);
          mergeLoaded(_setPeaceRecords, peaceLoaded);
          if (peaceCandLoaded.length > 0) {
            _setPeaceCandidates((prev) => {
              const keys = new Set(peaceCandLoaded.map((c) => `${c.uid}::${c.level}::${c.familyGroup || ''}`));
              return [...peaceCandLoaded, ...prev.filter((c) => !keys.has(`${c.uid}::${c.level}::${c.familyGroup || ''}`))];
            });
          }
          mergeLoaded(_setPeaceForces, forcesLoaded);
          mergeLoaded(_setPeaceTasks, tasksLoaded);
          mergeLoaded(_setHealthGuides, healthLoaded);
          mergeLoaded(_setDoctorProfiles, doctorsLoaded);
          mergeLoaded(_setAssociations, assocLoaded);
          mergeLoaded(_setMarketplaceListings, mktLoaded);
          mergeLoaded(_setP2pOrders, p2pLoaded);
          mergeLoaded(_setEducationLessons, eduLoaded);
          mergeLoaded(_setAiFunctions, aiLoaded);
          mergeLoaded(_setPhysicalProducts, physLoaded);
          mergeLoaded(_setEngineeringOrders, engOrdersLoaded);
          mergeLoaded(_setAolDevices, aolDevicesLoaded);
          mergeLoaded(_setAolWorkflows, aolWorkflowsLoaded);
          mergeLoaded(_setRecognitions, recLoaded);
          mergeLoaded(_setInterestPosts, intPostsLoaded);
          mergeLoaded(_setInterestResponses, intRespLoaded);
          mergeLoaded(_setLogisticsProviders, logProvLoaded);
          mergeLoaded(_setDeliveryOrders, delivLoaded);
          mergeLoaded(_setSavedBatches, batchesLoaded);
        }

        if (pinsSnap && !pinsSnap.empty) {
          const loadedPins = pinsSnap.docs
            .map((d) => d.data() as MapPin)
            .filter((p) => !(remoteMockDisabled && p.isMock));
          if (loadedPins.length > 0) {
            _setMapPins((prev) => {
              const ids = new Set(loadedPins.map((p) => p.id));
              return [...loadedPins, ...prev.filter((p) => !ids.has(p.id) && !(remoteMockDisabled && p.isMock))];
            });
          }
        }

        if (usersSnap && !usersSnap.empty) {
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
            .filter((u) => !(remoteMockDisabled && (u.isMock || u.uid === 'admin-1' || u.uid === 'user-2')));
          if (loadedUsers.length > 0) {
            _setUsers((prev) => {
              const combined = [...loadedUsers, ...prev];
              const seenUids = new Set<string>();
              const deduped = combined.filter((u) => {
                if (remoteMockDisabled && (u.isMock || u.uid === 'admin-1' || u.uid === 'user-2')) return false;
                if (seenUids.has(u.uid)) return false;
                seenUids.add(u.uid);
                return true;
              });
              const hasRealUin1 = deduped.some((u) => !u.isMock && u.uin === 'UIN-1');
              return hasRealUin1 ? deduped.filter((u) => u.uid !== 'admin-1') : deduped;
            });
          }
        }
      } catch {
        // Non-fatal during initial public boot
      }
    };
    void loadPublicData();
  }, []);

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

        if (pubSnap.exists() && privSnap.exists()) {
          const pub = pubSnap.data() as Partial<AkrmnaUser>;
          const priv = privSnap.data() as Partial<AkrmnaUser>;
          const hydrated: AkrmnaUser = {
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
            hydrated,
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
          const newProfile: AkrmnaUser = {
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
            balanceKaram: 100,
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
                body: 'Welcome to Akrmna — Raise Potential. Your UIN is active across all bank, governance, and mastery rooms.',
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
            uin: newProfile.uin,
            displayName: newProfile.displayName,
            avatarUrl: newProfile.avatarUrl,
            country: newProfile.country,
            city: newProfile.city,
            district: newProfile.district,
            nationality: newProfile.nationality,
            familyGroup: newProfile.familyGroup,
            bio: newProfile.bio,
            serviceProfile: newProfile.serviceProfile,
            resumeSummary: newProfile.resumeSummary,
            publicContact: newProfile.publicContact,
            socialLinks: newProfile.socialLinks,
            roles: newProfile.roles,
            isEmergencyRespondent: false,
            isVerified: isFounder,
            isBlocked: false,
            isMock: false,
            masteryScore: 0,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
          await setDoc(privRef, {
            uid,
            uin: newProfile.uin,
            email: newProfile.email.slice(0, 200),
            balanceKaram: newProfile.balanceKaram,
            monthlyIncomeKaram: newProfile.monthlyIncomeKaram,
            monthlyObligationsKaram: 0,
            inactivityDaysThreshold: 365,
            wealthSuccessors: [],
            pictureHistoryCount: 0,
            pictureHistory: [],
            savedHealthGuideIds: [],
            enrolledCourseIds: [],
            earnedCertificates: [],
            notifications: newProfile.notifications,
            masteryHours: newProfile.masteryHours,
            leadershipHours: newProfile.leadershipHours,
            updatedAt: nowIso,
          });

          _setUsers((prev) => [
            newProfile,
            ...prev.filter((u) => u.uid !== uid && !(isFounder && u.uid === 'admin-1')),
          ]);
          _setCurrentUid(uid);
        }

        // Load user's own ledger (or full admin data if primary admin)
        if (isFounder) {
          const [privConfigSnap, reportsSnap, ledgerSnap] = await Promise.all([
            getDoc(doc(db, 'platform_config', 'admin_private')).catch(() => null),
            getDocs(query(collection(db, 'reports'), limit(100))).catch(() => null),
            getDocs(query(collection(db, 'ledger'), limit(200))).catch(() => null),
          ]);
          if (privConfigSnap && privConfigSnap.exists()) {
            const p = privConfigSnap.data()?.payload as Partial<AdminConfig> | undefined;
            if (p) {
              _setAdminConfig((prev) => ({ ...prev, ...p }));
            }
          }
          if (reportsSnap && !reportsSnap.empty) {
            const loadedReports = reportsSnap.docs.map((d) => d.data() as AdminReport);
            _setReports((prev) => {
              const ids = new Set(loadedReports.map((r) => r.id));
              return [...loadedReports, ...prev.filter((r) => !ids.has(r.id))];
            });
          }
          if (ledgerSnap && !ledgerSnap.empty) {
            const loadedLedger = ledgerSnap.docs.map((d) => d.data() as LedgerTransaction);
            _setLedger((prev) => {
              const ids = new Set(loadedLedger.map((t) => t.id));
              return [...loadedLedger, ...prev.filter((t) => !ids.has(t.id))];
            });
          }
        } else {
          const myLedgerSnap = await getDocs(
            query(collection(db, 'ledger'), where('fromUid', '==', uid), limit(100))
          ).catch(() => null);
          if (myLedgerSnap && !myLedgerSnap.empty) {
            const loadedLedger = myLedgerSnap.docs.map((d) => d.data() as LedgerTransaction);
            _setLedger((prev) => {
              const ids = new Set(loadedLedger.map((t) => t.id));
              return [...loadedLedger, ...prev.filter((t) => !ids.has(t.id))];
            });
          }
        }

        // Reconcile any settled or completed P2P Karam Exchange credits/refunds for signed-in user
        const p2pSnap = await getDocs(
          query(collection(db, 'platform_records'), where('domain', '==', 'p2p_exchange'), limit(150))
        ).catch(() => null);
        if (p2pSnap && !p2pSnap.empty) {
          const loadedP2P = p2pSnap.docs
            .map((d) => d.data()?.payload as P2PExchangeOrder | undefined)
            .filter((x): x is P2PExchangeOrder => Boolean(x));
          if (loadedP2P.length > 0) {
            let balanceDelta = 0;
            const settledUpdates: P2PExchangeOrder[] = [];
            for (const ord of loadedP2P) {
              if (
                (ord.status === 'Completed' || ord.status === 'SettledReleaseBuyer') &&
                ord.buyerUid === uid &&
                !ord.buyerPrivCredited
              ) {
                balanceDelta += ord.karamAmount;
                settledUpdates.push({ ...ord, buyerPrivCredited: true });
              } else if (
                ord.status === 'SettledRefundSeller' &&
                ord.sellerUid === uid &&
                !ord.sellerPrivRefunded
              ) {
                balanceDelta += ord.karamAmount;
                settledUpdates.push({ ...ord, sellerPrivRefunded: true });
              }
            }
            const mergedP2P = loadedP2P.map((o) => settledUpdates.find((u) => u.id === o.id) || o);
            _setP2pOrders((prev) => {
              const ids = new Set(mergedP2P.map((x) => x.id));
              return [...mergedP2P, ...prev.filter((x) => !ids.has(x.id))];
            });
            if (balanceDelta > 0) {
              const curU = usersRef.current.find((u) => u.uid === uid);
              const nextBal = Number(((curU?.balanceKaram ?? 100) + balanceDelta).toFixed(2));
              _setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, balanceKaram: nextBal } : u)));
              await setDoc(
                doc(db, 'users_private', uid),
                {
                  uid,
                  uin: curU?.uin || (isFounder ? 'UIN-1' : 'UIN-2'),
                  email: (fbUser.email || curU?.email || '').slice(0, 200),
                  balanceKaram: nextBal,
                  updatedAt: new Date().toISOString(),
                },
                { merge: true }
              ).catch(() => {});
              await Promise.all(
                settledUpdates.map((u) =>
                  updateDoc(doc(db, 'platform_records', u.id), {
                    payload: u,
                    updatedAt: new Date().toISOString(),
                  }).catch(() => {})
                )
              );
            }
          }
        }

        // Reconcile any confirmed Engineering Fulfillment payouts for signed-in engineer
        const engSnap = await getDocs(
          query(collection(db, 'platform_records'), where('domain', '==', 'engineering_order'), limit(150))
        ).catch(() => null);
        if (engSnap && !engSnap.empty) {
          const loadedEng = engSnap.docs
            .map((d) => d.data()?.payload as EngineeringOrder | undefined)
            .filter((x): x is EngineeringOrder => Boolean(x));
          if (loadedEng.length > 0) {
            let engDelta = 0;
            const creditedUpdates: EngineeringOrder[] = [];
            for (const ord of loadedEng) {
              if (ord.status === 'FulfillmentConfirmed' && ord.engineerUid === uid && !ord.engineerPrivCredited) {
                engDelta += ord.priceKaram;
                creditedUpdates.push({ ...ord, engineerPrivCredited: true });
              }
            }
            const mergedEng = loadedEng.map((o) => creditedUpdates.find((u) => u.id === o.id) || o);
            _setEngineeringOrders((prev) => {
              const ids = new Set(mergedEng.map((x) => x.id));
              return [...mergedEng, ...prev.filter((x) => !ids.has(x.id))];
            });
            if (engDelta > 0) {
              const curU = usersRef.current.find((u) => u.uid === uid);
              const nextBal = Number(((curU?.balanceKaram ?? 100) + engDelta).toFixed(2));
              _setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, balanceKaram: nextBal } : u)));
              await setDoc(
                doc(db, 'users_private', uid),
                {
                  uid,
                  uin: curU?.uin || (isFounder ? 'UIN-1' : 'UIN-2'),
                  email: (fbUser.email || curU?.email || '').slice(0, 200),
                  balanceKaram: nextBal,
                  updatedAt: new Date().toISOString(),
                },
                { merge: true }
              ).catch(() => {});
              await Promise.all(
                creditedUpdates.map((u) =>
                  updateDoc(doc(db, 'platform_records', u.id), {
                    payload: u,
                    updatedAt: new Date().toISOString(),
                  }).catch(() => {})
                )
              );
            }
          }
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
      const nextUser: AkrmnaUser = { ...latest, ...patch };
      usersRef.current = usersRef.current.map((u) => (u.uid === fb.uid ? nextUser : u));
      _setUsers((prev) => prev.map((u) => (u.uid === fb.uid ? { ...u, ...patch } : u)));

      try {
        localStorage.setItem(`akrmna_user_cache_${fb.uid}`, JSON.stringify(nextUser));
      } catch {
        // ignore storage quota
      }

      try {
        const nowIso = new Date().toISOString();
        const isFounder = fb.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL;
        const safeUin = /^UIN-[0-9]+$/.test(nextUser.uin) ? nextUser.uin : isFounder ? 'UIN-1' : 'UIN-2';
        const allowedSelfRoles = ['member', 'doctor', 'developer', 'engineer', 'logistics', 'mentor', 'educator'];
        const safeRoles = isFounder
          ? Array.from(new Set(['admin', 'member', ...(nextUser.roles || [])])).slice(0, 10)
          : (nextUser.roles || ['member']).filter((r) => allowedSelfRoles.includes(r)).slice(0, 10);
        if (safeRoles.length === 0) safeRoles.push('member');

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
          updatedAt: nowIso,
        };

        await setDoc(doc(db, 'users_public', fb.uid), pubPayload, { merge: true });

        const privPayload: Record<string, unknown> = {
          uid: fb.uid,
          uin: safeUin,
          email: (fb.email || nextUser.email || '').slice(0, 200),
          balanceKaram: Math.max(0, Number(nextUser.balanceKaram ?? 0)),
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
    [currentUser, requireAuth]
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
          payload: entryToSync,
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
      try {
        if (ownerUid && ownerUid !== fb.uid && !isAdminRef.current) {
          try {
            await updateDoc(doc(db, 'platform_records', id), {
              payload,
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
          payload,
          isMock,
          updatedAt: nowIso,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `platform_records/${id}`);
      }
    },
    []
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
      const rounded = Number(Math.max(0.1, amountKaram).toFixed(2));
      const nowIso = new Date().toISOString();
      const txId = `tx-reward-${Date.now()}`;
      const tx: LedgerTransaction = {
        id: txId,
        fromUid: fb.uid,
        fromUin: currentUser.uin,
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
      try {
        await setDoc(doc(db, 'ledger', txId), tx);
        if (toUid === fb.uid) {
          await setDoc(
            doc(db, 'users_private', fb.uid),
            {
              uid: fb.uid,
              uin: currentUser.uin,
              email: (fb.email || currentUser.email).slice(0, 200),
              balanceKaram: Number((currentUser.balanceKaram + rounded).toFixed(2)),
              updatedAt: nowIso,
            },
            { merge: true }
          );
        }
      } catch (err) {
        console.error('Reward ledger warning:', err);
      }
      showToast(`Rewarded +${rounded} Karam to ${toName} (${toUin}) via Karam Equation.`, 'success');
    },
    [currentUser, requireAuth, showToast]
  );

  const payKaram = useCallback(
    async ({ toUin, toName, amountKaram, feeKaram = 0, type, description, scope = 'Global', monthlyObligationAdd = 0 }: PayParams): Promise<boolean> => {
      if (!requireAuth('send Karam or complete transactions')) return false;
      if (currentUser.isBlocked) {
        showToast('Account is blocked. Contact Admin.', 'error');
        return false;
      }
      const totalOut = Number((amountKaram + feeKaram).toFixed(2));
      if (amountKaram <= 0) {
        showToast('Amount must be greater than zero.', 'error');
        return false;
      }
      if (currentUser.balanceKaram < totalOut) {
        showToast(`Insufficient Karam balance (need ${totalOut} Karam).`, 'error');
        return false;
      }
      if (monthlyObligationAdd > 0) {
        const cap = currentUser.monthlyIncomeKaram * 0.5;
        if (currentUser.monthlyObligationsKaram + monthlyObligationAdd > cap) {
          showToast(
            `Obligation Cap Exceeded: Monthly obligations cannot exceed 50% of monthly income (${cap.toFixed(1)} Karam).`,
            'error'
          );
          return false;
        }
      }

      const fb = firebaseUserRef.current!;
      const txId = `tx-${Date.now()}`;
      const tx: LedgerTransaction = {
        id: txId,
        fromUid: fb.uid,
        fromUin: currentUser.uin,
        toUin: toUin.slice(0, 32),
        toName: (toName || toUin).slice(0, 120),
        amountKaram,
        feeKaram,
        type: type.slice(0, 64) as LedgerTransaction['type'],
        description: description.slice(0, 400),
        scope,
        country: currentUser.country.slice(0, 80),
        city: currentUser.city.slice(0, 80),
        district: currentUser.district.slice(0, 80),
        createdAt: new Date().toISOString(),
        isMock: false,
      };

      _setUsers((prev) =>
        prev.map((u) => {
          if (u.uid === currentUser.uid) {
            return {
              ...u,
              balanceKaram: Number((u.balanceKaram - totalOut).toFixed(2)),
              monthlyObligationsKaram: Number((u.monthlyObligationsKaram + monthlyObligationAdd).toFixed(2)),
            };
          }
          if (u.uin === toUin) {
            return {
              ...u,
              balanceKaram: Number((u.balanceKaram + amountKaram).toFixed(2)),
            };
          }
          return u;
        })
      );
      _setLedger((prev) => [tx, ...prev]);

      try {
        await setDoc(doc(db, 'ledger', txId), tx);
        await setDoc(
          doc(db, 'users_private', fb.uid),
          {
            uid: fb.uid,
            uin: currentUser.uin,
            email: (fb.email || currentUser.email).slice(0, 200),
            balanceKaram: Number((currentUser.balanceKaram - totalOut).toFixed(2)),
            monthlyObligationsKaram: Number((currentUser.monthlyObligationsKaram + monthlyObligationAdd).toFixed(2)),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `ledger/${txId}`);
      }

      showToast(`Confirmed ${amountKaram} Karam (${type}) to ${toUin}.`, 'success');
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
        showToast(`Insufficient Karam balance to escrow ${amount} Karam for a Sell order.`, 'error');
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
        _setUsers((prev) => prev.map((u) => (u.uid === activeUser.uid ? { ...u, balanceKaram: nextBal } : u)));
        _setLedger((prev) => [tx, ...prev]);
        void setDoc(doc(db, 'ledger', txId), tx).catch(() => {});
        void setDoc(
          doc(db, 'users_private', fb.uid),
          { uid: fb.uid, uin: activeUser.uin, balanceKaram: nextBal, updatedAt: nowIso },
          { merge: true }
        ).catch(() => {});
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
        showToast(`You need ${order.karamAmount} Karam in balance to fulfill this Buy request.`, 'error');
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
        _setUsers((prev) => prev.map((u) => (u.uid === actor.uid ? { ...u, balanceKaram: nextBal } : u)));
        _setLedger((prev) => [tx, ...prev]);
        void setDoc(doc(db, 'ledger', txId), tx).catch(() => {});
        void setDoc(
          doc(db, 'users_private', fb.uid),
          { uid: fb.uid, uin: actor.uin, balanceKaram: nextBal, updatedAt: nowIso },
          { merge: true }
        ).catch(() => {});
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
      const canWriteBuyerPriv = isAdminRef.current || order.buyerUid === fb.uid;
      const updatedOrder: P2PExchangeOrder = {
        ...order,
        status: 'Completed',
        completedAt: nowIso,
        buyerPrivCredited: canWriteBuyerPriv,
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

      void setDoc(doc(db, 'ledger', txId), tx).catch(() => {});
      if (canWriteBuyerPriv) {
        void setDoc(
          doc(db, 'users_private', order.buyerUid),
          {
            uid: order.buyerUid,
            uin: order.buyerUin || 'UIN-BUYER',
            balanceKaram: nextBuyerBal,
            updatedAt: nowIso,
          },
          { merge: true }
        ).catch(() => {});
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
        showToast(`Insufficient Karam balance (need ${totalPaid} Karam including tech fee).`, 'error');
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

      _setUsers((prev) => prev.map((u) => (u.uid === buyer.uid ? { ...u, balanceKaram: nextBuyerBal } : u)));
      _setLedger((prev) => [tx, ...prev]);
      _setEngineeringOrders((prev) => [order, ...prev]);

      void setDoc(doc(db, 'ledger', txId), tx).catch(() => {});
      void setDoc(
        doc(db, 'users_private', fb.uid),
        {
          uid: fb.uid,
          uin: buyer.uin,
          email: (fb.email || buyer.email).slice(0, 200),
          balanceKaram: nextBuyerBal,
          updatedAt: nowIso,
        },
        { merge: true }
      ).catch(() => {});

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
      const canWriteEngPriv = isAdminRef.current || order.engineerUid === fb.uid;
      const updatedOrder: EngineeringOrder = {
        ...order,
        status: 'FulfillmentConfirmed',
        confirmedAt: nowIso,
        updatedAt: nowIso,
        engineerPrivCredited: canWriteEngPriv,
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

      void setDoc(doc(db, 'ledger', txId), tx).catch(() => {});
      if (canWriteEngPriv) {
        void setDoc(
          doc(db, 'users_private', order.engineerUid),
          {
            uid: order.engineerUid,
            uin: order.engineerUin,
            balanceKaram: nextEngBal,
            updatedAt: nowIso,
          },
          { merge: true }
        ).catch(() => {});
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

  const adminDeleteAllMockData = useCallback(async () => {
    if (!isAdminRef.current) {
      showToast(`Restricted: Only administrator (${PRIMARY_ADMIN_EMAIL}) can delete mock data.`, 'error');
      return;
    }

    try {
      localStorage.setItem(MOCK_DISABLED_STORAGE_KEY, 'true');
    } catch {
      // ignore storage quota errors
    }

    _setUsers((prev) => prev.filter((u) => !u.isMock && u.uid !== 'admin-1' && u.uid !== 'user-2'));
    _setMapPins((prev) => prev.filter((p) => !p.isMock));
    _setNewsPosts((prev) => prev.filter((n) => !n.isMock));
    _setRooms((prev) => prev.filter((r) => !r.isMock));
    _setPeaceRecords((prev) => prev.filter((p) => !p.isMock));
    _setPeaceCandidates((prev) => prev.filter((c) => !c.isMock && c.uid !== 'admin-1' && c.uid !== 'user-2'));
    _setPeaceForces((prev) => prev.filter((f) => !f.isMock));
    _setPeaceTasks((prev) => prev.filter((t) => !t.isMock));
    _setInterestPosts((prev) => prev.filter((i) => !i.isMock));
    _setInterestResponses((prev) => prev.filter((ir) => !ir.isMock));
    _setEducationLessons((prev) => prev.filter((e) => !e.isMock));
    _setAiFunctions((prev) => prev.filter((f) => !f.isMock));
    _setPhysicalProducts((prev) => prev.filter((p) => !p.isMock));
    _setEngineeringOrders((prev) => prev.filter((o) => !o.isMock));
    _setAolDevices((prev) => prev.filter((d) => !d.isMock));
    _setAolWorkflows((prev) => prev.filter((w) => !w.isMock));
    _setHealthGuides((prev) => prev.filter((h) => !h.isMock));
    _setDoctorProfiles((prev) => prev.filter((d) => !d.isMock));
    _setAssociations((prev) => prev.filter((a) => !a.isMock));
    _setMarketplaceListings((prev) => prev.filter((m) => !m.isMock));
    _setLogisticsProviders((prev) => prev.filter((l) => !l.isMock));
    _setDeliveryOrders((prev) => prev.filter((o) => !o.isMock));
    _setLedger((prev) => prev.filter((t) => !t.isMock));
    _setSavedBatches((prev) => prev.filter((b) => !b.isMock && b.id !== 'batch-1'));
    _setRecognitions((prev) => prev.filter((r) => !r.isMock && r.id !== 'rec-1'));
    _setP2pOrders((prev) => prev.filter((o) => !o.isMock));

    const nextCfg: AdminConfig = {
      ...adminConfigRef.current,
      mockDataDisabled: true,
      delegates: (adminConfigRef.current.delegates || []).filter((d) => !d.isMock && d.uid !== 'user-2'),
      successorEmail:
        adminConfigRef.current.successorEmail === 'layla.alharbi@akrmna.org' ||
        adminConfigRef.current.successorEmail === 'layla.alharbi@akrmna.com'
          ? ''
          : adminConfigRef.current.successorEmail,
    };
    _setAdminConfig(nextCfg);

    const fb = firebaseUserRef.current;
    try {
      const [mockPins, mockRecords, mockUsers, mockLedger] = await Promise.all([
        getDocs(query(collection(db, 'map_pins'), where('isMock', '==', true), limit(300))),
        getDocs(query(collection(db, 'platform_records'), where('isMock', '==', true), limit(300))),
        getDocs(query(collection(db, 'users_public'), where('isMock', '==', true), limit(300))),
        getDocs(query(collection(db, 'ledger'), where('isMock', '==', true), limit(300))),
      ]);
      await Promise.all([
        ...mockPins.docs.map((d) => deleteDoc(d.ref)),
        ...mockRecords.docs.map((d) => deleteDoc(d.ref)),
        ...mockUsers.docs.map((d) => deleteDoc(d.ref)),
        ...mockLedger.docs.map((d) => deleteDoc(d.ref)),
        deleteDoc(doc(db, 'users_public', 'admin-1')).catch(() => {}),
        deleteDoc(doc(db, 'users_public', 'user-2')).catch(() => {}),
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
    showToast('All mock users and mock platform data removed across every section.', 'success');
  }, [showToast]);

  const adminAddMockData = useCallback(async () => {
    if (!isAdminRef.current) {
      showToast(`Restricted: Only administrator (${PRIMARY_ADMIN_EMAIL}) can restore mock data.`, 'error');
      return;
    }

    try {
      localStorage.removeItem(MOCK_DISABLED_STORAGE_KEY);
    } catch {
      // ignore storage quota errors
    }

    const realUsers = usersRef.current.filter((u) => !u.isMock && u.uid !== 'admin-1' && u.uid !== 'user-2');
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

  return (
    <AkrmnaContext.Provider
      value={{
        theme,
        setTheme,
        activeSection,
        setActiveSection,
        globalSearch,
        setGlobalSearch,
        authReady,
        firebaseUser,
        currentUser,
        isSignedIn,
        isAdminUser,
        authPromptReason,
        openAuthPrompt,
        closeAuthPrompt,
        requireAuth,
        signInWithGoogle,
        logoutUser,
        updateCurrentUser,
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
        adminDeleteAllMockData,
        adminAddMockData,
        syncRecordToFirestore,
        deleteRecordFromFirestore,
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
