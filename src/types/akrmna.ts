export type PlatformTheme = 'light' | 'dark-gray' | 'dark-green' | 'dark-blue' | 'dark-red';

export type NavSection =
  | 'map'
  | 'news'
  | 'schedule'
  | 'peace'
  | 'networking'
  | 'education'
  | 'technology'
  | 'health'
  | 'associations'
  | 'marketplace'
  | 'travel'
  | 'qa_services'
  | 'bank'
  | 'guide'
  | 'admin';

export type AreaScope = 'Global' | 'Country' | 'City' | 'District' | 'House';

export type MapPinKind =
  | 'news'
  | 'emergency'
  | 'service'
  | 'product'
  | 'job'
  | 'physical_room'
  | 'online_room'
  | 'entity'
  | 'court'
  | 'interest'
  | 'logistics'
  | 'health';

export interface EditSnapshot {
  title?: string;
  text?: string;
  media?: MediaAttachment;
  steps?: StepGuideItem[];
  metadata?: Record<string, string | number | boolean>;
}

export interface EditLogEntry {
  editedAt: string;
  editorName: string;
  editorUin?: string;
  summary: string;
  previousText?: string;
  previousSnapshot?: EditSnapshot;
  changedFields?: string[];
}

export interface MediaAttachment {
  text?: string;
  videoUrl?: string;
  imageUrl?: string;
  documentUrl?: string;
  linkUrl?: string;
}

export interface StepGuideItem extends MediaAttachment {
  id: string;
  stepNumber: number;
  title: string;
  estimatedCost?: number;
  estimatedCostUsd?: number;
  youtubeTitle?: string;
  shoppingLinks?: (string | { label: string; url: string })[];
  measurement?: string;
  tools?: string;
  materials?: string;
  warnings?: string;
}

export interface LivePictureEntry {
  id: string;
  imageUrl: string;
  capturedAt: string;
  note: string;
}

export interface WealthSuccessor {
  uid: string;
  uin: string;
  name: string;
  percentage: number;
}

export interface UserNotification {
  id: string;
  title: string;
  body: string;
  type: 'reply' | 'challenge' | 'certificate' | 'course' | 'payout' | 'peace' | 'interest' | 'system';
  read: boolean;
  createdAt: string;
}

export type ConfirmationTargetType =
  | 'area'
  | 'person'
  | 'entity'
  | 'family'
  | 'doctor'
  | 'city_entities'
  | 'beneficiary';

export interface RecognitionRecord {
  id: string;
  fromUid: string;
  fromUin: string;
  fromName: string;
  toUid: string;
  toUin: string;
  toName: string;
  sentiment: 'good' | 'bad';
  appreciationScore: number; // 1..10
  availabilityScore: number; // 1..10
  workHours: number; // <= 12
  karamGenerated: number;
  serviceWords?: string; // 3-word structured service description: <Scope> <Industry> <Action>
  serviceIndustry?: string; // One-word industry from 22 categories
  serviceAction?: string; // One-word action
  areaScope?: AreaScope;
  matchedProviderCount?: number;
  matchedMeaningTerms?: string[];
  confirmationTargetType?: ConfirmationTargetType;
  confirmationRuleLabel?: string;
  taggedConfirmationIds?: string[];
  taggedConfirmationLabels?: string[];
  notifiedUids?: string[];
  confirmedByUids?: string[];
  deniedByUids?: string[];
  requiresMajority?: boolean;
  noConfirmationNeeded?: boolean;
  minConfirmationsRequired?: number;
  confirmationStatus?: 'Pending Confirmation' | 'Authenticated' | 'Denied' | 'Help Requested (No Confirmation Needed)';
  authenticatedAt?: string;
  claimableAfter?: string;
  recipientCredited?: boolean;
  calculatedAvailabilityScore?: number;
  availabilityOverrideRequested?: boolean;
  areaLeaderApprovalUid?: string;
  areaLeaderApprovalLabel?: string;
  collusionFlagReason?: string;
  comment: string;
  workFocus?: string;
  dailyHourLogs?: ActiveWorkHourLog[];
  media?: MediaAttachment;
  editLog?: EditLogEntry[];
  reply?: string;
  replyMedia?: MediaAttachment;
  replyEditLog?: EditLogEntry[];
  createdAt: string;
  isMock?: boolean;
}

export interface PeaceCandidate {
  uid: string;
  uin: string;
  name: string;
  nationality: string;
  level: PeaceLevel;
  country?: string;
  city?: string;
  district?: string;
  familyGroup?: string;
  votes: string[];
  candidacyVideoUrl?: string;
  pitchStatement?: string;
  updatedAt?: string;
  isMock?: boolean;
}

export interface PatentAnalysis {
  isPatented: boolean;
  patentStatusLabel: string;
  patentOwnerName: string;
  patentOwnerUid?: string;
  patentOwnerUin?: string;
  patentNumberOrRef?: string;
  patentSummary: string;
  royaltySharePct: number;
  patentSource?: 'external' | 'creator_claimed' | 'unpatented';
  checkedAt?: string;
}

export interface ResumeTargetedJobEntry {
  id: string;
  title: string;
  industryOrScope?: string;
  notes?: string;
  referenceUrl?: string;
}

export interface ResumeExperienceEntry {
  id: string;
  role: string;
  organization: string;
  period: string;
  description?: string;
  referenceUrl?: string;
}

export interface ResumeEducationEntry {
  id: string;
  degree: string;
  institution: string;
  period: string;
  details?: string;
  referenceUrl?: string;
}

export interface ResumeSkillEntry {
  id: string;
  name: string;
  level?: string;
  referenceUrl?: string;
}

export interface UserResumeData {
  contact: string;
  address: string;
  summary: string;
  targetedJobs: ResumeTargetedJobEntry[];
  experiences: ResumeExperienceEntry[];
  education: ResumeEducationEntry[];
  skills: ResumeSkillEntry[];
}

export interface AkrmnaUser {
  uid: string;
  uin: string; // UIN-1, UIN-2...
  email: string;
  displayName: string;
  avatarUrl: string;
  country: string;
  city: string;
  district: string;
  nationality: string;
  familyGroup: string;
  bio: string;
  serviceProfile: string;
  resumeSummary: string;
  resume?: UserResumeData;
  publicContact: string;
  socialLinks: string[];
  introVideoUrl?: string;
  roles: string[]; // 'admin', 'doctor', 'developer', 'engineer', 'logistics', 'member'
  isEmergencyRespondent?: boolean;
  isVerified: boolean;
  isBlocked: boolean;
  frozenUntil?: string;
  subscriptionUntil?: string;
  locationCooldownUntil?: string;
  isMock?: boolean;
  balanceKaram: number;
  lockedTrialKaram?: number;
  lastCreditClaimId?: string;
  monthlyIncomeKaram: number;
  monthlyObligationsKaram: number;
  inactivityDaysThreshold: number;
  wealthSuccessors: WealthSuccessor[];
  pictureHistory: LivePictureEntry[];
  savedHealthGuideIds: string[];
  enrolledCourseIds: string[];
  earnedCertificates: CertificateRecord[];
  notifications: UserNotification[];
  masteryHours: Record<string, number>; // categoryId -> hours
  leadershipHours: Record<string, number>;
  mutedChatUids?: string[];
  createdAt: string;
}

export interface CertificateRecord {
  id: string;
  certificateName: string;
  category: string;
  studentName: string;
  studentUid?: string;
  studentUin: string;
  creatorName: string;
  completionDate: string;
  score: number;
  verificationId: string;
  unlocked: boolean; // 50 Karam to unlock
}

export interface ActiveWorkHourLog {
  id: string;
  date: string;
  hours: number;
  note: string;
  loggedAt: string;
}

export interface ActiveWorkPinPayload {
  workStatus: 'ActiveOnline' | 'Completed';
  jobName?: string;
  serviceWords?: string;
  workFocus?: string;
  appreciationScore?: number;
  availabilityScore?: number;
  calculatedAvailabilityScore?: number;
  availabilityOverrideRequested?: boolean;
  dailyHourLogs?: ActiveWorkHourLog[];
  totalLoggedHours?: number;
  computedKaram?: number;
  beneficiaryUids?: string[];
  linkedRecognitionId?: string;
  completedAt?: string;
}

export interface MapPin {
  id: string;
  ownerUid: string;
  ownerUin: string;
  ownerName: string;
  ownerAvatar?: string;
  kind: MapPinKind;
  category: string; // One of the 22 economic categories or mastery category
  title: string;
  description: string;
  lat: number;
  lng: number;
  scope: AreaScope;
  country: string;
  city: string;
  district: string;
  priceKaram?: number;
  media?: MediaAttachment;
  editLog?: EditLogEntry[];
  expiresAt: string; // Max 1 year from creation
  createdAt: string;
  isMock?: boolean;
  linkedEntityId?: string;
  payload?: ActiveWorkPinPayload;
  emergencyStatus?: 'active' | 'responded';
  emergencyTarget?: 'self' | 'other';
  respondedByUid?: string;
  respondedByUin?: string;
  respondedByName?: string;
  respondedByRole?: string;
  respondedAt?: string;
}

export interface ScheduleWeekPlans {
  week1?: string;
  week2?: string;
  week3?: string;
  week4?: string;
}

export interface ScheduleBlock {
  id?: string;
  blockIndex: number; // 0..N
  timeLabel: string;
  startHour?: number; // Timeline hour in [6..30] cycle (6 = 6 AM, 24 = 12 AM, 30 = 6 AM next day)
  endHour?: number;   // Timeline hour in [6..30] cycle
  activity: string;
  category: string;
  hours: number;
  weeklyPlans?: ScheduleWeekPlans;
}

export interface DaySchedule {
  day: string;
  isWorkday: boolean;
  blocks: ScheduleBlock[];
}

