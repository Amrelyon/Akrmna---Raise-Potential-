import React, { useState } from 'react';
import { Edit3, Flag, History, Lock, Trash2 } from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import type { EditLogEntry, MediaAttachment } from '../types/akrmna';
import { MediaAttachmentFields } from './MediaBlock';
import { PostShareBookmarkActions } from './PostShareBookmarkActions';
import type { NavSection } from '../types/akrmna';

interface ParticipationControlsProps {
  isOwner: boolean;
  isAdmin: boolean;
  hasChildParticipation?: boolean;
  editLog?: EditLogEntry[];
  initialTitle?: string;
  initialMedia?: MediaAttachment;
  onSaveEdit?: (nextMedia: MediaAttachment, editSummary: string, nextTitle?: string) => void;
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
  hasChildParticipation = false,
  editLog = [],
  initialTitle,
  initialMedia,
  onSaveEdit,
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
  const [titleDraft, setTitleDraft] = useState(initialTitle || '');
  const [mediaDraft, setMediaDraft] = useState<MediaAttachment>(initialMedia || {});
  const [summaryDraft, setSummaryDraft] = useState('');

  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('Nudity');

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
    setSummaryDraft('');
    setEditing(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveEdit) return;
    onSaveEdit(
      {
        text: mediaDraft.text?.trim() || undefined,
        videoUrl: mediaDraft.videoUrl?.trim() || undefined,
        imageUrl: mediaDraft.imageUrl?.trim() || undefined,
        documentUrl: mediaDraft.documentUrl?.trim() || undefined,
        linkUrl: mediaDraft.linkUrl?.trim() || undefined,
      },
      summaryDraft.trim() || 'Participant updated text/attachments',
      initialTitle !== undefined ? titleDraft.trim() : undefined
    );
    setEditing(false);
  };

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

        {isSignedIn && isOwner && onSaveEdit && (
          <button
            type="button"
            onClick={openEditor}
            className={`${compact ? 'px-2 py-1' : 'px-2.5 py-1'} rounded-lg border border-[var(--ak-border)] inline-flex items-center gap-1 cursor-pointer hover:border-[#C5A059]`}
            title="Edit participation & record edit log"
          >
            <Edit3 className="w-3 h-3" /> Edit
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
          <details className="inline-block">
            <summary className="px-2 py-1 rounded-lg border border-[var(--ak-border)] inline-flex items-center gap-1 cursor-pointer opacity-80">
              <History className="w-3 h-3 text-[#C5A059]" /> Edit Log ({editLog.length})
            </summary>
            <div className="mt-1.5 p-2.5 rounded-xl border border-[#C5A059]/40 bg-[var(--ak-surface)] space-y-1 text-[11px] max-w-md">
              {editLog.map((entry, idx) => (
                <div key={idx} className="border-b last:border-b-0 border-[var(--ak-border)] pb-1 last:pb-0">
                  <p className="font-semibold">
                    {entry.editorName} {entry.editorUin ? `(${entry.editorUin})` : ''} · {new Date(entry.editedAt).toLocaleString()}
                  </p>
                  <p className="opacity-80">{entry.summary}</p>
                  {entry.previousText && (
                    <p className="opacity-60 italic">Prior text: "{entry.previousText.slice(0, 120)}"</p>
                  )}
                </div>
              ))}
            </div>
          </details>
        )}
      </div>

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

      {editing && onSaveEdit && (
        <form onSubmit={handleSave} className="ak-gold-container rounded-xl p-3 space-y-2 text-xs">
          <p className="font-bold">Edit Participation (Recorded in Public Edit Log)</p>
          {initialTitle !== undefined && (
            <input
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              placeholder="Title"
              className="w-full px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
            />
          )}
          <MediaAttachmentFields
            value={mediaDraft}
            onChange={setMediaDraft}
            includeText
            compact
            textPlaceholder="Edit text content..."
          />
          <input
            type="text"
            value={summaryDraft}
            onChange={(e) => setSummaryDraft(e.target.value)}
            placeholder="Optional edit note (e.g., Added proof document & video)"
            className="w-full px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059]"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(false)} className="px-2.5 py-1 rounded border border-[#C5A059] cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="ak-gold-btn px-3 py-1 rounded cursor-pointer">
              Save & Log Edit
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
