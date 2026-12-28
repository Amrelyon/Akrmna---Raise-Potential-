import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Map as MapIcon,
  Newspaper,
  CalendarClock,
  Scale,
  Users,
  GraduationCap,
  Cpu,
  HeartPulse,
  Building2,
  Store,
  Landmark,
  ShieldCheck,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  Palette,
  LogIn,
  LogOut,
  AlertTriangle,
  Eye,
  MoreHorizontal,
  X,
  Bookmark,
  BookOpen,
  FlaskConical,
  MessageCircle,
  Plane,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { AkrmnaLogo } from './AkrmnaLogo';
import { LanguageSelector } from './LanguageSelector';
import { AnnouncementBanner } from './AnnouncementBanner';
import { BookmarksDrawer } from './BookmarksDrawer';
import { GlobalSearchPanel } from './GlobalSearchPanel';
import { ShareLinkButton } from './ShareLinkButton';
import { resolveDisplayImageUrl } from './MediaBlock';
import { ASSETS } from '../data/seedData';
import type { NavSection, PlatformTheme } from '../types/akrmna';

const NAV_ITEMS: { id: NavSection; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'map', label: 'Front Map', shortLabel: 'Map', icon: MapIcon },
  { id: 'news', label: 'News Feed', shortLabel: 'News', icon: Newspaper },
  { id: 'schedule', label: 'Schedule & Rooms', shortLabel: 'Schedule', icon: CalendarClock },
  { id: 'peace', label: 'The Peace', shortLabel: 'Peace', icon: Scale },
  { id: 'networking', label: 'Networking', shortLabel: 'Network', icon: Users },
  { id: 'education', label: 'Education', shortLabel: 'Learn', icon: GraduationCap },
  { id: 'technology', label: 'Technology', shortLabel: 'Tech', icon: Cpu },
  { id: 'health', label: 'Healthcare', shortLabel: 'Health', icon: HeartPulse },
  { id: 'associations', label: 'Associations', shortLabel: 'Groups', icon: Building2 },
  { id: 'marketplace', label: 'Marketplace', shortLabel: 'Market', icon: Store },
  { id: 'travel', label: 'The Travel', shortLabel: 'Travel', icon: Plane },
  { id: 'qa_services', label: 'QA & Services', shortLabel: 'QA Lab', icon: FlaskConical },
  { id: 'bank', label: 'Akrmna Bank', shortLabel: 'Bank', icon: Landmark },
  { id: 'guide', label: 'Akrmna Guide', shortLabel: 'Guide', icon: BookOpen },
  { id: 'admin', label: 'Admin Panel', shortLabel: 'Admin', icon: ShieldCheck },
];

const THEMES: { id: PlatformTheme; label: string; swatch: string }[] = [
  { id: 'light', label: 'Light White', swatch: '#FFFFFF' },
  { id: 'dark-gray', label: 'Dark Gray', swatch: '#1E1F22' },
  { id: 'dark-green', label: 'Dark Green', swatch: '#0E241B' },
  { id: 'dark-blue', label: 'Dark Blue', swatch: '#0F1B2D' },
  { id: 'dark-red', label: 'Dark Red', swatch: '#281114' },
];

