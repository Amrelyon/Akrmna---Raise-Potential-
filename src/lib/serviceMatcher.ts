import { APPRECIATION_SCALE, AVAILABILITY_SCALE, ECONOMIC_CATEGORIES_22 } from '../data/seedData';
import type {
  AkrmnaUser,
  AreaScope,
  Association,
  ConfirmationTargetType,
  DoctorProfile,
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
}: MatchInput): AvailabilityMatchResult {
  const parsed = parseThreeWords(serviceWordsRaw);
  const effectiveScope = parsed.scopeWord || explicitScope;

  // Match on Industry + Action (words 2 and 3), ignoring Scope word (word 1) so "Global Health Care" matches health care providers
  const semanticWords =
    parsed.words.length >= 3
      ? parsed.words.slice(1).filter((w) => w.length >= 2)
      : parsed.words.filter((w) => !normalizeScopeWord(w) && w.length >= 2);
  const effectiveSearchWords =
    semanticWords.length > 0
      ? semanticWords
      : parsed.words.filter((w) => w.length >= 2);

  const expansion = expandServiceWordsByMeaning(effectiveSearchWords, extraSynonyms);
  const matchedSynonymsObserved = new Set<string>();

  const matchesText = (haystack: string): boolean => {
    if (expansion.perWordVariants.length === 0) return false;
    const low = haystack.toLowerCase();
    const tokens = low.split(/[^a-z0-9\u0600-\u06FF]+/).filter((tk) => tk.length >= 2);
    const tokenStems = tokens.map(stemServiceWord);

    let matchedConceptGroups = 0;
    for (const variants of expansion.perWordVariants) {
      let groupMatched = false;
      for (const variant of variants) {
        const directHit =
          tokens.includes(variant) ||
          (variant.length >= 4 && (low.includes(variant) || tokenStems.includes(variant)));
        if (directHit) {
          groupMatched = true;
          matchedSynonymsObserved.add(variant);
          break;
        }
      }
      if (groupMatched) matchedConceptGroups += 1;
    }

    if (expansion.perWordVariants.length >= 2) {
      return (
        matchedConceptGroups >= 2 ||
        (matchedConceptGroups >= 1 &&
          expansion.perWordVariants.some((vars) => vars.some((v) => v.length >= 5 && low.includes(v))))
      );
    }
    return matchedConceptGroups >= 1;
  };

  interface ProviderEntry {
    key: string;
    label: string;
    country: string;
    city: string;
    district: string;
    house: string;
  }

  const userByUid = new Map(users.map((u) => [u.uid, u]));
  const matchedProviders = new Map<string, ProviderEntry>();

  for (const u of users) {
    const hay = `${u.serviceProfile} ${u.bio} ${u.resumeSummary} ${u.roles.join(' ')}`;
    if (matchesText(hay)) {
      matchedProviders.set(`u:${u.uid}`, {
        key: `u:${u.uid}`,
        label: `${u.displayName} (${u.uin})`,
        country: u.country,
        city: u.city,
        district: u.district,
        house: u.familyGroup,
      });
    }
  }

  for (const m of marketplaceListings) {
    if (m.listingType === 'ServiceSupply' || m.listingType === 'ProductSupply' || m.listingType === 'JobOffer') {
      const hay = `${m.title} ${m.description} ${m.category}`;
      if (matchesText(hay)) {
        const ownerHouse = userByUid.get(m.ownerUid)?.familyGroup || '';
        matchedProviders.set(`u:${m.ownerUid}`, {
          key: `u:${m.ownerUid}`,
          label: `${m.ownerName} (${m.title})`,
          country: m.country,
          city: m.city,
          district: m.district,
          house: ownerHouse,
        });
      }
    }
  }

  for (const a of associations) {
    const hay = `${a.name} ${a.entityCategory} ${a.projects.map((p) => `${p.title} ${p.description}`).join(' ')}`;
    if (matchesText(hay)) {
      const leaderHouse = userByUid.get(a.leaderUid)?.familyGroup || '';
      matchedProviders.set(`a:${a.id}`, {
        key: `a:${a.id}`,
        label: `Entity: ${a.name}`,
        country: a.country,
        city: a.city,
        district: a.district,
        house: leaderHouse,
      });
    }
  }

  for (const d of doctorProfiles) {
    const hay = `${d.specialty} ${d.doctorName} health doctor physician clinic medical care`;
    if (matchesText(hay)) {
      const docUser = userByUid.get(d.doctorUid);
      matchedProviders.set(`u:${d.doctorUid}`, {
        key: `u:${d.doctorUid}`,
        label: `Dr. ${d.doctorName} (${d.specialty})`,
        country: d.country,
        city: d.city,
        district: docUser?.district || location.district,
        house: docUser?.familyGroup || '',
      });
    }
  }

  for (const p of mapPins) {
    if (p.kind === 'service' || p.kind === 'product' || p.kind === 'health' || p.kind === 'entity') {
      const hay = `${p.title} ${p.description} ${p.category}`;
      if (matchesText(hay)) {
        const ownerHouse = userByUid.get(p.ownerUid)?.familyGroup || '';
        matchedProviders.set(`u:${p.ownerUid}`, {
          key: `u:${p.ownerUid}`,
          label: `${p.ownerName} (${p.title})`,
          country: p.country,
          city: p.city,
          district: p.district,
          house: ownerHouse,
        });
      }
    }
  }

  const entries = Array.from(matchedProviders.values());
  const norm = (v: string) => v.trim().toLowerCase();

  const countryEntries = entries.filter((e) => norm(e.country) === norm(location.country));
  const cityEntries = countryEntries.filter((e) => norm(e.city) === norm(location.city));
  const districtEntries = cityEntries.filter((e) => norm(e.district) === norm(location.district));
  const houseEntries = districtEntries.filter(
    (e) => location.house && norm(e.house) === norm(location.house)
  );

  const globalCount = entries.length;
  const countryCount = countryEntries.length;
  const cityCount = cityEntries.length;
  const districtCount = districtEntries.length;
  const houseCount = houseEntries.length;

  // Known distinct geographic sub-units across platform records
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

  const coveredCountries = new Set(entries.map((e) => norm(e.country)).filter(Boolean));
  const coveredCities = new Set(countryEntries.map((e) => norm(e.city)).filter(Boolean));
  const coveredDistricts = new Set(cityEntries.map((e) => norm(e.district)).filter(Boolean));
  const coveredHouses = new Set(districtEntries.map((e) => norm(e.house)).filter(Boolean));

  const usersInScope = users.filter((u) => {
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

  const matchedUsersInScope = usersInScope.filter((u) => matchedProviders.has(`u:${u.uid}`)).length;

  const activeDemandCount = marketplaceListings.filter(
    (m) =>
      (m.listingType === 'ServiceDemand' || m.listingType === 'ProductDemand' || m.listingType === 'JobDemand') &&
      matchesText(`${m.title} ${m.description} ${m.category}`)
  ).length;

  let computedScore = 4;
  let coverageDetail = '';

  if (allPeopleServe || (usersInScope.length >= 2 && matchedUsersInScope >= usersInScope.length)) {
    computedScore = 10;
    coverageDetail = `All ${usersInScope.length} people in ${effectiveScope} serve it`;
  } else if (effectiveScope === 'House') {
    if (houseCount <= 1) {
      computedScore = 9;
      coverageDetail = `1 person serves it in ${location.house || 'House'}`;
    } else {
      computedScore = 10;
      coverageDetail = `All (${houseCount}) serve it in ${location.house || 'House'}`;
    }
  } else if (globalCount <= 1) {
    computedScore = 1;
    coverageDetail = 'Only 1 person or entity serves it globally';
  } else if (countryCount <= 1) {
    computedScore = 2;
    coverageDetail = `Only 1 person or entity serves it in ${location.country}`;
  } else if (cityCount <= 1) {
    computedScore = 3;
    coverageDetail = `Only 1 person or entity serves it in ${location.city}`;
  } else if (districtCount <= 1) {
    computedScore = 4;
    coverageDetail = `Only 1 person or group serves it in ${location.district}`;
  } else if (effectiveScope === 'Global') {
    computedScore = 5;
    coverageDetail = `Countries covered: ${coveredCountries.size}/${Math.max(coveredCountries.size + 1, knownCountries.size)}`;
  } else if (effectiveScope === 'Country') {
    computedScore = 6;
    coverageDetail = `Cities covered in ${location.country}: ${coveredCities.size}/${Math.max(coveredCities.size + 1, knownCitiesInCountry.size)}`;
  } else if (effectiveScope === 'City') {
    computedScore = 7;
    coverageDetail = `Districts covered in ${location.city}: ${coveredDistricts.size}/${Math.max(coveredDistricts.size + 1, knownDistrictsInCity.size)}`;
  } else {
    // District with multiple providers
    computedScore = 8;
    coverageDetail = `Houses covered in ${location.district}: ${coveredHouses.size}/${Math.max(coveredHouses.size + 1, knownHousesInDistrict.size)}`;
  }

  const scopeEntries =
    effectiveScope === 'House'
      ? houseEntries
      : effectiveScope === 'District'
        ? districtEntries
        : effectiveScope === 'City'
          ? cityEntries
          : effectiveScope === 'Country'
            ? countryEntries
            : entries;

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
  } = params;

  const scaleItem =
    APPRECIATION_SCALE.find((s) => s.value === appreciationScore) || APPRECIATION_SCALE[3];
  const targetType = scaleItem.targetType;
  const ruleLabel = scaleItem.confirmRule;
  const majorityRequired = scaleItem.majorityRequired;
  const noConfirmationNeeded = Boolean(scaleItem.noConfirmationNeeded);
  const excludeSubmitter = new Set<string>([currentUser.uid]);

  // 10 — Saved Many Life -> Only the Area Leader verifies or denies
  if (targetType === 'area') {
    const peaceLevel = areaScopeToPeaceLevel(areaScope);
    const matchingCandidates = peaceCandidates.filter((c) => c.level === peaceLevel);
    const sortedCandidates = [...matchingCandidates].sort((a, b) => b.votes.length - a.votes.length);
    const electedAreaCandidate = sortedCandidates.find((c) => c.uid !== currentUser.uid) || sortedCandidates[0];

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

    if (electedAreaCandidate && electedAreaCandidate.uid !== currentUser.uid) {
      return {
        targetType,
        ruleLabel,
        majorityRequired: false,
        noConfirmationNeeded: false,
        minConfirmationsRequired: 1,
        targetUids: [electedAreaCandidate.uid],
        notifyUids: [electedAreaCandidate.uid],
        targetLabels: [
          `Area Leader (${areaLabel}): ${electedAreaCandidate.name} (${electedAreaCandidate.uin})`,
        ],
      };
    }

    // Fallback: if no distinct elected area leader exists or submitter is the area leader, route to 1 independent guardian/admin
    const higherLeaders = peaceCandidates
      .filter((c) => c.uid !== currentUser.uid)
      .sort((a, b) => b.votes.length - a.votes.length);
    const fallbackLeader = higherLeaders[0];
    if (fallbackLeader) {
      return {
        targetType,
        ruleLabel,
        majorityRequired: false,
        noConfirmationNeeded: false,
        minConfirmationsRequired: 1,
        antiCheatNote:
          electedAreaCandidate?.uid === currentUser.uid
            ? 'Area Leader Self-Review Guard: Routed to independent Peace Leader for verification.'
            : `No elected ${peaceLevel} Leader found; routed to independent Peace Leader.`,
        targetUids: [fallbackLeader.uid],
        notifyUids: [fallbackLeader.uid],
        targetLabels: [
          `Independent Area Leader (${fallbackLeader.level}): ${fallbackLeader.name} (${fallbackLeader.uin})`,
        ],
      };
    }

    const guard = pickIndependentGuardianUids({
      excludeUids: excludeSubmitter,
      users,
      peaceCandidates,
      city: currentUser.city,
      country: currentUser.country,
      needed: 1,
    });
    return {
      targetType,
      ruleLabel,
      majorityRequired: false,
      noConfirmationNeeded: false,
      minConfirmationsRequired: 1,
      antiCheatNote: 'Routed to Admin / Independent Area Verifier because no distinct elected area leader exists.',
      targetUids: guard.uids,
      notifyUids: guard.uids,
      targetLabels: guard.labels.length > 0 ? guard.labels : [`Area Leader (${areaLabel}) Required`],
    };
  }

  // 9, 8, 6 — Tag The Person for Confirmation (Submitter excluded)
  if (targetType === 'person') {
    const candidate =
      users.find((u) => u.uid === selectedPersonUid && u.uid !== currentUser.uid && !u.isBlocked) ||
      users.find((u) => u.uid !== currentUser.uid && !u.isBlocked);
    if (!candidate) {
      return {
        targetType,
        ruleLabel,
        majorityRequired: false,
        noConfirmationNeeded: false,
        minConfirmationsRequired: 1,
        targetUids: [],
        notifyUids: [],
        targetLabels: ['No eligible independent confirmer available'],
      };
    }
    return {
      targetType,
      ruleLabel,
      majorityRequired: false,
      noConfirmationNeeded: false,
      minConfirmationsRequired: 1,
      targetUids: [candidate.uid],
      notifyUids: [candidate.uid],
      targetLabels: [`Person: ${candidate.displayName} (${candidate.uin})`],
    };
  }

  // 7 — Helped an Entity to do their Work -> Only the Entity Leader verifies or denies
  if (targetType === 'entity') {
    const entity =
      associations.find((a) => a.id === selectedEntityId) || associations[0];
    if (!entity) {
      return {
        targetType,
        ruleLabel,
        majorityRequired: false,
        noConfirmationNeeded: false,
        minConfirmationsRequired: 1,
        targetUids: [],
        notifyUids: [],
        targetLabels: ['No entity selected'],
      };
    }

    // Prefer the elected entity Leader; if submitter IS the leader, route to entity Creator (if distinct) or independent verifier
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
      return {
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
      };
    }

    const guard = pickIndependentGuardianUids({
      excludeUids: new Set([currentUser.uid]),
      users,
      peaceCandidates,
      city: entity.city || currentUser.city,
      country: entity.country || currentUser.country,
      needed: 1,
    });

    return {
      targetType,
      ruleLabel,
      majorityRequired: false,
      noConfirmationNeeded: false,
      minConfirmationsRequired: 1,
      antiCheatNote: 'Entity Leader Self-Review Guard: Routed to independent Peace/Admin verifier.',
      targetUids: guard.uids,
      notifyUids: guard.uids,
      targetLabels: guard.labels.length > 0 ? guard.labels : [`Entity Leader (${entity.name}) Required`],
    };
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

    return {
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
    };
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
      return {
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
      };
    }
    if (docProfile) {
      return {
        targetType,
        ruleLabel,
        majorityRequired: false,
        noConfirmationNeeded: false,
        minConfirmationsRequired: 1,
        targetUids: [docProfile.doctorUid],
        notifyUids: [docProfile.doctorUid],
        targetLabels: [`Verified Dr. ${docProfile.doctorName} (${docProfile.doctorUin})`],
      };
    }
    // Fallback to Admin/Peace Leader if no verified doctor exists in directory
    const fallback = pickIndependentGuardianUids({
      excludeUids: excludeSubmitter,
      users,
      peaceCandidates,
      city: currentUser.city,
      country: currentUser.country,
      needed: 1,
    });
    return {
      targetType,
      ruleLabel,
      majorityRequired: false,
      noConfirmationNeeded: false,
      minConfirmationsRequired: 1,
      antiCheatNote: 'No Verified Doctor in area; routed to Admin / Area Verifier.',
      targetUids: fallback.uids,
      notifyUids: fallback.uids,
      targetLabels: fallback.labels.length > 0 ? fallback.labels : ['Verified Doctor / Admin Required'],
    };
  }

  // 1 — I don't have work -> Tag all Entities in your city (no confirmation / 0 Karam minted; help request only)
  const cityEntities = associations.filter(
    (a) => a.city.toLowerCase() === currentUser.city.toLowerCase()
  );
  const effectiveEntities = cityEntities.length > 0 ? cityEntities : associations;
  const uids = Array.from(
    new Set(effectiveEntities.flatMap((a) => [a.leaderUid, ...a.memberUids]).filter((id) => Boolean(id) && id !== currentUser.uid))
  );
  return {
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
  };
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

  const isHelpSelf =
    fromUser.uid === toUser.uid &&
    (confirmationRes.noConfirmationNeeded || confirmationRes.targetType === 'doctor');

  if (fromUser.uid === toUser.uid && !isHelpSelf) {
    return {
      allowed: false,
      blockReason: 'Anti-Cheat: You cannot submit a Karam-earning Service Log for yourself.',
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

  let taggedUids = [...confirmationRes.targetUids].filter((uid) => uid !== fromUser.uid);
  const taggedLabels = [...confirmationRes.targetLabels];
  let minConfirmationsRequired = confirmationRes.minConfirmationsRequired || (confirmationRes.majorityRequired ? Math.floor(Math.max(1, taggedUids.length) / 2) + 1 : 1);
  const flagReasons: string[] = [];
  if (confirmationRes.antiCheatNote) flagReasons.push(confirmationRes.antiCheatNote);

  const sevenDaysAgo = Date.now() - 7 * 86400 * 1000;
  const fromAgeDays = (Date.now() - new Date(fromUser.createdAt || Date.now()).getTime()) / 86400000;
  const toAgeDays = (Date.now() - new Date(toUser.createdAt || Date.now()).getTime()) / 86400000;

  const recentPairLogs = recognitions.filter(
    (r) =>
      !r.isMock &&
      new Date(r.createdAt).getTime() >= sevenDaysAgo &&
      r.confirmationStatus !== 'Denied' &&
      ((r.fromUid === fromUser.uid && r.toUid === toUser.uid) ||
        (r.fromUid === toUser.uid && r.toUid === fromUser.uid))
  ).length;

  const isNewAccountPair = !fromUser.isVerified && (fromAgeDays < 7 || toAgeDays < 7);
  const isRepeatPair = recentPairLogs >= 2;
  const isHighValue = rawKaram >= 15;

  const isLeaderOnlyTarget =
    confirmationRes.targetType === 'area' || confirmationRes.targetType === 'entity';

  if (!confirmationRes.noConfirmationNeeded && (isHighValue || isRepeatPair || isNewAccountPair)) {
    if (isHighValue) flagReasons.push('High-Value Log (>=15 K): 24h escrow hold active.');
    if (isRepeatPair) flagReasons.push(`Repeat Pair Guard (${recentPairLogs} recent mutual logs in 7d): 24h audit hold active.`);
    if (isNewAccountPair) flagReasons.push('New-Account Guard (<7 days): 24h audit hold active.');

    if (!isLeaderOnlyTarget) {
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
    hold24Hours: isHighValue || isRepeatPair || isNewAccountPair,
    collusionFlagReason: flagReasons.length > 0 ? flagReasons.join(' ') : undefined,
  };
}

export function applyConfirmationVote(
  record: RecognitionRecord,
  voterUid: string,
  decision: 'confirm' | 'deny'
): RecognitionRecord {
  if (record.noConfirmationNeeded) return record;
  // Independent voters only (never the person being credited if self-submitted, or submitter on third-party log)
  const isBeneficiaryWorkLog = record.confirmationTargetType === 'beneficiary';
  if (!isBeneficiaryWorkLog && voterUid === record.fromUid) return record;
  if (isBeneficiaryWorkLog && (voterUid === record.fromUid || voterUid === record.toUid)) return record;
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
