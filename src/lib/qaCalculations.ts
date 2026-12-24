import type {
  QaCategory,
  QaCategoryFieldsUnion,
  QaCertificateCategory,
  QaCoInventor,
  QaEngineeringFields,
  QaHealthcareFields,
  QaKaramCriterionKey,
  QaKaramEvaluationConfig,
  QaKaramEvaluationScores,
  QaMaterialsFields,
  QaProgrammingFields,
  QaResearchEntry,
  QaRoyaltySplitLine,
  QaSubjectApplication,
  QaSubjectOutcome,
  QaSubjectRewardRuleApplied,
  QaTestingProject,
  QaTestingStatus,
  QaTestResult,
  QaTestSubject,
  QaTestimony,
} from '../types/akrmna';

export interface QaFieldDefinition {
  no: number;
  key: string;
  label: string;
  multiline?: boolean;
  isUrl?: boolean;
  isImplementation?: boolean;
  placeholder: string;
}

export const QA_MATERIALS_FIELD_DEFS: QaFieldDefinition[] = [
  { no: 1, key: 'sourceNumber', label: 'Source Number', placeholder: 'SRC-MAT-001' },
  { no: 2, key: 'materialName', label: 'Material Name', placeholder: 'Porous Clay-Biochar Filtration Ceramic' },
  { no: 3, key: 'sourceAndOrigin', label: 'Source and Origin', multiline: true, placeholder: 'Alluvial clay deposits & agricultural rice-husk biochar' },
  { no: 4, key: 'extractionOrProductionMethod', label: 'Extraction or Production Method', multiline: true, isImplementation: true, placeholder: 'Crushed dry clay mixed 75:25 with milled biochar, pressed, kiln-fired at 920 C' },
  { no: 5, key: 'appearanceAndProperties', label: 'Appearance and Properties', multiline: true, placeholder: 'Matte dark terracotta porous solid; 38% open porosity' },
  { no: 6, key: 'composition', label: 'Composition', multiline: true, placeholder: '75% aluminosilicate clay, 22% pyrolyzed carbon, 3% colloidal silver binder' },
  { no: 7, key: 'scientificPrinciples', label: 'Scientific Principles', multiline: true, placeholder: 'Tortuous micro-pore physical straining plus carbon surface adsorption' },
  { no: 8, key: 'functions', label: 'Functions', multiline: true, placeholder: 'Particulate turbidity capture and organic odor adsorption' },
  { no: 9, key: 'reactionsAndInteractions', label: 'Reactions and Interactions', multiline: true, placeholder: 'Chemically inert in pH 5.5–8.5 freshwater; sensitive to hydrofluoric acid' },
  { no: 10, key: 'applicationsAndUsage', label: 'Applications and Usage', multiline: true, placeholder: 'Gravity household drinking water filtration cartridges' },
  { no: 11, key: 'requirementsAndEquipment', label: 'Requirements and Equipment', multiline: true, isImplementation: true, placeholder: '200-mesh sieve, hydraulic press (4 MPa), digital kiln or regulated wood furnace' },
  { no: 12, key: 'measurementsAndSpecifications', label: 'Measurements and Specifications', multiline: true, isImplementation: true, placeholder: 'Mean pore diameter 0.4–1.2 um; flow rate 1.8–2.4 L/hr under 25 cm head' },
  { no: 13, key: 'testingAndVerification', label: 'Testing and Verification', multiline: true, isImplementation: true, placeholder: 'Bubble-point pore test, nephelometric turbidity (<0.5 NTU), coliform log reduction' },
  { no: 14, key: 'precautionsAndLimitations', label: 'Precautions and Limitations', multiline: true, isImplementation: true, placeholder: 'Not effective for dissolved heavy salts or viral removal without chlorination' },
  { no: 15, key: 'storageAndPreservation', label: 'Storage and Preservation', multiline: true, placeholder: 'Store dry below 60% RH in cushioned breathable crates' },
  { no: 16, key: 'marketValue', label: 'Market Value', placeholder: '14 Karam / disc (batch unit estimate)' },
  { no: 17, key: 'location', label: 'Location', placeholder: 'Alexandria, Egypt' },
  { no: 18, key: 'referencesAndLastUpdated', label: 'References and Last Updated', multiline: true, placeholder: 'Journal of Membrane & Clay Filtration Studies (ISO-24510) · Updated 2026-03' },
  { no: 19, key: 'practicalImplementationVideoUrl', label: 'Practical Implementation Video URL', isUrl: true, isImplementation: true, placeholder: 'https://www.youtube.com/watch?v=...' },
];

export const QA_ENGINEERING_FIELD_DEFS: QaFieldDefinition[] = [
  { no: 1, key: 'sourceNumber', label: 'Source Number', placeholder: 'SRC-ENG-001' },
  { no: 2, key: 'productName', label: 'Product Name', placeholder: 'Gravity Twin-Stage Field Water Purifier Unit' },
  { no: 3, key: 'componentsAndMaterials', label: 'Components and Materials', multiline: true, placeholder: 'Stainless 304 housing, porous clay-biochar discs (SRC-MAT-001), EPDM gaskets' },
  { no: 4, key: 'assemblyAndManufacturingMethod', label: 'Assembly and Manufacturing Method', multiline: true, isImplementation: true, placeholder: 'Food-grade TIG housing weld, gasket compression collar, gravity spigot assembly' },
  { no: 5, key: 'appearanceAndDesign', label: 'Appearance and Design', multiline: true, placeholder: 'Vertical 18 L brushed steel cylinder with dual inspection sight ports' },
  { no: 6, key: 'scientificPrinciples', label: 'Scientific Principles', multiline: true, placeholder: 'Hydrostatic gravity head pressure driving depth filtration across stepped pore beds' },
  { no: 7, key: 'functions', label: 'Functions', multiline: true, placeholder: 'Produces potable clarity water without grid electricity' },
  { no: 8, key: 'reactionsAndInteractions', label: 'Reactions and Interactions', multiline: true, placeholder: 'Interlocks physically with SRC-MAT-001 discs and SRC-PRG-001 telemetry probe' },
  { no: 9, key: 'applicationsAndUsage', label: 'Applications and Usage', multiline: true, placeholder: 'Off-grid community centers, disaster relief stations, rural clinics' },
  { no: 10, key: 'requirementsAndEquipment', label: 'Requirements and Equipment', multiline: true, isImplementation: true, placeholder: 'Torque wrench, food-grade silicone grease, 0–5 bar differential gauge' },
  { no: 11, key: 'measurementsAndSpecifications', label: 'Measurements and Specifications', multiline: true, isImplementation: true, placeholder: 'Height 540 mm, diameter 260 mm, throughput 4.2 L/hr, cartridge seal <= 0.1% bypass' },
  { no: 12, key: 'testingAndVerification', label: 'Testing and Verification', multiline: true, isImplementation: true, placeholder: 'Hydrostatic leak test at 1.5x operating head + dye bypass check' },
  { no: 13, key: 'precautionsAndLimitations', label: 'Precautions and Limitations', multiline: true, isImplementation: true, placeholder: 'Scrub filter element every 15 days; replace gasket if hairline cracking appears' },
  { no: 14, key: 'maintenanceAndRepair', label: 'Maintenance and Repair', multiline: true, placeholder: 'Modular tool-free collar opens in 60 seconds; disc surface lightly sanded to restore flow' },
  { no: 15, key: 'marketValue', label: 'Market Value', placeholder: '85 Karam / complete unit' },
  { no: 16, key: 'location', label: 'Location', placeholder: 'Cairo, Egypt' },
  { no: 17, key: 'referencesAndLastUpdated', label: 'References and Last Updated', multiline: true, placeholder: 'NSF/ANSI P231 Field Microbiological Benchmark · Updated 2026-03' },
  { no: 18, key: 'practicalImplementationVideoUrl', label: 'Practical Implementation Video URL', isUrl: true, isImplementation: true, placeholder: 'https://www.youtube.com/watch?v=...' },
];

