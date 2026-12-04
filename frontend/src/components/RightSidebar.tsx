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
import type { ComparisonReadout, DepthProfilePoint, GliderTrack, ModelSubset } from '../types';
import CoverageDonut from './CoverageDonut';
import ProfileChart from './ProfileChart';

interface RightSidebarProps {
  readout: ComparisonReadout | null;
  profile: DepthProfilePoint[];
  selectedGlider: GliderTrack | null;
  variableLabel: string;
  gridData: ModelSubset | null;
  floatCount: number;
  gliderCount: number;
  onExportCsv: () => void;
}

function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="control-surface min-w-0 rounded-xl p-3">
      <div className="mb-2 flex items-center justify-between text-slate-600">
        <span className="text-[8px] font-bold tracking-[0.14em]">{label}</span>
        {icon}
      </div>
      <p className="truncate font-mono text-[12px] font-medium text-slate-100">{value}</p>
    </div>
  );
}

export default function RightSidebar({
  readout,
  profile,
  selectedGlider,
  variableLabel,
  gridData,
  floatCount,
  gliderCount,
  onExportCsv
}: RightSidebarProps) {
  const observedDate = gridData?.timeISO ? new Date(gridData.timeISO) : null;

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
      ? 'bg-emerald-400/10 text-emerald-300'
      : gridData?.sourceMode === 'cached'
        ? 'bg-amber-400/10 text-amber-300'
        : 'bg-sky-400/10 text-sky-300';

  return (
    <aside className="ocean-panel w-[324px] shrink-0 overflow-y-auto rounded-2xl p-3.5">
      <div className="mb-4 flex items-start justify-between px-1">
        <div>
          <p className="text-[9px] font-bold tracking-[0.2em] text-cyan-400">LIVE INSPECTOR</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Field intelligence & comparison</p>
        </div>
        <button
          onClick={onExportCsv}
          disabled={!gridData}
          title="Export active grid slice & readout as CSV"
          className="flex items-center gap-1.5 rounded-lg border border-sky-400/20 bg-sky-400/10 px-2 py-1 text-[9px] font-semibold text-sky-300 hover:bg-sky-400/20 disabled:opacity-40"
        >
          <Download size={11} /> CSV
        </button>
      </div>

      <section className="mb-3 overflow-hidden rounded-xl border border-sky-800/25 bg-gradient-to-br from-sky-400/[0.09] to-indigo-500/[0.04] p-3.5">
        <div className="mb-3 flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
            <Sparkles size={16} />
          </span>
          <div className="min-w-0">
            <p className="text-[8px] font-bold tracking-[0.15em] text-slate-600">ACTIVE FIELD</p>
            <p className="mt-1 line-clamp-2 text-[11px] font-medium leading-4 text-slate-200">
              {gridData?.datasetTitle ?? 'Observation mode'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-sky-900/30 pt-2.5 text-[9px] text-slate-500">
          <Database size={11} className="text-sky-400" />
          <span className="truncate">{gridData?.variable ?? 'Argo profiles'}</span>
          <span className={`ml-auto rounded px-1.5 py-0.5 font-mono text-[8px] ${badgeStyle}`}>
            {badgeText}
          </span>
        </div>
      </section>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <StatCard
          label="VALID VALUES"
          value={(gridData?.points.length ?? 0).toLocaleString()}
          icon={<BarChart3 size={12} />}
        />
        <StatCard
          label="PLATFORMS"
          value={`${floatCount} Argo · ${gliderCount} Gliders`}
          icon={<Anchor size={12} />}
        />
        <StatCard
          label="FIELD MIN"
          value={gridData ? `${gridData.minValue.toFixed(2)} ${gridData.unit}` : '—'}
          icon={<Activity size={12} />}
        />
        <StatCard
          label="FIELD MAX"
          value={gridData ? `${gridData.maxValue.toFixed(2)} ${gridData.unit}` : '—'}
          icon={<Activity size={12} />}
        />
      </div>

      {gridData && (
        <section className="control-surface mb-3 grid grid-cols-2 gap-2 rounded-xl p-2.5 font-mono text-[9px]">
          <div className="flex justify-between">
            <span className="text-slate-500">MEAN</span>
            <span className="text-slate-200">{gridData.meanValue.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">STD</span>
            <span className="text-slate-200">±{gridData.stdValue.toFixed(2)}</span>
          </div>
        </section>
      )}

      <section className="control-surface mb-3 rounded-xl p-3">
        <div className="flex items-center justify-between text-[9px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <Clock3 size={11} className="text-sky-400" /> DATA TIMESTAMP
          </span>
          <span className="font-mono text-slate-300">
            {observedDate && !Number.isNaN(observedDate.getTime())
              ? observedDate.toISOString().slice(0, 10)
              : 'Profile dependent'}
          </span>
        </div>
      </section>

      {selectedGlider ? (
        <div className="space-y-3">
          <section className="control-surface rounded-xl p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <p className="text-[8px] font-bold tracking-[0.14em] text-emerald-400">GLIDER TRANSECT</p>
                <p className="mt-1 font-mono text-[12px] text-white">{selectedGlider.name}</p>
              </div>
              <span className="rounded-lg bg-emerald-400/10 px-2 py-1 font-mono text-[9px] text-emerald-300">
                {selectedGlider.waypoints.length} pts
              </span>
            </div>
            <p className="flex items-center gap-1.5 text-[10px] text-slate-400">
              <Navigation size={11} className="text-emerald-400" /> {selectedGlider.agency} ·{' '}
              {selectedGlider.batteryPct}% Battery
            </p>
          </section>
          <section className="control-surface rounded-xl p-3">
            <p className="mb-2 text-[9px] font-bold tracking-[0.12em] text-slate-500">
              SAWTOOTH DIVE SAMPLES
            </p>
            <div className="max-h-[180px] space-y-1.5 overflow-y-auto pr-1 font-mono text-[10px]">
              {selectedGlider.waypoints.slice(0, 12).map((wp, idx) => (
                <div key={idx} className="flex items-center justify-between rounded bg-slate-950/40 px-2 py-1">
                  <span className="text-slate-400">{wp.depth.toFixed(0)}m</span>
                  <span className="text-amber-300">{wp.temperature}°C</span>
                  <span className="text-cyan-300">{wp.salinity} PSU</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : !readout ? (
        <section className="rounded-xl border border-dashed border-sky-800/35 bg-sky-400/[0.025] px-5 py-7 text-center">
          <span className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-full border border-sky-400/15 bg-sky-400/[0.07] text-sky-300">
            <MapPinned size={18} />
          </span>
          <p className="text-[11px] font-medium text-slate-300">Inspect an observation</p>
          <p className="mx-auto mt-1.5 max-w-[230px] text-balance text-[10px] leading-4 text-slate-500">
            Select an Argo marker or Glider track in the 3D scene to compare its profile against the active field.
          </p>
          <div className="mt-4 flex items-center justify-center gap-1.5 text-[9px] text-emerald-300/80">
            <Radio size={11} /> Live interpolation ready
          </div>
        </section>
      ) : (
        <div className="space-y-3">
          <section className="control-surface rounded-xl p-3.5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-[8px] font-bold tracking-[0.14em] text-slate-600">ARGO FLOAT</p>
                <p className="mt-1 font-mono text-[12px] text-sky-300">#{readout.floatId}</p>
              </div>
              <span className="rounded-lg bg-sky-400/10 px-2 py-1 font-mono text-[10px] text-sky-200">
                {readout.atDepth} m
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                ['MODEL', readout.modelValue],
                ['OBSERVED', readout.observedValue],
                ['DELTA', readout.difference]
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-lg bg-slate-950/35 p-2 text-center">
                  <p className="text-[7px] font-bold tracking-wider text-slate-600">{label}</p>
                  <p className="mt-1 font-mono text-[10px] text-slate-200">{Number(value).toFixed(2)}</p>
                </div>
              ))}
            </div>
            {readout.rmse !== undefined && (
              <div className="mt-2 flex justify-between font-mono text-[9px] text-slate-500">
                <span>Profile RMSE: {readout.rmse}</span>
                <span>r = {readout.correlation}</span>
              </div>
            )}
          </section>

          <section className="control-surface rounded-xl p-3">
            <div className="mb-1 flex items-center justify-between">
              <p className="text-[10px] font-medium text-slate-300">{variableLabel} profile</p>
              <span className="text-[8px] text-slate-600">DEPTH SERIES</span>
            </div>
            <ProfileChart data={readout.matchedProfile ?? profile} unit={readout.unit} />
          </section>

          <section className="control-surface rounded-xl p-3">
            <div className="mb-2 flex justify-between text-[9px]">
              <span className="text-slate-500">MODEL AGREEMENT</span>
              <span className="font-mono text-emerald-300">{readout.modelAgreementPct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400"
                style={{ width: `${readout.modelAgreementPct}%` }}
              />
            </div>
          </section>

          <section className="control-surface rounded-xl p-3">
            <p className="mb-2 text-[9px] font-bold tracking-[0.12em] text-slate-600">
              OBSERVATION COVERAGE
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
