import React from 'react';
import {
  Activity,
  Anchor,
  BarChart3,
  Clock3,
  Database,
  Download,
  MapPinned,
  Navigation,
  Radio,
  Sparkles
} from 'lucide-react';
import type { ArgoFloat, ComparisonReadout, DepthProfilePoint, GliderTrack, ModelSubset } from '../types';
import CoverageDonut from './CoverageDonut';
import ProfileChart from './ProfileChart';

interface RightSidebarProps {
  readout: ComparisonReadout | null;
  profile: DepthProfilePoint[];
  floats: ArgoFloat[];
  gliders: GliderTrack[];
  selectedFloatId: string | null;
  selectedGlider: GliderTrack | null;
  onQuickSelectFloat: (f: ArgoFloat) => void;
  onQuickSelectGlider: (g: GliderTrack) => void;
  variableLabel: string;
  gridData: ModelSubset | null;
  onExportCsv: () => void;
  className?: string;
}

function StatCard({
  label,
  value,
  iconBg,
  icon
}: {
  label: string;
  value: string;
  iconBg: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="ios-inset-group min-w-0 rounded-[18px] p-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-1">
        <span className="text-[10px] font-medium text-slate-300/80">{label}</span>
        <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${iconBg}`}>
          {icon}
        </span>
      </div>
      <p className="truncate font-mono text-[12px] font-semibold leading-tight tracking-tight tabular-nums text-white sm:text-[13.5px]">
        {value}
      </p>
    </div>
  );
}

export default function RightSidebar({
  readout,
  profile,
  floats,
  gliders,
  selectedFloatId,
  selectedGlider,
  onQuickSelectFloat,
  onQuickSelectGlider,
  variableLabel,
  gridData,
  onExportCsv,
  className
}: RightSidebarProps) {
  const observedDate = gridData?.timeISO ? new Date(gridData.timeISO) : null;
  const gliderLabel = gliders.length === 1 ? '1 Glider' : `${gliders.length} Gliders`;

  const badgeText =
    gridData?.sourceMode === 'live'
      ? 'LIVE'
      : gridData?.sourceMode === 'cached'
        ? 'CACHED'
        : gridData?.sourceMode === 'mock'
          ? 'MODEL'
          : 'SYNTH';
  const badgeStyle =
    gridData?.sourceMode === 'live'
      ? 'bg-ios-green/20 text-ios-green'
      : gridData?.sourceMode === 'cached'
        ? 'bg-ios-orange/20 text-ios-orange'
        : 'bg-ios-blue/20 text-ios-cyan';

  return (
    <aside
      className={
        className ??
        'ios-glass w-[308px] shrink-0 overflow-y-auto rounded-[28px] p-3.5'
      }
    >
      <div className="mb-3 flex items-center justify-between px-0.5">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-white">Live Inspector</h2>
          <p className="text-[11px] text-slate-300/70">Telemetry & depth profiles</p>
        </div>
        <button
          onClick={onExportCsv}
          disabled={!gridData}
          title="Export active grid slice as CSV"
          className="flex items-center gap-1 rounded-full bg-ios-blue/25 px-3 py-1.5 text-[10px] font-semibold text-white ring-1 ring-white/18 hover:bg-ios-blue/40 disabled:opacity-40"
        >
          <Download size={11} /> Export
        </button>
      </div>

      <section className="mb-2.5 overflow-hidden rounded-[20px] border border-white/15 bg-gradient-to-br from-ios-blue/22 via-ios-indigo/12 to-transparent p-3">
        <div className="mb-2 flex items-start gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-ios-blue/25 text-ios-cyan ring-1 ring-white/20">
            <Sparkles size={16} />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-slate-300/80">Active Ocean Field</p>
            <p className="mt-0.5 line-clamp-2 text-[12px] font-semibold leading-4 text-white">
              {gridData?.datasetTitle ?? 'In-situ Observation Mode'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-white/12 pt-2 text-[10px] text-slate-200">
          <Database size={11} className="text-ios-cyan" />
          <span className="truncate font-mono">{gridData?.variable ?? 'Argo profiles'}</span>
          <span className={`ml-auto rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold ${badgeStyle}`}>
            {badgeText}
          </span>
        </div>
      </section>

      <div className="mb-2.5 grid grid-cols-2 gap-2">
        <StatCard
          label="Valid Cells"
          value={(gridData?.points.length ?? 0).toLocaleString()}
          iconBg="bg-ios-blue/25 text-ios-cyan"
          icon={<BarChart3 size={11} />}
        />
        <StatCard
          label="Active Fleet"
          value={`${floats.length} Argo · ${gliderLabel}`}
          iconBg="bg-ios-green/25 text-ios-green"
          icon={<Anchor size={11} />}
        />
        <StatCard
          label="Field Min"
          value={gridData ? `${gridData.minValue.toFixed(2)} ${gridData.unit}` : '—'}
          iconBg="bg-ios-teal/25 text-ios-cyan"
          icon={<Activity size={11} />}
        />
        <StatCard
          label="Field Max"
          value={gridData ? `${gridData.maxValue.toFixed(2)} ${gridData.unit}` : '—'}
          iconBg="bg-ios-orange/25 text-ios-orange"
          icon={<Activity size={11} />}
        />
      </div>

      {gridData && (
        <section className="ios-inset-group mb-2.5 grid grid-cols-2 gap-2 rounded-[14px] px-3 py-2 font-mono text-[10px] tabular-nums">
          <div className="flex justify-between">
            <span className="text-slate-400">MEAN</span>
            <span className="text-white">{gridData.meanValue.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">STD</span>
            <span className="text-white">±{gridData.stdValue.toFixed(2)}</span>
          </div>
        </section>
      )}

      <section className="ios-inset-group mb-2.5 rounded-[14px] px-3 py-2">
        <div className="flex items-center justify-between text-[10px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <Clock3 size={11} className="text-ios-cyan" /> Timestamp
          </span>
          <span className="font-mono text-white">
            {observedDate && !Number.isNaN(observedDate.getTime())
              ? observedDate.toISOString().slice(0, 10)
              : 'Profile dependent'}
          </span>
        </div>
      </section>

      {/* Quick Platform Jumper */}
      {(floats.length > 0 || gliders.length > 0) && (
        <section className="ios-inset-group mb-2.5 rounded-[16px] p-2.5">
          <p className="mb-1.5 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
            Quick Platform Select
          </p>
          <div className="flex flex-wrap gap-1">
            {floats.slice(0, 5).map((f) => (
              <button
                key={f.id}
                onClick={() => onQuickSelectFloat(f)}
                className={`rounded-full px-2 py-0.5 font-mono text-[9px] transition-all ${
                  selectedFloatId === f.id
                    ? 'bg-ios-blue text-white shadow-sm'
                    : 'bg-white/[0.07] text-slate-300 hover:bg-white/15'
                }`}
              >
                #{f.id}
              </button>
            ))}
            {gliders.map((g) => (
              <button
                key={g.id}
                onClick={() => onQuickSelectGlider(g)}
                className={`rounded-full px-2 py-0.5 font-mono text-[9px] transition-all ${
                  selectedGlider?.id === g.id
                    ? 'bg-ios-green text-black font-semibold'
                    : 'bg-ios-green/15 text-ios-green hover:bg-ios-green/25'
                }`}
              >
                {g.id}
              </button>
            ))}
          </div>
        </section>
      )}

      {selectedGlider ? (
        <div className="space-y-2.5">
          <section className="ios-inset-group rounded-[16px] p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-ios-green">
                  Glider Transect
                </p>
                <p className="mt-0.5 font-mono text-[12px] font-semibold text-white">{selectedGlider.name}</p>
              </div>
              <span className="rounded-full bg-ios-green/20 px-2 py-0.5 font-mono text-[9px] text-ios-green">
                {selectedGlider.waypoints.length} pts
              </span>
            </div>
            <p className="flex items-center gap-1.5 text-[10px] text-slate-300">
              <Navigation size={11} className="text-ios-green" /> {selectedGlider.agency} ·{' '}
              {selectedGlider.batteryPct}% Battery
            </p>
          </section>
          <section className="ios-inset-group rounded-[16px] p-3">
            <p className="mb-2 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
              Sawtooth Dive Samples
            </p>
            <div className="max-h-[180px] space-y-1.5 overflow-y-auto pr-1 font-mono text-[10px]">
              {selectedGlider.waypoints.slice(0, 12).map((wp, idx) => (
                <div key={idx} className="flex items-center justify-between rounded-[10px] bg-black/35 px-2.5 py-1">
                  <span className="text-slate-400">{wp.depth.toFixed(0)}m</span>
                  <span className="text-ios-orange">{wp.temperature}°C</span>
                  <span className="text-ios-cyan">{wp.salinity} PSU</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : !readout ? (
        <section className="ios-inset-group rounded-[18px] px-4 py-6 text-center">
          <span className="mx-auto mb-2.5 grid h-10 w-10 place-items-center rounded-full bg-ios-blue/15 text-ios-cyan">
            <MapPinned size={18} />
          </span>
          <p className="text-[12px] font-semibold text-white">Inspect an Observation</p>
          <p className="mx-auto mt-1 max-w-[230px] text-balance text-[10px] leading-4 text-slate-400">
            Tap any Argo float or Glider above (or in the 3D ocean) to compare its profile with the active field.
          </p>
          <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-ios-green">
            <Radio size={11} /> Live interpolation ready
          </div>
        </section>
      ) : (
        <div className="space-y-2.5">
          <section className="ios-inset-group rounded-[16px] p-3">
            <div className="mb-2.5 flex items-center justify-between">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">Argo Float</p>
                <p className="mt-0.5 font-mono text-[13px] font-semibold text-ios-cyan">#{readout.floatId}</p>
              </div>
              <span className="rounded-full bg-ios-blue/20 px-2.5 py-0.5 font-mono text-[10px] text-white">
                {readout.atDepth} m
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                ['MODEL', readout.modelValue],
                ['OBSERVED', readout.observedValue],
                ['DELTA', readout.difference]
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-[10px] bg-black/35 p-2 text-center">
                  <p className="text-[8px] font-semibold tracking-wider text-slate-400">{label}</p>
                  <p className="mt-0.5 font-mono text-[11px] font-semibold tabular-nums text-white">
                    {Number(value).toFixed(2)}
                  </p>
                </div>
              ))}
            </div>
            {readout.rmse !== undefined && (
              <div className="mt-2 flex justify-between font-mono text-[10px] text-slate-400">
                <span>Profile RMSE: {readout.rmse}</span>
                <span>r = {readout.correlation}</span>
              </div>
            )}
          </section>

          <section className="ios-inset-group rounded-[16px] p-3">
            <div className="mb-1 flex items-center justify-between">
              <p className="text-[11px] font-medium text-white">{variableLabel}</p>
              <span className="text-[9px] text-slate-400">Depth Series</span>
            </div>
            <ProfileChart data={readout.matchedProfile ?? profile} unit={readout.unit} />
          </section>

          <section className="ios-inset-group rounded-[16px] p-3">
            <div className="mb-1.5 flex justify-between text-[10px]">
              <span className="text-slate-400">Model Agreement</span>
              <span className="font-mono font-semibold text-ios-green">{readout.modelAgreementPct}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-black/40">
              <div
                className="h-full rounded-full bg-gradient-to-r from-ios-blue to-ios-green"
                style={{ width: `${readout.modelAgreementPct}%` }}
              />
            </div>
          </section>

          <section className="ios-inset-group rounded-[16px] p-3">
            <p className="mb-2 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
              Observation Coverage
            </p>
            <CoverageDonut
              thisAreaPct={readout.coverage.thisAreaPct}
              nearbyAreaPct={readout.coverage.nearbyAreaPct}
              noDataPct={readout.coverage.noDataPct}
            />
          </section>
        </div>
      )}
    </aside>
  );
}
