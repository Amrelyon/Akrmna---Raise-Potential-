import type {
  QaCategory,
  QaCategoryFieldsUnion,
  QaEngineeringFields,
  QaHealthcareFields,
  QaMaterialsFields,
  QaProgrammingFields,
  QaResearchEntry,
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
