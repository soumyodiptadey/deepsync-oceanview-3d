import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  GitCompareArrows,
  RefreshCw
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { fetchBatchComparison } from '../api/client';
import type { BatchComparisonSummary, BoundingBox, DatasetDefinition } from '../types';

interface CompareViewProps {
  datasets: DatasetDefinition[];
  datasetId: string;
  variable: string;
  depth: number;
  bbox: BoundingBox;
  timeOffset: number;
  onSelectFloatInExplore: (floatId: string) => void;
}

function isArgoComparableVar(name: string): boolean {
  const low = name.toLowerCase();
  return (
    low.includes('temp') ||
    low.includes('sst') ||
    low.includes('sal') ||
    low === 't_analyzed' ||
    low === 's_analyzed' ||
    low === 'asst'
  );
}

export default function CompareView({
  datasets,
  datasetId,
  variable,
  depth,
  bbox,
  timeOffset,
  onSelectFloatInExplore
}: CompareViewProps) {
  const comparableDatasets = useMemo(
    () =>
      datasets.filter(
        (d) => d.kind === 'grid' && d.variables.some((v) => isArgoComparableVar(v.name))
      ),
    [datasets]
  );

  const initialDs = comparableDatasets.some((d) => d.id === datasetId)
    ? datasetId
    : comparableDatasets[0]?.id ?? 'incois_argo_10d_VAM';

  const [selectedDs, setSelectedDs] = useState(initialDs);
  const activeDs = comparableDatasets.find((d) => d.id === selectedDs) ?? comparableDatasets[0];
  const comparableVars = useMemo(
    () => (activeDs?.variables ?? []).filter((v) => isArgoComparableVar(v.name)),
    [activeDs]
  );

  const [selectedVar, setSelectedVar] = useState(
    comparableVars.some((v) => v.name === variable) ? variable : comparableVars[0]?.name ?? 'TEMP'
  );
  const [selectedDepth, setSelectedDepth] = useState(depth);
  const [summary, setSummary] = useState<BatchComparisonSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (activeDs && !comparableVars.some((v) => v.name === selectedVar)) {
      setSelectedVar(comparableVars[0]?.name ?? activeDs.default_variable);
    }
  }, [activeDs, comparableVars, selectedVar]);

  const runComparison = React.useCallback(() => {
    if (!activeDs) return;
    setLoading(true);
    setError(null);
    fetchBatchComparison({
      datasetId: activeDs.id,
      variable: selectedVar || activeDs.default_variable,
      atDepth: selectedDepth,
      bbox,
      timeOffset
    })
      .then(setSummary)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, [activeDs, selectedVar, selectedDepth, bbox, timeOffset]);

  useEffect(() => {
    runComparison();
  }, [runComparison]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 pb-20 md:pb-3">
      <div className="ios-glass flex flex-wrap items-center justify-between gap-3 rounded-[22px] p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-ios-blue/20 text-ios-cyan ring-1 ring-white/15">
            <GitCompareArrows size={18} />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ios-cyan">
                Multi-Float Validation
              </p>
              <span className="whitespace-nowrap rounded-full bg-white/[0.08] px-2 py-0.5 font-mono text-[9px] text-slate-300">
                {bbox.south}°–{bbox.north}°N · {bbox.west}°–{bbox.east}°E
              </span>
            </div>
            <h2 className="text-[14px] font-semibold text-white">
              Model Field vs. In-Situ Argo Residuals
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Compare dataset"
            value={selectedDs}
            onChange={(e) => {
              const next = comparableDatasets.find((d) => d.id === e.target.value);
              setSelectedDs(e.target.value);
              if (next) {
                const nextVar = next.variables.find((v) => isArgoComparableVar(v.name))?.name ?? next.default_variable;
                setSelectedVar(nextVar);
              }
            }}
            className="w-full max-w-full rounded-[12px] border border-white/12 bg-black/40 px-3 py-2 text-[11px] text-white outline-none sm:w-auto"
          >
            {comparableDatasets.map((d) => (
              <option key={d.id} value={d.id} className="bg-[#081526]">
                {d.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Compare variable"
            value={selectedVar}
            onChange={(e) => setSelectedVar(e.target.value)}
            className="w-full max-w-full rounded-[12px] border border-white/12 bg-black/40 px-3 py-2 text-[11px] text-white outline-none sm:w-auto"
          >
            {comparableVars.map((v) => (
              <option key={v.name} value={v.name} className="bg-[#081526]">
                {v.label} ({v.unit || 'unit'})
              </option>
            ))}
          </select>

          <select
            aria-label="Compare depth"
            value={selectedDepth}
            onChange={(e) => setSelectedDepth(Number(e.target.value))}
            className="rounded-[12px] border border-white/12 bg-black/40 px-3 py-2 font-mono text-[11px] text-white outline-none"
          >
            {[0, 100, 250, 500, 1000, 1500, 2000].map((d) => (
              <option key={d} value={d} className="bg-[#081526]">
                {d} m
              </option>
            ))}
          </select>

          <button
            onClick={runComparison}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-full bg-ios-blue px-4 py-2 text-[11px] font-semibold text-white shadow-[0_4px_14px_rgba(10,132,255,0.4)] disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            {loading ? 'Computing…' : 'Run Validation'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-[16px] border border-ios-red/35 bg-ios-red/15 px-4 py-2.5 text-[11px] text-rose-100">
          {error}
        </div>
      )}

      {loading && !summary && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="ios-glass h-24 animate-pulse rounded-[20px] p-4" />
          ))}
        </div>
      )}

      {summary && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="ios-glass rounded-[20px] p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                Mean Agreement
              </p>
              <p className="mt-1.5 font-mono text-[22px] font-semibold tabular-nums text-ios-green">
                {summary.meanAgreementPct}%
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">
                {summary.comparisons.length} depth-matched floats
              </p>
            </div>
            <div className="ios-glass rounded-[20px] p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">RMSE</p>
              <p className="mt-1.5 font-mono text-[22px] font-semibold tabular-nums text-ios-cyan">
                {summary.rmse} <span className="text-[12px] text-slate-400">{summary.unit}</span>
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">Root-mean-square mismatch</p>
            </div>
            <div className="ios-glass rounded-[20px] p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                Mean Bias
              </p>
              <p className="mt-1.5 font-mono text-[22px] font-semibold tabular-nums text-ios-orange">
                {summary.meanBias > 0 ? `+${summary.meanBias}` : summary.meanBias}{' '}
                <span className="text-[12px] text-slate-400">{summary.unit}</span>
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">Observed − Model</p>
            </div>
            <div className="ios-glass rounded-[20px] p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                Pearson r
              </p>
              <p className="mt-1.5 font-mono text-[22px] font-semibold tabular-nums text-ios-indigo">
                {summary.correlation}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">Spatial coherence</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="ios-glass flex min-w-0 flex-col rounded-[22px] p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-300">
                  <Activity size={13} className="text-ios-cyan" /> Observed vs. Model Scatter
                </p>
                <span className="font-mono text-[10px] text-slate-400">{summary.unit}</span>
              </div>
              <div className="h-[220px] w-full min-w-0">
                <ResponsiveContainer width="100%" height={220}>
                  <ScatterChart margin={{ top: 10, right: 16, bottom: 16, left: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      dataKey="modelValue"
                      name="Model"
                      domain={['auto', 'auto']}
                      tick={{ fill: '#8E9BAE', fontSize: 10 }}
                      label={{ value: 'Model', position: 'insideBottom', offset: -8, fill: '#8E9BAE', fontSize: 10 }}
                    />
                    <YAxis
                      type="number"
                      dataKey="observedValue"
                      name="Observed"
                      domain={['auto', 'auto']}
                      tick={{ fill: '#8E9BAE', fontSize: 10 }}
                      width={44}
                    />
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(10, 22, 38, .96)',
                        border: '1px solid rgba(255, 255, 255, .16)',
                        borderRadius: 12,
                        fontSize: 11
                      }}
                    />
                    <Scatter data={summary.comparisons} fill="#5AC8FA" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="ios-glass flex min-w-0 flex-col rounded-[22px] p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-300">
                  <BarChart3 size={13} className="text-ios-orange" /> Per-Float Residuals (Δ)
                </p>
                <span className="font-mono text-[10px] text-slate-400">Obs − Model</span>
              </div>
              <div className="h-[220px] w-full min-w-0">
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={summary.comparisons} margin={{ top: 10, right: 16, bottom: 20, left: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="floatId"
                      tick={{ fill: '#8E9BAE', fontSize: 9 }}
                      tickFormatter={(v) => `#${String(v).slice(-4)}`}
                      interval="preserveStartEnd"
                      minTickGap={12}
                    />
                    <YAxis tick={{ fill: '#8E9BAE', fontSize: 10 }} width={42} />
                    <ReferenceLine y={0} stroke="rgba(255,255,255,0.28)" />
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(10, 22, 38, .96)',
                        border: '1px solid rgba(255, 255, 255, .16)',
                        borderRadius: 12,
                        fontSize: 11
                      }}
                    />
                    <Bar dataKey="difference" fill="#FF9F0A" radius={[6, 6, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="ios-glass rounded-[22px] p-4">
            <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              Matched Float Observations
            </p>
            {/* Mobile iOS Card List (no horizontal table clipping) */}
            <div className="space-y-2 md:hidden">
              {summary.comparisons.map((row) => (
                <div key={row.floatId} className="ios-inset-group rounded-[16px] p-3 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-ios-cyan">#{row.floatId}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-ios-green/15 px-2 py-0.5 font-mono text-[10px] text-ios-green">
                      <CheckCircle2 size={10} /> {row.agreementPct}%
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
                    <span>
                      {row.lat.toFixed(2)}°N, {row.lon.toFixed(2)}°E
                    </span>
                    <span>{row.atDepth}m</span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-[12px] bg-black/30 p-2 text-center font-mono text-[10px]">
                    <div>
                      <span className="block text-[8px] text-slate-400">MODEL</span>
                      <span className="text-white">{row.modelValue}</span>
                    </div>
                    <div>
                      <span className="block text-[8px] text-slate-400">OBS</span>
                      <span className="text-ios-orange">{row.observedValue}</span>
                    </div>
                    <div>
                      <span className="block text-[8px] text-slate-400">DELTA</span>
                      <span className="text-slate-200">
                        {row.difference > 0 ? `+${row.difference}` : row.difference}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => onSelectFloatInExplore(row.floatId)}
                    className="mt-2 flex w-full items-center justify-center gap-1 rounded-full bg-ios-blue/25 py-1.5 text-[10px] font-semibold text-white hover:bg-ios-blue/40"
                  >
                    Inspect 3D <ArrowUpRight size={11} />
                  </button>
                </div>
              ))}
            </div>

            {/* Desktop / Tablet Full Data Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] text-left text-[11px]">
                <thead>
                  <tr className="border-b border-white/10 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="pb-2">Float ID</th>
                    <th className="pb-2">Position</th>
                    <th className="pb-2">Depth</th>
                    <th className="pb-2">Model</th>
                    <th className="pb-2">Observed</th>
                    <th className="pb-2">Delta</th>
                    <th className="pb-2">Agreement</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] font-mono">
                  {summary.comparisons.map((row) => (
                    <tr key={row.floatId} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 text-ios-cyan">#{row.floatId}</td>
                      <td className="py-2.5 text-slate-200">
                        {row.lat.toFixed(2)}°N, {row.lon.toFixed(2)}°E
                      </td>
                      <td className="py-2.5 text-slate-400">{row.atDepth}m</td>
                      <td className="py-2.5 text-white">{row.modelValue}</td>
                      <td className="py-2.5 text-ios-orange">{row.observedValue}</td>
                      <td className="py-2.5 text-slate-200">
                        {row.difference > 0 ? `+${row.difference}` : row.difference}
                      </td>
                      <td className="py-2.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-ios-green/15 px-2.5 py-0.5 text-[10px] text-ios-green">
                          <CheckCircle2 size={10} /> {row.agreementPct}%
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => onSelectFloatInExplore(row.floatId)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-ios-blue/20 px-3 py-1 font-sans text-[10px] font-semibold text-white hover:bg-ios-blue/35"
                        >
                          Inspect 3D <ArrowUpRight size={11} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