export interface YearlyScheduleMonth {
  monthNumber: number; // 1..12
  hijriName: string;
  hijriEvents: string[];
  hijriMidEvent: string;
  gregorianLabel: string;
  gregorianEvents: string[];
  gregorianMonthlyNote: string;
  season: string;
}

export interface YearlyScheduleData {
  title: string;
  months: YearlyScheduleMonth[]; // Ordered 12 down to 1 matching the yearly calendar layout
}

export interface ScheduleMeta {
  pageTitle: string;
  pageSubtitle: string;
  controlsTitle: string;
  mealNote: string;
  workdaysGroupLabel: string;
  todayPlanTitle: string;
  yearlySchedule?: YearlyScheduleData;
}

export interface RoomRecording {
  id: string;
  roomId: string;
  roomTitle: string;
  serverRecordingId: string;
  ownerUid: string;
  recordedByName: string;
  durationSec: number;
  sizeBytes: number;
  mimeType: string;
  fileName: string;
  createdAt: string;
  expiresAt: string;
  expiresAtMs: number;
}

export interface RoomInvitedUser {
  uid: string;
  uin: string;
  name: string;
  invitedAt: string;
}

export interface RoomJoinRequest {
  uid: string;
  uin: string;
  name: string;
  message?: string;
  requestedAt: string;
}

export interface RoomRaisedHand {
  uid: string;
  uin: string;
  name: string;
  raisedAt: string;
}

export interface GroupRoom {
  id: string;
  title: string;
  category: string;
  roomScopeType: 'Public' | 'Friends' | 'Family' | 'Entity';
  mode: 'Online' | 'Physical';
  areaScope: AreaScope;
  country: string;
  city: string;
  district: string;
  lat?: number;
  lng?: number;
  leaderUid: string;
  leaderUin: string;
  leaderName: string;
  creatorUid?: string;
  creatorName?: string;
  visibility?: 'public' | 'private';
  invitedUids?: string[];
  invitedUsers?: RoomInvitedUser[];
  joinRequests?: RoomJoinRequest[];
  approvedMemberUids?: string[];
  moderatedSpeakers?: boolean;
  allowedSpeakerUids?: string[];
  raisedHandUsers?: RoomRaisedHand[];
  endDate?: string;
  isClosed?: boolean;
  closedAt?: string;
  closedByUid?: string;
  allowRecording?: boolean;
  endedAt?: string;
  retentionExpiresAt?: string;
  retentionExpiresAtMs?: number;
  recordings?: RoomRecording[];
  associationId?: string;
  sessionActive: boolean;
  rewards: { id: string; title: string; karamBonus: number }[];
  linkedListings: { id: string; title: string; purpose: string; priceKaram: number; adPaid: boolean; ownerUid?: string; media?: MediaAttachment; editLog?: EditLogEntry[] }[];
  candidates: { uid: string; uin: string; name: string; role: string; term: 'Week' | 'Month' | 'Year'; votes: string[] }[];
  activeAttendees: { uid: string; uin: string; name: string; joinedAt: string; verifiedLocation: boolean }[];
  chatMessages: { id: string; senderUid: string; senderName: string; text: string; media?: MediaAttachment; editLog?: EditLogEntry[]; createdAt: string }[];
  isMock?: boolean;
}

export interface LedgerTransaction {
  id: string;
  fromUid: string;
  fromUin: string;
  toUid?: string;
  toUin: string;
  toName?: string;
  amountKaram: number;
  feeKaram: number;
  type:
    | 'Transfer'
    | 'BatchPay'
    | 'CertificateUnlock'
    | 'RoomAdUnlock'
    | 'ScheduleExport'
    | 'MarketplaceOrder'
    | 'LogisticsDelivery'
    | 'Investment'
    | 'TechSubscription'
    | 'EngineeringPurchase'
    | 'EngineeringEscrow'
    | 'EngineeringRelease'
    | 'EngineeringGuideSave'
    | 'PeaceCandidacy'
    | 'ForcesFund'
    | 'ForcesReward'
    | 'NewsDonation'
    | 'DoctorConsult'
    | 'MonthlyServiceFee'
    | 'PatentRoyalty'
    | 'P2PEscrow'
    | 'P2PRelease'
    | 'P2PRefund'
    | 'P2PDisputeSettle'
    | 'PidCheckout'
    | 'PaySubscription'
    | 'CommunityService'
    | 'PrintedKaramIssue'
    | 'PrintedKaramRedeem'
    | 'QaStudentCompletion'
    | 'QaContributionReward'
    | 'QaSubjectReward';
  tid?: string;
  pid?: string;
  pn?: string;
  description: string;
  scope: AreaScope;
  country: string;
  city: string;
  district: string;
  createdAt: string;
  isMock?: boolean;
}

export interface SavedBatchPayment {
  id: string;
  ownerUid: string;
  title: string;
  recipients: { uin: string; name: string; amountKaram: number; role: string }[];
  createdAt: string;
  isMock?: boolean;
}

export type PeaceLevel = 'Global' | 'National' | 'City' | 'District' | 'Family';
export type PeaceSectionType = 'MajorityLaw' | 'SovereignLaw' | 'Court' | 'Command' | 'Forces' | 'ForcesFund' | 'Department' | 'Entity' | 'Advice';

export type PeaceForceRole = 'Guard' | 'Lawyer' | 'Judge';

export interface PeaceForceMember {
  id: string;
  uid: string;
  uin: string;
  name: string;
  avatarUrl?: string;
  role: PeaceForceRole;
  level: PeaceLevel;
  areaLabel: string;
  country: string;
  city: string;
  district: string;
  familyGroup?: string;
  statement: string;
  resumeSnapshot?: UserResumeData;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedByName?: string;
  reviewedByUin?: string;
  reviewedAt?: string;
  createdAt: string;
  isMock?: boolean;
}

export interface PeaceForceTask {
  id: string;
  forceMemberId: string;
  assigneeUid: string;
  assigneeUin: string;
  assigneeName: string;
  role: PeaceForceRole;
  level: PeaceLevel;
  areaLabel: string;
  country: string;
  city: string;
  district: string;
  familyGroup?: string;
  leaderUid: string;
  leaderUin: string;
  leaderName: string;
  title: string;
  description: string;
  status: 'Assigned' | 'Reported' | 'Rewarded';
  reportText?: string;
  reportMedia?: MediaAttachment;
  reportedAt?: string;
  rewardHours?: number;
  rewardAppreciation?: number;
  rewardAvailability?: number;
  rewardKaram?: number;
  rewardedByName?: string;
  rewardedAt?: string;
  assigneePrivCredited?: boolean;
  createdAt: string;
  isMock?: boolean;
}

export interface PeaceComment {
  id: string;
  authorUid: string;
  authorUin: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  media?: MediaAttachment;
  editLog?: EditLogEntry[];
  replies: { id: string; authorUid: string; authorName: string; text: string; media?: MediaAttachment; editLog?: EditLogEntry[]; createdAt: string }[];
  createdAt: string;
}

export interface PeaceRecord {
  id: string;
  level: PeaceLevel;
  sectionType: PeaceSectionType;
  departmentCategory?: 'Govern' | 'Educate' | 'Work' | 'Social';
  country: string;
  city: string;
  district: string;
  familyGroup?: string;
  ownerUid: string;
  ownerUin: string;
  ownerName: string;
  ownerNationality: string;
  title: string;
  media?: MediaAttachment;
  steps: StepGuideItem[];
  taggedMemberUins?: string[];
  votesFor: string[]; // UIDs
  votesAgainst: string[];
  escalatedToHigherCourt?: boolean;
  addedToGoodAdviceBook?: boolean;
  adviceStatus?: 'Pending' | 'Approved' | 'Unapproved';
  forcesFundKaram?: number;
  linkedNewsId?: string;
  courtRulings?: NewsJudicialRuling[];
  comments: PeaceComment[];
  editHistory: { editedAt: string; previousTitle: string; summary: string }[];
  editLog?: EditLogEntry[];
  createdAt: string;
  isMock?: boolean;
}

export interface InterestPost {
  id: string;
  ownerUid: string;
  ownerUin: string;
  ownerName: string;
  ownerAvatar?: string;
  interestCategory: 'Relationship' | 'Personal' | 'Business' | 'Community';
  iAm: string;
  lookingFor: string;
  scope: 'Individual' | 'City' | 'Country' | 'Global';
  country: string;
  city: string;
  district: string;
  optionalPrice?: number;
  optionalPaymentMethod?: string;
  paymentType: 'Free' | 'One Time Payment' | 'Installments' | 'Auction';
  installmentDetails?: { downPayment: number; installmentAmount: number; period: string; terms: string };
  auctionDetails?: { startingPrice: number; endDate: string };
  obligation?: string;
  media?: MediaAttachment;
  editLog?: EditLogEntry[];
  quizQuestions?: { question: string; options: string[]; correctIndex: number }[];
  createdAt: string;
  isMock?: boolean;
}

