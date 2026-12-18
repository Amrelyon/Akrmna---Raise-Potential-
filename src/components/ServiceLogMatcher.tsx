import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Globe2, ShieldCheck, Sparkles, Tag } from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { auth, authFetch } from '../lib/firebase';
import { APPRECIATION_SCALE } from '../data/seedData';
import {
  computeAvailabilityMatch,
  ONE_WORD_INDUSTRIES,
  parseThreeWords,
  resolveAppreciationConfirmation,
  VALID_SCOPE_WORDS,
} from '../lib/serviceMatcher';
import type { AreaScope } from '../types/akrmna';

interface ServiceLogMatcherProps {
  serviceWords: string;
  onServiceWordsChange: (val: string) => void;
  areaScope: AreaScope;
  onAreaScopeChange: (val: AreaScope) => void;
  noNeedInArea: boolean;
  onNoNeedInAreaChange: (val: boolean) => void;
  availability: number;
  onAvailabilityChange: (val: number) => void;
  appreciation: number;
  onAppreciationChange: (val: number) => void;
  selectedPersonUid: string;
  onSelectedPersonUidChange: (uid: string) => void;
  selectedEntityId: string;
  onSelectedEntityIdChange: (id: string) => void;
  selectedFamilyGroup: string;
  onSelectedFamilyGroupChange: (fam: string) => void;
  selectedDoctorUid: string;
  onSelectedDoctorUidChange: (uid: string) => void;
  extraSynonyms?: string[];
  onExtraSynonymsChange?: (syns: string[]) => void;
  compact?: boolean;
}