export const QA_PROGRAMMING_FIELD_DEFS: QaFieldDefinition[] = [
  { no: 1, key: 'sourceNumber', label: 'Source Number', placeholder: 'SRC-PRG-001' },
  { no: 2, key: 'programName', label: 'Program Name', placeholder: 'Turbidity & Flow Integrity Telemetry Monitor v2.4' },
  { no: 3, key: 'programmingLanguageAndSourceCode', label: 'Programming Language and Source Code', multiline: true, placeholder: 'C++ / Rust Embedded Firmware + TypeScript Dashboard (Apache-2.0 repo ref)' },
  { no: 4, key: 'installationAndConfiguration', label: 'Installation and Configuration', multiline: true, isImplementation: true, placeholder: 'Flash ESP32-S3 via UART, calibrate optical IR turbidity offset at 0 NTU baseline' },
  { no: 5, key: 'appearanceAndInterface', label: 'Appearance and Interface', multiline: true, placeholder: 'OLED 128x64 status screen + signed JSON export telemetry endpoint' },
  { no: 6, key: 'scientificAndComputationalPrinciples', label: 'Scientific and Computational Principles', multiline: true, placeholder: 'Nephelometric 90-degree scatter ADC sampling with Kalman noise smoothing' },
  { no: 7, key: 'functions', label: 'Functions', multiline: true, placeholder: 'Detects bypass turbidity spikes (>1.0 NTU) and alerts operator to service cartridge' },
  { no: 8, key: 'interactionsAndDependencies', label: 'Interactions and Dependencies', multiline: true, placeholder: 'Mounted onto SRC-ENG-001 spigot manifold; logs alerts for SRC-HLT-001 station hygiene' },
  { no: 9, key: 'applicationsAndUsage', label: 'Applications and Usage', multiline: true, placeholder: 'Continuous QA verification on decentralized water treatment stations' },
  { no: 10, key: 'systemRequirements', label: 'System Requirements', multiline: true, isImplementation: true, placeholder: 'ESP32-S3 MCU, 512 KB RAM, optical NTU sensor module, Hall flow pulse meter' },
  { no: 11, key: 'parametersAndSpecifications', label: 'Parameters and Specifications', multiline: true, isImplementation: true, placeholder: 'Sample window 500 ms, drift < 0.08 NTU/30d, battery autonomy 21 days' },
  { no: 12, key: 'testingAndVerification', label: 'Testing and Verification', multiline: true, isImplementation: true, placeholder: 'Unit suite across synthetic formazin standards + 72-hour continuous burn-in' },
  { no: 13, key: 'precautionsSecurityAndLimitations', label: 'Precautions, Security, and Limitations', multiline: true, isImplementation: true, placeholder: 'Signed firmware hashes required; optical lens fouling causes false turbidity rise' },
  { no: 14, key: 'maintenanceAndUpdates', label: 'Maintenance and Updates', multiline: true, placeholder: 'Signed OTA updates with automatic rollback on watchdog reset' },
  { no: 15, key: 'marketValue', label: 'Market Value', placeholder: '22 Karam / licensed node setup' },
  { no: 16, key: 'location', label: 'Location', placeholder: 'Amman, Jordan' },
  { no: 17, key: 'referencesAndLastUpdated', label: 'References and Last Updated', multiline: true, placeholder: 'Open Water Telemetry Specification v2.4 · Updated 2026-04' },
  { no: 18, key: 'practicalImplementationVideoUrl', label: 'Practical Implementation Video URL', isUrl: true, isImplementation: true, placeholder: 'https://www.youtube.com/watch?v=...' },
];

export const QA_HEALTHCARE_FIELD_DEFS: QaFieldDefinition[] = [
  { no: 1, key: 'sourceNumber', label: 'Source Number', placeholder: 'SRC-HLT-001' },
  { no: 2, key: 'conditionName', label: 'Condition Name', placeholder: 'Acute Mild-to-Moderate Dehydration & Oral Rehydration Protocol' },
  { no: 3, key: 'causesAndRiskFactors', label: 'Causes and Risk Factors', multiline: true, placeholder: 'Heat stress, gastrointestinal fluid loss, contaminated potable supply' },
  { no: 4, key: 'symptomsAndDiagnosis', label: 'Symptoms and Diagnosis', multiline: true, placeholder: 'Dry mucous membranes, elevated heart rate, reduced urine output, skin turgor lag' },
  { no: 5, key: 'availableTreatments', label: 'Available Treatments', multiline: true, placeholder: 'WHO low-osmolarity ORS (245 mOsm/L); IV isotonic fluids reserved for severe shock' },
  { no: 6, key: 'treatmentImplementationByQualifiedProfessionals', label: 'Treatment Implementation by Qualified Professionals', multiline: true, isImplementation: true, placeholder: 'Administered/overseen by licensed physician or triage nurse following vitals check' },
  { no: 7, key: 'appearanceAndClinicalIndicators', label: 'Appearance and Clinical Indicators', multiline: true, placeholder: 'Capillary refill < 2s post-rehydration; resting pulse normalization within 2–4 hrs' },
  { no: 8, key: 'biologicalAndScientificPrinciples', label: 'Biological and Scientific Principles', multiline: true, placeholder: 'Sodium-glucose intestinal co-transport (SGLT1) driving rapid osmotic water uptake' },
  { no: 9, key: 'treatmentFunctions', label: 'Treatment Functions', multiline: true, placeholder: 'Restores intravascular volume and serum electrolyte homeostasis safely' },
  { no: 10, key: 'treatmentInteractionsAndResponses', label: 'Treatment Interactions and Responses', multiline: true, placeholder: 'Requires pathogen-safe diluent verified via SRC-ENG-001 + SRC-PRG-001' },
  { no: 11, key: 'applicationsAndIndications', label: 'Applications and Indications', multiline: true, placeholder: 'Primary community clinic & field heat-exhaustion triage' },
  { no: 12, key: 'requirementsAndMedicalEquipment', label: 'Requirements and Medical Equipment', multiline: true, isImplementation: true, placeholder: 'Calibrated graduated pitcher (1.0 L), pulse oximeter, pediatric/adult weight scale' },
  { no: 13, key: 'measurementsAndClinicalParameters', label: 'Measurements and Clinical Parameters', multiline: true, isImplementation: true, placeholder: '75 mmol/L Na+, 75 mmol/L glucose, 20 mmol/L K+, 10 mmol/L citrate in 1.0 L boiled/filtered water' },
  { no: 14, key: 'testingAndTreatmentEffectiveness', label: 'Testing and Treatment Effectiveness', multiline: true, isImplementation: true, placeholder: '4-hour clinical rehydration audit tracking pulse, output, and persistent emesis rate' },
  { no: 15, key: 'precautionsContraindicationsAndLimitations', label: 'Precautions, Contraindications, and Limitations', multiline: true, isImplementation: true, placeholder: 'Contraindicated in intractable vomiting, ileus, or altered consciousness—escalate to IV immediately' },
  { no: 16, key: 'recoveryAndFollowUp', label: 'Recovery and Follow-up', multiline: true, placeholder: '24-hour reassessment of hydration output and dietary tolerance' },
  { no: 17, key: 'treatmentCostsAndAvailability', label: 'Treatment Costs and Availability', placeholder: '3 Karam / standard monitored clinic course' },
  { no: 18, key: 'location', label: 'Location', placeholder: 'Jeddah, Saudi Arabia' },
  { no: 19, key: 'clinicalReferencesAndLastUpdated', label: 'Clinical References and Last Updated', multiline: true, placeholder: 'WHO Diarrhoeal Treatment Manual & Cochrane ORS Osmolarity Review · Updated 2026-04' },
  { no: 20, key: 'practicalImplementationVideoUrl', label: 'Practical Implementation Video URL', isUrl: true, isImplementation: true, placeholder: 'https://www.youtube.com/watch?v=...' },
];

