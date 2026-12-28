import React, { useState } from 'react';
import { Check, Link2, Share2 } from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import type { NavSection } from '../types/akrmna';
import { SHARE_SECTION_LABELS } from '../lib/shareLinks';

interface ShareLinkButtonProps {
  section?: NavSection;
  itemId?: string;
  tab?: string;
  title?: string;
  summary?: string;
  label?: string;
  compact?: boolean;
  iconOnly?: boolean;
  variant?: 'default' | 'subtle' | 'gold';
  className?: string;
}

export const ShareLinkButton: React.FC<ShareLinkButtonProps> = ({
  section,
  itemId,
  tab,
  title,
  summary,
  label,
  compact = false,
  iconOnly = false,
  variant = 'default',
  className = '',
}) => {
  const { activeSection, sharePost } = useAkrmna();
  const [copied, setCopied] = useState(false);

  const targetSection = section || activeSection;
  const resolvedTitle = title || SHARE_SECTION_LABELS[targetSection] || 'Akrmna';
  const ariaLabel = itemId
    ? `Share link to ${resolvedTitle}`
    : `Share link to ${SHARE_SECTION_LABELS[targetSection] || targetSection} section`;

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    await sharePost({
      section: targetSection,
      itemId,
      tab,
      title: resolvedTitle,
      summary,
    });
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const baseStyle =
    variant === 'gold'
      ? 'ak-gold-container hover:border-[#C5A059] hover:bg-[#C5A059]/20'
      : variant === 'subtle'
        ? 'border border-transparent hover:border-[#C5A059]/60 hover:bg-[#C5A059]/10 opacity-75 hover:opacity-100'
        : 'border border-[var(--ak-border)] hover:border-[#C5A059]';

  const sizing = iconOnly
    ? compact
      ? 'p-1 text-[11px]'
      : 'p-1.5 text-xs'
    : compact
      ? 'px-2 py-1 text-[11px]'
      : 'px-2.5 py-1 text-xs';

  const Icon = copied ? Check : itemId ? Share2 : Link2;
  const displayLabel = copied ? 'Copied' : label || (itemId ? 'Share' : 'Share Link');

  return (
    <button
      type="button"
      onClick={(e) => void handleClick(e)}
      title={copied ? 'Share link copied' : ariaLabel}
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap ${baseStyle} ${sizing} ${className}`}
    >
      <Icon className={`w-3.5 h-3.5 shrink-0 ${copied ? 'text-emerald-500' : 'text-[#B89246]'}`} />
      {!iconOnly && <span>{displayLabel}</span>}
    </button>
  );
};
