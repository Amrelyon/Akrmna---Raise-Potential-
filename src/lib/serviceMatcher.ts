import { APPRECIATION_SCALE, AVAILABILITY_SCALE, ECONOMIC_CATEGORIES_22 } from '../data/seedData';
import type {
  AkrmnaUser,
  AreaScope,
  Association,
  ConfirmationTargetType,
  DoctorProfile,
  GroupRoom,
  MapPin,
  MarketplaceListing,
  PeaceCandidate,
  PeaceForceTask,
  PeaceLevel,
  RecognitionRecord,
} from '../types/akrmna';

export interface ThreeWordParseResult {
  words: string[];
  normalized: string;
  scopeWord: AreaScope | null;
  industryWord: string | null;
  actionWord: string | null;
  isValid: boolean;
  hasValidScope: boolean;
  hasValidIndustry: boolean;
}

export const VALID_SCOPE_WORDS: AreaScope[] = ['Global', 'Country', 'City', 'District', 'House'];

export const ONE_WORD_INDUSTRIES: string[] = ECONOMIC_CATEGORIES_22.map((c) => c.name);

export function normalizeScopeWord(word?: string): AreaScope | null {
  if (!word) return null;
  const low = word.trim().toLowerCase();
  const match = VALID_SCOPE_WORDS.find((s) => s.toLowerCase() === low);
  if (match) return match;
  if (low === 'world' || low === 'international') return 'Global';
  if (low === 'national' || low === 'nation') return 'Country';
  if (low === 'home' || low === 'family' || low === 'household') return 'House';
  return null;
}

export function normalizeIndustryWord(word?: string): string | null {
  if (!word) return null;
  const low = word.trim().toLowerCase();
  const exact = ONE_WORD_INDUSTRIES.find((ind) => ind.toLowerCase() === low);
  if (exact) return exact;
  // Same-meaning fallback mapping for common industry synonyms
  const aliasMap: Record<string, string> = {
    food: 'Agriculture',
    farming: 'Agriculture',
    medical: 'Health',
    medicine: 'Health',
    healthcare: 'Health',
    clinic: 'Health',
    training: 'Education',
    school: 'Education',
    ai: 'Technology',
    tech: 'Technology',
    software: 'Technology',
    communication: 'Media',
    news: 'Media',
    industry: 'Manufacturing',
    factory: 'Manufacturing',
    logistics: 'Transportation',
    delivery: 'Transportation',
    utilities: 'Energy',
    power: 'Energy',
    solar: 'Energy',
    electricity: 'Energy',
    investment: 'Business',
    debt: 'Finance',
    banking: 'Finance',
    savings: 'Wealth',
    recreation: 'Entertainment',
    social: 'Charity',
    emergency: 'Safety',
    governance: 'Government',
    research: 'Science',
    sustainability: 'Environment',
    legal: 'Justice',
    law: 'Justice',
    spiritual: 'Religion',
    faith: 'Religion',
    family: 'Personal',
    care: 'Personal',
  };
  return aliasMap[low] || null;
}

export function parseThreeWords(raw: string): ThreeWordParseResult {
  const words = raw
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const scopeWord = normalizeScopeWord(words[0]);
  const industryWord = normalizeIndustryWord(words[1]);
  const actionWord = words[2] ? words[2].trim() : null;
  return {
    words,
    normalized: words.join(' '),
    scopeWord,
    industryWord,
    actionWord,
    isValid: words.length === 3,
    hasValidScope: Boolean(scopeWord),
    hasValidIndustry: Boolean(industryWord),
  };
}

// Curated semantic groups of words sharing the same meaning across the 22 one-word industries & actions
const MEANING_CLUSTERS: string[][] = [
  ['housing', 'house', 'home', 'apartment', 'rent', 'shelter', 'building', 'property', 'residence'],
  ['agriculture', 'food', 'meal', 'meals', 'cook', 'cooking', 'culinary', 'chef', 'kitchen', 'bake', 'bakery', 'nutrition', 'farm', 'farming', 'crop', 'crops', 'harvest', 'produce', 'groceries', 'irrigation'],
  ['beverages', 'beverage', 'drink', 'drinks', 'water', 'milk', 'coffee', 'tea', 'juice'],
  ['health', 'heart', 'cardiac', 'cardiology', 'cardiovascular', 'doctor', 'physician', 'medic', 'medical', 'medicine', 'clinical', 'clinic', 'hospital', 'healthcare', 'telehealth', 'checkup', 'diagnosis', 'treatment', 'therapy', 'nurse', 'nursing', 'preventive', 'wellness', 'screening'],
  ['education', 'teach', 'teaching', 'teacher', 'tutor', 'tutoring', 'educate', 'trainer', 'training', 'mentor', 'mentoring', 'coach', 'coaching', 'instructor', 'lesson', 'course', 'academy', 'study', 'learning'],
  ['technology', 'tech', 'robot', 'robotics', 'humanoid', 'autonomous', 'automation', 'software', 'code', 'coding', 'programming', 'programmer', 'developer', 'app', 'web', 'digital', 'ai', 'intelligence', 'algorithm', 'cloud', 'server', 'firmware', 'embedded', 'telemetry', 'sensor', 'sensors', 'controller', 'hardware'],
  ['media', 'news', 'journalism', 'report', 'reporting', 'broadcast', 'video', 'photography', 'communication', 'translate', 'translation'],
  ['manufacturing', 'engineer', 'engineering', 'mechanical', 'fabrication', 'machining', 'industrial', 'industry', 'build', 'builder', 'construction', 'architecture', 'architect', 'design', 'blueprint', 'chassis', 'repair', 'fix', 'maintenance'],
  ['transportation', 'deliver', 'delivery', 'courier', 'logistics', 'transport', 'shipping', 'freight', 'dispatch', 'relay', 'express', 'carrier', 'driver', 'hauling', 'commute'],
  ['energy', 'solar', 'photovoltaic', 'power', 'electricity', 'electrical', 'grid', 'microgrid', 'battery', 'utilities', 'utility', 'renewable', 'clean'],
  ['business', 'investment', 'invest', 'startup', 'enterprise', 'cooperative', 'trade', 'commerce', 'marketing', 'sales'],
  ['finance', 'financial', 'bank', 'banking', 'accounting', 'accountant', 'audit', 'bookkeeping', 'treasury', 'economy', 'economic', 'karam', 'currency', 'debt', 'installment'],
  ['wealth', 'savings', 'save', 'preservation', 'reserve', 'endowment', 'asset', 'assets'],
  ['entertainment', 'recreation', 'sport', 'sports', 'fitness', 'gym', 'game', 'games', 'art', 'music', 'show'],
  ['charity', 'social', 'volunteer', 'volunteering', 'aid', 'support', 'relief', 'outreach', 'donation', 'donate', 'community'],
  ['safety', 'emergency', 'urgent', 'rescue', 'ambulance', 'paramedic', 'firstaid', 'hazard', 'crisis', 'fire', 'security', 'guard', 'clearance'],
  ['government', 'governance', 'govern', 'civic', 'public', 'municipal', 'policy', 'administration', 'leadership'],
  ['science', 'research', 'lab', 'laboratory', 'experiment', 'discovery', 'study', 'scientific', 'analysis'],
  ['environment', 'sustainability', 'sustainable', 'recycling', 'recycle', 'green', 'climate', 'ecology', 'water', 'forest'],
  ['justice', 'legal', 'law', 'lawyer', 'attorney', 'counsel', 'court', 'notary', 'mediation', 'arbitration', 'compliance'],
  ['religion', 'faith', 'spiritual', 'quran', 'bible', 'hadeeth', 'prayer', 'religious', 'chaplain', 'sermon'],
  ['personal', 'family', 'household', 'domestic', 'childcare', 'babysitting', 'eldercare', 'caregiving', 'parenting', 'clean', 'cleaning', 'laundry', 'housekeeping', 'care', 'tailor', 'tailoring'],
];