export const QA_CATEGORY_FIELD_SPECS: Record<QaCategory, QaFieldDefinition[]> = {
  Materials: QA_MATERIALS_FIELD_DEFS,
  Engineering: QA_ENGINEERING_FIELD_DEFS,
  Programming: QA_PROGRAMMING_FIELD_DEFS,
  Healthcare: QA_HEALTHCARE_FIELD_DEFS,
};

export const QA_CATEGORY_DESCRIPTIONS: Record<QaCategory, string> = {
  Materials: '19-field material composition, extraction, properties, interactions, storage, market value, and verification.',
  Engineering: '18-field product assembly, design, physical principles, equipment tolerances, maintenance, and QA testing.',
  Programming: '18-field source architecture, configuration, computational theory, security limits, dependencies, and audits.',
  Healthcare: '20-field clinical conditions, qualified treatment execution, contraindications, outcomes, and ethical oversight.',
};

export function createEmptyCategoryFields(category: QaCategory, sourceNumber = ''): QaCategoryFieldsUnion {
  if (category === 'Materials') {
    const out: QaMaterialsFields = {
      sourceNumber,
      materialName: '',
      sourceAndOrigin: '',
      extractionOrProductionMethod: '',
      appearanceAndProperties: '',
      composition: '',
      scientificPrinciples: '',
      functions: '',
      reactionsAndInteractions: '',
      applicationsAndUsage: '',
      requirementsAndEquipment: '',
      measurementsAndSpecifications: '',
      testingAndVerification: '',
      precautionsAndLimitations: '',
      storageAndPreservation: '',
      marketValue: '',
      location: '',
      referencesAndLastUpdated: '',
      practicalImplementationVideoUrl: '',
    };
    return out;
  }
  if (category === 'Engineering') {
    const out: QaEngineeringFields = {
      sourceNumber,
      productName: '',
      componentsAndMaterials: '',
      assemblyAndManufacturingMethod: '',
      appearanceAndDesign: '',
      scientificPrinciples: '',
      functions: '',
      reactionsAndInteractions: '',
      applicationsAndUsage: '',
      requirementsAndEquipment: '',
      measurementsAndSpecifications: '',
      testingAndVerification: '',
      precautionsAndLimitations: '',
      maintenanceAndRepair: '',
      marketValue: '',
      location: '',
      referencesAndLastUpdated: '',
      practicalImplementationVideoUrl: '',
    };
    return out;
  }
  if (category === 'Programming') {
    const out: QaProgrammingFields = {
      sourceNumber,
      programName: '',
      programmingLanguageAndSourceCode: '',
      installationAndConfiguration: '',
      appearanceAndInterface: '',
      scientificAndComputationalPrinciples: '',
      functions: '',
      interactionsAndDependencies: '',
      applicationsAndUsage: '',
      systemRequirements: '',
      parametersAndSpecifications: '',
      testingAndVerification: '',
      precautionsSecurityAndLimitations: '',
      maintenanceAndUpdates: '',
      marketValue: '',
      location: '',
      referencesAndLastUpdated: '',
      practicalImplementationVideoUrl: '',
    };
    return out;
  }
  const out: QaHealthcareFields = {
    sourceNumber,
    conditionName: '',
    causesAndRiskFactors: '',
    symptomsAndDiagnosis: '',
    availableTreatments: '',
    treatmentImplementationByQualifiedProfessionals: '',
    appearanceAndClinicalIndicators: '',
    biologicalAndScientificPrinciples: '',
    treatmentFunctions: '',
    treatmentInteractionsAndResponses: '',
    applicationsAndIndications: '',
    requirementsAndMedicalEquipment: '',
    measurementsAndClinicalParameters: '',
    testingAndTreatmentEffectiveness: '',
    precautionsContraindicationsAndLimitations: '',
    recoveryAndFollowUp: '',
    treatmentCostsAndAvailability: '',
    location: '',
    clinicalReferencesAndLastUpdated: '',
    practicalImplementationVideoUrl: '',
  };
  return out;
}

export function extractPrimaryNameFromFields(category: QaCategory, fields: QaCategoryFieldsUnion): string {
  const f = fields as unknown as Record<string, string>;
  if (category === 'Materials') return f.materialName || '';
  if (category === 'Engineering') return f.productName || '';
  if (category === 'Programming') return f.programName || '';
  return f.conditionName || '';
}

export function extractUsageFromFields(category: QaCategory, fields: QaCategoryFieldsUnion): string {
  const f = fields as unknown as Record<string, string>;
  if (category === 'Healthcare') return f.applicationsAndIndications || f.availableTreatments || '';
  return f.applicationsAndUsage || f.functions || '';
}

export function extractMarketValueFromFields(category: QaCategory, fields: QaCategoryFieldsUnion): string {
  const f = fields as unknown as Record<string, string>;
  if (category === 'Healthcare') return f.treatmentCostsAndAvailability || '';
  return f.marketValue || '';
}

