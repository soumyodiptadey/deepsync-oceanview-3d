import React from 'react';
import { BatteryCharging, Navigation, X } from 'lucide-react';
import type { GliderTrack } from '../types';

interface GliderModalProps {
  glider: GliderTrack;
  onClose: () => void;
}

export default function GliderModal({ glider, onClose }: GliderModalProps) {
  const first = glider.waypoints[0];
  const last = glider.waypoints[glider.waypoints.length - 1];
  const maxDepth = Math.max(...glider.waypoints.map((w) => w.depth));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Autonomous Glider ${glider.name}`}
      className="ios-popover-solid absolute left-1/2 top-1/2 z-40 w-[min(336px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-[24px] p-4"
    >
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-ios-green">
            Autonomous Glider
          </p>
          <h3 className="mt-0.5 font-mono text-[14px] font-semibold text-white">{glider.name}</h3>
        </div>
        <button
          aria-label="Close Glider details"
          onClick={onClose}
          className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-slate-300 hover:text-white"
        >
          <X size={14} />
        </button>
      </div>

      <div className="ios-popover-card mb-3 divide-y divide-white/[0.07] rounded-[16px] px-3 py-1 text-[11px]">
        <div className="flex justify-between py-2">
          <span className="text-slate-400">Agency</span>
          <span className="text-white">{glider.agency}</span>
        </div>
        <div className="flex justify-between py-2">
          <span className="text-slate-400">Status</span>
          <span className="font-medium text-ios-green">{glider.status}</span>
        </div>
        <div className="flex justify-between py-2">
          <span className="flex items-center gap-1 text-slate-400">
            <BatteryCharging size={12} className="text-ios-green" /> Battery
          </span>
          <span className="font-mono text-white">{glider.batteryPct}%</span>
        </div>
        <div className="flex justify-between py-2">
          <span className="flex items-center gap-1 text-slate-400">
            <Navigation size={12} className="text-ios-cyan" /> Transect
          </span>
          <span className="font-mono text-slate-200">
            {first?.lat.toFixed(1)}°N → {last?.lat.toFixed(1)}°N
          </span>
        </div>
        <div className="flex justify-between py-2">
          <span className="text-slate-400">Max Dive Depth</span>
          <span className="font-mono text-ios-cyan">{maxDepth.toFixed(0)} m</span>
        </div>
      </div>

      <div className="ios-popover-card rounded-[16px] p-3">
        <p className="mb-1.5 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
          Latest Telemetry
        </p>
        <div className="grid grid-cols-3 gap-1.5 text-center font-mono">
          <div className="rounded-[10px] bg-black/35 p-2">
            <p className="text-[8px] text-slate-400">TEMP</p>
            <p className="mt-0.5 text-[11px] text-ios-orange">{last?.temperature}°C</p>
          </div>
          <div className="rounded-[10px] bg-black/35 p-2">
            <p className="text-[8px] text-slate-400">SAL</p>
            <p className="mt-0.5 text-[11px] text-ios-cyan">{last?.salinity}</p>
          </div>
          <div className="rounded-[10px] bg-black/35 p-2">
            <p className="text-[8px] text-slate-400">CHL</p>
            <p className="mt-0.5 text-[11px] text-ios-green">{last?.chlorophyll}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
