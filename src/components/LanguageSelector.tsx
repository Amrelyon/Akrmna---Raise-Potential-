import React, { useState } from 'react';
import { Globe, X } from 'lucide-react';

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

export const LanguageSelector: React.FC = () => {
  const [selectedLang, setSelectedLang] = useState('en');

  const applyLanguage = (langCode: string) => {
    setSelectedLang(langCode);

    // Update googtrans cookie for reliable Google Page Translator switching
    if (langCode === 'en') {
      document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
      document.cookie = `googtrans=/en/en; path=/;`;
    } else {
      document.cookie = `googtrans=/en/${langCode}; path=/;`;
    }

    const combo = document.querySelector('.goog-te-combo') as HTMLSelectElement | null;
    if (combo) {
      combo.value = langCode === 'en' ? '' : langCode;
      combo.dispatchEvent(new Event('change'));
    }

    // If resetting to English when Google Translate already mutated the DOM
    if (langCode === 'en') {
      const restoreBtn = document.querySelector('iframe.goog-te-banner-frame') as HTMLIFrameElement | null;
      if (restoreBtn?.contentDocument) {
        const innerBtn = restoreBtn.contentDocument.querySelector('[id*="restore"]') as HTMLElement | null;
        innerBtn?.click();
      }
      if (document.documentElement.classList.contains('translated-ltr') || document.documentElement.classList.contains('translated-rtl')) {
        window.location.reload();
      }
    }
  };

  return (
    <div className="flex items-center gap-1.5 shrink-0">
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
          onClick={() => applyLanguage('en')}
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