const QA_SEMANTIC_FIELD_GROUPS: Record<string, Partial<Record<QaCategory, string>>> = {
  primaryName: {
    Materials: 'materialName',
    Engineering: 'productName',
    Programming: 'programName',
    Healthcare: 'conditionName',
  },
  originOrCause: {
    Materials: 'sourceAndOrigin',
    Engineering: 'componentsAndMaterials',
    Programming: 'programmingLanguageAndSourceCode',
    Healthcare: 'causesAndRiskFactors',
  },
  methodOrImpl: {
    Materials: 'extractionOrProductionMethod',
    Engineering: 'assemblyAndManufacturingMethod',
    Programming: 'installationAndConfiguration',
    Healthcare: 'treatmentImplementationByQualifiedProfessionals',
  },
  appearance: {
    Materials: 'appearanceAndProperties',
    Engineering: 'appearanceAndDesign',
    Programming: 'appearanceAndInterface',
    Healthcare: 'appearanceAndClinicalIndicators',
  },
  compositionOrSymptoms: {
    Materials: 'composition',
    Healthcare: 'symptomsAndDiagnosis',
  },
  principles: {
    Materials: 'scientificPrinciples',
    Engineering: 'scientificPrinciples',
    Programming: 'scientificAndComputationalPrinciples',
    Healthcare: 'biologicalAndScientificPrinciples',
  },
  functions: {
    Materials: 'functions',
    Engineering: 'functions',
    Programming: 'functions',
    Healthcare: 'treatmentFunctions',
  },
  interactions: {
    Materials: 'reactionsAndInteractions',
    Engineering: 'reactionsAndInteractions',
    Programming: 'interactionsAndDependencies',
    Healthcare: 'treatmentInteractionsAndResponses',
  },
  applications: {
    Materials: 'applicationsAndUsage',
    Engineering: 'applicationsAndUsage',
    Programming: 'applicationsAndUsage',
    Healthcare: 'applicationsAndIndications',
  },
  requirements: {
    Materials: 'requirementsAndEquipment',
    Engineering: 'requirementsAndEquipment',
    Programming: 'systemRequirements',
    Healthcare: 'requirementsAndMedicalEquipment',
  },
  measurements: {
    Materials: 'measurementsAndSpecifications',
    Engineering: 'measurementsAndSpecifications',
    Programming: 'parametersAndSpecifications',
    Healthcare: 'measurementsAndClinicalParameters',
  },
  testing: {
    Materials: 'testingAndVerification',
    Engineering: 'testingAndVerification',
    Programming: 'testingAndVerification',
    Healthcare: 'testingAndTreatmentEffectiveness',
  },
  precautions: {
    Materials: 'precautionsAndLimitations',
    Engineering: 'precautionsAndLimitations',
    Programming: 'precautionsSecurityAndLimitations',
    Healthcare: 'precautionsContraindicationsAndLimitations',
  },
  maintenanceOrRecovery: {
    Materials: 'storageAndPreservation',
    Engineering: 'maintenanceAndRepair',
    Programming: 'maintenanceAndUpdates',
    Healthcare: 'recoveryAndFollowUp',
  },
  marketValue: {
    Materials: 'marketValue',
    Engineering: 'marketValue',
    Programming: 'marketValue',
    Healthcare: 'treatmentCostsAndAvailability',
  },
  location: {
    Materials: 'location',
    Engineering: 'location',
    Programming: 'location',
    Healthcare: 'location',
  },
  references: {
    Materials: 'referencesAndLastUpdated',
    Engineering: 'referencesAndLastUpdated',
    Programming: 'referencesAndLastUpdated',
    Healthcare: 'clinicalReferencesAndLastUpdated',
  },
  videoUrl: {
    Materials: 'practicalImplementationVideoUrl',
    Engineering: 'practicalImplementationVideoUrl',
    Programming: 'practicalImplementationVideoUrl',
    Healthcare: 'practicalImplementationVideoUrl',
  },
};

export function remapCategoryFields(
  fromCategory: QaCategory,
  toCategory: QaCategory,
  currentFields: Record<string, string>,
  sourceNumber: string
): Record<string, string> {
  const next = createEmptyCategoryFields(toCategory, sourceNumber) as unknown as Record<string, string>;
  next.sourceNumber = sourceNumber;

  for (const mapping of Object.values(QA_SEMANTIC_FIELD_GROUPS)) {
    const srcKey = mapping[fromCategory];
    const dstKey = mapping[toCategory];
    if (srcKey && dstKey && currentFields[srcKey]) {
      next[dstKey] = currentFields[srcKey];
    }
  }

  for (const def of QA_CATEGORY_FIELD_SPECS[toCategory]) {
    if (def.key === 'sourceNumber') continue;
    if (!next[def.key] && currentFields[def.key]) {
      next[def.key] = currentFields[def.key];
    }
  }

  return next;
}

export interface InternalPatentCandidate {
  title: string;
  description: string;
  patentOwnerName: string;
  patentOwnerUid?: string;
  patentOwnerUin?: string;
  patentNumberOrRef?: string;
  patentSummary?: string;
}

export interface LocalPatentScanResult {
  checkedAt: string;
  patentStatus: 'Existing Invention' | 'Potentially Original' | 'Requires Examination';
  isPatented: boolean;
  patentStatusLabel: string;
  patentOwnerName: string;
  patentOwnerUid?: string;
  patentOwnerUin?: string;
  patentNumberOrRef: string;
  patentSummary: string;
  originalityAssessment: string;
  similarInventions: Array<{
    title: string;
    referenceNumber: string;
    ownerOrAssignee: string;
    sourceName: string;
    comparisonNote: string;
  }>;
  supportingReferences: Array<{ title: string; source: string; url?: string }>;
  royaltySharePct: number;
  patentSource: 'creator_claimed' | 'unpatented';
}

const LOCAL_PATENT_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
  'will', 'your', 'into', 'using', 'based', 'system', 'device', 'unit',
  'product', 'service', 'method', 'tool', 'model', 'kit', 'pack', 'new',
  'smart', 'pro', 'high', 'low', 'mini', 'auto', 'powered',
]);

function tokenizeUnicodePatentText(text: string): Set<string> {
  const words = (text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !LOCAL_PATENT_STOP_WORDS.has(w));
  return new Set(words);
}

/**
 * Automated, Unicode-safe internal Akrmna patent scan.
 * Akrmna patents are NON-EXCLUSIVE profit-share records (20% of net profit) — never exclusive rights.
 */
