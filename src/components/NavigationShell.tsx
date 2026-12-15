import React, { useState } from 'react';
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
  ChevronUp,
  ChevronDown,
  Palette,
  LogIn,
  LogOut,
  AlertTriangle,
  Eye,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { AkrmnaLogo } from './AkrmnaLogo';
import { LanguageSelector } from './LanguageSelector';
import type { NavSection, PlatformTheme } from '../types/akrmna';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'map', label: 'Front Map', icon: MapIcon },
  { id: 'news', label: 'News Feed', icon: Newspaper },
  { id: 'schedule', label: 'Schedule & Rooms', icon: CalendarClock },
  { id: 'peace', label: 'The Peace', icon: Scale },
  { id: 'networking', label: 'Networking', icon: Users },
  { id: 'education', label: 'Education', icon: GraduationCap },
  { id: 'technology', label: 'Technology', icon: Cpu },
  { id: 'health', label: 'Healthcare', icon: HeartPulse },
  { id: 'associations', label: 'Associations', icon: Building2 },
  { id: 'marketplace', label: 'Marketplace', icon: Store },
  { id: 'bank', label: 'Akrmna Bank', icon: Landmark },
  { id: 'admin', label: 'Admin Panel', icon: ShieldCheck },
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
  } = useAkrmna();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter((item) => item.id !== 'admin' || isAdminUser);

  return (
    <div className="min-h-screen flex flex-col ak-canvas">
      {/* Top Header */}
      <header className="no-print sticky top-0 z-40 ak-surface border-b px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveSection('map')}
            className="flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-lg"
          >
            <AkrmnaLogo size={34} />
            <div className="text-left leading-tight">
              <div className="font-cinzel font-bold text-lg sm:text-xl tracking-wide whitespace-nowrap">Akrmna</div>
              <div className="text-[10px] tracking-widest uppercase ak-text-muted hidden sm:block">Raise Potential</div>
            </div>
          </button>
        </div>

        {/* Global Search */}
        <div className="hidden md:flex items-center flex-1 max-w-md relative">
          <Search className="w-4 h-4 absolute left-3 opacity-60 pointer-events-none" />
          <input
            type="search"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Search map, reality tree, people, services, UIN..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
          />
        </div>

        {/* Controls: Emergency, Language, Theme, Auth & Profile */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void triggerEmergencySos()}
            title="Emergency SOS — Lock GPS & Post Map Pin"
            className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-700 cursor-pointer shrink-0"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Emergency</span>
          </button>

          <LanguageSelector />

          {/* 5-Theme Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setThemeDropdownOpen((v) => !v)}
              aria-label="Select platform theme"
              className="ak-gold-container px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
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

          {/* Profile & Login */}
          {isSignedIn ? (
            <>
              <button
                type="button"
                onClick={() => openProfileModal(currentUser.uid)}
                className="flex items-center gap-2 px-2 py-1 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] cursor-pointer shrink-0"
              >
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.displayName}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover"
                />
                <span className="hidden sm:block text-xs font-medium max-w-[96px] truncate">
                  {currentUser.displayName}
                </span>
                <span className="hidden md:inline text-[11px] font-mono-num text-[#B89246] font-semibold">
                  {currentUser.balanceKaram.toFixed(0)}K
                </span>
              </button>
              <button
                type="button"
                onClick={logoutUser}
                title="Sign Out"
                className="p-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuthPrompt('view your member profile, UIN, and Karam balance')}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] text-xs font-medium ak-text-muted hover:border-[#C5A059] cursor-pointer shrink-0"
              >
                <Eye className="w-3.5 h-3.5 text-[#B89246]" />
                <span>Guest View Only</span>
              </button>
              <button
                type="button"
                onClick={signInWithGoogle}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold ak-gold-btn inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Google Login</span>
              </button>
            </>
          )}
        </div>
      </header>

      {!isSignedIn && (
        <div className="no-print ak-gold-container-soft border-b border-[#C5A059]/40 px-4 py-1.5 text-[11px] sm:text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-[#9C7A35] shrink-0" />
            <span>
              <strong>Guest View-Only Mode:</strong> You can browse all maps, feeds, rooms, and records freely. Sign in with your Google account to participate.
            </span>
          </span>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-2.5 py-1 rounded-md ak-gold-btn text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <LogIn className="w-3 h-3" /> Sign in with Google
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
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  title={item.label}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer ${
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

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 pb-16 lg:pb-0 flex flex-col">
          {/* Mobile Search Bar */}
          <div className="no-print md:hidden px-3 py-2 border-b border-[var(--ak-border)]">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 absolute left-3 opacity-60 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search Akrmna globally..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs"
              />
            </div>
          </div>

          <div className="flex-1 min-w-0">{children}</div>
        </main>
      </div>

      {/* Mobile Collapsible Bottom Navigation Bar */}
      <div className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 ak-surface border-t shadow-lg">
        {mobileMenuOpen && (
          <div className="p-3 border-b border-[var(--ak-border)] grid grid-cols-3 gap-2 max-h-[55vh] overflow-y-auto">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 p-2.5 rounded-lg text-[11px] text-center cursor-pointer ${
                    active ? 'ak-gold-container font-semibold' : 'border border-[var(--ak-border)]'
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#B89246]" />
                  <span className="truncate w-full">{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
        <div className="flex items-center justify-around px-2 py-1.5">
          {visibleNavItems.slice(0, 4).map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-md text-[10px] cursor-pointer ${
                  active ? 'text-[#B89246] font-bold' : 'ak-text-muted'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-[60px]">{item.label.split(' ')[0]}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-md text-[10px] ak-gold-container cursor-pointer"
          >
            {mobileMenuOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            <span>Sections</span>
          </button>
        </div>
      </div>
    </div>
  );
};
