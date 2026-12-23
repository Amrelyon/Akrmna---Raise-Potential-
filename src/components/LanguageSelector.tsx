import React, { useEffect, useState } from 'react';
import { Globe, X } from 'lucide-react';

declare global {
  interface Window {
    __akClearGoogTrans?: () => void;
    __akSuppressAutoTranslate?: boolean;
    __akTranslateInitialized?: boolean;
    googleTranslateElementInit?: (force?: boolean) => void;
  }
}

const LANGUAGES = [
  { code: 'en', label: 'English (Default)' },
  { code: 'ar', label: 'العربية (Arabic)' },
  { code: 'es', label: 'Español (Spanish)' },
  { code: 'fr', label: 'Français (French)' },
  { code: 'de', label: 'Deutsch (German)' },
  { code: 'zh-CN', label: '中文 (Chinese Simplified)' },
  { code: 'ja', label: '日本語 (Japanese)' },
  { code: 'ko', label: '한국어 (Korean)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'ur', label: 'اردو (Urdu)' },
  { code: 'tr', label: 'Türkçe (Turkish)' },
  { code: 'pt', label: 'Português (Portuguese)' },
  { code: 'ru', label: 'Русский (Russian)' },
  { code: 'it', label: 'Italiano (Italian)' },
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'ms', label: 'Bahasa Melayu' },
  { code: 'nl', label: 'Nederlands (Dutch)' },
  { code: 'sv', label: 'Svenska (Swedish)' },
  { code: 'pl', label: 'Polski (Polish)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'sw', label: 'Kiswahili (Swahili)' },
];

const LANG_STORAGE_KEY = 'ak_selected_lang';
const LANG_RESET_KEY = 'ak_lang_reset';
const LANG_EVENT = 'ak-lang-changed';

function getGoogTransCookieLang(): string | null {
  try {
    const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
    if (!match) return null;
    const decoded = decodeURIComponent(match[1]);
    const parts = decoded.split('/');
    const target = parts[parts.length - 1];
    if (!target || target === 'en' || target === 'auto') return null;
    return target;
  } catch {
    return null;
  }
}

function readActiveLang(): string {
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    if (stored && stored !== 'en') return stored;
    if (stored === 'en') return 'en';
  } catch {
    // ignore storage errors
  }
  return getGoogTransCookieLang() || 'en';
}