export function runLocalInternalPatentScan(params: {
  title: string;
  summary: string;
  authorName?: string;
  platformPatents: InternalPatentCandidate[];
  mode?: 'qa' | 'marketplace';
}): LocalPatentScanResult {
  const title = (params.title || '').trim();
  const summary = (params.summary || title).trim();
  const qTokens = tokenizeUnicodePatentText(`${title} ${summary}`);
  const titleTokens = tokenizeUnicodePatentText(title);

  const matches = params.platformPatents
    .map((p) => {
      const pTokens = tokenizeUnicodePatentText(`${p.title} ${p.description} ${p.patentSummary || ''}`);
      const pTitleTokens = tokenizeUnicodePatentText(p.title);
      let sharedAll = 0;
      let sharedTitle = 0;
      for (const tok of qTokens) if (pTokens.has(tok)) sharedAll += 1;
      for (const tok of titleTokens) if (pTitleTokens.has(tok)) sharedTitle += 1;
      const denom = Math.max(1, Math.min(qTokens.size || 1, pTokens.size || 1));
      const titleDenom = Math.max(1, Math.min(titleTokens.size || 1, pTitleTokens.size || 1));
      const score = (sharedAll / denom) * 0.55 + (sharedTitle / titleDenom) * 0.45;
      return { patent: p, sharedAll, sharedTitle, score };
    })
    .filter((m) => m.sharedTitle >= 2 || (m.sharedAll >= 3 && m.score >= 0.42))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const matchThreshold = params.mode === 'marketplace' ? 0.52 : 0.58;
  const top = matches[0];
  const isPatented = Boolean(top && top.score >= matchThreshold);
  const patentStatus: LocalPatentScanResult['patentStatus'] = isPatented
    ? 'Existing Invention'
    : matches.length > 0
      ? 'Requires Examination'
      : 'Potentially Original';

  const scannedCount = params.platformPatents.length;
  const originalityAssessment = isPatented
    ? `Matched internal Akrmna record "${top.patent.title}" (${top.patent.patentNumberOrRef || 'AKRMNA-REF'}) owned by ${top.patent.patentOwnerName}. Non-exclusive profit-share only: anyone may still build or sell it, and 20% of net profit goes to the registered patent owner.`
    : matches.length > 0
      ? `Found ${matches.length} partially similar internal record(s) across ${scannedCount} scanned inside Akrmna. Patents are non-exclusive 20% profit-share records only; reviewer confirmation is recommended.`
      : `Automated internal Akrmna scan checked ${scannedCount} record(s). No matching patent found — you may register this as a non-exclusive 20% profit-share record (not exclusive; others can still build or use it).`;

  return {
    checkedAt: new Date().toISOString(),
    patentStatus,
    isPatented,
    patentStatusLabel: isPatented
      ? 'Non-Exclusive Profit-Share Match (20% of Net Profit)'
      : patentStatus === 'Requires Examination'
        ? 'Requires Review — Non-Exclusive Profit-Share Check'
        : 'Clear Inside Akrmna — Eligible for Non-Exclusive 20% Profit-Share',
    patentOwnerName: isPatented
      ? (top.patent.patentOwnerName || 'Akrmna Patent Owner')
      : (params.authorName || 'Unpatented Inside Akrmna'),
    patentOwnerUid: isPatented ? top.patent.patentOwnerUid : undefined,
    patentOwnerUin: isPatented ? top.patent.patentOwnerUin : undefined,
    patentNumberOrRef: isPatented ? (top.patent.patentNumberOrRef || 'AKRMNA-PAT-MATCH') : 'AKRMNA-CLEAR',
    patentSummary: originalityAssessment,
    originalityAssessment,
    similarInventions: matches.map((m) => ({
      title: m.patent.title,
      referenceNumber: m.patent.patentNumberOrRef || 'AKRMNA-INTERNAL',
      ownerOrAssignee: m.patent.patentOwnerName || 'Akrmna Creator',
      sourceName: 'Internal Akrmna Patent Registry',
      comparisonNote: `Internal similarity (${Math.round(m.score * 100)}% overlap): ${(m.patent.description || '').slice(0, 180)}`,
    })),
    supportingReferences: [
      {
        title: `Automated Internal Akrmna Registry Scan (${scannedCount} record(s))`,
        source: 'Internal Akrmna Patent Registry',
      },
    ],
    royaltySharePct: isPatented ? 20 : 0,
    patentSource: isPatented ? 'creator_claimed' : 'unpatented',
  };
}

export function parseNumericMarketValue(raw: string): number | undefined {
  const match = raw.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
  if (!match) return undefined;
  const val = Number(match[1]);
  return Number.isFinite(val) ? val : undefined;
}

/**
 * Computes Student Completion Karam Fee proportional to researcher's Added Value Score (1..10).
 * Students pay this exact Karam amount to the Researcher when completing a verified study.
 */
export function calculateStudentCompletionKaram(addedValueScore: number): number {
  const clamped = Math.max(1, Math.min(10, Math.round(addedValueScore)));
  // Scale: Score 1 => 2 K, Score 5 => 6 K, Score 8 => 10 K, Score 10 => 14 K
  if (clamped <= 4) return clamped + 1;
  if (clamped <= 7) return clamped + 1;
  return clamped + 2;
}

export interface QaCalculatedMetrics {
  registeredCount: number;
  successfulCount: number;
  failedCount: number;
  inconclusiveCount: number;
  incompleteCount: number;
  withdrawnCount: number;
  nonEvaluatedTotal: number;
  evaluatedCount: number;
  dataState: 'Not Tested' | 'Insufficient Data' | 'Evaluated';
  successRatePct: number | null;
  failureRatePct: number | null;
  completionRatePct: number | null;
  successDisplay: string;
  failureDisplay: string;
  completionDisplay: string;
  reconciliationWarning?: string;
}

/**
 * Exact Quality Assurance statistical engine:
 * - Evaluated Subjects = Successful + Failed
 * - Success Rate (%) = (Successful / Evaluated) * 100
 * - Failure Rate (%) = (Failed / Evaluated) * 100
 * - Completion Rate (%) = (Evaluated / Registered) * 100
 * - Never displays "0%" when unavailable; displays "Not Tested" or "Insufficient Data".
 */
export function calculateQaMetrics(params: {
  registeredCount: number;
  successfulCount: number;
  failedCount: number;
  inconclusiveCount?: number;
  incompleteCount?: number;
  withdrawnCount?: number;
}): QaCalculatedMetrics {
  const registeredCount = Math.max(0, Math.round(params.registeredCount || 0));
  const successfulCount = Math.max(0, Math.round(params.successfulCount || 0));
  const failedCount = Math.max(0, Math.round(params.failedCount || 0));
  const inconclusiveCount = Math.max(0, Math.round(params.inconclusiveCount || 0));
  const incompleteCount = Math.max(0, Math.round(params.incompleteCount || 0));
  const withdrawnCount = Math.max(0, Math.round(params.withdrawnCount || 0));

  const nonEvaluatedTotal = inconclusiveCount + incompleteCount + withdrawnCount;
  const evaluatedCount = successfulCount + failedCount;
  const accountedTotal = evaluatedCount + nonEvaluatedTotal;

  let reconciliationWarning: string | undefined;
  if (registeredCount > 0 && accountedTotal > registeredCount) {
    reconciliationWarning = `Recorded outcomes (${accountedTotal}) exceed Registered Subjects (${registeredCount}). Check pre-registration log.`;
  }

  if (registeredCount === 0 && evaluatedCount === 0 && nonEvaluatedTotal === 0) {
    return {
      registeredCount,
      successfulCount,
      failedCount,
      inconclusiveCount,
      incompleteCount,
      withdrawnCount,
      nonEvaluatedTotal,
      evaluatedCount,
      dataState: 'Not Tested',
      successRatePct: null,
      failureRatePct: null,
      completionRatePct: null,
      successDisplay: 'Not Tested',
      failureDisplay: 'Not Tested',
      completionDisplay: 'Not Tested',
      reconciliationWarning,
    };
  }

  if (evaluatedCount === 0) {
    return {
      registeredCount,
      successfulCount,
      failedCount,
      inconclusiveCount,
      incompleteCount,
      withdrawnCount,
      nonEvaluatedTotal,
      evaluatedCount,
      dataState: 'Insufficient Data',
      successRatePct: null,
      failureRatePct: null,
      completionRatePct: registeredCount > 0 ? 0 : null,
      successDisplay: 'Insufficient Data',
      failureDisplay: 'Insufficient Data',
      completionDisplay: registeredCount > 0 ? `0 / ${registeredCount} (Insufficient Data)` : 'Insufficient Data',
      reconciliationWarning,
    };
  }

  const successRatePct = Number(((successfulCount / evaluatedCount) * 100).toFixed(2));
  const failureRatePct = Number(((failedCount / evaluatedCount) * 100).toFixed(2));
  const completionRatePct =
    registeredCount > 0 ? Number(((evaluatedCount / registeredCount) * 100).toFixed(2)) : null;

  return {
    registeredCount,
    successfulCount,
    failedCount,
    inconclusiveCount,
    incompleteCount,
    withdrawnCount,
    nonEvaluatedTotal,
    evaluatedCount,
    dataState: 'Evaluated',
    successRatePct,
    failureRatePct,
    completionRatePct,
    successDisplay: `${successfulCount} / ${evaluatedCount} (${successRatePct.toFixed(2)}%)`,
    failureDisplay: `${failedCount} / ${evaluatedCount} (${failureRatePct.toFixed(2)}%)`,
    completionDisplay:
      completionRatePct !== null
        ? `${evaluatedCount} / ${registeredCount} (${completionRatePct.toFixed(2)}%)`
        : `${evaluatedCount} evaluated (Pre-reg count missing)`,
    reconciliationWarning,
  };
}