const WORD_TO_CLUSTER = new Map<string, Set<string>>();
for (const cluster of MEANING_CLUSTERS) {
  for (const word of cluster) {
    const existing = WORD_TO_CLUSTER.get(word) || new Set<string>();
    for (const peer of cluster) {
      existing.add(peer);
    }
    WORD_TO_CLUSTER.set(word, existing);
  }
}

export function stemServiceWord(raw: string): string {
  const w = raw.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, '');
  if (w.length <= 4) return w;
  return (
    w.replace(
      /(ations|ation|ments|ment|ities|ity|ness|ship|logy|ical|ing|ers|ors|ies|ied|ed|es|er|or|al|ic|ly|s)$/i,
      ''
    ).trim() || w
  );
}

export interface MeaningExpansionResult {
  perWordVariants: string[][];
  expandedTerms: string[];
  synonymOnlyTerms: string[];
}

export function expandServiceWordsByMeaning(
  words: string[],
  extraSynonyms: string[] = []
): MeaningExpansionResult {
  const cleanedExtra = extraSynonyms
    .map((s) => s.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, ''))
    .filter((s) => s.length >= 2);

  const perWordVariants: string[][] = [];
  const allSet = new Set<string>();
  const rawLowerSet = new Set(
    words.map((w) => w.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, '')).filter(Boolean)
  );

  for (const rawWord of words) {
    const low = rawWord.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, '');
    if (!low) continue;
    const stem = stemServiceWord(low);
    const variants = new Set<string>([low]);
    if (stem.length >= 3) variants.add(stem);

    const directCluster = WORD_TO_CLUSTER.get(low);
    if (directCluster) {
      for (const peer of directCluster) variants.add(peer);
    }

    for (const [key, peers] of WORD_TO_CLUSTER.entries()) {
      if (
        stem.length >= 4 &&
        (key === stem || stemServiceWord(key) === stem || key.startsWith(stem) || stem.startsWith(key))
      ) {
        for (const peer of peers) variants.add(peer);
      }
    }

    for (const v of variants) allSet.add(v);
    perWordVariants.push(Array.from(variants));
  }

  for (const ex of cleanedExtra) {
    allSet.add(ex);
    const stem = stemServiceWord(ex);
    if (stem.length >= 3) allSet.add(stem);
    if (perWordVariants.length > 0) {
      perWordVariants.forEach((arr) => {
        if (!arr.includes(ex)) arr.push(ex);
      });
    }
  }

  const expandedTerms = Array.from(allSet);
  const synonymOnlyTerms = expandedTerms.filter((t) => !rawLowerSet.has(t));

  return {
    perWordVariants,
    expandedTerms,
    synonymOnlyTerms,
  };
}

export interface AvailabilityMatchResult {
  words: string[];
  isValidThreeWords: boolean;
  areaScope: AreaScope;
  industryWord: string | null;
  actionWord: string | null;
  houseCount: number;
  districtCount: number;
  cityCount: number;
  countryCount: number;
  globalCount: number;
  scopeCount: number;
  coverageDetail: string;
  activeDemandCount: number;
  matchedLabels: string[];
  matchedMeaningTerms: string[];
  computedScore: number;
  scaleLabel: string;
  allLevels: { value: number; label: string }[];
}

interface MatchInput {
  serviceWordsRaw: string;
  areaScope: AreaScope;
  location: { country: string; city: string; district: string; house: string };
  allPeopleServe?: boolean;
  extraSynonyms?: string[];
  users: AkrmnaUser[];
  marketplaceListings: MarketplaceListing[];
  associations: Association[];
  doctorProfiles: DoctorProfile[];
  mapPins: MapPin[];
  recognitions?: RecognitionRecord[];
  rooms?: GroupRoom[];
}

function getCategoryTerms(categoryWord: string | null): string[] {
  if (!categoryWord) return [];
  const low = categoryWord.toLowerCase();
  const direct = WORD_TO_CLUSTER.get(low);
  const set = new Set<string>([low, stemServiceWord(low)]);
  if (direct) {
    for (const peer of direct) set.add(peer);
  }
  return Array.from(set);
}

