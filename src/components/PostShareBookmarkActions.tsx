import React from 'react';
import { Bookmark, Share2 } from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import type { NavSection } from '../types/akrmna';

interface PostShareBookmarkActionsProps {
  section: NavSection;
  itemId: string;
  tab?: string;
  title: string;
  summary?: string;
  compact?: boolean;
  className?: string;
}

export const PostShareBookmarkActions: React.FC<PostShareBookmarkActionsProps> = ({
  section,
  itemId,
  tab,
  title,
  summary,
  compact = false,
  className = '',
}) => {
  const { isBookmarked, toggleBookmark, sharePost } = useAkrmna();
  const saved = isBookmarked(section, itemId);

  return (
    <div
      className={`inline-flex items-center gap-1 shrink-0 ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => void sharePost({ section, itemId, tab, title, summary })}
        title="Share link"
        aria-label="Share post link"
        className={`inline-flex items-center gap-1 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] transition-colors cursor-pointer ${
          compact ? 'p-1.5 text-[11px]' : 'px-2 py-1 text-xs'
        }`}
      >
        <Share2 className="w-3.5 h-3.5 text-[#B89246]" />
        {!compact && <span>Share</span>}
      </button>
      <button
        type="button"
        onClick={() => void toggleBookmark({ section, itemId, title, summary })}
        title={saved ? 'Remove bookmark' : 'Bookmark'}
        aria-label={saved ? 'Remove bookmark' : 'Bookmark post'}
        aria-pressed={saved}
        className={`inline-flex items-center gap-1 rounded-lg border transition-colors cursor-pointer ${
          saved
            ? 'border-[#C5A059] bg-[#C5A059]/15 text-[#9C7A35]'
            : 'border-[var(--ak-border)] hover:border-[#C5A059]'
        } ${compact ? 'p-1.5 text-[11px]' : 'px-2 py-1 text-xs'}`}
      >
        <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-[#C5A059] text-[#C5A059]' : 'text-[#B89246]'}`} />
        {!compact && <span>{saved ? 'Saved' : 'Save'}</span>}
      </button>
    </div>
  );
};