export interface QaEntrySummary {
  projectCount: number;
  publishedProjectCount: number;
  testingStatus: QaTestingStatus;
  latestExamPeriod: string;
  metrics: QaCalculatedMetrics;
}

export function aggregateEntryQaSummary(
  entryId: string,
  projects: QaTestingProject[],
  results: QaTestResult[],
  subjects: QaTestSubject[]
): QaEntrySummary {
  const entryProjects = projects.filter((p) => p.entryId === entryId);
  const entryResults = results.filter((r) => r.entryId === entryId);
  const entrySubjects = subjects.filter((s) => s.entryId === entryId);

  if (entryProjects.length === 0 && entryResults.length === 0 && entrySubjects.length === 0) {
    return {
      projectCount: 0,
      publishedProjectCount: 0,
      testingStatus: 'NotTested',
      latestExamPeriod: 'Not Tested',
      metrics: calculateQaMetrics({ registeredCount: 0, successfulCount: 0, failedCount: 0 }),
    };
  }

  let registeredCount = 0;
  let successfulCount = 0;
  let failedCount = 0;
  let inconclusiveCount = 0;
  let incompleteCount = 0;
  let withdrawnCount = 0;

  if (entryResults.length > 0) {
    for (const r of entryResults) {
      registeredCount += r.registeredCount || 0;
      successfulCount += r.successfulCount || 0;
      failedCount += r.failedCount || 0;
      inconclusiveCount += r.inconclusiveCount || 0;
      incompleteCount += r.incompleteCount || 0;
      withdrawnCount += r.withdrawnCount || 0;
    }
  }

  // Reconcile if individual pre-registered subjects exceed summary or no summary saved yet
  if (entrySubjects.length > 0 && entryResults.length === 0) {
    registeredCount = entrySubjects.length;
    successfulCount = entrySubjects.filter((s) => s.status === 'Successful').length;
    failedCount = entrySubjects.filter((s) => s.status === 'Failed').length;
    inconclusiveCount = entrySubjects.filter((s) => s.status === 'Inconclusive').length;
    incompleteCount = entrySubjects.filter((s) => s.status === 'Incomplete').length;
    withdrawnCount = entrySubjects.filter((s) => s.status === 'Withdrawn').length;
  }

  const metrics = calculateQaMetrics({
    registeredCount,
    successfulCount,
    failedCount,
    inconclusiveCount,
    incompleteCount,
    withdrawnCount,
  });

  const sortedProjects = [...entryProjects].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  const hasCompleted = entryProjects.some((p) => p.testingStatus === 'Completed');
  const hasInProgress = entryProjects.some((p) => p.testingStatus === 'InProgress');
  const testingStatus: QaTestingStatus =
    metrics.evaluatedCount > 0 && hasCompleted
      ? 'Completed'
      : hasInProgress
        ? 'InProgress'
        : metrics.registeredCount > 0
          ? 'InsufficientData'
          : 'NotTested';

  return {
    projectCount: entryProjects.length,
    publishedProjectCount: entryProjects.filter((p) => p.isPublished).length,
    testingStatus,
    latestExamPeriod: sortedProjects[0]?.examinationPeriod || 'Scheduled',
    metrics,
  };
}

export interface QaDashboardStats {
  totalResearchEntries: number;
  entriesByCategory: Record<QaCategory, number>;
  testedEntriesCount: number;
  untestedEntriesCount: number;
  totalTestingProjects: number;
  totalRegisteredSubjects: number;
  totalEvaluatedSubjects: number;
  totalSuccessfulOutcomes: number;
  totalFailedOutcomes: number;
  totalInconclusiveIncompleteWithdrawn: number;
  studyLevelSuccessPct: number | null;
  studyLevelFailurePct: number | null;
  totalSubmittedTestimonies: number;
  entriesPendingReview: number;
  recentlyUpdatedCount: number;
}

export function computeDashboardMetrics(params: {
  entries: QaResearchEntry[];
  projects: QaTestingProject[];
  results: QaTestResult[];
  subjects: QaTestSubject[];
  testimonies: QaTestimony[];
}): QaDashboardStats {
  const { entries, projects, results, subjects, testimonies } = params;
  const entriesByCategory: Record<QaCategory, number> = {
    Materials: 0,
    Engineering: 0,
    Programming: 0,
    Healthcare: 0,
  };

  let testedEntriesCount = 0;
  let untestedEntriesCount = 0;
  let totalRegisteredSubjects = 0;
  let totalEvaluatedSubjects = 0;
  let totalSuccessfulOutcomes = 0;
  let totalFailedOutcomes = 0;
  let totalInconclusiveIncompleteWithdrawn = 0;

  const thirtyDaysAgo = Date.now() - 30 * 86400 * 1000;
  let recentlyUpdatedCount = 0;

  for (const e of entries) {
    entriesByCategory[e.category] = (entriesByCategory[e.category] || 0) + 1;
    const summary = aggregateEntryQaSummary(e.id, projects, results, subjects);
    if (summary.metrics.evaluatedCount > 0 || summary.metrics.registeredCount > 0) {
      testedEntriesCount += 1;
    } else {
      untestedEntriesCount += 1;
    }
    totalRegisteredSubjects += summary.metrics.registeredCount;
    totalEvaluatedSubjects += summary.metrics.evaluatedCount;
    totalSuccessfulOutcomes += summary.metrics.successfulCount;
    totalFailedOutcomes += summary.metrics.failedCount;
    totalInconclusiveIncompleteWithdrawn += summary.metrics.nonEvaluatedTotal;

    if (new Date(e.lastUpdated).getTime() >= thirtyDaysAgo) {
      recentlyUpdatedCount += 1;
    }
  }

  const studyLevelSuccessPct =
    totalEvaluatedSubjects > 0
      ? Number(((totalSuccessfulOutcomes / totalEvaluatedSubjects) * 100).toFixed(2))
      : null;
  const studyLevelFailurePct =
    totalEvaluatedSubjects > 0
      ? Number(((totalFailedOutcomes / totalEvaluatedSubjects) * 100).toFixed(2))
      : null;

  return {
    totalResearchEntries: entries.length,
    entriesByCategory,
    testedEntriesCount,
    untestedEntriesCount,
    totalTestingProjects: projects.length,
    totalRegisteredSubjects,
    totalEvaluatedSubjects,
    totalSuccessfulOutcomes,
    totalFailedOutcomes,
    totalInconclusiveIncompleteWithdrawn,
    studyLevelSuccessPct,
    studyLevelFailurePct,
    totalSubmittedTestimonies: testimonies.length,
    entriesPendingReview: entries.filter((e) => e.workflowStatus === 'SubmittedForReview' || e.workflowStatus === 'ChangesRequested').length,
    recentlyUpdatedCount,
  };
}