export interface InterestResponse {
  id: string;
  interestNumber: string;
  postId: string;
  postSummary: string;
  senderUid: string;
  senderUin: string;
  senderName: string;
  receiverUid: string;
  receiverUin: string;
  receiverName: string;
  senderNote: string;
  receiverNote?: string;
  priceOffer?: number;
  paymentMethod?: string;
  media?: MediaAttachment;
  editLog?: EditLogEntry[];
  status: 'Waiting' | 'Accepted' | 'Rejected' | 'Negotiating' | 'Withdrawn';
  negotiationMessages: { id?: string; senderUid: string; senderName: string; text: string; media?: MediaAttachment; editLog?: EditLogEntry[]; createdAt: string }[];
  negotiationOutcome?: string;
  deletedBySender?: boolean;
  deletedByReceiver?: boolean;
  historyLog: { status: string; note: string; timestamp: string }[];
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

export interface EducationLesson {
  id: string;
  ownerUid: string;
  ownerUin: string;
  ownerName: string;
  realityScope: 'Everybodys Reality' | string; // personal reality or global
  path: {
    reality: string;
    subject: string;
    category: string;
    thing: string;
    name: string;
  };
  title: string;
  media?: MediaAttachment;
  editLog?: EditLogEntry[];
  steps: StepGuideItem[];
  quiz: { id: string; question: string; options: string[]; correctIndex: number; explanation: string }[];
  debates: {
    id: string;
    challengerUid: string;
    challengerName: string;
    claim: string;
    proofLink: string;
    media?: MediaAttachment;
    editLog?: EditLogEntry[];
    ownerReply?: string;
    ownerProofLink?: string;
    ownerReplyMedia?: MediaAttachment;
    votesChallenger: string[];
    votesOwner: string[];
    evidenceComments: { id?: string; authorUid?: string; authorName: string; side: 'challenger' | 'owner'; text: string; proof: string; media?: MediaAttachment; editLog?: EditLogEntry[]; createdAt: string }[];
    createdAt: string;
  }[];
  createdAt: string;
  isMock?: boolean;
}

export interface UniversalCapabilityRequirements {
  input: string[];
  processing: string[];
  output: string[];
  connectivity: string[];
}

export interface UniversalDeviceAdapter {
  id: string;
  deviceType: string;
  requiredCapabilities: string[];
  code: string;
  status: 'Ready' | 'Custom';
}

export interface UniversalSecurityCheck {
  category: string;
  passed: boolean;
  finding: string;
}

export interface UniversalSecurityValidation {
  status: 'Passed' | 'Warnings' | 'Blocked';
  checkedAt: string;
  checks: UniversalSecurityCheck[];
  recommendations: string[];
}

export interface UniversalRuntimeRequirements {
  runtimeName: string;
  sandboxed: boolean;
  maxMemoryMb: number;
  maxTimeoutMs: number;
  billingMode: string;
  monitoredMetrics: string[];
}

export interface UniversalTestCase {
  id: string;
  name: string;
  inputSample: string;
  expectedOutput: string;
}

export interface UniversalUsageExample {
  title: string;
  snippet: string;
}

export interface UniversalVersionHistoryEntry {
  version: string;
  date: string;
  summary: string;
  authorName: string;
}

export interface UniversalContributor {
  uid: string;
  uin: string;
  name: string;
  role: string;
}

export interface UniversalOrchestratorMetadata {
  purpose: string;
  inputs: string[];
  outputs: string[];
  requiredCapabilities: string[];
  compatibleAdapters: string[];
  workflowRelationships: string[];
  automationPotential: string;
}

export interface UniversalArchitecturePackage {
  solutionArchitecture: string;
  databaseDesign: string;
  apiDesign: string;
  deviceAdapterStrategy: string;
  securityLayerCode?: string;
  testingSummary: string;
  optimizationNotes: string;
  scalabilityNotes: string;
}

export interface UniversalUsageLogEntry {
  id: string;
  userUid: string;
  userName: string;
  deviceId: string;
  deviceName: string;
  deviceType: string;
  adapterUsed: string;
  functionVersion: string;
  capabilitiesUsed: string[];
  durationMs: number;
  executedAt: string;
}

export interface UniversalUsageStats {
  totalExecutions: number;
  lastExecutedAt?: string;
  lastSyncedVersion?: string;
  adapterUsageCounts: Record<string, number>;
  executionLogs: UniversalUsageLogEntry[];
}

export interface AIFunctionItem {
  id: string;
  developerUid: string;
  developerUin: string;
  developerName: string;
  sector: string;
  category?: string;
  version?: string;
  title: string;
  shortDescription?: string;
  longDescription?: string;
  description: string;
  codeSnippet: string; // Core Logic (manufacturer-independent)
  deviceMachine: string;
  codeBase: string;
  dependencies?: string[];
  supportedCapabilities?: string[];
  capabilityRequirements?: UniversalCapabilityRequirements;
  deviceAdapters?: UniversalDeviceAdapter[];
  supportedLanguages?: string[];
  supportedRuntimeEnvironment?: string;
  runtimeRequirements?: UniversalRuntimeRequirements;
  securityRules?: string[];
  securityValidation?: UniversalSecurityValidation;
  documentation?: string;
  testCases?: UniversalTestCase[];
  usageExamples?: UniversalUsageExample[];
  demoScript?: string;
  changelog?: string;
  versionHistory?: UniversalVersionHistoryEntry[];
  contributors?: UniversalContributor[];
  orchestratorMetadata?: UniversalOrchestratorMetadata;
  architecturePackage?: UniversalArchitecturePackage;
  usageStats?: UniversalUsageStats;
  trialSettings?: string;
  adminVideoUrl?: string;
  media?: MediaAttachment;
  editLog?: EditLogEntry[];
  trialDays: number;
  monthlyPriceKaram: number;
  yearlyPriceKaram: number;
  activeSubscriberUids: string[];
  cancelledCount: number;
  ratingScore: number;
  reviews: { id?: string; reviewerUid?: string; reviewerName: string; rating: number; comment: string; media?: MediaAttachment; editLog?: EditLogEntry[]; createdAt: string }[];
  adaptations: { adapterUid: string; adapterName: string; offerPeriod: string; status: 'Pending' | 'Accepted' | 'Rejected' }[];
  createdAt: string;
  isMock?: boolean;
}

export interface PhysicalEngineeringProduct {
  id: string;
  engineerUid: string;
  engineerUin: string;
  engineerName: string;
  category: string;
  title: string;
  description: string;
  imageUrl: string;
  media?: MediaAttachment;
  editLog?: EditLogEntry[];
  serviceLocations: string[];
  guidePriceKaram: number;
  hirePriceKaram: number;
  productPriceKaram: number;
  projectStructure: {
    projectName: string;
    functions: {
      functionName: string;
      guides: {
        guideTitle: string;
        steps: StepGuideItem[];
        totalCost: number;
      }[];
    }[];
  };
  patentInfo?: PatentAnalysis;
  unlockedByUins: string[];
  unlockedByUids?: string[];
  deliveredToUins: string[];
  createdAt: string;
  isMock?: boolean;
}

export type EngineeringOrderMode = 'guide' | 'hire' | 'product';
export type EngineeringOrderStatus =
  | 'EscrowedPendingFulfillment'
  | 'DeliveredAwaitingConfirmation'
  | 'FulfillmentConfirmed';

export interface EngineeringOrder {
  id: string;
  productId: string;
  productTitle: string;
  mode: EngineeringOrderMode;
  buyerUid: string;
  buyerUin: string;
  buyerName: string;
  engineerUid: string;
  engineerUin: string;
  engineerName: string;
  priceKaram: number;
  feeKaram: number;
  totalPaidKaram: number;
  status: EngineeringOrderStatus;
  deliveryNote?: string;
  engineerPrivCredited?: boolean;
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string;
  isMock?: boolean;
}

export type AOLCapabilityCategory = 'Input' | 'Processing' | 'Output' | 'Connectivity';

export type AOLDeviceType =
  | 'Phone'
  | 'Tablet'
  | 'Computer'
  | 'Smart Glasses'
  | 'Robot'
  | 'Car'
  | 'TV'
  | 'VR Headset'
  | 'Drone'
  | 'Industrial Machine'
  | 'Sensor'
  | 'Future Hardware';

export type AOLConnectorPlatform = 'Windows' | 'Linux' | 'Mac' | 'Android' | 'AkrmnaOS';

export interface AOLDevice {
  id: string;
  deviceId: string;
  ownerUid: string;
  ownerUin: string;
  ownerName: string;
  name: string;
  deviceType: AOLDeviceType;
  os: string;
  connectorPlatform: AOLConnectorPlatform;
  capabilities: string[];
  permissions: string[];
  manifest: Record<string, unknown>;
  status: 'Connected' | 'Standby' | 'Offline';
  lastSyncedAt: string;
  createdAt: string;
  isMock?: boolean;
}

export interface AOLWorkflowStep {
  stepNumber: number;
  functionId?: string;
  functionTitle: string;
  targetDeviceId: string;
  targetDeviceName: string;
  capabilityUsed: string;
  actionSummary: string;
  commandPayload?: string;
}

export interface AOLWorkflowRun {
  id: string;
  ownerUid: string;
  ownerUin: string;
  ownerName: string;
  goal: string;
  goalSummary: string;
  requiredCapabilities: string[];
  workflowSteps: AOLWorkflowStep[];
  executionNotes?: string;
  executedAt?: string;
  status: 'Planned' | 'Executed';
  createdAt: string;
  isMock?: boolean;
}

export interface HealthGuide {
  id: string;
  doctorUid: string;
  doctorUin: string;
  doctorName: string;
  conditionName: string; // max 3 words
  symptomTags: string[];
  media?: MediaAttachment;
  editLog?: EditLogEntry[];
  steps: StepGuideItem[];
  agreeVotes: { uid: string; uin: string; name: string }[];
  disagreeVotes: { uid: string; uin: string; name: string }[];
  isApproved: boolean;
  createdAt: string;
  isMock?: boolean;
}

export interface DoctorProfile {
  id: string;
  doctorUid: string;
  doctorUin: string;
  doctorName: string;
  specialty: string;
  linkedGuideIds: string[];
  availableSlots: string[];
  consultationPriceKaram: number;
  isGovtVerifiedFree: boolean;
  country: string;
  city: string;
  verificationStatus?: 'Pending' | 'Approved' | 'Rejected';
  verifiedByAdminEmail?: string;
  certification?: {
    licenseNumber: string;
    authority: string;
    specialtyCert: string;
    verifiedAt: string;
    documentUrl?: string;
  };
  bookings: {
    id: string;
    patientUid: string;
    patientUin: string;
    patientName: string;
    slot: string;
    status: 'Booked' | 'Completed';
    outcome?: string;
    followUpNote?: string;
    consultationChat?: { id: string; senderUid?: string; senderName: string; text: string; media?: MediaAttachment; editLog?: EditLogEntry[]; createdAt: string }[];
    dateTime: string;
  }[];
  isMock?: boolean;
}

export interface AssociationBinPermission {
  uid: string;
  uin: string;
  name: string;
  canPurchase: boolean;
  canSell: boolean;
  grantedByUid: string;
  grantedByName?: string;
  grantedAt?: string;
  updatedAt?: string;
}

export interface AssociationProfitDistributionEntry {
  recipientUid: string;
  recipientUin: string;
  recipientName: string;
  bucket: 'ProjectCost' | 'PatentRoyalty' | 'Investor' | 'Development' | 'StaffLeader' | 'StaffEmployee';
  shareLabel: string;
  amountKaram: number;
}

export interface AssociationProfitDistribution {
  id: string;
  projectId?: string;
  projectTitle?: string;
  totalIncomeAllocatedKaram: number;
  projectCostKaram: number;
  patentRoyaltyKaram?: number;
  patentOwnerName?: string;
  patentOwnerUin?: string;
  investorsAllocationPct: number;
  investorsPoolKaram: number;
  developmentSustainabilityPct: number;
  developmentSustainabilityKaram: number;
  staffRemainderKaram: number;
  entries: AssociationProfitDistributionEntry[];
  executedByUid: string;
  executedByName: string;
  executedAt: string;
}

export interface TravelAgencyInfo {
  contactPhone?: string;
  contactEmail?: string;
  websiteOrLink?: string;
  officeAddress?: string;
  servicesOffered?: string;
  operatingRegions?: string;
  licenseRef?: string;
}

export interface Association {
  id: string;
  bin?: string;
  name: string;
  entityCategory: 'Govern' | 'Educate' | 'Work' | 'Social' | 'Travel Agency';
  travelAgencyInfo?: TravelAgencyInfo;
  country: string;
  city: string;
  district: string;
  lat: number;
  lng: number;
  creatorUid?: string;
  creatorUin?: string;
  creatorName?: string;
  leaderUid: string;
  leaderUin: string;
  leaderName: string;
  memberUids: string[];
  pendingRequestUids: string[];
  leaderVotes: Record<string, string>; // voterUid -> candidateUid
  binPermissions?: AssociationBinPermission[];
  memberStaffRoles?: Record<string, 'Leader' | 'Employee'>;
  profitDistributions?: AssociationProfitDistribution[];
  areaScopes: { scopeName: string; country: string; city: string; district: string; scopeLeaderUid: string; scopeLeaderName: string }[];
  scopeChat: { id: string; senderUid?: string; senderName: string; text: string; media?: MediaAttachment; editLog?: EditLogEntry[]; poll?: { question: string; options: { label: string; votes: string[] }[] }; createdAt: string }[];
  projects: AssociationProject[];
  totalIncomeKaram: number;
  totalSpendingKaram: number;
  isMock?: boolean;
}

export interface AssociationProject {
  id: string;
  title: string;
  description: string;
  binSpentCostKaram?: number;
  media?: MediaAttachment;
  editLog?: EditLogEntry[];
  functions: {
    id: string;
    name: string;
    guides: {
      id: string;
      title: string;
      authorUid?: string;
      media?: MediaAttachment;
      editLog?: EditLogEntry[];
      steps: StepGuideItem[];
      totalCostKaram: number;
      likes: string[];
      dislikes: string[];
      status: 'Pending' | 'Approved' | 'Rejected' | 'Completed';
      assignedMemberUins: string[];
      executionLogs: { id?: string; authorUid?: string; authorName: string; text: string; media?: MediaAttachment; editLog?: EditLogEntry[]; completed: boolean; timestamp: string }[];
      comments: { id?: string; authorUid?: string; authorName: string; text: string; media?: MediaAttachment; editLog?: EditLogEntry[]; createdAt: string }[];
    }[];
  }[];
  investmentRequest?: {
    id: string;
    goalKaram: number;
    raisedKaram: number;
    investorsSharePct: number;
    videoUrl?: string;
    financialStudyUrl?: string;
    closed: boolean;
    investors: { uid: string; uin: string; name: string; amountKaram: number; date: string }[];
    investorPolls: { id: string; question: string; options: { label: string; votes: string[] }[] }[];
    investorChat: { id: string; senderUid?: string; senderName: string; text: string; media?: MediaAttachment; editLog?: EditLogEntry[]; createdAt: string }[];
    privateLeaderChat?: { id: string; investorUid: string; investorName: string; senderUid?: string; senderName: string; text: string; media?: MediaAttachment; editLog?: EditLogEntry[]; createdAt: string }[];
  };
}

export interface MarketplaceListingChoice {
  id: string;
  label: string;
  quantityAvailable: number;
  priceDeltaKaram?: number;
}

export interface MarketplaceListing {
  id: string;
  ownerUid: string;
  ownerUin: string;
  ownerName: string;
  listingType: 'ServiceSupply' | 'ServiceDemand' | 'ProductSupply' | 'ProductDemand' | 'JobOffer' | 'JobDemand';
  category: string; // 22 categories
  title: string;
  description: string;
  scope: AreaScope;
  country: string;
  city: string;
  district: string;
  priceKaram: number;
  unitCostKaram?: number;
  paymentModel: 'OneTime' | 'Installments' | 'Subscription';
  installmentCount?: number;
  choices?: MarketplaceListingChoice[];
  media?: MediaAttachment;
  patentInfo?: PatentAnalysis;
  actingAccountType?: 'UIN' | 'BIN';
  associationId?: string;
  associationBin?: string;
  projectId?: string;
  jobMeta?: {
    profileUrl?: string;
    qualification?: string;
    courseLinks?: string[];
    hired?: boolean;
    applicants?: { uid: string; uin: string; name: string; profileUrl: string; appliedAt: string }[];
  };
  inspectionLog: { version: number; updatedAt: string; previousSummary: string; dealsMadeCount: number }[];
  editLog?: EditLogEntry[];
  dealsCount: number;
  createdAt: string;
  isMock?: boolean;
}

export interface LogisticsProvider {
  id: string;
  ownerUid: string;
  ownerUin: string;
  providerName: string;
  scope: AreaScope;
  country: string;
  city: string;
  district: string;
  priceKaram: number;
  itemTypes: string[];
  media?: MediaAttachment;
  editLog?: EditLogEntry[];
  isMock?: boolean;
}

export interface DeliveryOrder {
  id: string;
  listingId: string;
  listingTitle: string;
  choiceId?: string;
  choiceLabel?: string;
  buyerUid: string;
  buyerUin: string;
  buyerAccountType?: 'UIN' | 'BIN';
  buyerAssociationId?: string;
  buyerAssociationBin?: string;
  buyerProjectId?: string;
  sellerUin: string;
  sellerAssociationId?: string;
  sellerAssociationBin?: string;
  providerId?: string;
  providerName?: string;
  deliveryPriceKaram?: number;
  itemPriceKaram: number;
  netProfitKaram?: number;
  patentRoyaltyKaram?: number;
  patentOwnerName?: string;
  patentOwnerUin?: string;
  status: 'Ordered' | 'InTransit' | 'DeliveredConfirmed';
  createdAt: string;
  isMock?: boolean;
}

export type P2PExchangeStatus =
  | 'Open'
  | 'DealActive'
  | 'InvoiceAttached'
  | 'Completed'
  | 'Disputed'
  | 'SettledReleaseBuyer'
  | 'SettledRefundSeller'
  | 'Cancelled';

export interface P2PExchangeOrder {
  id: string;
  side: 'sell' | 'buy';
  ownerUid: string;
  ownerUin: string;
  ownerName: string;
  karamAmount: number;
  fiatPriceTotal: number;
  fiatCurrency: string;
  paymentMethod: string;
  paymentDetails: string;
  notes?: string;
  status: P2PExchangeStatus;
  karamEscrowed: boolean;
  buyerPrivCredited?: boolean;
  sellerPrivRefunded?: boolean;
  sellerUid?: string;
  sellerUin?: string;
  sellerName?: string;
  buyerUid?: string;
  buyerUin?: string;
  buyerName?: string;
  dealStartedAt?: string;
  invoiceUrl?: string;
  invoiceNote?: string;
  invoiceAttachedAt?: string;
  disputeReportedByUid?: string;
  disputeReportedByUin?: string;
  disputeReportedByName?: string;
  disputeReason?: string;
  disputeEvidenceUrl?: string;
  disputeReportedAt?: string;
  disputeReportId?: string;
  adminDecision?: 'release_buyer' | 'refund_seller';
  adminResolutionNote?: string;
  resolvedByEmail?: string;
  resolvedAt?: string;
  completedAt?: string;
  createdAt: string;
  isMock?: boolean;
}

export interface AdminReport {
  id: string;
  reporterUin: string;
  targetType: string;
  targetId: string;
  targetTitle: string;
  reason: string;
  status: 'Open' | 'Resolved' | 'Dismissed';
  createdAt: string;
}

export interface EconomicCategoryDef {
  id: number;
  name: string;
  pct: number;
  karamPerMonth: number;
  typicalTimeCovered: string;
  paymentType: string;
  example: string;
}

export interface AdminConfig {
  karamToUsd: number; // default 16
  usdToSar: number; // default 3.75
  monthlyServiceFeePct: number; // 1%
  techFeePct: number; // 10%
  monthlyBasketWorkdays: number; // default 22
  monthlyBasketDailyHours: number; // default 4
  monthlyBasketAppreciation: number; // default 5
  monthlyBasketAvailability: number; // default 5
  basketCategories: EconomicCategoryDef[];
  delegates: {
    uid: string;
    uin: string;
    email: string;
    name: string;
    permissions: string[];
    votesForActingCeo: string[];
    isMock?: boolean;
  }[];
  adminAbsent: boolean;
  absenceReturnDate?: string;
  successorEmail?: string;
  actingCeoEmail?: string;
  mockDataDisabled?: boolean;
  blockedAreas?: { countries: string[]; cities: string[]; families: string[] };
  mutedUins?: string[];
  adminInbox?: { id: string; fromUin: string; fromName: string; message: string; createdAt: string }[];
  platformVersion?: string;
}

export interface NewsReply {
  id: string;
  authorUid: string;
  authorUin: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  media?: MediaAttachment;
  taggedUids: string[];
  likes: string[];
  dislikes: string[];
  editLog?: EditLogEntry[];
  createdAt: string;
}

export interface NewsComment {
  id: string;
  authorUid: string;
  authorUin: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  media?: MediaAttachment;
  taggedUids: string[];
  likes: string[];
  dislikes: string[];
  editLog?: EditLogEntry[];
  replies: NewsReply[];
  createdAt: string;
}

export type NewsLawSource =
  | 'Akrmna.com'
  | 'Akrmna.org'
  | 'Peace Majority Law'
  | 'Peace Sovereign Law'
  | 'Other Law Source';

export interface NewsLawReference {
  id: string;
  source: NewsLawSource;
  title: string;
  url?: string;
  peaceRecordId?: string;
  peaceLevel?: PeaceLevel;
  addedByUid: string;
  addedByUin: string;
  addedByName: string;
  createdAt: string;
}

export interface NewsDonationEntry {
  id: string;
  donorUid: string;
  donorUin: string;
  donorName: string;
  amountKaram: number;
  note?: string;
  createdAt: string;
}

export interface NewsJudicialRuling {
  id: string;
  judgeUid: string;
  judgeUin: string;
  judgeName: string;
  judgeRole: 'AssignedJudge' | 'ElectedLeaderCourt';
  benchSeatLabel?: string;
  verdict: string;
  reasoning: string;
  lawReferences?: NewsLawReference[];
  createdAt: string;
}

export interface EmergencyResponseLogEntry {
  id: string;
  responderUid: string;
  responderUin: string;
  responderName: string;
  responderRole: string;
  note?: string;
  respondedAt: string;
}

export interface NewsPost {
  id: string;
  ownerUid: string;
  ownerUin: string;
  ownerName: string;
  ownerAvatar?: string;
  title: string;
  text: string;
  category: string;
  scope: AreaScope;
  country: string;
  city: string;
  district: string;
  lat: number;
  lng: number;
  isEmergency?: boolean;
  emergencyStatus?: 'active' | 'responded';
  emergencyTarget?: 'self' | 'other';
  respondedByUid?: string;
  respondedByName?: string;
  respondedByUin?: string;
  respondedByRole?: string;
  respondedAt?: string;
  emergencyResponseLogs?: EmergencyResponseLogEntry[];
  media?: MediaAttachment;
  editLog?: EditLogEntry[];
  votesFor: string[];
  votesAgainst: string[];
  comments: NewsComment[];
  pinId?: string;
  witnessUids?: string[];
  responsibleUid?: string;
  responsibleUin?: string;
  responsibleName?: string;
  donationGoalKaram?: number;
  donationsTotalKaram?: number;
  donations?: NewsDonationEntry[];
  lawReferences?: NewsLawReference[];
  judicialEscalation?: {
    mode: 'assigned_judge' | 'court';
    assignedJudgeUid?: string;
    assignedJudgeUin?: string;
    assignedJudgeName?: string;
    courtRecordId?: string;
    courtLevel?: PeaceLevel;
    escalatedByUid: string;
    escalatedByName: string;
    reason: string;
    escalatedAt: string;
  };
  judicialRulings?: NewsJudicialRuling[];
  createdAt: string;
  isMock?: boolean;
}

export interface PostBookmark {
  id: string;
  section: NavSection;
  itemId: string;
  title: string;
  summary?: string;
  createdAt: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  buttonLabel?: string;
  buttonUrl?: string;
  isActive: boolean;
  createdByUid: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export type DecisionEntryType = 'Question' | 'Problem' | 'Solution' | 'Suggestion';

export interface DecisionOpinion {
  id: string;
  authorUid: string;
  authorUin: string;
  authorName: string;
  text: string;
  agreeUids: string[];
  disagreeUids: string[];
  createdAt: string;
}

export type DecisionVerdictStatus = 'Approved / Implement' | 'Rejected' | 'Needs Revision';

export interface DecisionOfficialRecord {
  status: DecisionVerdictStatus;
  note: string;
  decidedByUid: string;
  decidedByUin: string;
  decidedByName: string;
  decidedAt: string;
  agreeUids: string[];
  disagreeUids: string[];
}

export interface DecisionHistoryEntry {
  status: DecisionVerdictStatus;
  note: string;
  decidedByName: string;
  decidedAt: string;
  agreeCount: number;
  disagreeCount: number;
}

export interface DecisionEntry {
  id: string;
  scope: 'platform' | 'association';
  associationId?: string;
  associationName?: string;
  type: DecisionEntryType;
  title: string;
  description: string;
  authorUid: string;
  authorUin: string;
  authorName: string;
  opinions: DecisionOpinion[];
  officialDecision?: DecisionOfficialRecord;
  decisionHistory?: DecisionHistoryEntry[];
  status: 'Open' | 'Decided' | 'Remake Required';
  createdAt: string;
  updatedAt: string;
}

export interface PlatformVersionSnapshotData {
  adminConfig: AdminConfig;
  newsPosts: NewsPost[];
  mapPins: MapPin[];
  rooms: GroupRoom[];
  peaceRecords: PeaceRecord[];
  interestPosts: InterestPost[];
  interestResponses: InterestResponse[];
  educationLessons: EducationLesson[];
  aiFunctions: AIFunctionItem[];
  physicalProducts: PhysicalEngineeringProduct[];
  healthGuides: HealthGuide[];
  doctorProfiles: DoctorProfile[];
  associations: Association[];
  marketplaceListings: MarketplaceListing[];
  logisticsProviders: LogisticsProvider[];
  recognitions: RecognitionRecord[];
  announcements: PlatformAnnouncement[];
  decisionEntries: DecisionEntry[];
}

export interface PreviousVersionBackup {
  version: string;
  label: string;
  savedAt: string;
  savedByEmail: string;
  checksum: string;
  byteSize: number;
  counts: Record<string, number>;
  snapshot: PlatformVersionSnapshotData;
}

export interface PlatformPreviewCheckResult {
  name: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface PlatformPreviewDraft {
  version: string;
  releaseNotes: string;
  configPatch: Partial<
    Pick<
      AdminConfig,
      | 'karamToUsd'
      | 'usdToSar'
      | 'monthlyServiceFeePct'
      | 'techFeePct'
      | 'monthlyBasketWorkdays'
      | 'monthlyBasketDailyHours'
      | 'monthlyBasketAppreciation'
      | 'monthlyBasketAvailability'
      | 'adminAbsent'
    >
  >;
  announcementDraft?: {
    title: string;
    message: string;
    buttonLabel?: string;
    buttonUrl?: string;
  };
  createdAt: string;
  checksPassed?: boolean;
  checkResults?: PlatformPreviewCheckResult[];
  approvedByAdmin?: boolean;
}

export type AkrmnaPayOptionType =
  | 'Option1'
  | 'Option2'
  | 'Option3'
  | 'Option4'
  | 'Option5'
  | 'Option6';

export type AkrmnaPayLinkOptionType =
  | 'Option1'
  | 'Option2'
  | 'Option3'
  | 'Option4'
  | 'Option5';

export type CommunityFeeMode = 'none' | 'percentage' | 'fixed';

export type CommunityPayLinkStatus = 'Pending' | 'Approved' | 'Rejected' | 'Blocked';

export interface BlockedCommunityUin {
  uid?: string;
  uin: string;
  name?: string;
  reason?: string;
  blockedAt: string;
  blockedByUin?: string;
}

export interface AkrmnaPayLink {
  id: string;
  optionType: AkrmnaPayLinkOptionType;
  issuerUid: string;
  issuerUin: string;
  issuerName: string;
  receiverUin: string;
  pid?: string;
  pn?: string;
  subscriptionPlanId?: string;
  subscriptionPlanName?: string;
  amountKaram?: number;
  reference: string;
  // Community Link Generator under a Main User's PID
  isCommunityLink?: boolean;
  pidOwnerUid?: string;
  pidOwnerUin?: string;
  pidOwnerName?: string;
  allowedDomain?: string;
  platformDomain?: string;
  approvalStatus?: CommunityPayLinkStatus;
  rejectionReason?: string;
  approvedAt?: string;
  approvedByUid?: string;
  approvedByUin?: string;
  communityFeeMode?: CommunityFeeMode;
  communityFeeValue?: number;
  communityFeeKaram?: number;
  netReceiverKaram?: number;
  updatedAt?: string;
  createdAt: string;
  isMock?: boolean;
}

export type AkrmnaPayPaymentStatus = 'Pending' | 'Successful' | 'Failed' | 'Reversed';
export type AkrmnaPayServiceStatus =
  | 'NotApplicable'
  | 'Awaiting Delivery'
  | 'Delivery Submitted'
  | 'Completed'
  | 'Disputed';
export type AkrmnaPaySubscriptionStatus = 'None' | 'Active' | 'Cancelled' | 'PaymentFailed';
export type AkrmnaPayRefundStatus =
  | 'None'
  | 'NotEligibleBeforeConfirmation'
  | 'Eligible'
  | 'Examining'
  | 'RefundApproved'
  | 'RefundDenied';

export interface AkrmnaPayReceiverEntry {
  uid: string;
  uin: string;
  name: string;
  authorizedAt: string;
}

export interface AkrmnaPayPlatform {
  id: string;
  pid: string;
  ownerUid: string;
  ownerUin: string;
  ownerName: string;
  platformName: string;
  description?: string;
  platformDomain?: string;
  communityLinksEnabled?: boolean;
  communityFeeMode?: CommunityFeeMode;
  communityFeeValue?: number;
  blockedCommunityUins?: BlockedCommunityUin[];
  defaultOptionMode: 'Option1' | 'Option2' | 'Option3' | 'Option5';
  authorizedReceivers: AkrmnaPayReceiverEntry[];
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

export interface AkrmnaPayProduct {
  id: string;
  pn: string;
  pid: string;
  platformRecordId: string;
  platformOwnerUid: string;
  platformOwnerUin: string;
  receiverUid: string;
  receiverUin: string;
  receiverName: string;
  name: string;
  description?: string;
  unitPriceKaram: number;
  isUnlimited: boolean;
  inventoryQty: number;
  optionMode: 'Option1' | 'Option2';
  priceVersion: number;
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

export interface AkrmnaPaySubscriptionPlan {
  id: string;
  pid: string;
  platformRecordId: string;
  ownerUid: string;
  ownerUin: string;
  ownerName: string;
  planName: string;
  description?: string;
  priceKaram: number;
  previousPriceKaram?: number;
  priceChangedAt?: string;
  billingPeriod: 'Weekly' | 'Monthly' | 'Yearly';
  active: boolean;
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

export interface AkrmnaPaySubscription {
  id: string;
  planId: string;
  pid: string;
  platformRecordId: string;
  ownerUid: string;
  ownerUin: string;
  ownerName: string;
  subscriberUid: string;
  subscriberUin: string;
  subscriberName: string;
  planName: string;
  priceKaram: number;
  pendingNewPriceKaram?: number;
  priceChangeNotice?: string;
  billingPeriod: 'Weekly' | 'Monthly' | 'Yearly';
  status: 'Active' | 'Cancelled' | 'PaymentFailed';
  nextPaymentDate: string;
  paidThroughDate: string;
  cancelledAt?: string;
  lastError?: string;
  history: {
    tid: string;
    chargedAt: string;
    amountKaram: number;
    feeKaram: number;
    status: 'Successful' | 'Failed' | 'Cancelled';
    note: string;
  }[];
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

export interface AkrmnaPayLineItem {
  productId?: string;
  pn: string;
  productName: string;
  receiverUid: string;
  receiverUin: string;
  receiverName: string;
  quantity: number;
  unitPriceKaram: number;
  lineTotalKaram: number;
}

export interface AkrmnaPayReceiverAllocation {
  receiverUid: string;
  receiverUin: string;
  receiverName: string;
  subtotalKaram: number;
  feeKaram: number;
  refundedKaram?: number;
  ledgerTxId?: string;
}

export interface AkrmnaPayTransaction {
  id: string;
  tid: string;
  optionType: AkrmnaPayOptionType;
  pid?: string;
  platformRecordId?: string;
  payLinkId?: string;
  issuerUin?: string;
  senderUid: string;
  senderUin: string;
  senderName: string;
  receiverUid?: string;
  receiverUin: string;
  receiverName: string;
  receiverAllocations: AkrmnaPayReceiverAllocation[];
  items: AkrmnaPayLineItem[];
  purpose: string;
  subtotalKaram: number;
  feeKaram: number;
  totalAmountKaram: number;
  paymentStatus: AkrmnaPayPaymentStatus;
  serviceStatus: AkrmnaPayServiceStatus;
  serviceConfirmation?: 'Pending' | 'Confirmed' | 'Disputed';
  deliveryNote?: string;
  deliverySubmittedAt?: string;
  serviceConfirmedAt?: string;
  subscriptionId?: string;
  subscriptionStatus: AkrmnaPaySubscriptionStatus;
  refundStatus: AkrmnaPayRefundStatus;
  refundReason?: string;
  // Community PID link split tracking
  isCommunityPidLink?: boolean;
  pidOwnerUid?: string;
  pidOwnerUin?: string;
  allowedDomain?: string;
  communityFeeMode?: CommunityFeeMode;
  communityFeeValue?: number;
  communityFeeKaram?: number;
  netReceiverKaram?: number;
  communityFeeLedgerTxId?: string;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

export interface PrintedKaramVoucher {
  id: string;
  voucherHash: string;
  maskedHint: string;
  issuerUid: string;
  issuerUin: string;
  issuerName: string;
  amountKaram: number;
  status: 'Issued' | 'Redeemed';
  issuedAt: string;
  redeemedByUid?: string;
  redeemedByUin?: string;
  redeemedByName?: string;
  redeemedAt?: string;
  localReferenceCode?: string;
}

export type GuideSectionId =
  | 'general'
  | 'map'
  | 'news'
  | 'schedule'
  | 'peace'
  | 'networking'
  | 'education'
  | 'technology'
  | 'health'
  | 'associations'
  | 'marketplace'
  | 'travel'
  | 'qa_services'
  | 'bank'
  | 'admin';

export interface GuideSectionOverride {
  sectionId: GuideSectionId;
  videoUrl?: string;
  videoTitle?: string;
  videoDescription?: string;
  videoUpdatedAt?: string;
  guideNote?: string;
  guideUpdatedAt?: string;
}

export interface PlatformGuideConfig {
  guidesUpdatedAt: string;
  sections: Partial<Record<GuideSectionId, GuideSectionOverride>>;
}

// ---------------------------------------------------------------------------
// Akrmna Quality Assurance & Hands-On Services
// ---------------------------------------------------------------------------

export type QaCategory = 'Materials' | 'Engineering' | 'Programming' | 'Healthcare';

export type QaWorkflowStatus =
  | 'Draft'
  | 'SubmittedForReview'
  | 'ChangesRequested'
  | 'Approved'
  | 'Rejected';

export type QaEvidenceClassification =
  | 'UnverifiedClaim'
  | 'SourcedInformation'
  | 'IndependentlyReviewed';

export type QaSubjectOutcome =
  | 'Registered'
  | 'Successful'
  | 'Failed'
  | 'Inconclusive'
  | 'Incomplete'
  | 'Withdrawn';

export type QaTestingStatus =
  | 'NotTested'
  | 'InProgress'
  | 'Completed'
  | 'InsufficientData';

export type QaRole =
  | 'Visitor'
  | 'RegisteredUser'
  | 'Contributor'
  | 'Tester'
  | 'TestSubject'
  | 'Reviewer'
  | 'Administrator';

export interface QaMaterialsFields {
  sourceNumber: string; // 1. Source Number
  materialName: string; // 2. Material Name
  sourceAndOrigin: string; // 3. Source and Origin
  extractionOrProductionMethod: string; // 4. Extraction or Production Method
  appearanceAndProperties: string; // 5. Appearance and Properties
  composition: string; // 6. Composition
  scientificPrinciples: string; // 7. Scientific Principles
  functions: string; // 8. Functions
  reactionsAndInteractions: string; // 9. Reactions and Interactions
  applicationsAndUsage: string; // 10. Applications and Usage
  requirementsAndEquipment: string; // 11. Requirements and Equipment
  measurementsAndSpecifications: string; // 12. Measurements and Specifications
  testingAndVerification: string; // 13. Testing and Verification
  precautionsAndLimitations: string; // 14. Precautions and Limitations
  storageAndPreservation: string; // 15. Storage and Preservation
  marketValue: string; // 16. Market Value
  location: string; // 17. Location
  referencesAndLastUpdated: string; // 18. References and Last Updated
  practicalImplementationVideoUrl: string; // 19. Practical Implementation Video URL
}

export interface QaEngineeringFields {
  sourceNumber: string; // 1. Source Number
  productName: string; // 2. Product Name
  componentsAndMaterials: string; // 3. Components and Materials
  assemblyAndManufacturingMethod: string; // 4. Assembly and Manufacturing Method
  appearanceAndDesign: string; // 5. Appearance and Design
  scientificPrinciples: string; // 6. Scientific Principles
  functions: string; // 7. Functions
  reactionsAndInteractions: string; // 8. Reactions and Interactions
  applicationsAndUsage: string; // 9. Applications and Usage
  requirementsAndEquipment: string; // 10. Requirements and Equipment
  measurementsAndSpecifications: string; // 11. Measurements and Specifications
  testingAndVerification: string; // 12. Testing and Verification
  precautionsAndLimitations: string; // 13. Precautions and Limitations
  maintenanceAndRepair: string; // 14. Maintenance and Repair
  marketValue: string; // 15. Market Value
  location: string; // 16. Location
  referencesAndLastUpdated: string; // 17. References and Last Updated
  practicalImplementationVideoUrl: string; // 18. Practical Implementation Video URL
}

export interface QaProgrammingFields {
  sourceNumber: string; // 1. Source Number
  programName: string; // 2. Program Name
  programmingLanguageAndSourceCode: string; // 3. Programming Language and Source Code
  installationAndConfiguration: string; // 4. Installation and Configuration
  appearanceAndInterface: string; // 5. Appearance and Interface
  scientificAndComputationalPrinciples: string; // 6. Scientific and Computational Principles
  functions: string; // 7. Functions
  interactionsAndDependencies: string; // 8. Interactions and Dependencies
  applicationsAndUsage: string; // 9. Applications and Usage
  systemRequirements: string; // 10. System Requirements
  parametersAndSpecifications: string; // 11. Parameters and Specifications
  testingAndVerification: string; // 12. Testing and Verification
  precautionsSecurityAndLimitations: string; // 13. Precautions, Security, and Limitations
  maintenanceAndUpdates: string; // 14. Maintenance and Updates
  marketValue: string; // 15. Market Value
  location: string; // 16. Location
  referencesAndLastUpdated: string; // 17. References and Last Updated
  practicalImplementationVideoUrl: string; // 18. Practical Implementation Video URL
}

export interface QaHealthcareFields {
  sourceNumber: string; // 1. Source Number
  conditionName: string; // 2. Condition Name
  causesAndRiskFactors: string; // 3. Causes and Risk Factors
  symptomsAndDiagnosis: string; // 4. Symptoms and Diagnosis
  availableTreatments: string; // 5. Available Treatments
  treatmentImplementationByQualifiedProfessionals: string; // 6. Treatment Implementation by Qualified Professionals
  appearanceAndClinicalIndicators: string; // 7. Appearance and Clinical Indicators
  biologicalAndScientificPrinciples: string; // 8. Biological and Scientific Principles
  treatmentFunctions: string; // 9. Treatment Functions
  treatmentInteractionsAndResponses: string; // 10. Treatment Interactions and Responses
  applicationsAndIndications: string; // 11. Applications and Indications
  requirementsAndMedicalEquipment: string; // 12. Requirements and Medical Equipment
  measurementsAndClinicalParameters: string; // 13. Measurements and Clinical Parameters
  testingAndTreatmentEffectiveness: string; // 14. Testing and Treatment Effectiveness
  precautionsContraindicationsAndLimitations: string; // 15. Precautions, Contraindications, and Limitations
  recoveryAndFollowUp: string; // 16. Recovery and Follow-up
  treatmentCostsAndAvailability: string; // 17. Treatment Costs and Availability
  location: string; // 18. Location
  clinicalReferencesAndLastUpdated: string; // 19. Clinical References and Last Updated
  practicalImplementationVideoUrl: string; // 20. Practical Implementation Video URL
}

export type QaCategoryFieldsUnion =
  | QaMaterialsFields
  | QaEngineeringFields
  | QaProgrammingFields
  | QaHealthcareFields;

export interface QaPatentRecord {
  checkedAt?: string;
  isPatented: boolean;
  patentStatusLabel: string;
  patentOwnerName: string;
  patentOwnerUid?: string;
  patentOwnerUin?: string;
  patentNumberOrRef?: string;
  patentSummary?: string;
  royaltySharePct: number;
  patentSource: 'external' | 'creator_claimed' | 'unpatented';
  claimedByAuthor?: boolean;
}

export interface QaResearchEntry {
  id: string;
  sourceNumber: string;
  category: QaCategory;
  name: string;
  usageSummary: string;
  location: string;
  marketValue: string;
  marketValueNumeric?: number;
  fields: QaCategoryFieldsUnion;
  linkedSourceNumbers: string[];
  workflowStatus: QaWorkflowStatus;
  evidenceClassification: QaEvidenceClassification;
  ethicalReviewConfirmed?: boolean;
  ethicalReviewNote?: string;
  addedValueScore: number; // 1-10 Researcher added-value multiplier
  studentCompletionFeeKaram: number; // Karam paid by student completing the study -> Researcher
  completionCount: number;
  totalFundedKaram: number;
  patentInfo?: QaPatentRecord;
  authorUid: string;
  authorUin: string;
  authorName: string;
  lastUpdated: string;
  createdAt: string;
  isMock?: boolean;
}

export interface QaTestingProject {
  id: string;
  entryId: string;
  entrySourceNumber: string;
  entryName: string;
  category: QaCategory;
  title: string;
  testingMethodology: string; // QA Field 1
  examinationPeriod: string; // QA Field 2 (start/end or window)
  examStartDate: string;
  examEndDate?: string;
  eligibilityCriteria: string;
  testingStatus: QaTestingStatus;
  preRegistrationLocked: boolean;
  preRegistrationLockedAt?: string;
  applicationsOpen?: boolean;
  subjectRewardKaram?: number; // Determined by Administrator for this examination
  partialRewardPct?: number; // 0..100 predefined partial participation reward %
  withdrawalRewardPct?: number; // 0..100 predefined withdrawal participation reward %
  rewardTermsSummary?: string;
  rewardEthicallyReviewed?: boolean; // Required for Healthcare to prevent undue influence
  ethicalRewardReviewNote?: string;
  rewardConfiguredByUid?: string;
  rewardConfiguredByName?: string;
  rewardConfiguredAt?: string;
  isPublished: boolean;
  publishedAt?: string;
  testerUid: string;
  testerUin: string;
  testerName: string;
  supportingProofUrl?: string; // QA Field 9
  testerNotes: string; // QA Field 11
  reviewerNotes?: string; // QA Field 12
  overallConclusion: string; // QA Field 13
  ethicalApprovalRef?: string;
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

export interface QaTestSubject {
  id: string;
  projectId: string;
  entryId: string;
  subjectCode: string; // Public non-PII identifier e.g. SUBJ-MAT-001
  applicationId?: string;
  agreedRewardKaram?: number;
  partialRewardPct?: number;
  withdrawalRewardPct?: number;
  participationRequirementsFulfilled?: boolean;
  awardedKaram?: number;
  rewardStatus?: 'PendingTesting' | 'Eligible' | 'NoReward' | 'FullReward' | 'PartialReward' | 'WithdrawalAdjusted';
  rewardClaimed?: boolean;
  preRegistered: boolean;
  locked: boolean;
  status: QaSubjectOutcome;
  outcomeSummary?: string;
  recordedByUid?: string;
  recordedByUin?: string;
  recordedAt?: string;
  createdAt: string;
  isMock?: boolean;
}

export interface QaSubjectPrivateContact {
  id: string;
  subjectId: string;
  subjectCode: string;
  projectId: string;
  entryId: string;
  applicationId?: string;
  subjectUid?: string;
  testerUid: string;
  fullName: string;
  contactChannel: string; // Restricted phone/email/verified UIN handle
  eligibilityInfo?: string; // Minimal necessary eligibility/health screening text
  consentGiven: boolean;
  consentNote?: string;
  allowPublicAttribution: boolean;
  medicalPrivacyRestricted: boolean;
  updatedAt: string;
  createdAt: string;
  isMock?: boolean;
}

export interface QaTestResult {
  id: string;
  projectId: string;
  entryId: string;
  registeredCount: number; // QA Field 3
  successfulCount: number; // QA Field 4
  failedCount: number; // QA Field 5
  inconclusiveCount: number; // QA Field 6
  incompleteCount: number;
  withdrawnCount: number;
  supportingProofUrl?: string; // QA Field 9
  isPublished: boolean;
  publishedAt?: string;
  recordedByUid: string;
  recordedByUin: string;
  recordedByName: string;
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

export interface QaTestimony {
  id: string;
  projectId: string;
  entryId: string;
  authorType: 'Subject' | 'Tester';
  subjectCode?: string;
  displayLabel: string; // Public safe handle or Subject Code (never leaks unconsented PII)
  authorUid: string;
  authorUin: string;
  statement: string;
  verificationUrl?: string;
  hasConsentedContact: boolean;
  consentVerifiedByReviewer?: boolean;
  createdAt: string;
  isMock?: boolean;
}

export interface QaReviewRecord {
  id: string;
  entryId: string;
  projectId?: string;
  reviewerUid: string;
  reviewerUin: string;
  reviewerName: string;
  decision: 'Approved' | 'ChangesRequested' | 'Rejected';
  classificationGranted: QaEvidenceClassification;
  notes: string;
  createdAt: string;
  isMock?: boolean;
}

export interface QaRevisionEntry {
  id: string;
  targetType: 'entry' | 'project' | 'result';
  targetId: string;
  entryId: string;
  fieldChanged: string;
  previousValue: string;
  newValue: string;
  reason: string;
  editorUid: string;
  editorUin: string;
  editorName: string;
  createdAt: string;
}

export interface QaAuditLogEntry {
  id: string;
  action: string;
  targetType:
    | 'entry'
    | 'project'
    | 'subject'
    | 'result'
    | 'testimony'
    | 'review'
    | 'role'
    | 'completion'
    | 'patent'
    | 'contribution'
    | 'invention'
    | 'license'
    | 'royalty'
    | 'certificate'
    | 'application'
    | 'subject_reward';
  targetId: string;
  actorUid: string;
  actorUin: string;
  actorName: string;
  summary: string;
  createdAt: string;
}

export interface QaRoleAssignment {
  uid: string;
  uin: string;
  displayName: string;
  roles: QaRole[];
  grantedByUid: string;
  grantedByName: string;
  updatedAt: string;
}

export interface QaStudentCompletion {
  id: string;
  entryId: string;
  entrySourceNumber: string;
  entryName: string;
  studentUid: string;
  studentUin: string;
  studentName: string;
  authorUid: string;
  authorUin: string;
  authorName: string;
  addedValueScore: number;
  feeKaram: number;
  ledgerTxId?: string;
  reflectionNote?: string;
  completedAt: string;
}

// ---------------------------------------------------------------------------
// 16. Student Research Funding & Karam Rewards
// ---------------------------------------------------------------------------

export type QaKaramCriterionKey =
  | 'accuracy'
  | 'originality'
  | 'completeness'
  | 'practicalValue'
  | 'verification'
  | 'improvement'
  | 'qualityAssurance';

export interface QaKaramEvaluationScores {
  accuracy: number; // 0-10
  originality: number; // 0-10
  completeness: number; // 0-10
  practicalValue: number; // 0-10
  verification: number; // 0-10
  improvement: number; // 0-10
  qualityAssurance: number; // 0-10
}

export interface QaKaramEvaluationConfig {
  id: string;
  weights: Record<QaKaramCriterionKey, number>; // percentage or relative weights
  maxRewardKaram: number; // cap per approved contribution
  minRewardKaram: number;
  minWeightedScoreToApprove: number; // e.g. 5.0 out of 10
  practicalCompetencyBonusKaram: number;
  updatedByUid: string;
  updatedByName: string;
  updatedAt: string;
}

export type QaContributionKind =
  | 'Information'
  | 'ScientificExplanation'
  | 'References'
  | 'PracticalInstructions'
  | 'TestingEvidence';

export interface QaResearchContribution {
  id: string;
  entryId: string;
  entrySourceNumber: string;
  entryName: string;
  category: QaCategory;
  contributorUid: string;
  contributorUin: string;
  contributorName: string;
  contributionKind: QaContributionKind;
  targetFieldKeys: string[]; // which entry fields this contribution improves or completes
  title: string;
  content: string;
  scientificExplanation?: string;
  referencesText?: string;
  practicalInstructions?: string;
  testingEvidenceUrl?: string;
  status: 'SubmittedForReview' | 'ChangesRequested' | 'Approved' | 'Rejected';
  evaluationScores?: QaKaramEvaluationScores;
  weightedScore?: number; // 0..10 computed from admin evaluation rules (never word count)
  rewardKaram: number;
  rewardClaimed: boolean;
  rewardClaimedAt?: string;
  ledgerTxId?: string;
  practicalAssessmentResult?: 'Passed' | 'NotApplicable' | 'NeedsImprovement';
  practicalExamScore?: number; // 0..100
  reviewerUid?: string;
  reviewerUin?: string;
  reviewerName?: string;
  reviewerNotes?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

// ---------------------------------------------------------------------------
// 17. Internal Akrmna Patent Checking & 20% Innovation Revenue
// ---------------------------------------------------------------------------

export type QaPatentStatus =
  | 'Existing Invention'
  | 'Potentially Original'
  | 'Requires Examination'
  | 'Patent Application Submitted'
  | 'Patent Granted';

export interface QaSimilarInventionRef {
  title: string;
  referenceNumber: string;
  ownerOrAssignee: string;
  sourceName: string; // Strictly internal Akrmna registries
  comparisonNote: string;
  url?: string;
}

export interface QaSupportingReference {
  title: string;
  source: string;
  url?: string;
}

export interface QaCoInventor {
  uid?: string;
  uin: string;
  name: string;
  sharePct: number; // Must total 100 across inventors
}

export interface QaInventionRecord {
  id: string;
  entryId: string;
  entrySourceNumber: string;
  entryName: string;
  category: QaCategory;
  inventorUid: string;
  inventorUin: string;
  inventorName: string;
  coInventors: QaCoInventor[]; // sums to 100%
  contributorUids: string[]; // uids allowed confidential read access
  title: string;
  technicalSummary: string;
  noveltyClaims: string;
  isConfidential: boolean; // pre-publication confidentiality flag
  patentStatus: QaPatentStatus;
  originalityAssessment: string;
  similarInventions: QaSimilarInventionRef[];
  supportingReferences: QaSupportingReference[];
  saipSearchQueryUrl: string;
  saipChecked: boolean;
  legalNoticeAccepted: boolean;
  independentVerified: boolean;
  independentVerifierUid?: string;
  independentVerifierName?: string;
  independentVerificationNotes?: string;
  filingOrGrantNumber?: string;
  verifiedAt?: string;
  checkedAt: string;
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

export interface QaLicenseAgreement {
  id: string;
  inventionId: string;
  entryId: string;
  entrySourceNumber: string;
  inventionTitle: string;
  legalProtectionStatus: QaPatentStatus;
  licenseeUid?: string;
  licenseeUin: string;
  licenseeName: string;
  agreementRef: string;
  eligibleRevenueDefinition: string; // Explicitly defines eligible commercial revenue before licensing
  royaltyRatePct: 20; // Proposed Akrmna 20% commercial policy
  status: 'PendingAuthorization' | 'Active' | 'Suspended' | 'Terminated';
  authorizedByUid?: string;
  authorizedByName?: string;
  licenseeContractAccepted: boolean;
  totalEligibleRevenueUsd: number;
  totalEligibleRevenueKaram: number;
  totalInventor20PctUsd: number;
  totalInventor20PctKaram: number;
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

export interface QaRoyaltySplitLine {
  uid?: string;
  uin: string;
  name: string;
  sharePct: number;
  amountKaram: number;
  amountUsd: number;
}

export interface QaRoyaltyPayout {
  id: string;
  licenseId: string;
  inventionId: string;
  entryId: string;
  entrySourceNumber: string;
  payerUid: string;
  payerUin: string;
  payerName: string;
  eligibleRevenueKaram: number;
  eligibleRevenueUsd: number;
  royaltySharePct: 20;
  totalInventor20PctKaram: number;
  totalInventor20PctUsd: number;
  splits: QaRoyaltySplitLine[];
  ledgerTxIds: string[];
  notes: string;
  createdAt: string;
  isMock?: boolean;
}

// ---------------------------------------------------------------------------
// 18. Student Certification System
// ---------------------------------------------------------------------------

export type QaCertificateCategory =
  | 'Materials Research Certificate'
  | 'Engineering Research Certificate'
  | 'Programming Research Certificate'
  | 'Healthcare Research Certificate'
  | 'Practical Implementation Certificate'
  | 'Research Innovation Certificate';

export type QaCertificateDistinction =
  | 'Research Completion'
  | 'Practical Competency'
  | 'Original Innovation';

export interface QaCertificate {
  id: string;
  certificateNumber: string;
  studentUid: string;
  studentUin: string;
  studentName: string;
  certificateCategory: QaCertificateCategory;
  distinctionType: QaCertificateDistinction;
  entryId: string;
  entryName: string;
  sourceNumber: string;
  contributionId?: string;
  inventionId?: string;
  contributionDescription: string;
  qaScore: number; // Quality Assurance Score (%)
  practicalExamResult?: string; // Distinguished from research completion when applicable
  certificationDate: string;
  issuingOrganization: 'Akrmna';
  verificationUrl: string;
  status: 'Active' | 'Revoked' | 'PendingVerification';
  verifiedByUid: string;
  verifiedByName: string;
  medicalDisclaimer?: string;
  credentialDisclaimer: string;
  createdAt: string;
  isMock?: boolean;
}

// ---------------------------------------------------------------------------
// 21 & 22. Test Subject Application System & Participation Karam Rewards
// ---------------------------------------------------------------------------

export type QaSubjectApplicationStatus = 'Pending' | 'Approved' | 'Rejected' | 'Withdrawn';

export type QaSubjectRewardRuleApplied =
  | 'ApplicationSubmitted'
  | 'ApplicationApproved'
  | 'SuccessfulTest'
  | 'FailedTest'
  | 'InconclusiveFulfilled'
  | 'InconclusiveUnfulfilled'
  | 'PartialParticipation'
  | 'WithdrawalTerms';

export interface QaSubjectApplication {
  id: string;
  applicationCode: string;
  entryId: string;
  entrySourceNumber: string;
  entryName: string;
  category: QaCategory;
  projectId: string;
  projectTitle: string;
  testerUid: string;
  applicantUid: string;
  applicantUin: string;
  applicationDate: string;
  status: QaSubjectApplicationStatus;
  consentAgreed: boolean;
  healthcareMinimalDataConfirmed?: boolean;
  rejectionReason?: string;
  withdrawalReason?: string;
  reviewedByUid?: string;
  reviewedByUin?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  assignedSubjectId?: string;
  assignedSubjectCode?: string;
  agreedRewardKaram: number;
  partialRewardPct: number;
  withdrawalRewardPct: number;
  ethicalRewardReviewed: boolean;
  outcomeRecorded?: QaSubjectOutcome;
  participationRequirementsFulfilled?: boolean;
  awardedKaram: number;
  rewardRuleApplied: QaSubjectRewardRuleApplied;
  rewardClaimed: boolean;
  rewardClaimedAt?: string;
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

// ---------------------------------------------------------------------------
// 23. Private Direct Messages & User Mute Controls
// ---------------------------------------------------------------------------

export interface PrivateMessage {
  id: string;
  threadId: string; // sorted `${minUid}__${maxUid}`
  participants: string[]; // exactly 2 uids
  senderUid: string;
  senderUin: string;
  senderName: string;
  receiverUid: string;
  receiverUin: string;
  receiverName: string;
  text: string;
  readByReceiver: boolean;
  createdAt: string;
  isMock?: boolean;
}

// ---------------------------------------------------------------------------
// 24. The Travel: Travel Requests, Travel Agency Associations & Offers
// ---------------------------------------------------------------------------

export type TravelRequestStatus = 'Open' | 'Approved' | 'Completed' | 'Cancelled';
export type TravelOfferStatus = 'Pending' | 'Approved' | 'Declined' | 'Withdrawn';

export interface TravelRequest {
  id: string;
  requesterUid: string;
  requesterUin: string;
  requesterName: string;
  origin?: string;
  destination: string;
  budgetKaram: number;
  budgetUsd?: number;
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  travelersCount: number;
  requirements: string;
  status: TravelRequestStatus;
  acceptedOfferId?: string;
  acceptedAgencyId?: string;
  acceptedAgencyName?: string;
  acceptedAgencyOwnerUid?: string;
  acceptedAgencyOwnerUin?: string;
  recognitionId?: string;
  recognitionSentiment?: 'good' | 'bad';
  recognitionComment?: string;
  recognitionSubmittedAt?: string;
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

export interface TravelOffer {
  id: string;
  requestId: string;
  requesterUid: string;
  requesterUin: string;
  requesterName: string;
  agencyId: string;
  agencyName: string;
  agencyBin?: string;
  agencyOwnerUid: string;
  agencyOwnerUin: string;
  agencyOwnerName: string;
  quotedPriceKaram: number;
  servicesSummary: string;
  itineraryNotes?: string;
  inclusions?: string;
  contactPhone?: string;
  contactEmail?: string;
  officeAddress?: string;
  websiteOrLink?: string;
  status: TravelOfferStatus;
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}

// ---------------------------------------------------------------------------
// 25. Person Location Locator & Director
// ---------------------------------------------------------------------------

export type PersonLocationVisibility = 'Individual' | 'District' | 'City' | 'Country' | 'Global';

export interface PersonLocation {
  uid: string;
  uin: string;
  displayName: string;
  avatarUrl?: string;
  roles?: string[];
  isVerified?: boolean;
  basicBio: string;
  lookingFor: string;
  inReturnFor: string;
  visibility: PersonLocationVisibility;
  targetViewerUid?: string;
  targetViewerUin?: string;
  targetViewerName?: string;
  country: string;
  city: string;
  district: string;
  lat: number;
  lng: number;
  accuracyMeters?: number;
  createdAt: string;
  updatedAt: string;
  isMock?: boolean;
}


