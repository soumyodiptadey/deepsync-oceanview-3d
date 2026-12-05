import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  CheckCircle2,
  Database,
  GitCompareArrows,
  LayoutDashboard,
  Palette,
  SlidersHorizontal,
  Waves,
  X
} from 'lucide-react';
import type { AppTab, ColorPaletteId, NotificationItem } from '../types';

interface TopNavBarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  dateTimeLabel: string;
  connectionLabel: string;
  isFetching: boolean;
  notifications: NotificationItem[];
  onClearNotifications: () => void;
  palette: ColorPaletteId;
  onPaletteChange: (p: ColorPaletteId) => void;
  percentileClip: boolean;
  onTogglePercentileClip: () => void;
}

export default function TopNavBar({
  activeTab,
  onTabChange,
  dateTimeLabel,
  connectionLabel,
  isFetching,
  notifications,
  onClearNotifications,
  palette,
  onPaletteChange,
  percentileClip,
  onTogglePercentileClip
}: TopNavBarProps) {
  const [openMenu, setOpenMenu] = useState<'notifications' | 'settings' | 'profile' | null>(null);
  const headerRef = useRef<HTMLElement>(null);

  // Close popovers automatically when switching tabs or clicking outside
  useEffect(() => {
    setOpenMenu(null);
  }, [activeTab]);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [openMenu]);

  const tabs: Array<{ id: AppTab; label: string; icon: React.ReactNode }> = [
    { id: 'explore', label: 'Explore', icon: <LayoutDashboard size={13} /> },
    { id: 'compare', label: 'Compare', icon: <GitCompareArrows size={13} /> },
    { id: 'catalog', label: 'Catalog', icon: <BookOpen size={13} /> }
  ];

  return (
    <header
      ref={headerRef}
      className="relative z-50 flex h-[64px] shrink-0 items-center justify-between border-b border-white/10 bg-[#050d18]/75 px-3.5 backdrop-blur-2xl md:h-[68px] md:px-5"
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

      {/* Right: Dynamic Island Pill & iOS Action Circles */}
      <div className="flex items-center gap-2 md:gap-2.5">
        <div className="hidden items-center gap-2 rounded-full border border-white/12 bg-black/45 px-3 py-1.5 backdrop-blur-xl lg:flex">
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
          <span className="flex items-center gap-1 font-mono text-[10px] tabular-nums text-slate-400">
            <Database size={11} className="text-ios-cyan" />
            {dateTimeLabel}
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

        <button
          aria-label="Researcher profile"
          aria-expanded={openMenu === 'profile'}
          onClick={() => setOpenMenu((m) => (m === 'profile' ? null : 'profile'))}
          className="flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] p-1 pr-1 xl:pr-3 hover:bg-white/12"
        >
          <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-ios-blue to-ios-indigo text-[10px] font-bold text-white shadow-inner">
            AK
          </span>
          <span className="hidden text-left leading-tight xl:block">
            <span className="block text-[11px] font-medium text-white">Dr. Aisha Khan</span>
            <span className="block text-[9px] text-slate-400">INCOIS</span>
          </span>
        </button>
      </div>

      {/* Popovers */}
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

      {openMenu === 'profile' && (
        <div className="ios-popover-solid absolute right-3.5 top-[70px] z-50 w-[268px] rounded-[22px] p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[13px] font-semibold text-white">Dr. Aisha Khan</p>
              <p className="text-[10px] text-slate-400">Physical Oceanography · INCOIS</p>
            </div>
            <button
              aria-label="Close profile menu"
              onClick={() => setOpenMenu(null)}
              className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-slate-300 hover:text-white"
            >
              <X size={12} />
            </button>
          </div>
          <div className="ios-popover-card mt-3 space-y-1.5 rounded-[16px] p-3 text-[11px] text-slate-300">
            <p className="flex items-center gap-1.5 text-ios-green">
              <CheckCircle2 size={13} /> ERDDAP Catalog Synced
            </p>
            <p className="text-slate-400">DEEPSYNC OceanView 3D v2.1</p>
          </div>
        </div>
      )}
    </header>
  );
}