// ---------------------------------------------------------------------------
// 16. Student Research Funding & 7-Criterion Karam Value Evaluation
// ---------------------------------------------------------------------------

export interface QaCriterionMeta {
  key: QaKaramCriterionKey;
  label: string;
  purpose: string;
}

export const QA_KARAM_CRITERIA_DEFS: QaCriterionMeta[] = [
  { key: 'accuracy', label: 'Accuracy', purpose: 'Scientific reliability of added information' },
  { key: 'originality', label: 'Originality', purpose: 'New knowledge contributed' },
  { key: 'completeness', label: 'Completeness', purpose: 'Missing information successfully provided' },
  { key: 'practicalValue', label: 'Practical Value', purpose: 'Usefulness for hands-on applications' },
  { key: 'verification', label: 'Verification', purpose: 'Supporting references and testing evidence' },
  { key: 'improvement', label: 'Improvement', purpose: 'Measurable advancement of the existing research' },
  { key: 'qualityAssurance', label: 'Quality Assurance', purpose: 'Compliance with established research standards' },
];

export const DEFAULT_QA_KARAM_CONFIG: QaKaramEvaluationConfig = {
  id: 'qa_karam_rules',
  weights: {
    accuracy: 20,
    originality: 15,
    completeness: 15,
    practicalValue: 15,
    verification: 15,
    improvement: 10,
    qualityAssurance: 10,
  },
  maxRewardKaram: 150,
  minRewardKaram: 5,
  minWeightedScoreToApprove: 5.0,
  practicalCompetencyBonusKaram: 20,
  updatedByUid: 'system',
  updatedByName: 'Akrmna Administrator Policy',
  updatedAt: '2026-04-01T00:00:00Z',
};

/**
 * Evaluates a student's contribution strictly from the 7 admin-weighted quality criteria
 * (never from word/character length).
 */
export function calculateContributionKaram(
  scores: QaKaramEvaluationScores,
  config: QaKaramEvaluationConfig = DEFAULT_QA_KARAM_CONFIG,
  practicalPassed = false
): { weightedScore: number; eligible: boolean; rewardKaram: number } {
  let weightSum = 0;
  let weightedTotal = 0;
  for (const def of QA_KARAM_CRITERIA_DEFS) {
    const w = Math.max(0, Number(config.weights[def.key] || 0));
    const s = Math.max(0, Math.min(10, Number(scores[def.key] || 0)));
    weightSum += w;
    weightedTotal += s * w;
  }
  const weightedScore = weightSum > 0 ? Number((weightedTotal / weightSum).toFixed(2)) : 0;
  const eligible = weightedScore >= config.minWeightedScoreToApprove;
  if (!eligible) {
    return { weightedScore, eligible: false, rewardKaram: 0 };
  }
  const ratio = weightedScore / 10;
  const baseRange = Math.max(0, config.maxRewardKaram - config.minRewardKaram);
  const rawReward = config.minRewardKaram + baseRange * ratio + (practicalPassed ? config.practicalCompetencyBonusKaram : 0);
  const rewardKaram = Number(Math.min(config.maxRewardKaram + config.practicalCompetencyBonusKaram, rawReward).toFixed(2));
  return { weightedScore, eligible: true, rewardKaram };
}

/**
 * Inspects standardized category fields to measure research completeness so students
 * can filter for incomplete research entries that need contributions.
 */
export function calculateEntryCompleteness(entry: QaResearchEntry): {
  filledCount: number;
  totalCount: number;
  completenessPct: number;
  missingFieldLabels: string[];
  isIncomplete: boolean;
} {
  const specs = QA_CATEGORY_FIELD_SPECS[entry.category];
  const fMap = entry.fields as unknown as Record<string, string>;
  const missingFieldLabels: string[] = [];
  let filledCount = 0;
  for (const spec of specs) {
    const val = String(fMap[spec.key] || '').trim();
    if (val.length >= 3) {
      filledCount += 1;
    } else {
      missingFieldLabels.push(`${spec.no}. ${spec.label}`);
    }
  }
  const totalCount = specs.length;
  const completenessPct = totalCount > 0 ? Math.round((filledCount / totalCount) * 100) : 100;
  return {
    filledCount,
    totalCount,
    completenessPct,
    missingFieldLabels,
    isIncomplete: missingFieldLabels.length > 0,
  };
}

// ---------------------------------------------------------------------------
// 17. 20% Innovation Revenue Calculation & Co-Inventor Splitting
// ---------------------------------------------------------------------------

export function computeTwentyPercentInnovationShare(params: {
  eligibleRevenueKaram: number;
  karamToUsd: number;
  coInventors: QaCoInventor[];
}): {
  totalInventor20PctKaram: number;
  totalInventor20PctUsd: number;
  eligibleRevenueUsd: number;
  splits: QaRoyaltySplitLine[];
} {
  const safeRevKaram = Math.max(0, Number(params.eligibleRevenueKaram || 0));
  const rate = Math.max(0.01, Number(params.karamToUsd || 1));
  const eligibleRevenueUsd = Number((safeRevKaram * rate).toFixed(2));
  const totalInventor20PctKaram = Number((safeRevKaram * 0.2).toFixed(2));
  const totalInventor20PctUsd = Number((eligibleRevenueUsd * 0.2).toFixed(2));

  const validInventors =
    params.coInventors.length > 0
      ? params.coInventors
      : [{ uin: 'UIN-1', name: 'Primary Inventor', sharePct: 100 }];
  const shareTotal = validInventors.reduce((acc, c) => acc + Math.max(0, Number(c.sharePct || 0)), 0) || 100;

  const splits: QaRoyaltySplitLine[] = validInventors.map((inv) => {
    const normalizedPct = Number(((Math.max(0, Number(inv.sharePct || 0)) / shareTotal) * 100).toFixed(2));
    return {
      uid: inv.uid,
      uin: inv.uin,
      name: inv.name,
      sharePct: normalizedPct,
      amountKaram: Number(((totalInventor20PctKaram * normalizedPct) / 100).toFixed(2)),
      amountUsd: Number(((totalInventor20PctUsd * normalizedPct) / 100).toFixed(2)),
    };
  });

  return {
    totalInventor20PctKaram,
    totalInventor20PctUsd,
    eligibleRevenueUsd,
    splits,
  };
}

// ---------------------------------------------------------------------------
// 18. Student Certification System Metadata
// ---------------------------------------------------------------------------

export const QA_CERTIFICATE_CATEGORIES: Array<{
  category: QaCertificateCategory;
  requirementSummary: string;
  distinctionType: 'Research Completion' | 'Practical Competency' | 'Original Innovation';
  isHealthcare?: boolean;
}> = [
  {
    category: 'Materials Research Certificate',
    requirementSummary: 'Successfully complete verified materials research.',
    distinctionType: 'Research Completion',
  },
  {
    category: 'Engineering Research Certificate',
    requirementSummary: 'Successfully complete verified engineering research.',
    distinctionType: 'Research Completion',
  },
  {
    category: 'Programming Research Certificate',
    requirementSummary: 'Successfully complete verified programming research.',
    distinctionType: 'Research Completion',
  },
  {
    category: 'Healthcare Research Certificate',
    requirementSummary: 'Successfully complete verified healthcare research (does NOT authorize medical diagnosis, prescribing, or regulated practice).',
    distinctionType: 'Research Completion',
    isHealthcare: true,
  },
  {
    category: 'Practical Implementation Certificate',
    requirementSummary: 'Demonstrate evaluated practical competency under QA assessment.',
    distinctionType: 'Practical Competency',
  },
  {
    category: 'Research Innovation Certificate',
    requirementSummary: 'Receive recognition for an evaluated original research contribution or invention.',
    distinctionType: 'Original Innovation',
  },
];

