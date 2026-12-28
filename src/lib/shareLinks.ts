import type { NavSection } from '../types/akrmna';

export const ALLOWED_SHARE_SECTIONS: readonly NavSection[] = [
  'map',
  'news',
  'schedule',
  'peace',
  'networking',
  'education',
  'technology',
  'health',
  'associations',
  'marketplace',
  'travel',
  'qa_services',
  'bank',
  'guide',
  'admin',
];

export const SHARE_SECTION_LABELS: Record<NavSection, string> = {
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

export function isValidShareSection(value: string | null | undefined): value is NavSection {
  return Boolean(value && (ALLOWED_SHARE_SECTIONS as readonly string[]).includes(value));
}

export interface ShareUrlParams {
  section: NavSection;
  itemId?: string;
  tab?: string;
}

export function buildShareUrl({ section, itemId, tab }: ShareUrlParams): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.origin + '/');
  url.searchParams.set('section', section);
  if (tab && tab.trim()) {
    url.searchParams.set('tab', tab.trim());
  }
  if (itemId && itemId.trim()) {
    url.searchParams.set('item', itemId.trim());
  }
  return url.toString();
}

export function syncBrowserShareUrl({ section, itemId, tab }: ShareUrlParams): void {
  if (typeof window === 'undefined') return;
  try {
    const current = new URL(window.location.href);
    if (
      current.searchParams.get('widgetCheckout') === '1' ||
      current.searchParams.get('payLink') === '1'
    ) {
      return;
    }
    const next = new URL(current.toString());
    next.searchParams.set('section', section);
    if (tab && tab.trim()) {
      next.searchParams.set('tab', tab.trim());
    } else {
      next.searchParams.delete('tab');
    }
    if (itemId && itemId.trim()) {
      next.searchParams.set('item', itemId.trim());
    } else {
      next.searchParams.delete('item');
    }
    const nextSearch = next.searchParams.toString();
    const nextHref = `${current.pathname}${nextSearch ? `?${nextSearch}` : ''}${current.hash}`;
    if (nextHref !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState({}, '', nextHref);
    }
  } catch {
    // ignore history errors in restricted frames
  }
}

export type ShareDeliveryResult = 'shared' | 'copied' | 'fallback' | 'aborted';

export async function shareOrCopyLink(
  url: string,
  title: string,
  summary?: string
): Promise<ShareDeliveryResult> {
  const cleanTitle = title || 'Akrmna';
  const cleanText = summary ? `${cleanTitle} — ${summary.slice(0, 140)}` : cleanTitle;

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title: cleanTitle, text: cleanText, url });
      return 'shared';
    }
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') return 'aborted';
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return 'copied';
    }
  } catch {
    // fallback below
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok ? 'copied' : 'fallback';
  } catch {
    return 'fallback';
  }
}

export function findShareCardElement(itemId: string): HTMLElement | null {
  if (typeof document === 'undefined' || !itemId) return null;
  const escaped =
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(itemId)
      : itemId.replace(/["\\]/g, '\\$&');
  return (
    document.querySelector<HTMLElement>(`[data-share-id="${escaped}"]`) ||
    document.getElementById(`share-card-${itemId}`)
  );
}

export function highlightShareCardElement(el: HTMLElement): void {
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('ak-share-focus-pulse');
  // force reflow so repeated focus replays the pulse cleanly
  void el.offsetWidth;
  el.classList.add('ak-share-focus-pulse');
  window.setTimeout(() => {
    el.classList.remove('ak-share-focus-pulse');
  }, 3600);
}
