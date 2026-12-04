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
    <div className="ocean-panel absolute left-1/2 top-1/2 z-20 w-[332px] -translate-x-1/2 -translate-y-1/2 rounded-2xl p-4 shadow-panel">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[8px] font-bold tracking-[0.16em] text-emerald-400">AUTONOMOUS GLIDER</p>
          <h3 className="mt-1 font-mono text-[13px] font-semibold text-white">{glider.name}</h3>
        </div>
        <button aria-label="Close Glider details" onClick={onClose} className="text-muted hover:text-white">
          <X size={16} />
        </button>
      </div>

      <div className="control-surface mb-3 space-y-2 rounded-xl p-3 text-[11px]">
        <div className="flex justify-between">
          <span className="text-muted-2">Agency:</span>
          <span className="text-white">{glider.agency}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-2">Status:</span>
          <span className="text-emerald-300">{glider.status}</span>
        </div>
        <div className="flex justify-between">
          <span className="flex items-center gap-1 text-muted-2">
            <BatteryCharging size={12} className="text-emerald-400" /> Battery:
          </span>
          <span className="font-mono text-white">{glider.batteryPct}%</span>
        </div>
        <div className="flex justify-between">
          <span className="flex items-center gap-1 text-muted-2">
            <Navigation size={12} className="text-cyan-400" /> Transect:
          </span>
          <span className="font-mono text-slate-200">
            {first?.lat.toFixed(1)}°N → {last?.lat.toFixed(1)}°N
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-2">Max Dive Depth:</span>
          <span className="font-mono text-cyan-300">{maxDepth.toFixed(0)} m</span>
        </div>
      </div>

      <div className="control-surface rounded-xl p-3">
        <p className="mb-1.5 text-[9px] font-bold tracking-[0.12em] text-slate-500">LATEST TELEMETRY</p>
        <div className="grid grid-cols-3 gap-1.5 text-center font-mono">
          <div className="rounded-lg bg-slate-950/40 p-2">
            <p className="text-[8px] text-slate-500">TEMP</p>
            <p className="mt-0.5 text-[11px] text-amber-300">{last?.temperature}°C</p>
          </div>
          <div className="rounded-lg bg-slate-950/40 p-2">
            <p className="text-[8px] text-slate-500">SAL</p>
            <p className="mt-0.5 text-[11px] text-cyan-300">{last?.salinity}</p>
          </div>
          <div className="rounded-lg bg-slate-950/40 p-2">
            <p className="text-[8px] text-slate-500">CHL</p>
            <p className="mt-0.5 text-[11px] text-emerald-300">{last?.chlorophyll}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