export function mapCategoryToResearchCertificate(cat: QaCategory): QaCertificateCategory {
  if (cat === 'Materials') return 'Materials Research Certificate';
  if (cat === 'Engineering') return 'Engineering Research Certificate';
  if (cat === 'Programming') return 'Programming Research Certificate';
  return 'Healthcare Research Certificate';
}

export function generateQaCertificateNumber(certCategory: QaCertificateCategory): string {
  const code =
    certCategory.startsWith('Materials')
      ? 'MAT'
      : certCategory.startsWith('Engineering')
        ? 'ENG'
        : certCategory.startsWith('Programming')
          ? 'PRG'
          : certCategory.startsWith('Healthcare')
            ? 'HLT'
            : certCategory.startsWith('Practical')
              ? 'PRC'
              : 'INV';
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `AKR-CERT-${new Date().getFullYear()}-${code}-${rand}`;
}

// ---------------------------------------------------------------------------
// 21 & 22. Test Subject Applications Dashboard & Participation Reward Rules
// ---------------------------------------------------------------------------

export interface QaApplicationDashboardStats {
  totalApplications: number;
  pendingApplications: number;
  approvedApplications: number;
  rejectedApplications: number;
  withdrawnApplications: number;
  registeredTestSubjects: number;
  completedTests: number;
  totalAgreedKaram: number;
  totalAwardedKaram: number;
}

export function computeApplicationDashboardStats(params: {
  applications: QaSubjectApplication[];
  subjects: QaTestSubject[];
}): QaApplicationDashboardStats {
  const { applications, subjects } = params;
  const totalApplications = applications.length;
  const pendingApplications = applications.filter((a) => a.status === 'Pending').length;
  const approvedApplications = applications.filter((a) => a.status === 'Approved').length;
  const rejectedApplications = applications.filter((a) => a.status === 'Rejected').length;
  const withdrawnApplications = applications.filter((a) => a.status === 'Withdrawn').length;
  const registeredTestSubjects = subjects.length;
  const completedTests = subjects.filter(
    (s) => s.status === 'Successful' || s.status === 'Failed' || s.status === 'Inconclusive'
  ).length;
  const totalAgreedKaram = Number(
    applications
      .filter((a) => a.status === 'Approved' || a.awardedKaram > 0)
      .reduce((acc, a) => acc + Math.max(0, Number(a.agreedRewardKaram || 0)), 0)
      .toFixed(2)
  );
  const totalAwardedKaram = Number(
    applications
      .reduce((acc, a) => acc + Math.max(0, Number(a.awardedKaram || 0)), 0)
      .toFixed(2)
  );

  return {
    totalApplications,
    pendingApplications,
    approvedApplications,
    rejectedApplications,
    withdrawnApplications,
    registeredTestSubjects,
    completedTests,
    totalAgreedKaram,
    totalAwardedKaram,
  };
}

/**
 * Evaluates test subject participation Karam strictly from verified participation
 * and pre-agreed terms — never from whether the research succeeded or testimony was positive.
 */
export function calculateSubjectParticipationReward(params: {
  outcome: QaSubjectOutcome;
  agreedRewardKaram: number;
  partialRewardPct?: number;
  withdrawalRewardPct?: number;
  participationRequirementsFulfilled?: boolean;
}): {
  awardedKaram: number;
  rewardStatus: NonNullable<QaTestSubject['rewardStatus']>;
  ruleApplied: QaSubjectRewardRuleApplied;
  explanation: string;
} {
  const agreed = Math.max(0, Number(params.agreedRewardKaram || 0));
  const partialPct = Math.max(0, Math.min(100, Number(params.partialRewardPct ?? 50)));
  const withdrawalPct = Math.max(0, Math.min(100, Number(params.withdrawalRewardPct ?? 0)));

  switch (params.outcome) {
    case 'Registered':
      return {
        awardedKaram: 0,
        rewardStatus: 'Eligible',
        ruleApplied: 'ApplicationApproved',
        explanation: `Application approved — ${agreed} K reward eligibility established prior to testing.`,
      };
    case 'Successful':
      return {
        awardedKaram: Number(agreed.toFixed(2)),
        rewardStatus: 'FullReward',
        ruleApplied: 'SuccessfulTest',
        explanation: `Full participation reward (${agreed} K) earned for verified completed examination.`,
      };
    case 'Failed':
      return {
        awardedKaram: Number(agreed.toFixed(2)),
        rewardStatus: 'FullReward',
        ruleApplied: 'FailedTest',
        explanation: `Full participation reward (${agreed} K) earned regardless of test failure.`,
      };
    case 'Inconclusive':
      if (params.participationRequirementsFulfilled !== false) {
        return {
          awardedKaram: Number(agreed.toFixed(2)),
          rewardStatus: 'FullReward',
          ruleApplied: 'InconclusiveFulfilled',
          explanation: `Full participation reward (${agreed} K) earned: participation requirements were fulfilled despite inconclusive outcome.`,
        };
      }
      return {
        awardedKaram: 0,
        rewardStatus: 'NoReward',
        ruleApplied: 'InconclusiveUnfulfilled',
        explanation: 'No participation reward: inconclusive run did not meet participation requirements.',
      };
    case 'Incomplete': {
      const partialAmt = Number(((agreed * partialPct) / 100).toFixed(2));
      return {
        awardedKaram: partialAmt,
        rewardStatus: partialAmt > 0 ? 'PartialReward' : 'NoReward',
        ruleApplied: 'PartialParticipation',
        explanation: `Partial participation (${partialPct}% of ${agreed} K = ${partialAmt} K) applied per predefined terms.`,
      };
    }
    case 'Withdrawn': {
      const wdAmt = Number(((agreed * withdrawalPct) / 100).toFixed(2));
      return {
        awardedKaram: wdAmt,
        rewardStatus: wdAmt > 0 ? 'WithdrawalAdjusted' : 'NoReward',
        ruleApplied: 'WithdrawalTerms',
        explanation: `Withdrawal terms (${withdrawalPct}% of ${agreed} K = ${wdAmt} K) applied transparently.`,
      };
    }
  }
}

export function generateSubjectApplicationCode(): string {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `APP-${new Date().getFullYear()}-${rand}`;
}

export function generateUniqueSubjectCode(category: string, existingCodes: string[]): string {
  const prefix =
    category === 'Materials'
      ? 'SUBJ-MAT'
      : category === 'Engineering'
        ? 'SUBJ-ENG'
        : category === 'Programming'
          ? 'SUBJ-PRG'
          : 'SUBJ-HLT';
  const taken = new Set(existingCodes.map((c) => c.toUpperCase()));
  for (let i = 100; i < 999; i += 1) {
    const candidate = `${prefix}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${prefix}-${Date.now().toString().slice(-4)}`;
}

