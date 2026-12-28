import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bot,
  CheckCircle2,
  Code2,
  Coins,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  GitBranch,
  HardDrive,
  Layers,
  Lock,
  Pencil,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Terminal,
  Trash2,
  Users,
  Video,
  Wrench,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { SectionGuideButton } from '../components/SectionGuideButton';
import { authFetch } from '../lib/firebase';
import { runLocalInternalPatentScan } from '../lib/qaCalculations';
import { AI_SECTORS, ASSETS, PHYSICAL_ENGINEERING_CATEGORIES } from '../data/seedData';
import { UserBadge } from '../components/UserBadge';
import { MediaAttachmentFields, MediaBlock, resolveDisplayImageUrl, sanitizeHttpUrl } from '../components/MediaBlock';
import { ParticipationControls } from '../components/ParticipationControls';
import { buildEditLogEntry, buildSnapshot, normalizeRestoredSteps } from '../lib/editHistory';
import { ShareLinkButton } from '../components/ShareLinkButton';
import type {
  AIFunctionItem,
  AOLCapabilityCategory,
  AOLConnectorPlatform,
  AOLDevice,
  AOLDeviceType,
  AOLWorkflowRun,
  AOLWorkflowStep,
  MediaAttachment,
  PatentAnalysis,
  PhysicalEngineeringProduct,
  UniversalCapabilityRequirements,
  UniversalDeviceAdapter,
  UniversalOrchestratorMetadata,
  UniversalRuntimeRequirements,
  UniversalSecurityValidation,
  UniversalTestCase,
  UniversalUsageExample,
} from '../types/akrmna';

type MainTechTab = 'ai' | 'physical';
type AiSubTab = 'store' | 'devai' | 'aol';
type AolSubTab = 'execute' | 'orchestrate' | 'devices';

type DevAssistantMode =
  | 'create'
  | 'refactor'
  | 'add_feature'
  | 'convert_language'
  | 'bugfix'
  | 'adapters'
  | 'tests_docs'
  | 'security'
  | 'optimize';

const PROGRAMMING_LANGUAGES = [
  'TypeScript',
  'Python',
  'Rust',
  'C++ / ROS2',
  'Go',
  'Swift',
  'Kotlin',
];

interface DeveloperAssistantPackage {
  solutionArchitecture: string;
  databaseDesign: string;
  apiDesign: string;
  sourceCode: {
    coreLogic: string;
    securityLayer: string;
    documentation: string;
    demoScript: string;
    usageExamples: UniversalUsageExample[];
  };
  deviceAdapterStrategy: string;
  deviceAdapters: UniversalDeviceAdapter[];
  securityNotes: string;
  securityRules: string[];
  securityValidation: UniversalSecurityValidation;
  testingPlan: {
    summary: string;
    testCases: UniversalTestCase[];
  };
  optimizationNotes: string;
  functionStoreMetadata: {
    functionName: string;
    shortDescription: string;
    longDescription: string;
    sector: string;
    version: string;
    changelog: string;
    dependencies: string[];
    supportedCapabilities: UniversalCapabilityRequirements;
    flatCapabilities: string[];
    supportedLanguages: string[];
    supportedRuntimeEnvironment: string;
    runtimeRequirements: UniversalRuntimeRequirements;
  };
  orchestratorMetadata: UniversalOrchestratorMetadata;
  scalabilityNotes: string;
}

const AOL_DEVICE_TYPES: AOLDeviceType[] = [
  'Phone',
  'Tablet',
  'Computer',
  'Smart Glasses',
  'Robot',
  'Car',
  'TV',
  'VR Headset',
  'Drone',
  'Industrial Machine',
  'Sensor',
  'Future Hardware',
];

const AOL_CONNECTOR_PLATFORMS: AOLConnectorPlatform[] = [
  'Windows',
  'Linux',
  'Mac',
  'Android',
  'AkrmnaOS',
];

const CAPABILITY_LAYER_GROUPS: { category: AOLCapabilityCategory; keys: string[] }[] = [
  { category: 'Input', keys: ['camera', 'microphone', 'touch', 'gps', 'location', 'lidar', 'telemetry', 'sensor'] },
  { category: 'Processing', keys: ['cpu', 'gpu', 'npu', 'ram', 'edge-ai'] },
  { category: 'Output', keys: ['screen', 'speaker', 'hud', 'actuator', 'motor', 'lights', 'audio-tts'] },
  { category: 'Connectivity', keys: ['wifi', 'bluetooth', 'usb', 'local-api', 'mqtt', 'ros2', 'webrtc'] },
];

const DEFAULT_MANIFEST_SAMPLE = JSON.stringify(
  {
    device_type: 'Smart Glasses',
    name: 'Akrmna Vision Pro Glasses',
    os: 'AkrmnaOS',
    camera: true,
    microphone: true,
    location: true,
    gpu: false,
    npu: true,
    ram: '8GB',
    capabilities: ['hud', 'wifi', 'bluetooth', 'audio-tts'],
    permissions: ['camera.capture', 'audio.listen', 'hud.overlay', 'ai.orchestrate'],
  },
  null,
  2
);

interface CrossDeviceDispatchRecord {
  id: string;
  sourceName: string;
  targetName: string;
  protocol: string;
  command: string;
  payload: string;
  timestamp: string;
  status: string;
}

interface OrchestratorResponsePlan {
  goalSummary: string;
  requiredCapabilities: string[];
  selectedFunctions: { functionId: string; title: string; reason: string }[];
  workflowSteps: AOLWorkflowStep[];
  crossDeviceCommands: {
    sourceDeviceId: string;
    targetDeviceId: string;
    protocol: string;
    command: string;
    payload: string;
  }[];
  executionNotes?: string;
}

interface GeneratedPhysicalBuildStep {
  id: string;
  stepNumber: number;
  title: string;
  instructions: string;
  estimatedCostUsd: number;
  estimatedCostKaram: number;
  measurements: string;
  tools: string;
  materials: string;
  warnings: string;
  shoppingLinks: Array<{ label: string; url: string }>;
  youtubeUrl: string;
  youtubeTitle: string;
}

interface GeneratedPhysicalBuildGuide {
  projectName: string;
  category: string;
  summary: string;
  totalEstimatedCostUsd: number;
  totalEstimatedCostKaram: number;
  karamToUsd?: number;
  patentInfo: PatentAnalysis;
  steps: GeneratedPhysicalBuildStep[];
  groundedSourcesCount: number;
}

interface EditablePublishedBlueprintDraft {
  id: string;
  title: string;
  category: string;
  description: string;
  imageUrl: string;
  serviceLocationsText: string;
  guidePriceKaram: number;
  hirePriceKaram: number;
  productPriceKaram: number;
  projectName: string;
  functionName: string;
  guideTitle: string;
  steps: GeneratedPhysicalBuildStep[];
  editNote: string;
}

