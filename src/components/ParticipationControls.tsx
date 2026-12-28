import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  FileText,
  Flag,
  History,
  Image as ImageIcon,
  ListOrdered,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Video,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import type { EditLogEntry, MediaAttachment, NavSection, StepGuideItem } from '../types/akrmna';
import { MediaAttachmentFields } from './MediaBlock';
import { PostShareBookmarkActions } from './PostShareBookmarkActions';
import {
  cleanMedia,
  cleanSteps,
  computeChangedFields,
  formatMetadataLabel,
  buildSnapshot,
  getSnapshotFallbackText,
} from '../lib/editHistory';

export type EditableExtraFieldType = 'text' | 'number' | 'textarea' | 'select' | 'checkbox';

export interface EditableExtraField {
  key: string;
  label: string;
  type: EditableExtraFieldType;
  value: string | number | boolean;
  options?: { value: string; label: string }[];
  placeholder?: string;
  helpText?: string;
  step?: string;
  min?: number;
}

export interface FullEditPayload {
  title?: string;
  media: MediaAttachment;
  steps?: StepGuideItem[];
  extraFields?: Record<string, string | number | boolean>;
  summary: string;
  changedFields: string[];
}

interface ParticipationControlsProps {
  isOwner: boolean;
  isAdmin: boolean;
  allowAdminEdit?: boolean;
  hasChildParticipation?: boolean;
  editLog?: EditLogEntry[];
  initialTitle?: string;
  titleLabel?: string;
  initialMedia?: MediaAttachment;
  initialSteps?: StepGuideItem[];
  initialExtraFields?: EditableExtraField[];
  extraMetadata?: Record<string, string | number | boolean>;
  showStepsCost?: boolean;
  showStepsTechnical?: boolean;
  editButtonLabel?: string;
  textLabel?: string;
  textPlaceholder?: string;
  onSaveEdit?: (nextMedia: MediaAttachment, editSummary: string, nextTitle?: string) => void;
  onSaveFullEdit?: (payload: FullEditPayload) => void;
  onRestoreVersion?: (entry: EditLogEntry, index: number) => void;
  onDelete?: () => void;
  onReport?: (reason: string) => void;
  compact?: boolean;
  shareSection?: NavSection;
  shareItemId?: string;
  shareTab?: string;
  shareTitle?: string;
  shareSummary?: string;
}

