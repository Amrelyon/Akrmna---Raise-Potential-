import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Compass,
  Cpu,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  Landmark,
  Map as MapIcon,
  Newspaper,
  Plane,
  Scale,
  Search,
  ShieldCheck,
  Store,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import {
  DEFAULT_GUIDE_BASELINE_ISO,
  GUIDE_SECTION_ORDER,
  PLATFORM_SECTION_GUIDES,
} from '../data/platformGuides';
import { resolveVideoEmbed, sanitizeHttpUrl } from '../components/MediaBlock';
import { ShareLinkButton } from '../components/ShareLinkButton';
import { syncBrowserShareUrl } from '../lib/shareLinks';
import type { GuideSectionId } from '../types/akrmna';

const SECTION_ICONS: Record<GuideSectionId, React.ComponentType<{ className?: string }>> = {
  general: Compass,
  map: MapIcon,
  news: Newspaper,
  schedule: CalendarClock,
  peace: Scale,
  networking: Users,
  education: GraduationCap,
  technology: Cpu,
  health: HeartPulse,
  associations: Building2,
  marketplace: Store,
  travel: Plane,
  qa_services: FlaskConical,
  bank: Landmark,
  admin: ShieldCheck,
};

function formatGuideTimestamp(iso?: string): string {
  if (!iso) return 'Not updated yet';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Not updated yet';
  return new Date(ts).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const GuideView: React.FC = () => {
  const {
    activeGuideTab,
    setActiveGuideTab,
    setActiveSection,
    guideConfig,
    isAdminUser,
  } = useAkrmna();

  const [guideSearch, setGuideSearch] = useState('');

  const matchingSectionIds = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    if (!q) return GUIDE_SECTION_ORDER;
    return GUIDE_SECTION_ORDER.filter((id) => {
      const g = PLATFORM_SECTION_GUIDES[id];
      const ov = guideConfig.sections?.[id];
      const corpus = [
        g.tabLabel,
        g.sectionTitle,
        g.subtitle,
        g.overview,
        g.audienceAndAccess,
        ...g.keyHighlights.flatMap((k) => [k.label, k.detail]),
        ...g.chapters.flatMap((c) => [c.heading, c.summary, ...c.steps]),
        ...g.tipsAndSafeguards,
        ov?.videoTitle || '',
        ov?.videoDescription || '',
        ov?.guideNote || '',
      ]
        .join(' ')
        .toLowerCase();
      return corpus.includes(q);
    });
  }, [guideConfig.sections, guideSearch]);

  const currentTabId: GuideSectionId = useMemo(() => {
    if (GUIDE_SECTION_ORDER.includes(activeGuideTab)) {
      if (!guideSearch.trim() || matchingSectionIds.includes(activeGuideTab)) {
        return activeGuideTab;
      }
      return matchingSectionIds[0] || activeGuideTab;
    }
    return 'general';
  }, [activeGuideTab, guideSearch, matchingSectionIds]);

  const guide = PLATFORM_SECTION_GUIDES[currentTabId];
  const override = guideConfig.sections?.[currentTabId];
  const ActiveIcon = SECTION_ICONS[currentTabId];

  const safeVideoUrl = sanitizeHttpUrl(override?.videoUrl);
  const videoEmbed = safeVideoUrl ? resolveVideoEmbed(safeVideoUrl) : null;

  const effectiveGuideUpdatedAt =
    override?.guideUpdatedAt || guide.defaultGuideUpdatedAt || guideConfig.guidesUpdatedAt || DEFAULT_GUIDE_BASELINE_ISO;
  const effectiveVideoUpdatedAt = override?.videoUpdatedAt;

  const videosAddedCount = useMemo(
    () =>
      GUIDE_SECTION_ORDER.filter((id) => Boolean(sanitizeHttpUrl(guideConfig.sections?.[id]?.videoUrl))).length,
    [guideConfig.sections]
  );

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--ak-border)] pb-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs ak-text-muted">
            <span>Platform Documentation</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{GUIDE_SECTION_ORDER.length} Section Guides</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{videosAddedCount} Explainer Videos</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Platform Guide Updated {formatGuideTimestamp(guideConfig.guidesUpdatedAt || DEFAULT_GUIDE_BASELINE_ISO)}
            </span>
          </div>
          <h1 className="font-cinzel font-bold text-2xl sm:text-3xl flex items-center gap-2.5 text-balance">
            <BookOpen className="w-6 h-6 text-[#C5A059] shrink-0" />
            <span>Akrmna Platform Guide</span>
          </h1>
          <p className="text-sm ak-text-muted max-w-3xl">
            Understand every Akrmna section, equation, governance tier, and transaction workflow right away—with optional admin-managed explainer videos for every tab.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative flex items-center w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 opacity-60 pointer-events-none" />
            <input
              type="search"
              value={guideSearch}
              onChange={(e) => setGuideSearch(e.target.value)}
              placeholder="Filter section guides..."
              className="w-full pl-8 pr-8 py-2 rounded-lg border border-[var(--ak-border)] bg-[var(--ak-surface)] text-xs focus:outline-none focus:border-[#C5A059]"
            />
            {guideSearch && (
              <button
                type="button"
                onClick={() => setGuideSearch('')}
                aria-label="Clear guide filter"
                className="absolute right-2 p-0.5 rounded hover:bg-[#C5A059]/15 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {isAdminUser && (
            <button
              type="button"
              onClick={() => setActiveSection('admin')}
              className="px-3.5 py-2 rounded-lg border border-[#C5A059] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#C5A059]/10"
            >
              <Video className="w-3.5 h-3.5 text-[#B89246]" />
              <span>Manage Guide Videos</span>
            </button>
          )}
        </div>
      </div>

      {/* Section Tabs Strip */}
      <div
        role="tablist"
        aria-label="Platform section guide tabs"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl border border-[var(--ak-border)] bg-[var(--ak-surface)]"
      >
        {GUIDE_SECTION_ORDER.map((id) => {
          const item = PLATFORM_SECTION_GUIDES[id];
          const TabIcon = SECTION_ICONS[id];
          const isActive = id === currentTabId;
          const isMatch = matchingSectionIds.includes(id);
          const hasVideo = Boolean(sanitizeHttpUrl(guideConfig.sections?.[id]?.videoUrl));
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setActiveGuideTab(id);
                syncBrowserShareUrl({ section: 'guide', tab: id });
              }}
              className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isActive
                  ? 'ak-gold-btn shadow-sm'
                  : isMatch
                    ? 'hover:bg-[#C5A059]/10 text-[var(--ak-text)]'
                    : 'opacity-40 hover:opacity-75'
              }`}
            >
              <TabIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.tabLabel}</span>
              {hasVideo && (
                <Video
                  className={`w-3 h-3 shrink-0 ${isActive ? 'opacity-95' : 'text-[#B89246]'}`}
                  aria-label="Explainer video available"
                />
              )}
            </button>
          );
        })}
      </div>

      {guideSearch.trim() && matchingSectionIds.length === 0 && (
        <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-6 text-center space-y-2">
          <p className="text-sm font-semibold">No section guide matched &ldquo;{guideSearch}&rdquo;.</p>
          <button
            type="button"
            onClick={() => setGuideSearch('')}
            className="px-4 py-2 rounded-lg ak-gold-btn text-xs font-semibold cursor-pointer"
          >
            Show All {GUIDE_SECTION_ORDER.length} Section Guides
          </button>
        </div>
      )}

      {/* Active Section Guide Content */}
      <div className="rounded-2xl border border-[var(--ak-border)] bg-[var(--ak-surface)] p-5 sm:p-7 space-y-7">
        {/* Section Hero & Independent Timestamps */}
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-[var(--ak-border)] pb-5">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ak-text-muted tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#B89246]" />
                <span>Guide Last Updated:</span>
                <strong className="text-[var(--ak-text)] font-mono-num">
                  {formatGuideTimestamp(effectiveGuideUpdatedAt)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Video className="w-3.5 h-3.5 text-[#B89246]" />
                <span>Video Last Updated:</span>
                <strong className="text-[var(--ak-text)] font-mono-num">
                  {effectiveVideoUpdatedAt ? formatGuideTimestamp(effectiveVideoUpdatedAt) : 'Not added yet'}
                </strong>
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-bold flex items-center gap-2.5 text-balance">
              <ActiveIcon className="w-6 h-6 text-[#C5A059] shrink-0" />
              <span>{guide.sectionTitle}</span>
            </h2>
            <p className="text-sm ak-text-muted max-w-3xl leading-relaxed">{guide.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <ShareLinkButton
              section="guide"
              tab={currentTabId}
              title={`${guide.tabLabel} Guide — Akrmna`}
              label="Share Guide"
              variant="gold"
            />
            {currentTabId !== 'general' && (currentTabId !== 'admin' || isAdminUser) && (
              <button
                type="button"
                onClick={() => setActiveSection(currentTabId)}
                className="ak-gold-btn px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open {guide.tabLabel}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Optional Admin Explainer Video Slot */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold flex items-center gap-2">
              <Video className="w-4 h-4 text-[#C5A059]" />
              <span>Optional Section Explainer Video</span>
            </h3>
            <span className="text-xs ak-text-muted font-mono-num tabular-nums">
              {effectiveVideoUpdatedAt
                ? `Video Updated ${formatGuideTimestamp(effectiveVideoUpdatedAt)}`
                : 'No video attached by Admin yet'}
            </span>
          </div>

          {videoEmbed && safeVideoUrl ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 rounded-xl overflow-hidden border border-[#C5A059]/45 bg-black aspect-video w-full">
                {videoEmbed.kind === 'video' ? (
                  <video src={videoEmbed.src} controls className="w-full h-full object-contain" />
                ) : (
                  <iframe
                    src={videoEmbed.src}
                    title={override?.videoTitle || `${guide.tabLabel} Explainer Video`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    sandbox="allow-scripts allow-same-origin allow-presentation"
                    className="w-full h-full border-0"
                  />
                )}
              </div>
              <div className="lg:col-span-5 space-y-2.5 text-sm">
                <div className="font-semibold text-base">
                  {override?.videoTitle || `${guide.tabLabel} Video Walkthrough`}
                </div>
                {override?.videoDescription && (
                  <p className="text-xs sm:text-sm ak-text-muted leading-relaxed whitespace-pre-wrap">
                    {override.videoDescription}
                  </p>
                )}
                <div className="text-xs ak-text-muted font-mono-num tabular-nums pt-1">
                  Video Last Updated: {formatGuideTimestamp(effectiveVideoUpdatedAt)}
                </div>
                <a
                  href={safeVideoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B89246] underline hover:opacity-80"
                >
                  Open Video Link <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--ak-border)] px-4 py-4 flex flex-wrap items-center justify-between gap-3 text-xs ak-text-muted">
              <span>
                No explainer video has been attached to the {guide.tabLabel} guide yet. Follow the complete written documentation below, or check back once the Administrator uploads a walkthrough video.
              </span>
              {isAdminUser && (
                <button
                  type="button"
                  onClick={() => setActiveSection('admin')}
                  className="px-3 py-1.5 rounded-lg border border-[#C5A059] text-[var(--ak-text)] font-semibold cursor-pointer hover:bg-[#C5A059]/10 whitespace-nowrap shrink-0"
                >
                  Add Video in Admin Panel
                </button>
              )}
            </div>
          )}
        </div>

        {/* Optional Admin Guide Note / Addendum */}
        {override?.guideNote && (
          <div className="ak-gold-container rounded-xl p-4 space-y-1.5 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
              <span>Administrator Guide Update Note</span>
              <span className="font-mono-num text-[11px] opacity-80 tabular-nums">
                Updated {formatGuideTimestamp(override.guideUpdatedAt)}
              </span>
            </div>
            <p className="leading-relaxed whitespace-pre-wrap">{override.guideNote}</p>
          </div>
        )}

        {/* Section Purpose & Access Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-1 border-t border-[var(--ak-border)]">
          <div className="space-y-2 pt-4">
            <h3 className="text-base font-bold">How This Section Works</h3>
            <p className="text-sm leading-relaxed ak-text-muted">{guide.overview}</p>
          </div>
          <div className="space-y-2 pt-4">
            <h3 className="text-base font-bold">Who Can View &amp; Participate</h3>
            <p className="text-sm leading-relaxed ak-text-muted">{guide.audienceAndAccess}</p>
          </div>
        </div>

        {/* Key Rules, Architecture & Equations */}
        <div className="space-y-3 border-t border-[var(--ak-border)] pt-5">
          <h3 className="text-base font-bold">Key Rules, Equations &amp; Capabilities</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {guide.keyHighlights.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-[var(--ak-border)] p-4 space-y-1.5"
              >
                <div className="text-sm font-bold text-[#B89246]">{item.label}</div>
                <p className="text-xs sm:text-sm leading-relaxed ak-text-muted">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Detailed Step-by-Step Chapters */}
        <div className="space-y-4 border-t border-[var(--ak-border)] pt-5">
          <h3 className="text-base font-bold">Step-by-Step Workflows</h3>
          <div className="space-y-4">
            {guide.chapters.map((chap, chapIdx) => {
              const chapId = `guide-${currentTabId}-ch-${chapIdx + 1}`;
              return (
              <div
                key={chap.heading}
                data-share-id={chapId}
                className="rounded-xl border border-[var(--ak-border)] p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-sm sm:text-base font-bold">{chap.heading}</h4>
                    <p className="text-xs sm:text-sm ak-text-muted mt-0.5">{chap.summary}</p>
                  </div>
                  <ShareLinkButton
                    section="guide"
                    tab={currentTabId}
                    itemId={chapId}
                    title={`${guide.tabLabel}: ${chap.heading}`}
                    summary={chap.summary}
                    compact
                  />
                </div>
                <ol className="space-y-2 text-xs sm:text-sm">
                  {chap.steps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                      <span className="font-mono-num font-bold text-[#B89246] shrink-0 tabular-nums">
                        {idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
              );
            })}
          </div>
        </div>

        {/* Safeguards & Best Practices */}
        <div className="space-y-3 border-t border-[var(--ak-border)] pt-5">
          <h3 className="text-base font-bold">Safety Rules &amp; Best Practices</h3>
          <ul className="space-y-2 text-xs sm:text-sm ak-text-muted">
            {guide.tipsAndSafeguards.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-[#B89246] shrink-0 mt-0.5" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
