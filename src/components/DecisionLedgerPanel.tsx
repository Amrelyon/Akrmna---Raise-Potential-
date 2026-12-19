import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  MessageSquarePlus,
  Scale,
  ThumbsDown,
  ThumbsUp,
  Plus,
  History,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { downloadCsv } from '../lib/exportUtils';
import type {
  DecisionEntry,
  DecisionEntryType,
  DecisionOpinion,
  DecisionVerdictStatus,
} from '../types/akrmna';

interface DecisionLedgerPanelProps {
  scope: 'platform' | 'association';
  associationId?: string;
  associationName?: string;
  canDecide: boolean;
  canParticipate: boolean;
  decisionMakerLabel?: string;
  participantLabel?: string;
  title?: string;
}

const ENTRY_TYPES: DecisionEntryType[] = ['Question', 'Problem', 'Solution', 'Suggestion'];
const VERDICT_OPTIONS: DecisionVerdictStatus[] = ['Approved / Implement', 'Needs Revision', 'Rejected'];

export const DecisionLedgerPanel: React.FC<DecisionLedgerPanelProps> = ({
  scope,
  associationId,
  associationName,
  canDecide,
  canParticipate,
  decisionMakerLabel = scope === 'association' ? 'Creator / Elected CEO' : 'Admin',
  participantLabel = scope === 'association' ? 'Association Members' : 'Users',
  title = scope === 'association' ? 'Association Decision Ledger' : 'Public Platform Decision Ledger',
}) => {
  const {
    currentUser,
    isSignedIn,
    requireAuth,
    decisionEntries,
    setDecisionEntries,
    syncRecordToFirestore,
    showToast,
  } = useAkrmna();

  const [entryType, setEntryType] = useState<DecisionEntryType>('Suggestion');
  const [entryTitle, setEntryTitle] = useState('');
  const [entryDesc, setEntryDesc] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [opinionInputs, setOpinionInputs] = useState<Record<string, string>>({});
  const [decisionDrafts, setDecisionDrafts] = useState<
    Record<string, { status: DecisionVerdictStatus; note: string }>
  >({});

  const scopedEntries = useMemo(
    () =>
      decisionEntries
        .filter((e) =>
          scope === 'platform'
            ? e.scope === 'platform'
            : e.scope === 'association' && e.associationId === associationId
        )
        .filter((e) => typeFilter === 'all' || e.type === typeFilter)
        .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt)),
    [decisionEntries, scope, associationId, typeFilter]
  );

  const persistEntry = async (updated: DecisionEntry) => {
    setDecisionEntries((prev) => {
      const exists = prev.some((e) => e.id === updated.id);
      return exists ? prev.map((e) => (e.id === updated.id ? updated : e)) : [updated, ...prev];
    });
    await syncRecordToFirestore(
      'decision_entry',
      updated.id,
      updated.title,
      updated,
      false,
      updated.authorUid
    );
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('submit a decision ledger entry')) return;
    if (!canParticipate) {
      showToast(`Only ${participantLabel.toLowerCase()} can add entries to this ledger.`, 'error');
      return;
    }
    const cleanTitle = entryTitle.trim();
    const cleanDesc = entryDesc.trim();
    if (!cleanTitle || !cleanDesc) {
      showToast('Enter both a title and description.', 'error');
      return;
    }
    const nowIso = new Date().toISOString();
    const item: DecisionEntry = {
      id: `dec-${scope === 'association' ? 'assoc' : 'plat'}-${Date.now()}`,
      scope,
      ...(scope === 'association' && associationId ? { associationId, associationName } : {}),
      type: entryType,
      title: cleanTitle.slice(0, 180),
      description: cleanDesc.slice(0, 1500),
      authorUid: currentUser.uid,
      authorUin: currentUser.uin,
      authorName: currentUser.displayName,
      opinions: [],
      status: 'Open',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await persistEntry(item);
    setEntryTitle('');
    setEntryDesc('');
    showToast(`${entryType} added to ${title}.`, 'success');
  };

  const handleAddOpinion = async (entry: DecisionEntry) => {
    if (!requireAuth('post an opinion')) return;
    if (!canParticipate) {
      showToast(`Only ${participantLabel.toLowerCase()} can submit opinions here.`, 'error');
      return;
    }
    const text = (opinionInputs[entry.id] || '').trim();
    if (!text) return;
    const opinion: DecisionOpinion = {
      id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorUid: currentUser.uid,
      authorUin: currentUser.uin,
      authorName: currentUser.displayName,
      text: text.slice(0, 1000),
      agreeUids: [],
      disagreeUids: [],
      createdAt: new Date().toISOString(),
    };
    const updated: DecisionEntry = {
      ...entry,
      opinions: [...entry.opinions, opinion],
      updatedAt: new Date().toISOString(),
    };
    await persistEntry(updated);
    setOpinionInputs((prev) => ({ ...prev, [entry.id]: '' }));
    showToast('Opinion added to decision entry.', 'success');
  };

  const handleVoteOpinion = async (
    entry: DecisionEntry,
    opinionId: string,
    vote: 'agree' | 'disagree'
  ) => {
    if (!requireAuth('vote on an opinion')) return;
    if (!canParticipate) {
      showToast(`Only ${participantLabel.toLowerCase()} can vote here.`, 'error');
      return;
    }
    const uid = currentUser.uid;
    const updatedOpinions = entry.opinions.map((op) => {
      if (op.id !== opinionId) return op;
      const agreeSet = new Set(op.agreeUids || []);
      const disagreeSet = new Set(op.disagreeUids || []);
      if (vote === 'agree') {
        if (agreeSet.has(uid)) agreeSet.delete(uid);
        else {
          agreeSet.add(uid);
          disagreeSet.delete(uid);
        }
      } else {
        if (disagreeSet.has(uid)) disagreeSet.delete(uid);
        else {
          disagreeSet.add(uid);
          agreeSet.delete(uid);
        }
      }
      return {
        ...op,
        agreeUids: Array.from(agreeSet),
        disagreeUids: Array.from(disagreeSet),
      };
    });
    await persistEntry({
      ...entry,
      opinions: updatedOpinions,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRecordDecision = async (entry: DecisionEntry) => {
    if (!requireAuth('record an official decision')) return;
    if (!canDecide) {
      showToast(`Only the ${decisionMakerLabel} can make or remake this decision.`, 'error');
      return;
    }
    const draft = decisionDrafts[entry.id] || {
      status: 'Approved / Implement' as DecisionVerdictStatus,
      note: '',
    };
    const cleanNote = draft.note.trim();
    if (!cleanNote) {
      showToast('Enter a decision note explaining your verdict.', 'error');
      return;
    }
    const nowIso = new Date().toISOString();
    const history = [...(entry.decisionHistory || [])];
    if (entry.officialDecision) {
      history.push({
        status: entry.officialDecision.status,
        note: entry.officialDecision.note,
        decidedByName: entry.officialDecision.decidedByName,
        decidedAt: entry.officialDecision.decidedAt,
        agreeCount: entry.officialDecision.agreeUids.length,
        disagreeCount: entry.officialDecision.disagreeUids.length,
      });
    }
    const updated: DecisionEntry = {
      ...entry,
      officialDecision: {
        status: draft.status,
        note: cleanNote.slice(0, 1000),
        decidedByUid: currentUser.uid,
        decidedByUin: currentUser.uin,
        decidedByName: currentUser.displayName,
        decidedAt: nowIso,
        agreeUids: [],
        disagreeUids: [],
      },
      decisionHistory: history,
      status: 'Decided',
      updatedAt: nowIso,
    };
    await persistEntry(updated);
    setDecisionDrafts((prev) => ({
      ...prev,
      [entry.id]: { status: draft.status, note: '' },
    }));
    showToast(
      entry.officialDecision ? 'Revised decision published for voting.' : 'Official decision published for voting.',
      'success'
    );
  };

  const handleVoteDecision = async (entry: DecisionEntry, vote: 'agree' | 'disagree') => {
    if (!entry.officialDecision) return;
    if (!requireAuth('vote on this official decision')) return;
    if (!canParticipate) {
      showToast(`Only ${participantLabel.toLowerCase()} can vote on this decision.`, 'error');
      return;
    }
    const uid = currentUser.uid;
    const agreeSet = new Set(entry.officialDecision.agreeUids || []);
    const disagreeSet = new Set(entry.officialDecision.disagreeUids || []);
    if (vote === 'agree') {
      if (agreeSet.has(uid)) agreeSet.delete(uid);
      else {
        agreeSet.add(uid);
        disagreeSet.delete(uid);
      }
    } else {
      if (disagreeSet.has(uid)) disagreeSet.delete(uid);
      else {
        disagreeSet.add(uid);
        agreeSet.delete(uid);
      }
    }
    const agreeArr = Array.from(agreeSet);
    const disagreeArr = Array.from(disagreeSet);
    const remakeRequired = disagreeArr.length > agreeArr.length;
    await persistEntry({
      ...entry,
      officialDecision: {
        ...entry.officialDecision,
        agreeUids: agreeArr,
        disagreeUids: disagreeArr,
      },
      status: remakeRequired ? 'Remake Required' : 'Decided',
      updatedAt: new Date().toISOString(),
    });
    if (remakeRequired) {
      showToast(
        `Disagree majority reached — ${decisionMakerLabel} must remake this decision.`,
        'info'
      );
    }
  };

  const handleDownloadGoogleSheetCsv = () => {
    const headers = [
      'Entry ID',
      'Scope',
      'Association',
      'Type',
      'Title',
      'Description',
      'Author UIN',
      'Author Name',
      'Entry Status',
      'Official Decision Status',
      'Official Decision Note',
      'Decided By',
      'Decision Agree Votes',
      'Decision Disagree Votes',
      'Decision Remake Required',
      'Opinion ID',
      'Opinion Author UIN',
      'Opinion Author Name',
      'Opinion Text',
      'Opinion Agree Votes',
      'Opinion Disagree Votes',
      'Opinion Score (Agree - Disagree)',
      'Opinion Approval %',
      'Updated At',
    ];
    const rows: unknown[][] = [];
    scopedEntries.forEach((entry) => {
      const decAgree = entry.officialDecision?.agreeUids.length || 0;
      const decDisagree = entry.officialDecision?.disagreeUids.length || 0;
      const remake = entry.officialDecision && decDisagree > decAgree ? 'YES - REMAKE REQUIRED' : 'NO';
      if (entry.opinions.length === 0) {
        rows.push([
          entry.id,
          entry.scope,
          entry.associationName || 'Platform',
          entry.type,
          entry.title,
          entry.description,
          entry.authorUin,
          entry.authorName,
          entry.status,
          entry.officialDecision?.status || 'Pending Decision',
          entry.officialDecision?.note || '',
          entry.officialDecision?.decidedByName || '',
          decAgree,
          decDisagree,
          remake,
          '',
          '',
          '',
          '',
          0,
          0,
          0,
          '0%',
          entry.updatedAt,
        ]);
      } else {
        entry.opinions.forEach((op) => {
          const ag = op.agreeUids.length;
          const dis = op.disagreeUids.length;
          const total = ag + dis;
          const score = ag - dis;
          const pct = total > 0 ? `${Math.round((ag / total) * 100)}%` : '0%';
          rows.push([
            entry.id,
            entry.scope,
            entry.associationName || 'Platform',
            entry.type,
            entry.title,
            entry.description,
            entry.authorUin,
            entry.authorName,
            entry.status,
            entry.officialDecision?.status || 'Pending Decision',
            entry.officialDecision?.note || '',
            entry.officialDecision?.decidedByName || '',
            decAgree,
            decDisagree,
            remake,
            op.id,
            op.authorUin,
            op.authorName,
            op.text,
            ag,
            dis,
            score,
            pct,
            entry.updatedAt,
          ]);
        });
      }
    });
    const slug =
      scope === 'association'
        ? `akrmna_assoc_${(associationName || associationId || 'ledger').toLowerCase().replace(/[^a-z0-9]+/g, '_')}_decision_ledger`
        : 'akrmna_platform_decision_ledger';
    downloadCsv(`${slug}.csv`, headers, rows);
    showToast('Google Sheet–ready CSV downloaded.', 'success');
  };

  return (
    <div className="ak-surface border border-[#C5A059] rounded-2xl p-4 sm:p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Scale className="w-5 h-5 text-[#C5A059] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h2 className="font-cinzel font-bold text-base sm:text-lg">{title}</h2>
            <p className="text-xs ak-text-muted">
              {participantLabel} submit questions, problems, solutions, or suggestions, post opinions, and vote Agree/Disagree.
              {' '}The <strong>{decisionMakerLabel}</strong> publishes the official decision — if Disagree exceeds Agree, the decision must be remade.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDownloadGoogleSheetCsv}
          className="px-3.5 py-2 rounded-lg ak-gold-btn text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Download Google Sheet (CSV)
        </button>
      </div>

      {/* Add new entry */}
      <form
        onSubmit={(e) => void handleAddEntry(e)}
        className="p-3.5 rounded-xl border border-[var(--ak-border)] space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="text-xs space-y-1 block">
            <span className="font-semibold">Entry Type</span>
            <select
              value={entryType}
              onChange={(e) => setEntryType(e.target.value as DecisionEntryType)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] text-xs focus:outline-none focus:border-[#C5A059]"
            >
              {ENTRY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs space-y-1 block sm:col-span-2">
            <span className="font-semibold">Title</span>
            <input
              type="text"
              value={entryTitle}
              onChange={(e) => setEntryTitle(e.target.value)}
              placeholder={`Add a ${entryType.toLowerCase()} for public review...`}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
              required
            />
          </label>
        </div>
        <textarea
          value={entryDesc}
          onChange={(e) => setEntryDesc(e.target.value)}
          rows={2}
          placeholder="Explain the question, problem, solution, or suggestion clearly..."
          className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
          required
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] ak-text-muted">
            {canParticipate
              ? 'Publicly visible in this ledger and included in the downloadable sheet.'
              : `Join as ${participantLabel.toLowerCase()} to contribute entries and votes.`}
          </span>
          <button
            type="submit"
            disabled={isSignedIn && !canParticipate}
            className="px-3.5 py-1.5 rounded-lg ak-gold-btn text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" /> Add Entry
          </button>
        </div>
      </form>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTypeFilter('all')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
            typeFilter === 'all' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
          }`}
        >
          All
        </button>
        {ENTRY_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
              typeFilter === t ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Ledger Entries */}
      <div className="space-y-4">
        {scopedEntries.length === 0 ? (
          <div className="text-center py-8 text-xs ak-text-muted border border-dashed border-[var(--ak-border)] rounded-xl">
            No decision entries yet. Be the first to submit a question, problem, solution, or suggestion.
          </div>
        ) : (
          scopedEntries.map((entry) => {
            const dec = entry.officialDecision;
            const decAgree = dec?.agreeUids.length || 0;
            const decDisagree = dec?.disagreeUids.length || 0;
            const needsRemake = Boolean(dec && decDisagree > decAgree);
            const myDecAgree = dec?.agreeUids.includes(currentUser.uid) || false;
            const myDecDisagree = dec?.disagreeUids.includes(currentUser.uid) || false;
            const draft = decisionDrafts[entry.id] || {
              status: dec?.status || 'Approved / Implement',
              note: '',
            };
            const sortedOpinions = [...entry.opinions].sort(
              (a, b) =>
                b.agreeUids.length - b.disagreeUids.length - (a.agreeUids.length - a.disagreeUids.length)
            );

            return (
              <div
                key={entry.id}
                className={`rounded-xl border p-4 space-y-3.5 ${
                  needsRemake
                    ? 'border-red-500/70 bg-red-500/5'
                    : dec
                      ? 'border-[#C5A059] bg-[#C5A059]/5'
                      : 'border-[var(--ak-border)]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#C5A059]/15 text-[#9C7A35]">
                        {entry.type}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                          needsRemake
                            ? 'bg-red-600 text-white'
                            : dec
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-gray-500/15 ak-text-muted'
                        }`}
                      >
                        {needsRemake ? 'Remake Decision Required' : entry.status}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm">{entry.title}</h3>
                    <p className="text-xs ak-text-muted whitespace-pre-wrap">{entry.description}</p>
                    <div className="text-[10px] ak-text-muted">
                      Submitted by <strong>{entry.authorName}</strong> ({entry.authorUin}) ·{' '}
                      {new Date(entry.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Opinions Table */}
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    <MessageSquarePlus className="w-3.5 h-3.5 text-[#B89246]" />
                    Opinions & Scores ({sortedOpinions.length})
                  </div>

                  {sortedOpinions.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border border-[var(--ak-border)]">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-[var(--ak-border)] bg-black/5 dark:bg-white/5 text-left">
                            <th className="p-2 font-semibold">Opinion</th>
                            <th className="p-2 font-semibold whitespace-nowrap">By</th>
                            <th className="p-2 font-semibold text-center whitespace-nowrap">Score</th>
                            <th className="p-2 font-semibold text-right whitespace-nowrap">Vote</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sortedOpinions.map((op) => {
                            const ag = op.agreeUids.length;
                            const dis = op.disagreeUids.length;
                            const total = ag + dis;
                            const score = ag - dis;
                            const pct = total > 0 ? Math.round((ag / total) * 100) : 0;
                            const myAg = op.agreeUids.includes(currentUser.uid);
                            const myDis = op.disagreeUids.includes(currentUser.uid);
                            return (
                              <tr key={op.id} className="border-b border-[var(--ak-border)] last:border-b-0">
                                <td className="p-2 min-w-[200px]">{op.text}</td>
                                <td className="p-2 whitespace-nowrap text-[11px] ak-text-muted">
                                  {op.authorName} ({op.authorUin})
                                </td>
                                <td className="p-2 text-center font-mono-num whitespace-nowrap">
                                  <span className={`font-bold ${score > 0 ? 'text-emerald-600' : score < 0 ? 'text-red-500' : ''}`}>
                                    {score > 0 ? `+${score}` : score}
                                  </span>
                                  <span className="text-[10px] ak-text-muted ml-1">({pct}%)</span>
                                </td>
                                <td className="p-2 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => void handleVoteOpinion(entry, op.id, 'agree')}
                                      className={`px-2 py-1 rounded border text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                                        myAg
                                          ? 'border-emerald-600 bg-emerald-600 text-white'
                                          : 'border-[var(--ak-border)] hover:border-emerald-600'
                                      }`}
                                    >
                                      <ThumbsUp className="w-3 h-3" /> {ag}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleVoteOpinion(entry, op.id, 'disagree')}
                                      className={`px-2 py-1 rounded border text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                                        myDis
                                          ? 'border-red-600 bg-red-600 text-white'
                                          : 'border-[var(--ak-border)] hover:border-red-600'
                                      }`}
                                    >
                                      <ThumbsDown className="w-3 h-3" /> {dis}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Add opinion input */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={opinionInputs[entry.id] || ''}
                      onChange={(e) => setOpinionInputs((prev) => ({ ...prev, [entry.id]: e.target.value }))}
                      placeholder="Share your opinion on this entry..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAddOpinion(entry)}
                      disabled={isSignedIn && !canParticipate}
                      className="px-3 py-1.5 rounded-lg border border-[#C5A059] text-xs font-semibold hover:bg-[#C5A059]/10 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      Post Opinion
                    </button>
                  </div>
                </div>

                {/* Official Decision & Public Ratification Vote */}
                <div className="p-3 rounded-xl border border-[var(--ak-border)] bg-black/5 dark:bg-white/5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      {needsRemake ? (
                        <AlertTriangle className="w-4 h-4 text-red-600" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-[#C5A059]" />
                      )}
                      <span>Official {decisionMakerLabel} Decision</span>
                    </div>
                    {dec && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleVoteDecision(entry, 'agree')}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            myDecAgree
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-[var(--ak-border)] hover:border-emerald-600'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" /> Agree ({decAgree})
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleVoteDecision(entry, 'disagree')}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            myDecDisagree
                              ? 'border-red-600 bg-red-600 text-white'
                              : 'border-[var(--ak-border)] hover:border-red-600'
                          }`}
                        >
                          <ThumbsDown className="w-3 h-3" /> Disagree ({decDisagree})
                        </button>
                      </div>
                    )}
                  </div>

                  {dec ? (
                    <div className="text-xs space-y-1">
                      <div>
                        <span className="font-bold text-[#9C7A35]">{dec.status}:</span> {dec.note}
                      </div>
                      <div className="text-[10px] ak-text-muted">
                        By {dec.decidedByName} ({dec.decidedByUin}) · {new Date(dec.decidedAt).toLocaleString()}
                      </div>
                      {needsRemake && (
                        <div className="text-xs font-semibold text-red-600 pt-1">
                          More users disagreed ({decDisagree}) than agreed ({decAgree}). The {decisionMakerLabel} must remake this decision.
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs ak-text-muted">
                      Awaiting decision from the {decisionMakerLabel}.
                    </p>
                  )}

                  {canDecide && (
                    <div className="pt-2 border-t border-[var(--ak-border)] space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setDecisionDrafts((prev) => ({
                              ...prev,
                              [entry.id]: { ...draft, status: e.target.value as DecisionVerdictStatus },
                            }))
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] text-xs focus:outline-none focus:border-[#C5A059]"
                        >
                          {VERDICT_OPTIONS.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={draft.note}
                          onChange={(e) =>
                            setDecisionDrafts((prev) => ({
                              ...prev,
                              [entry.id]: { ...draft, note: e.target.value },
                            }))
                          }
                          placeholder={needsRemake ? 'Enter revised decision...' : 'Explain your official decision...'}
                          className="sm:col-span-2 px-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRecordDecision(entry)}
                        className="px-3 py-1.5 rounded-lg ak-gold-btn text-xs font-semibold cursor-pointer"
                      >
                        {dec ? 'Remake Official Decision' : 'Publish Official Decision'}
                      </button>
                    </div>
                  )}

                  {entry.decisionHistory && entry.decisionHistory.length > 0 && (
                    <details className="text-[11px] ak-text-muted pt-1">
                      <summary className="cursor-pointer inline-flex items-center gap-1 font-semibold">
                        <History className="w-3 h-3" /> Previous Decision History ({entry.decisionHistory.length})
                      </summary>
                      <div className="mt-1.5 space-y-1 pl-3 border-l border-[var(--ak-border)]">
                        {entry.decisionHistory.map((h, idx) => (
                          <div key={idx}>
                            <strong>{h.status}</strong>: {h.note} ({h.agreeCount} agree / {h.disagreeCount} disagree) —{' '}
                            {h.decidedByName}, {new Date(h.decidedAt).toLocaleDateString()}
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