export const NavigationShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    theme,
    setTheme,
    activeSection,
    setActiveSection,
    globalSearch,
    setGlobalSearch,
    currentUser,
    isSignedIn,
    isAdminUser,
    openAuthPrompt,
    signInWithGoogle,
    logoutUser,
    openProfileModal,
    triggerEmergencySos,
    unverifiedKaram,
    bookmarks,
    openPrivateChat,
    unreadPrivateCount,
  } = useAkrmna();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavMoreOpen, setMobileNavMoreOpen] = useState(false);
  const [headerMoreOpen, setHeaderMoreOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    if (!searchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  const headerRef = useRef<HTMLElement | null>(null);
  const bottomNavRef = useRef<HTMLDivElement | null>(null);
  const [headerWidth, setHeaderWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [bottomNavWidth, setBottomNavWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 390
  );

  useEffect(() => {
    const updateWidths = () => {
      if (headerRef.current) setHeaderWidth(headerRef.current.clientWidth);
      else setHeaderWidth(window.innerWidth);
      if (bottomNavRef.current && bottomNavRef.current.clientWidth > 0) {
        setBottomNavWidth(bottomNavRef.current.clientWidth);
      } else {
        setBottomNavWidth(window.innerWidth);
      }
    };
    updateWidths();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => updateWidths());
      if (headerRef.current) observer.observe(headerRef.current);
      if (bottomNavRef.current) observer.observe(bottomNavRef.current);
    }
    window.addEventListener('resize', updateWidths);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateWidths);
    };
  }, []);

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => item.id !== 'admin' || isAdminUser),
    [isAdminUser]
  );

  // Dynamically determine which header controls fit inline vs stack cleanly in the Header "More" menu
  const showSearchInline = headerWidth >= 900;
  const showLanguageInline = headerWidth >= 720;
  const showGuestBadgeInline = headerWidth >= 820;
  const showThemeInline = headerWidth >= 560;
  const showBalanceInline = headerWidth >= 480;
  const showSignOutInline = headerWidth >= 500;
  const showEmergencyText = headerWidth >= 980;

  const headerHasOverflow =
    !showSearchInline ||
    !showLanguageInline ||
    !showThemeInline ||
    (!isSignedIn && !showGuestBadgeInline) ||
    (isSignedIn && !showSignOutInline);

  // Dynamically determine how many mobile bottom-nav tabs fit cleanly alongside a "More" button
  const maxFittingBottomTabs = useMemo(() => {
    const reservedForMore = 74;
    const minTabWidth = 68;
    const count = Math.floor((Math.max(260, bottomNavWidth) - reservedForMore) / minTabWidth);
    return Math.max(2, Math.min(visibleNavItems.length, count));
  }, [bottomNavWidth, visibleNavItems.length]);

  const primaryBottomTabs = useMemo(
    () => visibleNavItems.slice(0, maxFittingBottomTabs),
    [visibleNavItems, maxFittingBottomTabs]
  );
  const overflowBottomTabs = useMemo(
    () => visibleNavItems.slice(maxFittingBottomTabs),
    [visibleNavItems, maxFittingBottomTabs]
  );
  const activeIsInMoreNav = overflowBottomTabs.some((item) => item.id === activeSection);

  useEffect(() => {
    if (!headerHasOverflow && headerMoreOpen) {
      setHeaderMoreOpen(false);
    }
  }, [headerHasOverflow, headerMoreOpen]);

  return (
    <div className="min-h-dvh flex flex-col ak-canvas">
      {/* Sticky Top Header — pinned across all mobile, tablet & desktop screens with zero overflow */}
      <header
        ref={headerRef}
        className="no-print sticky top-0 z-40 w-full ak-surface border-b shadow-sm pt-[env(safe-area-inset-top)]"
      >
        <div className="w-full px-2.5 sm:px-5 py-2 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
          {/* Brand */}
          <button
            type="button"
            onClick={() => {
              setActiveSection('map');
              setHeaderMoreOpen(false);
              setMobileNavMoreOpen(false);
            }}
            className="flex items-center gap-2 min-w-0 shrink cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-lg"
          >
            <AkrmnaLogo size={headerWidth < 400 ? 28 : 34} />
            <div className="text-left leading-tight min-w-0">
              <div className="font-cinzel font-bold text-base sm:text-xl tracking-wide whitespace-nowrap truncate">
                Akrmna
              </div>
              <div className="text-[10px] tracking-widest uppercase ak-text-muted hidden sm:block">
                Raise Potential
              </div>
            </div>
          </button>

          {/* Inline Global Search (shown when width allows; otherwise available in mobile bar & Header More menu) */}
          {showSearchInline && (
            <div className="flex items-center flex-1 max-w-md min-w-0 relative">
              <Search className="w-4 h-4 absolute left-3 opacity-60 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onFocus={() => {
                  if (globalSearch.trim()) setSearchOpen(true);
                }}
                onChange={(e) => {
                  const v = e.target.value;
                  setGlobalSearch(v);
                  setSearchOpen(Boolean(v.trim()));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearch.trim()) {
                    e.preventDefault();
                    setSearchOpen(true);
                  }
                }}
                placeholder="Search map, reality tree, people, services, UIN..."
                className="w-full pl-9 pr-8 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setGlobalSearch('');
                    setSearchOpen(false);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 p-0.5 rounded hover:bg-[#C5A059]/20 opacity-75 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Header Controls + Automatic Overflow "More" Button */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void triggerEmergencySos()}
              title="Emergency SOS — Lock GPS & Post Map Pin"
              className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-700 cursor-pointer shrink-0 min-h-[34px]"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {showEmergencyText ? <span>Emergency</span> : <span className="hidden xs:inline sm:inline text-[11px]">SOS</span>}
            </button>

            <button
              type="button"
              onClick={() => openPrivateChat()}
              title="Private Messages"
              aria-label="Open private messages"
              className="ak-gold-container px-2 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 min-h-[34px] relative"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#B89246]" />
              {unreadPrivateCount > 0 && (
                <span className="px-1 rounded-full bg-red-600 text-white font-mono-num text-[10px] font-bold">
                  {unreadPrivateCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setBookmarksOpen(true)}
              title="Saved Bookmarks"
              aria-label="Open saved bookmarks"
              className="ak-gold-container px-2 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 min-h-[34px]"
            >
              <Bookmark className="w-3.5 h-3.5 text-[#B89246]" />
              {bookmarks.length > 0 && (
                <span className="font-mono-num text-[10px] font-bold">{bookmarks.length}</span>
              )}
            </button>

            {showLanguageInline && <LanguageSelector />}

            {showThemeInline && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setThemeDropdownOpen((v) => !v)}
                  aria-label="Select platform theme"
                  className="ak-gold-container px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0 min-h-[34px]"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">{THEMES.find((t) => t.id === theme)?.label}</span>
                </button>
                {themeDropdownOpen && (
                  <div
                    className="absolute right-0 mt-1.5 w-44 ak-surface border rounded-xl shadow-xl p-1.5 z-50 space-y-1"
                    onMouseLeave={() => setThemeDropdownOpen(false)}
                  >
                    {THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setTheme(t.id);
                          setThemeDropdownOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                          theme === t.id ? 'ak-gold-btn' : 'hover:opacity-80'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-[#C5A059] shrink-0"
                          style={{ backgroundColor: t.swatch }}
                        />
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Profile & Login */}
            {isSignedIn ? (
              <>
                <button
                  type="button"
                  onClick={() => openProfileModal(currentUser.uid)}
                  className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] cursor-pointer shrink-0 min-h-[34px]"
                >
                  <img
                    src={resolveDisplayImageUrl(currentUser.avatarUrl) || ASSETS.certificateSeal}
                    alt={currentUser.displayName}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallbackApplied) return;
                      img.dataset.fallbackApplied = '1';
                      img.src = ASSETS.certificateSeal;
                    }}
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                  {headerWidth >= 600 && (
                    <span className="text-xs font-medium max-w-[96px] truncate">{currentUser.displayName}</span>
                  )}
                  {showBalanceInline && (
                    <span className="text-[11px] font-mono-num text-[#B89246] font-semibold whitespace-nowrap">
                      {currentUser.balanceKaram.toFixed(0)}K
                      {unverifiedKaram > 0 && (
                        <span className="text-amber-600 ml-1" title="Unverified Karam (Cannot deal until verified)">
                          (+{unverifiedKaram.toFixed(0)} Unv)
                        </span>
                      )}
                    </span>
                  )}
                </button>
                {showSignOutInline && (
                  <button
                    type="button"
                    onClick={logoutUser}
                    title="Sign Out"
                    className="p-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] cursor-pointer shrink-0 min-h-[34px] min-w-[34px] flex items-center justify-center"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </>
            ) : (
              <>
                {showGuestBadgeInline && (
                  <button
                    type="button"
                    onClick={() => openAuthPrompt('view your member profile, UIN, and Karam balance')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] text-xs font-medium ak-text-muted hover:border-[#C5A059] cursor-pointer shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#B89246]" />
                    <span>Guest View Only</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold ak-gold-btn inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 min-h-[34px]"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">Login</span>
                  <span className="hidden sm:inline">Google Login</span>
                </button>
              </>
            )}

            {/* Header Overflow "More" Button whenever screen width can't fit all controls */}
            {headerHasOverflow && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMoreOpen((o) => !o);
                    setMobileNavMoreOpen(false);
                  }}
                  aria-expanded={headerMoreOpen}
                  aria-label="More header controls"
                  className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 min-h-[34px] ${
                    headerMoreOpen ? 'ak-gold-btn' : 'ak-gold-container'
                  }`}
                >
                  {headerMoreOpen ? <X className="w-3.5 h-3.5" /> : <MoreHorizontal className="w-3.5 h-3.5" />}
                  <span>More</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Header "More" Popover Drawer */}
        {headerMoreOpen && (
          <>
            <div
              className="fixed inset-0 z-40 bg-black/35"
              onClick={() => setHeaderMoreOpen(false)}
            />
            <div className="fixed sm:absolute left-2.5 right-2.5 sm:left-auto sm:right-4 top-[calc(3.4rem+env(safe-area-inset-top))] sm:top-full sm:mt-1.5 sm:w-80 ak-surface border border-[#C5A059] rounded-2xl shadow-2xl p-3.5 z-50 space-y-3 max-h-[75dvh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[var(--ak-border)] pb-2">
                <span className="font-cinzel font-bold text-sm">Platform Controls</span>
                <button
                  type="button"
                  onClick={() => setHeaderMoreOpen(false)}
                  aria-label="Close header menu"
                  className="p-1 rounded-lg hover:bg-[#C5A059]/15 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!showSearchInline && (
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold ak-text-muted block">Global Search</span>
                  <div className="relative flex items-center">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 opacity-60 pointer-events-none" />
                    <input
                      type="search"
                      value={globalSearch}
                      onFocus={() => {
                        if (globalSearch.trim()) setSearchOpen(true);
                      }}
                      onChange={(e) => {
                        const v = e.target.value;
                        setGlobalSearch(v);
                        setSearchOpen(Boolean(v.trim()));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && globalSearch.trim()) {
                          e.preventDefault();
                          setHeaderMoreOpen(false);
                          setSearchOpen(true);
                        }
                      }}
                      placeholder="Search people, map, UIN, guides..."
                      className="w-full pl-8 pr-8 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
                    />
                    {globalSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setGlobalSearch('');
                          setSearchOpen(false);
                        }}
                        aria-label="Clear search"
                        className="absolute right-2 p-0.5 rounded hover:bg-[#C5A059]/20 opacity-75 hover:opacity-100 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {!showLanguageInline && (
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold ak-text-muted block">Language</span>
                  <LanguageSelector />
                </div>
              )}

              {!showThemeInline && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold ak-text-muted block">Theme</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer ${
                          theme === t.id ? 'ak-gold-btn' : 'border border-[var(--ak-border)]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-[#C5A059] shrink-0"
                          style={{ backgroundColor: t.swatch }}
                        />
                        <span className="truncate">{t.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-[var(--ak-border)] space-y-2 text-xs">
                {isSignedIn ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{currentUser.displayName}</div>
                      <div className="font-mono-num text-[11px] text-[#B89246]">
                        {currentUser.uin} · {currentUser.balanceKaram.toFixed(2)} Verified K
                        {unverifiedKaram > 0 ? ` · ${unverifiedKaram.toFixed(2)} Unverified K` : ''}
                      </div>
                    </div>
                    {!showSignOutInline && (
                      <button
                        type="button"
                        onClick={() => {
                          setHeaderMoreOpen(false);
                          logoutUser();
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Sign Out
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className="ak-text-muted text-[11px]">Guest View-Only Mode</span>
                    <button
                      type="button"
                      onClick={() => {
                        setHeaderMoreOpen(false);
                        void signInWithGoogle();
                      }}
                      className="px-3 py-1.5 rounded-lg ak-gold-btn text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <LogIn className="w-3.5 h-3.5" /> Sign in
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </header>

      <AnnouncementBanner />

      {!isSignedIn && (
        <div className="no-print ak-gold-container-soft border-b border-[#C5A059]/40 px-3 sm:px-4 py-1.5 text-[11px] sm:text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 min-w-0">
            <Eye className="w-3.5 h-3.5 text-[#9C7A35] shrink-0" />
            <span className="truncate sm:whitespace-normal">
              <strong>Guest View-Only:</strong> Browse freely; sign in with Google to participate.
            </span>
          </span>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-2.5 py-1 rounded-md ak-gold-btn text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <LogIn className="w-3 h-3" /> Sign in
          </button>
        </div>
      )}

      {/* Main Body with Desktop Collapsible Left Sidebar */}
      <div className="flex flex-1 min-h-0">
        <aside
          className={`no-print hidden lg:flex flex-col ak-sidebar border-r transition-all duration-200 shrink-0 ${
            sidebarCollapsed ? 'w-[68px]' : 'w-[244px]'
          }`}
        >
          <div className="p-2.5 flex justify-end border-b border-[var(--ak-border)]">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label="Toggle sidebar"
              className="p-1.5 rounded-lg hover:bg-[#C5A059]/15 cursor-pointer"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>
          <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <div key={item.id} className="group flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveSection(item.id)}
                    title={item.label}
                    className={`flex-1 min-w-0 flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer ${
                      active ? 'ak-gold-container font-semibold' : 'hover:bg-[#C5A059]/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 text-[#B89246]" />
                    {!sidebarCollapsed && (
                      <span className={`truncate ${item.id === 'peace' ? 'font-cinzel font-bold' : ''}`}>
                        {item.label}
                      </span>
                    )}
                  </button>
                  {!sidebarCollapsed && (
                    <ShareLinkButton
                      section={item.id}
                      title={`${item.label} — Akrmna`}
                      iconOnly
                      compact
                      variant="subtle"
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                    />
                  )}
                </div>
              );
            })}
          </nav>
          {!sidebarCollapsed && (
            <div className="p-3 border-t border-[var(--ak-border)] text-xs space-y-1">
              <div className="font-mono-num font-semibold text-[#B89246]">
                {isSignedIn ? currentUser.uin : 'GUEST (VIEW ONLY)'}
              </div>
              <div className="ak-text-muted truncate">
                {isSignedIn ? `${currentUser.district}, ${currentUser.city}` : 'Sign in with Google to participate'}
              </div>
            </div>
          )}
        </aside>

        {/* Main Viewport — padded cleanly above the fixed mobile bottom nav bar */}
        <main className="flex-1 min-w-0 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0 flex flex-col">
          {/* Mobile Search Bar when inline header search is tucked away */}
          {!showSearchInline && (
            <div className="no-print px-2.5 sm:px-3 py-1.5 border-b border-[var(--ak-border)] ak-surface">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 absolute left-3 opacity-60 pointer-events-none" />
                <input
                  type="search"
                  value={globalSearch}
                  onFocus={() => {
                    if (globalSearch.trim()) setSearchOpen(true);
                  }}
                  onChange={(e) => {
                    const v = e.target.value;
                    setGlobalSearch(v);
                    setSearchOpen(Boolean(v.trim()));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && globalSearch.trim()) {
                      e.preventDefault();
                      setSearchOpen(true);
                    }
                  }}
                  placeholder="Search Akrmna globally..."
                  className="w-full pl-8 pr-8 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
                />
                {globalSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setGlobalSearch('');
                      setSearchOpen(false);
                    }}
                    aria-label="Clear search"
                    className="absolute right-2 p-0.5 rounded hover:bg-[#C5A059]/20 opacity-75 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="no-print flex items-center justify-between gap-2 px-3 sm:px-5 py-1.5 border-b border-[var(--ak-border)] ak-surface/80 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {(() => {
                const current = NAV_ITEMS.find((n) => n.id === activeSection);
                const Icon = current?.icon || MapIcon;
                return (
                  <>
                    <Icon className="w-3.5 h-3.5 text-[#B89246] shrink-0" />
                    <span className="font-semibold truncate">{current?.label || activeSection}</span>
                  </>
                );
              })()}
            </div>
            <ShareLinkButton
              section={activeSection}
              title={`${NAV_ITEMS.find((n) => n.id === activeSection)?.label || activeSection} — Akrmna`}
              label="Share Section"
              compact
              variant="gold"
            />
          </div>

          <div className="flex-1 min-w-0">{children}</div>
        </main>
      </div>

      {/* Backdrop for Mobile Bottom Navigation "More" Drawer */}
      {mobileNavMoreOpen && (
        <div
          className="no-print lg:hidden fixed inset-0 z-30 bg-black/45"
          onClick={() => setMobileNavMoreOpen(false)}
        />
      )}

      {/* Fixed Sticky Mobile/Tablet Bottom Navigation Bar + Dynamic "More" Stack */}
      <nav
        ref={bottomNavRef}
        aria-label="Mobile Navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 ak-surface border-t shadow-[0_-6px_24px_rgba(0,0,0,0.14)] pb-[env(safe-area-inset-bottom)]"
      >
        {mobileNavMoreOpen && (
          <div className="p-3 border-b border-[var(--ak-border)] space-y-2.5 max-h-[60dvh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <span className="font-cinzel font-bold text-xs uppercase tracking-wider text-[#B89246]">
                More Sections
              </span>
              <span className="font-mono-num text-[11px] ak-text-muted truncate">
                {isSignedIn ? `${currentUser.uin}` : 'Guest Mode'}
              </span>
              <button
                type="button"
                onClick={() => setMobileNavMoreOpen(false)}
                aria-label="Close sections menu"
                className="p-1 rounded-lg hover:bg-[#C5A059]/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-4 gap-2">
              {(overflowBottomTabs.length > 0 ? overflowBottomTabs : visibleNavItems).map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileNavMoreOpen(false);
                    }}
                    className={`flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl text-[11px] text-center cursor-pointer min-h-[56px] ${
                      active ? 'ak-gold-container font-semibold' : 'border border-[var(--ak-border)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-[#B89246] shrink-0" />
                    <span className="truncate w-full leading-tight">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-stretch justify-between px-1.5 py-1 gap-1">
          {primaryBottomTabs.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileNavMoreOpen(false);
                }}
                className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-lg text-[10px] sm:text-[11px] cursor-pointer min-h-[44px] ${
                  active ? 'ak-gold-container-soft text-[#B89246] font-bold' : 'ak-text-muted'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-full leading-tight">{item.shortLabel}</span>
              </button>
            );
          })}

          {overflowBottomTabs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMobileNavMoreOpen((o) => !o);
                setHeaderMoreOpen(false);
              }}
              aria-expanded={mobileNavMoreOpen}
              className={`shrink-0 min-w-[64px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-semibold cursor-pointer min-h-[44px] ${
                mobileNavMoreOpen || activeIsInMoreNav
                  ? 'ak-gold-btn'
                  : 'ak-gold-container'
              }`}
            >
              {mobileNavMoreOpen ? <X className="w-4 h-4 shrink-0" /> : <MoreHorizontal className="w-4 h-4 shrink-0" />}
              <span className="leading-tight">More ({overflowBottomTabs.length})</span>
            </button>
          )}
        </div>
      </nav>

      <GlobalSearchPanel open={searchOpen} onClose={() => setSearchOpen(false)} />
      <BookmarksDrawer open={bookmarksOpen} onClose={() => setBookmarksOpen(false)} />
    </div>
  );
};
