import React, { useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Share2, Trash2, X } from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import type { NavSection } from '../types/akrmna';

const SECTION_LABELS: Record<NavSection, string> = {
  map: 'Front Map',
  news: 'News Feed',
  schedule: 'Schedule & Rooms',
  peace: 'The Peace',
  networking: 'Networking',
  education: 'Education',
  technology: 'Technology',
  health: 'Healthcare',
  associations: 'Associations',
  marketplace: 'Marketplace',
  travel: 'The Travel',
  qa_services: 'QA & Services',
  bank: 'Akrmna Bank',
  guide: 'Akrmna Guide',
  admin: 'Admin Panel',
};

interface BookmarksDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const BookmarksDrawer: React.FC<BookmarksDrawerProps> = ({ open, onClose }) => {
  const {
    bookmarks,
    toggleBookmark,
    sharePost,
    setActiveSection,
    openNewsById,
    openRoomById,
    openPeaceSection,
    openQaEntryById,
    isSignedIn,
    signInWithGoogle,
  } = useAkrmna();

  const [filterSection, setFilterSection] = useState<string>('all');

  const availableSections = useMemo(() => {
    const set = new Set<NavSection>();
    bookmarks.forEach((b) => set.add(b.section));
    return Array.from(set);
  }, [bookmarks]);

  const filtered = useMemo(
    () =>
      filterSection === 'all'
        ? bookmarks
        : bookmarks.filter((b) => b.section === filterSection),
    [bookmarks, filterSection]
  );

  if (!open) return null;

  const handleOpenBookmark = (section: NavSection, itemId: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('section', section);
    url.searchParams.set('item', itemId);
    window.history.replaceState({}, '', url.toString());

    if (section === 'news') openNewsById(itemId);
    else if (section === 'schedule') openRoomById(itemId);
    else if (section === 'peace') openPeaceSection({ recordId: itemId });
    else if (section === 'qa_services') openQaEntryById(itemId);
    else setActiveSection(section);
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/45" onClick={onClose} />
      <aside className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-[min(28rem,100vw)] ak-surface border-l border-[#C5A059] shadow-2xl flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <div className="p-4 border-b border-[var(--ak-border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-[#C5A059] fill-[#C5A059]" />
            <h2 className="font-cinzel font-bold text-base">Saved Bookmarks</h2>
            <span className="text-xs font-mono-num ak-text-muted">({bookmarks.length})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bookmarks"
            className="p-1.5 rounded-lg hover:bg-[#C5A059]/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isSignedIn ? (
          <div className="p-6 text-center space-y-3">
            <p className="text-sm ak-text-muted">Sign in with your Google account to save and access bookmarks across devices.</p>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-4 py-2 rounded-lg ak-gold-btn text-xs font-semibold cursor-pointer"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <>
            {availableSections.length > 0 && (
              <div className="px-4 py-2.5 border-b border-[var(--ak-border)] flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterSection('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                    filterSection === 'all' ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                  }`}
                >
                  All ({bookmarks.length})
                </button>
                {availableSections.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setFilterSection(sec)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                      filterSection === sec ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                    }`}
                  >
                    {SECTION_LABELS[sec] || sec}
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {filtered.length === 0 ? (
                <div className="text-center py-12 text-xs ak-text-muted space-y-1">
                  <Bookmark className="w-8 h-8 mx-auto opacity-30" />
                  <p>No saved bookmarks yet.</p>
                  <p>Click Save on any post across Akrmna to keep it here.</p>
                </div>
              ) : (
                filtered.map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl border border-[var(--ak-border)] hover:border-[#C5A059] transition-colors space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#B89246]">
                          {SECTION_LABELS[b.section] || b.section}
                        </span>
                        <div className="text-sm font-semibold truncate">{b.title}</div>
                        {b.summary && (
                          <p className="text-xs ak-text-muted line-clamp-2 mt-0.5">{b.summary}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleOpenBookmark(b.section, b.itemId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg ak-gold-btn text-[11px] font-semibold cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" /> Open
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void sharePost(b)}
                          title="Copy share link"
                          className="p-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5 text-[#B89246]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleBookmark(b)}
                          title="Remove bookmark"
                          className="p-1.5 rounded-lg border border-[var(--ak-border)] hover:border-red-500 text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </aside>
    </>
  );
};