function extractAddedScopesFromText(text: string): AreaScope[] {
  const segments = text
    .split(/[\n,;/|&]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const found = new Set<AreaScope>();
  for (const seg of segments) {
    const tokens = seg.split(/\s+/).filter(Boolean);
    const first = normalizeScopeWord(tokens[0]);
    if (first) found.add(first);
  }
  return Array.from(found);
}

export function computeAvailabilityMatch({
  serviceWordsRaw,
  areaScope: explicitScope,
  location,
  allPeopleServe = false,
  extraSynonyms = [],
  users,
  marketplaceListings,
  associations,
  doctorProfiles,
  mapPins,
  recognitions = [],
  rooms = [],
}: MatchInput): AvailabilityMatchResult {
  const parsed = parseThreeWords(serviceWordsRaw);
  const effectiveScope = parsed.scopeWord || explicitScope;
  const categoryWord = parsed.industryWord;
  const actionWord = (parsed.actionWord || '').trim();

  // Action-only same-meaning expansion (Word 3), evaluated strictly within Scope (Word 1) & Category (Word 2)
  const actionWordsList = actionWord ? [actionWord] : [];
  const actionExpansion = expandServiceWordsByMeaning(actionWordsList, extraSynonyms);
  const categoryTerms = getCategoryTerms(categoryWord);
  const matchedSynonymsObserved = new Set<string>();

  const matchesCategory = (explicitCat: string | undefined, textHint: string): boolean => {
    if (!categoryWord) return true;
    const normExplicit = normalizeIndustryWord(explicitCat);
    if (normExplicit && normExplicit.toLowerCase() === categoryWord.toLowerCase()) return true;
    if (explicitCat && explicitCat.trim().toLowerCase() === categoryWord.toLowerCase()) return true;

    // Semantic fallback only when explicitCat wasn't set to a different 22-category name
    if (normExplicit && normExplicit.toLowerCase() !== categoryWord.toLowerCase()) return false;

    const low = textHint.toLowerCase();
    const tokens = low.split(/[^a-z0-9\u0600-\u06FF]+/).filter((tk) => tk.length >= 2);
    const tokenStems = tokens.map(stemServiceWord);
    return categoryTerms.some(
      (term) =>
        tokens.includes(term) ||
        (term.length >= 4 && (low.includes(term) || tokenStems.includes(term)))
    );
  };

  const matchesAction = (haystack: string): boolean => {
    if (!actionWord) return true;
    if (actionExpansion.perWordVariants.length === 0) return false;
    const low = haystack.toLowerCase();
    const tokens = low.split(/[^a-z0-9\u0600-\u06FF]+/).filter((tk) => tk.length >= 2);
    const tokenStems = tokens.map(stemServiceWord);

    for (const variants of actionExpansion.perWordVariants) {
      for (const variant of variants) {
        const directHit =
          tokens.includes(variant) ||
          (variant.length >= 4 && (low.includes(variant) || tokenStems.includes(variant)));
        if (directHit) {
          matchedSynonymsObserved.add(variant);
          return true;
        }
      }
    }
    return false;
  };

  interface ScopedProviderEntry {
    providerKey: string;
    addedScope: AreaScope;
    label: string;
    country: string;
    city: string;
    district: string;
    house: string;
  }

  const userByUid = new Map(users.map((u) => [u.uid, u]));
  const scopedMatches = new Map<string, ScopedProviderEntry>();

  const registerMatch = (
    addedScope: AreaScope | null | undefined,
    providerKey: string,
    entry: Omit<ScopedProviderEntry, 'providerKey' | 'addedScope'>
  ) => {
    if (!addedScope) return;
    const dedupKey = `${addedScope}::${providerKey}`;
    if (!scopedMatches.has(dedupKey)) {
      scopedMatches.set(dedupKey, {
        providerKey,
        addedScope,
        ...entry,
      });
    }
  };

  // 1. Users: count ONLY clauses/jobs with an explicitly added Scope word + matching Category & same-meaning Action
  for (const u of users) {
    if (u.isBlocked) continue;
    const clauses: { text: string; explicitCat?: string; addedScope?: AreaScope | null }[] = [];

    if (u.serviceProfile) {
      u.serviceProfile
        .split(/[\n,;|&]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((seg) => {
          const p = parseThreeWords(seg);
          clauses.push({
            text: seg,
            explicitCat: p.industryWord || undefined,
            addedScope: p.scopeWord || extractAddedScopesFromText(seg)[0] || null,
          });
        });
    }

    (u.resume?.targetedJobs || []).forEach((job) => {
      const combined = `${job.industryOrScope || ''} ${job.title || ''} ${job.notes || ''}`.trim();
      const p = parseThreeWords(job.title || '');
      const scopeFromField =
        normalizeScopeWord((job.industryOrScope || '').split(/\s+/)[0]) ||
        p.scopeWord ||
        extractAddedScopesFromText(combined)[0] ||
        null;
      clauses.push({
        text: combined,
        explicitCat: p.industryWord || normalizeIndustryWord(job.industryOrScope) || undefined,
        addedScope: scopeFromField,
      });
    });

    for (const clause of clauses) {
      if (!clause.addedScope) continue;
      if (matchesCategory(clause.explicitCat, clause.text) && matchesAction(clause.text)) {
        registerMatch(clause.addedScope, `u:${u.uid}`, {
          label: `${u.displayName} (${u.uin})`,
          country: u.country,
          city: u.city,
          district: u.district,
          house: u.familyGroup,
        });
      }
    }
  }

  // 2. Marketplace Listings (Supply & Job Offers): must match added scope word, category, and action same-meaning
  for (const m of marketplaceListings) {
    if (m.listingType === 'ServiceSupply' || m.listingType === 'ProductSupply' || m.listingType === 'JobOffer') {
      const parsedTitle = parseThreeWords(m.title);
      const addedScope = parsedTitle.scopeWord || m.scope;
      const hay = `${m.title} ${m.description}`;
      if (matchesCategory(m.category, hay) && matchesAction(hay)) {
        const ownerHouse = userByUid.get(m.ownerUid)?.familyGroup || '';
        registerMatch(addedScope, `u:${m.ownerUid}`, {
          label: `${m.ownerName} (${m.title})`,
          country: m.country,
          city: m.city,
          district: m.district,
          house: ownerHouse,
        });
      }
    }
  }

  // 3. Associations: must match entity category / projects + same-meaning action + explicitly added areaScopes
  const entityCategoryToIndustry: Record<Association['entityCategory'], string> = {
    Govern: 'Government',
    Educate: 'Education',
    Work: 'Business',
    Social: 'Charity',
  };
  for (const a of associations) {
    const projectHay = a.projects.map((p) => `${p.title} ${p.description}`).join(' ');
    const hay = `${a.name} ${a.entityCategory} ${projectHay}`;
    const catHit =
      matchesCategory(undefined, hay) ||
      (categoryWord && entityCategoryToIndustry[a.entityCategory].toLowerCase() === categoryWord.toLowerCase());
    if (catHit && matchesAction(hay)) {
      const leaderHouse = userByUid.get(a.leaderUid)?.familyGroup || '';
      const addedScopes = Array.from(
        new Set(
          a.areaScopes
            .map((sc) => normalizeScopeWord(sc.scopeName.split(/\s+/)[0]) || normalizeScopeWord(sc.scopeName))
            .filter((x): x is AreaScope => Boolean(x))
        )
      );
      for (const sc of addedScopes) {
        registerMatch(sc, `a:${a.id}`, {
          label: `Entity: ${a.name}`,
          country: a.country,
          city: a.city,
          district: a.district,
          house: leaderHouse,
        });
      }
    }
  }

  // 4. Doctor Profiles (Category: Health, matched when user's pin/profile/service includes an added scope word)
  for (const d of doctorProfiles) {
    const hay = `${d.specialty} ${d.doctorName} doctor clinic medical treatment care`;
    if (matchesCategory('Health', hay) && matchesAction(hay)) {
      const docUser = userByUid.get(d.doctorUid);
      const docPins = mapPins.filter((p) => p.ownerUid === d.doctorUid && p.kind === 'health');
      const docScopes = new Set<AreaScope>();
      docPins.forEach((p) => docScopes.add(p.scope));
      if (docUser?.serviceProfile) {
        extractAddedScopesFromText(docUser.serviceProfile).forEach((s) => docScopes.add(s));
      }
      if (docScopes.size === 0) docScopes.add('City');
      for (const sc of docScopes) {
        registerMatch(sc, `u:${d.doctorUid}`, {
          label: `Dr. ${d.doctorName} (${d.specialty})`,
          country: d.country,
          city: d.city,
          district: docUser?.district || location.district,
          house: docUser?.familyGroup || '',
        });
      }
    }
  }

  // 5. Map Pins (Services, Products, Health, Entities — each carries explicit pin scope + category)
  for (const p of mapPins) {
    if (p.kind === 'service' || p.kind === 'product' || p.kind === 'health' || p.kind === 'entity') {
      const serviceRaw = p.payload?.serviceWords || p.title;
      const parsedPin = parseThreeWords(serviceRaw);
      const addedScope = parsedPin.scopeWord || p.scope;
      const hay = `${p.title} ${p.description} ${p.payload?.workFocus || ''} ${p.payload?.jobName || ''}`;
      if (matchesCategory(p.category, hay) && matchesAction(hay)) {
        const ownerHouse = userByUid.get(p.ownerUid)?.familyGroup || '';
        registerMatch(addedScope, `u:${p.ownerUid}`, {
          label: `${p.ownerName} (${p.title})`,
          country: p.country,
          city: p.city,
          district: p.district,
          house: ownerHouse,
        });
      }
    }
  }

  // 6. Authenticated / Active Service Recognition Logs (3-word records with explicit added areaScope)
  for (const r of recognitions) {
    if (r.confirmationStatus === 'Denied' || r.noConfirmationNeeded) continue;
    const parsedRec = parseThreeWords(r.serviceWords || '');
    const addedScope = parsedRec.scopeWord || r.areaScope;
    const hay = `${r.serviceWords || ''} ${r.workFocus || ''} ${r.comment || ''}`;
    if (addedScope && matchesCategory(r.serviceIndustry || parsedRec.industryWord || undefined, hay) && matchesAction(hay)) {
      const worker = userByUid.get(r.toUid);
      if (worker) {
        registerMatch(addedScope, `u:${worker.uid}`, {
          label: `${worker.displayName} (${worker.uin})`,
          country: worker.country,
          city: worker.city,
          district: worker.district,
          house: worker.familyGroup,
        });
      }
    }
  }

  // 7. Rooms (with explicit areaScope & category)
  for (const rm of rooms) {
    if (matchesCategory(rm.category, rm.title) && matchesAction(rm.title)) {
      const leaderHouse = userByUid.get(rm.leaderUid)?.familyGroup || '';
      registerMatch(rm.areaScope, `u:${rm.leaderUid}`, {
        label: `${rm.leaderName} (${rm.title})`,
        country: rm.country,
        city: rm.city,
        district: rm.district,
        house: leaderHouse,
      });
    }
  }

  const entries = Array.from(scopedMatches.values());
  const norm = (v: string) => v.trim().toLowerCase();

  // Only count entries whose added Scope Word matches each specific scope AND whose geography is within that area
  const globalEntries = entries.filter((e) => e.addedScope === 'Global');
  const countryEntries = entries.filter(
    (e) => e.addedScope === 'Country' && norm(e.country) === norm(location.country)
  );
  const cityEntries = entries.filter(
    (e) =>
      e.addedScope === 'City' &&
      norm(e.country) === norm(location.country) &&
      norm(e.city) === norm(location.city)
  );
  const districtEntries = entries.filter(
    (e) =>
      e.addedScope === 'District' &&
      norm(e.country) === norm(location.country) &&
      norm(e.city) === norm(location.city) &&
      norm(e.district) === norm(location.district)
  );
  const houseEntries = entries.filter(
    (e) =>
      e.addedScope === 'House' &&
      norm(e.country) === norm(location.country) &&
      norm(e.city) === norm(location.city) &&
      norm(e.district) === norm(location.district) &&
      Boolean(location.house) &&
      norm(e.house) === norm(location.house)
  );

  const globalCount = globalEntries.length;
  const countryCount = countryEntries.length;
  const cityCount = cityEntries.length;
  const districtCount = districtEntries.length;
  const houseCount = houseEntries.length;

  const knownCountries = new Set(
    [...users.map((u) => norm(u.country)), ...mapPins.map((p) => norm(p.country)), norm(location.country)].filter(Boolean)
  );
  const knownCitiesInCountry = new Set(
    [
      ...users.filter((u) => norm(u.country) === norm(location.country)).map((u) => norm(u.city)),
      ...mapPins.filter((p) => norm(p.country) === norm(location.country)).map((p) => norm(p.city)),
      norm(location.city),
    ].filter(Boolean)
  );
  const knownDistrictsInCity = new Set(
    [
      ...users
        .filter((u) => norm(u.country) === norm(location.country) && norm(u.city) === norm(location.city))
        .map((u) => norm(u.district)),
      ...mapPins
        .filter((p) => norm(p.country) === norm(location.country) && norm(p.city) === norm(location.city))
        .map((p) => norm(p.district)),
      norm(location.district),
    ].filter(Boolean)
  );
  const knownHousesInDistrict = new Set(
    users
      .filter(
        (u) =>
          norm(u.country) === norm(location.country) &&
          norm(u.city) === norm(location.city) &&
          norm(u.district) === norm(location.district) &&
          u.familyGroup.trim()
      )
      .map((u) => norm(u.familyGroup))
  );

  const coveredCountries = new Set(globalEntries.map((e) => norm(e.country)).filter(Boolean));
  const coveredCities = new Set(countryEntries.map((e) => norm(e.city)).filter(Boolean));
  const coveredDistricts = new Set(cityEntries.map((e) => norm(e.district)).filter(Boolean));
  const coveredHouses = new Set(districtEntries.map((e) => norm(e.house)).filter(Boolean));

  const usersInScope = users.filter((u) => {
    if (u.isBlocked) return false;
    if (effectiveScope === 'Global') return true;
    if (effectiveScope === 'Country') return norm(u.country) === norm(location.country);
    if (effectiveScope === 'City')
      return norm(u.country) === norm(location.country) && norm(u.city) === norm(location.city);
    if (effectiveScope === 'District')
      return (
        norm(u.country) === norm(location.country) &&
        norm(u.city) === norm(location.city) &&
        norm(u.district) === norm(location.district)
      );
    return (
      norm(u.country) === norm(location.country) &&
      norm(u.city) === norm(location.city) &&
      norm(u.district) === norm(location.district) &&
      norm(u.familyGroup) === norm(location.house)
    );
  });

  const scopeEntries =
    effectiveScope === 'House'
      ? houseEntries
      : effectiveScope === 'District'
        ? districtEntries
        : effectiveScope === 'City'
          ? cityEntries
          : effectiveScope === 'Country'
            ? countryEntries
            : globalEntries;

  const matchedUserKeysInScope = new Set(scopeEntries.map((e) => e.providerKey));
  const matchedUsersInScope = usersInScope.filter((u) => matchedUserKeysInScope.has(`u:${u.uid}`)).length;

  const activeDemandCount = marketplaceListings.filter((m) => {
    if (!(m.listingType === 'ServiceDemand' || m.listingType === 'ProductDemand' || m.listingType === 'JobDemand')) {
      return false;
    }
    const demandScope = parseThreeWords(m.title).scopeWord || m.scope;
    const hay = `${m.title} ${m.description}`;
    return demandScope === effectiveScope && matchesCategory(m.category, hay) && matchesAction(hay);
  }).length;

  // Map strictly by added Scope Word + Category + Same-Meaning Action into the 10-Level Availability Scale
  let computedScore = 3;
  let coverageDetail = '';

  if (allPeopleServe || (usersInScope.length >= 2 && matchedUsersInScope >= usersInScope.length)) {
    computedScore = 10;
    coverageDetail = `All ${usersInScope.length || matchedUsersInScope} people in ${effectiveScope} serve it`;
  } else if (effectiveScope === 'House') {
    computedScore = 9;
    coverageDetail =
      houseCount <= 1
        ? `Only 1 person/entity added scope "House" (${location.house || 'House'})`
        : `${houseCount} in ${location.house || 'House'} added scope "House"`;
  } else if (effectiveScope === 'District') {
    if (districtCount <= 1) {
      computedScore = 4;
      coverageDetail = `Only ${districtCount} person or group added scope "District" in ${location.district}`;
    } else {
      computedScore = 8;
      coverageDetail = `${districtCount} added "District" in ${location.district} (Houses covered: ${coveredHouses.size}/${Math.max(coveredHouses.size + 1, knownHousesInDistrict.size)})`;
    }
  } else if (effectiveScope === 'City') {
    if (cityCount <= 1) {
      computedScore = 3;
      coverageDetail = `Only ${cityCount} person/entity added scope "City" in ${location.city}`;
    } else {
      computedScore = 7;
      coverageDetail = `${cityCount} added "City" in ${location.city} (Districts covered: ${coveredDistricts.size}/${Math.max(coveredDistricts.size + 1, knownDistrictsInCity.size)})`;
    }
  } else if (effectiveScope === 'Country') {
    if (countryCount <= 1) {
      computedScore = 2;
      coverageDetail = `Only ${countryCount} person/entity added scope "Country" in ${location.country}`;
    } else {
      computedScore = 6;
      coverageDetail = `${countryCount} added "Country" in ${location.country} (Cities covered: ${coveredCities.size}/${Math.max(coveredCities.size + 1, knownCitiesInCountry.size)})`;
    }
  } else {
    // Global
    if (globalCount <= 1) {
      computedScore = 1;
      coverageDetail = `Only ${globalCount} person/entity added scope "Global"`;
    } else {
      computedScore = 5;
      coverageDetail = `${globalCount} added "Global" (Countries covered: ${coveredCountries.size}/${Math.max(coveredCountries.size + 1, knownCountries.size)})`;
    }
  }

  const scaleMeta = AVAILABILITY_SCALE.find((a) => a.value === computedScore);

  return {
    words: parsed.words,
    isValidThreeWords: parsed.isValid,
    areaScope: effectiveScope,
    industryWord: parsed.industryWord,
    actionWord: parsed.actionWord,
    houseCount,
    districtCount,
    cityCount,
    countryCount,
    globalCount,
    scopeCount: scopeEntries.length,
    coverageDetail,
    activeDemandCount,
    matchedLabels: scopeEntries.map((e) => e.label),
    matchedMeaningTerms: Array.from(matchedSynonymsObserved).slice(0, 12),
    computedScore,
    scaleLabel: scaleMeta?.label || `${computedScore}`,
    allLevels: AVAILABILITY_SCALE,
  };
}

export interface ConfirmationResolution {
  targetType: ConfirmationTargetType;
  ruleLabel: string;
  majorityRequired: boolean;
  noConfirmationNeeded: boolean;
  /** UIDs eligible to vote confirm/deny (or receive help request for Level 1) */
  targetUids: string[];
  /** All UIDs notified */
  notifyUids: string[];
  targetLabels: string[];
  minConfirmationsRequired?: number;
  antiCheatNote?: string;
  availabilityOverrideRequested?: boolean;
  areaLeaderApprovalUid?: string;
  areaLeaderApprovalLabel?: string;
}

export function resolveAreaLeaderForScope(params: {
  areaScope: AreaScope;
  currentUser: AkrmnaUser;
  users: AkrmnaUser[];
  peaceCandidates?: PeaceCandidate[];
  excludeUids?: Set<string>;
}): { uid: string; label: string; isFallback: boolean } | null {
  const { areaScope, currentUser, users, peaceCandidates = [], excludeUids } = params;
  const blockedUids = excludeUids || new Set<string>([currentUser.uid]);
  const peaceLevel = areaScopeToPeaceLevel(areaScope);
  const matchingCandidates = peaceCandidates.filter((c) => c.level === peaceLevel);
  const sortedCandidates = [...matchingCandidates].sort((a, b) => b.votes.length - a.votes.length);
  const electedAreaCandidate =
    sortedCandidates.find((c) => !blockedUids.has(c.uid)) || sortedCandidates[0];

  const areaLabel =
    areaScope === 'House'
      ? currentUser.familyGroup
      : areaScope === 'District'
        ? `${currentUser.district}, ${currentUser.city}`
        : areaScope === 'City'
          ? currentUser.city
          : areaScope === 'Country'
            ? currentUser.country
            : 'Global';

  if (electedAreaCandidate && !blockedUids.has(electedAreaCandidate.uid)) {
    return {
      uid: electedAreaCandidate.uid,
      label: `Area Leader (${areaLabel}): ${electedAreaCandidate.name} (${electedAreaCandidate.uin})`,
      isFallback: false,
    };
  }

  const higherLeaders = peaceCandidates
    .filter((c) => !blockedUids.has(c.uid))
    .sort((a, b) => b.votes.length - a.votes.length);
  if (higherLeaders[0]) {
    return {
      uid: higherLeaders[0].uid,
      label: `Independent Area Leader (${higherLeaders[0].level}): ${higherLeaders[0].name} (${higherLeaders[0].uin})`,
      isFallback: true,
    };
  }

  const guard = pickIndependentGuardianUids({
    excludeUids: blockedUids,
    users,
    peaceCandidates,
    city: currentUser.city,
    country: currentUser.country,
    needed: 1,
  });
  if (guard.uids[0]) {
    return {
      uid: guard.uids[0],
      label: guard.labels[0] || `Area Leader (${areaLabel})`,
      isFallback: true,
    };
  }
  return null;
}

export interface ConfirmationResolution {
  targetType: ConfirmationTargetType;
  ruleLabel: string;
  majorityRequired: boolean;
  noConfirmationNeeded: boolean;
  /** UIDs eligible to vote confirm/deny (or receive help request for Level 1) */
  targetUids: string[];
  /** All UIDs notified */
  notifyUids: string[];
  targetLabels: string[];
  minConfirmationsRequired?: number;
  antiCheatNote?: string;
}

function areaScopeToPeaceLevel(scope: AreaScope): PeaceLevel {
  if (scope === 'House') return 'Family';
  if (scope === 'District') return 'District';
  if (scope === 'City') return 'City';
  if (scope === 'Country') return 'National';
  return 'Global';
}

function pickIndependentGuardianUids(params: {
  excludeUids: Set<string>;
  users: AkrmnaUser[];
  peaceCandidates: PeaceCandidate[];
  city?: string;
  country?: string;
  needed: number;
}): { uids: string[]; labels: string[] } {
  const { excludeUids, users, peaceCandidates, city, country, needed } = params;
  const outUids: string[] = [];
  const outLabels: string[] = [];

  const sortedLeaders = [...peaceCandidates]
    .filter((c) => !excludeUids.has(c.uid) && (c.level === 'District' || c.level === 'City' || c.level === 'National' || c.level === 'Global'))
    .sort((a, b) => b.votes.length - a.votes.length);

  for (const leader of sortedLeaders) {
    if (outUids.length >= needed) break;
    if (!outUids.includes(leader.uid)) {
      outUids.push(leader.uid);
      outLabels.push(`Peace Leader Co-Sign: ${leader.name} (${leader.uin})`);
    }
  }

  const establishedPeers = users.filter(
    (u) =>
      !u.isBlocked &&
      !excludeUids.has(u.uid) &&
      !outUids.includes(u.uid) &&
      (u.isVerified || u.roles.includes('admin') || (city && u.city.toLowerCase() === city.toLowerCase()) || (country && u.country.toLowerCase() === country.toLowerCase()))
  );
  for (const peer of establishedPeers) {
    if (outUids.length >= needed) break;
    outUids.push(peer.uid);
    outLabels.push(`Independent Verifier: ${peer.displayName} (${peer.uin})`);
  }

  return { uids: outUids, labels: outLabels };
}

export function resolveAppreciationConfirmation(params: {
  appreciationScore: number;
  areaScope?: AreaScope;
  currentUser: AkrmnaUser;
  users: AkrmnaUser[];
  associations: Association[];
  doctorProfiles: DoctorProfile[];
  peaceCandidates?: PeaceCandidate[];
  selectedPersonUid?: string;
  selectedEntityId?: string;
  selectedFamilyGroup?: string;
  selectedDoctorUid?: string;
  selectedAvailability?: number;
  calculatedAvailability?: number;
}): ConfirmationResolution {
  const {
    appreciationScore,
    areaScope = 'City',
    currentUser,
    users,
    associations,
    doctorProfiles,
    peaceCandidates = [],
    selectedPersonUid,
    selectedEntityId,
    selectedFamilyGroup,
    selectedDoctorUid,
    selectedAvailability,
    calculatedAvailability,
  } = params;

  const scaleItem =
    APPRECIATION_SCALE.find((s) => s.value === appreciationScore) || APPRECIATION_SCALE[3];
  const targetType = scaleItem.targetType;
  const ruleLabel = scaleItem.confirmRule;
  const majorityRequired = scaleItem.majorityRequired;
  const noConfirmationNeeded = Boolean(scaleItem.noConfirmationNeeded);
  const excludeSubmitter = new Set<string>([currentUser.uid]);
  const availabilityOverridden =
    typeof selectedAvailability === 'number' &&
    typeof calculatedAvailability === 'number' &&
    selectedAvailability !== calculatedAvailability;

  const applyAvailabilityOverrideApproval = (base: ConfirmationResolution): ConfirmationResolution => {
    if (!availabilityOverridden) return base;
    const areaLeader = resolveAreaLeaderForScope({
      areaScope,
      currentUser,
      users,
      peaceCandidates,
      excludeUids: new Set([currentUser.uid]),
    });
    const overrideNote = `Custom Availability Level (${selectedAvailability}/10 vs calculated ${calculatedAvailability}/10): Requires Area Leader approval.`;

    if (base.noConfirmationNeeded) {
      const uids = areaLeader ? [areaLeader.uid] : [];
      return {
        ...base,
        noConfirmationNeeded: false,
        majorityRequired: false,
        minConfirmationsRequired: 1,
        targetUids: uids,
        notifyUids: uids,
        targetLabels: areaLeader
          ? [`Availability Override — ${areaLeader.label}`]
          : ['Area Leader Approval Required for Availability Override'],
        antiCheatNote: overrideNote,
        availabilityOverrideRequested: true,
        areaLeaderApprovalUid: areaLeader?.uid,
        areaLeaderApprovalLabel: areaLeader?.label,
      };
    }

    const baseUids = [...base.targetUids];
    const nextLabels = [...base.targetLabels];
    if (areaLeader && !baseUids.includes(areaLeader.uid)) {
      baseUids.push(areaLeader.uid);
      nextLabels.push(`Availability Override Approval — ${areaLeader.label}`);
    } else if (areaLeader) {
      nextLabels.push(`Includes Availability Override Approval — ${areaLeader.label}`);
    }
    const baseMin = base.minConfirmationsRequired || 1;
    const nextMin =
      areaLeader && !base.targetUids.includes(areaLeader.uid)
        ? Math.max(baseMin + 1, baseUids.length)
        : baseMin;

    return {
      ...base,
      noConfirmationNeeded: false,
      targetUids: baseUids,
      notifyUids: Array.from(new Set([...base.notifyUids, ...baseUids])),
      targetLabels: nextLabels,
      minConfirmationsRequired: nextMin,
      antiCheatNote: [base.antiCheatNote, overrideNote].filter(Boolean).join(' '),
      availabilityOverrideRequested: true,
      areaLeaderApprovalUid: areaLeader?.uid,
      areaLeaderApprovalLabel: areaLeader?.label,
    };
  };

  // 10 — Saved Many Life -> Only the Area Leader verifies or denies
  if (targetType === 'area') {
    const areaLeader = resolveAreaLeaderForScope({
      areaScope,
      currentUser,
      users,
      peaceCandidates,
      excludeUids: excludeSubmitter,
    });
    const uids = areaLeader ? [areaLeader.uid] : [];
    return applyAvailabilityOverrideApproval({
      targetType,
      ruleLabel,
      majorityRequired: false,
      noConfirmationNeeded: false,
      minConfirmationsRequired: 1,
      antiCheatNote: areaLeader?.isFallback
        ? 'Area Leader Self-Review / Fallback Guard: Routed to independent Area Leader.'
        : undefined,
      targetUids: uids,
      notifyUids: uids,
      targetLabels: areaLeader ? [areaLeader.label] : [`Area Leader (${areaScope}) Required`],
    });
  }

  // 9, 8, 6 — Tag The Person for Confirmation (Submitter excluded)
  if (targetType === 'person') {
    const candidate =
      users.find((u) => u.uid === selectedPersonUid && u.uid !== currentUser.uid && !u.isBlocked) ||
      users.find((u) => u.uid !== currentUser.uid && !u.isBlocked);
    if (!candidate) {
      return applyAvailabilityOverrideApproval({
        targetType,
        ruleLabel,
        majorityRequired: false,
        noConfirmationNeeded: false,
        minConfirmationsRequired: 1,
        targetUids: [],
        notifyUids: [],
        targetLabels: ['No eligible independent confirmer available'],
      });
    }
    return applyAvailabilityOverrideApproval({
      targetType,
      ruleLabel,
      majorityRequired: false,
      noConfirmationNeeded: false,
      minConfirmationsRequired: 1,
      targetUids: [candidate.uid],
      notifyUids: [candidate.uid],
      targetLabels: [`Person: ${candidate.displayName} (${candidate.uin})`],
    });
  }

  // 7 — Helped an Entity to do their Work -> Only the Entity Leader verifies or denies
  if (targetType === 'entity') {
    const entity =
      associations.find((a) => a.id === selectedEntityId) || associations[0];
    if (!entity) {
      return applyAvailabilityOverrideApproval({
        targetType,
        ruleLabel,
        majorityRequired: false,
        noConfirmationNeeded: false,
        minConfirmationsRequired: 1,
        targetUids: [],
        notifyUids: [],
        targetLabels: ['No entity selected'],
      });
    }

    const entityLeaderUid =
      entity.leaderUid && entity.leaderUid !== currentUser.uid
        ? entity.leaderUid
        : entity.creatorUid && entity.creatorUid !== currentUser.uid
          ? entity.creatorUid
          : '';

    if (entityLeaderUid) {
      const isLeader = entityLeaderUid === entity.leaderUid;
      const verifierName = isLeader ? entity.leaderName : (entity.creatorName || 'Entity Creator');
      const verifierUin = isLeader ? entity.leaderUin : (entity.creatorUin || '');
      return applyAvailabilityOverrideApproval({
        targetType,
        ruleLabel,
        majorityRequired: false,
        noConfirmationNeeded: false,
        minConfirmationsRequired: 1,
        antiCheatNote: !isLeader
          ? 'Entity Leader Self-Review Guard: Routed to Association Creator because submitter is the Entity Leader.'
          : undefined,
        targetUids: [entityLeaderUid],
        notifyUids: [entityLeaderUid],
        targetLabels: [
          `Entity Leader (${entity.name}): ${verifierName}${verifierUin ? ` (${verifierUin})` : ''}`,
        ],
      });
    }

    const guard = pickIndependentGuardianUids({
      excludeUids: new Set([currentUser.uid]),
      users,
      peaceCandidates,
      city: entity.city || currentUser.city,
      country: entity.country || currentUser.country,
      needed: 1,
    });

    return applyAvailabilityOverrideApproval({
      targetType,
      ruleLabel,
      majorityRequired: false,
      noConfirmationNeeded: false,
      minConfirmationsRequired: 1,
      antiCheatNote: 'Entity Leader Self-Review Guard: Routed to independent Peace/Admin verifier.',
      targetUids: guard.uids,
      notifyUids: guard.uids,
      targetLabels: guard.labels.length > 0 ? guard.labels : [`Entity Leader (${entity.name}) Required`],
    });
  }

  // 5, 4, 3 — Family (majority confirm or deny; >= 2 independent voters or Peace Leader escalation)
  if (targetType === 'family') {
    const famName = (selectedFamilyGroup || currentUser.familyGroup || '').trim();
    const famMembers = users.filter(
      (u) =>
        !u.isBlocked &&
        u.uid !== currentUser.uid &&
        u.familyGroup.toLowerCase() === famName.toLowerCase()
    );
    const electedFamilyCandidate = [...peaceCandidates]
      .filter(
        (c) =>
          c.level === 'Family' &&
          c.uid !== currentUser.uid &&
          (!c.familyGroup || c.familyGroup.toLowerCase() === famName.toLowerCase())
      )
      .sort((a, b) => b.votes.length - a.votes.length)[0];

    const memberUids = Array.from(
      new Set(
        [
          ...(electedFamilyCandidate ? [electedFamilyCandidate.uid] : []),
          ...famMembers.map((m) => m.uid),
        ].filter((id) => Boolean(id) && id !== currentUser.uid)
      )
    );
    const extraLabels: string[] = [];
    let antiCheatNote: string | undefined;

    if (memberUids.length < 2) {
      const guard = pickIndependentGuardianUids({
        excludeUids: new Set([currentUser.uid, ...memberUids]),
        users,
        peaceCandidates,
        city: currentUser.city,
        country: currentUser.country,
        needed: 2 - memberUids.length,
      });
      guard.uids.forEach((uid) => memberUids.push(uid));
      extraLabels.push(...guard.labels);
      antiCheatNote = 'Anti-Fake-Family Quorum: Fewer than 2 independent family voters; escalated to include Peace Leader / Community Verifier.';
    }

    const majorityMin = Math.floor(Math.max(1, memberUids.length) / 2) + 1;
    const leaderSuffix = electedFamilyCandidate
      ? ` · Leader: ${electedFamilyCandidate.name}`
      : '';

    return applyAvailabilityOverrideApproval({
      targetType,
      ruleLabel,
      majorityRequired: true,
      noConfirmationNeeded: false,
      minConfirmationsRequired: Math.max(2, majorityMin),
      antiCheatNote,
      targetUids: memberUids,
      notifyUids: memberUids,
      targetLabels: [
        `Family: ${famName || 'Family Group'} (${memberUids.length} independent voters${leaderSuffix})`,
        ...famMembers.map((m) => `${m.displayName} (${m.uin})`),
        ...extraLabels,
      ],
    });
  }

  // 2 — I'm sick or unable to work -> Strictly Admin-Verified Certified Doctor (cannot self-confirm)
  if (targetType === 'doctor') {
    const isApprovedDoctorProfile = (d: DoctorProfile) =>
      d.doctorUid !== currentUser.uid &&
      (d.verificationStatus === 'Approved' || d.isMock === true || users.some((u) => u.uid === d.doctorUid && u.roles.includes('doctor')));

    const verifiedDoctors = doctorProfiles.filter(isApprovedDoctorProfile);
    const docProfile =
      verifiedDoctors.find((d) => d.doctorUid === selectedDoctorUid) ||
      verifiedDoctors[0];

    const docUser =
      users.find(
        (u) =>
          u.uid !== currentUser.uid &&
          !u.isBlocked &&
          u.roles.includes('doctor') &&
          (selectedDoctorUid ? u.uid === selectedDoctorUid : true)
      ) ||
      (docProfile ? users.find((u) => u.uid === docProfile.doctorUid && u.uid !== currentUser.uid) : undefined);

    if (docUser) {
      return applyAvailabilityOverrideApproval({
        targetType,
        ruleLabel,
        majorityRequired: false,
        noConfirmationNeeded: false,
        minConfirmationsRequired: 1,
        targetUids: [docUser.uid],
        notifyUids: [docUser.uid],
        targetLabels: [
          `Verified Dr. ${docUser.displayName} (${docUser.uin}${docProfile ? ` · ${docProfile.specialty}` : ''})`,
        ],
      });
    }
    if (docProfile) {
      return applyAvailabilityOverrideApproval({
        targetType,
        ruleLabel,
        majorityRequired: false,
        noConfirmationNeeded: false,
        minConfirmationsRequired: 1,
        targetUids: [docProfile.doctorUid],
        notifyUids: [docProfile.doctorUid],
        targetLabels: [`Verified Dr. ${docProfile.doctorName} (${docProfile.doctorUin})`],
      });
    }
    const fallback = pickIndependentGuardianUids({
      excludeUids: excludeSubmitter,
      users,
      peaceCandidates,
      city: currentUser.city,
      country: currentUser.country,
      needed: 1,
    });
    return applyAvailabilityOverrideApproval({
      targetType,
      ruleLabel,
      majorityRequired: false,
      noConfirmationNeeded: false,
      minConfirmationsRequired: 1,
      antiCheatNote: 'No Verified Doctor in area; routed to Admin / Area Verifier.',
      targetUids: fallback.uids,
      notifyUids: fallback.uids,
      targetLabels: fallback.labels.length > 0 ? fallback.labels : ['Verified Doctor / Admin Required'],
    });
  }

  // 1 — I don't have work -> Tag all Entities in your city (no confirmation / 0 Karam minted; help request only)
  const cityEntities = associations.filter(
    (a) => a.city.toLowerCase() === currentUser.city.toLowerCase()
  );
  const effectiveEntities = cityEntities.length > 0 ? cityEntities : associations;
  const uids = Array.from(
    new Set(effectiveEntities.flatMap((a) => [a.leaderUid, ...a.memberUids]).filter((id) => Boolean(id) && id !== currentUser.uid))
  );
  return applyAvailabilityOverrideApproval({
    targetType,
    ruleLabel,
    majorityRequired: false,
    noConfirmationNeeded: true,
    minConfirmationsRequired: 1,
    targetUids: uids,
    notifyUids: uids,
    targetLabels: effectiveEntities.map(
      (a) => `${a.name} (${a.city} · Leader: ${a.leaderName}) — Work Help Request`
    ),
  });
}

export interface RecognitionAntiCheatResult {
  allowed: boolean;
  blockReason?: string;
  karamVal: number;
  taggedUids: string[];
  taggedLabels: string[];
  notifyUids: string[];
  minConfirmationsRequired: number;
  hold24Hours: boolean;
  collusionFlagReason?: string;
}

export function evaluateRecognitionAntiCheat(params: {
  fromUser: AkrmnaUser;
  toUser: AkrmnaUser;
  appreciationScore: number;
  workHours: number;
  availabilityScore: number;
  sentiment: 'good' | 'bad';
  confirmationRes: ConfirmationResolution;
  recognitions: RecognitionRecord[];
  peaceTasks: PeaceForceTask[];
  users: AkrmnaUser[];
  peaceCandidates: PeaceCandidate[];
}): RecognitionAntiCheatResult {
  const {
    fromUser,
    toUser,
    appreciationScore,
    workHours,
    availabilityScore,
    sentiment,
    confirmationRes,
    recognitions,
    peaceTasks,
    users,
    peaceCandidates,
  } = params;

  let taggedUids = [...confirmationRes.targetUids].filter((uid) => uid !== fromUser.uid);
  const hasIndependentTag = taggedUids.length >= 1;
  const isSelfProvidedWithTag =
    fromUser.uid === toUser.uid &&
    (confirmationRes.noConfirmationNeeded || confirmationRes.targetType === 'doctor' || hasIndependentTag);

  if (fromUser.uid === toUser.uid && !isSelfProvidedWithTag) {
    return {
      allowed: false,
      blockReason:
        'Select/tag at least 1 independent verifier (Person, Area Leader, Entity, Family, or Doctor) to verify or deny this service.',
      karamVal: 0,
      taggedUids: [],
      taggedLabels: [],
      notifyUids: [],
      minConfirmationsRequired: 1,
      hold24Hours: false,
    };
  }

  if (!confirmationRes.noConfirmationNeeded && !hasIndependentTag) {
    return {
      allowed: false,
      blockReason:
        'At least 1 independent verifier must be tagged to confirm or deny this service.',
      karamVal: 0,
      taggedUids: [],
      taggedLabels: [],
      notifyUids: [],
      minConfirmationsRequired: 1,
      hold24Hours: false,
    };
  }

  const clampedHours = Math.min(12, Math.max(0.5, workHours));
  const rawKaram =
    sentiment === 'good' && !confirmationRes.noConfirmationNeeded
      ? Number(((clampedHours * appreciationScore) / Math.max(1, availabilityScore)).toFixed(2))
      : 0;

  if (sentiment === 'good' && rawKaram > 0) {
    const cutoff24h = Date.now() - 24 * 3600 * 1000;
    const usedRecHours = recognitions
      .filter(
        (r) =>
          !r.isMock &&
          r.toUid === toUser.uid &&
          r.sentiment === 'good' &&
          r.confirmationStatus !== 'Denied' &&
          new Date(r.createdAt).getTime() >= cutoff24h
      )
      .reduce((sum, r) => sum + Number(r.workHours || 0), 0);
    const usedForceHours = peaceTasks
      .filter(
        (t) =>
          !t.isMock &&
          t.assigneeUid === toUser.uid &&
          t.status === 'Rewarded' &&
          new Date(t.rewardedAt || t.createdAt).getTime() >= cutoff24h
      )
      .reduce((sum, t) => sum + Number(t.rewardHours || 0), 0);

    const totalUsed = usedRecHours + usedForceHours;
    if (totalUsed + clampedHours > 12.01) {
      const remaining = Math.max(0, Number((12 - totalUsed).toFixed(2)));
      return {
        allowed: false,
        blockReason: `Daily 12-Hour Cap Reached: ${toUser.displayName} has already logged ${totalUsed.toFixed(1)}h in the last 24h (${remaining}h remaining today).`,
        karamVal: 0,
        taggedUids: [],
        taggedLabels: [],
        notifyUids: [],
        minConfirmationsRequired: 1,
        hold24Hours: false,
      };
    }
  }

  taggedUids = Array.from(new Set(taggedUids));
  const taggedLabels = [...confirmationRes.targetLabels];
  let minConfirmationsRequired = confirmationRes.minConfirmationsRequired || (confirmationRes.majorityRequired ? Math.floor(Math.max(1, taggedUids.length) / 2) + 1 : 1);
  const flagReasons: string[] = [];
  if (confirmationRes.antiCheatNote) flagReasons.push(confirmationRes.antiCheatNote);

  const sevenDaysAgo = Date.now() - 7 * 86400 * 1000;
  const fromAgeDays = (Date.now() - new Date(fromUser.createdAt || Date.now()).getTime()) / 86400000;
  const toAgeDays = (Date.now() - new Date(toUser.createdAt || Date.now()).getTime()) / 86400000;

  const recentPairLogs =
    fromUser.uid !== toUser.uid
      ? recognitions.filter(
          (r) =>
            !r.isMock &&
            new Date(r.createdAt).getTime() >= sevenDaysAgo &&
            r.confirmationStatus !== 'Denied' &&
            ((r.fromUid === fromUser.uid && r.toUid === toUser.uid) ||
              (r.fromUid === toUser.uid && r.toUid === fromUser.uid))
        ).length
      : 0;

  const isNewAccountPair = !fromUser.isVerified && (fromAgeDays < 7 || toAgeDays < 7);
  const isRepeatPair = fromUser.uid !== toUser.uid && recentPairLogs >= 2;
  const isHighValue = rawKaram >= 15;

  const isLeaderOnlyTarget =
    (confirmationRes.targetType === 'area' || confirmationRes.targetType === 'entity') &&
    !confirmationRes.availabilityOverrideRequested;

  if (!confirmationRes.noConfirmationNeeded && (isHighValue || isRepeatPair || isNewAccountPair)) {
    if (isHighValue) flagReasons.push('High-Value Log (>=15 K): 24h escrow hold active.');
    if (isRepeatPair) flagReasons.push(`Repeat Pair Guard (${recentPairLogs} recent mutual logs in 7d): 24h audit hold active.`);
    if (isNewAccountPair) flagReasons.push('New-Account Guard (<7 days): 24h audit hold active.');

    if (!isLeaderOnlyTarget && !confirmationRes.availabilityOverrideRequested) {
      minConfirmationsRequired = Math.max(minConfirmationsRequired, 2);
      if (taggedUids.length < minConfirmationsRequired) {
        const guard = pickIndependentGuardianUids({
          excludeUids: new Set([fromUser.uid, toUser.uid, ...taggedUids]),
          users,
          peaceCandidates,
          city: toUser.city || fromUser.city,
          country: toUser.country || fromUser.country,
          needed: minConfirmationsRequired - taggedUids.length,
        });
        taggedUids = Array.from(new Set([...taggedUids, ...guard.uids]));
        taggedLabels.push(...guard.labels);
      }
    }
  }

  return {
    allowed: true,
    karamVal: rawKaram,
    taggedUids,
    taggedLabels,
    notifyUids: Array.from(new Set([...confirmationRes.notifyUids, ...taggedUids])).filter((id) => id !== fromUser.uid),
    minConfirmationsRequired,
    hold24Hours: isHighValue || isRepeatPair || isNewAccountPair || Boolean(confirmationRes.availabilityOverrideRequested),
    collusionFlagReason: flagReasons.length > 0 ? flagReasons.join(' ') : undefined,
  };
}

export function applyConfirmationVote(
  record: RecognitionRecord,
  voterUid: string,
  decision: 'confirm' | 'deny'
): RecognitionRecord {
  if (record.noConfirmationNeeded) return record;
  // Independent voters only (never the submitter, and when self-submitted never the provider/recipient)
  const isSelfOrBeneficiaryLog = record.fromUid === record.toUid || record.confirmationTargetType === 'beneficiary';
  if (!isSelfOrBeneficiaryLog && voterUid === record.fromUid) return record;
  if (isSelfOrBeneficiaryLog && (voterUid === record.fromUid || voterUid === record.toUid)) return record;
  if (record.confirmationStatus === 'Authenticated' || record.confirmationStatus === 'Denied') {
    return record;
  }

  const currentConfirmed = new Set(record.confirmedByUids || []);
  const currentDenied = new Set(record.deniedByUids || []);

  if (decision === 'confirm') {
    currentDenied.delete(voterUid);
    currentConfirmed.add(voterUid);
  } else {
    currentConfirmed.delete(voterUid);
    currentDenied.add(voterUid);
  }

  const confirmedByUids = Array.from(currentConfirmed);
  const deniedByUids = Array.from(currentDenied);
  const totalTagged = Math.max(1, record.taggedConfirmationIds?.length || 1);
  const majorityThreshold =
    typeof record.minConfirmationsRequired === 'number' && record.minConfirmationsRequired >= 1
      ? record.minConfirmationsRequired
      : record.requiresMajority
        ? Math.floor(totalTagged / 2) + 1
        : 1;

  let confirmationStatus: RecognitionRecord['confirmationStatus'] = 'Pending Confirmation';
  let authenticatedAt = record.authenticatedAt;
  let claimableAfter = record.claimableAfter;

  const allTaggedVoted = confirmedByUids.length + deniedByUids.length >= totalTagged;
  if (deniedByUids.length > confirmedByUids.length && (deniedByUids.length >= majorityThreshold || allTaggedVoted)) {
    confirmationStatus = 'Denied';
  } else if (confirmedByUids.length >= majorityThreshold) {
    confirmationStatus = 'Authenticated';
    const nowMs = Date.now();
    authenticatedAt = new Date(nowMs).toISOString();
    const needsHold = record.karamGenerated >= 15 || Boolean(record.collusionFlagReason);
    claimableAfter = needsHold
      ? new Date(nowMs + 24 * 3600 * 1000).toISOString()
      : authenticatedAt;
  }

  return {
    ...record,
    confirmedByUids,
    deniedByUids,
    confirmationStatus,
    authenticatedAt,
    claimableAfter,
  };
}