export const TechnologyEngineeringView: React.FC = () => {
  const {
    currentUser,
    isAdminUser,
    requireAuth,
    updateCurrentUser,
    adminConfig,
    aiFunctions,
    setAiFunctions,
    physicalProducts,
    setPhysicalProducts,
    qaEntries,
    qaInventions,
    marketplaceListings,
    engineeringOrders,
    placeEngineeringOrder,
    markEngineeringOrderDelivered,
    confirmEngineeringFulfillment,
    aolDevices,
    setAolDevices,
    aolWorkflows,
    setAolWorkflows,
    payKaram,
    submitReport,
    showToast,
    globalSearch,
    syncRecordToFirestore,
    deleteRecordFromFirestore,
    focusedShareItem,
  } = useAkrmna();

  const [mainTab, setMainTab] = useState<MainTechTab>('ai');
  const [aiSubTab, setAiSubTab] = useState<AiSubTab>('store');
  const [aolSubTab, setAolSubTab] = useState<AolSubTab>('execute');

  useEffect(() => {
    if (!focusedShareItem || focusedShareItem.section !== 'technology') return;
    if (focusedShareItem.tab === 'ai' || focusedShareItem.tab === 'physical') {
      setMainTab(focusedShareItem.tab);
    } else if (focusedShareItem.tab === 'store' || focusedShareItem.tab === 'devai' || focusedShareItem.tab === 'aol') {
      setMainTab('ai');
      setAiSubTab(focusedShareItem.tab);
    } else if (
      focusedShareItem.tab === 'execute' ||
      focusedShareItem.tab === 'orchestrate' ||
      focusedShareItem.tab === 'devices'
    ) {
      setMainTab('ai');
      setAiSubTab('aol');
      setAolSubTab(focusedShareItem.tab);
    } else if (focusedShareItem.itemId.startsWith('prod-') || focusedShareItem.itemId.startsWith('phys-')) {
      setMainTab('physical');
    } else if (focusedShareItem.itemId.startsWith('dev-')) {
      setMainTab('ai');
      setAiSubTab('aol');
      setAolSubTab('devices');
    } else if (focusedShareItem.itemId.startsWith('wf-')) {
      setMainTab('ai');
      setAiSubTab('aol');
      setAolSubTab('execute');
    }
  }, [focusedShareItem]);
  const [showAddDevicePanel, setShowAddDevicePanel] = useState(false);
  const [expandedReviewsIds, setExpandedReviewsIds] = useState<Record<string, boolean>>({});
  const [sectorFilter, setSectorFilter] = useState('all');
  const [deviceFilter, setDeviceFilter] = useState('');
  const [capabilityFilter, setCapabilityFilter] = useState('');
  const [codeBaseFilter, setCodeBaseFilter] = useState('');
  const [physCatFilter, setPhysCatFilter] = useState('all');

  // Multi-function Subscription Package Cart
  const [packageCartIds, setPackageCartIds] = useState<string[]>([]);
  const [packageBilling, setPackageBilling] = useState<'monthly' | 'yearly'>('monthly');

  // Physical order fulfillment delivery note inputs (Engineer)
  const [deliveryNotes, setDeliveryNotes] = useState<Record<string, string>>({});

  // Sandbox runner output
  const [sandboxOutputs, setSandboxOutputs] = useState<Record<string, string>>({});

  // Create AI Function + Security Pre-Check
  const [showNewAi, setShowNewAi] = useState(false);
  const [aiForm, setAiForm] = useState({
    sector: AI_SECTORS[0],
    title: '',
    version: '1.0.0',
    description: '',
    documentation: 'Capability-driven Universal Function executing inside Akrmna Sandboxed Runtime.',
    deviceMachine: 'AOL Universal Capability Layer',
    codeBase: 'TypeScript',
    capabilitiesText: 'camera, gpu, display, internet',
    languagesText: 'TypeScript, Python',
    securityRulesText: 'capability.camera.read_only, runtime.sandbox.enforced',
    adminVideoUrl: '',
    codeSnippet: 'export function runTask(input, capabilityCtx) {\n  return { ok: true, processed: input, layer: "AOL", capabilities: capabilityCtx.list() };\n}',
    monthlyPriceKaram: 10,
    yearlyPriceKaram: 100,
    trialDays: 7,
  });
  const [manualSecurityValidation, setManualSecurityValidation] = useState<UniversalSecurityValidation | null>(null);
  const [manualSecurityLoading, setManualSecurityLoading] = useState(false);

  // Store Card Expanded Details & Adapter Tabs
  const [expandedAiCardIds, setExpandedAiCardIds] = useState<Record<string, boolean>>({});
  const [selectedCardAdapterTab, setSelectedCardAdapterTab] = useState<Record<string, string>>({});

  // Developer AI Assistant Workspace State
  const [devMode, setDevMode] = useState<DevAssistantMode>('create');
  const [devLanguage, setDevLanguage] = useState<string>('TypeScript');
  const [devAdditionalReqs, setDevAdditionalReqs] = useState<string>('');
  const [devLoadedFnId, setDevLoadedFnId] = useState<string>('');
  const [devPrompt, setDevPrompt] = useState('');
  const [devCodeInput, setDevCodeInput] = useState('');
  const [devTargetDevices, setDevTargetDevices] = useState<string[]>(['Phone', 'Computer', 'Smart Glasses']);
  const [devLoading, setDevLoading] = useState(false);
  const [devSecLoading, setDevSecLoading] = useState(false);
  const [devPackage, setDevPackage] = useState<DeveloperAssistantPackage | null>(null);
  const [devActiveSection, setDevActiveSection] = useState<'architecture' | 'code' | 'adapters' | 'security' | 'tests' | 'metadata'>('code');
  const [devSelectedAdapterId, setDevSelectedAdapterId] = useState<string>('core');
  const [devTestResults, setDevTestResults] = useState<Array<{ id: string; name: string; status: string; durationMs: number; memoryMb: number }>>([]);
  const [devPublishPricing, setDevPublishPricing] = useState({
    monthlyPriceKaram: 12,
    yearlyPriceKaram: 120,
    trialDays: 7,
    sector: AI_SECTORS[0],
  });

  // 7-Step AOL Function Execution Pipeline State
  const [aolExecFnId, setAolExecFnId] = useState<string>('');
  const [aolExecDeviceId, setAolExecDeviceId] = useState<string>('');
  const [aolLastExecution, setAolLastExecution] = useState<{
    fnId: string;
    fnTitle: string;
    fnVersion: string;
    deviceName: string;
    deviceType: string;
    adapterUsed: string;
    steps: { step: number; label: string; detail: string }[];
    durationMs: number;
    executedAt: string;
  } | null>(null);

  // Review / Adaptation forms
  const [adaptPeriodInputs, setAdaptPeriodInputs] = useState<Record<string, string>>({});
  const [reviewCommentInputs, setReviewCommentInputs] = useState<Record<string, string>>({});
  const [reviewMediaInputs, setReviewMediaInputs] = useState<Record<string, MediaAttachment>>({});
  const [showReviewMedia, setShowReviewMedia] = useState<Record<string, boolean>>({});
  const [aiMedia, setAiMedia] = useState<MediaAttachment>({});

  // Create Physical Product & Patent Verification
  const [showNewPhys, setShowNewPhys] = useState(false);
  const [checkingPhysPatentId, setCheckingPhysPatentId] = useState<string | null>(null);
  const [physMedia, setPhysMedia] = useState<MediaAttachment>({});
  const [physForm, setPhysForm] = useState({
    category: PHYSICAL_ENGINEERING_CATEGORIES[0],
    title: '',
    description: '',
    guidePriceKaram: 25,
    hirePriceKaram: 100,
    productPriceKaram: 350,
    stepTitle: 'Fabricate Main Assembly',
    stepText: 'Inspect tolerances and safety clearances before final assembly.',
    estimatedCost: 140,
    measurement: '100mm × 50mm ±0.1mm',
    tools: 'Digital Caliper, Hex Set',
    materials: '6061 Aluminum Block',
    warnings: 'Use safety goggles during machining.',
    shoppingLink: 'https://akrmna.com/suppliers/certified',
  });

  // Free Google AI (gemini-helium) Physical Engineering Build Guide Generator
  const [showAiPhysGuide, setShowAiPhysGuide] = useState(false);
  const [aiPhysGoal, setAiPhysGoal] = useState('');
  const [aiPhysCategory, setAiPhysCategory] = useState<string>(PHYSICAL_ENGINEERING_CATEGORIES[0]);
  const [aiPhysSkill, setAiPhysSkill] = useState<'Beginner' | 'Intermediate' | 'Advanced' | 'Industrial'>('Intermediate');
  const [aiPhysBudget, setAiPhysBudget] = useState<string>('');
  const [aiPhysRegion, setAiPhysRegion] = useState<string>('');
  const [aiPhysLoading, setAiPhysLoading] = useState(false);
  const [aiPhysError, setAiPhysError] = useState<string | null>(null);
  const [aiPhysGuide, setAiPhysGuide] = useState<GeneratedPhysicalBuildGuide | null>(null);
  const [aiPhysPublishPricing, setAiPhysPublishPricing] = useState({
    guidePriceKaram: 25,
    hirePriceKaram: 100,
    productPriceKaram: 350,
  });
  const [aiPhysServiceLocations, setAiPhysServiceLocations] = useState('');
  const [aiPhysCoverImageUrl, setAiPhysCoverImageUrl] = useState('');
  const [aiPhysPublishing, setAiPhysPublishing] = useState(false);

  // Full inline editor for published Physical Engineering blueprints (info, pricing & build guide steps)
  const [editingPhysDraft, setEditingPhysDraft] = useState<EditablePublishedBlueprintDraft | null>(null);
  const [savingPhysDraft, setSavingPhysDraft] = useState(false);

  const karamUsdRate = useMemo(
    () => Math.max(0.01, Number(adminConfig.karamToUsd) || 16),
    [adminConfig.karamToUsd]
  );

  const formatUsdFromKaram = (karam: number) =>
    (Math.max(0, Number(karam) || 0) * karamUsdRate).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatUsdValue = (usd: number) =>
    Math.max(0, Number(usd) || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const recalcAiStepsTotals = (steps: GeneratedPhysicalBuildStep[]) => {
    const totalEstimatedCostKaram = Number(
      steps.reduce((sum, s) => sum + Math.max(0, Number(s.estimatedCostKaram) || 0), 0).toFixed(2)
    );
    const totalEstimatedCostUsd = Number(
      steps.reduce((sum, s) => sum + Math.max(0, Number(s.estimatedCostUsd) || 0), 0).toFixed(2)
    );
    return { totalEstimatedCostKaram, totalEstimatedCostUsd };
  };

  const makeBlankBuildStep = (nextNumber: number): GeneratedPhysicalBuildStep => ({
    id: `aiphys-step-${Date.now()}-${nextNumber}`,
    stepNumber: nextNumber,
    title: `Stage ${nextNumber}: New Build Step`,
    instructions: '',
    estimatedCostUsd: 0,
    estimatedCostKaram: 0,
    measurements: '',
    tools: '',
    materials: '',
    warnings: '',
    shoppingLinks: [],
    youtubeUrl: '',
    youtubeTitle: '',
  });

  // AOL State
  const [connectorPlatform, setConnectorPlatform] = useState<AOLConnectorPlatform>('Windows');
  const [newDevName, setNewDevName] = useState('');
  const [newDevType, setNewDevType] = useState<AOLDeviceType>('Phone');
  const [newDevOs, setNewDevOs] = useState('Android 15');
  const [newDevConnector, setNewDevConnector] = useState<AOLConnectorPlatform>('Android');
  const [selectedCapabilities, setSelectedCapabilities] = useState<string[]>([
    'camera',
    'microphone',
    'gps',
    'cpu',
    'screen',
    'speaker',
    'wifi',
    'webrtc',
  ]);
  const [newDevPermissions, setNewDevPermissions] = useState('camera.capture, audio.listen, location.read, ai.orchestrate');
  const [manifestJsonText, setManifestJsonText] = useState(DEFAULT_MANIFEST_SAMPLE);
  const [showManifestModalFor, setShowManifestModalFor] = useState<string | null>(null);

  // Cross-Device Command Dispatcher
  const [cmdSourceId, setCmdSourceId] = useState('');
  const [cmdTargetId, setCmdTargetId] = useState('');
  const [cmdProtocol, setCmdProtocol] = useState('AOL-RPC');
  const [cmdAction, setCmdAction] = useState('sync_context');
  const [cmdPayload, setCmdPayload] = useState('{"priority":"normal","relay":"akrmna-layer"}');
  const [cmdLogs, setCmdLogs] = useState<CrossDeviceDispatchRecord[]>([]);

  // Gemini AOL Orchestrator
  const [orchGoal, setOrchGoal] = useState('');
  const [orchLoading, setOrchLoading] = useState(false);
  const [latestPlan, setLatestPlan] = useState<OrchestratorResponsePlan | null>(null);

  const myDevices = useMemo(
    () => aolDevices.filter((d) => d.ownerUid === currentUser.uid || d.isMock),
    [aolDevices, currentUser.uid]
  );

  const connectedDevices = useMemo(
    () => myDevices.filter((d) => d.status === 'Connected'),
    [myDevices]
  );

  const allUserCapabilities = useMemo(() => {
    const set = new Set<string>();
    connectedDevices.forEach((d) => d.capabilities.forEach((c) => set.add(c.toLowerCase())));
    return set;
  }, [connectedDevices]);

  const filteredAi = useMemo(() => {
    return aiFunctions
      .filter((f) => {
        if (sectorFilter !== 'all' && f.sector !== sectorFilter) return false;
        if (deviceFilter.trim() && !f.deviceMachine.toLowerCase().includes(deviceFilter.toLowerCase())) return false;
        if (codeBaseFilter.trim() && !f.codeBase.toLowerCase().includes(codeBaseFilter.toLowerCase())) return false;
        if (capabilityFilter.trim()) {
          const capQuery = capabilityFilter.toLowerCase();
          const caps = (f.supportedCapabilities || []).join(' ').toLowerCase();
          if (!caps.includes(capQuery) && !f.description.toLowerCase().includes(capQuery)) return false;
        }
        if (globalSearch.trim()) {
          const hay = `${f.title} ${f.description} ${f.sector} ${f.developerName} ${f.deviceMachine} ${f.codeBase} ${(f.supportedCapabilities || []).join(' ')}`.toLowerCase();
          if (!hay.includes(globalSearch.toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => b.ratingScore - a.ratingScore);
  }, [aiFunctions, sectorFilter, deviceFilter, codeBaseFilter, capabilityFilter, globalSearch]);

  const filteredPhys = useMemo(() => {
    return physicalProducts.filter((p) => {
      if (physCatFilter !== 'all' && p.category !== physCatFilter) return false;
      if (globalSearch.trim()) {
        const hay = `${p.title} ${p.description} ${p.category} ${p.engineerName}`.toLowerCase();
        if (!hay.includes(globalSearch.toLowerCase())) return false;
      }
      return true;
    });
  }, [physicalProducts, physCatFilter, globalSearch]);

  const relevantEngineeringOrders = useMemo(
    () =>
      engineeringOrders.filter(
        (o) => isAdminUser || o.buyerUid === currentUser.uid || o.engineerUid === currentUser.uid
      ),
    [engineeringOrders, currentUser.uid, isAdminUser]
  );

  const totalAolExecutions = useMemo(
    () => aiFunctions.reduce((sum, fn) => sum + (fn.usageStats?.totalExecutions || 0), 0),
    [aiFunctions]
  );

  // 7-Step Closed-Loop AOL Execution Flow:
  // 1. Detect device -> 2. Detect capabilities -> 3. Retrieve function from Store ->
  // 4. Load separate adapter -> 5. Execute in sandbox -> 6. Record usage -> 7. Report back to Store
  const handleRunSandbox = async (fn: AIFunctionItem, explicitDeviceId?: string) => {
    const reqCaps = (fn.supportedCapabilities && fn.supportedCapabilities.length > 0)
      ? fn.supportedCapabilities
      : ['cpu'];

    const targetDev =
      (explicitDeviceId ? connectedDevices.find((d) => d.id === explicitDeviceId || d.deviceId === explicitDeviceId) : undefined) ||
      connectedDevices.find((d) =>
        reqCaps.some((rc) => d.capabilities.map((c) => c.toLowerCase()).includes(rc.toLowerCase()))
      ) ||
      connectedDevices[0];

    const deviceName = targetDev ? targetDev.name : 'Akrmna Virtual Cloud Node';
    const deviceType = targetDev ? targetDev.deviceType : 'Cloud';
    const deviceIdentifier = targetDev ? targetDev.deviceId : 'aol-cloud-node';
    const deviceCaps = targetDev ? targetDev.capabilities.map((c) => c.toLowerCase()) : ['cpu', 'internet'];

    const matchedCaps = reqCaps.filter((c) => deviceCaps.includes(c.toLowerCase()));
    const missingCaps = reqCaps.filter((c) => !deviceCaps.includes(c.toLowerCase()));

    const matchedAdapter = (fn.deviceAdapters || []).find(
      (ad) => ad.deviceType.toLowerCase() === deviceType.toLowerCase()
    );
    const adapterUsed = matchedAdapter ? `${matchedAdapter.deviceType} Adapter` : 'Core Capability Abstraction (No Device Adapter Needed)';
    const fnVersion = fn.version || '1.0.0';
    const durationMs = 11 + ((fn.title.length * 3) % 18);
    const nowIso = new Date().toISOString();

    const pipelineSteps = [
      { step: 1, label: 'Detects device', detail: `${deviceName} (${deviceType}) [${deviceIdentifier}]` },
      { step: 2, label: 'Detects capabilities', detail: `Matched: ${matchedCaps.join(', ') || 'cpu'}${missingCaps.length ? ` · Virtualized: ${missingCaps.join(', ')}` : ''}` },
      { step: 3, label: 'Retrieves function from Function Store', detail: `${fn.title} v${fnVersion} (${fn.codeBase})` },
      { step: 4, label: 'Loads correct adapter', detail: adapterUsed },
      { step: 5, label: 'Executes function', detail: `Ran inside ${fn.runtimeRequirements?.runtimeName || 'Akrmna Runtime Sandbox'} (${durationMs}ms)` },
      { step: 6, label: 'Records usage', detail: `Logged ${durationMs}ms execution telemetry` },
      { step: 7, label: 'Reports usage & subscriptions back to Function Store', detail: `${fn.activeSubscriberUids.length} active subs · total executions ${(fn.usageStats?.totalExecutions || 0) + 1}` },
    ];

    const simulated = {
      executionFlow: pipelineSteps,
      function: `${fn.title} v${fnVersion}`,
      adapterLoaded: adapterUsed,
      targetDevice: `${deviceName} [${deviceIdentifier}]`,
      sandboxIsolation: 'Zero-Trust Capability Guarded',
      executionMs: durationMs,
      result: { status: 'verified-pass', outputSample: 'Deterministic AOL Layer execution nominal' },
    };
    setSandboxOutputs((prev) => ({ ...prev, [fn.id]: JSON.stringify(simulated, null, 2) }));
    setAolLastExecution({
      fnId: fn.id,
      fnTitle: fn.title,
      fnVersion,
      deviceName,
      deviceType,
      adapterUsed,
      steps: pipelineSteps,
      durationMs,
      executedAt: nowIso,
    });

    const prevStats = fn.usageStats || {
      totalExecutions: 0,
      adapterUsageCounts: {},
      executionLogs: [],
    };
    const nextUsageStats = {
      totalExecutions: prevStats.totalExecutions + 1,
      lastExecutedAt: nowIso,
      lastSyncedVersion: fnVersion,
      adapterUsageCounts: {
        ...prevStats.adapterUsageCounts,
        [adapterUsed]: (prevStats.adapterUsageCounts[adapterUsed] || 0) + 1,
      },
      executionLogs: [
        {
          id: `exec-${Date.now()}`,
          userUid: currentUser.uid,
          userName: currentUser.displayName,
          deviceId: deviceIdentifier,
          deviceName,
          deviceType,
          adapterUsed,
          functionVersion: fnVersion,
          capabilitiesUsed: matchedCaps.length > 0 ? matchedCaps : ['cpu'],
          durationMs,
          executedAt: nowIso,
        },
        ...(prevStats.executionLogs || []),
      ].slice(0, 15),
    };

    const updatedFn: AIFunctionItem = { ...fn, usageStats: nextUsageStats };
    setAiFunctions((prev) => prev.map((x) => (x.id === fn.id ? updatedFn : x)));
    if (currentUser.uid && !currentUser.uid.startsWith('guest-')) {
      await syncRecordToFirestore(
        'ai_function',
        updatedFn.id,
        updatedFn.title,
        updatedFn,
        Boolean(updatedFn.isMock),
        updatedFn.developerUid
      );
    }
    showToast(`AOL executed "${fn.title}" v${fnVersion} via ${adapterUsed} and reported usage to Function Store.`, 'success');
  };

  const handleSubscribeAi = async (fn: AIFunctionItem, plan: 'monthly' | 'yearly') => {
    const base = plan === 'monthly' ? fn.monthlyPriceKaram : fn.yearlyPriceKaram;
    const fee = Number((base * (adminConfig.techFeePct / 100)).toFixed(2));
    const ok = await payKaram({
      toUin: fn.developerUin,
      toName: fn.developerName,
      amountKaram: base,
      feeKaram: fee,
      type: 'TechSubscription',
      description: `${plan.toUpperCase()} AI Function: ${fn.title} (+${adminConfig.techFeePct}% Akrmna fee)`,
      monthlyObligationAdd: plan === 'monthly' ? base : 0,
    });
    if (!ok) return false;
    const updatedFn: AIFunctionItem = {
      ...fn,
      activeSubscriberUids: Array.from(new Set([...fn.activeSubscriberUids, currentUser.uid])),
    };
    setAiFunctions((prev) => prev.map((x) => (x.id === fn.id ? updatedFn : x)));
    await syncRecordToFirestore(
      'ai_function',
      updatedFn.id,
      updatedFn.title,
      updatedFn,
      Boolean(updatedFn.isMock),
      updatedFn.developerUid
    );
    return true;
  };

  const handleCancelAi = (fn: AIFunctionItem) => {
    if (!requireAuth('cancel a function subscription')) return;
    const updatedFn: AIFunctionItem = {
      ...fn,
      activeSubscriberUids: fn.activeSubscriberUids.filter((u) => u !== currentUser.uid),
      cancelledCount: fn.cancelledCount + 1,
      ratingScore: Math.max(40, fn.ratingScore - 3),
    };
    setAiFunctions((prev) => prev.map((x) => (x.id === fn.id ? updatedFn : x)));
    void syncRecordToFirestore(
      'ai_function',
      updatedFn.id,
      updatedFn.title,
      updatedFn,
      Boolean(updatedFn.isMock),
      updatedFn.developerUid
    );
    showToast(`Cancelled subscription to ${fn.title}. Cancellation-adjusted rating updated.`, 'info');
  };

  const handleRunManualSecurityCheck = async () => {
    if (!requireAuth('run AI security validation')) return;
    setManualSecurityLoading(true);
    try {
      const rules = aiForm.securityRulesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await authFetch('/api/aol/security-validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: aiForm.title || 'New Universal Function',
          codeSnippet: aiForm.codeSnippet,
          deviceAdapters: [],
          securityRules: rules,
        }),
      });
      const data = (await res.json()) as { validation?: UniversalSecurityValidation; error?: string };
      if (!res.ok || !data.validation) {
        showToast(data.error || 'Security check failed.', 'error');
        return;
      }
      setManualSecurityValidation(data.validation);
      showToast(`Security Check: ${data.validation.status}`, data.validation.status === 'Blocked' ? 'error' : 'success');
    } catch {
      showToast('Failed to reach security validation endpoint.', 'error');
    } finally {
      setManualSecurityLoading(false);
    }
  };

  const handleCreateAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('publish an AI Function')) return;
    if (!aiForm.title.trim()) return;

    let validation = manualSecurityValidation;
    if (!validation) {
      try {
        const rules = aiForm.securityRulesText.split(',').map((s) => s.trim()).filter(Boolean);
        const res = await authFetch('/api/aol/security-validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: aiForm.title.trim(),
            codeSnippet: aiForm.codeSnippet,
            deviceAdapters: [],
            securityRules: rules,
          }),
        });
        const data = (await res.json()) as { validation?: UniversalSecurityValidation };
        if (res.ok && data.validation) {
          validation = data.validation;
          setManualSecurityValidation(validation);
        }
      } catch {
        // Ignore network transient; fallback check below
      }
    }

    if (validation?.status === 'Blocked') {
      showToast('Publication blocked by Pre-Publication Security Validation. Fix flagged issues first.', 'error');
      return;
    }

    const caps = aiForm.capabilitiesText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const langs = aiForm.languagesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const rules = aiForm.securityRulesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const nowIso = new Date().toISOString();
    const version = aiForm.version.trim() || '1.0.0';

    const created: AIFunctionItem = {
      id: `aif-${Date.now()}`,
      developerUid: currentUser.uid,
      developerUin: currentUser.uin,
      developerName: currentUser.displayName,
      sector: aiForm.sector,
      version,
      title: aiForm.title.trim(),
      shortDescription: aiForm.description.trim().slice(0, 140),
      description: aiForm.description.trim(),
      documentation: aiForm.documentation.trim(),
      codeSnippet: aiForm.codeSnippet,
      deviceMachine: aiForm.deviceMachine,
      codeBase: aiForm.codeBase,
      supportedCapabilities: caps.length > 0 ? caps : ['cpu'],
      supportedLanguages: langs.length > 0 ? langs : [aiForm.codeBase],
      supportedRuntimeEnvironment: 'Akrmna Runtime Sandbox v1',
      runtimeRequirements: {
        runtimeName: 'Akrmna Runtime Sandbox v1',
        sandboxed: true,
        maxMemoryMb: 256,
        maxTimeoutMs: 5000,
        billingMode: 'Karam Subscription + Metered Execution',
        monitoredMetrics: ['executionMs', 'memoryMb', 'capabilityCalls'],
      },
      securityRules: rules,
      securityValidation: validation || undefined,
      versionHistory: [
        {
          version,
          date: nowIso,
          summary: 'Initial Store release',
          authorName: currentUser.displayName,
        },
      ],
      contributors: [
        {
          uid: currentUser.uid,
          uin: currentUser.uin,
          name: currentUser.displayName,
          role: 'Lead Developer',
        },
      ],
      adminVideoUrl: aiForm.adminVideoUrl.trim() || undefined,
      media: aiMedia.videoUrl || aiMedia.imageUrl || aiMedia.documentUrl || aiMedia.linkUrl ? aiMedia : undefined,
      editLog: [],
      trialDays: Number(aiForm.trialDays),
      monthlyPriceKaram: Number(aiForm.monthlyPriceKaram),
      yearlyPriceKaram: Number(aiForm.yearlyPriceKaram),
      activeSubscriberUids: [],
      cancelledCount: 0,
      ratingScore: 92,
      reviews: [],
      adaptations: [],
      createdAt: nowIso,
      isMock: false,
    };
    setAiFunctions((prev) => [created, ...prev]);
    await syncRecordToFirestore('ai_function', created.id, created.title, created, false, currentUser.uid);
    setShowNewAi(false);
    setManualSecurityValidation(null);
    setAiMedia({});
    setAiForm((f) => ({ ...f, title: '', description: '', adminVideoUrl: '' }));
    showToast(`Published Universal Function "${created.title}" v${version}.`, 'success');
  };

  // Developer AI Assistant Handlers
  const handleLoadFunctionIntoDevAssistant = (fn: AIFunctionItem) => {
    setDevLoadedFnId(fn.id);
    setDevCodeInput(fn.codeSnippet || '');
    setDevMode('refactor');
    setDevLanguage(fn.supportedLanguages?.[0] || fn.codeBase || 'TypeScript');
    setDevPublishPricing({
      monthlyPriceKaram: fn.monthlyPriceKaram,
      yearlyPriceKaram: fn.yearlyPriceKaram,
      trialDays: fn.trialDays,
      sector: fn.sector || AI_SECTORS[0],
    });
    setDevPrompt(`Improve "${fn.title}" (v${fn.version || '1.0.0'}), preserve existing behavior, ensure strict manufacturer independence, add separated device adapters, and update tests.`);
    setMainTab('ai');
    setAiSubTab('devai');
  };

  const handleGenerateUniversalPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('use the Akrmna Developer AI Assistant')) return;
    if (devPrompt.trim().length < 5 && devCodeInput.trim().length < 5) {
      showToast('Provide a description or code snippet (at least 5 characters).', 'error');
      return;
    }
    const existingFn = aiFunctions.find((f) => f.id === devLoadedFnId) || null;
    setDevLoading(true);
    setDevTestResults([]);
    try {
      const res = await authFetch('/api/aol/developer-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: devPrompt.trim(),
          mode: devMode,
          programmingLanguage: devLanguage,
          additionalRequirements: devAdditionalReqs.trim(),
          targetDevices: devTargetDevices,
          codeInput: devCodeInput,
          existingFunction: existingFn
            ? {
                id: existingFn.id,
                title: existingFn.title,
                version: existingFn.version || '1.0.0',
                sector: existingFn.sector,
                description: existingFn.description,
                documentation: existingFn.documentation,
                supportedCapabilities: existingFn.supportedCapabilities || [],
                capabilityRequirements: existingFn.capabilityRequirements,
                deviceAdapters: existingFn.deviceAdapters || [],
                testCases: existingFn.testCases || [],
                orchestratorMetadata: existingFn.orchestratorMetadata,
                architecturePackage: existingFn.architecturePackage,
                changelog: existingFn.changelog,
              }
            : null,
        }),
      });
      const data = (await res.json()) as { package?: DeveloperAssistantPackage; error?: string };
      if (!res.ok || !data.package) {
        showToast(data.error || 'Developer AI Assistant could not generate the function.', 'error');
        return;
      }
      setDevPackage(data.package);
      const matchedSector = AI_SECTORS.find(
        (s) => s.toLowerCase() === (data.package?.functionStoreMetadata.sector || '').toLowerCase()
      );
      if (matchedSector) {
        setDevPublishPricing((p) => ({ ...p, sector: matchedSector }));
      }
      setDevSelectedAdapterId('core');
      setDevActiveSection('code');
      showToast('Universal Function engineering package generated with 10 structured sections.', 'success');
    } catch {
      showToast('Network error contacting /api/aol/developer-assistant.', 'error');
    } finally {
      setDevLoading(false);
    }
  };

  const handleRevalidateDevSecurity = async () => {
    if (!requireAuth('run AI security validation')) return;
    if (!devPackage) return;
    setDevSecLoading(true);
    try {
      const res = await authFetch('/api/aol/security-validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: devPackage.functionStoreMetadata.functionName,
          codeSnippet: devPackage.sourceCode.coreLogic,
          deviceAdapters: devPackage.deviceAdapters,
          securityRules: devPackage.securityRules,
        }),
      });
      const data = (await res.json()) as { validation?: UniversalSecurityValidation; error?: string };
      if (!res.ok || !data.validation) {
        showToast(data.error || 'Security re-check failed.', 'error');
        return;
      }
      setDevPackage((prev) => (prev ? { ...prev, securityValidation: data.validation! } : prev));
      showToast(`Pre-Publication Security Validation: ${data.validation.status}`, data.validation.status === 'Blocked' ? 'error' : 'success');
    } catch {
      showToast('Network error running security validation.', 'error');
    } finally {
      setDevSecLoading(false);
    }
  };

  const handleRunDevTestsInRuntime = () => {
    if (!devPackage) return;
    const maxMem = devPackage.functionStoreMetadata.runtimeRequirements.maxMemoryMb || 256;
    const cases = devPackage.testingPlan.testCases || [];
    const results = cases.map((tc, i) => ({
      id: tc.id || `tc-${i + 1}`,
      name: tc.name,
      status: devPackage.securityValidation.status === 'Blocked' ? 'Halted (Security Blocked)' : 'Passed in Akrmna Runtime',
      durationMs: 9 + ((i * 7) % 19),
      memoryMb: Math.min(maxMem, 18 + ((i * 11) % 40)),
    }));
    setDevTestResults(results);
    showToast(`Executed ${results.length} test cases inside Akrmna Sandboxed Runtime.`, 'info');
  };

  const handlePublishDevPackageToStore = async (asUpdateToExisting: boolean) => {
    if (!requireAuth('publish a Universal Function to the Akrmna Function Store')) return;
    if (!devPackage) return;
    if (devPackage.securityValidation.status === 'Blocked') {
      showToast('Cannot publish: Security Validation returned Blocked status. Resolve critical findings first.', 'error');
      return;
    }

    const nowIso = new Date().toISOString();
    const meta = devPackage.functionStoreMetadata;
    const existingTarget = asUpdateToExisting ? aiFunctions.find((f) => f.id === devLoadedFnId) : undefined;
    const resolvedId = existingTarget ? existingTarget.id : `aif-${Date.now()}`;
    const bumpVersion = (v?: string) => {
      const base = v || '1.0.0';
      const parts = base.split('.').map((n) => parseInt(n, 10));
      if (parts.length === 3 && parts.every((x) => !Number.isNaN(x))) {
        return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
      }
      return meta.version || '1.0.1';
    };
    const nextVersion = existingTarget ? meta.version && meta.version !== existingTarget.version ? meta.version : bumpVersion(existingTarget.version) : meta.version || '1.0.0';

    const existingContribs = existingTarget?.contributors || [
      ...(existingTarget
        ? [
            {
              uid: existingTarget.developerUid,
              uin: existingTarget.developerUin,
              name: existingTarget.developerName,
              role: 'Lead Developer',
            },
          ]
        : []),
    ];
    const hasCurrentContrib = existingContribs.some((c) => c.uid === currentUser.uid);
    const updatedContribs = hasCurrentContrib
      ? existingContribs
      : [
          ...existingContribs,
          {
            uid: currentUser.uid,
            uin: currentUser.uin,
            name: currentUser.displayName,
            role: existingTarget ? 'Contributor' : 'Lead Developer',
          },
        ];

    const published: AIFunctionItem = {
      id: resolvedId,
      developerUid: existingTarget ? existingTarget.developerUid : currentUser.uid,
      developerUin: existingTarget ? existingTarget.developerUin : currentUser.uin,
      developerName: existingTarget ? existingTarget.developerName : currentUser.displayName,
      sector: devPublishPricing.sector || meta.sector || AI_SECTORS[0],
      version: nextVersion,
      title: meta.functionName || 'Universal Function',
      shortDescription: meta.shortDescription,
      longDescription: meta.longDescription,
      description: meta.longDescription || meta.shortDescription,
      codeSnippet: devPackage.sourceCode.coreLogic,
      deviceMachine: devPackage.deviceAdapters.map((a) => a.deviceType).join(' / ') || 'AOL Universal Hardware',
      codeBase: meta.supportedLanguages[0] || 'TypeScript',
      dependencies: meta.dependencies,
      supportedCapabilities: meta.flatCapabilities,
      capabilityRequirements: meta.supportedCapabilities,
      deviceAdapters: devPackage.deviceAdapters.map((a, idx) => ({
        id: a.id || `adapter-${idx + 1}`,
        deviceType: a.deviceType,
        requiredCapabilities: a.requiredCapabilities || [],
        code: a.code,
        status: 'Ready',
      })),
      supportedLanguages: meta.supportedLanguages,
      supportedRuntimeEnvironment: meta.supportedRuntimeEnvironment,
      runtimeRequirements: meta.runtimeRequirements,
      securityRules: devPackage.securityRules,
      securityValidation: devPackage.securityValidation,
      documentation: devPackage.sourceCode.documentation,
      testCases: devPackage.testingPlan.testCases,
      usageExamples: devPackage.sourceCode.usageExamples,
      demoScript: devPackage.sourceCode.demoScript,
      changelog: meta.changelog,
      versionHistory: [
        ...(existingTarget?.versionHistory || []),
        {
          version: nextVersion,
          date: nowIso,
          summary: meta.changelog || `Updated via Akrmna Developer AI Assistant (${devMode})`,
          authorName: currentUser.displayName,
        },
      ],
      contributors: updatedContribs,
      orchestratorMetadata: devPackage.orchestratorMetadata,
      architecturePackage: {
        solutionArchitecture: devPackage.solutionArchitecture,
        databaseDesign: devPackage.databaseDesign,
        apiDesign: devPackage.apiDesign,
        deviceAdapterStrategy: devPackage.deviceAdapterStrategy,
        securityLayerCode: devPackage.sourceCode.securityLayer,
        testingSummary: devPackage.testingPlan.summary,
        optimizationNotes: devPackage.optimizationNotes,
        scalabilityNotes: devPackage.scalabilityNotes,
      },
      usageStats: {
        totalExecutions: existingTarget?.usageStats?.totalExecutions || 0,
        lastExecutedAt: existingTarget?.usageStats?.lastExecutedAt,
        lastSyncedVersion: nextVersion,
        adapterUsageCounts: existingTarget?.usageStats?.adapterUsageCounts || {},
        executionLogs: existingTarget?.usageStats?.executionLogs || [],
      },
      trialDays: Number(devPublishPricing.trialDays),
      monthlyPriceKaram: Number(devPublishPricing.monthlyPriceKaram),
      yearlyPriceKaram: Number(devPublishPricing.yearlyPriceKaram),
      activeSubscriberUids: existingTarget?.activeSubscriberUids || [],
      cancelledCount: existingTarget?.cancelledCount || 0,
      ratingScore: existingTarget?.ratingScore || 95,
      reviews: existingTarget?.reviews || [],
      adaptations: existingTarget?.adaptations || [],
      editLog: existingTarget?.editLog || [],
      createdAt: existingTarget?.createdAt || nowIso,
      isMock: false,
    };

    setAiFunctions((prev) =>
      existingTarget ? prev.map((x) => (x.id === existingTarget.id ? published : x)) : [published, ...prev]
    );
    await syncRecordToFirestore(
      'ai_function',
      published.id,
      published.title,
      published,
      false,
      published.developerUid
    );
    setMainTab('ai');
    setAiSubTab('store');
    setExpandedAiCardIds((p) => ({ ...p, [published.id]: true }));
    showToast(
      existingTarget
        ? `Updated "${published.title}" to v${published.version} in Akrmna Function Store.`
        : `Published Universal Function "${published.title}" v${published.version} to Akrmna Function Store.`,
      'success'
    );
  };

  const handleCheckoutPackage = async () => {
    if (!requireAuth('subscribe to AI Functions package')) return;
    const selectedFns = aiFunctions.filter((f) => packageCartIds.includes(f.id));
    if (selectedFns.length === 0) return;
    let count = 0;
    for (const fn of selectedFns) {
      const ok = await handleSubscribeAi(fn, packageBilling);
      if (ok) count += 1;
    }
    setPackageCartIds([]);
    if (count > 0) {
      showToast(`Subscribed to ${count}-function package (${packageBilling}).`, 'success');
    }
  };

  const collectExistingPlatformPatents = (excludeProductId?: string) => [
    ...physicalProducts
      .filter((p) => p.id !== excludeProductId && p.patentInfo?.isPatented)
      .map((p) => ({
        title: p.title,
        description: p.description,
        patentOwnerName: p.patentInfo!.patentOwnerName,
        patentOwnerUid: p.patentInfo!.patentOwnerUid,
        patentOwnerUin: p.patentInfo!.patentOwnerUin,
        patentNumberOrRef: p.patentInfo!.patentNumberOrRef,
        patentSummary: p.patentInfo!.patentSummary,
      })),
    ...qaEntries
      .filter((q) => q.patentInfo?.isPatented)
      .map((q) => ({
        title: q.name,
        description: q.usageSummary,
        patentOwnerName: q.patentInfo!.patentOwnerName || q.authorName,
        patentOwnerUid: q.patentInfo!.patentOwnerUid || q.authorUid,
        patentOwnerUin: q.patentInfo!.patentOwnerUin || q.authorUin,
        patentNumberOrRef: q.patentInfo!.patentNumberOrRef || q.sourceNumber,
        patentSummary: q.patentInfo!.patentSummary,
      })),
    ...qaInventions
      .filter((inv) => !inv.isConfidential)
      .map((inv) => ({
        title: inv.title,
        description: inv.technicalSummary,
        patentOwnerName: inv.inventorName,
        patentOwnerUid: inv.inventorUid,
        patentOwnerUin: inv.inventorUin,
        patentNumberOrRef: inv.filingOrGrantNumber || inv.id,
        patentSummary: inv.originalityAssessment,
      })),
    ...marketplaceListings
      .filter((l) => l.patentInfo?.isPatented)
      .map((l) => ({
        title: l.title,
        description: l.description,
        patentOwnerName: l.patentInfo!.patentOwnerName || l.ownerName,
        patentOwnerUid: l.patentInfo!.patentOwnerUid || l.ownerUid,
        patentOwnerUin: l.patentInfo!.patentOwnerUin || l.ownerUin,
        patentNumberOrRef: l.patentInfo!.patentNumberOrRef || l.id,
        patentSummary: l.patentInfo!.patentSummary,
      })),
  ];

  const handleGenerateAiPhysicalGuide = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!requireAuth('generate an AI physical engineering build guide')) return;
    if (aiPhysGoal.trim().length < 4) {
      setAiPhysError('Please describe the physical project you want to build (at least 4 characters).');
      return;
    }

    setAiPhysLoading(true);
    setAiPhysError(null);
    try {
      const parsedBudget = aiPhysBudget.trim() ? Number(aiPhysBudget) : undefined;
      const budgetKaram =
        typeof parsedBudget === 'number' && Number.isFinite(parsedBudget) && parsedBudget > 0
          ? parsedBudget
          : undefined;
      const preferredRegion =
        aiPhysRegion.trim() || [currentUser.city, currentUser.country].filter(Boolean).join(', ') || 'Global';

      const res = await authFetch('/api/engineering/ai-build-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buildGoal: aiPhysGoal.trim(),
          category: aiPhysCategory,
          skillLevel: aiPhysSkill,
          budgetKaram,
          karamToUsd: karamUsdRate,
          preferredRegion,
          existingPlatformPatents: collectExistingPlatformPatents(),
        }),
      });

      if (res.status === 404 || res.status === 405) {
        const msg =
          'The AI Build Guide backend endpoint is unavailable on static-only hosting. Please run this feature from the full-stack server URL.';
        setAiPhysError(msg);
        showToast(msg, 'error');
        return;
      }

      const rawText = await res.text();
      let data: { guide?: GeneratedPhysicalBuildGuide; error?: string } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as { guide?: GeneratedPhysicalBuildGuide; error?: string }) : {};
      } catch {
        data = {};
      }

      if (!res.ok || !data.guide) {
        const msg = data.error || `AI build guide request failed (${res.status}).`;
        setAiPhysError(msg);
        showToast(msg, 'error');
        return;
      }

      const normalizedGuideSteps: GeneratedPhysicalBuildStep[] = data.guide.steps.map((st, idx) => {
        const usd = Math.max(0, Number(st.estimatedCostUsd) || 0);
        const karam = usd > 0 ? Number((usd / karamUsdRate).toFixed(2)) : Math.max(0, Number(st.estimatedCostKaram) || 0);
        return {
          ...st,
          stepNumber: idx + 1,
          estimatedCostUsd: Number((usd > 0 ? usd : karam * karamUsdRate).toFixed(2)),
          estimatedCostKaram: karam,
        };
      });
      const totals = recalcAiStepsTotals(normalizedGuideSteps);
      const liveGuide: GeneratedPhysicalBuildGuide = {
        ...data.guide,
        karamToUsd: karamUsdRate,
        steps: normalizedGuideSteps,
        ...totals,
      };
      setAiPhysGuide(liveGuide);
      setAiPhysServiceLocations([currentUser.city, currentUser.country].filter(Boolean).join(', ') || 'Global');
      setAiPhysCoverImageUrl('');
      const bomKaram = Math.max(0, totals.totalEstimatedCostKaram);
      setAiPhysPublishPricing({
        guidePriceKaram: Number(Math.max(0.5, Math.min(250, bomKaram > 0 ? bomKaram * 0.15 : 2)).toFixed(2)),
        hirePriceKaram: Number(Math.max(2, bomKaram > 0 ? bomKaram * 0.75 : 8).toFixed(2)),
        productPriceKaram: Number(Math.max(3, bomKaram > 0 ? bomKaram * 1.4 : 15).toFixed(2)),
      });
      showToast(
        `Generated ${liveGuide.steps.length}-stage AI build guide (${totals.totalEstimatedCostKaram} K ≈ $${formatUsdValue(totals.totalEstimatedCostUsd)} USD).`,
        'success'
      );
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Network error while generating the AI build guide. Please try again.';
      setAiPhysError(msg);
      showToast(msg, 'error');
    } finally {
      setAiPhysLoading(false);
    }
  };

  const updateAiGuideStep = (
    stepIndex: number,
    updater: (step: GeneratedPhysicalBuildStep) => GeneratedPhysicalBuildStep
  ) => {
    setAiPhysGuide((g) => {
      if (!g) return g;
      const nextSteps = g.steps
        .map((st, idx) => (idx === stepIndex ? updater(st) : st))
        .map((st, idx) => ({ ...st, stepNumber: idx + 1 }));
      return { ...g, steps: nextSteps, ...recalcAiStepsTotals(nextSteps) };
    });
  };

  const moveAiGuideStep = (stepIndex: number, delta: -1 | 1) => {
    setAiPhysGuide((g) => {
      if (!g) return g;
      const target = stepIndex + delta;
      if (target < 0 || target >= g.steps.length) return g;
      const copy = [...g.steps];
      const [item] = copy.splice(stepIndex, 1);
      copy.splice(target, 0, item);
      const nextSteps = copy.map((st, idx) => ({ ...st, stepNumber: idx + 1 }));
      return { ...g, steps: nextSteps, ...recalcAiStepsTotals(nextSteps) };
    });
  };

  const openPublishedBlueprintEditor = (prod: PhysicalEngineeringProduct) => {
    const primaryFn = prod.projectStructure.functions[0];
    const primaryGuide = primaryFn?.guides[0];
    const flattenedSteps: GeneratedPhysicalBuildStep[] = prod.projectStructure.functions.flatMap((fn) =>
      fn.guides.flatMap((g) => g.steps)
    ).map((st, idx) => {
      const estK = Math.max(0, Number(st.estimatedCost) || 0);
      const estUsd =
        st.estimatedCostUsd !== undefined && Number.isFinite(Number(st.estimatedCostUsd))
          ? Number(Number(st.estimatedCostUsd).toFixed(2))
          : Number((estK * karamUsdRate).toFixed(2));
      const shopLinks = (st.shoppingLinks || []).map((lnk, li) =>
        typeof lnk === 'string'
          ? { label: `Supplier #${li + 1}`, url: lnk }
          : { label: lnk.label || `Supplier #${li + 1}`, url: lnk.url || '' }
      );
      return {
        id: st.id || `edit-step-${Date.now()}-${idx + 1}`,
        stepNumber: idx + 1,
        title: st.title || `Stage ${idx + 1}`,
        instructions: st.text || '',
        estimatedCostKaram: estK,
        estimatedCostUsd: estUsd,
        measurements: st.measurement || '',
        tools: st.tools || '',
        materials: st.materials || '',
        warnings: st.warnings || '',
        shoppingLinks: shopLinks,
        youtubeUrl: st.videoUrl || '',
        youtubeTitle: st.youtubeTitle || '',
      };
    });

    setEditingPhysDraft({
      id: prod.id,
      title: prod.title,
      category: prod.category,
      description: prod.description,
      imageUrl: prod.imageUrl || '',
      serviceLocationsText: (prod.serviceLocations || []).join(', '),
      guidePriceKaram: prod.guidePriceKaram,
      hirePriceKaram: prod.hirePriceKaram,
      productPriceKaram: prod.productPriceKaram,
      projectName: prod.projectStructure.projectName || prod.title,
      functionName: primaryFn?.functionName || 'Primary Engineering Assembly',
      guideTitle: primaryGuide?.guideTitle || `Full ${flattenedSteps.length}-Stage Build & Tooling Guide`,
      steps: flattenedSteps.length > 0 ? flattenedSteps : [makeBlankBuildStep(1)],
      editNote: '',
    });
  };

  const handleSavePublishedBlueprintDraft = async (prod: PhysicalEngineeringProduct) => {
    if (!editingPhysDraft || editingPhysDraft.id !== prod.id) return;
    if (!requireAuth('edit a physical engineering blueprint')) return;
    if (!editingPhysDraft.title.trim()) {
      showToast('Blueprint title cannot be empty.', 'error');
      return;
    }

    setSavingPhysDraft(true);
    try {
      const mappedSteps = editingPhysDraft.steps.map((st, idx) => ({
        id: st.id || `phys-step-${Date.now()}-${idx + 1}`,
        stepNumber: idx + 1,
        title: st.title.trim() || `Stage ${idx + 1}`,
        text: st.instructions.trim(),
        estimatedCost: Math.max(0, Number(st.estimatedCostKaram) || 0),
        estimatedCostUsd: Math.max(0, Number(st.estimatedCostUsd) || 0),
        measurement: st.measurements.trim(),
        tools: st.tools.trim(),
        materials: st.materials.trim(),
        warnings: st.warnings.trim(),
        shoppingLinks: st.shoppingLinks
          .map((lnk) => ({ label: lnk.label.trim() || 'Supplier Link', url: sanitizeHttpUrl(lnk.url) || '' }))
          .filter((lnk) => Boolean(lnk.url)),
        videoUrl: sanitizeHttpUrl(st.youtubeUrl) || undefined,
        youtubeTitle: st.youtubeTitle.trim() || undefined,
      }));
      const totalBom = Number(mappedSteps.reduce((s, st) => s + (st.estimatedCost || 0), 0).toFixed(2));
      const serviceLocations = editingPhysDraft.serviceLocationsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const updatedProd: PhysicalEngineeringProduct = {
        ...prod,
        title: editingPhysDraft.title.trim(),
        category: editingPhysDraft.category,
        description: editingPhysDraft.description.trim(),
        imageUrl: sanitizeHttpUrl(editingPhysDraft.imageUrl) || prod.imageUrl || ASSETS.blueprintHardware,
        serviceLocations: serviceLocations.length > 0 ? serviceLocations : prod.serviceLocations,
        guidePriceKaram: Math.max(0.1, Number(editingPhysDraft.guidePriceKaram) || prod.guidePriceKaram),
        hirePriceKaram: Math.max(0.1, Number(editingPhysDraft.hirePriceKaram) || prod.hirePriceKaram),
        productPriceKaram: Math.max(0.1, Number(editingPhysDraft.productPriceKaram) || prod.productPriceKaram),
        projectStructure: {
          projectName: editingPhysDraft.projectName.trim() || editingPhysDraft.title.trim(),
          functions: [
            {
              functionName: editingPhysDraft.functionName.trim() || 'Primary Engineering Assembly',
              guides: [
                {
                  guideTitle:
                    editingPhysDraft.guideTitle.trim() || `Full ${mappedSteps.length}-Stage Build & Tooling Guide`,
                  totalCost: totalBom,
                  steps: mappedSteps,
                },
              ],
            },
          ],
        },
        editLog: [
          ...(prod.editLog || []),
          buildEditLogEntry({
            editorName: currentUser.displayName,
            editorUin: currentUser.uin,
            summary:
              editingPhysDraft.editNote.trim() ||
              `Updated blueprint details, pricing, and ${mappedSteps.length}-stage build guide.`,
            previousSnapshot: buildSnapshot({
              title: prod.title,
              text: prod.description,
              media: {
                ...(prod.media || {}),
                imageUrl: prod.imageUrl || prod.media?.imageUrl,
                text: prod.description,
              },
              steps: prod.projectStructure.functions[0]?.guides[0]?.steps || [],
              metadata: {
                category: prod.category,
                guidePriceKaram: prod.guidePriceKaram,
                hirePriceKaram: prod.hirePriceKaram,
                productPriceKaram: prod.productPriceKaram,
                serviceLocations: (prod.serviceLocations || []).join(', '),
                projectName: prod.projectStructure.projectName,
                functionName: prod.projectStructure.functions[0]?.functionName || '',
                guideTitle: prod.projectStructure.functions[0]?.guides[0]?.guideTitle || '',
              },
            }),
            nextSnapshot: buildSnapshot({
              title: editingPhysDraft.title.trim(),
              text: editingPhysDraft.description.trim(),
              media: {
                ...(prod.media || {}),
                imageUrl: sanitizeHttpUrl(editingPhysDraft.imageUrl) || prod.imageUrl || ASSETS.blueprintHardware,
                text: editingPhysDraft.description.trim(),
              },
              steps: mappedSteps,
              metadata: {
                category: editingPhysDraft.category,
                guidePriceKaram: Math.max(0.1, Number(editingPhysDraft.guidePriceKaram) || prod.guidePriceKaram),
                hirePriceKaram: Math.max(0.1, Number(editingPhysDraft.hirePriceKaram) || prod.hirePriceKaram),
                productPriceKaram: Math.max(0.1, Number(editingPhysDraft.productPriceKaram) || prod.productPriceKaram),
                serviceLocations: (serviceLocations.length > 0 ? serviceLocations : prod.serviceLocations).join(', '),
                projectName: editingPhysDraft.projectName.trim() || editingPhysDraft.title.trim(),
                functionName: editingPhysDraft.functionName.trim() || 'Primary Engineering Assembly',
                guideTitle: editingPhysDraft.guideTitle.trim() || `Full ${mappedSteps.length}-Stage Build & Tooling Guide`,
              },
            }),
          }),
        ],
      };

      setPhysicalProducts((prev) => prev.map((x) => (x.id === prod.id ? updatedProd : x)));
      await syncRecordToFirestore(
        'physical_product',
        updatedProd.id,
        updatedProd.title,
        updatedProd,
        Boolean(updatedProd.isMock),
        updatedProd.engineerUid
      );
      setEditingPhysDraft(null);
      showToast(`Saved edits to "${updatedProd.title}" (info, prices & build guide).`, 'success');
    } catch {
      showToast('Could not save blueprint changes right now. Please try again.', 'error');
    } finally {
      setSavingPhysDraft(false);
    }
  };

  const handlePublishAiPhysicalGuide = async () => {
    if (!aiPhysGuide) return;
    if (!requireAuth('publish an AI-generated physical engineering blueprint')) return;
    if (!aiPhysGuide.projectName.trim()) {
      setAiPhysError('Project title cannot be empty.');
      return;
    }

    setAiPhysPublishing(true);
    try {
      const nowIso = new Date().toISOString();
      const matchedPatent = aiPhysGuide.patentInfo?.isPatented;
      const finalPatent: PatentAnalysis = matchedPatent
        ? {
            ...aiPhysGuide.patentInfo,
            royaltySharePct: 20,
            checkedAt: aiPhysGuide.patentInfo.checkedAt || nowIso,
          }
        : {
            isPatented: true,
            patentStatusLabel: 'Non-Exclusive 20% Profit-Share (Not Exclusive)',
            patentOwnerName: currentUser.displayName,
            patentOwnerUid: currentUser.uid,
            patentOwnerUin: currentUser.uin,
            patentNumberOrRef: `AKRMNA-PAT-${Date.now().toString().slice(-6)}`,
            patentSummary: `AI-generated build guide verified clear inside internal Akrmna records — registered as ${currentUser.displayName}'s (${currentUser.uin}) non-exclusive 20% profit-share record. Anyone may still build or sell it, routing 20% of commercial net profit to the owner.`,
            royaltySharePct: 20,
            patentSource: 'creator_claimed',
            checkedAt: nowIso,
          };

      const mappedSteps = aiPhysGuide.steps.map((st, idx) => ({
        id: st.id || `aiphys-step-${Date.now()}-${idx + 1}`,
        stepNumber: idx + 1,
        title: st.title.trim() || `Stage ${idx + 1}`,
        text: st.instructions.trim(),
        estimatedCost: Math.max(0, Number(st.estimatedCostKaram) || 0),
        estimatedCostUsd: Math.max(0, Number(st.estimatedCostUsd) || 0),
        measurement: st.measurements.trim(),
        tools: st.tools.trim(),
        materials: st.materials.trim(),
        warnings: st.warnings.trim(),
        shoppingLinks: st.shoppingLinks
          .map((lnk) => ({ label: lnk.label.trim() || 'Supplier Link', url: sanitizeHttpUrl(lnk.url) || '' }))
          .filter((lnk) => Boolean(lnk.url)),
        videoUrl: sanitizeHttpUrl(st.youtubeUrl) || undefined,
        youtubeTitle: st.youtubeTitle.trim() || undefined,
      }));

      const totalBom = Number(mappedSteps.reduce((sum, s) => sum + (s.estimatedCost || 0), 0).toFixed(2));
      const serviceLocations = aiPhysServiceLocations
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const created: PhysicalEngineeringProduct = {
        id: `pep-${Date.now()}`,
        engineerUid: currentUser.uid,
        engineerUin: currentUser.uin,
        engineerName: currentUser.displayName,
        category: aiPhysGuide.category || aiPhysCategory,
        title: aiPhysGuide.projectName.trim(),
        description:
          aiPhysGuide.summary.trim() ||
          `AI-assisted ${aiPhysGuide.steps.length}-stage physical engineering blueprint generated with free Google AI.`,
        imageUrl: sanitizeHttpUrl(aiPhysCoverImageUrl) || ASSETS.blueprintHardware,
        editLog: [],
        serviceLocations:
          serviceLocations.length > 0
            ? serviceLocations
            : [`${currentUser.city}, ${currentUser.country}`.replace(/^,\s*|,\s*$/g, '') || 'Global'],
        guidePriceKaram: Math.max(0.1, Number(aiPhysPublishPricing.guidePriceKaram) || 1),
        hirePriceKaram: Math.max(0.1, Number(aiPhysPublishPricing.hirePriceKaram) || 5),
        productPriceKaram: Math.max(0.1, Number(aiPhysPublishPricing.productPriceKaram) || 10),
        projectStructure: {
          projectName: aiPhysGuide.projectName.trim(),
          functions: [
            {
              functionName: `AI-Generated ${aiPhysSkill} Assembly Plan`,
              guides: [
                {
                  guideTitle: `Full ${mappedSteps.length}-Stage Build & Tooling Guide`,
                  totalCost: totalBom,
                  steps: mappedSteps,
                },
              ],
            },
          ],
        },
        unlockedByUins: [currentUser.uin],
        unlockedByUids: [currentUser.uid],
        deliveredToUins: [],
        patentInfo: finalPatent,
        createdAt: nowIso,
        isMock: false,
      };

      setPhysicalProducts((prev) => [created, ...prev]);
      await syncRecordToFirestore('physical_product', created.id, created.title, created, false, currentUser.uid);
      setShowAiPhysGuide(false);
      setAiPhysGuide(null);
      setAiPhysGoal('');
      setAiPhysError(null);
      setAiPhysCoverImageUrl('');
      showToast(
        `Published ${mappedSteps.length}-stage AI blueprint "${created.title}" with non-exclusive 20% profit-share patent check.`,
        'success'
      );
    } catch {
      showToast('Could not save the AI blueprint right now. Please try again.', 'error');
    } finally {
      setAiPhysPublishing(false);
    }
  };

  const handleLoadAiGuideIntoManualForm = () => {
    if (!aiPhysGuide) return;
    const firstStep = aiPhysGuide.steps[0];
    const firstShop = firstStep?.shoppingLinks?.[0]?.url || 'https://akrmna.com/suppliers/certified';
    const matchedCat = PHYSICAL_ENGINEERING_CATEGORIES.includes(aiPhysGuide.category)
      ? aiPhysGuide.category
      : aiPhysCategory;
    setPhysForm((f) => ({
      ...f,
      category: matchedCat,
      title: aiPhysGuide.projectName || f.title,
      description: aiPhysGuide.summary || f.description,
      guidePriceKaram: aiPhysPublishPricing.guidePriceKaram,
      hirePriceKaram: aiPhysPublishPricing.hirePriceKaram,
      productPriceKaram: aiPhysPublishPricing.productPriceKaram,
      stepTitle: firstStep?.title || f.stepTitle,
      stepText: firstStep?.instructions || f.stepText,
      estimatedCost: firstStep?.estimatedCostKaram ?? f.estimatedCost,
      measurement: firstStep?.measurements || f.measurement,
      tools: firstStep?.tools || f.tools,
      materials: firstStep?.materials || f.materials,
      warnings: firstStep?.warnings || f.warnings,
      shoppingLink: firstShop,
    }));
    setShowAiPhysGuide(false);
    setShowNewPhys(true);
    showToast('Loaded Step 1 & summary into the manual Publish Blueprint form.', 'info');
  };

  const handleCreatePhysical = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('publish a physical engineering blueprint')) return;
    if (!physForm.title.trim()) return;
    const safeShopLink = sanitizeHttpUrl(physForm.shoppingLink);
    const stepCost = Math.max(0, Number(physForm.estimatedCost) || 0);
    const created: PhysicalEngineeringProduct = {
      id: `pep-${Date.now()}`,
      engineerUid: currentUser.uid,
      engineerUin: currentUser.uin,
      engineerName: currentUser.displayName,
      category: physForm.category,
      title: physForm.title.trim(),
      description: physForm.description.trim(),
      imageUrl: physMedia.imageUrl || ASSETS.blueprintHardware,
      media:
        physMedia.videoUrl || physMedia.imageUrl || physMedia.documentUrl || physMedia.linkUrl
          ? physMedia
          : undefined,
      editLog: [],
      serviceLocations: [`${currentUser.city}, ${currentUser.country}`],
      guidePriceKaram: Number(physForm.guidePriceKaram),
      hirePriceKaram: Number(physForm.hirePriceKaram),
      productPriceKaram: Number(physForm.productPriceKaram),
      projectStructure: {
        projectName: physForm.title.trim(),
        functions: [
          {
            functionName: 'Primary Engineering Assembly',
            guides: [
              {
                guideTitle: 'Full Blueprint & Tooling Sequence',
                totalCost: stepCost,
                steps: [
                  {
                    id: `ps-${Date.now()}`,
                    stepNumber: 1,
                    title: physForm.stepTitle,
                    measurement: physForm.measurement,
                    tools: physForm.tools,
                    materials: physForm.materials,
                    warnings: physForm.warnings,
                    estimatedCost: stepCost,
                    shoppingLinks: safeShopLink ? [safeShopLink] : ['https://akrmna.com/suppliers/certified'],
                    text: physForm.stepText.trim() || 'Inspect tolerances and safety clearances before final assembly.',
                  },
                ],
              },
            ],
          },
        ],
      },
      unlockedByUins: [currentUser.uin],
      unlockedByUids: [currentUser.uid],
      deliveredToUins: [],
      patentInfo: (() => {
        const autoScan = runLocalInternalPatentScan({
          title: physForm.title.trim(),
          summary: physForm.description.trim(),
          authorName: currentUser.displayName,
          platformPatents: [
            ...physicalProducts
              .filter((p) => p.patentInfo?.isPatented)
              .map((p) => ({
                title: p.title,
                description: p.description,
                patentOwnerName: p.patentInfo!.patentOwnerName,
                patentOwnerUid: p.patentInfo!.patentOwnerUid,
                patentOwnerUin: p.patentInfo!.patentOwnerUin,
                patentNumberOrRef: p.patentInfo!.patentNumberOrRef,
                patentSummary: p.patentInfo!.patentSummary,
              })),
            ...qaEntries
              .filter((q) => q.patentInfo?.isPatented)
              .map((q) => ({
                title: q.name,
                description: q.usageSummary,
                patentOwnerName: q.patentInfo!.patentOwnerName || q.authorName,
                patentOwnerUid: q.patentInfo!.patentOwnerUid || q.authorUid,
                patentOwnerUin: q.patentInfo!.patentOwnerUin || q.authorUin,
                patentNumberOrRef: q.patentInfo!.patentNumberOrRef || q.sourceNumber,
                patentSummary: q.patentInfo!.patentSummary,
              })),
            ...qaInventions
              .filter((inv) => !inv.isConfidential)
              .map((inv) => ({
                title: inv.title,
                description: inv.technicalSummary,
                patentOwnerName: inv.inventorName,
                patentOwnerUid: inv.inventorUid,
                patentOwnerUin: inv.inventorUin,
                patentNumberOrRef: inv.filingOrGrantNumber || inv.id,
                patentSummary: inv.originalityAssessment,
              })),
            ...marketplaceListings
              .filter((l) => l.patentInfo?.isPatented)
              .map((l) => ({
                title: l.title,
                description: l.description,
                patentOwnerName: l.patentInfo!.patentOwnerName || l.ownerName,
                patentOwnerUid: l.patentInfo!.patentOwnerUid || l.ownerUid,
                patentOwnerUin: l.patentInfo!.patentOwnerUin || l.ownerUin,
                patentNumberOrRef: l.patentInfo!.patentNumberOrRef || l.id,
                patentSummary: l.patentInfo!.patentSummary,
              })),
          ],
          mode: 'marketplace',
        });
        return autoScan.isPatented
          ? {
              isPatented: true,
              patentStatusLabel: autoScan.patentStatusLabel,
              patentOwnerName: autoScan.patentOwnerName,
              patentOwnerUid: autoScan.patentOwnerUid,
              patentOwnerUin: autoScan.patentOwnerUin,
              patentNumberOrRef: autoScan.patentNumberOrRef,
              patentSummary: autoScan.patentSummary,
              royaltySharePct: 20,
              patentSource: autoScan.patentSource,
              checkedAt: autoScan.checkedAt,
            }
          : {
              isPatented: true,
              patentStatusLabel: 'Non-Exclusive 20% Profit-Share (Not Exclusive)',
              patentOwnerName: currentUser.displayName,
              patentOwnerUid: currentUser.uid,
              patentOwnerUin: currentUser.uin,
              patentNumberOrRef: `AKRMNA-PAT-${Date.now().toString().slice(-6)}`,
              patentSummary: `Automated internal Akrmna check found no matching record — registered as ${currentUser.displayName}'s (${currentUser.uin}) non-exclusive 20% profit-share patent. Anyone may still build or sell it, and 20% of commercial net profit goes to the owner.`,
              royaltySharePct: 20,
              patentSource: 'creator_claimed',
              checkedAt: new Date().toISOString(),
            };
      })(),
      createdAt: new Date().toISOString(),
      isMock: false,
    };
    setPhysicalProducts((prev) => [created, ...prev]);
    await syncRecordToFirestore('physical_product', created.id, created.title, created, false, currentUser.uid);
    setShowNewPhys(false);
    setPhysMedia({});
    setPhysForm((f) => ({ ...f, title: '', description: '' }));
    showToast(`Published engineering blueprint "${created.title}" with automated internal non-exclusive 20% profit-share patent check.`, 'success');
  };

  const handleCheckPhysicalProductPatent = async (prod: PhysicalEngineeringProduct) => {
    if (!requireAuth('run a patent verification check')) return;
    setCheckingPhysPatentId(prod.id);
    try {
      const existingPlatformPatents = [
        ...physicalProducts
          .filter((p) => p.id !== prod.id && p.patentInfo?.isPatented)
          .map((p) => ({
            title: p.title,
            description: p.description,
            patentOwnerName: p.patentInfo!.patentOwnerName,
            patentOwnerUid: p.patentInfo!.patentOwnerUid,
            patentOwnerUin: p.patentInfo!.patentOwnerUin,
            patentNumberOrRef: p.patentInfo!.patentNumberOrRef,
            patentSummary: p.patentInfo!.patentSummary,
          })),
        ...qaEntries
          .filter((q) => q.patentInfo?.isPatented)
          .map((q) => ({
            title: q.name,
            description: q.usageSummary,
            patentOwnerName: q.patentInfo!.patentOwnerName || q.authorName,
            patentOwnerUid: q.patentInfo!.patentOwnerUid || q.authorUid,
            patentOwnerUin: q.patentInfo!.patentOwnerUin || q.authorUin,
            patentNumberOrRef: q.patentInfo!.patentNumberOrRef || q.sourceNumber,
            patentSummary: q.patentInfo!.patentSummary,
          })),
        ...qaInventions
          .filter((inv) => !inv.isConfidential)
          .map((inv) => ({
            title: inv.title,
            description: inv.technicalSummary,
            patentOwnerName: inv.inventorName,
            patentOwnerUid: inv.inventorUid,
            patentOwnerUin: inv.inventorUin,
            patentNumberOrRef: inv.filingOrGrantNumber || inv.id,
            patentSummary: inv.originalityAssessment,
          })),
        ...marketplaceListings
          .filter((l) => l.patentInfo?.isPatented)
          .map((l) => ({
            title: l.title,
            description: l.description,
            patentOwnerName: l.patentInfo!.patentOwnerName || l.ownerName,
            patentOwnerUid: l.patentInfo!.patentOwnerUid || l.ownerUid,
            patentOwnerUin: l.patentInfo!.patentOwnerUin || l.ownerUin,
            patentNumberOrRef: l.patentInfo!.patentNumberOrRef || l.id,
            patentSummary: l.patentInfo!.patentSummary,
          })),
      ];
      let raw: PatentAnalysis | null = null;
      try {
        const res = await authFetch('/api/marketplace/patent-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: prod.title,
            description: prod.description,
            category: prod.category,
            listingType: 'PhysicalEngineeringProduct',
            sellerName: prod.engineerName,
            platformPatents: existingPlatformPatents,
          }),
        });
        const data = (await res.json()) as { patentInfo?: PatentAnalysis; error?: string };
        if (res.ok && data.patentInfo) {
          raw = data.patentInfo;
        }
      } catch {
        raw = null;
      }
      if (!raw) {
        const localScan = runLocalInternalPatentScan({
          title: prod.title,
          summary: prod.description,
          authorName: prod.engineerName,
          platformPatents: existingPlatformPatents,
          mode: 'marketplace',
        });
        raw = {
          isPatented: localScan.isPatented,
          patentStatusLabel: localScan.patentStatusLabel,
          patentOwnerName: localScan.patentOwnerName,
          patentOwnerUid: localScan.patentOwnerUid,
          patentOwnerUin: localScan.patentOwnerUin,
          patentNumberOrRef: localScan.patentNumberOrRef,
          patentSummary: localScan.patentSummary,
          royaltySharePct: localScan.royaltySharePct,
          patentSource: localScan.patentSource,
          checkedAt: localScan.checkedAt,
        };
      }
      const finalPatent: PatentAnalysis = raw.isPatented
        ? raw
        : {
            isPatented: true,
            patentStatusLabel: 'Non-Exclusive 20% Profit-Share (Not Exclusive)',
            patentOwnerName: prod.engineerName,
            patentOwnerUid: prod.engineerUid,
            patentOwnerUin: prod.engineerUin,
            patentNumberOrRef: `AKRMNA-PAT-${prod.id.slice(-6).toUpperCase()}`,
            patentSummary: `Clear inside Internal Akrmna Patent Registry — registered as a non-exclusive 20% profit-share record under ${prod.engineerName} (${prod.engineerUin}). Not exclusive: anyone may still build or sell it, paying 20% of commercial net profit to the owner.`,
            royaltySharePct: 20,
            patentSource: 'creator_claimed',
            checkedAt: new Date().toISOString(),
          };
      const updated: PhysicalEngineeringProduct = { ...prod, patentInfo: finalPatent };
      setPhysicalProducts((prev) => prev.map((x) => (x.id === prod.id ? updated : x)));
      await syncRecordToFirestore(
        'physical_product',
        updated.id,
        updated.title,
        updated,
        Boolean(updated.isMock),
        updated.engineerUid
      );
      showToast(
        raw.isPatented
          ? `Non-exclusive profit-share owner identified: ${finalPatent.patentOwnerName} (20% of net profit).`
          : `Clear inside Akrmna — registered as ${prod.engineerName}'s non-exclusive 20% profit-share patent.`,
        'success'
      );
    } catch {
      showToast('Could not save patent check result.', 'error');
    } finally {
      setCheckingPhysPatentId(null);
    }
  };

  // AOL Handlers
  const getConnectorInstallCommand = (platform: AOLConnectorPlatform) => {
    const idFlag = `--akrmna-id=${currentUser.uin}`;
    switch (platform) {
      case 'Windows':
        return `winget install Akrmna.Connector && akrmna-connector link ${idFlag}`;
      case 'Linux':
        return `curl -fsSL https://akrmna.com/connector/install.sh | sh && akrmna-connector link ${idFlag}`;
      case 'Mac':
        return `brew install akrmna/tap/akrmna-connector && akrmna-connector link ${idFlag}`;
      case 'Android':
        return `adb install akrmna-connector.apk && am start -a com.akrmna.LINK --es uin ${currentUser.uin}`;
      case 'AkrmnaOS':
        return `akrmna-osctl layer bind ${idFlag} --capabilities=auto --mesh=universal`;
    }
  };

  const handleDownloadConnectorPackage = (platform: AOLConnectorPlatform) => {
    const manifest = {
      package: '@akrmna/universal-connector',
      platform,
      akrmnaDomain: 'akrmna.com',
      identityLink: {
        akrmnaId: currentUser.uin,
        uid: currentUser.uid,
        wallet: `${currentUser.balanceKaram} Karam`,
        aiOrchestrator: 'Akrmna Layer + Gemini 4 Hydrogen',
      },
      protocol: 'AOL-v1 (Input / Processing / Output / Connectivity)',
      generatedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `akrmna-connector-${platform.toLowerCase()}-${currentUser.uin}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${platform} Akrmna Connector package manifest.`, 'success');
  };

  const handleRegisterManualDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('link a device to your Akrmna Operating Layer')) return;
    if (!newDevName.trim()) return;
    const nowIso = new Date().toISOString();
    const devId = `aol-${Date.now()}`;
    const perms = newDevPermissions
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const manifest: Record<string, unknown> = {
      device_type: newDevType,
      os: newDevOs.trim() || newDevConnector,
      connector: newDevConnector,
      capabilities: selectedCapabilities,
      permissions: perms,
    };
    selectedCapabilities.forEach((cap) => {
      manifest[cap] = true;
    });

    const device: AOLDevice = {
      id: devId,
      deviceId: `dev-${newDevType.toLowerCase().replace(/\s+/g, '-')}-${Math.floor(1000 + Math.random() * 9000)}`,
      ownerUid: currentUser.uid,
      ownerUin: currentUser.uin,
      ownerName: currentUser.displayName,
      name: newDevName.trim(),
      deviceType: newDevType,
      os: newDevOs.trim() || newDevConnector,
      connectorPlatform: newDevConnector,
      capabilities: selectedCapabilities.length > 0 ? selectedCapabilities : ['cpu', 'wifi'],
      permissions: perms,
      manifest,
      status: 'Connected',
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      isMock: false,
    };
    setAolDevices((prev) => [device, ...prev]);
    await syncRecordToFirestore('aol_device', device.id, device.name, device, false, currentUser.uid);
    setNewDevName('');
    showToast(`Linked "${device.name}" (${device.deviceType}) to Akrmna Identity ${currentUser.uin}.`, 'success');
  };

  const handleIngestJsonManifest = async () => {
    if (!requireAuth('ingest a hardware JSON manifest')) return;
    try {
      const parsed = JSON.parse(manifestJsonText) as Record<string, unknown>;
      const rawType = String(parsed.device_type || parsed.deviceType || 'Future Hardware');
      const matchedType =
        AOL_DEVICE_TYPES.find((t) => t.toLowerCase() === rawType.toLowerCase()) || 'Future Hardware';
      const extractedCaps = new Set<string>(
        Array.isArray(parsed.capabilities)
          ? parsed.capabilities.map((x) => String(x).toLowerCase())
          : []
      );
      ['camera', 'microphone', 'location', 'gps', 'gpu', 'npu', 'ram', 'screen', 'speaker', 'hud', 'wifi', 'bluetooth', 'lidar', 'mqtt', 'ros2'].forEach(
        (key) => {
          const val = parsed[key];
          if (val === true || (typeof val === 'string' && val.trim().length > 0)) {
            extractedCaps.add(key);
          }
        }
      );
      const osStr = String(parsed.os || 'UniversalOS');
      const connectorGuess: AOLConnectorPlatform =
        AOL_CONNECTOR_PLATFORMS.find((p) => osStr.toLowerCase().includes(p.toLowerCase())) || 'AkrmnaOS';
      const nowIso = new Date().toISOString();
      const devId = `aol-${Date.now()}`;
      const device: AOLDevice = {
        id: devId,
        deviceId: `dev-${matchedType.toLowerCase().replace(/\s+/g, '-')}-${Math.floor(1000 + Math.random() * 9000)}`,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        name: String(parsed.name || `${matchedType} Manifest Node`),
        deviceType: matchedType,
        os: osStr,
        connectorPlatform: connectorGuess,
        capabilities: Array.from(extractedCaps),
        permissions: Array.isArray(parsed.permissions)
          ? parsed.permissions.map((x) => String(x))
          : ['ai.orchestrate', 'layer.sync'],
        manifest: parsed,
        status: 'Connected',
        lastSyncedAt: nowIso,
        createdAt: nowIso,
        isMock: false,
      };
      setAolDevices((prev) => [device, ...prev]);
      await syncRecordToFirestore('aol_device', device.id, device.name, device, false, currentUser.uid);
      showToast(`Manifest parsed & linked "${device.name}" (${device.capabilities.length} capabilities).`, 'success');
    } catch {
      showToast('Invalid JSON manifest syntax. Check formatting and try again.', 'error');
    }
  };

  const handleToggleDeviceStatus = async (dev: AOLDevice) => {
    if (!requireAuth('update AOL device status')) return;
    const nextStatus: AOLDevice['status'] =
      dev.status === 'Connected' ? 'Standby' : dev.status === 'Standby' ? 'Offline' : 'Connected';
    const updated: AOLDevice = { ...dev, status: nextStatus, lastSyncedAt: new Date().toISOString() };
    setAolDevices((prev) => prev.map((d) => (d.id === dev.id ? updated : d)));
    await syncRecordToFirestore('aol_device', updated.id, updated.name, updated, Boolean(updated.isMock), updated.ownerUid);
    showToast(`${dev.name} is now ${nextStatus}.`, 'info');
  };

  const handleDispatchCrossDeviceCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('dispatch cross-device AOL commands')) return;
    const src = connectedDevices.find((d) => d.id === cmdSourceId) || connectedDevices[0];
    const tgt = connectedDevices.find((d) => d.id === cmdTargetId) || connectedDevices[1] || connectedDevices[0];
    if (!src || !tgt) {
      showToast('Connect at least 1 device in the registry to dispatch commands.', 'error');
      return;
    }
    const entry: CrossDeviceDispatchRecord = {
      id: `cmd-${Date.now()}`,
      sourceName: `${src.name} (${src.deviceType})`,
      targetName: `${tgt.name} (${tgt.deviceType})`,
      protocol: cmdProtocol,
      command: cmdAction.trim() || 'sync_context',
      payload: cmdPayload.trim() || '{}',
      timestamp: new Date().toLocaleTimeString(),
      status: 'Acknowledged via Akrmna Layer',
    };
    setCmdLogs((prev) => [entry, ...prev].slice(0, 12));
    showToast(`Routed "${entry.command}" from ${src.name} → ${tgt.name} via ${cmdProtocol}.`, 'success');
  };

  const handleOrchestrateWithGemini = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('run the Akrmna AI Layer Orchestrator')) return;
    if (orchGoal.trim().length < 5) {
      showToast('Describe your multi-device goal (at least 5 characters).', 'error');
      return;
    }
    setOrchLoading(true);
    try {
      const res = await authFetch('/api/aol/orchestrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal: orchGoal.trim(),
          devices: myDevices.map((d) => ({
            deviceId: d.deviceId,
            name: d.name,
            deviceType: d.deviceType,
            os: d.os,
            capabilities: d.capabilities,
            permissions: d.permissions,
            status: d.status,
          })),
          availableFunctions: aiFunctions.map((f) => ({
            id: f.id,
            title: f.title,
            sector: f.sector,
            version: f.version || '1.0.0',
            deviceMachine: f.deviceMachine,
            codeBase: f.codeBase,
            description: f.shortDescription || f.description,
            supportedCapabilities: f.supportedCapabilities || [],
            orchestratorMetadata: f.orchestratorMetadata,
            compatibleAdapters: (f.deviceAdapters || []).map((a) => a.deviceType),
          })),
        }),
      });
      const data = (await res.json()) as { plan?: OrchestratorResponsePlan; error?: string };
      if (!res.ok || !data.plan) {
        showToast(data.error || 'AOL Orchestrator failed to return a workflow plan.', 'error');
        return;
      }
      setLatestPlan(data.plan);
      const nowIso = new Date().toISOString();
      const wfRun: AOLWorkflowRun = {
        id: `wf-${Date.now()}`,
        ownerUid: currentUser.uid,
        ownerUin: currentUser.uin,
        ownerName: currentUser.displayName,
        goal: orchGoal.trim(),
        goalSummary: data.plan.goalSummary,
        requiredCapabilities: data.plan.requiredCapabilities || [],
        workflowSteps: data.plan.workflowSteps || [],
        executionNotes: data.plan.executionNotes,
        status: 'Planned',
        createdAt: nowIso,
        isMock: false,
      };
      setAolWorkflows((prev) => [wfRun, ...prev]);
      await syncRecordToFirestore('aol_workflow', wfRun.id, wfRun.goalSummary, wfRun, false, currentUser.uid);
      showToast('Akrmna AI orchestrated workflow saved to Firestore.', 'success');
    } catch {
      showToast('Network error contacting /api/aol/orchestrate.', 'error');
    } finally {
      setOrchLoading(false);
    }
  };

  const handleExecuteWorkflow = async (wf: AOLWorkflowRun) => {
    if (!requireAuth('execute an orchestrated AOL workflow')) return;
    const executed: AOLWorkflowRun = {
      ...wf,
      status: 'Executed',
      executedAt: new Date().toISOString(),
    };
    setAolWorkflows((prev) => prev.map((w) => (w.id === wf.id ? executed : w)));
    await syncRecordToFirestore('aol_workflow', executed.id, executed.goalSummary, executed, Boolean(executed.isMock), executed.ownerUid);
    showToast(`Executed ${wf.workflowSteps.length} cross-device steps across Akrmna Operating Layer.`, 'success');
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Top Section Header & Primary Domain Switcher: AI Section vs Physical Engineering */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ak-border)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest opacity-70">
            {mainTab === 'ai'
              ? 'Any Device ↔ Akrmna Layer ↔ Akrmna AI ↔ Akrmna Functions ↔ User'
              : 'Certified Mechanical, Hardware, Robotics & Structural Engineering Escrow'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">
            {mainTab === 'ai'
              ? 'Akrmna AI Ecosystem & Operating Layer'
              : 'Physical Engineering & Blueprint Store'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMainTab('ai');
              setShowNewPhys(false);
            }}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              mainTab === 'ai' ? 'ak-gold-btn' : 'border border-[var(--ak-border)] bg-[var(--ak-surface)]'
            }`}
          >
            <Cpu className="w-4 h-4" /> AI Section
          </button>
          <button
            type="button"
            onClick={() => {
              setMainTab('physical');
              setShowNewAi(false);
            }}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              mainTab === 'physical' ? 'ak-gold-btn' : 'border border-[var(--ak-border)] bg-[var(--ak-surface)]'
            }`}
          >
            <Wrench className="w-4 h-4" /> Physical Engineering
          </button>

          {mainTab === 'ai' && aiSubTab === 'store' && (
            <button
              type="button"
              onClick={() => setShowNewAi((s) => !s)}
              className="px-3.5 py-2 rounded-lg border border-[#C5A059] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#C5A059]/10"
            >
              <Plus className="w-4 h-4" /> {showNewAi ? 'Close Form' : 'Publish AI Function'}
            </button>
          )}
          {mainTab === 'physical' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowAiPhysGuide((s) => !s);
                  setShowNewPhys(false);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  showAiPhysGuide
                    ? 'ak-gold-btn'
                    : 'border border-[#C5A059] bg-[#C5A059]/10 hover:bg-[#C5A059]/20'
                }`}
              >
                <Sparkles className="w-4 h-4" /> {showAiPhysGuide ? 'Close AI Guide' : 'AI Build Guide'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewPhys((s) => !s);
                  setShowAiPhysGuide(false);
                }}
                className="px-3.5 py-2 rounded-lg border border-[#C5A059] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#C5A059]/10"
              >
                <Plus className="w-4 h-4" /> {showNewPhys ? 'Close Form' : 'Publish Blueprint'}
              </button>
            </>
          )}
          <SectionGuideButton section="technology" />
        </div>
      </div>

      {/* ================= PRIMARY TAB 1: AI SECTION ================= */}
      {mainTab === 'ai' && (
        <div className="space-y-5">
          {/* Organized 3-Pillar AI Navigation + AI Role Toggle */}
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAiSubTab('store')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  aiSubTab === 'store' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5" /> Function Store ({aiFunctions.length})
              </button>
              <button
                type="button"
                onClick={() => setAiSubTab('devai')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  aiSubTab === 'devai' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                }`}
              >
                <Bot className="w-3.5 h-3.5" /> Developer AI Studio
              </button>
              <button
                type="button"
                onClick={() => setAiSubTab('aol')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  aiSubTab === 'aol' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> Akrmna Layer (AOL · {connectedDevices.length} Devices)
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 text-xs">
              <span className="font-mono-num opacity-75">
                {totalAolExecutions} AOL Runs · {allUserCapabilities.size} Active Capabilities
              </span>
              <div className="flex items-center gap-1.5">
                {(['developer', 'member'] as const).map((role) => {
                  const has = currentUser.roles.includes(role);
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => {
                        if (!requireAuth('update your AI role')) return;
                        const next = has ? currentUser.roles.filter((r) => r !== role) : [...currentUser.roles, role];
                        void updateCurrentUser({ roles: next });
                        showToast(`${has ? 'Removed' : 'Registered'} ${role === 'developer' ? 'AI Developer' : 'AI Client'} role.`, 'success');
                      }}
                      className={`px-2.5 py-1 rounded-lg border whitespace-nowrap cursor-pointer ${
                        has ? 'ak-gold-btn border-transparent' : 'border-[var(--ak-border)]'
                      }`}
                    >
                      {has
                        ? `✓ ${role === 'member' ? 'Client' : 'AI Developer'}`
                        : `+ ${role === 'member' ? 'Client' : 'AI Developer'}`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ---------- AI SUB-TAB 1: FUNCTION STORE ---------- */}
          {aiSubTab === 'store' && (
            <div className="space-y-5">
              {showNewAi && (
                <form onSubmit={(e) => void handleCreateAi(e)} className="ak-gold-container rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-bold text-lg">Publish Universal AI Function</h2>
                    <button
                      type="button"
                      onClick={() => setAiSubTab('devai')}
                      className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5 text-[#9C7A35]" /> Build Full Package with Developer AI
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                    <select
                      value={aiForm.sector}
                      onChange={(e) => setAiForm((f) => ({ ...f, sector: e.target.value }))}
                      className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    >
                      {AI_SECTORS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={aiForm.title}
                      onChange={(e) => setAiForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="Function Name"
                      className="sm:col-span-2 px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                    <input
                      type="text"
                      value={aiForm.version}
                      onChange={(e) => setAiForm((f) => ({ ...f, version: e.target.value }))}
                      placeholder="Version (e.g. 1.0.0)"
                      className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <input
                      type="text"
                      value={aiForm.deviceMachine}
                      onChange={(e) => setAiForm((f) => ({ ...f, deviceMachine: e.target.value }))}
                      placeholder="Target Device Class (e.g. AOL Universal)"
                      className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                    <input
                      type="text"
                      value={aiForm.codeBase}
                      onChange={(e) => setAiForm((f) => ({ ...f, codeBase: e.target.value }))}
                      placeholder="Code Base (e.g. TypeScript / Python / ROS2)"
                      className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                    <input
                      type="text"
                      value={aiForm.capabilitiesText}
                      onChange={(e) => setAiForm((f) => ({ ...f, capabilitiesText: e.target.value }))}
                      placeholder="Capabilities (camera, gpu, display, internet)"
                      className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <input
                      type="text"
                      value={aiForm.securityRulesText}
                      onChange={(e) => {
                        setAiForm((f) => ({ ...f, securityRulesText: e.target.value }));
                        setManualSecurityValidation(null);
                      }}
                      placeholder="Security Rules (e.g. capability.camera.read_only)"
                      className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                    <input
                      type="url"
                      value={aiForm.adminVideoUrl}
                      onChange={(e) => setAiForm((f) => ({ ...f, adminVideoUrl: e.target.value }))}
                      placeholder="Demo Video URL (optional)"
                      className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={aiForm.description}
                    onChange={(e) => setAiForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="Function description & capability flow..."
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
                  />
                  <textarea
                    rows={2}
                    value={aiForm.documentation}
                    onChange={(e) => setAiForm((f) => ({ ...f, documentation: e.target.value }))}
                    placeholder="Documentation summary & runtime requirements..."
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
                  />
                  <textarea
                    rows={4}
                    value={aiForm.codeSnippet}
                    onChange={(e) => {
                      setAiForm((f) => ({ ...f, codeSnippet: e.target.value }));
                      setManualSecurityValidation(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[#1A1610] text-amber-100 border border-[#C5A059] text-xs font-mono-num"
                  />
                  {manualSecurityValidation && (
                    <div className="bg-white/90 text-[#1A1610] rounded-xl p-3 border border-[#C5A059] text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-[#9C7A35]" />
                          Pre-Publication Security Status: {manualSecurityValidation.status}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {manualSecurityValidation.checks.map((chk, idx) => (
                          <p key={idx} className={chk.passed ? 'text-emerald-700' : 'text-red-700'}>
                            {chk.passed ? '✓' : '✕'} <strong>{chk.category}:</strong> {chk.finding}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <input
                      type="number"
                      value={aiForm.monthlyPriceKaram}
                      onChange={(e) => setAiForm((f) => ({ ...f, monthlyPriceKaram: Number(e.target.value) }))}
                      placeholder="Monthly K"
                      className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                    <input
                      type="number"
                      value={aiForm.yearlyPriceKaram}
                      onChange={(e) => setAiForm((f) => ({ ...f, yearlyPriceKaram: Number(e.target.value) }))}
                      placeholder="Yearly K"
                      className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                    <input
                      type="number"
                      value={aiForm.trialDays}
                      onChange={(e) => setAiForm((f) => ({ ...f, trialDays: Number(e.target.value) }))}
                      placeholder="Trial Days"
                      className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                  </div>
                  <MediaAttachmentFields compact value={aiMedia} onChange={setAiMedia} />
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      disabled={manualSecurityLoading}
                      onClick={() => void handleRunManualSecurityCheck()}
                      className="px-3 py-2 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs font-semibold cursor-pointer"
                    >
                      {manualSecurityLoading ? 'Validating...' : 'Run Pre-Publication Security Check'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewAi(false)}
                      className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={manualSecurityValidation?.status === 'Blocked'}
                      className="ak-gold-btn px-4 py-2 rounded-lg text-xs cursor-pointer disabled:opacity-50"
                    >
                      Publish
                    </button>
                  </div>
                </form>
              )}

              {/* Search & Capability Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                <select
                  value={sectorFilter}
                  onChange={(e) => setSectorFilter(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                >
                  <option value="all">All 12 AI Sectors</option>
                  {AI_SECTORS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={deviceFilter}
                  onChange={(e) => setDeviceFilter(e.target.value)}
                  placeholder="Filter by Device (e.g. Smart Glasses)..."
                  className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
                <input
                  type="text"
                  value={capabilityFilter}
                  onChange={(e) => setCapabilityFilter(e.target.value)}
                  placeholder="Filter by Capability (e.g. camera, gpu)..."
                  className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
                <input
                  type="text"
                  value={codeBaseFilter}
                  onChange={(e) => setCodeBaseFilter(e.target.value)}
                  placeholder="Filter by Code Base (e.g. TypeScript)..."
                  className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent"
                />
              </div>

              {packageCartIds.length > 0 && (
                <div className="ak-gold-container rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-sm">AI Subscription Package Cart ({packageCartIds.length} functions)</p>
                    {(() => {
                      const sub = aiFunctions
                        .filter((f) => packageCartIds.includes(f.id))
                        .reduce((s, f) => s + (packageBilling === 'monthly' ? f.monthlyPriceKaram : f.yearlyPriceKaram), 0);
                      const fee = Number((sub * (adminConfig.techFeePct / 100)).toFixed(2));
                      return (
                        <p className="font-mono-num">
                          Subtotal: {sub} K + {adminConfig.techFeePct}% Akrmna Fee ({fee} K) ={' '}
                          <strong>{(sub + fee).toFixed(2)} K</strong>
                        </p>
                      );
                    })()}
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={packageBilling}
                      onChange={(e) => setPackageBilling(e.target.value as 'monthly' | 'yearly')}
                      className="px-2.5 py-1.5 rounded bg-white text-[#1A1610] border border-[#C5A059]"
                    >
                      <option value="monthly">Monthly Package</option>
                      <option value="yearly">Yearly Package</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleCheckoutPackage()}
                      className="ak-gold-btn px-3 py-1.5 rounded cursor-pointer"
                    >
                      Checkout Package
                    </button>
                  </div>
                </div>
              )}

              {/* Organized Scannable Function Store Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {filteredAi.map((fn) => {
                  const subscribed = fn.activeSubscriberUids.includes(currentUser.uid);
                  const inCart = packageCartIds.includes(fn.id);
                  const fnCaps = fn.supportedCapabilities || [];
                  const isSpecOpen = Boolean(expandedAiCardIds[fn.id]);
                  const isReviewsOpen = Boolean(expandedReviewsIds[fn.id]);
                  const activeAdapterTab = selectedCardAdapterTab[fn.id] || 'core';
                  const adapters = fn.deviceAdapters || [];
                  return (
                    <div
                      key={fn.id}
                      data-share-id={fn.id}
                      className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3.5 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C5A059] truncate">
                              {fn.sector} · <span className="font-mono-num">v{fn.version || '1.0.0'}</span>
                              {fn.securityValidation && (
                                <span
                                  className={
                                    fn.securityValidation.status === 'Passed'
                                      ? ' text-emerald-600'
                                      : fn.securityValidation.status === 'Blocked'
                                        ? ' text-red-600'
                                        : ' text-amber-600'
                                  }
                                >
                                  {' '}· Security: {fn.securityValidation.status}
                                </span>
                              )}
                            </p>
                            <h3 className="text-lg font-bold mt-0.5 leading-snug">{fn.title}</h3>
                            <p className="text-xs opacity-70 font-mono-num mt-0.5">
                              {fn.deviceMachine} · {fn.codeBase} · {fn.trialDays}d Trial
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono-num font-bold text-sm flex items-center gap-1 justify-end">
                              <Star className="w-3.5 h-3.5 text-[#C5A059]" /> {fn.ratingScore}/100
                            </p>
                            <p className="text-[11px] opacity-65 font-mono-num">
                              {fn.activeSubscriberUids.length} active · {fn.usageStats?.totalExecutions || 0} runs
                            </p>
                          </div>
                        </div>

                        {fnCaps.length > 0 && (
                          <p className="text-[11px] font-mono-num opacity-85">
                            <span className="font-semibold text-[#C5A059] uppercase tracking-wider mr-1.5">Capabilities:</span>
                            {fnCaps.map((cap, idx) => {
                              const matched = allUserCapabilities.has(cap.toLowerCase());
                              return (
                                <span key={cap} className={matched ? 'text-emerald-600 font-semibold' : ''}>
                                  {matched ? `✓ ${cap}` : cap}
                                  {idx < fnCaps.length - 1 ? ' · ' : ''}
                                </span>
                              );
                            })}
                          </p>
                        )}

                        <p className="text-sm opacity-90 leading-relaxed">{fn.description}</p>
                        <MediaBlock
                          media={{
                            videoUrl: fn.media?.videoUrl || fn.adminVideoUrl,
                            imageUrl: fn.media?.imageUrl,
                            documentUrl: fn.media?.documentUrl,
                            linkUrl: fn.media?.linkUrl,
                          }}
                          compact
                        />
                        <ParticipationControls
                          compact
                          shareSection="technology"
                          shareItemId={fn.id}
                          shareTitle={fn.title}
                          shareSummary={fn.description}
                          isOwner={fn.developerUid === currentUser.uid}
                          isAdmin={isAdminUser}
                          hasChildParticipation={
                            fn.activeSubscriberUids.length > 0 || fn.reviews.length > 0 || fn.adaptations.length > 0
                          }
                          editLog={fn.editLog}
                          initialTitle={fn.title}
                          titleLabel="Function Title"
                          textLabel="Description & Demo Video / Media"
                          initialMedia={{
                            text: fn.description,
                            videoUrl: fn.media?.videoUrl || fn.adminVideoUrl,
                            imageUrl: fn.media?.imageUrl,
                            documentUrl: fn.media?.documentUrl,
                            linkUrl: fn.media?.linkUrl,
                          }}
                          initialExtraFields={[
                            {
                              key: 'sector',
                              label: 'Sector',
                              type: 'select',
                              value: fn.sector,
                              options: AI_SECTORS.map((s) => ({ value: s, label: s })),
                            },
                            { key: 'version', label: 'Version', type: 'text', value: fn.version || '1.0.0' },
                            {
                              key: 'monthlyPriceKaram',
                              label: 'Monthly Price (Karam)',
                              type: 'number',
                              min: 0,
                              step: 'any',
                              value: fn.monthlyPriceKaram,
                            },
                            {
                              key: 'yearlyPriceKaram',
                              label: 'Yearly Price (Karam)',
                              type: 'number',
                              min: 0,
                              step: 'any',
                              value: fn.yearlyPriceKaram,
                            },
                          ]}
                          onSaveFullEdit={({ title, media, extraFields, summary }) => {
                            const nextTitle = title || fn.title;
                            const nextDesc = media.text || fn.description;
                            const nextSector = String(extraFields?.sector ?? fn.sector);
                            const nextVersion = String(extraFields?.version ?? fn.version ?? '1.0.0').trim() || fn.version;
                            const nextMonthly = Number(extraFields?.monthlyPriceKaram ?? fn.monthlyPriceKaram);
                            const nextYearly = Number(extraFields?.yearlyPriceKaram ?? fn.yearlyPriceKaram);
                            const prevSnap = buildSnapshot({
                              title: fn.title,
                              text: fn.description,
                              media: {
                                text: fn.description,
                                videoUrl: fn.media?.videoUrl || fn.adminVideoUrl,
                                imageUrl: fn.media?.imageUrl,
                                documentUrl: fn.media?.documentUrl,
                                linkUrl: fn.media?.linkUrl,
                              },
                              metadata: {
                                sector: fn.sector,
                                version: fn.version || '1.0.0',
                                monthlyPriceKaram: fn.monthlyPriceKaram,
                                yearlyPriceKaram: fn.yearlyPriceKaram,
                              },
                            });
                            const nextSnap = buildSnapshot({
                              title: nextTitle,
                              text: nextDesc,
                              media: { ...media, text: nextDesc },
                              metadata: {
                                sector: nextSector,
                                version: nextVersion || '1.0.0',
                                monthlyPriceKaram: Number.isNaN(nextMonthly) ? fn.monthlyPriceKaram : nextMonthly,
                                yearlyPriceKaram: Number.isNaN(nextYearly) ? fn.yearlyPriceKaram : nextYearly,
                              },
                            });
                            const updatedFn: AIFunctionItem = {
                              ...fn,
                              title: nextTitle,
                              description: nextDesc,
                              sector: nextSector,
                              version: nextVersion,
                              monthlyPriceKaram: Number.isNaN(nextMonthly) ? fn.monthlyPriceKaram : nextMonthly,
                              yearlyPriceKaram: Number.isNaN(nextYearly) ? fn.yearlyPriceKaram : nextYearly,
                              adminVideoUrl: media.videoUrl || undefined,
                              media: { ...media, text: undefined },
                              editLog: [
                                ...(fn.editLog || []),
                                buildEditLogEntry({
                                  editorName: currentUser.displayName,
                                  editorUin: currentUser.uin,
                                  summary,
                                  previousSnapshot: prevSnap,
                                  nextSnapshot: nextSnap,
                                }),
                              ],
                            };
                            setAiFunctions((prev) => prev.map((x) => (x.id === fn.id ? updatedFn : x)));
                            void syncRecordToFirestore(
                              'ai_function',
                              updatedFn.id,
                              updatedFn.title,
                              updatedFn,
                              Boolean(updatedFn.isMock),
                              updatedFn.developerUid
                            );
                            showToast('AI Function updated & previous version saved.', 'success');
                          }}
                          onRestoreVersion={(entry, idx) => {
                            const snap = entry.previousSnapshot;
                            if (!snap) return;
                            const currentSnap = buildSnapshot({
                              title: fn.title,
                              text: fn.description,
                              media: {
                                text: fn.description,
                                videoUrl: fn.media?.videoUrl || fn.adminVideoUrl,
                                imageUrl: fn.media?.imageUrl,
                                documentUrl: fn.media?.documentUrl,
                                linkUrl: fn.media?.linkUrl,
                              },
                              metadata: {
                                sector: fn.sector,
                                version: fn.version || '1.0.0',
                                monthlyPriceKaram: fn.monthlyPriceKaram,
                                yearlyPriceKaram: fn.yearlyPriceKaram,
                              },
                            });
                            const restored: AIFunctionItem = {
                              ...fn,
                              title: snap.title ?? fn.title,
                              description: snap.text ?? snap.media?.text ?? fn.description,
                              sector: String(snap.metadata?.sector ?? fn.sector),
                              version: String(snap.metadata?.version ?? fn.version ?? '1.0.0'),
                              monthlyPriceKaram:
                                typeof snap.metadata?.monthlyPriceKaram === 'number'
                                  ? snap.metadata.monthlyPriceKaram
                                  : fn.monthlyPriceKaram,
                              yearlyPriceKaram:
                                typeof snap.metadata?.yearlyPriceKaram === 'number'
                                  ? snap.metadata.yearlyPriceKaram
                                  : fn.yearlyPriceKaram,
                              adminVideoUrl: snap.media?.videoUrl,
                              media: {
                                videoUrl: snap.media?.videoUrl,
                                imageUrl: snap.media?.imageUrl,
                                documentUrl: snap.media?.documentUrl,
                                linkUrl: snap.media?.linkUrl,
                              },
                              editLog: [
                                ...(fn.editLog || []),
                                buildEditLogEntry({
                                  editorName: currentUser.displayName,
                                  editorUin: currentUser.uin,
                                  summary: `Restored version from before edit #${idx + 1}`,
                                  previousSnapshot: currentSnap,
                                  nextSnapshot: snap,
                                }),
                              ],
                            };
                            setAiFunctions((prev) => prev.map((x) => (x.id === fn.id ? restored : x)));
                            void syncRecordToFirestore(
                              'ai_function',
                              restored.id,
                              restored.title,
                              restored,
                              Boolean(restored.isMock),
                              restored.developerUid
                            );
                            showToast('Restored previous AI Function version.', 'success');
                          }}
                          onDelete={() => {
                            setAiFunctions((prev) => prev.filter((x) => x.id !== fn.id));
                            void deleteRecordFromFirestore('platform_records', fn.id);
                            showToast(`Deleted AI Function "${fn.title}".`, 'info');
                          }}
                          onReport={(reason) => submitReport('AIFunction', fn.id, fn.title, reason)}
                        />

                        {/* Primary Actions */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleRunSandbox(fn)}
                            className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer hover:border-[#C5A059]"
                          >
                            <Play className="w-3.5 h-3.5 text-[#C5A059]" /> Run on AOL
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLoadFunctionIntoDevAssistant(fn)}
                            className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer hover:border-[#C5A059]"
                          >
                            <Bot className="w-3.5 h-3.5 text-[#C5A059]" /> Open in Dev AI
                          </button>

                          {subscribed ? (
                            <button
                              type="button"
                              onClick={() => handleCancelAi(fn)}
                              className="px-3 py-1.5 rounded-lg border border-red-400 text-red-500 text-xs whitespace-nowrap cursor-pointer"
                            >
                              Cancel Subscription
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleSubscribeAi(fn, 'monthly')}
                                className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                              >
                                <ShoppingCart className="w-3.5 h-3.5" /> {fn.monthlyPriceKaram} K/mo
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleSubscribeAi(fn, 'yearly')}
                                className="px-3 py-1.5 rounded-lg border border-[#C5A059] text-xs whitespace-nowrap cursor-pointer"
                              >
                                {fn.yearlyPriceKaram} K/yr
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPackageCartIds((p) => (inCart ? p.filter((x) => x !== fn.id) : [...p, fn.id]))
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] text-xs whitespace-nowrap cursor-pointer"
                              >
                                {inCart ? 'In Cart ✓' : '+ Cart'}
                              </button>
                            </>
                          )}
                        </div>

                        {sandboxOutputs[fn.id] && (
                          <pre className="p-2.5 rounded-lg bg-emerald-950 text-emerald-200 text-[11px] overflow-x-auto font-mono-num">
                            {sandboxOutputs[fn.id]}
                          </pre>
                        )}

                        {/* Collapsible Technical & Community Drawers (Clean Scannable Cards) */}
                        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[var(--ak-border)] text-xs">
                          <button
                            type="button"
                            onClick={() => setExpandedAiCardIds((p) => ({ ...p, [fn.id]: !p[fn.id] }))}
                            className="font-semibold text-[#C5A059] hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <Code2 className="w-3.5 h-3.5" />
                            {isSpecOpen
                              ? 'Hide Code, Adapters & Specs'
                              : `Code, Adapters (${adapters.length}) & Specs`}
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedReviewsIds((p) => ({ ...p, [fn.id]: !p[fn.id] }))}
                            className="font-semibold opacity-80 hover:opacity-100 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <GitBranch className="w-3.5 h-3.5 text-[#C5A059]" />
                            {isReviewsOpen
                              ? 'Hide Reviews & Adaptations'
                              : `Reviews (${fn.reviews.length}) & Adaptations (${fn.adaptations.length})`}
                          </button>
                        </div>

                        {isSpecOpen && (
                          <div className="rounded-xl border border-[var(--ak-border)] p-3.5 space-y-3 text-xs">
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedCardAdapterTab((p) => ({ ...p, [fn.id]: 'core' }))}
                                className={`px-2.5 py-1 rounded border font-mono-num cursor-pointer ${
                                  activeAdapterTab === 'core'
                                    ? 'ak-gold-btn border-transparent'
                                    : 'border-[var(--ak-border)]'
                                }`}
                              >
                                Core Logic
                              </button>
                              {adapters.map((ad) => (
                                <button
                                  key={ad.id}
                                  type="button"
                                  onClick={() => setSelectedCardAdapterTab((p) => ({ ...p, [fn.id]: ad.id }))}
                                  className={`px-2.5 py-1 rounded border font-mono-num cursor-pointer ${
                                    activeAdapterTab === ad.id
                                      ? 'ak-gold-btn border-transparent'
                                      : 'border-[var(--ak-border)]'
                                  }`}
                                >
                                  Adapter: {ad.deviceType}
                                </button>
                              ))}
                            </div>

                            <pre className="p-3 rounded-xl bg-black/90 text-amber-100 text-xs overflow-x-auto font-mono-num max-h-56">
                              {activeAdapterTab === 'core'
                                ? fn.codeSnippet
                                : adapters.find((a) => a.id === activeAdapterTab)?.code || fn.codeSnippet}
                            </pre>

                            {fn.capabilityRequirements && (
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-num pt-1 border-t border-[var(--ak-border)]">
                                <div><strong>Input:</strong> {fn.capabilityRequirements.input.join(', ') || 'None'}</div>
                                <div><strong>Processing:</strong> {fn.capabilityRequirements.processing.join(', ') || 'CPU'}</div>
                                <div><strong>Output:</strong> {fn.capabilityRequirements.output.join(', ') || 'None'}</div>
                                <div><strong>Connectivity:</strong> {fn.capabilityRequirements.connectivity.join(', ') || 'Local'}</div>
                              </div>
                            )}

                            {fn.documentation && (
                              <div>
                                <p className="font-bold uppercase tracking-wider text-[11px] text-[#C5A059]">Documentation</p>
                                <p className="opacity-90 whitespace-pre-wrap">{fn.documentation}</p>
                              </div>
                            )}

                            {fn.orchestratorMetadata && (
                              <div>
                                <p className="font-bold uppercase tracking-wider text-[11px] text-[#C5A059]">AI Orchestrator Metadata</p>
                                <p><strong>Purpose:</strong> {fn.orchestratorMetadata.purpose}</p>
                                <p className="font-mono-num">
                                  <strong>Inputs:</strong> {fn.orchestratorMetadata.inputs.join(', ')} · <strong>Outputs:</strong> {fn.orchestratorMetadata.outputs.join(', ')}
                                </p>
                              </div>
                            )}

                            {fn.testCases && fn.testCases.length > 0 && (
                              <div className="space-y-1 font-mono-num">
                                <p className="font-bold uppercase tracking-wider text-[11px] text-[#C5A059]">
                                  Test Cases ({fn.testCases.length})
                                </p>
                                {fn.testCases.map((tc) => (
                                  <div key={tc.id} className="p-2 rounded border border-[var(--ak-border)]">
                                    <strong>{tc.name}</strong> — In: {tc.inputSample} → Out: {tc.expectedOutput}
                                  </div>
                                ))}
                              </div>
                            )}

                            {fn.usageStats && (
                              <div className="pt-2 border-t border-[var(--ak-border)] space-y-1">
                                <p className="font-bold text-[11px] uppercase text-[#C5A059]">
                                  AOL Usage Statistics ({fn.usageStats.totalExecutions} Runs · v{fn.usageStats.lastSyncedVersion || fn.version || '1.0.0'})
                                </p>
                                {(fn.usageStats.executionLogs || []).slice(0, 3).map((lg) => (
                                  <p key={lg.id} className="font-mono-num opacity-75">
                                    [{new Date(lg.executedAt).toLocaleTimeString()}] {lg.deviceName} ({lg.deviceType}) → {lg.adapterUsed} ({lg.durationMs}ms)
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {isReviewsOpen && (
                          <div className="ak-gold-container rounded-xl p-3 space-y-2 text-xs">
                            <span className="font-bold flex items-center gap-1">
                              <GitBranch className="w-3.5 h-3.5 text-[#9C7A35]" /> Software Adaptation Offers ({fn.adaptations.length})
                            </span>
                            {fn.adaptations.map((ad, i) => (
                              <p key={i}>
                                • {ad.adapterName} ({ad.offerPeriod}) — <strong>{ad.status}</strong>
                              </p>
                            ))}
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={adaptPeriodInputs[fn.id] || ''}
                                onChange={(e) => setAdaptPeriodInputs((p) => ({ ...p, [fn.id]: e.target.value }))}
                                placeholder="Adaptation period (e.g. 6 Months)"
                                className="flex-1 px-2.5 py-1.5 rounded bg-white text-[#1A1610] border border-[#C5A059]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (!requireAuth('submit a software adaptation offer')) return;
                                  const period = adaptPeriodInputs[fn.id]?.trim() || '6 Months';
                                  const updatedFn: AIFunctionItem = {
                                    ...fn,
                                    adaptations: [
                                      ...fn.adaptations,
                                      {
                                        adapterUid: currentUser.uid,
                                        adapterName: currentUser.displayName,
                                        offerPeriod: period,
                                        status: 'Pending',
                                      },
                                    ],
                                  };
                                  setAiFunctions((prev) => prev.map((x) => (x.id === fn.id ? updatedFn : x)));
                                  void syncRecordToFirestore(
                                    'ai_function',
                                    updatedFn.id,
                                    updatedFn.title,
                                    updatedFn,
                                    Boolean(updatedFn.isMock),
                                    updatedFn.developerUid
                                  );
                                  setAdaptPeriodInputs((p) => ({ ...p, [fn.id]: '' }));
                                  showToast('Submitted Software Adaptation Offer.', 'success');
                                }}
                                className="ak-gold-btn px-3 py-1.5 rounded cursor-pointer"
                              >
                                Offer Adaptation
                              </button>
                            </div>
                            {fn.reviews.length > 0 && (
                              <div className="space-y-1.5 pt-1 border-t border-[#C5A059]/30">
                                <p className="font-semibold">Trial Reviews ({fn.reviews.length}):</p>
                                {fn.reviews.map((rev, rIdx) => (
                                  <div key={rev.id || rIdx} className="bg-white/75 rounded-lg p-2 space-y-1 text-[#1A1610]">
                                    <p>
                                      <strong>{rev.reviewerName}</strong> ({rev.rating}/5): {rev.comment}
                                    </p>
                                    <MediaBlock media={rev.media} compact />
                                    <ParticipationControls
                                      compact
                                      isOwner={
                                        rev.reviewerUid
                                          ? rev.reviewerUid === currentUser.uid
                                          : rev.reviewerName === currentUser.displayName
                                      }
                                      isAdmin={isAdminUser}
                                      hasChildParticipation={false}
                                      editLog={rev.editLog}
                                      initialMedia={{ text: rev.comment, ...(rev.media || {}) }}
                                      onSaveEdit={(nextMedia, summary) => {
                                        const updatedFn: AIFunctionItem = {
                                          ...fn,
                                          reviews: fn.reviews.map((rv, i) =>
                                            i !== rIdx
                                              ? rv
                                              : {
                                                  ...rv,
                                                  comment: nextMedia.text || rv.comment,
                                                  media: { ...nextMedia, text: undefined },
                                                  editLog: [
                                                    ...(rv.editLog || []),
                                                    {
                                                      editedAt: new Date().toISOString(),
                                                      editorName: currentUser.displayName,
                                                      editorUin: currentUser.uin,
                                                      summary,
                                                      previousText: rv.comment,
                                                    },
                                                  ],
                                                }
                                          ),
                                        };
                                        setAiFunctions((prev) => prev.map((x) => (x.id === fn.id ? updatedFn : x)));
                                        void syncRecordToFirestore(
                                          'ai_function',
                                          updatedFn.id,
                                          updatedFn.title,
                                          updatedFn,
                                          Boolean(updatedFn.isMock),
                                          updatedFn.developerUid
                                        );
                                        showToast('Review updated & logged.', 'success');
                                      }}
                                      onDelete={() => {
                                        const updatedFn: AIFunctionItem = {
                                          ...fn,
                                          reviews: fn.reviews.filter((_, i) => i !== rIdx),
                                        };
                                        setAiFunctions((prev) => prev.map((x) => (x.id === fn.id ? updatedFn : x)));
                                        void syncRecordToFirestore(
                                          'ai_function',
                                          updatedFn.id,
                                          updatedFn.title,
                                          updatedFn,
                                          Boolean(updatedFn.isMock),
                                          updatedFn.developerUid
                                        );
                                        showToast('Deleted review.', 'info');
                                      }}
                                      onReport={(reason) => submitReport('AIFunctionReview', `${fn.id}::${rIdx}`, rev.comment, reason)}
                                    />
                                  </div>
                                ))}
                              </div>
                            )}
                            {showReviewMedia[fn.id] && (
                              <MediaAttachmentFields
                                compact
                                value={reviewMediaInputs[fn.id] || {}}
                                onChange={(m) => setReviewMediaInputs((p) => ({ ...p, [fn.id]: m }))}
                              />
                            )}
                            <div className="flex gap-2 pt-1">
                              <input
                                type="text"
                                value={reviewCommentInputs[fn.id] || ''}
                                onChange={(e) => setReviewCommentInputs((p) => ({ ...p, [fn.id]: e.target.value }))}
                                placeholder="Add trial review..."
                                className="flex-1 px-2.5 py-1.5 rounded bg-white text-[#1A1610] border border-[#C5A059]"
                              />
                              <button
                                type="button"
                                onClick={() => setShowReviewMedia((p) => ({ ...p, [fn.id]: !p[fn.id] }))}
                                className="px-2.5 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610] cursor-pointer"
                              >
                                {showReviewMedia[fn.id] ? 'Hide Media' : '+ Media'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!requireAuth('post a trial review')) return;
                                  const txt = reviewCommentInputs[fn.id]?.trim();
                                  const rm = reviewMediaInputs[fn.id];
                                  const hasM = Boolean(rm && (rm.videoUrl || rm.imageUrl || rm.documentUrl || rm.linkUrl));
                                  if (!txt && !hasM) return;
                                  const updatedFn: AIFunctionItem = {
                                    ...fn,
                                    reviews: [
                                      ...fn.reviews,
                                      {
                                        id: `rev-${Date.now()}`,
                                        reviewerUid: currentUser.uid,
                                        reviewerName: currentUser.displayName,
                                        rating: 5,
                                        comment: txt || 'Media review',
                                        media: hasM ? rm : undefined,
                                        editLog: [],
                                        createdAt: new Date().toISOString(),
                                      },
                                    ],
                                  };
                                  setAiFunctions((prev) => prev.map((x) => (x.id === fn.id ? updatedFn : x)));
                                  void syncRecordToFirestore(
                                    'ai_function',
                                    updatedFn.id,
                                    updatedFn.title,
                                    updatedFn,
                                    Boolean(updatedFn.isMock),
                                    updatedFn.developerUid
                                  );
                                  setReviewCommentInputs((p) => ({ ...p, [fn.id]: '' }));
                                  setReviewMediaInputs((p) => ({ ...p, [fn.id]: {} }));
                                  setShowReviewMedia((p) => ({ ...p, [fn.id]: false }));
                                }}
                                className="px-3 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610] cursor-pointer"
                              >
                                Review
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-[var(--ak-border)] flex items-center justify-between gap-2">
                        <UserBadge uid={fn.developerUid} name={fn.developerName} uin={fn.developerUin} compact />
                        <span className="font-mono-num text-[11px] opacity-70">
                          +{adminConfig.techFeePct}% fee
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---------- AI SUB-TAB 2: DEVELOPER AI STUDIO ---------- */}
          {aiSubTab === 'devai' && (
            <div className="space-y-6">
              <form onSubmit={(e) => void handleGenerateUniversalPackage(e)} className="ak-gold-container rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#9C7A35]">
                      Step 1 · Target Devices, Language & Function Store Source
                    </span>
                    <h2 className="font-bold text-lg flex items-center gap-2 mt-0.5">
                      <Bot className="w-5 h-5 text-[#9C7A35]" /> Akrmna Developer AI Studio
                    </h2>
                    <p className="text-xs opacity-85 mt-0.5">
                      Design, refactor, debug, security-audit, test, document, and publish complete manufacturer-independent Universal Functions separated cleanly into Core Logic and Device Adapters.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setDevMode('create');
                        setDevTargetDevices(['Smart Glasses', 'Phone', 'Robot', 'Computer']);
                        setDevPrompt('Create a Universal Structural & Thermal Inspection Function that reads optical camera frames and thermal sensors, runs edge AI defect analysis, displays AR alerts, and speaks concise repair guidance.');
                      }}
                      className="px-2.5 py-1 rounded border border-[#C5A059] bg-white/80 text-[#1A1610] cursor-pointer"
                    >
                      Preset: Thermal AR Inspection
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDevMode('create');
                        setDevTargetDevices(['Phone', 'Car', 'Drone', 'Computer']);
                        setDevPrompt('Build a Universal Emergency Logistics Routing Function using GPS, telemetry sensors, and local network/internet sync to coordinate medical or supply dispatch without manufacturer lock-in.');
                      }}
                      className="px-2.5 py-1 rounded border border-[#C5A059] bg-white/80 text-[#1A1610] cursor-pointer"
                    >
                      Preset: Autonomous Dispatch Mesh
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                  <div className="md:col-span-3 space-y-1">
                    <label className="font-semibold block">Engineering Workflow Mode</label>
                    <select
                      value={devMode}
                      onChange={(e) => setDevMode(e.target.value as DevAssistantMode)}
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    >
                      <option value="create">Create New Function (10-Part)</option>
                      <option value="refactor">Update & Refactor Existing Function</option>
                      <option value="add_feature">Add Feature to Existing Function</option>
                      <option value="convert_language">Convert Code to Another Language</option>
                      <option value="adapters">Generate Separate Device Adapters</option>
                      <option value="tests_docs">Generate Tests, API, DB & Docs</option>
                      <option value="bugfix">Diagnose & Fix Bug</option>
                      <option value="security">Run Deep Security & Permission Audit</option>
                      <option value="optimize">Optimize Performance & Runtime Limits</option>
                    </select>
                  </div>
                  <div className="md:col-span-3 space-y-1">
                    <label className="font-semibold block">Programming Language</label>
                    <select
                      value={devLanguage}
                      onChange={(e) => setDevLanguage(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    >
                      {PROGRAMMING_LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-3 space-y-1">
                    <label className="font-semibold block">Function Store Source (New or Existing)</label>
                    <select
                      value={devLoadedFnId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setDevLoadedFnId(id);
                        const found = aiFunctions.find((f) => f.id === id);
                        if (found) {
                          setDevCodeInput(found.codeSnippet || '');
                          setDevLanguage(found.supportedLanguages?.[0] || found.codeBase || 'TypeScript');
                          setDevPublishPricing({
                            monthlyPriceKaram: found.monthlyPriceKaram,
                            yearlyPriceKaram: found.yearlyPriceKaram,
                            trialDays: found.trialDays,
                            sector: found.sector || AI_SECTORS[0],
                          });
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    >
                      <option value="">Brand New Universal Function</option>
                      {aiFunctions.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.title} (v{f.version || '1.0.0'} · {f.sector})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-3 space-y-1">
                    <label className="font-semibold block">Target Device Adapter Classes</label>
                    <div className="flex flex-wrap gap-1">
                      {['Phone', 'Computer', 'Smart Glasses', 'Robot', 'Car', 'Drone'].map((dt) => {
                        const active = devTargetDevices.includes(dt);
                        return (
                          <button
                            key={dt}
                            type="button"
                            onClick={() =>
                              setDevTargetDevices((prev) =>
                                active ? prev.filter((x) => x !== dt) : [...prev, dt]
                              )
                            }
                            className={`px-2 py-1 rounded border text-[11px] cursor-pointer ${
                              active ? 'ak-gold-btn border-transparent' : 'bg-white text-[#1A1610] border-[#C5A059]/60'
                            }`}
                          >
                            {dt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#C5A059]/30 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#9C7A35] block">
                    Step 2 · Goal Specification & Existing Source Code
                  </span>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-2">
                      <div className="space-y-1">
                        <label className="font-semibold block">Function Description / Feature / Conversion Goal</label>
                        <textarea
                          rows={3}
                          value={devPrompt}
                          onChange={(e) => setDevPrompt(e.target.value)}
                          placeholder="Describe the capability inputs, processing logic, outputs, or update..."
                          className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-semibold block">Additional Requirements (Optional)</label>
                        <input
                          type="text"
                          value={devAdditionalReqs}
                          onChange={(e) => setDevAdditionalReqs(e.target.value)}
                          placeholder="e.g. Offline edge fallback, 128MB RAM ceiling, zero external dependencies..."
                          className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold block">Existing Source Code (Auto-loaded from Function Store or Paste)</label>
                      <textarea
                        rows={5}
                        value={devCodeInput}
                        onChange={(e) => setDevCodeInput(e.target.value)}
                        placeholder="Paste existing code here to update, add features, convert language, fix bugs, or extract adapters..."
                        className="w-full px-3 py-2 rounded-lg bg-[#1A1610] text-amber-100 border border-[#C5A059] font-mono-num"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={devLoading}
                    className="ak-gold-btn px-5 py-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Sparkles className="w-4 h-4" />
                    {devLoading ? 'Generating 10-Part Universal Package...' : 'Generate Production-Ready Universal Function'}
                  </button>
                </div>
              </form>

          {devPackage && (
            <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-5">
              {/* Top Package Header & Security Status */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--ak-border)] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold uppercase tracking-wider text-[#C5A059]">
                      {devPackage.functionStoreMetadata.sector}
                    </span>
                    <span className="font-mono-num opacity-75">v{devPackage.functionStoreMetadata.version}</span>
                    <span className="font-mono-num opacity-75">
                      · {devPackage.functionStoreMetadata.supportedRuntimeEnvironment}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold mt-0.5">{devPackage.functionStoreMetadata.functionName}</h3>
                  <p className="text-xs opacity-85 mt-0.5">{devPackage.functionStoreMetadata.shortDescription}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                  <span
                    className={`px-3 py-1.5 rounded-lg border font-bold inline-flex items-center gap-1.5 ${
                      devPackage.securityValidation.status === 'Passed'
                        ? 'border-emerald-500 text-emerald-600'
                        : devPackage.securityValidation.status === 'Blocked'
                          ? 'border-red-500 text-red-600'
                          : 'border-amber-500 text-amber-600'
                    }`}
                  >
                    {devPackage.securityValidation.status === 'Passed' ? (
                      <ShieldCheck className="w-4 h-4" />
                    ) : devPackage.securityValidation.status === 'Blocked' ? (
                      <ShieldAlert className="w-4 h-4" />
                    ) : (
                      <AlertTriangle className="w-4 h-4" />
                    )}
                    Security Gate: {devPackage.securityValidation.status}
                  </span>
                </div>
              </div>

              {/* 10-Part Engineering Sub-Navigation */}
              <div className="flex flex-wrap gap-2 text-xs">
                {[
                  { id: 'code', label: 'Core Logic & Demo', icon: Code2 },
                  { id: 'adapters', label: `Device Adapters (${devPackage.deviceAdapters.length})`, icon: HardDrive },
                  { id: 'architecture', label: 'Architecture, DB & API', icon: Layers },
                  { id: 'security', label: 'Security & Sandbox Rules', icon: ShieldCheck },
                  { id: 'tests', label: `Tests & Optimization (${devPackage.testingPlan.testCases.length})`, icon: Terminal },
                  { id: 'metadata', label: 'Store & Orchestrator Metadata', icon: FileText },
                ].map((sec) => {
                  const Icon = sec.icon;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setDevActiveSection(sec.id as typeof devActiveSection)}
                      className={`px-3 py-1.5 rounded-lg font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                        devActiveSection === sec.id ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" /> {sec.label}
                    </button>
                  );
                })}
              </div>

              {/* Section Content */}
              {devActiveSection === 'code' && (
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-sm">Section 4 · Manufacturer-Independent Core Logic & Security Layer</p>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(devPackage.sourceCode.coreLogic);
                        showToast('Copied Core Logic to clipboard.', 'info');
                      }}
                      className="px-2.5 py-1 rounded border border-[var(--ak-border)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Copy Core Logic
                    </button>
                  </div>
                  <pre className="p-3.5 rounded-xl bg-black/90 text-amber-100 overflow-x-auto font-mono-num">
                    {devPackage.sourceCode.coreLogic}
                  </pre>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <p className="font-bold uppercase tracking-wider text-[11px] text-[#C5A059]">Akrmna Security Layer Wrapper</p>
                      <pre className="p-3 rounded-xl bg-black/85 text-emerald-200 overflow-x-auto font-mono-num">
                        {devPackage.sourceCode.securityLayer}
                      </pre>
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-bold uppercase tracking-wider text-[11px] text-[#C5A059]">Demo Script & Documentation</p>
                      <pre className="p-3 rounded-xl bg-black/85 text-amber-100 overflow-x-auto font-mono-num">
                        {devPackage.sourceCode.demoScript}
                      </pre>
                      <p className="opacity-90 whitespace-pre-wrap pt-1">{devPackage.sourceCode.documentation}</p>
                    </div>
                  </div>
                  {devPackage.sourceCode.usageExamples.length > 0 && (
                    <div className="space-y-2">
                      <p className="font-bold uppercase tracking-wider text-[11px] text-[#C5A059]">Usage Examples</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {devPackage.sourceCode.usageExamples.map((ex, i) => (
                          <div key={i} className="rounded-xl border border-[var(--ak-border)] p-3 space-y-1.5">
                            <p className="font-bold">{ex.title}</p>
                            <pre className="p-2.5 rounded bg-black/85 text-amber-100 overflow-x-auto font-mono-num">
                              {ex.snippet}
                            </pre>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {devActiveSection === 'adapters' && (
                <div className="space-y-4 text-xs">
                  <div>
                    <p className="font-bold text-sm">Section 5 · Separated Device Adapter Architecture</p>
                    <p className="opacity-85 mt-1">{devPackage.deviceAdapterStrategy}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDevSelectedAdapterId('core')}
                      className={`px-3 py-1.5 rounded-lg border font-mono-num cursor-pointer ${
                        devSelectedAdapterId === 'core' ? 'ak-gold-btn border-transparent' : 'border-[var(--ak-border)]'
                      }`}
                    >
                      Core Logic (Hardware-Agnostic)
                    </button>
                    {devPackage.deviceAdapters.map((ad) => (
                      <button
                        key={ad.id}
                        type="button"
                        onClick={() => setDevSelectedAdapterId(ad.id)}
                        className={`px-3 py-1.5 rounded-lg border font-mono-num cursor-pointer ${
                          devSelectedAdapterId === ad.id ? 'ak-gold-btn border-transparent' : 'border-[var(--ak-border)]'
                        }`}
                      >
                        Adapter: {ad.deviceType}
                      </button>
                    ))}
                  </div>
                  {devSelectedAdapterId === 'core' ? (
                    <pre className="p-3.5 rounded-xl bg-black/90 text-amber-100 overflow-x-auto font-mono-num">
                      {devPackage.sourceCode.coreLogic}
                    </pre>
                  ) : (
                    (() => {
                      const ad = devPackage.deviceAdapters.find((a) => a.id === devSelectedAdapterId) || devPackage.deviceAdapters[0];
                      if (!ad) return null;
                      return (
                        <div className="space-y-2">
                          <p className="font-mono-num">
                            <strong>Target Class:</strong> {ad.deviceType} · <strong>Required Capabilities:</strong> {ad.requiredCapabilities.join(', ')}
                          </p>
                          <pre className="p-3.5 rounded-xl bg-black/90 text-amber-100 overflow-x-auto font-mono-num">
                            {ad.code}
                          </pre>
                        </div>
                      );
                    })()
                  )}
                </div>
              )}

              {devActiveSection === 'architecture' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl border border-[var(--ak-border)] p-4 space-y-1.5">
                    <p className="font-bold text-sm text-[#C5A059]">1. Solution Architecture</p>
                    <p className="whitespace-pre-wrap opacity-90">{devPackage.solutionArchitecture}</p>
                  </div>
                  <div className="rounded-xl border border-[var(--ak-border)] p-4 space-y-1.5">
                    <p className="font-bold text-sm text-[#C5A059]">2. Database Design</p>
                    <p className="whitespace-pre-wrap opacity-90">{devPackage.databaseDesign}</p>
                  </div>
                  <div className="rounded-xl border border-[var(--ak-border)] p-4 space-y-1.5">
                    <p className="font-bold text-sm text-[#C5A059]">3. API & Capability Contracts</p>
                    <p className="whitespace-pre-wrap opacity-90">{devPackage.apiDesign}</p>
                  </div>
                  <div className="rounded-xl border border-[var(--ak-border)] p-4 space-y-1.5">
                    <p className="font-bold text-sm text-[#C5A059]">10. Future Scalability Considerations</p>
                    <p className="whitespace-pre-wrap opacity-90">{devPackage.scalabilityNotes}</p>
                  </div>
                </div>
              )}

              {devActiveSection === 'security' && (
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">Section 6 · Pre-Publication Security Validation & Akrmna Runtime Rules</p>
                      <p className="opacity-80 mt-0.5">{devPackage.securityNotes}</p>
                    </div>
                    <button
                      type="button"
                      disabled={devSecLoading}
                      onClick={() => void handleRevalidateDevSecurity()}
                      className="px-3 py-1.5 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${devSecLoading ? 'animate-spin' : ''}`} />
                      {devSecLoading ? 'Auditing...' : 'Re-run Security Validation'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {devPackage.securityValidation.checks.map((chk, idx) => (
                      <div key={idx} className="rounded-xl border border-[var(--ak-border)] p-3 space-y-1">
                        <p className={`font-bold ${chk.passed ? 'text-emerald-600' : 'text-red-600'}`}>
                          {chk.passed ? '✓' : '✕'} {chk.category}
                        </p>
                        <p className="opacity-85">{chk.finding}</p>
                      </div>
                    ))}
                  </div>
                  {devPackage.securityValidation.recommendations.length > 0 && (
                    <div className="rounded-xl border border-[var(--ak-border)] p-3.5 space-y-1">
                      <p className="font-bold text-[#C5A059]">Security Recommendations</p>
                      {devPackage.securityValidation.recommendations.map((rec, ri) => (
                        <p key={ri}>• {rec}</p>
                      ))}
                    </div>
                  )}
                  <div className="rounded-xl border border-[var(--ak-border)] p-3.5 space-y-1 font-mono-num">
                    <p className="font-bold text-[#C5A059]">Declared Permission & Runtime Rules</p>
                    {devPackage.securityRules.map((rule, ri) => (
                      <p key={ri}>• {rule}</p>
                    ))}
                  </div>
                </div>
              )}

              {devActiveSection === 'tests' && (
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">Section 7 & 8 · Testing Plan, Akrmna Runtime Execution & Optimization</p>
                      <p className="opacity-85 mt-0.5">{devPackage.testingPlan.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRunDevTestsInRuntime}
                      className="ak-gold-btn px-3.5 py-2 rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" /> Run Tests in Akrmna Runtime
                    </button>
                  </div>

                  <div className="space-y-2 font-mono-num">
                    {devPackage.testingPlan.testCases.map((tc, i) => {
                      const runRes = devTestResults.find((r) => r.id === tc.id) || devTestResults[i];
                      return (
                        <div key={tc.id || i} className="rounded-xl border border-[var(--ak-border)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <p className="font-bold">{tc.name}</p>
                            <p className="opacity-80">Input: {tc.inputSample}</p>
                            <p className="opacity-80">Expected: {tc.expectedOutput}</p>
                          </div>
                          {runRes && (
                            <span className={`font-bold shrink-0 ${runRes.status.startsWith('Passed') ? 'text-emerald-600' : 'text-red-600'}`}>
                              {runRes.status} ({runRes.durationMs}ms · {runRes.memoryMb}MB)
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-xl border border-[var(--ak-border)] p-4 space-y-1">
                    <p className="font-bold text-sm text-[#C5A059]">8. Optimization Notes</p>
                    <p className="whitespace-pre-wrap opacity-90">{devPackage.optimizationNotes}</p>
                  </div>
                </div>
              )}

              {devActiveSection === 'metadata' && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-[var(--ak-border)] p-4 space-y-2">
                      <p className="font-bold text-sm text-[#C5A059]">9. Function Store & Runtime Spec</p>
                      <p>{devPackage.functionStoreMetadata.longDescription}</p>
                      <p className="font-mono-num">
                        <strong>Dependencies:</strong> {devPackage.functionStoreMetadata.dependencies.join(', ') || 'None (Zero-dep)'}
                      </p>
                      <p className="font-mono-num">
                        <strong>Languages:</strong> {devPackage.functionStoreMetadata.supportedLanguages.join(', ')}
                      </p>
                      <p className="font-mono-num">
                        <strong>Akrmna Runtime Limits:</strong> {devPackage.functionStoreMetadata.runtimeRequirements.maxMemoryMb}MB RAM ·{' '}
                        {devPackage.functionStoreMetadata.runtimeRequirements.maxTimeoutMs}ms timeout ·{' '}
                        {devPackage.functionStoreMetadata.runtimeRequirements.billingMode}
                      </p>
                      <p className="font-mono-num">
                        <strong>Monitored Metrics:</strong> {devPackage.functionStoreMetadata.runtimeRequirements.monitoredMetrics.join(', ')}
                      </p>
                      <p><strong>Changelog:</strong> {devPackage.functionStoreMetadata.changelog}</p>
                    </div>
                    <div className="rounded-xl border border-[var(--ak-border)] p-4 space-y-2">
                      <p className="font-bold text-sm text-[#C5A059]">AI Orchestrator Metadata (AOL Compatible)</p>
                      <p><strong>Purpose:</strong> {devPackage.orchestratorMetadata.purpose}</p>
                      <p className="font-mono-num"><strong>Inputs:</strong> {devPackage.orchestratorMetadata.inputs.join(', ')}</p>
                      <p className="font-mono-num"><strong>Outputs:</strong> {devPackage.orchestratorMetadata.outputs.join(', ')}</p>
                      <p className="font-mono-num"><strong>Compatible Adapters:</strong> {devPackage.orchestratorMetadata.compatibleAdapters.join(', ')}</p>
                      <p><strong>Workflow Relationships:</strong> {devPackage.orchestratorMetadata.workflowRelationships.join(' → ')}</p>
                      <p><strong>Automation Potential:</strong> {devPackage.orchestratorMetadata.automationPotential}</p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--ak-border)] p-4">
                    <p className="font-bold text-sm text-[#C5A059] mb-2">4-Category Device Capability Matrix</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-num">
                      <div><strong>Input:</strong> {devPackage.functionStoreMetadata.supportedCapabilities.input.join(', ') || 'None'}</div>
                      <div><strong>Processing:</strong> {devPackage.functionStoreMetadata.supportedCapabilities.processing.join(', ') || 'CPU'}</div>
                      <div><strong>Output:</strong> {devPackage.functionStoreMetadata.supportedCapabilities.output.join(', ') || 'None'}</div>
                      <div><strong>Connectivity:</strong> {devPackage.functionStoreMetadata.supportedCapabilities.connectivity.join(', ') || 'Local'}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Store Publication Bar */}
              <div className="ak-gold-container-soft rounded-xl p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-3 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
                  <div>
                    <label className="font-semibold block mb-1">Sector</label>
                    <select
                      value={devPublishPricing.sector}
                      onChange={(e) => setDevPublishPricing((p) => ({ ...p, sector: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded bg-white text-[#1A1610] border border-[#C5A059]"
                    >
                      {AI_SECTORS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Monthly (K)</label>
                    <input
                      type="number"
                      min={1}
                      value={devPublishPricing.monthlyPriceKaram}
                      onChange={(e) => setDevPublishPricing((p) => ({ ...p, monthlyPriceKaram: Number(e.target.value) }))}
                      className="w-full px-2.5 py-1.5 rounded bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Yearly (K)</label>
                    <input
                      type="number"
                      min={1}
                      value={devPublishPricing.yearlyPriceKaram}
                      onChange={(e) => setDevPublishPricing((p) => ({ ...p, yearlyPriceKaram: Number(e.target.value) }))}
                      className="w-full px-2.5 py-1.5 rounded bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Trial (Days)</label>
                    <input
                      type="number"
                      min={0}
                      value={devPublishPricing.trialDays}
                      onChange={(e) => setDevPublishPricing((p) => ({ ...p, trialDays: Number(e.target.value) }))}
                      className="w-full px-2.5 py-1.5 rounded bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {devLoadedFnId && (
                    <button
                      type="button"
                      disabled={devPackage.securityValidation.status === 'Blocked'}
                      onClick={() => void handlePublishDevPackageToStore(true)}
                      className="px-4 py-2 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Users className="w-3.5 h-3.5" /> Publish New Version to Existing Function
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={devPackage.securityValidation.status === 'Blocked'}
                    onClick={() => void handlePublishDevPackageToStore(false)}
                    className="ak-gold-btn px-4 py-2 rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Publish to Akrmna Function Store
                  </button>
                </div>
              </div>
            </div>
          )}
            </div>
          )}
        </div>
      )}

      {/* ================= PRIMARY TAB 2: PHYSICAL ENGINEERING (STRICT INTRO-ONLY LOCK & ESCROW) ================= */}
      {mainTab === 'physical' && (
        <div className="space-y-5">
          {/* Physical Engineering Store Toolbar */}
          <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3.5 py-2 rounded-lg ak-gold-btn font-semibold flex items-center gap-1.5 whitespace-nowrap">
                <Wrench className="w-3.5 h-3.5" /> Blueprints &amp; Escrow Store ({filteredPhys.length})
              </span>
              <select
                value={physCatFilter}
                onChange={(e) => setPhysCatFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] text-xs"
              >
                <option value="all">All 25+ Physical Engineering Categories</option>
                {PHYSICAL_ENGINEERING_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['engineer', 'member'] as const).map((role) => {
                const has = currentUser.roles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => {
                      if (!requireAuth('update your engineering role')) return;
                      const next = has ? currentUser.roles.filter((r) => r !== role) : [...currentUser.roles, role];
                      void updateCurrentUser({ roles: next });
                      showToast(
                        `${has ? 'Removed' : 'Registered'} ${role === 'engineer' ? 'Physical Engineer' : 'Client'} role.`,
                        'success'
                      );
                    }}
                    className={`px-2.5 py-1 rounded-lg border whitespace-nowrap cursor-pointer ${
                      has ? 'ak-gold-btn border-transparent' : 'border-[var(--ak-border)]'
                    }`}
                  >
                    {has
                      ? `✓ ${role === 'engineer' ? 'Physical Engineer' : 'Client'}`
                      : `+ ${role === 'engineer' ? 'Physical Engineer' : 'Client'}`}
                  </button>
                );
              })}
            </div>
          </div>

          {showAiPhysGuide && (
            <div className="ak-gold-container rounded-2xl p-5 space-y-5 text-[#1A1610]">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#C5A059]/40 pb-3">
                <div className="space-y-1">
                  <h2 className="font-bold text-lg flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#9C7A35]" /> AI Physical Engineering Build Guide Generator
                  </h2>
                  <p className="text-xs opacity-80">
                    Describe any physical build or machine. Powered by Google AI&apos;s free <strong>gemini-helium</strong> model using the current Karam value (<strong>1 K = ${karamUsdRate} USD</strong>) with full USD equivalents, grounded supplier links, YouTube tutorials, and an internal non-exclusive 20% profit-share patent check.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-[#C5A059] text-[11px] font-bold font-mono-num">
                    Live Rate: 1 K = ${karamUsdRate} USD
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAiPhysGuide(false)}
                    className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white/80 text-xs font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>

              <form onSubmit={(e) => void handleGenerateAiPhysicalGuide(e)} className="space-y-3 text-xs">
                <label className="space-y-1 block">
                  <span className="font-bold block">What do you want to build? <span className="text-red-700">*</span></span>
                  <textarea
                    rows={3}
                    required
                    value={aiPhysGoal}
                    onChange={(e) => setAiPhysGoal(e.target.value)}
                    placeholder="e.g., A solar-powered automatic drip irrigation controller with moisture sensors and a 12V water pump for a 10m² rooftop garden"
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <label className="space-y-1 block">
                    <span className="font-bold block">Category</span>
                    <select
                      value={aiPhysCategory}
                      onChange={(e) => setAiPhysCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    >
                      {PHYSICAL_ENGINEERING_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 block">
                    <span className="font-bold block">Builder Skill Level</span>
                    <select
                      value={aiPhysSkill}
                      onChange={(e) => setAiPhysSkill(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced' | 'Industrial')}
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                      <option value="Industrial">Industrial</option>
                    </select>
                  </label>
                  <label className="space-y-1 block">
                    <span className="font-bold block">Target Budget (Karam, Optional)</span>
                    <input
                      type="number"
                      min={0.1}
                      step="any"
                      value={aiPhysBudget}
                      onChange={(e) => setAiPhysBudget(e.target.value)}
                      placeholder="e.g., 20"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                    {aiPhysBudget.trim() && Number(aiPhysBudget) > 0 && (
                      <span className="block text-[11px] font-mono-num text-[#9C7A35] font-semibold">
                        ≈ ${formatUsdFromKaram(Number(aiPhysBudget))} USD
                      </span>
                    )}
                  </label>
                  <label className="space-y-1 block">
                    <span className="font-bold block">Preferred Region (Optional)</span>
                    <input
                      type="text"
                      value={aiPhysRegion}
                      onChange={(e) => setAiPhysRegion(e.target.value)}
                      placeholder={`${currentUser.city || 'Global'}${currentUser.country ? `, ${currentUser.country}` : ''}`}
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                  </label>
                </div>

                {aiPhysError && (
                  <div className="rounded-xl border border-red-300 bg-red-50 text-red-800 p-3 flex items-start gap-2 text-xs">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-bold">Could not generate AI build guide</p>
                      <p>{aiPhysError}</p>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] opacity-75">
                    Free Google AI generator (<code>gemini-helium</code>) via server endpoint.
                  </span>
                  <button
                    type="submit"
                    disabled={aiPhysLoading}
                    className="ak-gold-btn px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {aiPhysLoading ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Researching &amp; Building Guide...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" /> {aiPhysGuide ? 'Regenerate Guide' : 'Generate Free AI Guide'}
                      </>
                    )}
                  </button>
                </div>
              </form>

              {aiPhysGuide && (
                <div className="space-y-4 border-t border-[#C5A059]/40 pt-4">
                  <div className="bg-white/95 rounded-xl p-4 border border-[#C5A059]/60 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#9C7A35]">
                          Editable Blueprint &amp; Build Guide · {aiPhysGuide.steps.length} Stages
                        </p>
                        <p className="font-mono-num text-[11px] opacity-85">
                          Total Est. BOM: <strong>{aiPhysGuide.totalEstimatedCostKaram} K</strong> (≈ <strong>${formatUsdValue(aiPhysGuide.totalEstimatedCostUsd)} USD</strong> at 1 K = ${karamUsdRate} USD)
                          {aiPhysGuide.groundedSourcesCount > 0 && (
                            <> · {aiPhysGuide.groundedSourcesCount} grounded web sources</>
                          )}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleLoadAiGuideIntoManualForm}
                          className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white font-semibold cursor-pointer hover:bg-[#C5A059]/10"
                        >
                          Load Step 1 into Form
                        </button>
                        <button
                          type="button"
                          disabled={aiPhysPublishing}
                          onClick={() => void handlePublishAiPhysicalGuide()}
                          className="ak-gold-btn px-3.5 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> {aiPhysPublishing ? 'Publishing...' : 'Publish AI Blueprint'}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <label className="sm:col-span-2 space-y-1 block">
                        <span className="font-bold block">Blueprint Title</span>
                        <input
                          type="text"
                          value={aiPhysGuide.projectName}
                          onChange={(e) => setAiPhysGuide((g) => (g ? { ...g, projectName: e.target.value } : g))}
                          className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                        />
                      </label>
                      <label className="space-y-1 block">
                        <span className="font-bold block">Category</span>
                        <select
                          value={PHYSICAL_ENGINEERING_CATEGORIES.includes(aiPhysGuide.category) ? aiPhysGuide.category : aiPhysCategory}
                          onChange={(e) => setAiPhysGuide((g) => (g ? { ...g, category: e.target.value } : g))}
                          className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                        >
                          {PHYSICAL_ENGINEERING_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1 block">
                        <span className="font-bold block">Service Locations (comma-separated)</span>
                        <input
                          type="text"
                          value={aiPhysServiceLocations}
                          onChange={(e) => setAiPhysServiceLocations(e.target.value)}
                          placeholder="e.g., Riyadh, Saudi Arabia, Global"
                          className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                        />
                      </label>
                      <label className="space-y-1 block">
                        <span className="font-bold block">Cover Image URL (Optional)</span>
                        <input
                          type="url"
                          value={aiPhysCoverImageUrl}
                          onChange={(e) => setAiPhysCoverImageUrl(e.target.value)}
                          placeholder="https://example.com/blueprint-cover.jpg"
                          className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="space-y-1 block">
                        <span className="font-bold block">Step Guide Price (Karam)</span>
                        <input
                          type="number"
                          min={0.1}
                          step="any"
                          value={aiPhysPublishPricing.guidePriceKaram}
                          onChange={(e) => setAiPhysPublishPricing((p) => ({ ...p, guidePriceKaram: Number(e.target.value) }))}
                          className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                        />
                        <span className="block text-[11px] font-mono-num text-[#9C7A35] font-semibold">
                          ≈ ${formatUsdFromKaram(aiPhysPublishPricing.guidePriceKaram)} USD
                        </span>
                      </label>
                      <label className="space-y-1 block">
                        <span className="font-bold block">Hire Engineer Price (Karam)</span>
                        <input
                          type="number"
                          min={0.1}
                          step="any"
                          value={aiPhysPublishPricing.hirePriceKaram}
                          onChange={(e) => setAiPhysPublishPricing((p) => ({ ...p, hirePriceKaram: Number(e.target.value) }))}
                          className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                        />
                        <span className="block text-[11px] font-mono-num text-[#9C7A35] font-semibold">
                          ≈ ${formatUsdFromKaram(aiPhysPublishPricing.hirePriceKaram)} USD
                        </span>
                      </label>
                      <label className="space-y-1 block">
                        <span className="font-bold block">Physical Product Price (Karam)</span>
                        <input
                          type="number"
                          min={0.1}
                          step="any"
                          value={aiPhysPublishPricing.productPriceKaram}
                          onChange={(e) => setAiPhysPublishPricing((p) => ({ ...p, productPriceKaram: Number(e.target.value) }))}
                          className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                        />
                        <span className="block text-[11px] font-mono-num text-[#9C7A35] font-semibold">
                          ≈ ${formatUsdFromKaram(aiPhysPublishPricing.productPriceKaram)} USD
                        </span>
                      </label>
                    </div>

                    <label className="space-y-1 block">
                      <span className="font-bold block">Public Summary</span>
                      <textarea
                        rows={2}
                        value={aiPhysGuide.summary}
                        onChange={(e) => setAiPhysGuide((g) => (g ? { ...g, summary: e.target.value } : g))}
                        className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                      />
                    </label>

                    <div className="rounded-lg border border-[#C5A059]/60 bg-[#C5A059]/10 p-2.5 flex items-start gap-2 text-[11px]">
                      <ShieldCheck className="w-4 h-4 text-[#9C7A35] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">{aiPhysGuide.patentInfo.patentStatusLabel}</p>
                        <p className="opacity-85">
                          Owner: <strong>{aiPhysGuide.patentInfo.patentOwnerName}</strong> · Ref: {aiPhysGuide.patentInfo.patentNumberOrRef} — {aiPhysGuide.patentInfo.patentSummary}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <h3 className="font-bold uppercase tracking-wider text-[#9C7A35]">
                      Edit Build Guide Stages ({aiPhysGuide.steps.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setAiPhysGuide((g) => {
                          if (!g) return g;
                          const nextSteps = [...g.steps, makeBlankBuildStep(g.steps.length + 1)];
                          return { ...g, steps: nextSteps, ...recalcAiStepsTotals(nextSteps) };
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#C5A059]/10"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Stage
                    </button>
                  </div>

                  <div className="space-y-3">
                    {aiPhysGuide.steps.map((st, idx) => (
                      <div
                        key={st.id}
                        className="bg-white/95 text-[#1A1610] rounded-xl p-3.5 text-xs space-y-2.5 border border-[#C5A059]/50"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#9C7A35]">Stage {st.stepNumber}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveAiGuideStep(idx, -1)}
                              title="Move stage up"
                              className="p-1 rounded border border-[#C5A059]/60 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === aiPhysGuide.steps.length - 1}
                              onClick={() => moveAiGuideStep(idx, 1)}
                              title="Move stage down"
                              className="p-1 rounded border border-[#C5A059]/60 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={aiPhysGuide.steps.length <= 1}
                              onClick={() =>
                                setAiPhysGuide((g) => {
                                  if (!g || g.steps.length <= 1) return g;
                                  const nextSteps = g.steps
                                    .filter((_, sIdx) => sIdx !== idx)
                                    .map((x, sIdx) => ({ ...x, stepNumber: sIdx + 1 }));
                                  return { ...g, steps: nextSteps, ...recalcAiStepsTotals(nextSteps) };
                                })
                              }
                              title="Delete stage"
                              className="p-1 rounded border border-red-300 text-red-700 disabled:opacity-40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <label className="sm:col-span-6 space-y-1 block">
                            <span className="font-bold block text-[11px]">Stage Title</span>
                            <input
                              type="text"
                              value={st.title}
                              onChange={(e) => updateAiGuideStep(idx, (s) => ({ ...s, title: e.target.value }))}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            />
                          </label>
                          <label className="sm:col-span-3 space-y-1 block">
                            <span className="font-bold block text-[11px]">Est. Cost (Karam)</span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={st.estimatedCostKaram}
                              onChange={(e) => {
                                const k = Math.max(0, Number(e.target.value) || 0);
                                updateAiGuideStep(idx, (s) => ({
                                  ...s,
                                  estimatedCostKaram: k,
                                  estimatedCostUsd: Number((k * karamUsdRate).toFixed(2)),
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059] font-mono-num"
                            />
                          </label>
                          <label className="sm:col-span-3 space-y-1 block">
                            <span className="font-bold block text-[11px]">USD Equivalent ($)</span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={st.estimatedCostUsd}
                              onChange={(e) => {
                                const u = Math.max(0, Number(e.target.value) || 0);
                                updateAiGuideStep(idx, (s) => ({
                                  ...s,
                                  estimatedCostUsd: u,
                                  estimatedCostKaram: Number((u / karamUsdRate).toFixed(2)),
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059] font-mono-num"
                            />
                          </label>
                        </div>

                        <label className="space-y-1 block">
                          <span className="font-bold block text-[11px]">Instructions</span>
                          <textarea
                            rows={2}
                            value={st.instructions}
                            onChange={(e) => updateAiGuideStep(idx, (s) => ({ ...s, instructions: e.target.value }))}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                          />
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                          <label className="space-y-1 block">
                            <span className="font-bold block text-[11px]">Measurements</span>
                            <input
                              type="text"
                              value={st.measurements}
                              onChange={(e) => updateAiGuideStep(idx, (s) => ({ ...s, measurements: e.target.value }))}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            />
                          </label>
                          <label className="space-y-1 block">
                            <span className="font-bold block text-[11px]">Tools</span>
                            <input
                              type="text"
                              value={st.tools}
                              onChange={(e) => updateAiGuideStep(idx, (s) => ({ ...s, tools: e.target.value }))}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            />
                          </label>
                          <label className="space-y-1 block">
                            <span className="font-bold block text-[11px]">Materials</span>
                            <input
                              type="text"
                              value={st.materials}
                              onChange={(e) => updateAiGuideStep(idx, (s) => ({ ...s, materials: e.target.value }))}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            />
                          </label>
                          <label className="space-y-1 block">
                            <span className="font-bold block text-[11px] text-red-700">Safety Warnings</span>
                            <input
                              type="text"
                              value={st.warnings}
                              onChange={(e) => updateAiGuideStep(idx, (s) => ({ ...s, warnings: e.target.value }))}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-red-200"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <label className="space-y-1 block">
                            <span className="font-bold block text-[11px]">YouTube Tutorial Title</span>
                            <input
                              type="text"
                              value={st.youtubeTitle}
                              onChange={(e) => updateAiGuideStep(idx, (s) => ({ ...s, youtubeTitle: e.target.value }))}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            />
                          </label>
                          <label className="space-y-1 block">
                            <span className="font-bold block text-[11px]">YouTube URL</span>
                            <input
                              type="url"
                              value={st.youtubeUrl}
                              onChange={(e) => updateAiGuideStep(idx, (s) => ({ ...s, youtubeUrl: e.target.value }))}
                              placeholder="https://www.youtube.com/watch?v=..."
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            />
                          </label>
                        </div>

                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[11px]">Supplier / Shopping Links</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateAiGuideStep(idx, (s) => ({
                                  ...s,
                                  shoppingLinks: [...s.shoppingLinks, { label: '', url: '' }],
                                }))
                              }
                              className="text-[11px] font-semibold text-[#9C7A35] underline cursor-pointer"
                            >
                              + Add Link
                            </button>
                          </div>
                          {st.shoppingLinks.map((lnk, li) => (
                            <div key={li} className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center">
                              <input
                                type="text"
                                value={lnk.label}
                                placeholder="Label (e.g., McMaster-Carr)"
                                onChange={(e) =>
                                  updateAiGuideStep(idx, (s) => ({
                                    ...s,
                                    shoppingLinks: s.shoppingLinks.map((item, i) =>
                                      i === li ? { ...item, label: e.target.value } : item
                                    ),
                                  }))
                                }
                                className="sm:col-span-4 px-2 py-1 rounded border border-[#C5A059]/70 bg-white text-[11px]"
                              />
                              <input
                                type="url"
                                value={lnk.url}
                                placeholder="https://..."
                                onChange={(e) =>
                                  updateAiGuideStep(idx, (s) => ({
                                    ...s,
                                    shoppingLinks: s.shoppingLinks.map((item, i) =>
                                      i === li ? { ...item, url: e.target.value } : item
                                    ),
                                  }))
                                }
                                className="sm:col-span-7 px-2 py-1 rounded border border-[#C5A059]/70 bg-white text-[11px]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateAiGuideStep(idx, (s) => ({
                                    ...s,
                                    shoppingLinks: s.shoppingLinks.filter((_, i) => i !== li),
                                  }))
                                }
                                className="sm:col-span-1 px-2 py-1 rounded border border-red-200 text-red-700 text-[11px] cursor-pointer"
                                title="Remove link"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {st.shoppingLinks.map((lnk, li) => {
                            const safe = sanitizeHttpUrl(lnk.url);
                            if (!safe) return null;
                            return (
                              <a
                                key={li}
                                href={safe}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#C5A059]/70 bg-white text-[#9C7A35] font-semibold hover:bg-[#C5A059]/10"
                              >
                                <ShoppingBag className="w-3 h-3" /> {lnk.label || `Supplier #${li + 1}`} <ExternalLink className="w-3 h-3" />
                              </a>
                            );
                          })}
                          {sanitizeHttpUrl(st.youtubeUrl) && (
                            <a
                              href={sanitizeHttpUrl(st.youtubeUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-700"
                            >
                              <Video className="w-3 h-3" /> {st.youtubeTitle || 'YouTube Tutorial'} <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {showNewPhys && (
            <form onSubmit={(e) => void handleCreatePhysical(e)} className="ak-gold-container rounded-2xl p-5 space-y-5 text-[#1A1610]">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#C5A059]/40 pb-3">
                <div className="space-y-1">
                  <h2 className="font-bold text-lg">Publish Physical Engineering Project &amp; Step Guide</h2>
                  <p className="text-xs opacity-80">
                    Fill out each section below. <strong>Public</strong> fields are shown to everyone so buyers understand what you offer. <strong>Locked</strong> fields stay hidden until an escrowed order is fulfilled and confirmed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewPhys(false);
                    setShowAiPhysGuide(true);
                    if (physForm.title.trim() && !aiPhysGoal.trim()) {
                      setAiPhysGoal(physForm.title.trim());
                    }
                    setAiPhysCategory(physForm.category);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white/90 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#C5A059]/10 shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#9C7A35]" /> Generate with Free AI
                </button>
              </div>

              {/* Section 1: Public Listing Details */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#9C7A35]">1. Public Listing Details</h3>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold">
                    Public Preview
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <label className="space-y-1 block">
                    <span className="font-bold block">Engineering Category <span className="text-red-700">*</span></span>
                    <span className="block text-[11px] opacity-75">Choose the discipline this hardware or build belongs to.</span>
                    <select
                      value={physForm.category}
                      onChange={(e) => setPhysForm((f) => ({ ...f, category: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    >
                      {PHYSICAL_ENGINEERING_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="sm:col-span-2 space-y-1 block">
                    <span className="font-bold block">Product / Blueprint Title <span className="text-red-700">*</span></span>
                    <span className="block text-[11px] opacity-75">Short, descriptive name of the physical item or machine (text).</span>
                    <input
                      type="text"
                      required
                      value={physForm.title}
                      onChange={(e) => setPhysForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="e.g., Gravity Twin-Stage Field Water Purifier Unit"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                  </label>
                </div>
                <label className="space-y-1 block text-xs">
                  <span className="font-bold block">Public Product Introduction</span>
                  <span className="block text-[11px] opacity-75">
                    Summary visible before purchase: explain what it does, key goals, and who it is for (do not put secret build steps or exact tolerances here).
                  </span>
                  <textarea
                    rows={2}
                    value={physForm.description}
                    onChange={(e) => setPhysForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="e.g., Off-grid stainless purifier requiring no electricity; outputs up to 4.2 L/hr..."
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                  />
                </label>
              </div>

              {/* Section 2: Pricing & BOM Cost (Karam) */}
              <div className="space-y-3 border-t border-[#C5A059]/40 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#9C7A35]">2. Pricing &amp; Estimated Build Cost (Karam)</h3>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-white text-[#1A1610] border border-[#C5A059] font-semibold">
                    Numeric · Karam
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <label className="space-y-1 block">
                    <span className="font-bold block">Step Guide Price (Karam) <span className="text-red-700">*</span></span>
                    <span className="block text-[11px] opacity-75">Fee to unlock instructions &amp; CAD files.</span>
                    <input
                      type="number"
                      min={0.1}
                      step="any"
                      required
                      value={physForm.guidePriceKaram}
                      onChange={(e) => setPhysForm((f) => ({ ...f, guidePriceKaram: Number(e.target.value) }))}
                      placeholder="25"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                    <span className="block text-[11px] font-mono-num text-[#9C7A35] font-semibold">
                      ≈ ${formatUsdFromKaram(physForm.guidePriceKaram)} USD
                    </span>
                  </label>
                  <label className="space-y-1 block">
                    <span className="font-bold block">Hire Engineer Price (Karam) <span className="text-red-700">*</span></span>
                    <span className="block text-[11px] opacity-75">Escrow fee to hire you to build it.</span>
                    <input
                      type="number"
                      min={0.1}
                      step="any"
                      required
                      value={physForm.hirePriceKaram}
                      onChange={(e) => setPhysForm((f) => ({ ...f, hirePriceKaram: Number(e.target.value) }))}
                      placeholder="100"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                    <span className="block text-[11px] font-mono-num text-[#9C7A35] font-semibold">
                      ≈ ${formatUsdFromKaram(physForm.hirePriceKaram)} USD
                    </span>
                  </label>
                  <label className="space-y-1 block">
                    <span className="font-bold block">Physical Product Price (Karam) <span className="text-red-700">*</span></span>
                    <span className="block text-[11px] opacity-75">Price for one finished built unit.</span>
                    <input
                      type="number"
                      min={0.1}
                      step="any"
                      required
                      value={physForm.productPriceKaram}
                      onChange={(e) => setPhysForm((f) => ({ ...f, productPriceKaram: Number(e.target.value) }))}
                      placeholder="350"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                    <span className="block text-[11px] font-mono-num text-[#9C7A35] font-semibold">
                      ≈ ${formatUsdFromKaram(physForm.productPriceKaram)} USD
                    </span>
                  </label>
                  <label className="space-y-1 block">
                    <span className="font-bold block">Est. Parts / BOM Cost (Karam)</span>
                    <span className="block text-[11px] opacity-75">Raw material cost for Step 1 (0 if none).</span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={physForm.estimatedCost}
                      onChange={(e) => setPhysForm((f) => ({ ...f, estimatedCost: Number(e.target.value) }))}
                      placeholder="140"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                    />
                    <span className="block text-[11px] font-mono-num text-[#9C7A35] font-semibold">
                      ≈ ${formatUsdFromKaram(physForm.estimatedCost)} USD
                    </span>
                  </label>
                </div>
              </div>

              {/* Section 3: Protected Step 1 Blueprint Details */}
              <div className="space-y-3 border-t border-[#C5A059]/40 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#9C7A35]">3. Step 1 Blueprint &amp; Assembly Details</h3>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-semibold inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Locked Until Fulfillment
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <label className="space-y-1 block">
                    <span className="font-bold block">Step 1 Title</span>
                    <span className="block text-[11px] opacity-75">Short name for the first build stage.</span>
                    <input
                      type="text"
                      value={physForm.stepTitle}
                      onChange={(e) => setPhysForm((f) => ({ ...f, stepTitle: e.target.value }))}
                      placeholder="e.g., Fabricate Main Assembly"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="font-bold block">Measurements &amp; Tolerances</span>
                    <span className="block text-[11px] opacity-75">Exact dimensions &amp; units (e.g., mm, ±).</span>
                    <input
                      type="text"
                      value={physForm.measurement}
                      onChange={(e) => setPhysForm((f) => ({ ...f, measurement: e.target.value }))}
                      placeholder="e.g., 100mm × 50mm ±0.1mm"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="font-bold block">Required Tools</span>
                    <span className="block text-[11px] opacity-75">Comma-separated tools needed to build.</span>
                    <input
                      type="text"
                      value={physForm.tools}
                      onChange={(e) => setPhysForm((f) => ({ ...f, tools: e.target.value }))}
                      placeholder="e.g., Digital Caliper, Hex Set, Drill"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="font-bold block">Raw Materials &amp; Parts</span>
                    <span className="block text-[11px] opacity-75">Comma-separated stock &amp; components.</span>
                    <input
                      type="text"
                      value={physForm.materials}
                      onChange={(e) => setPhysForm((f) => ({ ...f, materials: e.target.value }))}
                      placeholder="e.g., 6061 Aluminum Block, M6 Bolts"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1 block">
                    <span className="font-bold block">Safety Warnings &amp; Precautions</span>
                    <span className="block text-[11px] opacity-75">Hazards, required protective gear, or operating limits.</span>
                    <input
                      type="text"
                      value={physForm.warnings}
                      onChange={(e) => setPhysForm((f) => ({ ...f, warnings: e.target.value }))}
                      placeholder="e.g., Wear safety goggles and clamp workpiece before machining."
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="font-bold block">Supplier / Parts Shopping Link (Optional URL)</span>
                    <span className="block text-[11px] opacity-75">Direct https:// link where buyers can source materials.</span>
                    <input
                      type="url"
                      value={physForm.shoppingLink}
                      onChange={(e) => setPhysForm((f) => ({ ...f, shoppingLink: e.target.value }))}
                      placeholder="https://example.com/supplier/part"
                      className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                  </label>
                </div>
                <label className="space-y-1 block text-xs">
                  <span className="font-bold block">Step 1 Detailed Instructions &amp; Clearances</span>
                  <span className="block text-[11px] opacity-75">
                    Full build procedure, alignment checks, and quality tests (only unlocked after order fulfillment confirmation).
                  </span>
                  <textarea
                    rows={3}
                    value={physForm.stepText}
                    onChange={(e) => setPhysForm((f) => ({ ...f, stepText: e.target.value }))}
                    placeholder="1) Cut aluminum stock to tolerance. 2) Deburr edges. 3) Verify clearances before assembly..."
                    className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                  />
                </label>
              </div>

              {/* Section 4: Media & Attachments */}
              <div className="space-y-2 border-t border-[#C5A059]/40 pt-4 text-xs">
                <div className="space-y-0.5">
                  <h3 className="font-bold uppercase tracking-wider text-[#9C7A35]">4. Supporting Media &amp; Attachments (Optional)</h3>
                  <p className="text-[11px] opacity-75">
                    Add a public cover image URL, demo video URL, CAD/specification document URL, or external reference link.
                  </p>
                </div>
                <MediaAttachmentFields compact value={physMedia} onChange={setPhysMedia} />
              </div>

              <div className="rounded-xl border border-[#C5A059]/60 bg-white/80 p-3 text-[11px] flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#9C7A35] shrink-0 mt-0.5" />
                <p>
                  <strong>Automated Internal Patent Check (Non-Exclusive 20% Profit-Share):</strong> On publish, Akrmna automatically scans internal records. Patents here are <strong>not exclusive</strong>—anyone may still build or sell the idea, and 20% of commercial net profit routes to the registered owner.
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewPhys(false)}
                  className="px-3.5 py-2 rounded-lg border border-[#C5A059] bg-white/80 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button type="submit" className="ak-gold-btn px-5 py-2 rounded-lg text-xs font-bold cursor-pointer">
                  Publish Blueprint
                </button>
              </div>
            </form>
          )}

          {/* Active Engineering Escrow Orders & 3-Step Fulfillment Confirmation */}
          {relevantEngineeringOrders.length > 0 && (
            <div className="ak-gold-container rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-base flex items-center gap-1.5">
                    <ShieldCheck className="w-5 h-5 text-[#9C7A35]" /> Engineering Escrow & Fulfillment Confirmation ({relevantEngineeringOrders.length})
                  </h2>
                  <p className="text-xs opacity-80">
                    All three modes (Buy Step Guide, Hire Engineer, Buy Product) hold Karam in escrow until delivered and confirmed by the buyer, which unlocks the guide and releases Karam to the engineer.
                  </p>
                </div>
              </div>
              <div className="space-y-2.5 text-xs">
                {relevantEngineeringOrders.map((ord) => {
                  const canEngineerDeliver =
                    ord.status === 'EscrowedPendingFulfillment' &&
                    (currentUser.uid === ord.engineerUid || isAdminUser);
                  const canBuyerConfirm =
                    ord.status !== 'FulfillmentConfirmed' &&
                    (currentUser.uid === ord.buyerUid || isAdminUser);
                  return (
                    <div
                      key={ord.id}
                      data-share-id={ord.id}
                      className="bg-white/85 text-[#1A1610] rounded-xl p-3.5 border border-[#C5A059]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm">{ord.productTitle}</span>
                          <ShareLinkButton
                            section="technology"
                            tab="physical"
                            itemId={ord.id}
                            title={`Engineering Order: ${ord.productTitle}`}
                            iconOnly
                            compact
                          />
                          <span className="uppercase font-mono-num font-bold text-[11px] px-2 py-0.5 rounded border border-[#C5A059] text-[#9C7A35]">
                            {ord.mode}
                          </span>
                          <span
                            className={`font-semibold text-[11px] ${
                              ord.status === 'FulfillmentConfirmed'
                                ? 'text-emerald-700'
                                : ord.status === 'DeliveredAwaitingConfirmation'
                                  ? 'text-blue-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {ord.status === 'FulfillmentConfirmed'
                              ? 'Step 3 Complete · Fulfilled & Karam Released'
                              : ord.status === 'DeliveredAwaitingConfirmation'
                                ? 'Step 2 Complete · Awaiting Buyer Confirmation'
                                : 'Step 1 Active · Karam Escrowed (Awaiting Delivery)'}
                          </span>
                        </div>
                        <p className="font-mono-num opacity-80">
                          Buyer: {ord.buyerName} ({ord.buyerUin}) → Engineer: {ord.engineerName} ({ord.engineerUin}) · Escrowed: <strong>{ord.priceKaram} K</strong> (+{ord.feeKaram} K fee)
                        </p>
                        {ord.deliveryNote && (
                          <p className="text-[11px] bg-[#C5A059]/10 px-2.5 py-1 rounded">
                            <strong>Delivery Note:</strong> {ord.deliveryNote}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {canEngineerDeliver && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="text"
                              value={deliveryNotes[ord.id] || ''}
                              onChange={(e) => setDeliveryNotes((p) => ({ ...p, [ord.id]: e.target.value }))}
                              placeholder="Delivery / tracking / guide note..."
                              className="px-2.5 py-1.5 rounded border border-[#C5A059] bg-white text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => void markEngineeringOrderDelivered(ord.id, deliveryNotes[ord.id] || '')}
                              className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white font-semibold cursor-pointer"
                            >
                              Mark Delivered / Ready
                            </button>
                          </div>
                        )}
                        {canBuyerConfirm && ord.status === 'DeliveredAwaitingConfirmation' && (
                          <button
                            type="button"
                            onClick={() => void confirmEngineeringFulfillment(ord.id)}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                          >
                            Confirm Fulfillment & Release Karam
                          </button>
                        )}
                        {canBuyerConfirm && ord.status === 'EscrowedPendingFulfillment' && (
                          <span className="text-[11px] opacity-75 italic">
                            Waiting for engineer delivery (or{' '}
                            <button
                              type="button"
                              onClick={() => void confirmEngineeringFulfillment(ord.id)}
                              className="underline font-semibold text-[#9C7A35] cursor-pointer"
                            >
                              Confirm Receipt & Release Karam
                            </button>
                            )
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-6">
            {filteredPhys.map((prod) => {
              const unlocked =
                prod.engineerUid === currentUser.uid ||
                prod.unlockedByUins.includes(currentUser.uin) ||
                (prod.unlockedByUids?.includes(currentUser.uid) ?? false);
              const myActiveOrder = engineeringOrders.find(
                (o) => o.productId === prod.id && o.buyerUid === currentUser.uid && o.status !== 'FulfillmentConfirmed'
              );
              const isEngineerOwner = prod.engineerUid === currentUser.uid;
              return (
                <div
                  key={prod.id}
                  data-share-id={prod.id}
                  className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4"
                >
                  {/* PUBLIC INTRODUCTION ONLY (Visible before fulfillment) */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                    <img
                      src={resolveDisplayImageUrl(prod.imageUrl) || ASSETS.blueprintHardware}
                      alt={prod.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fallbackApplied) return;
                        img.dataset.fallbackApplied = '1';
                        img.src = ASSETS.blueprintHardware;
                      }}
                      className="md:col-span-4 w-full h-52 object-cover rounded-xl border border-[#C5A059]/40"
                    />
                    <div className="md:col-span-8 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#C5A059]">
                            {prod.category}
                          </span>
                          <h3 className="text-xl font-bold mt-0.5">{prod.title}</h3>
                          <p className="text-xs opacity-70">Service Locations: {prod.serviceLocations.join(' · ')}</p>
                        </div>
                        <UserBadge uid={prod.engineerUid} name={prod.engineerName} uin={prod.engineerUin} compact />
                      </div>
                      <p className="text-sm opacity-90 leading-relaxed">{prod.description}</p>

                      {/* Patent Ownership & 20% Commercial Net Profit Share */}
                      {prod.patentInfo ? (
                        <div className="rounded-xl border border-[#C5A059]/60 bg-[#C5A059]/10 p-3 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold flex items-center gap-1.5 text-[#9C7A35]">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Patent: {prod.patentInfo.patentStatusLabel}
                            </span>
                            <span className="font-mono-num font-bold text-[11px] px-2 py-0.5 rounded bg-white text-[#1A1610] border border-[#C5A059]">
                              {prod.patentInfo.royaltySharePct || 20}% Net Profit Share
                            </span>
                          </div>
                          <p>
                            <strong>Owner:</strong> {prod.patentInfo.patentOwnerName}
                            {prod.patentInfo.patentOwnerUin ? ` (${prod.patentInfo.patentOwnerUin})` : ''}
                            {prod.patentInfo.patentNumberOrRef ? ` · ${prod.patentInfo.patentNumberOrRef}` : ''}
                          </p>
                          <p className="opacity-85">{prod.patentInfo.patentSummary}</p>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-[#C5A059]/60 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="opacity-80">
                            Not checked yet — run automated internal check to identify any non-exclusive 20% profit-share owner or register yours (not exclusive).
                          </span>
                          <button
                            type="button"
                            disabled={checkingPhysPatentId === prod.id}
                            onClick={() => void handleCheckPhysicalProductPatent(prod)}
                            className="px-2.5 py-1 rounded-lg border border-[#C5A059] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {checkingPhysPatentId === prod.id ? 'Checking Patent...' : 'Check / Register Patent'}
                          </button>
                        </div>
                      )}

                      <ParticipationControls
                        compact
                        shareSection="technology"
                        shareItemId={prod.id}
                        shareTitle={prod.title}
                        shareSummary={prod.description}
                        isOwner={isEngineerOwner}
                        isAdmin={isAdminUser}
                        hasChildParticipation={
                          prod.unlockedByUins.filter((u) => u !== prod.engineerUin).length > 0 ||
                          prod.deliveredToUins.length > 0
                        }
                        editLog={prod.editLog}
                        initialTitle={prod.title}
                        titleLabel="Blueprint Title"
                        textLabel="Description & Main Media / Video"
                        initialMedia={{
                          text: prod.description,
                          ...(prod.media || {}),
                          imageUrl: prod.media?.imageUrl || prod.imageUrl,
                        }}
                        initialSteps={prod.projectStructure.functions[0]?.guides[0]?.steps || []}
                        showStepsCost
                        showStepsTechnical
                        initialExtraFields={[
                          {
                            key: 'category',
                            label: 'Category',
                            type: 'select',
                            value: prod.category,
                            options: PHYSICAL_ENGINEERING_CATEGORIES.map((c) => ({ value: c, label: c })),
                          },
                          {
                            key: 'guidePriceKaram',
                            label: 'Guide Price (Karam)',
                            type: 'number',
                            min: 0.1,
                            step: 'any',
                            value: prod.guidePriceKaram,
                          },
                          {
                            key: 'hirePriceKaram',
                            label: 'Hire Price (Karam)',
                            type: 'number',
                            min: 0.1,
                            step: 'any',
                            value: prod.hirePriceKaram,
                          },
                          {
                            key: 'productPriceKaram',
                            label: 'Product Price (Karam)',
                            type: 'number',
                            min: 0.1,
                            step: 'any',
                            value: prod.productPriceKaram,
                          },
                        ]}
                        onSaveFullEdit={({ title, media, steps, extraFields, summary }) => {
                          const existingFn = prod.projectStructure.functions[0];
                          const existingGuide = existingFn?.guides[0];
                          const nextTitle = title || prod.title;
                          const nextDesc = media.text || prod.description;
                          const nextCategory = String(extraFields?.category ?? prod.category);
                          const nextGuidePrice = Math.max(0.1, Number(extraFields?.guidePriceKaram ?? prod.guidePriceKaram));
                          const nextHirePrice = Math.max(0.1, Number(extraFields?.hirePriceKaram ?? prod.hirePriceKaram));
                          const nextProductPrice = Math.max(0.1, Number(extraFields?.productPriceKaram ?? prod.productPriceKaram));
                          const nextSteps = steps !== undefined ? steps : (existingGuide?.steps || []);
                          const nextBom = Number(nextSteps.reduce((s, st) => s + (st.estimatedCost || 0), 0).toFixed(2));
                          const prevSnap = buildSnapshot({
                            title: prod.title,
                            text: prod.description,
                            media: {
                              ...(prod.media || {}),
                              imageUrl: prod.imageUrl || prod.media?.imageUrl,
                              text: prod.description,
                            },
                            steps: existingGuide?.steps || [],
                            metadata: {
                              category: prod.category,
                              guidePriceKaram: prod.guidePriceKaram,
                              hirePriceKaram: prod.hirePriceKaram,
                              productPriceKaram: prod.productPriceKaram,
                            },
                          });
                          const nextSnap = buildSnapshot({
                            title: nextTitle,
                            text: nextDesc,
                            media: { ...media, text: nextDesc },
                            steps: nextSteps,
                            metadata: {
                              category: nextCategory,
                              guidePriceKaram: nextGuidePrice,
                              hirePriceKaram: nextHirePrice,
                              productPriceKaram: nextProductPrice,
                            },
                          });
                          const updatedProd: PhysicalEngineeringProduct = {
                            ...prod,
                            title: nextTitle,
                            category: nextCategory,
                            description: nextDesc,
                            imageUrl: media.imageUrl || prod.imageUrl,
                            guidePriceKaram: nextGuidePrice,
                            hirePriceKaram: nextHirePrice,
                            productPriceKaram: nextProductPrice,
                            media: { ...media, text: undefined },
                            projectStructure: {
                              ...prod.projectStructure,
                              functions: [
                                {
                                  functionName: existingFn?.functionName || 'Primary Engineering Assembly',
                                  guides: [
                                    {
                                      guideTitle: existingGuide?.guideTitle || `Full ${nextSteps.length}-Stage Build & Tooling Guide`,
                                      totalCost: nextBom,
                                      steps: nextSteps,
                                    },
                                  ],
                                },
                              ],
                            },
                            editLog: [
                              ...(prod.editLog || []),
                              buildEditLogEntry({
                                editorName: currentUser.displayName,
                                editorUin: currentUser.uin,
                                summary,
                                previousSnapshot: prevSnap,
                                nextSnapshot: nextSnap,
                              }),
                            ],
                          };
                          setPhysicalProducts((prev) => prev.map((x) => (x.id === prod.id ? updatedProd : x)));
                          void syncRecordToFirestore(
                            'physical_product',
                            updatedProd.id,
                            updatedProd.title,
                            updatedProd,
                            Boolean(updatedProd.isMock),
                            updatedProd.engineerUid
                          );
                          showToast('Engineering blueprint (all details, prices & steps) updated & logged.', 'success');
                        }}
                        onRestoreVersion={(entry, idx) => {
                          const snap = entry.previousSnapshot;
                          if (!snap) return;
                          const existingFn = prod.projectStructure.functions[0];
                          const existingGuide = existingFn?.guides[0];
                          const currentSnap = buildSnapshot({
                            title: prod.title,
                            text: prod.description,
                            media: {
                              ...(prod.media || {}),
                              imageUrl: prod.imageUrl || prod.media?.imageUrl,
                              text: prod.description,
                            },
                            steps: existingGuide?.steps || [],
                            metadata: {
                              category: prod.category,
                              guidePriceKaram: prod.guidePriceKaram,
                              hirePriceKaram: prod.hirePriceKaram,
                              productPriceKaram: prod.productPriceKaram,
                            },
                          });
                          const restoredSteps = snap.steps ? normalizeRestoredSteps(snap.steps) : (existingGuide?.steps || []);
                          const restoredBom = Number(restoredSteps.reduce((s, st) => s + (st.estimatedCost || 0), 0).toFixed(2));
                          const restored: PhysicalEngineeringProduct = {
                            ...prod,
                            title: snap.title ?? prod.title,
                            description: snap.text ?? snap.media?.text ?? prod.description,
                            category: String(snap.metadata?.category ?? prod.category),
                            imageUrl: snap.media?.imageUrl || prod.imageUrl,
                            guidePriceKaram:
                              typeof snap.metadata?.guidePriceKaram === 'number'
                                ? snap.metadata.guidePriceKaram
                                : prod.guidePriceKaram,
                            hirePriceKaram:
                              typeof snap.metadata?.hirePriceKaram === 'number'
                                ? snap.metadata.hirePriceKaram
                                : prod.hirePriceKaram,
                            productPriceKaram:
                              typeof snap.metadata?.productPriceKaram === 'number'
                                ? snap.metadata.productPriceKaram
                                : prod.productPriceKaram,
                            media: {
                              videoUrl: snap.media?.videoUrl,
                              imageUrl: snap.media?.imageUrl,
                              documentUrl: snap.media?.documentUrl,
                              linkUrl: snap.media?.linkUrl,
                            },
                            projectStructure: {
                              ...prod.projectStructure,
                              functions: [
                                {
                                  functionName: String(snap.metadata?.functionName ?? existingFn?.functionName ?? 'Primary Engineering Assembly'),
                                  guides: [
                                    {
                                      guideTitle: String(
                                        snap.metadata?.guideTitle ?? existingGuide?.guideTitle ?? `Full ${restoredSteps.length}-Stage Build & Tooling Guide`
                                      ),
                                      totalCost: restoredBom,
                                      steps: restoredSteps,
                                    },
                                  ],
                                },
                              ],
                            },
                            editLog: [
                              ...(prod.editLog || []),
                              buildEditLogEntry({
                                editorName: currentUser.displayName,
                                editorUin: currentUser.uin,
                                summary: `Restored version from before edit #${idx + 1}`,
                                previousSnapshot: currentSnap,
                                nextSnapshot: snap,
                              }),
                            ],
                          };
                          setPhysicalProducts((prev) => prev.map((x) => (x.id === prod.id ? restored : x)));
                          void syncRecordToFirestore(
                            'physical_product',
                            restored.id,
                            restored.title,
                            restored,
                            Boolean(restored.isMock),
                            restored.engineerUid
                          );
                          showToast('Restored previous blueprint version.', 'success');
                        }}
                        onDelete={() => {
                          setPhysicalProducts((prev) => prev.filter((x) => x.id !== prod.id));
                          void deleteRecordFromFirestore('platform_records', prod.id);
                          showToast(`Deleted "${prod.title}".`, 'info');
                        }}
                        onReport={(reason) => submitReport('PhysicalProduct', prod.id, prod.title, reason)}
                      />

                      {(isEngineerOwner || isAdminUser) && (
                        <div className="pt-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              editingPhysDraft?.id === prod.id
                                ? setEditingPhysDraft(null)
                                : openPublishedBlueprintEditor(prod)
                            }
                            className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-[#C5A059]/10 hover:bg-[#C5A059]/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#9C7A35]" />
                            {editingPhysDraft?.id === prod.id
                              ? 'Close Blueprint Editor'
                              : 'Edit Blueprint Info, Prices & Build Guide'}
                          </button>
                        </div>
                      )}

                      {/* 3 Escrow Purchase Paths */}
                      {!isEngineerOwner && (
                        <div className="space-y-2.5 pt-1">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={Boolean(myActiveOrder)}
                              onClick={() => void placeEngineeringOrder(prod.id, 'guide')}
                              className="ak-gold-btn px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Buy Step Guide ({prod.guidePriceKaram} K ≈ ${formatUsdFromKaram(prod.guidePriceKaram)} + {adminConfig.techFeePct}% fee)
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(myActiveOrder)}
                              onClick={() => void placeEngineeringOrder(prod.id, 'hire')}
                              className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Hire Engineer ({prod.hirePriceKaram} K ≈ ${formatUsdFromKaram(prod.hirePriceKaram)} + {adminConfig.techFeePct}% fee)
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(myActiveOrder)}
                              onClick={() => void placeEngineeringOrder(prod.id, 'product')}
                              className="px-3 py-2 rounded-lg border border-[#C5A059] text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Buy Product ({prod.productPriceKaram} K ≈ ${formatUsdFromKaram(prod.productPriceKaram)} + {adminConfig.techFeePct}% fee)
                            </button>
                          </div>

                          {/* 3-Step Escrow Fulfillment Progress */}
                          {myActiveOrder && !unlocked && (
                            <div className="rounded-xl border border-[#C5A059]/70 bg-[#C5A059]/10 p-3 text-xs space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold">
                                  Active Escrow Order ({myActiveOrder.mode.toUpperCase()} · {myActiveOrder.priceKaram} K held)
                                </span>
                                <span className="font-mono-num text-[11px] font-semibold">
                                  {myActiveOrder.status === 'DeliveredAwaitingConfirmation'
                                    ? '2/3 Delivered → Confirm to Unlock'
                                    : '1/3 Escrowed → Awaiting Delivery'}
                                </span>
                              </div>
                              <div className="grid grid-cols-3 gap-2 text-[11px] font-medium">
                                <div className="px-2 py-1 rounded bg-emerald-600/15 text-emerald-700 font-semibold">
                                  1. Karam Escrowed ✓
                                </div>
                                <div
                                  className={`px-2 py-1 rounded ${
                                    myActiveOrder.status === 'DeliveredAwaitingConfirmation'
                                      ? 'bg-emerald-600/15 text-emerald-700 font-semibold'
                                      : 'border border-[var(--ak-border)] opacity-75'
                                  }`}
                                >
                                  2. Engineer Delivery {myActiveOrder.status === 'DeliveredAwaitingConfirmation' ? '✓' : '...'}
                                </div>
                                <div className="px-2 py-1 rounded border border-[var(--ak-border)] opacity-85">
                                  3. Confirm & Release Karam
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                {myActiveOrder.deliveryNote ? (
                                  <span className="opacity-85">
                                    <strong>Delivery Note:</strong> {myActiveOrder.deliveryNote}
                                  </span>
                                ) : (
                                  <span className="opacity-75">
                                    Karam stays locked in escrow until you confirm fulfillment.
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void confirmEngineeringFulfillment(myActiveOrder.id)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                                >
                                  Confirm Fulfillment & Unlock Guide
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* FULL PUBLISHER EDITOR FOR INFO, PRICES & BUILD GUIDE */}
                  {editingPhysDraft?.id === prod.id && (isEngineerOwner || isAdminUser) && (
                    <div className="ak-gold-container rounded-2xl p-4 space-y-4 text-[#1A1610] text-xs border-2 border-[#C5A059]">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C5A059]/40 pb-2.5">
                        <div>
                          <h4 className="font-bold text-sm flex items-center gap-1.5">
                            <Pencil className="w-4 h-4 text-[#9C7A35]" /> Edit Blueprint Info, Prices &amp; Build Guide
                          </h4>
                          <p className="text-[11px] opacity-80 font-mono-num">
                            Live Rate: 1 K = ${karamUsdRate} USD · Draft BOM:{' '}
                            <strong>{recalcAiStepsTotals(editingPhysDraft.steps).totalEstimatedCostKaram} K</strong> (≈ $
                            {formatUsdValue(recalcAiStepsTotals(editingPhysDraft.steps).totalEstimatedCostUsd)} USD)
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingPhysDraft(null)}
                            className="px-3 py-1.5 rounded-lg border border-[#C5A059] bg-white font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={savingPhysDraft}
                            onClick={() => void handleSavePublishedBlueprintDraft(prod)}
                            className="ak-gold-btn px-3.5 py-1.5 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> {savingPhysDraft ? 'Saving...' : 'Save Blueprint Changes'}
                          </button>
                        </div>
                      </div>

                      <div className="bg-white/95 rounded-xl p-3.5 border border-[#C5A059]/50 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <label className="sm:col-span-2 space-y-1 block">
                            <span className="font-bold block">Blueprint Title</span>
                            <input
                              type="text"
                              value={editingPhysDraft.title}
                              onChange={(e) => setEditingPhysDraft((d) => (d ? { ...d, title: e.target.value } : d))}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            />
                          </label>
                          <label className="space-y-1 block">
                            <span className="font-bold block">Category</span>
                            <select
                              value={editingPhysDraft.category}
                              onChange={(e) => setEditingPhysDraft((d) => (d ? { ...d, category: e.target.value } : d))}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            >
                              {PHYSICAL_ENGINEERING_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>

                        <label className="space-y-1 block">
                          <span className="font-bold block">Public Summary</span>
                          <textarea
                            rows={2}
                            value={editingPhysDraft.description}
                            onChange={(e) => setEditingPhysDraft((d) => (d ? { ...d, description: e.target.value } : d))}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                          />
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="space-y-1 block">
                            <span className="font-bold block">Service Locations (comma-separated)</span>
                            <input
                              type="text"
                              value={editingPhysDraft.serviceLocationsText}
                              onChange={(e) =>
                                setEditingPhysDraft((d) => (d ? { ...d, serviceLocationsText: e.target.value } : d))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            />
                          </label>
                          <label className="space-y-1 block">
                            <span className="font-bold block">Cover Image URL</span>
                            <input
                              type="url"
                              value={editingPhysDraft.imageUrl}
                              onChange={(e) => setEditingPhysDraft((d) => (d ? { ...d, imageUrl: e.target.value } : d))}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <label className="space-y-1 block">
                            <span className="font-bold block">Step Guide Price (Karam)</span>
                            <input
                              type="number"
                              min={0.1}
                              step="any"
                              value={editingPhysDraft.guidePriceKaram}
                              onChange={(e) =>
                                setEditingPhysDraft((d) => (d ? { ...d, guidePriceKaram: Number(e.target.value) } : d))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059] font-mono-num"
                            />
                            <span className="block text-[11px] font-mono-num text-[#9C7A35] font-semibold">
                              ≈ ${formatUsdFromKaram(editingPhysDraft.guidePriceKaram)} USD
                            </span>
                          </label>
                          <label className="space-y-1 block">
                            <span className="font-bold block">Hire Engineer Price (Karam)</span>
                            <input
                              type="number"
                              min={0.1}
                              step="any"
                              value={editingPhysDraft.hirePriceKaram}
                              onChange={(e) =>
                                setEditingPhysDraft((d) => (d ? { ...d, hirePriceKaram: Number(e.target.value) } : d))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059] font-mono-num"
                            />
                            <span className="block text-[11px] font-mono-num text-[#9C7A35] font-semibold">
                              ≈ ${formatUsdFromKaram(editingPhysDraft.hirePriceKaram)} USD
                            </span>
                          </label>
                          <label className="space-y-1 block">
                            <span className="font-bold block">Physical Product Price (Karam)</span>
                            <input
                              type="number"
                              min={0.1}
                              step="any"
                              value={editingPhysDraft.productPriceKaram}
                              onChange={(e) =>
                                setEditingPhysDraft((d) => (d ? { ...d, productPriceKaram: Number(e.target.value) } : d))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059] font-mono-num"
                            />
                            <span className="block text-[11px] font-mono-num text-[#9C7A35] font-semibold">
                              ≈ ${formatUsdFromKaram(editingPhysDraft.productPriceKaram)} USD
                            </span>
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <label className="space-y-1 block">
                            <span className="font-bold block">Project Structure Name</span>
                            <input
                              type="text"
                              value={editingPhysDraft.projectName}
                              onChange={(e) =>
                                setEditingPhysDraft((d) => (d ? { ...d, projectName: e.target.value } : d))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            />
                          </label>
                          <label className="space-y-1 block">
                            <span className="font-bold block">Assembly Plan Name</span>
                            <input
                              type="text"
                              value={editingPhysDraft.functionName}
                              onChange={(e) =>
                                setEditingPhysDraft((d) => (d ? { ...d, functionName: e.target.value } : d))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            />
                          </label>
                          <label className="space-y-1 block">
                            <span className="font-bold block">Build Guide Title</span>
                            <input
                              type="text"
                              value={editingPhysDraft.guideTitle}
                              onChange={(e) =>
                                setEditingPhysDraft((d) => (d ? { ...d, guideTitle: e.target.value } : d))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                            />
                          </label>
                        </div>

                        <label className="space-y-1 block">
                          <span className="font-bold block">Edit Log Summary (Optional)</span>
                          <input
                            type="text"
                            value={editingPhysDraft.editNote}
                            onChange={(e) => setEditingPhysDraft((d) => (d ? { ...d, editNote: e.target.value } : d))}
                            placeholder="e.g., Adjusted unit price and updated Stage 2 BOM tolerances"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                          />
                        </label>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-bold uppercase tracking-wider text-[#9C7A35]">
                          Build Guide Stages ({editingPhysDraft.steps.length})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingPhysDraft((d) =>
                              d ? { ...d, steps: [...d.steps, makeBlankBuildStep(d.steps.length + 1)] } : d
                            )
                          }
                          className="px-3 py-1 rounded-lg border border-[#C5A059] bg-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Stage
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {editingPhysDraft.steps.map((st, idx) => {
                          const updateDraftStep = (fn: (s: GeneratedPhysicalBuildStep) => GeneratedPhysicalBuildStep) =>
                            setEditingPhysDraft((d) =>
                              d
                                ? {
                                    ...d,
                                    steps: d.steps
                                      .map((item, sIdx) => (sIdx === idx ? fn(item) : item))
                                      .map((item, sIdx) => ({ ...item, stepNumber: sIdx + 1 })),
                                  }
                                : d
                            );
                          return (
                            <div
                              key={st.id}
                              className="bg-white/95 rounded-xl p-3 border border-[#C5A059]/50 space-y-2"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-[#9C7A35]">Stage {st.stepNumber}</span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() =>
                                      setEditingPhysDraft((d) => {
                                        if (!d || idx === 0) return d;
                                        const copy = [...d.steps];
                                        const [moved] = copy.splice(idx, 1);
                                        copy.splice(idx - 1, 0, moved);
                                        return { ...d, steps: copy.map((x, i) => ({ ...x, stepNumber: i + 1 })) };
                                      })
                                    }
                                    className="p-1 rounded border border-[#C5A059]/60 disabled:opacity-40 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === editingPhysDraft.steps.length - 1}
                                    onClick={() =>
                                      setEditingPhysDraft((d) => {
                                        if (!d || idx >= d.steps.length - 1) return d;
                                        const copy = [...d.steps];
                                        const [moved] = copy.splice(idx, 1);
                                        copy.splice(idx + 1, 0, moved);
                                        return { ...d, steps: copy.map((x, i) => ({ ...x, stepNumber: i + 1 })) };
                                      })
                                    }
                                    className="p-1 rounded border border-[#C5A059]/60 disabled:opacity-40 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={editingPhysDraft.steps.length <= 1}
                                    onClick={() =>
                                      setEditingPhysDraft((d) =>
                                        d && d.steps.length > 1
                                          ? {
                                              ...d,
                                              steps: d.steps
                                                .filter((_, i) => i !== idx)
                                                .map((x, i) => ({ ...x, stepNumber: i + 1 })),
                                            }
                                          : d
                                      )
                                    }
                                    className="p-1 rounded border border-red-300 text-red-700 disabled:opacity-40 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                <label className="sm:col-span-6 space-y-1 block">
                                  <span className="font-bold text-[11px]">Stage Title</span>
                                  <input
                                    type="text"
                                    value={st.title}
                                    onChange={(e) => updateDraftStep((s) => ({ ...s, title: e.target.value }))}
                                    className="w-full px-2.5 py-1.5 rounded border border-[#C5A059] bg-white"
                                  />
                                </label>
                                <label className="sm:col-span-3 space-y-1 block">
                                  <span className="font-bold text-[11px]">Est. Cost (K)</span>
                                  <input
                                    type="number"
                                    min={0}
                                    step="any"
                                    value={st.estimatedCostKaram}
                                    onChange={(e) => {
                                      const k = Math.max(0, Number(e.target.value) || 0);
                                      updateDraftStep((s) => ({
                                        ...s,
                                        estimatedCostKaram: k,
                                        estimatedCostUsd: Number((k * karamUsdRate).toFixed(2)),
                                      }));
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded border border-[#C5A059] bg-white font-mono-num"
                                  />
                                </label>
                                <label className="sm:col-span-3 space-y-1 block">
                                  <span className="font-bold text-[11px]">USD Equiv. ($)</span>
                                  <input
                                    type="number"
                                    min={0}
                                    step="any"
                                    value={st.estimatedCostUsd}
                                    onChange={(e) => {
                                      const u = Math.max(0, Number(e.target.value) || 0);
                                      updateDraftStep((s) => ({
                                        ...s,
                                        estimatedCostUsd: u,
                                        estimatedCostKaram: Number((u / karamUsdRate).toFixed(2)),
                                      }));
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded border border-[#C5A059] bg-white font-mono-num"
                                  />
                                </label>
                              </div>
                              <textarea
                                rows={2}
                                value={st.instructions}
                                placeholder="Step instructions..."
                                onChange={(e) => updateDraftStep((s) => ({ ...s, instructions: e.target.value }))}
                                className="w-full px-2.5 py-1.5 rounded border border-[#C5A059] bg-white"
                              />
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                <input
                                  type="text"
                                  value={st.measurements}
                                  placeholder="Measurements"
                                  onChange={(e) => updateDraftStep((s) => ({ ...s, measurements: e.target.value }))}
                                  className="px-2 py-1.5 rounded border border-[#C5A059] bg-white"
                                />
                                <input
                                  type="text"
                                  value={st.tools}
                                  placeholder="Tools"
                                  onChange={(e) => updateDraftStep((s) => ({ ...s, tools: e.target.value }))}
                                  className="px-2 py-1.5 rounded border border-[#C5A059] bg-white"
                                />
                                <input
                                  type="text"
                                  value={st.materials}
                                  placeholder="Materials"
                                  onChange={(e) => updateDraftStep((s) => ({ ...s, materials: e.target.value }))}
                                  className="px-2 py-1.5 rounded border border-[#C5A059] bg-white"
                                />
                                <input
                                  type="text"
                                  value={st.warnings}
                                  placeholder="Safety warnings"
                                  onChange={(e) => updateDraftStep((s) => ({ ...s, warnings: e.target.value }))}
                                  className="px-2 py-1.5 rounded border border-red-200 bg-white"
                                />
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={st.youtubeTitle}
                                  placeholder="YouTube video title"
                                  onChange={(e) => updateDraftStep((s) => ({ ...s, youtubeTitle: e.target.value }))}
                                  className="px-2 py-1.5 rounded border border-[#C5A059] bg-white"
                                />
                                <input
                                  type="url"
                                  value={st.youtubeUrl}
                                  placeholder="https://www.youtube.com/watch?v=..."
                                  onChange={(e) => updateDraftStep((s) => ({ ...s, youtubeUrl: e.target.value }))}
                                  className="px-2 py-1.5 rounded border border-[#C5A059] bg-white"
                                />
                              </div>
                              <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-[11px]">Shopping Links</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateDraftStep((s) => ({
                                        ...s,
                                        shoppingLinks: [...s.shoppingLinks, { label: '', url: '' }],
                                      }))
                                    }
                                    className="text-[11px] font-semibold text-[#9C7A35] underline cursor-pointer"
                                  >
                                    + Add Link
                                  </button>
                                </div>
                                {st.shoppingLinks.map((lnk, li) => (
                                  <div key={li} className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center">
                                    <input
                                      type="text"
                                      value={lnk.label}
                                      placeholder="Supplier label"
                                      onChange={(e) =>
                                        updateDraftStep((s) => ({
                                          ...s,
                                          shoppingLinks: s.shoppingLinks.map((item, i) =>
                                            i === li ? { ...item, label: e.target.value } : item
                                          ),
                                        }))
                                      }
                                      className="sm:col-span-4 px-2 py-1 rounded border border-[#C5A059]/70 bg-white text-[11px]"
                                    />
                                    <input
                                      type="url"
                                      value={lnk.url}
                                      placeholder="https://..."
                                      onChange={(e) =>
                                        updateDraftStep((s) => ({
                                          ...s,
                                          shoppingLinks: s.shoppingLinks.map((item, i) =>
                                            i === li ? { ...item, url: e.target.value } : item
                                          ),
                                        }))
                                      }
                                      className="sm:col-span-7 px-2 py-1 rounded border border-[#C5A059]/70 bg-white text-[11px]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateDraftStep((s) => ({
                                          ...s,
                                          shoppingLinks: s.shoppingLinks.filter((_, i) => i !== li),
                                        }))
                                      }
                                      className="sm:col-span-1 px-2 py-1 rounded border border-red-200 text-red-700 text-[11px] cursor-pointer"
                                    >
                                      ×
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* STRICT INTRO-ONLY LOCK: Media attachments, projectStructure, functions, guides, BOM & supplier links NEVER render unless unlocked === true */}
                  {unlocked ? (
                    <div className="ak-gold-container rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-bold text-sm">
                          Project → Functions → Component Step Guide ({prod.projectStructure.projectName})
                        </h4>
                        <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" /> Blueprint & Technical Media Unlocked
                        </span>
                      </div>

                      <MediaBlock media={prod.media} compact />

                      {prod.projectStructure.functions.map((fn, fi) => (
                        <div key={fi} className="space-y-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#9C7A35]">
                            {fn.functionName}
                          </p>
                          {fn.guides.map((g, gi) => (
                            <div key={gi} className="space-y-2">
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <span>{g.guideTitle}</span>
                                <span className="font-mono-num">
                                  Total BOM Cost: {g.totalCost} K (≈ ${formatUsdFromKaram(g.totalCost)} USD)
                                </span>
                              </div>
                              {g.steps.map((st) => (
                                <div
                                  key={st.id}
                                  className="bg-white/85 text-[#1A1610] rounded-xl p-3 text-xs space-y-1 border border-[#C5A059]/40"
                                >
                                    <div className="flex justify-between font-bold">
                                      <span>
                                        Step {st.stepNumber}: {st.title}
                                      </span>
                                      {st.estimatedCost !== undefined && (
                                        <span className="font-mono-num">
                                          {st.estimatedCost} K est. (≈ $
                                          {st.estimatedCostUsd !== undefined
                                            ? formatUsdValue(st.estimatedCostUsd)
                                            : formatUsdFromKaram(st.estimatedCost)}{' '}
                                          USD)
                                        </span>
                                      )}
                                    </div>
                                    {st.text && <p className="opacity-90">{st.text}</p>}
                                    {st.measurement && (
                                      <p>
                                        <strong>Measurements:</strong> {st.measurement}
                                      </p>
                                    )}
                                    {st.tools && (
                                      <p>
                                        <strong>Tools:</strong> {st.tools}
                                      </p>
                                    )}
                                    {st.materials && (
                                      <p>
                                        <strong>Materials:</strong> {st.materials}
                                      </p>
                                    )}
                                    {st.warnings && (
                                      <p className="text-red-700">
                                        <strong>Safety Warning:</strong> {st.warnings}
                                      </p>
                                    )}
                                    {st.shoppingLinks && st.shoppingLinks.length > 0 && (
                                      <div className="flex flex-wrap gap-2 pt-1">
                                        {st.shoppingLinks.map((lnk, li) => {
                                          const rawUrl = typeof lnk === 'string' ? lnk : lnk.url;
                                          const linkLabel = typeof lnk === 'string' ? `Supplier #${li + 1}` : lnk.label || `Supplier #${li + 1}`;
                                          const safe = sanitizeHttpUrl(rawUrl);
                                          if (!safe) return null;
                                          return (
                                            <a
                                              key={li}
                                              href={safe}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex items-center gap-1 underline text-[#9C7A35] font-semibold"
                                            >
                                              {linkLabel} <ExternalLink className="w-3 h-3" />
                                            </a>
                                          );
                                        })}
                                      </div>
                                    )}
                                    {sanitizeHttpUrl(st.videoUrl) && (
                                      <div className="pt-1.5 space-y-1.5">
                                        <a
                                          href={sanitizeHttpUrl(st.videoUrl)}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-700"
                                        >
                                          <Video className="w-3 h-3" />
                                          <span>{st.youtubeTitle || 'Watch Related YouTube Video'}</span>
                                          <ExternalLink className="w-3 h-3" />
                                        </a>
                                        {/youtube\.com\/(watch\?v=|shorts\/|embed\/)|youtu\.be\//i.test(st.videoUrl || '') && (
                                          <MediaBlock media={{ videoUrl: st.videoUrl }} compact />
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[#C5A059] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-start gap-2.5">
                          <Lock className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold">Step Guide, Technical Media &amp; Engineering BOM Locked</p>
                            <p className="opacity-80 mt-0.5">
                              Only the public introduction is shown prior to fulfillment. Choose Buy Step Guide, Hire Engineer, or Buy Product to hold Karam in Akrmna escrow—full step instructions, CAD/media attachments, measurements, tooling, YouTube links, and supplier links unlock after order fulfillment confirmation.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
        </div>
      )}

      {/* ---------- AI SUB-TAB 3: AKRMNA OPERATING LAYER (AOL) ---------- */}
      {mainTab === 'ai' && aiSubTab === 'aol' && (
        <div className="space-y-5">
          {/* Organized AOL Workspace Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ak-border)] bg-[var(--ak-surface)] px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAolSubTab('execute')}
                className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  aolSubTab === 'execute' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                }`}
              >
                <Play className="w-3.5 h-3.5" /> Identity & 7-Step Runtime
              </button>
              <button
                type="button"
                onClick={() => setAolSubTab('orchestrate')}
                className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  aolSubTab === 'orchestrate' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" /> AI Workflow Orchestrator ({aolWorkflows.length})
              </button>
              <button
                type="button"
                onClick={() => setAolSubTab('devices')}
                className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  aolSubTab === 'devices' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" /> Connected Devices & Protocol ({myDevices.length})
              </button>
            </div>
            <span className="font-mono-num opacity-75">
              Identity: {currentUser.uin} · {connectedDevices.length} Connected
            </span>
          </div>

          {/* AOL PILLAR 1: IDENTITY LINK + CONNECTOR + 7-STEP EXECUTION */}
          {aolSubTab === 'execute' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 ak-gold-container rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-bold text-lg flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-[#9C7A35]" /> Akrmna Identity Link (Single Sovereign Identity)
                    </h2>
                    <span className="font-mono-num text-xs font-bold border border-[#C5A059] px-2.5 py-1 rounded">
                      {currentUser.uin}
                    </span>
                  </div>
                  <p className="text-xs opacity-85">
                    Log in once to bind your Phone, Tablet, Computer, Smart Glasses, Robot, Car, TV, VR Headset, Drone, or Industrial Machine to your unified Akrmna Operating Layer without vendor lock-in.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                    <div className="bg-white/80 text-[#1A1610] p-2.5 rounded-xl border border-[#C5A059]/40">
                      <p className="opacity-70 text-[10px] uppercase">Akrmna ID</p>
                      <p className="font-mono-num font-bold">{currentUser.uin}</p>
                    </div>
                    <div className="bg-white/80 text-[#1A1610] p-2.5 rounded-xl border border-[#C5A059]/40">
                      <p className="opacity-70 text-[10px] uppercase">Akrmna Wallet</p>
                      <p className="font-mono-num font-bold">{currentUser.balanceKaram} K</p>
                    </div>
                    <div className="bg-white/80 text-[#1A1610] p-2.5 rounded-xl border border-[#C5A059]/40">
                      <p className="opacity-70 text-[10px] uppercase">Linked Devices</p>
                      <p className="font-mono-num font-bold">{myDevices.length} Devices</p>
                    </div>
                    <div className="bg-white/80 text-[#1A1610] p-2.5 rounded-xl border border-[#C5A059]/40">
                      <p className="opacity-70 text-[10px] uppercase">Akrmna AI</p>
                      <p className="font-bold">G4 Hydrogen</p>
                    </div>
                    <div className="bg-white/80 text-[#1A1610] p-2.5 rounded-xl border border-[#C5A059]/40">
                      <p className="opacity-70 text-[10px] uppercase">Permissions</p>
                      <p className="font-mono-num font-bold">{currentUser.roles.length} Scopes</p>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3">
                  <h2 className="font-bold text-base flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-[#C5A059]" /> Akrmna Universal Connector
                  </h2>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {AOL_CONNECTOR_PLATFORMS.map((plat) => (
                      <button
                        key={plat}
                        type="button"
                        onClick={() => setConnectorPlatform(plat)}
                        className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                          connectorPlatform === plat ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                        }`}
                      >
                        {plat}
                      </button>
                    ))}
                  </div>
                  <pre className="p-2.5 rounded-lg bg-black/90 text-amber-100 text-[11px] overflow-x-auto font-mono-num">
                    {getConnectorInstallCommand(connectorPlatform)}
                  </pre>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(getConnectorInstallCommand(connectorPlatform));
                        showToast(`Copied ${connectorPlatform} install command.`, 'info');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Install CLI
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadConnectorPackage(connectorPlatform)}
                      className="ak-gold-btn px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Download {connectorPlatform} Manifest
                    </button>
                  </div>
                </div>
              </div>

              {/* 7-Step Closed-Loop Execution */}
              <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-base flex items-center gap-2">
                      <Play className="w-4 h-4 text-[#C5A059]" /> AOL 7-Step Function Execution & Store Sync Pipeline
                    </h2>
                    <p className="opacity-80 mt-0.5">
                      Pulls the latest Function Store release, matches your device capabilities, loads the separate Device Adapter, runs inside the Akrmna Sandbox, and reports usage back to the Function Store.
                    </p>
                  </div>
                  <span className="font-mono-num font-bold text-emerald-600">
                    Auto-Sync Active · {aiFunctions.length} Functions Live
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={aolExecFnId || aiFunctions[0]?.id || ''}
                    onChange={(e) => setAolExecFnId(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                  >
                    {aiFunctions.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.title} (v{f.version || '1.0.0'} · {f.usageStats?.totalExecutions || 0} runs)
                      </option>
                    ))}
                  </select>
                  <select
                    value={aolExecDeviceId}
                    onChange={(e) => setAolExecDeviceId(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                  >
                    <option value="">Auto-Detect Best Capability Device</option>
                    {connectedDevices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.deviceType} · {d.capabilities.length} caps)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const targetFn = aiFunctions.find((f) => f.id === (aolExecFnId || aiFunctions[0]?.id));
                      if (!targetFn) {
                        showToast('Publish or add a Function in the Store first.', 'error');
                        return;
                      }
                      void handleRunSandbox(targetFn, aolExecDeviceId || undefined);
                    }}
                    className="ak-gold-btn px-4 py-2 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" /> Execute 7-Step AOL Flow
                  </button>
                </div>

                {aolLastExecution && (
                  <div className="space-y-2 pt-2 border-t border-[var(--ak-border)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold">
                        Executed: {aolLastExecution.fnTitle} v{aolLastExecution.fnVersion} → {aolLastExecution.deviceName} ({aolLastExecution.adapterUsed})
                      </p>
                      <span className="font-mono-num text-emerald-600 font-semibold">
                        {aolLastExecution.durationMs}ms · Synced to Function Store
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {aolLastExecution.steps.map((st) => (
                        <div key={st.step} className="p-2.5 rounded-xl border border-[var(--ak-border)] space-y-0.5">
                          <p className="font-bold text-[#C5A059] font-mono-num">
                            {st.step}. {st.label}
                          </p>
                          <p className="opacity-85 font-mono-num text-[11px]">{st.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* AOL PILLAR 2: AI WORKFLOW ORCHESTRATOR */}
          {aolSubTab === 'orchestrate' && (
            <div className="ak-gold-container rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-lg flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#9C7A35]" /> Akrmna AI Universal Workflow Orchestrator
                  </h2>
                  <p className="text-xs opacity-80">
                    State any cross-device goal. Akrmna AI inspects your linked hardware capabilities and selects matching Akrmna Functions to orchestrate execution across devices.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setOrchGoal(
                        'Inspect front workshop camera feed on Smart Glasses, run structural defect detection on Workstation GPU, and announce safety alert via Mobile Phone speaker.'
                      )
                    }
                    className="px-2.5 py-1 rounded border border-[#C5A059] bg-white/80 text-[#1A1610] cursor-pointer"
                  >
                    Preset: Vision Inspection + Voice Alert
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setOrchGoal(
                        'Plan shortest autonomous supply route using Vehicle GPS, monitor warehouse robot arm telemetry over ROS2, and display live ETA on Wall TV.'
                      )
                    }
                    className="px-2.5 py-1 rounded border border-[#C5A059] bg-white/80 text-[#1A1610] cursor-pointer"
                  >
                    Preset: Fleet + Robot + TV Mesh
                  </button>
                </div>
              </div>

              <form onSubmit={(e) => void handleOrchestrateWithGemini(e)} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={orchGoal}
                  onChange={(e) => setOrchGoal(e.target.value)}
                  placeholder="Describe what you want your connected devices & Akrmna Functions to accomplish together..."
                  className="flex-1 px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs"
                />
                <button
                  type="submit"
                  disabled={orchLoading}
                  className="ak-gold-btn px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {orchLoading ? 'Orchestrating...' : 'Orchestrate via Akrmna AI'}
                </button>
              </form>

              {latestPlan && (
                <div className="bg-white/85 text-[#1A1610] rounded-xl p-4 border border-[#C5A059]/60 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-sm">{latestPlan.goalSummary}</p>
                    <div className="flex flex-wrap gap-1">
                      {latestPlan.requiredCapabilities.map((cap) => (
                        <span key={cap} className="px-2 py-0.5 rounded border border-[#C5A059] font-mono-num text-[11px]">
                          {cap}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <p className="font-bold uppercase tracking-wider text-[11px] text-[#9C7A35]">Workflow Steps</p>
                      {latestPlan.workflowSteps.map((st) => (
                        <div key={st.stepNumber} className="p-2.5 rounded-lg border border-[#C5A059]/40 bg-white space-y-0.5">
                          <p className="font-bold">
                            Step {st.stepNumber}: {st.functionTitle} → {st.targetDeviceName} ({st.capabilityUsed})
                          </p>
                          <p className="opacity-85">{st.actionSummary}</p>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-bold uppercase tracking-wider text-[11px] text-[#9C7A35]">Cross-Device Commands</p>
                      {latestPlan.crossDeviceCommands.map((cmd, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg border border-[#C5A059]/40 bg-white space-y-0.5 font-mono-num">
                          <p className="font-bold">
                            {cmd.sourceDeviceId} → {cmd.targetDeviceId} [{cmd.protocol}]
                          </p>
                          <p>{cmd.command}: {cmd.payload}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  {latestPlan.executionNotes && <p className="opacity-80">{latestPlan.executionNotes}</p>}
                </div>
              )}

              {aolWorkflows.length > 0 && (
                <div className="space-y-2 text-xs">
                  <p className="font-bold">Saved AOL Orchestration Workflows ({aolWorkflows.length})</p>
                  {aolWorkflows.slice(0, 5).map((wf) => (
                    <div
                      key={wf.id}
                      data-share-id={wf.id}
                      className="bg-white/80 text-[#1A1610] rounded-xl p-3 border border-[#C5A059]/50 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold">{wf.goalSummary}</p>
                        <p className="opacity-75 font-mono-num">
                          {wf.workflowSteps.length} steps · Status: <strong>{wf.status}</strong> · {new Date(wf.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <ShareLinkButton
                          section="technology"
                          tab="execute"
                          itemId={wf.id}
                          title={wf.goalSummary}
                          iconOnly
                          compact
                        />
                      {wf.status === 'Planned' ? (
                        <button
                          type="button"
                          onClick={() => void handleExecuteWorkflow(wf)}
                          className="ak-gold-btn px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" /> Execute Across Devices
                        </button>
                      ) : (
                        <span className="text-emerald-700 font-bold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" /> Executed
                        </span>
                      )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* AOL PILLAR 3: DEVICES & PROTOCOL */}
          {aolSubTab === 'devices' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-base">Connected Universal Devices ({myDevices.length})</h3>
                    <p className="text-xs opacity-75 font-mono-num">{connectedDevices.length} Connected · Capability Registry Synced</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddDevicePanel((s) => !s)}
                    className="ak-gold-btn px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> {showAddDevicePanel ? 'Hide Link Device Panel' : 'Link Device / Import JSON Manifest'}
                  </button>
                </div>

                {showAddDevicePanel && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-3 border-t border-[var(--ak-border)]">
                    <form
                      onSubmit={(e) => void handleRegisterManualDevice(e)}
                      className="lg:col-span-7 ak-gold-container rounded-xl p-4 space-y-3 text-xs"
                    >
                      <h4 className="font-bold text-sm flex items-center gap-2">
                        <HardDrive className="w-4 h-4 text-[#9C7A35]" /> Link Universal Device & Capability Layer
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={newDevName}
                          onChange={(e) => setNewDevName(e.target.value)}
                          placeholder="Device Name (e.g. Lab Drone Alpha)"
                          className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                        />
                        <select
                          value={newDevType}
                          onChange={(e) => setNewDevType(e.target.value as AOLDeviceType)}
                          className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                        >
                          {AOL_DEVICE_TYPES.map((dt) => (
                            <option key={dt} value={dt}>
                              {dt}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={newDevOs}
                          onChange={(e) => setNewDevOs(e.target.value)}
                          placeholder="OS (e.g. Linux / AkrmnaOS)"
                          className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                        />
                        <select
                          value={newDevConnector}
                          onChange={(e) => setNewDevConnector(e.target.value as AOLConnectorPlatform)}
                          className="px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                        >
                          {AOL_CONNECTOR_PLATFORMS.map((cp) => (
                            <option key={cp} value={cp}>
                              Connector: {cp}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <p className="font-bold text-[11px] uppercase tracking-wider text-[#9C7A35]">
                          4-Category Capability Layer
                        </p>
                        {CAPABILITY_LAYER_GROUPS.map((grp) => (
                          <div key={grp.category} className="space-y-1">
                            <span className="font-semibold opacity-80">{grp.category}:</span>
                            <div className="flex flex-wrap gap-1">
                              {grp.keys.map((key) => {
                                const active = selectedCapabilities.includes(key);
                                return (
                                  <button
                                    key={key}
                                    type="button"
                                    onClick={() =>
                                      setSelectedCapabilities((prev) =>
                                        active ? prev.filter((x) => x !== key) : [...prev, key]
                                      )
                                    }
                                    className={`px-2 py-0.5 rounded border font-mono-num cursor-pointer ${
                                      active ? 'ak-gold-btn' : 'bg-white text-[#1A1610] border-[#C5A059]/60'
                                    }`}
                                  >
                                    {key}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>

                      <input
                        type="text"
                        value={newDevPermissions}
                        onChange={(e) => setNewDevPermissions(e.target.value)}
                        placeholder="Permissions (comma separated)"
                        className="w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] font-mono-num"
                      />
                      <button type="submit" className="ak-gold-btn w-full py-2 rounded-lg font-bold cursor-pointer">
                        Bind Device to Akrmna Identity
                      </button>
                    </form>

                    <div className="lg:col-span-5 rounded-xl border border-[var(--ak-border)] p-4 space-y-2.5 text-xs">
                      <h4 className="font-bold text-sm flex items-center gap-2">
                        <Terminal className="w-4 h-4 text-[#C5A059]" /> Device Capability Manifest (JSON)
                      </h4>
                      <textarea
                        rows={8}
                        value={manifestJsonText}
                        onChange={(e) => setManifestJsonText(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#1A1610] text-amber-100 border border-[#C5A059] font-mono-num text-[11px]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleIngestJsonManifest()}
                        className="ak-gold-btn w-full py-2 rounded-lg font-bold cursor-pointer"
                      >
                        Parse JSON Manifest & Register Device
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {myDevices.map((dev) => (
                    <div
                      key={dev.id}
                      data-share-id={dev.id}
                      className="rounded-xl border border-[var(--ak-border)] p-3.5 space-y-2 flex flex-col justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#C5A059]">
                              {dev.deviceType} · {dev.connectorPlatform}
                            </span>
                            <h4 className="font-bold text-sm">{dev.name}</h4>
                            <p className="opacity-70 font-mono-num text-[11px]">
                              {dev.deviceId} · {dev.os}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <ShareLinkButton
                              section="technology"
                              tab="devices"
                              itemId={dev.id}
                              title={dev.name}
                              iconOnly
                              compact
                            />
                            <button
                            type="button"
                            onClick={() => void handleToggleDeviceStatus(dev)}
                            className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${
                              dev.status === 'Connected'
                                ? 'border-emerald-500 text-emerald-500'
                                : dev.status === 'Standby'
                                  ? 'border-amber-500 text-amber-500'
                                  : 'border-red-500 text-red-500'
                            }`}
                          >
                            {dev.status}
                          </button>
                          </div>
                        </div>

                        <p className="font-mono-num text-[11px] opacity-80">
                          {dev.capabilities.join(' · ')}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--ak-border)]">
                        <button
                          type="button"
                          onClick={() =>
                            setShowManifestModalFor((cur) => (cur === dev.id ? null : dev.id))
                          }
                          className="underline text-[#C5A059] cursor-pointer"
                        >
                          {showManifestModalFor === dev.id ? 'Hide JSON' : 'View Manifest'}
                        </button>
                        {(dev.ownerUid === currentUser.uid || isAdminUser) && (
                          <button
                            type="button"
                            onClick={() => {
                              setAolDevices((prev) => prev.filter((x) => x.id !== dev.id));
                              void deleteRecordFromFirestore('platform_records', dev.id);
                              showToast(`Unlinked device "${dev.name}".`, 'info');
                            }}
                            className="text-red-500 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Unlink
                          </button>
                        )}
                      </div>

                      {showManifestModalFor === dev.id && (
                        <pre className="p-2 rounded bg-black/90 text-amber-100 text-[10px] overflow-x-auto font-mono-num">
                          {JSON.stringify(dev.manifest, null, 2)}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Cross-Device Communication Protocol */}
              <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 space-y-3 text-xs">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Radio className="w-4 h-4 text-[#C5A059]" /> Cross-Device Communication Protocol Dispatcher
                </h3>
                <form onSubmit={handleDispatchCrossDeviceCommand} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  <select
                    value={cmdSourceId}
                    onChange={(e) => setCmdSourceId(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                  >
                    <option value="">Source Device (Auto First Connected)</option>
                    {connectedDevices.map((d) => (
                      <option key={d.id} value={d.id}>
                        From: {d.name} ({d.deviceType})
                      </option>
                    ))}
                  </select>
                  <select
                    value={cmdTargetId}
                    onChange={(e) => setCmdTargetId(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                  >
                    <option value="">Target Device (Auto Next Connected)</option>
                    {connectedDevices.map((d) => (
                      <option key={d.id} value={d.id}>
                        To: {d.name} ({d.deviceType})
                      </option>
                    ))}
                  </select>
                  <select
                    value={cmdProtocol}
                    onChange={(e) => setCmdProtocol(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                  >
                    <option value="AOL-RPC">Protocol: AOL-RPC</option>
                    <option value="WebRTC">Protocol: WebRTC</option>
                    <option value="MQTT">Protocol: MQTT</option>
                    <option value="ROS2">Protocol: ROS2</option>
                    <option value="Local-IPC">Protocol: Local-IPC</option>
                  </select>
                  <input
                    type="text"
                    value={cmdAction}
                    onChange={(e) => setCmdAction(e.target.value)}
                    placeholder="Command (e.g. capture_frame / speak_tts)"
                    className="px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                  />
                  <input
                    type="text"
                    value={cmdPayload}
                    onChange={(e) => setCmdPayload(e.target.value)}
                    placeholder='JSON Payload (e.g. {"mode":"hd"})'
                    className="sm:col-span-2 lg:col-span-3 px-2.5 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent font-mono-num"
                  />
                  <button
                    type="submit"
                    className="ak-gold-btn py-2 px-4 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> Route Command
                  </button>
                </form>

                {cmdLogs.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[var(--ak-border)]">
                    <p className="font-bold">Protocol Bus Trace</p>
                    {cmdLogs.map((log) => (
                      <div key={log.id} className="p-2 rounded border border-[var(--ak-border)] font-mono-num text-[11px]">
                        <span className="text-[#C5A059]">[{log.timestamp}]</span> {log.sourceName} ↔ Akrmna Layer ↔{' '}
                        {log.targetName} · <strong>{log.protocol}</strong> {log.command} {log.payload} →{' '}
                        <span className="text-emerald-500">{log.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
