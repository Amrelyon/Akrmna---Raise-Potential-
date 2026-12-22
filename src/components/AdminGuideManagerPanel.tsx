import React, { useEffect, useState } from 'react';
import { BookOpen, Clock, ExternalLink, Save, Trash2, Video } from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import {
  DEFAULT_GUIDE_BASELINE_ISO,
  GUIDE_SECTION_ORDER,
  PLATFORM_SECTION_GUIDES,
} from '../data/platformGuides';
import { resolveVideoEmbed, sanitizeHttpUrl } from './MediaBlock';
import type { GuideSectionId } from '../types/akrmna';

function formatTs(iso?: string): string {
  if (!iso) return 'Not updated yet';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Not updated yet';
  return new Date(ms).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AdminGuideManagerPanel: React.FC = () => {
  const {
    isAdminUser,
    guideConfig,
    updateSectionGuideAdmin,
    openGuideTab,
  } = useAkrmna();

  const [selectedId, setSelectedId] = useState<GuideSectionId>('map');
  const currentOverride = guideConfig.sections?.[selectedId];
  const baseGuide = PLATFORM_SECTION_GUIDES[selectedId];

  const [videoUrl, setVideoUrl] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [videoDescription, setVideoDescription] = useState('');
  const [guideNote, setGuideNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const ov = guideConfig.sections?.[selectedId];
    setVideoUrl(ov?.videoUrl || '');
    setVideoTitle(ov?.videoTitle || '');
    setVideoDescription(ov?.videoDescription || '');
    setGuideNote(ov?.guideNote || '');
  }, [selectedId, guideConfig]);

  if (!isAdminUser) return null;

  const previewSafeUrl = sanitizeHttpUrl(videoUrl);
  const previewEmbed = previewSafeUrl ? resolveVideoEmbed(previewSafeUrl) : null;

  const effectiveGuideUpdatedAt =
    currentOverride?.guideUpdatedAt ||
    baseGuide.defaultGuideUpdatedAt ||
    guideConfig.guidesUpdatedAt ||
    DEFAULT_GUIDE_BASELINE_ISO;

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSectionGuideAdmin({
        sectionId: selectedId,
        videoUrl,
        videoTitle,
        videoDescription,
        updateVideoMeta: true,
        updateGuideMeta: false,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClearVideo = async () => {
    setSaving(true);
    try {
      const ok = await updateSectionGuideAdmin({
        sectionId: selectedId,
        videoUrl: '',
        videoTitle: '',
        videoDescription: '',
        updateVideoMeta: true,
        updateGuideMeta: false,
      });
      if (ok) {
        setVideoUrl('');
        setVideoTitle('');
        setVideoDescription('');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGuideNote = async () => {
    setSaving(true);
    try {
      await updateSectionGuideAdmin({
        sectionId: selectedId,
        guideNote,
        updateVideoMeta: false,
        updateGuideMeta: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ak-surface border border-[#C5A059] rounded-2xl p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ak-border)] pb-3">
        <div>
          <h2 className="font-cinzel font-bold text-lg flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#C5A059]" />
            <span>Akrmna Guide &amp; Explainer Videos</span>
          </h2>
          <p className="text-xs ak-text-muted mt-0.5">
            Select any platform section tab to add or update its optional explainer video, addendum notes, and guide/video update timestamps.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openGuideTab(selectedId)}
          className="px-3 py-1.5 rounded-lg border border-[#C5A059] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#C5A059]/10 whitespace-nowrap shrink-0"
        >
          <span>Open {baseGuide.tabLabel} Guide Tab</span>
          <ExternalLink className="w-3.5 h-3.5 text-[#B89246]" />
        </button>
      </div>

      {/* Section Selector Grid */}
      <div className="flex flex-wrap gap-1.5">
        {GUIDE_SECTION_ORDER.map((id) => {
          const item = PLATFORM_SECTION_GUIDES[id];
          const hasVideo = Boolean(sanitizeHttpUrl(guideConfig.sections?.[id]?.videoUrl));
          const isSelected = id === selectedId;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSelectedId(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                isSelected ? 'ak-gold-btn' : 'border border-[var(--ak-border)] hover:border-[#C5A059]'
              }`}
            >
              <span>{item.tabLabel}</span>
              {hasVideo && (
                <Video
                  className={`w-3 h-3 ${isSelected ? 'opacity-95' : 'text-[#B89246]'}`}
                  aria-label="Video configured"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Independent Timestamps Row */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs ak-text-muted border-b border-[var(--ak-border)] pb-3 tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#B89246]" />
          <span>{baseGuide.tabLabel} Guide Last Updated:</span>
          <strong className="text-[var(--ak-text)] font-mono-num">
            {formatTs(effectiveGuideUpdatedAt)}
          </strong>
        </span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1.5">
          <Video className="w-3.5 h-3.5 text-[#B89246]" />
          <span>{baseGuide.tabLabel} Video Last Updated:</span>
          <strong className="text-[var(--ak-text)] font-mono-num">
            {currentOverride?.videoUpdatedAt ? formatTs(currentOverride.videoUpdatedAt) : 'Not uploaded yet'}
          </strong>
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Explainer Video Editor */}
        <form onSubmit={(e) => void handleSaveVideo(e)} className="lg:col-span-7 space-y-3 text-xs">
          <div className="font-bold text-sm flex items-center gap-1.5">
            <Video className="w-4 h-4 text-[#C5A059]" />
            <span>Optional Explainer Video — {baseGuide.tabLabel}</span>
          </div>

          <label className="block space-y-1">
            <span className="font-semibold">Video URL (YouTube, Vimeo, or direct MP4/WebM)</span>
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or https://.../explainer.mp4"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent focus:outline-none focus:border-[#C5A059]"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold">Video Title (Optional)</span>
            <input
              type="text"
              value={videoTitle}
              onChange={(e) => setVideoTitle(e.target.value)}
              placeholder={`e.g., ${baseGuide.tabLabel} Complete Walkthrough`}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent focus:outline-none focus:border-[#C5A059]"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold">Video Summary / Notes (Optional)</span>
            <textarea
              rows={2}
              value={videoDescription}
              onChange={(e) => setVideoDescription(e.target.value)}
              placeholder="Short summary of what this video explains..."
              className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent focus:outline-none focus:border-[#C5A059]"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="ak-gold-btn px-4 py-2 rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Explainer Video</span>
            </button>
            {(currentOverride?.videoUrl || videoUrl) && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleClearVideo()}
                className="px-3 py-2 rounded-lg border border-red-500/60 text-red-500 font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-red-500/10 disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Video</span>
              </button>
            )}
          </div>

          {previewEmbed && previewSafeUrl && (
            <div className="space-y-1.5 pt-2">
              <div className="text-[11px] font-semibold ak-text-muted">Live Embed Preview</div>
              <div className="rounded-xl overflow-hidden border border-[#C5A059]/40 bg-black aspect-video max-w-md">
                {previewEmbed.kind === 'video' ? (
                  <video src={previewEmbed.src} controls className="w-full h-full object-contain" />
                ) : (
                  <iframe
                    src={previewEmbed.src}
                    title={`${baseGuide.tabLabel} Explainer Preview`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    sandbox="allow-scripts allow-same-origin allow-presentation"
                    className="w-full h-full border-0"
                  />
                )}
              </div>
            </div>
          )}
        </form>

        {/* Guide Addendum Note & Timestamp */}
        <div className="lg:col-span-5 space-y-3 text-xs border-t lg:border-t-0 lg:border-l border-[var(--ak-border)] pt-4 lg:pt-0 lg:pl-5">
          <div className="font-bold text-sm flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-[#C5A059]" />
            <span>Guide Addendum &amp; Revision Time</span>
          </div>
          <p className="ak-text-muted leading-relaxed">
            Publish extra instructions or policy updates inside the <strong>{baseGuide.tabLabel}</strong> guide tab and refresh the Guide Last Updated timestamp independently of the video timestamp.
          </p>

          <label className="block space-y-1">
            <span className="font-semibold">Admin Addendum Note (Optional)</span>
            <textarea
              rows={4}
              value={guideNote}
              onChange={(e) => setGuideNote(e.target.value)}
              placeholder={`Optional highlighted guidance for ${baseGuide.tabLabel}...`}
              className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent focus:outline-none focus:border-[#C5A059]"
            />
          </label>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveGuideNote()}
            className="px-4 py-2 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#C5A059]/10 disabled:opacity-60"
          >
            <Clock className="w-3.5 h-3.5 text-[#B89246]" />
            <span>Save Guide Note &amp; Update Time</span>
          </button>
        </div>
      </div>
    </div>
  );
};
