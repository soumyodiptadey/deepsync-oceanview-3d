import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  Database,
  GitCompareArrows,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Palette,
  SlidersHorizontal,
  User,
  UserPlus,
  Waves,
  X
} from 'lucide-react';
import { loginAccount, registerAccount, signInSession } from '../api/client';
import type { AppTab, AuthUser, ColorPaletteId, GraphicsQuality, NotificationItem } from '../types';

interface TopNavBarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  dateTimeLabel: string;
  connectionLabel: string;
  activeRegionName: string;
  isFetching: boolean;
  notifications: NotificationItem[];
  onClearNotifications: () => void;
  palette: ColorPaletteId;
  onPaletteChange: (p: ColorPaletteId) => void;
  percentileClip: boolean;
  onTogglePercentileClip: () => void;
  quality: GraphicsQuality;
  onQualityChange: (q: GraphicsQuality) => void;
  user: AuthUser | null;
  onSignedIn: (user: AuthUser) => void;
  onSignOut: () => void;
}

function GoogleLogo({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function TopNavBar({
  activeTab,
  onTabChange,
  dateTimeLabel,
  connectionLabel,
  activeRegionName,
  isFetching,
  notifications,
  onClearNotifications,
  palette,
  onPaletteChange,
  percentileClip,
  onTogglePercentileClip,
  quality,
  onQualityChange,
  user,
  onSignedIn,
  onSignOut
}: TopNavBarProps) {
  const [openMenu, setOpenMenu] = useState<'notifications' | 'settings' | 'auth' | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [googleStep, setGoogleStep] = useState(false);

  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');

  const [fullNameInput, setFullNameInput] = useState('');
  const [orgInput, setOrgInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setOpenMenu(null);
  }, [activeTab]);

  useEffect(() => {
    if (!openMenu) {
      setGoogleStep(false);
      setAuthError(null);
      return;
    }
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [openMenu]);

  const openAuthModal = (mode: 'login' | 'signup') => {
    if (openMenu === 'auth' && authMode === mode) {
      setOpenMenu(null);
      return;
    }
    setAuthMode(mode);
    setGoogleStep(false);
    setAuthError(null);
    setOpenMenu('auth');
  };

  const handleGoogleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = googleEmail.trim();
    if (!trimmedEmail) {
      setAuthError('Enter your Google email address');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const signed = await signInSession({
        provider: 'google',
        email: trimmedEmail,
        name: googleName.trim() || undefined
      });
      onSignedIn(signed);
      setGoogleStep(false);
      setOpenMenu(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !passwordInput.trim()) {
      setAuthError('Enter both email and password');
      return;
    }
    if (authMode === 'signup') {
      if (fullNameInput.trim().length < 2) {
        setAuthError('Enter your full name');
        return;
      }
      if (passwordInput.length < 6) {
        setAuthError('Password must be at least 6 characters');
        return;
      }
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const signed =
        authMode === 'signup'
          ? await registerAccount({
              name: fullNameInput.trim(),
              email: emailInput.trim(),
              password: passwordInput,
              organization: orgInput.trim() || undefined
            })
          : await loginAccount({
              email: emailInput.trim(),
              password: passwordInput
            });
      onSignedIn(signed);
      setPasswordInput('');
      setOpenMenu(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const tabs: Array<{ id: AppTab; label: string; icon: React.ReactNode }> = [
    { id: 'explore', label: 'Explore', icon: <LayoutDashboard size={13} /> },
    { id: 'compare', label: 'Compare', icon: <GitCompareArrows size={13} /> },
    { id: 'catalog', label: 'Catalog', icon: <BookOpen size={13} /> }
  ];

  return (
    <header
      ref={headerRef}
      className="relative z-50 flex h-[64px] shrink-0 items-center justify-between border-b border-white/10 bg-[#050d18]/80 px-3.5 backdrop-blur-2xl md:h-[68px] md:px-5"
    >
      {/* Left: iOS App Icon & Title */}
      <div className="flex min-w-0 items-center gap-3 md:gap-6">
        <button onClick={() => onTabChange('explore')} className="flex items-center gap-2.5 text-left">
          <div className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-[12px] bg-gradient-to-br from-[#0A84FF] via-[#32ADE6] to-[#5E5CE6] shadow-[0_6px_18px_rgba(10,132,255,0.35)] ring-1 ring-white/25 md:h-10 md:w-10">
            <Waves size={18} className="text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate text-[14px] font-semibold tracking-tight text-white md:text-[15px]">
                OceanView
              </h1>
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-ios-cyan ring-1 ring-white/15">
                3D
              </span>
            </div>
            <p className="hidden text-[10px] tracking-wide text-slate-400 sm:block">
              DEEPSYNC · INCOIS
            </p>
          </div>
        </button>

        {/* Desktop iOS Segmented Control */}
        <nav
          className="hidden h-9 items-center gap-0.5 rounded-full border border-white/12 bg-white/[0.06] p-1 backdrop-blur-xl md:flex"
          aria-label="Primary"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                aria-current={active ? 'page' : undefined}
                onClick={() => onTabChange(tab.id)}
                className={`flex h-7 items-center gap-1.5 rounded-full px-3.5 text-[11px] font-medium transition-all ${
                  active
                    ? 'bg-white/18 text-white shadow-[0_2px_10px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.22)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.icon} {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Right: Dynamic Island Pill, Notifications, Settings, Sign Up & Log In */}
      <div className="flex items-center gap-1.5 md:gap-2.5">
        <div className="ios-dynamic-island hidden items-center gap-2 rounded-full px-3.5 py-1.5 xl:flex">
          <span className="relative flex h-2 w-2">
            <span
              className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-50 ${
                isFetching ? 'bg-ios-orange' : 'bg-ios-green'
              }`}
            />
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${
                isFetching ? 'bg-ios-orange' : 'bg-ios-green'
              }`}
            />
          </span>
          <span className="text-[11px] font-medium text-slate-100">{connectionLabel}</span>
          <span className="h-3 w-px bg-white/15" />
          <span className="text-[10px] font-semibold text-ios-cyan">{activeRegionName}</span>
          <span className="h-3 w-px bg-white/15" />
          <span className="flex items-center gap-1 font-mono text-[10px] tabular-nums text-slate-400">
            <Database size={11} className="text-ios-cyan" />
            {dateTimeLabel}
          </span>
          <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[9px] uppercase text-slate-200">
            {quality}
          </span>
        </div>

        <button
          aria-label="Notifications"
          aria-expanded={openMenu === 'notifications'}
          onClick={() => setOpenMenu((m) => (m === 'notifications' ? null : 'notifications'))}
          className={`relative grid h-9 w-9 place-items-center rounded-full border transition-all ${
            openMenu === 'notifications'
              ? 'border-ios-blue/60 bg-ios-blue/20 text-white'
              : 'border-white/12 bg-white/[0.06] text-slate-300 hover:bg-white/12 hover:text-white'
          }`}
        >
          <Bell size={15} />
          {notifications.length > 0 && (
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-ios-blue ring-2 ring-[#050d18]" />
          )}
        </button>

        <button
          aria-label="Settings"
          aria-expanded={openMenu === 'settings'}
          onClick={() => setOpenMenu((m) => (m === 'settings' ? null : 'settings'))}
          className={`grid h-9 w-9 place-items-center rounded-full border transition-all ${
            openMenu === 'settings'
              ? 'border-ios-blue/60 bg-ios-blue/20 text-white'
              : 'border-white/12 bg-white/[0.06] text-slate-300 hover:bg-white/12 hover:text-white'
          }`}
        >
          <SlidersHorizontal size={15} />
        </button>

        {!user ? (
          <div className="flex items-center gap-1.5">
            <button
              aria-label="Sign Up"
              aria-expanded={openMenu === 'auth' && authMode === 'signup'}
              onClick={() => openAuthModal('signup')}
              className="hidden h-9 items-center gap-1.5 rounded-full border border-white/14 bg-white/[0.08] px-3 text-[11px] font-semibold text-white hover:bg-white/15 sm:flex"
            >
              <UserPlus size={13} className="text-ios-cyan" />
              <span>Sign Up</span>
            </button>
            <button
              aria-label="Log In"
              aria-expanded={openMenu === 'auth' && authMode === 'login'}
              onClick={() => openAuthModal('login')}
              className="flex h-9 items-center gap-1.5 rounded-full bg-ios-blue px-3.5 text-[11px] font-semibold text-white shadow-[0_4px_14px_rgba(10,132,255,0.4)] hover:bg-[#1a8cff]"
            >
              <LogIn size={13} />
              <span>Log In</span>
            </button>
          </div>
        ) : (
          <button
            aria-label="Account menu"
            aria-expanded={openMenu === 'auth'}
            onClick={() => setOpenMenu((m) => (m === 'auth' ? null : 'auth'))}
            className="flex items-center gap-2 rounded-full border border-white/14 bg-white/[0.08] p-1 pr-2.5 hover:bg-white/14"
          >
            <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-ios-blue to-ios-indigo text-[10px] font-bold text-white shadow-inner">
              {user.initials}
            </span>
            <span className="hidden text-left leading-tight sm:block">
              <span className="block max-w-[110px] truncate text-[11px] font-medium text-white">
                {user.name}
              </span>
              <span className="block text-[9px] text-ios-cyan">
                {user.provider === 'google' ? 'Google' : user.organization || 'Signed In'}
              </span>
            </span>
          </button>
        )}
      </div>

      {/* Notifications Popover */}
      {openMenu === 'notifications' && (
        <div className="ios-popover-solid absolute right-3.5 top-[70px] z-50 w-[min(340px,calc(100vw-28px))] rounded-[22px] p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-wide text-white">Telemetry Activity</p>
            <div className="flex items-center gap-2">
              {notifications.length > 0 && (
                <button onClick={onClearNotifications} className="text-[11px] font-medium text-ios-blue">
                  Clear
                </button>
              )}
              <button
                aria-label="Close telemetry log"
                onClick={() => setOpenMenu(null)}
                className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-slate-300 hover:text-white"
              >
                <X size={12} />
              </button>
            </div>
          </div>
          <div className="max-h-[260px] space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-5 text-center text-[11px] text-slate-400">No recent telemetry events.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="ios-popover-card rounded-[14px] p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-white">{n.title}</span>
                    <span className="font-mono text-[9px] text-slate-400">{n.timestamp}</span>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-300">{n.detail}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Display Settings Popover */}
      {openMenu === 'settings' && (
        <div className="ios-popover-solid absolute right-3.5 top-[70px] z-50 w-[min(310px,calc(100vw-28px))] rounded-[22px] p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Palette size={14} className="text-ios-cyan" />
              <p className="text-[12px] font-semibold text-white">Display Settings</p>
            </div>
            <button
              aria-label="Close display settings"
              onClick={() => setOpenMenu(null)}
              className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-slate-300 hover:text-white"
            >
              <X size={12} />
            </button>
          </div>
          <div className="space-y-3">
            <div className="ios-popover-card rounded-[16px] p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  3D Graphics & FPS
                </p>
                <span className="font-mono text-[9px] uppercase text-ios-cyan">{quality}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-black/35 p-1">
                {(
                  [
                    ['eco', 'Eco'],
                    ['balanced', 'Balanced'],
                    ['ultra', 'Ultra']
                  ] as Array<[GraphicsQuality, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => onQualityChange(id)}
                    className={`rounded-lg py-1.5 text-[11px] font-medium ${
                      quality === id ? 'bg-ios-blue text-white shadow-sm' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[10px] text-slate-400">
                {quality === 'eco'
                  ? 'Lightweight DPR 1.0 & fast shaders for smooth mid-end / mobile performance.'
                  : quality === 'balanced'
                    ? 'Adaptive resolution, sunlit caustics, and smooth 60fps on mid-end GPUs.'
                    : 'Full-detail bathymetric contours, capillary wave glitter & high-density mesh.'}
              </p>
            </div>
            <div className="ios-popover-card rounded-[16px] p-3">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Color Scale
              </p>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-black/35 p-1">
                {(['thermal', 'viridis', 'chlorophyll'] as ColorPaletteId[]).map((id) => (
                  <button
                    key={id}
                    onClick={() => onPaletteChange(id)}
                    className={`rounded-lg py-1.5 text-[11px] font-medium capitalize ${
                      palette === id ? 'bg-white/20 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {id}
                  </button>
                ))}
              </div>
            </div>
            <div className="ios-popover-card flex items-center justify-between rounded-[16px] p-3">
              <div className="pr-2">
                <p className="text-[12px] font-medium text-white">Percentile Clipping</p>
                <p className="text-[10px] text-slate-400">5th–95th adaptive contrast</p>
              </div>
              <button
                aria-label="Toggle percentile clipping"
                aria-pressed={percentileClip}
                onClick={onTogglePercentileClip}
                className={`relative h-[26px] w-[46px] shrink-0 rounded-full transition-colors ${
                  percentileClip ? 'bg-ios-green' : 'bg-white/18'
                }`}
              >
                <span
                  className={`absolute top-[2px] h-[22px] w-[22px] rounded-full bg-white shadow-md transition-all ${
                    percentileClip ? 'left-[22px]' : 'left-[2px]'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auth Popover: Sign Up / Log In / Google / Profile */}
      {openMenu === 'auth' && (
        <div className="ios-popover-solid absolute right-3.5 top-[70px] z-50 w-[min(346px,calc(100vw-28px))] rounded-[22px] p-4">
          {user ? (
            <>
              <div className="flex items-center justify-between">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-ios-blue to-ios-indigo text-[13px] font-bold text-white">
                    {user.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-white">{user.name}</p>
                    <p className="truncate text-[10px] text-slate-400">{user.email}</p>
                  </div>
                </div>
                <button
                  aria-label="Close account menu"
                  onClick={() => setOpenMenu(null)}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 text-slate-300 hover:text-white"
                >
                  <X size={12} />
                </button>
              </div>

              <div className="ios-popover-card mt-3 space-y-2 rounded-[16px] p-3 text-[11px] text-slate-300">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Provider</span>
                  <span className="flex items-center gap-1.5 font-medium text-white">
                    {user.provider === 'google' && <GoogleLogo size={13} />}
                    {user.provider === 'google' ? 'Google Account' : 'OceanView Account'}
                  </span>
                </div>
                {user.organization && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Organization</span>
                    <span className="font-medium text-white">{user.organization}</span>
                  </div>
                )}
                <p className="flex items-center gap-1.5 text-ios-green">
                  <CheckCircle2 size={13} /> INCOIS Catalog & Workspace Active
                </p>
              </div>

              <button
                onClick={() => {
                  onSignOut();
                  setOpenMenu(null);
                }}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-[14px] border border-ios-red/35 bg-ios-red/15 py-2 text-[11px] font-semibold text-ios-red hover:bg-ios-red/25"
              >
                <LogOut size={13} /> Sign Out
              </button>
            </>
          ) : googleStep ? (
            <form onSubmit={handleGoogleContinue} className="space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setGoogleStep(false);
                    setAuthError(null);
                  }}
                  className="flex items-center gap-1 text-[11px] font-medium text-ios-blue hover:text-ios-cyan"
                >
                  <ArrowLeft size={13} /> Back
                </button>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
                  <GoogleLogo size={14} /> Continue with Google
                </div>
                <button
                  type="button"
                  aria-label="Close login"
                  onClick={() => setOpenMenu(null)}
                  className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-slate-300 hover:text-white"
                >
                  <X size={12} />
                </button>
              </div>

              <div className="ios-popover-card space-y-2.5 rounded-[16px] p-3">
                <label className="block">
                  <span className="mb-1 block text-[10px] font-medium text-slate-400">Google Email</span>
                  <input
                    type="email"
                    required
                    placeholder="you@gmail.com"
                    value={googleEmail}
                    onChange={(e) => setGoogleEmail(e.target.value)}
                    className="w-full rounded-[10px] border border-white/12 bg-[#091321] px-2.5 py-2 text-[11px] text-white outline-none focus:border-ios-blue"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] font-medium text-slate-400">
                    Display Name (optional)
                  </span>
                  <input
                    type="text"
                    placeholder="Your full name"
                    value={googleName}
                    onChange={(e) => setGoogleName(e.target.value)}
                    className="w-full rounded-[10px] border border-white/12 bg-[#091321] px-2.5 py-2 text-[11px] text-white outline-none focus:border-ios-blue"
                  />
                </label>
              </div>

              {authError && <p className="text-[10px] text-ios-red">{authError}</p>}

              <button
                type="submit"
                disabled={authLoading}
                className="flex w-full items-center justify-center gap-2 rounded-[14px] bg-white py-2.5 text-[12px] font-semibold text-slate-900 shadow-md hover:bg-slate-100 disabled:opacity-50"
              >
                <GoogleLogo size={15} />
                {authLoading ? 'Signing in…' : 'Confirm Google Sign-In'}
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[13px] font-semibold text-white">
                    {authMode === 'signup' ? 'Create Account' : 'Welcome Back'}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {authMode === 'signup'
                      ? 'Sign up for OceanView 3D'
                      : 'Log in to OceanView 3D'}
                  </p>
                </div>
                <button
                  aria-label="Close auth menu"
                  onClick={() => setOpenMenu(null)}
                  className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-slate-300 hover:text-white"
                >
                  <X size={12} />
                </button>
              </div>

              {/* iOS Segmented Mode Switch: Log In | Sign Up */}
              <div className="grid grid-cols-2 gap-1 rounded-full bg-[#091321] p-1 ring-1 ring-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className={`rounded-full py-1.5 text-[11px] font-semibold transition-all ${
                    authMode === 'login' ? 'bg-ios-blue text-white shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError(null);
                  }}
                  className={`rounded-full py-1.5 text-[11px] font-semibold transition-all ${
                    authMode === 'signup' ? 'bg-ios-blue text-white shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Sign Up
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setGoogleStep(true);
                  setAuthError(null);
                }}
                className="flex w-full items-center justify-center gap-2.5 rounded-[14px] bg-white py-2.5 text-[12px] font-semibold text-slate-900 shadow-md hover:bg-slate-100"
              >
                <GoogleLogo size={16} />
                <span>Continue with Google</span>
              </button>

              <div className="flex items-center gap-2 text-[10px] text-slate-500">
                <span className="h-px flex-1 bg-white/10" />
                <span>or with email</span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <form onSubmit={handleAuthSubmit} className="ios-popover-card space-y-2 rounded-[16px] p-3">
                {authMode === 'signup' && (
                  <>
                    <div className="flex items-center gap-2 rounded-[10px] border border-white/12 bg-[#091321] px-2.5 py-1.5">
                      <User size={13} className="shrink-0 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Full name"
                        value={fullNameInput}
                        onChange={(e) => setFullNameInput(e.target.value)}
                        className="w-full bg-transparent text-[11px] text-white outline-none placeholder:text-slate-500"
                      />
                    </div>
                    <div className="flex items-center gap-2 rounded-[10px] border border-white/12 bg-[#091321] px-2.5 py-1.5">
                      <Building2 size={13} className="shrink-0 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Organization / Institute (optional)"
                        value={orgInput}
                        onChange={(e) => setOrgInput(e.target.value)}
                        className="w-full bg-transparent text-[11px] text-white outline-none placeholder:text-slate-500"
                      />
                    </div>
                  </>
                )}

                <div className="flex items-center gap-2 rounded-[10px] border border-white/12 bg-[#091321] px-2.5 py-1.5">
                  <Mail size={13} className="shrink-0 text-slate-400" />
                  <input
                    type="email"
                    placeholder="Email address"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full bg-transparent text-[11px] text-white outline-none placeholder:text-slate-500"
                  />
                </div>
                <div className="flex items-center gap-2 rounded-[10px] border border-white/12 bg-[#091321] px-2.5 py-1.5">
                  <Lock size={13} className="shrink-0 text-slate-400" />
                  <input
                    type="password"
                    placeholder={authMode === 'signup' ? 'Create password (6+ chars)' : 'Password'}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full bg-transparent text-[11px] text-white outline-none placeholder:text-slate-500"
                  />
                </div>

                {authError && <p className="text-[10px] text-ios-red">{authError}</p>}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full rounded-[12px] bg-ios-blue py-2 text-[11px] font-semibold text-white shadow-[0_4px_14px_rgba(10,132,255,0.4)] hover:bg-[#1a8cff] disabled:opacity-50"
                >
                  {authLoading
                    ? authMode === 'signup'
                      ? 'Creating Account…'
                      : 'Logging In…'
                    : authMode === 'signup'
                      ? 'Create Account'
                      : 'Log In'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
