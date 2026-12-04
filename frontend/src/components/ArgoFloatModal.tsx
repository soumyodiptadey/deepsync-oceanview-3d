import React from 'react';
import { X, LineChart } from 'lucide-react';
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
  const previewDepths = [0, 500, 1000, 1500, 2000].map((target) =>
    float.profile.reduce((prev, curr) =>
      Math.abs(curr.depth - target) < Math.abs(prev.depth - target) ? curr : prev
    )
  );

  return (
    <div className="ocean-panel absolute left-1/2 top-1/2 z-20 w-[328px] -translate-x-1/2 -translate-y-1/2 rounded-2xl p-4 shadow-panel">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[8px] font-bold tracking-[0.16em] text-cyan-400">OBSERVATION PLATFORM</p>
          <h3 className="mt-1 font-mono text-[13px] font-semibold text-white">ARGO #{float.id}</h3>
        </div>
        <button aria-label="Close Argo profile" onClick={onClose} className="text-muted hover:text-white">
          <X size={16} />
        </button>
      </div>

      <div className="control-surface mb-3 space-y-2 rounded-xl p-3 text-[11px]">
        <div className="flex justify-between">
          <span className="text-muted-2">Location:</span>
          <span className="font-mono text-white">
            {float.lat}°N, {float.lon}°E
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-2">Last observation:</span>
          <span className="text-white">
            {new Date(float.lastObservationISO).toLocaleDateString(undefined, {
              day: '2-digit',
              month: 'short',
              year: 'numeric'
            })}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-2">Status:</span>
          <span className={float.status === 'Active' ? 'text-accent-green' : 'text-accent-orange'}>
            {float.status}
          </span>
        </div>
        {float.cycleNumber ? (
          <div className="flex justify-between">
            <span className="text-muted-2">Cycle:</span>
            <span className="font-mono text-slate-300">#{float.cycleNumber}</span>
          </div>
        ) : null}
      </div>

      <div className="control-surface mb-3 rounded-xl p-3">
        <div className="mb-1.5 flex justify-between text-[10px] text-muted">
          <span>Depth (m)</span>
          <span>Temp (°C) / Sal (PSU)</span>
        </div>
        <div className="space-y-1">
          {previewDepths.map((p, idx) => (
            <div key={`${p.depth}-${idx}`} className="flex justify-between font-mono text-[11px]">
              <span className="text-muted-2">{p.depth}m</span>
              <span className="text-accent-orange">
                {p.observation}°C{p.salinity ? ` · ${p.salinity}` : ''}
              </span>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={onCompareWithModel}
        disabled={!canCompare || comparing}
        title={canCompare ? 'Compare with active grid via backend interpolation' : 'Load a temperature or salinity grid to compare'}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-500 py-2.5 text-[11px] font-semibold text-white shadow-lg shadow-sky-500/20 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <LineChart size={14} /> {comparing ? 'Interpolating Model…' : 'Compare with Model'}
      </button>
    </div>
  );
}
