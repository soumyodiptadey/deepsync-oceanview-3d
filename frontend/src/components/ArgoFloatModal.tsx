import React from 'react';
import { LineChart, X } from 'lucide-react';
import type { ArgoFloat } from '../types';

interface ArgoFloatModalProps {
  float: ArgoFloat;
  onClose: () => void;
  onCompareWithModel: () => void;
  canCompare: boolean;
  comparing?: boolean;
}

export default function ArgoFloatModal({
  float,
  onClose,
  onCompareWithModel,
  canCompare,
  comparing
}: ArgoFloatModalProps) {
  // Pick representative depths and deduplicate identical depth samples
  const seenDepths = new Set<number>();
  const previewDepths = [0, 500, 1000, 1500, 2000]
    .map((target) =>
      float.profile.reduce((prev, curr) =>
        Math.abs(curr.depth - target) < Math.abs(prev.depth - target) ? curr : prev
      )
    )
    .filter((sample) => {
      if (seenDepths.has(sample.depth)) return false;
      seenDepths.add(sample.depth);
      return true;
    });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Argo Float ${float.id}`}
      className="ios-popover-solid absolute left-1/2 top-1/2 z-40 w-[min(336px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-[24px] p-4"
    >
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-ios-cyan">
            Observation Platform
          </p>
          <h3 className="mt-0.5 font-mono text-[14px] font-semibold text-white">ARGO #{float.id}</h3>
        </div>
        <button
          aria-label="Close Argo profile"
          onClick={onClose}
          className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-slate-300 hover:text-white"
        >
          <X size={14} />
        </button>
      </div>

      <div className="ios-popover-card mb-3 divide-y divide-white/[0.07] rounded-[16px] px-3 py-1 text-[11px]">
        <div className="flex justify-between py-2">
          <span className="text-slate-400">Location</span>
          <span className="font-mono text-white">
            {float.lat.toFixed(2)}°N, {float.lon.toFixed(2)}°E
          </span>
        </div>
        <div className="flex justify-between py-2">
          <span className="text-slate-400">Last Observation</span>
          <span className="text-white">
            {new Date(float.lastObservationISO).toLocaleDateString(undefined, {
              day: '2-digit',
              month: 'short',
              year: 'numeric'
            })}
          </span>
        </div>
        <div className="flex justify-between py-2">
          <span className="text-slate-400">Status</span>
          <span className={float.status === 'Active' ? 'font-medium text-ios-green' : 'font-medium text-ios-orange'}>
            {float.status}
          </span>
        </div>
        {float.cycleNumber ? (
          <div className="flex justify-between py-2">
            <span className="text-slate-400">Cycle</span>
            <span className="font-mono text-slate-200">#{float.cycleNumber}</span>
          </div>
        ) : null}
      </div>

      <div className="ios-popover-card mb-3 rounded-[16px] p-3">
        <div className="mb-1.5 flex justify-between text-[10px] font-medium text-slate-400">
          <span>Depth (m)</span>
          <span>Temp (°C) / Sal (PSU)</span>
        </div>
        <div className="space-y-1">
          {previewDepths.map((p) => (
            <div key={p.depth} className="flex justify-between font-mono text-[11px]">
              <span className="text-slate-400">{p.depth}m</span>
              <span className="text-ios-orange">
                {p.observation}°C{p.salinity != null ? ` · ${p.salinity}` : ''}
              </span>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={onCompareWithModel}
        disabled={!canCompare || comparing}
        title={
          canCompare
            ? 'Compare with active grid via backend interpolation'
            : 'Load a temperature or salinity grid to compare'
        }
        className="flex w-full items-center justify-center gap-2 rounded-[14px] bg-ios-blue py-2.5 text-[12px] font-semibold text-white shadow-[0_6px_18px_rgba(10,132,255,0.4)] hover:bg-[#1a8cff] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <LineChart size={14} /> {comparing ? 'Interpolating Model…' : 'Compare with Model'}
      </button>
    </div>
  );
}
