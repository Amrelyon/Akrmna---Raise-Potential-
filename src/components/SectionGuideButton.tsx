import React from 'react';
import { BookOpen } from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import type { GuideSectionId } from '../types/akrmna';

interface SectionGuideButtonProps {
  section: GuideSectionId;
  label?: string;
  className?: string;
}

export const SectionGuideButton: React.FC<SectionGuideButtonProps> = ({
  section,
  label = 'Section Guide',
  className = '',
}) => {
  const { openGuideTab } = useAkrmna();

  return (
    <button
      type="button"
      onClick={() => openGuideTab(section)}
      title={`Open detailed ${section} guide & explainer video`}
      className={`px-3 py-2 rounded-lg border border-[#C5A059] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#C5A059]/10 transition-colors ${className}`}
    >
      <BookOpen className="w-3.5 h-3.5 text-[#B89246] shrink-0" />
      <span>{label}</span>
    </button>
  );
};
