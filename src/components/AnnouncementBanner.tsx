import React, { useMemo, useState } from 'react';
import { ExternalLink, Megaphone, X } from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { sanitizeHttpUrl } from './MediaBlock';

const DISMISSED_KEY = 'akrmna_dismissed_announcements';

function loadDismissedMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export const AnnouncementBanner: React.FC = () => {
  const { announcements } = useAkrmna();
  const [dismissedMap, setDismissedMap] = useState<Record<string, string>>(() => loadDismissedMap());

  const visibleAnnouncements = useMemo(
    () =>
      announcements
        .filter((a) => a.isActive && dismissedMap[a.id] !== a.updatedAt)
        .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt)),
    [announcements, dismissedMap]
  );

  if (visibleAnnouncements.length === 0) return null;

  const dismiss = (id: string, updatedAt: string) => {
    setDismissedMap((prev) => {
      const next = { ...prev, [id]: updatedAt };
      try {
        localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  return (
    <div className="no-print space-y-0">
      {visibleAnnouncements.map((a) => {
        const safeUrl = sanitizeHttpUrl(a.buttonUrl);
        return (
          <div
            key={a.id}
            role="status"
            className="w-full ak-gold-container border-b border-[#C5A059] px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
              <Megaphone className="w-4 h-4 text-[#9C7A35] shrink-0 mt-0.5 sm:mt-0" />
              <div className="min-w-0">
                <span className="font-bold mr-1.5">{a.title}</span>
                <span className="opacity-90 break-words">{a.message}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {safeUrl && a.buttonLabel?.trim() && (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg ak-gold-btn font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>{a.buttonLabel.trim()}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <button
                type="button"
                onClick={() => dismiss(a.id, a.updatedAt)}
                aria-label="Close announcement"
                title="Close announcement"
                className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