function clearGoogTransCookies(): void {
  if (typeof window.__akClearGoogTrans === 'function') {
    window.__akClearGoogTrans();
    return;
  }
  const paths = ['/', ''];
  const hostParts = (window.location.hostname || '').split('.').filter(Boolean);
  const domains = [''];
  for (let i = 0; i < hostParts.length; i += 1) {
    const sub = hostParts.slice(i).join('.');
    if (sub) {
      domains.push(sub);
      domains.push(`.${sub}`);
    }
  }
  const attrs = ['', '; SameSite=Lax', '; SameSite=None; Secure'];
  for (const path of paths) {
    for (const domain of domains) {
      for (const attr of attrs) {
        const d = domain ? `; domain=${domain}` : '';
        const p = path ? `; path=${path}` : '';
        document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0${p}${d}${attr}`;
      }
    }
  }
}

function triggerComboChange(langCode: string): boolean {
  const combo = document.querySelector('.goog-te-combo') as HTMLSelectElement | null;
  if (!combo) return false;
  combo.value = langCode === 'en' ? '' : langCode;
  combo.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

function tryClickGoogleRestore(): void {
  const selectors = [
    'iframe.goog-te-banner-frame',
    'iframe.VIpgJd-ZVi9od-ORHb-OEVmcd',
    'iframe.skiptranslate',
  ];
  for (const sel of selectors) {
    const frames = document.querySelectorAll(sel);
    frames.forEach((el) => {
      try {
        const iframe = el as HTMLIFrameElement;
        const doc = iframe.contentDocument;
        if (!doc) return;
        const btn = doc.querySelector('[id*="restore"], button[id*="close"]') as HTMLElement | null;
        btn?.click();
      } catch {
        // cross-origin iframe — ignore safely
      }
    });
  }
}

function isDomTranslated(): boolean {
  const html = document.documentElement;
  if (html.classList.contains('translated-ltr') || html.classList.contains('translated-rtl')) return true;
  if (html.lang && html.lang.toLowerCase() !== 'en') return true;
  if (document.querySelector('font[style*="vertical-align"]')) return true;
  if (getGoogTransCookieLang()) return true;
  return false;
}

export const LanguageSelector: React.FC = () => {
  const [selectedLang, setSelectedLang] = useState<string>(() => readActiveLang());

  useEffect(() => {
    const sync = (evt?: Event) => {
      const custom = evt as CustomEvent<string> | undefined;
      if (custom?.detail) {
        setSelectedLang(custom.detail);
      } else {
        setSelectedLang(readActiveLang());
      }
    };
    window.addEventListener(LANG_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(LANG_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const broadcastLang = (langCode: string) => {
    setSelectedLang(langCode);
    window.dispatchEvent(new CustomEvent<string>(LANG_EVENT, { detail: langCode }));
  };

  const resetToEnglish = () => {
    const hadTranslation = selectedLang !== 'en' || isDomTranslated();
    broadcastLang('en');

    try {
      localStorage.setItem(LANG_STORAGE_KEY, 'en');
      sessionStorage.setItem(LANG_RESET_KEY, '1');
    } catch {
      // ignore storage errors
    }

    window.__akSuppressAutoTranslate = true;
    clearGoogTransCookies();
    tryClickGoogleRestore();
    triggerComboChange('en');

    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
    document.documentElement.classList.remove('translated-ltr', 'translated-rtl');

    if (hadTranslation) {
      window.location.reload();
    }
  };

  const applyLanguage = (langCode: string) => {
    if (langCode === 'en') {
      resetToEnglish();
      return;
    }

    broadcastLang(langCode);

    try {
      localStorage.setItem(LANG_STORAGE_KEY, langCode);
      sessionStorage.removeItem(LANG_RESET_KEY);
    } catch {
      // ignore storage errors
    }

    window.__akSuppressAutoTranslate = false;
    clearGoogTransCookies();
    document.cookie = `googtrans=/en/${langCode}; path=/; SameSite=Lax`;

    if (triggerComboChange(langCode)) {
      return;
    }

    // Lazily initialize Google Translate if it was suppressed after an English reset.
    if (typeof window.googleTranslateElementInit === 'function') {
      window.googleTranslateElementInit(true);
    }

    let attempts = 0;
    const poll = window.setInterval(() => {
      attempts += 1;
      if (triggerComboChange(langCode)) {
        window.clearInterval(poll);
        return;
      }
      if (attempts === 4 && typeof window.googleTranslateElementInit === 'function') {
        window.googleTranslateElementInit(true);
      }
      if (attempts >= 20) {
        window.clearInterval(poll);
        window.location.reload();
      }
    }, 200);
  };

  return (
    <div className="flex items-center gap-1.5 shrink-0 notranslate">
      <div className="flex items-center gap-1.5 ak-gold-container rounded-lg px-2.5 py-1.5 text-xs">
        <Globe className="w-3.5 h-3.5 shrink-0" />
        <select
          aria-label="Translate platform language"
          value={selectedLang}
          onChange={(e) => applyLanguage(e.target.value)}
          className="bg-transparent font-medium focus:outline-none cursor-pointer max-w-[115px] truncate"
        >
          {LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code} className="text-neutral-900 bg-white">
              {lang.label}
            </option>
          ))}
        </select>
      </div>
      {selectedLang !== 'en' && (
        <button
          type="button"
          onClick={resetToEnglish}
          title="Cancel translation and return to English"
          className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold ak-gold-btn whitespace-nowrap shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">English</span>
        </button>
      )}
    </div>
  );
};
