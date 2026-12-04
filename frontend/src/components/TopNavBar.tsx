import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Database,
  GitCompareArrows,
  LayoutDashboard,
  Palette,
  Settings2,
  Waves,
  X
} from 'lucide-react';
import type { AppTab, ColorPaletteId, NotificationItem } from '../types';

interface TopNavBarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  dateTimeLabel: string;
  connectionLabel: string;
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
  notifications,
  onClearNotifications,
  palette,
  onPaletteChange,
  percentileClip,
  onTogglePercentileClip
}: TopNavBarProps) {
  const [openMenu, setOpenMenu] = useState<'notifications' | 'settings' | 'profile' | null>(null);

  const tabs: Array<{ id: AppTab; label: string; icon: React.ReactNode }> = [
    { id: 'explore', label: 'Explore', icon: <LayoutDashboard size={13} /> },
    { id: 'compare', label: 'Compare', icon: <GitCompareArrows size={13} /> },
    { id: 'catalog', label: 'Catalog', icon: <BookOpen size={13} /> }
  ];

  return (
    <header className="relative z-30 flex h-[72px] shrink-0 items-center justify-between border-b border-sky-900/30 bg-abyss-950/65 px-5 backdrop-blur-xl">
      <div className="flex min-w-0 items-center gap-8">
        <button
          onClick={() => onTabChange('explore')}
          className="flex items-center gap-3 text-left"
        >
          <div className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-xl border border-cyan-400/25 bg-gradient-to-br from-sky-400/20 to-indigo-500/10 shadow-glow">
            <Waves size={20} className="text-cyan-300" />
            <span className="absolute inset-x-1 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-300 to-transparent" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-semibold tracking-tight text-white">OceanView</h1>
              <span className="rounded-md border border-sky-400/20 bg-sky-400/10 px-1.5 py-0.5 text-[8px] font-bold tracking-[0.16em] text-sky-300">
                3D
              </span>
            </div>
            <p className="mt-0.5 text-[10px] tracking-wide text-slate-500">INDIAN OCEAN INTELLIGENCE</p>
          </div>
        </button>

        <nav
          className="flex h-9 items-center gap-1 rounded-xl border border-sky-900/40 bg-slate-950/30 p-1"
          aria-label="Primary"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex h-7 items-center gap-1.5 rounded-lg px-3 text-[11px] font-medium ${
                activeTab === tab.id
                  ? 'bg-sky-400/15 text-sky-200 shadow-sm'
                  : 'text-slate-500 hover:bg-white/5 hover:text-slate-200'
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden items-center gap-2 rounded-xl border border-sky-900/40 bg-slate-950/25 px-3 py-2 lg:flex">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          <div className="leading-tight">
            <p className="text-[10px] font-medium text-emerald-300">{connectionLabel}</p>
            <p className="text-[9px] text-slate-600">On-demand ERDDAP</p>
          </div>
        </div>

        <div className="hidden items-center gap-2 rounded-xl border border-sky-900/40 bg-slate-950/25 px-3 py-2 font-mono text-[10px] text-slate-400 xl:flex">
          <Database size={12} className="text-sky-400" /> {dateTimeLabel}
        </div>

        <button
          aria-label="Notifications"
          onClick={() => setOpenMenu((m) => (m === 'notifications' ? null : 'notifications'))}
          className="relative grid h-9 w-9 place-items-center rounded-xl border border-transparent text-slate-500 hover:border-sky-900/50 hover:bg-white/5 hover:text-white"
        >
          <Bell size={16} />
          {notifications.length > 0 && (
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-cyan-400" />
          )}
        </button>

        <button
          aria-label="Settings"
          onClick={() => setOpenMenu((m) => (m === 'settings' ? null : 'settings'))}
          className="grid h-9 w-9 place-items-center rounded-xl border border-transparent text-slate-500 hover:border-sky-900/50 hover:bg-white/5 hover:text-white"
        >
          <Settings2 size={16} />
        </button>

        <button
          onClick={() => setOpenMenu((m) => (m === 'profile' ? null : 'profile'))}
          className="flex items-center gap-2 rounded-xl border border-sky-900/40 bg-slate-950/25 p-1.5 pr-2 hover:border-sky-700/50"
        >
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-sky-400 to-indigo-500 text-[10px] font-bold text-white">
            AK
          </span>
          <span className="hidden text-left leading-tight xl:block">
            <span className="block text-[10px] font-medium text-slate-200">Dr. Aisha Khan</span>
            <span className="block text-[9px] text-slate-600">INCOIS Research</span>
          </span>
          <ChevronDown size={12} className="text-slate-600" />
        </button>
      </div>

      {openMenu === 'notifications' && (
        <div className="ocean-panel absolute right-5 top-[76px] z-50 w-[340px] rounded-2xl p-4 shadow-panel">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[10px] font-bold tracking-[0.16em] text-cyan-400">TELEMETRY LOG</p>
            <div className="flex items-center gap-2">
              {notifications.length > 0 && (
                <button
                  onClick={onClearNotifications}
                  className="text-[10px] text-slate-400 hover:text-white"
                >
                  Clear
                </button>
              )}
              <button onClick={() => setOpenMenu(null)} className="text-slate-500 hover:text-white">
                <X size={14} />
              </button>
            </div>
          </div>
          <div className="max-h-[260px] space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-4 text-center text-[11px] text-slate-500">No recent telemetry events.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="control-surface rounded-xl p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-slate-200">{n.title}</span>
                    <span className="font-mono text-[8px] text-slate-500">{n.timestamp}</span>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-400">{n.detail}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {openMenu === 'settings' && (
        <div className="ocean-panel absolute right-5 top-[76px] z-50 w-[310px] rounded-2xl p-4 shadow-panel">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Palette size={13} className="text-cyan-400" />
              <p className="text-[10px] font-bold tracking-[0.16em] text-cyan-400">VIEWER SETTINGS</p>
            </div>
            <button onClick={() => setOpenMenu(null)} className="text-slate-500 hover:text-white">
              <X size={14} />
            </button>
          </div>
          <div className="space-y-3">
            <div className="control-surface rounded-xl p-3">
              <p className="mb-2 text-[9px] font-bold tracking-[0.12em] text-slate-500">COLOR PALETTE</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['thermal', 'viridis', 'chlorophyll'] as ColorPaletteId[]).map((id) => (
                  <button
                    key={id}
                    onClick={() => onPaletteChange(id)}
                    className={`rounded-lg border px-2 py-1.5 text-[10px] capitalize ${
                      palette === id
                        ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-200'
                        : 'border-sky-900/40 text-slate-400 hover:text-white'
                    }`}
                  >
                    {id}
                  </button>
                ))}
              </div>
            </div>
            <div className="control-surface flex items-center justify-between rounded-xl p-3">
              <div>
                <p className="text-[11px] font-medium text-slate-200">5th–95th Percentile Clip</p>
                <p className="text-[9px] text-slate-500">Prevent outliers flattening field contrast</p>
              </div>
              <input
                type="checkbox"
                checked={percentileClip}
                onChange={onTogglePercentileClip}
                className="h-4 w-4 accent-cyan-400"
              />
            </div>
          </div>
        </div>
      )}

      {openMenu === 'profile' && (
        <div className="ocean-panel absolute right-5 top-[76px] z-50 w-[260px] rounded-2xl p-4 shadow-panel">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] font-semibold text-white">Dr. Aisha Khan</p>
              <p className="text-[10px] text-slate-400">Physical Oceanography · INCOIS</p>
            </div>
            <button onClick={() => setOpenMenu(null)} className="text-slate-500 hover:text-white">
              <X size={14} />
            </button>
          </div>
          <div className="control-surface mt-3 space-y-1.5 rounded-xl p-3 text-[10px] text-slate-400">
            <p className="flex items-center gap-1.5 text-emerald-300">
              <CheckCircle2 size={12} /> ERDDAP Catalog Synced (16 sources)
            </p>
            <p>Platform: DEEPSYNC OceanView 3D v2.0</p>
          </div>
        </div>
      )}
    </header>
  );
}