export const ParticipationControls: React.FC<ParticipationControlsProps> = ({
  isOwner,
  isAdmin,
  allowAdminEdit = true,
  hasChildParticipation = false,
  editLog = [],
  initialTitle,
  titleLabel = 'Title',
  initialMedia,
  initialSteps,
  initialExtraFields,
  extraMetadata,
  showStepsCost = false,
  showStepsTechnical = false,
  editButtonLabel,
  textLabel,
  textPlaceholder = 'Edit full text / description...',
  onSaveEdit,
  onSaveFullEdit,
  onRestoreVersion,
  onDelete,
  onReport,
  compact = false,
  shareSection,
  shareItemId,
  shareTab,
  shareTitle,
  shareSummary,
}) => {
  const { isSignedIn, requireAuth, activeSection } = useAkrmna();
  const [editing, setEditing] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [expandedVersionIdx, setExpandedVersionIdx] = useState<number | null>(null);

  const [titleDraft, setTitleDraft] = useState(initialTitle || '');
  const [mediaDraft, setMediaDraft] = useState<MediaAttachment>(initialMedia || {});
  const [stepsDraft, setStepsDraft] = useState<StepGuideItem[]>([]);
  const [extraDraft, setExtraDraft] = useState<Record<string, string | number | boolean>>({});
  const [summaryDraft, setSummaryDraft] = useState('');

  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('Nudity');

  const canEdit = isSignedIn && (isOwner || (allowAdminEdit && isAdmin)) && Boolean(onSaveFullEdit || onSaveEdit);
  const canUserDelete = isSignedIn && (isAdmin || (isOwner && !hasChildParticipation));

  const openEditor = () => {
    setTitleDraft(initialTitle || '');
    setMediaDraft({
      text: initialMedia?.text || '',
      videoUrl: initialMedia?.videoUrl || '',
      imageUrl: initialMedia?.imageUrl || '',
      documentUrl: initialMedia?.documentUrl || '',
      linkUrl: initialMedia?.linkUrl || '',
    });
    if (initialSteps !== undefined) {
      setStepsDraft(
        initialSteps.map((s, idx) => ({
          ...s,
          id: s.id || `step_${Date.now()}_${idx}`,
          stepNumber: idx + 1,
        }))
      );
    }
    if (initialExtraFields && initialExtraFields.length > 0) {
      const nextExtra: Record<string, string | number | boolean> = {};
      for (const f of initialExtraFields) {
        nextExtra[f.key] = f.value;
      }
      setExtraDraft(nextExtra);
    } else {
      setExtraDraft({});
    }
    setSummaryDraft('');
    setEditing(true);
    setHistoryOpen(false);
  };

  const addStep = () => {
    setStepsDraft((prev) => [
      ...prev,
      {
        id: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        stepNumber: prev.length + 1,
        title: `Step ${prev.length + 1}`,
        text: '',
        videoUrl: '',
        imageUrl: '',
        documentUrl: '',
        linkUrl: '',
      },
    ]);
  };

  const updateStep = (index: number, patch: Partial<StepGuideItem>) => {
    setStepsDraft((prev) =>
      prev.map((step, idx) => (idx === index ? { ...step, ...patch } : step))
    );
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    setStepsDraft((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next.map((s, idx) => ({ ...s, stepNumber: idx + 1 }));
    });
  };

  const removeStep = (index: number) => {
    setStepsDraft((prev) =>
      prev.filter((_, idx) => idx !== index).map((s, idx) => ({ ...s, stepNumber: idx + 1 }))
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedNextMedia = cleanMedia(mediaDraft);
    const cleanedNextTitle = initialTitle !== undefined ? titleDraft.trim() : undefined;
    const cleanedNextSteps = initialSteps !== undefined ? cleanSteps(stepsDraft) : undefined;

    const prevMeta: Record<string, string | number | boolean> = { ...(extraMetadata || {}) };
    const nextMeta: Record<string, string | number | boolean> = { ...(extraMetadata || {}) };
    if (initialExtraFields) {
      for (const f of initialExtraFields) {
        prevMeta[f.label] = f.value;
        nextMeta[f.label] = extraDraft[f.key] ?? '';
      }
    }

    const prevSnapshot = buildSnapshot({
      title: initialTitle,
      media: initialMedia,
      steps: initialSteps,
      metadata: Object.keys(prevMeta).length > 0 ? prevMeta : undefined,
    });
    const nextSnapshot = buildSnapshot({
      title: cleanedNextTitle,
      media: cleanedNextMedia,
      steps: cleanedNextSteps,
      metadata: Object.keys(nextMeta).length > 0 ? nextMeta : undefined,
    });
    const changedFields = computeChangedFields(prevSnapshot, nextSnapshot);
    const autoSummary =
      changedFields.length > 0
        ? `Updated ${changedFields.join(', ')}`
        : 'Updated content & attachments';
    const finalSummary = summaryDraft.trim() || autoSummary;

    if (onSaveFullEdit) {
      onSaveFullEdit({
        title: cleanedNextTitle,
        media: cleanedNextMedia,
        steps: cleanedNextSteps,
        extraFields: initialExtraFields ? { ...extraDraft } : undefined,
        summary: finalSummary,
        changedFields,
      });
    } else if (onSaveEdit) {
      onSaveEdit(cleanedNextMedia, finalSummary, cleanedNextTitle);
    }

    setEditing(false);
  };

  const hasExtendedEditor = Boolean(
    (initialSteps !== undefined) || (initialExtraFields && initialExtraFields.length > 0)
  );
  const resolvedEditLabel = editButtonLabel || (hasExtendedEditor ? 'Edit All' : 'Edit');

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {shareItemId && (
          <PostShareBookmarkActions
            section={shareSection || activeSection}
            itemId={shareItemId}
            tab={shareTab}
            title={shareTitle || initialTitle || 'Akrmna Post'}
            summary={shareSummary || initialMedia?.text}
            compact={compact}
          />
        )}

        {canEdit && (
          <button
            type="button"
            onClick={openEditor}
            className={`${compact ? 'px-2 py-1' : 'px-2.5 py-1'} rounded-lg border border-[var(--ak-border)] inline-flex items-center gap-1 cursor-pointer hover:border-[#C5A059]`}
            title="Edit all details, steps, videos & record previous version in history log"
          >
            <Edit3 className="w-3 h-3" /> {resolvedEditLabel}
          </button>
        )}

        {onDelete && canUserDelete && (
          <button
            type="button"
            onClick={onDelete}
            className={`${compact ? 'px-2 py-1' : 'px-2.5 py-1'} rounded-lg border border-red-400 text-red-500 inline-flex items-center gap-1 cursor-pointer hover:bg-red-500/10`}
            title={isAdmin ? 'Admin Delete' : 'Delete (no replies/participation yet)'}
          >
            <Trash2 className="w-3 h-3" /> {isAdmin && !isOwner ? 'Admin Delete' : 'Delete'}
          </button>
        )}

        {isSignedIn && onDelete && isOwner && !isAdmin && hasChildParticipation && (
          <span
            className="px-2 py-1 rounded-lg border border-[var(--ak-border)] opacity-55 inline-flex items-center gap-1 text-[11px]"
            title="Cannot delete because others have participated (replies, votes, or deals exist)"
          >
            <Lock className="w-3 h-3" /> Locked (Has Participation)
          </span>
        )}

        {onReport && (
          <button
            type="button"
            onClick={() => {
              if (!requireAuth('report inappropriate content')) return;
              setReporting((r) => !r);
            }}
            className={`${compact ? 'px-2 py-1' : 'px-2.5 py-1'} rounded-lg border border-[var(--ak-border)] inline-flex items-center gap-1 cursor-pointer opacity-75 hover:opacity-100`}
            title="Report nudity or bad language"
          >
            <Flag className="w-3 h-3 text-amber-500" /> Report
          </button>
        )}

        {editLog.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setHistoryOpen((prev) => !prev);
              setEditing(false);
            }}
            className={`${compact ? 'px-2 py-1' : 'px-2.5 py-1'} rounded-lg border ${
              historyOpen ? 'border-[#C5A059] bg-[#C5A059]/10' : 'border-[var(--ak-border)]'
            } inline-flex items-center gap-1 cursor-pointer opacity-90 hover:border-[#C5A059]`}
            title="View full edit history and previous versions"
          >
            <History className="w-3 h-3 text-[#C5A059]" /> History ({editLog.length})
          </button>
        )}
      </div>

      {/* Full Edit History & Previous Version Viewer */}
      {historyOpen && editLog.length > 0 && (
        <div className="rounded-xl border border-[#C5A059]/50 bg-[var(--ak-surface)] p-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--ak-border)] pb-2">
            <div className="flex items-center gap-1.5 font-bold">
              <History className="w-3.5 h-3.5 text-[#C5A059]" />
              Version History ({editLog.length} {editLog.length === 1 ? 'revision' : 'revisions'})
            </div>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="px-2 py-0.5 rounded border border-[var(--ak-border)] text-[11px] cursor-pointer hover:border-[#C5A059]"
            >
              Close
            </button>
          </div>

          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {[...editLog].map((entry, originalIdx) => ({ entry, originalIdx })).reverse().map(({ entry, originalIdx }) => {
              const snap = entry.previousSnapshot;
              const prevText = getSnapshotFallbackText(entry);
              const isExpanded = expandedVersionIdx === originalIdx;
              const hasSnapshotDetails = Boolean(
                snap && (
                  snap.title !== undefined ||
                  prevText ||
                  snap.media?.videoUrl ||
                  snap.media?.imageUrl ||
                  snap.media?.documentUrl ||
                  snap.media?.linkUrl ||
                  (snap.steps && snap.steps.length > 0) ||
                  (snap.metadata && Object.keys(snap.metadata).length > 0)
                )
              );

              return (
                <div
                  key={`${entry.editedAt}_${originalIdx}`}
                  className="rounded-lg border border-[var(--ak-border)] bg-[var(--ak-bg)] p-2.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <p className="font-semibold flex flex-wrap items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-[#C5A059]/20 text-[#9A742B] dark:text-[#E5C57B] font-bold text-[10px]">
                          Before edit #{originalIdx + 1}
                        </span>
                        <span>{entry.editorName}</span>
                        {entry.editorUin && <span className="opacity-65">({entry.editorUin})</span>}
                        <span className="opacity-60 font-normal">
                          · {new Date(entry.editedAt).toLocaleString()}
                        </span>
                      </p>
                      <p className="opacity-85">{entry.summary}</p>
                      {entry.changedFields && entry.changedFields.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {entry.changedFields.map((field) => (
                            <span
                              key={field}
                              className="px-1.5 py-0.5 rounded border border-[#C5A059]/40 bg-[#C5A059]/10 text-[10px] font-medium"
                            >
                              {field}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {(hasSnapshotDetails || prevText) && (
                        <button
                          type="button"
                          onClick={() => setExpandedVersionIdx(isExpanded ? null : originalIdx)}
                          className="px-2 py-1 rounded border border-[#C5A059]/50 text-[11px] inline-flex items-center gap-1 cursor-pointer hover:bg-[#C5A059]/10"
                        >
                          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          {isExpanded ? 'Hide Previous' : 'View Previous'}
                        </button>
                      )}
                      {canEdit && onRestoreVersion && snap && (
                        <button
                          type="button"
                          onClick={() => {
                            onRestoreVersion(entry, originalIdx);
                            setHistoryOpen(false);
                          }}
                          className="px-2 py-1 rounded bg-[#C5A059] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:brightness-105"
                          title="Restore this previous version (current version will be saved in history first)"
                        >
                          <RotateCcw className="w-3 h-3" /> Restore
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-2 pt-2 border-t border-[var(--ak-border)] space-y-2 text-[11px]">
                      {snap?.title !== undefined && (
                        <div>
                          <span className="font-semibold opacity-70">Previous Title: </span>
                          <span className="font-bold">{snap.title || '(empty)'}</span>
                        </div>
                      )}

                      {prevText && (
                        <div className="space-y-0.5">
                          <p className="font-semibold opacity-70">Previous Description / Text:</p>
                          <div className="whitespace-pre-wrap rounded border border-[var(--ak-border)] bg-[var(--ak-surface)] p-2 leading-relaxed">
                            {prevText}
                          </div>
                        </div>
                      )}

                      {(snap?.media?.videoUrl ||
                        snap?.media?.imageUrl ||
                        snap?.media?.documentUrl ||
                        snap?.media?.linkUrl) && (
                        <div className="space-y-1">
                          <p className="font-semibold opacity-70">Previous Attachments:</p>
                          <div className="flex flex-wrap gap-2">
                            {snap.media.videoUrl && (
                              <a
                                href={snap.media.videoUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#C5A059]/40 bg-[var(--ak-surface)] hover:border-[#C5A059] break-all"
                              >
                                <Video className="w-3 h-3 text-[#C5A059] shrink-0" />
                                Video: {snap.media.videoUrl}
                              </a>
                            )}
                            {snap.media.imageUrl && (
                              <a
                                href={snap.media.imageUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#C5A059]/40 bg-[var(--ak-surface)] hover:border-[#C5A059] break-all"
                              >
                                <ImageIcon className="w-3 h-3 text-[#C5A059] shrink-0" />
                                Image: {snap.media.imageUrl}
                              </a>
                            )}
                            {snap.media.documentUrl && (
                              <a
                                href={snap.media.documentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#C5A059]/40 bg-[var(--ak-surface)] hover:border-[#C5A059] break-all"
                              >
                                <FileText className="w-3 h-3 text-[#C5A059] shrink-0" />
                                Document: {snap.media.documentUrl}
                              </a>
                            )}
                            {snap.media.linkUrl && (
                              <a
                                href={snap.media.linkUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#C5A059]/40 bg-[var(--ak-surface)] hover:border-[#C5A059] break-all"
                              >
                                <ExternalLink className="w-3 h-3 text-[#C5A059] shrink-0" />
                                Link: {snap.media.linkUrl}
                              </a>
                            )}
                          </div>
                        </div>
                      )}

                      {snap?.metadata && Object.keys(snap.metadata).length > 0 && (
                        <div className="space-y-1">
                          <p className="font-semibold opacity-70">Previous Details:</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {Object.entries(snap.metadata).map(([k, v]) => (
                              <div
                                key={k}
                                className="rounded border border-[var(--ak-border)] bg-[var(--ak-surface)] px-2 py-1 flex items-start justify-between gap-2"
                              >
                                <span className="opacity-65 font-medium">{formatMetadataLabel(k)}:</span>
                                <span className="font-semibold text-right break-words">
                                  {typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {snap?.steps && snap.steps.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="font-semibold opacity-70 flex items-center gap-1">
                            <ListOrdered className="w-3.5 h-3.5 text-[#C5A059]" />
                            Previous Steps ({snap.steps.length}):
                          </p>
                          <div className="space-y-1.5">
                            {snap.steps.map((s, sIdx) => (
                              <div
                                key={s.id || sIdx}
                                className="rounded border border-[var(--ak-border)] bg-[var(--ak-surface)] p-2 space-y-1"
                              >
                                <p className="font-bold">
                                  Step {s.stepNumber || sIdx + 1}: {s.title}
                                </p>
                                {s.text && <p className="whitespace-pre-wrap opacity-85">{s.text}</p>}
                                <div className="flex flex-wrap gap-2 text-[10px]">
                                  {s.videoUrl && (
                                    <a href={s.videoUrl} target="_blank" rel="noreferrer" className="text-[#C5A059] underline break-all">
                                      Video: {s.videoUrl}
                                    </a>
                                  )}
                                  {s.imageUrl && (
                                    <a href={s.imageUrl} target="_blank" rel="noreferrer" className="text-[#C5A059] underline break-all">
                                      Image: {s.imageUrl}
                                    </a>
                                  )}
                                  {s.documentUrl && (
                                    <a href={s.documentUrl} target="_blank" rel="noreferrer" className="text-[#C5A059] underline break-all">
                                      Doc: {s.documentUrl}
                                    </a>
                                  )}
                                  {s.linkUrl && (
                                    <a href={s.linkUrl} target="_blank" rel="noreferrer" className="text-[#C5A059] underline break-all">
                                      Link: {s.linkUrl}
                                    </a>
                                  )}
                                  {s.estimatedCost !== undefined && (
                                    <span className="opacity-75">Est. Cost: {s.estimatedCost} Karam</span>
                                  )}
                                  {s.estimatedCostUsd !== undefined && (
                                    <span className="opacity-75">(${s.estimatedCostUsd})</span>
                                  )}
                                  {s.measurement && <span className="opacity-75">Size/Measure: {s.measurement}</span>}
                                  {s.tools && <span className="opacity-75">Tools: {s.tools}</span>}
                                  {s.materials && <span className="opacity-75">Materials: {s.materials}</span>}
                                  {s.warnings && <span className="text-amber-600">Warning: {s.warnings}</span>}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {reporting && onReport && (
        <div className="ak-gold-container-soft rounded-xl p-2.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold">Report Violation:</span>
          <select
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            className="px-2 py-1 rounded border border-[#C5A059] bg-white text-[#1A1610]"
          >
            <option value="Nudity">Nudity / Explicit Content</option>
            <option value="Bad Language">Bad Language / Profanity</option>
            <option value="Harmful / Misleading">Harmful / Policy Violation</option>
          </select>
          <button
            type="button"
            onClick={() => {
              onReport(reportReason);
              setReporting(false);
            }}
            className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold cursor-pointer"
          >
            Submit Report
          </button>
          <button
            type="button"
            onClick={() => setReporting(false)}
            className="px-2 py-1 rounded border border-[#C5A059] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Full-Field Inline Editor */}
      {editing && (onSaveFullEdit || onSaveEdit) && (
        <form onSubmit={handleSave} className="ak-gold-container rounded-xl p-3.5 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold">
              Edit Everything (Previous Version Saved Automatically in History Log)
            </p>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-2 py-0.5 rounded border border-[#C5A059]/60 cursor-pointer text-[11px]"
            >
              Close
            </button>
          </div>

          {initialTitle !== undefined && (
            <label className="block space-y-1">
              <span className="font-semibold opacity-80">{titleLabel}</span>
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                placeholder={titleLabel}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
              />
            </label>
          )}

          {initialExtraFields && initialExtraFields.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {initialExtraFields.map((field) => {
                const currentValue = extraDraft[field.key];
                if (field.type === 'checkbox') {
                  return (
                    <label
                      key={field.key}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#C5A059]/50 bg-white/70 text-[#1A1610] cursor-pointer sm:col-span-2"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(currentValue)}
                        onChange={(e) =>
                          setExtraDraft((prev) => ({ ...prev, [field.key]: e.target.checked }))
                        }
                      />
                      <span className="font-semibold">{field.label}</span>
                      {field.helpText && <span className="opacity-65 text-[11px]">({field.helpText})</span>}
                    </label>
                  );
                }

                if (field.type === 'select') {
                  return (
                    <label key={field.key} className="block space-y-1">
                      <span className="font-semibold opacity-80">{field.label}</span>
                      <select
                        value={String(currentValue ?? '')}
                        onChange={(e) =>
                          setExtraDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                      >
                        {(field.options || []).map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                }

                if (field.type === 'textarea') {
                  return (
                    <label key={field.key} className="block space-y-1 sm:col-span-2">
                      <span className="font-semibold opacity-80">{field.label}</span>
                      <textarea
                        rows={2}
                        value={String(currentValue ?? '')}
                        placeholder={field.placeholder}
                        onChange={(e) =>
                          setExtraDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                      />
                    </label>
                  );
                }

                return (
                  <label key={field.key} className="block space-y-1">
                    <span className="font-semibold opacity-80">{field.label}</span>
                    <input
                      type={field.type}
                      step={field.step}
                      min={field.min}
                      value={currentValue === undefined ? '' : String(currentValue)}
                      placeholder={field.placeholder}
                      onChange={(e) =>
                        setExtraDraft((prev) => ({
                          ...prev,
                          [field.key]:
                            field.type === 'number'
                              ? e.target.value === ''
                                ? ''
                                : Number(e.target.value)
                              : e.target.value,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
                    />
                  </label>
                );
              })}
            </div>
          )}

          <div className="space-y-1">
            {textLabel && <p className="font-semibold opacity-80">{textLabel}</p>}
            <MediaAttachmentFields
              value={mediaDraft}
              onChange={setMediaDraft}
              includeText
              compact
              textPlaceholder={textPlaceholder}
            />
          </div>

          {initialSteps !== undefined && (
            <div className="rounded-xl border border-[#C5A059]/60 bg-white/40 dark:bg-black/15 p-2.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold flex items-center gap-1.5">
                  <ListOrdered className="w-3.5 h-3.5 text-[#C5A059]" />
                  Steps Editor ({stepsDraft.length})
                </p>
                <button
                  type="button"
                  onClick={addStep}
                  className="px-2.5 py-1 rounded-lg bg-[#C5A059] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Step
                </button>
              </div>

              {stepsDraft.length === 0 ? (
                <p className="opacity-65 italic">No steps yet. Click &ldquo;Add Step&rdquo; to add one.</p>
              ) : (
                <div className="space-y-2.5">
                  {stepsDraft.map((step, idx) => (
                    <div
                      key={step.id || idx}
                      className="rounded-lg border border-[#C5A059]/50 bg-[var(--ak-surface)] p-2.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#9A742B] dark:text-[#E5C57B]">
                          Step {idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveStep(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 rounded border border-[var(--ak-border)] cursor-pointer disabled:opacity-35"
                            title="Move step up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveStep(idx, 1)}
                            disabled={idx === stepsDraft.length - 1}
                            className="p-1 rounded border border-[var(--ak-border)] cursor-pointer disabled:opacity-35"
                            title="Move step down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeStep(idx)}
                            className="p-1 rounded border border-red-400/70 text-red-500 cursor-pointer hover:bg-red-500/10"
                            title="Remove step"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <input
                        type="text"
                        value={step.title}
                        onChange={(e) => updateStep(idx, { title: e.target.value })}
                        placeholder={`Step ${idx + 1} title`}
                        className="w-full px-2.5 py-1.5 rounded bg-white text-[#1A1610] border border-[#C5A059]"
                      />
                      <textarea
                        rows={2}
                        value={step.text || ''}
                        onChange={(e) => updateStep(idx, { text: e.target.value })}
                        placeholder="Step instructions / details..."
                        className="w-full px-2.5 py-1.5 rounded bg-white text-[#1A1610] border border-[#C5A059]"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <input
                          type="url"
                          value={step.videoUrl || ''}
                          onChange={(e) => updateStep(idx, { videoUrl: e.target.value })}
                          placeholder="Step Video URL (YouTube / MP4)"
                          className="px-2 py-1 rounded bg-white text-[#1A1610] border border-[#C5A059]/70"
                        />
                        <input
                          type="url"
                          value={step.imageUrl || ''}
                          onChange={(e) => updateStep(idx, { imageUrl: e.target.value })}
                          placeholder="Step Image URL"
                          className="px-2 py-1 rounded bg-white text-[#1A1610] border border-[#C5A059]/70"
                        />
                        <input
                          type="url"
                          value={step.documentUrl || ''}
                          onChange={(e) => updateStep(idx, { documentUrl: e.target.value })}
                          placeholder="Step Document / PDF URL"
                          className="px-2 py-1 rounded bg-white text-[#1A1610] border border-[#C5A059]/70"
                        />
                        <input
                          type="url"
                          value={step.linkUrl || ''}
                          onChange={(e) => updateStep(idx, { linkUrl: e.target.value })}
                          placeholder="Step Reference Link URL"
                          className="px-2 py-1 rounded bg-white text-[#1A1610] border border-[#C5A059]/70"
                        />
                      </div>

                      {(showStepsCost || showStepsTechnical) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                          {showStepsCost && (
                            <>
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={step.estimatedCost ?? ''}
                                onChange={(e) =>
                                  updateStep(idx, {
                                    estimatedCost: e.target.value === '' ? undefined : Number(e.target.value),
                                  })
                                }
                                placeholder="Est. Cost (Karam)"
                                className="px-2 py-1 rounded bg-white text-[#1A1610] border border-[#C5A059]/70"
                              />
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={step.estimatedCostUsd ?? ''}
                                onChange={(e) =>
                                  updateStep(idx, {
                                    estimatedCostUsd: e.target.value === '' ? undefined : Number(e.target.value),
                                  })
                                }
                                placeholder="Est. Cost (USD)"
                                className="px-2 py-1 rounded bg-white text-[#1A1610] border border-[#C5A059]/70"
                              />
                            </>
                          )}
                          {showStepsTechnical && (
                            <>
                              <input
                                type="text"
                                value={step.measurement || ''}
                                onChange={(e) => updateStep(idx, { measurement: e.target.value })}
                                placeholder="Measurements / specs"
                                className="px-2 py-1 rounded bg-white text-[#1A1610] border border-[#C5A059]/70"
                              />
                              <input
                                type="text"
                                value={step.tools || ''}
                                onChange={(e) => updateStep(idx, { tools: e.target.value })}
                                placeholder="Tools needed"
                                className="px-2 py-1 rounded bg-white text-[#1A1610] border border-[#C5A059]/70"
                              />
                              <input
                                type="text"
                                value={step.materials || ''}
                                onChange={(e) => updateStep(idx, { materials: e.target.value })}
                                placeholder="Materials"
                                className="px-2 py-1 rounded bg-white text-[#1A1610] border border-[#C5A059]/70"
                              />
                              <input
                                type="text"
                                value={step.warnings || ''}
                                onChange={(e) => updateStep(idx, { warnings: e.target.value })}
                                placeholder="Safety warnings"
                                className="px-2 py-1 rounded bg-white text-[#1A1610] border border-[#C5A059]/70"
                              />
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <input
            type="text"
            value={summaryDraft}
            onChange={(e) => setSummaryDraft(e.target.value)}
            placeholder="Optional edit note (if blank, changed fields are summarized automatically)"
            className="w-full px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3 py-1.5 rounded border border-[#C5A059] cursor-pointer"
            >
              Cancel
            </button>
            <button type="submit" className="ak-gold-btn px-3.5 py-1.5 rounded cursor-pointer">
              Save Changes & Log Previous Version
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