export const ServiceLogMatcher: React.FC<ServiceLogMatcherProps> = ({
  serviceWords,
  onServiceWordsChange,
  areaScope,
  onAreaScopeChange,
  noNeedInArea,
  onNoNeedInAreaChange,
  availability,
  onAvailabilityChange,
  appreciation,
  onAppreciationChange,
  selectedPersonUid,
  onSelectedPersonUidChange,
  selectedEntityId,
  onSelectedEntityIdChange,
  selectedFamilyGroup,
  onSelectedFamilyGroupChange,
  selectedDoctorUid,
  onSelectedDoctorUidChange,
  extraSynonyms: controlledSynonyms,
  onExtraSynonymsChange,
  compact = false,
}) => {
  const {
    currentUser,
    users,
    marketplaceListings,
    associations,
    doctorProfiles,
    mapPins,
    recognitions,
    rooms,
    peaceCandidates,
  } = useAkrmna();

  const [localSynonyms, setLocalSynonyms] = useState<string[]>([]);
  const [expandingMeaning, setExpandingMeaning] = useState(false);

  const extraSynonyms = controlledSynonyms ?? localSynonyms;
  const setExtraSynonyms = (syns: string[]) => {
    setLocalSynonyms(syns);
    onExtraSynonymsChange?.(syns);
  };

  const parsedWords = useMemo(() => parseThreeWords(serviceWords), [serviceWords]);

  // Structured 3-word helpers: Word 1 = Scope, Word 2 = 1-Word Industry, Word 3 = 1-Word Action
  const currentScopeWord: AreaScope = parsedWords.scopeWord || areaScope;
  const currentIndustryWord = parsedWords.industryWord || ONE_WORD_INDUSTRIES[3]; // default Health
  const currentActionWord = (parsedWords.words[2] || '').replace(/\s+/g, '');

  const runComputeMatch = (rawWords: string, scopeArg: AreaScope, allServeFlag: boolean) =>
    computeAvailabilityMatch({
      serviceWordsRaw: rawWords,
      areaScope: scopeArg,
      location: {
        country: currentUser.country,
        city: currentUser.city,
        district: currentUser.district,
        house: currentUser.familyGroup,
      },
      allPeopleServe: allServeFlag,
      extraSynonyms,
      users,
      marketplaceListings,
      associations,
      doctorProfiles,
      mapPins,
      recognitions,
      rooms,
    });

  const handleStructuredUpdate = (
    nextScope: AreaScope,
    nextIndustry: string,
    nextAction: string
  ) => {
    const cleanAction = nextAction.trim().split(/\s+/)[0] || '';
    onAreaScopeChange(nextScope);
    const composed = cleanAction
      ? `${nextScope} ${nextIndustry} ${cleanAction}`
      : `${nextScope} ${nextIndustry}`;
    onServiceWordsChange(composed);

    const nextMatch = runComputeMatch(composed, nextScope, noNeedInArea);
    onAvailabilityChange(nextMatch.computedScore);
  };

  useEffect(() => {
    if (!parsedWords.isValid || !auth.currentUser) {
      setExtraSynonyms([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        setExpandingMeaning(true);
        const res = await authFetch('/api/gemini/synonyms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ serviceWords: parsedWords.normalized }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { synonyms?: string[] };
        if (!cancelled && Array.isArray(data.synonyms)) {
          setExtraSynonyms(data.synonyms);
        }
      } catch {
        // Built-in semantic meaning dictionary remains active offline
      } finally {
        if (!cancelled) setExpandingMeaning(false);
      }
    }, 550);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [parsedWords.isValid, parsedWords.normalized]);

  const availMatch = useMemo(
    () =>
      computeAvailabilityMatch({
        serviceWordsRaw: serviceWords,
        areaScope: currentScopeWord,
        location: {
          country: currentUser.country,
          city: currentUser.city,
          district: currentUser.district,
          house: currentUser.familyGroup,
        },
        allPeopleServe: noNeedInArea,
        extraSynonyms,
        users,
        marketplaceListings,
        associations,
        doctorProfiles,
        mapPins,
        recognitions,
        rooms,
      }),
    [
      serviceWords,
      currentScopeWord,
      currentUser.country,
      currentUser.city,
      currentUser.district,
      currentUser.familyGroup,
      noNeedInArea,
      extraSynonyms,
      users,
      marketplaceListings,
      associations,
      doctorProfiles,
      mapPins,
      recognitions,
      rooms,
    ]
  );

  useEffect(() => {
    onAvailabilityChange(availMatch.computedScore);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsedWords.normalized, currentScopeWord, noNeedInArea, availMatch.computedScore]);

  const isAvailabilityOverridden = availability !== availMatch.computedScore;

  const confirmResolution = useMemo(
    () =>
      resolveAppreciationConfirmation({
        appreciationScore: appreciation,
        areaScope: currentScopeWord,
        currentUser,
        users,
        associations,
        doctorProfiles,
        peaceCandidates,
        selectedPersonUid,
        selectedEntityId,
        selectedFamilyGroup,
        selectedDoctorUid,
        selectedAvailability: availability,
        calculatedAvailability: availMatch.computedScore,
      }),
    [
      appreciation,
      currentScopeWord,
      currentUser,
      users,
      associations,
      doctorProfiles,
      peaceCandidates,
      selectedPersonUid,
      selectedEntityId,
      selectedFamilyGroup,
      selectedDoctorUid,
      availability,
      availMatch.computedScore,
    ]
  );

  const doctorsList = useMemo(() => {
    const byUid = new Map<string, { uid: string; label: string }>();
    for (const d of doctorProfiles) {
      byUid.set(d.doctorUid, {
        uid: d.doctorUid,
        label: `Dr. ${d.doctorName} (${d.doctorUin} · ${d.specialty})`,
      });
    }
    for (const u of users) {
      if (u.roles.includes('doctor') && !byUid.has(u.uid)) {
        byUid.set(u.uid, { uid: u.uid, label: `Dr. ${u.displayName} (${u.uin})` });
      }
    }
    return Array.from(byUid.values());
  }, [doctorProfiles, users]);

  const familyGroups = useMemo(() => {
    const set = new Set<string>();
    if (currentUser.familyGroup) set.add(currentUser.familyGroup);
    for (const u of users) {
      if (u.familyGroup) set.add(u.familyGroup);
    }
    return Array.from(set);
  }, [currentUser.familyGroup, users]);

  const authoritySubtitle = useMemo(() => {
    if (confirmResolution.noConfirmationNeeded) {
      return 'No confirmation needed — Help request';
    }
    if (confirmResolution.targetType === 'area') {
      return 'Area Leader verify or deny (Majority deny auto-reports to Admin)';
    }
    if (confirmResolution.targetType === 'entity') {
      return 'Entity Leader verify or deny (Majority deny auto-reports to Admin)';
    }
    if (confirmResolution.majorityRequired) {
      return 'Majority confirm or deny (Majority deny auto-reports to Admin)';
    }
    return 'Direct tagged confirmation';
  }, [confirmResolution.majorityRequired, confirmResolution.noConfirmationNeeded, confirmResolution.targetType]);

  return (
    <div className={`space-y-3 ${compact ? 'text-xs' : 'text-xs sm:text-sm'}`}>
      {/* 1. Formula Authentication Matcher for Availability (3 Structured Words: Scope + One-Word Industry + One-Word Action) */}
      <div className="p-3 rounded-xl bg-white/80 text-[#1A1610] border border-[#C5A059] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#8A6826] inline-flex items-center gap-1.5">
            <Globe2 className="w-3.5 h-3.5" /> Availability Matcher (Scope · Industry · Action)
          </span>
          <span
            className={`text-[11px] font-mono-num font-bold px-2 py-0.5 rounded ${
              parsedWords.isValid && parsedWords.hasValidScope && parsedWords.hasValidIndustry
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            {parsedWords.words.length}/3 Words
          </span>
        </div>

        {/* Structured 3-Word Builder */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label className="text-[11px] font-semibold block mb-1">1. Area Scope</label>
            <select
              value={currentScopeWord}
              onChange={(e) =>
                handleStructuredUpdate(
                  e.target.value as AreaScope,
                  currentIndustryWord,
                  currentActionWord || 'Care'
                )
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs"
            >
              {VALID_SCOPE_WORDS.map((sc) => (
                <option key={sc} value={sc}>
                  {sc}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold block mb-1">2. One-Word Industry (22)</label>
            <select
              value={currentIndustryWord}
              onChange={(e) =>
                handleStructuredUpdate(
                  currentScopeWord,
                  e.target.value,
                  currentActionWord || 'Service'
                )
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs"
            >
              {ONE_WORD_INDUSTRIES.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold block mb-1">3. One-Word Action</label>
            <input
              type="text"
              value={currentActionWord}
              onChange={(e) => {
                const oneWord = e.target.value.replace(/\s+/g, '');
                handleStructuredUpdate(currentScopeWord, currentIndustryWord, oneWord);
              }}
              placeholder="e.g. Care / Solar / Repair"
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs"
            />
          </div>
        </div>

        {/* Direct 3-Word Input */}
        <div>
          <label className="text-[11px] font-semibold block mb-1">
            3-Word Service Formula (Scope + Industry + Action — Matches Same Meaning)
          </label>
          <input
            type="text"
            value={serviceWords}
            onChange={(e) => {
              const raw = e.target.value;
              onServiceWordsChange(raw);
              const parsed = parseThreeWords(raw);
              const nextScope = parsed.scopeWord || currentScopeWord;
              if (parsed.scopeWord && parsed.scopeWord !== areaScope) {
                onAreaScopeChange(parsed.scopeWord);
              }
              const nextMatch = runComputeMatch(raw, nextScope, noNeedInArea);
              onAvailabilityChange(nextMatch.computedScore);
            }}
            placeholder="e.g. City Health Care"
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs font-mono-num"
          />
          {(!parsedWords.isValid || !parsedWords.hasValidScope || !parsedWords.hasValidIndustry) && (
            <p className="text-[11px] text-red-700 mt-1">
              Use 3 words: Area Scope (Global/Country/City/District/House) + One-Word Category + 1 Action word.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={noNeedInArea}
              onChange={(e) => {
                const checked = e.target.checked;
                onNoNeedInAreaChange(checked);
                if (checked) {
                  onAvailabilityChange(10);
                } else {
                  const nextMatch = runComputeMatch(serviceWords, currentScopeWord, false);
                  onAvailabilityChange(nextMatch.computedScore);
                }
              }}
            />
            All people serve it (Availability 10)
          </label>
          <button
            type="button"
            onClick={() => onAvailabilityChange(availMatch.computedScore)}
            className="px-2.5 py-1 rounded ak-gold-btn text-[11px] inline-flex items-center gap-1 cursor-pointer"
          >
            <CheckCircle2 className="w-3 h-3" /> Use Calculated Level ({availMatch.computedScore})
          </button>
        </div>

        <div className="p-2 rounded-lg bg-[#F8F3E6] border border-[#C5A059]/60 text-[11px] space-y-1">
          <p className="text-[10px] font-semibold text-[#6E521C]">
            Counted strictly by added Scope Word within Category ({currentIndustryWord}) &amp; Same-Meaning Action ({currentActionWord || 'Any'}):
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num">
            <span>
              House: <strong>{availMatch.houseCount}</strong> · District: <strong>{availMatch.districtCount}</strong> · City:{' '}
              <strong>{availMatch.cityCount}</strong> · Country: <strong>{availMatch.countryCount}</strong> · Global:{' '}
              <strong>{availMatch.globalCount}</strong>
            </span>
            <span className="font-bold text-[#8A6826]">
              Calculated: {availMatch.computedScore}/10 · Selected: {availability}/10
            </span>
          </div>
          <p className="opacity-85">
            {availMatch.scaleLabel}
            {availMatch.coverageDetail ? ` · ${availMatch.coverageDetail}` : ''}
            {availMatch.matchedLabels.length > 0
              ? ` · In ${availMatch.areaScope}: ${availMatch.matchedLabels.slice(0, 3).join(', ')}${
                  availMatch.matchedLabels.length > 3 ? ` +${availMatch.matchedLabels.length - 3} more` : ''
                }`
              : ''}
          </p>
          {(availMatch.matchedMeaningTerms.length > 0 || expandingMeaning) && (
            <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[10px] text-[#6E521C]">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>Action same-meaning matches{expandingMeaning ? ' (expanding...)' : ''}:</span>
              {availMatch.matchedMeaningTerms.map((term) => (
                <span key={term} className="px-1.5 py-0.5 rounded bg-white/90 border border-[#C5A059]/60 font-medium">
                  {term}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* All 10 Levels of Availability — Calculated Level Auto-Selected, Overrides Require Area Leader Approval */}
        <div className="p-2.5 rounded-lg bg-white border border-[#C5A059]/70 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-[#8A6826]">
              10 Levels of Availability (Calculated Level Auto-Selected)
            </span>
            {isAvailabilityOverridden && (
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-400 font-bold text-[10px]">
                Override Selected — Needs Area Leader Approval
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-1 max-h-48 overflow-y-auto pr-0.5">
            {availMatch.allLevels.map((lvl) => {
              const isCalculated = lvl.value === availMatch.computedScore;
              const isSelected = lvl.value === availability;
              return (
                <button
                  key={lvl.value}
                  type="button"
                  onClick={() => onAvailabilityChange(lvl.value)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 cursor-pointer transition ${
                    isSelected
                      ? isCalculated
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-semibold'
                        : 'bg-amber-50 border-amber-500 text-amber-950 font-semibold'
                      : isCalculated
                        ? 'bg-[#F8F3E6] border-[#C5A059] text-[#1A1610]'
                        : 'bg-white border-neutral-200 text-[#1A1610] hover:border-[#C5A059]'
                  }`}
                >
                  <span className="leading-snug">{lvl.label}</span>
                  <span className="shrink-0 flex items-center gap-1">
                    {isCalculated && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold">
                        Calculated
                      </span>
                    )}
                    {isSelected && (
                      <span className="px-1.5 py-0.5 rounded bg-[#1A1610] text-[#E6D2A2] text-[9px] font-bold">
                        Selected
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          {isAvailabilityOverridden && (
            <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-2.5 py-1.5 font-medium">
              Area Leader Approval Required: You selected Level {availability} instead of the calculated Level{' '}
              {availMatch.computedScore} ({confirmResolution.areaLeaderApprovalLabel || `${currentScopeWord} Area Leader`}).
            </p>
          )}
        </div>
      </div>

      {/* 2. Formula Authentication Matcher for Appreciation (1-10 Scale + Majority / Direct / No Confirmation) */}
      <div className="p-3 rounded-xl bg-white/80 text-[#1A1610] border border-[#C5A059] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#8A6826] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> Appreciation Authentication Matcher
          </span>
          <span className="text-[11px] font-mono-num font-semibold text-[#8A6826]">
            Level {appreciation}/10
          </span>
        </div>

        <div>
          <label className="text-[11px] font-semibold block mb-1">
            Recipient Appreciation Scale (1–10)
          </label>
          <select
            value={appreciation}
            onChange={(e) => onAppreciationChange(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#C5A059] bg-white text-[#1A1610] text-xs"
          >
            {APPRECIATION_SCALE.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </div>

        {/* Dynamic Confirmation Target Picker */}
        <div className="p-2.5 rounded-lg bg-[#F8F3E6] border border-[#C5A059]/60 space-y-2 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-1 font-bold text-[#8A6826]">
            <span className="inline-flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" />
              {confirmResolution.ruleLabel}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-[#C5A059]/70">
              {authoritySubtitle}
            </span>
          </div>

          {confirmResolution.targetType === 'person' && (
            <label className="block space-y-1">
              <span className="font-medium">
                Select Person to Tag for Confirmation (Optional if Absent / Not Yet Joined)
              </span>
              <select
                value={selectedPersonUid}
                onChange={(e) => onSelectedPersonUidChange(e.target.value)}
                className="w-full px-2 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610]"
              >
                <option value="">
                  — Person Absent / Not Yet on Platform (Save in Unverified Karam &amp; Tag Later) —
                </option>
                {users
                  .filter((u) => u.uid !== currentUser.uid && !u.isBlocked)
                  .map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.uin} · {u.city})
                    </option>
                  ))}
              </select>
            </label>
          )}

          {confirmResolution.targetType === 'entity' && (
            <label className="block space-y-1">
              <span className="font-medium">Select Entity (Only Entity Leader Verifies or Denies)</span>
              <select
                value={selectedEntityId}
                onChange={(e) => onSelectedEntityIdChange(e.target.value)}
                className="w-full px-2 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610]"
              >
                {associations.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.city} · Leader: {a.leaderName})
                  </option>
                ))}
              </select>
            </label>
          )}

          {confirmResolution.targetType === 'family' && (
            <label className="block space-y-1">
              <span className="font-medium">Select Family to Tag (Majority Confirm or Deny)</span>
              <select
                value={selectedFamilyGroup}
                onChange={(e) => onSelectedFamilyGroupChange(e.target.value)}
                className="w-full px-2 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610]"
              >
                {familyGroups.map((fam) => (
                  <option key={fam} value={fam}>
                    {fam}
                  </option>
                ))}
              </select>
            </label>
          )}

          {confirmResolution.targetType === 'doctor' && (
            <label className="block space-y-1">
              <span className="font-medium">Select Doctor to Tag for Confirmation</span>
              <select
                value={selectedDoctorUid}
                onChange={(e) => onSelectedDoctorUidChange(e.target.value)}
                className="w-full px-2 py-1.5 rounded border border-[#C5A059] bg-white text-[#1A1610]"
              >
                {doctorsList.map((d) => (
                  <option key={d.uid} value={d.uid}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="flex flex-wrap gap-1 pt-0.5">
            <span className="opacity-75">
              {confirmResolution.noConfirmationNeeded ? 'Tagged for Help:' : 'Tagged Verifier:'}
            </span>
            {confirmResolution.targetLabels.map((lbl, idx) => (
              <span
                key={`${lbl}-${idx}`}
                className="px-2 py-0.5 rounded bg-[#C5A059]/25 border border-[#C5A059] font-semibold"
              >
                {lbl}
              </span>
            ))}
          </div>

          {confirmResolution.targetUids.length === 0 && !confirmResolution.noConfirmationNeeded && (
            <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-2.5 py-1.5 font-medium">
              No person tagged yet — this will be saved in Unverified Karam (cannot be spent/dealt until you tag them later and they confirm).
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
