import React, { useEffect, useState } from 'react';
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

export default function CompareView({
  datasets,
  datasetId,
  variable,
  depth,
  bbox,
  timeOffset,
  onSelectFloatInExplore
}: CompareViewProps) {
  const [selectedDs, setSelectedDs] = useState(datasetId);
  const [selectedVar, setSelectedVar] = useState(variable);
  const [selectedDepth, setSelectedDepth] = useState(depth);
  const [summary, setSummary] = useState<BatchComparisonSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const gridDatasets = datasets.filter((d) => d.kind === 'grid');
  const activeDs = gridDatasets.find((d) => d.id === selectedDs) ?? gridDatasets[0];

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
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
      <div className="ocean-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
            <GitCompareArrows size={18} />
          </span>
          <div>
            <p className="text-[9px] font-bold tracking-[0.2em] text-cyan-400">
              MULTI-FLOAT VALIDATION WORKBENCH
            </p>
            <h2 className="text-[14px] font-semibold text-white">
              Model Field vs. In-Situ Argo Float Residuals
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Compare dataset"
            value={selectedDs}
            onChange={(e) => {
              const next = gridDatasets.find((d) => d.id === e.target.value);
              setSelectedDs(e.target.value);
              if (next) setSelectedVar(next.default_variable);
            }}
            className="rounded-xl border border-sky-900/60 bg-abyss-950/80 px-3 py-2 text-[11px] text-slate-100 outline-none"
          >
            {gridDatasets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Compare variable"
            value={selectedVar}
            onChange={(e) => setSelectedVar(e.target.value)}
            className="rounded-xl border border-sky-900/60 bg-abyss-950/80 px-3 py-2 text-[11px] text-slate-100 outline-none"
          >
            {(activeDs?.variables ?? []).map((v) => (
              <option key={v.name} value={v.name}>
                {v.label} ({v.unit || 'unit'})
              </option>
            ))}
          </select>

          <select
            aria-label="Compare depth"
            value={selectedDepth}
            onChange={(e) => setSelectedDepth(Number(e.target.value))}
            className="rounded-xl border border-sky-900/60 bg-abyss-950/80 px-3 py-2 font-mono text-[11px] text-slate-100 outline-none"
          >
            {[0, 100, 250, 500, 1000, 1500, 2000].map((d) => (
              <option key={d} value={d}>
                {d} m
              </option>
            ))}
          </select>

          <button
            onClick={runComparison}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-500 px-3.5 py-2 text-[11px] font-semibold text-white shadow-lg shadow-sky-500/20 disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            {loading ? 'Computing…' : 'Run Validation'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-[11px] text-rose-200">
          {error}
        </div>
      )}

      {summary && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="ocean-panel rounded-2xl p-4">
              <p className="text-[9px] font-bold tracking-[0.16em] text-slate-500">MEAN AGREEMENT</p>
              <p className="mt-2 font-mono text-[22px] font-semibold text-emerald-300">
                {summary.meanAgreementPct}%
              </p>
              <p className="mt-1 text-[10px] text-slate-500">
                Across {summary.comparisons.length} regional floats
              </p>
            </div>
            <div className="ocean-panel rounded-2xl p-4">
              <p className="text-[9px] font-bold tracking-[0.16em] text-slate-500">RMSE</p>
              <p className="mt-2 font-mono text-[22px] font-semibold text-cyan-300">
                {summary.rmse} <span className="text-[12px] text-slate-400">{summary.unit}</span>
              </p>
              <p className="mt-1 text-[10px] text-slate-500">Root-mean-square mismatch</p>
            </div>
            <div className="ocean-panel rounded-2xl p-4">
              <p className="text-[9px] font-bold tracking-[0.16em] text-slate-500">MEAN BIAS (OBS - MOD)</p>
              <p className="mt-2 font-mono text-[22px] font-semibold text-amber-300">
                {summary.meanBias > 0 ? `+${summary.meanBias}` : summary.meanBias}{' '}
                <span className="text-[12px] text-slate-400">{summary.unit}</span>
              </p>
              <p className="mt-1 text-[10px] text-slate-500">Spatial/temporal discrepancy</p>
            </div>
            <div className="ocean-panel rounded-2xl p-4">
              <p className="text-[9px] font-bold tracking-[0.16em] text-slate-500">PEARSON r</p>
              <p className="mt-2 font-mono text-[22px] font-semibold text-indigo-300">
                {summary.correlation}
              </p>
              <p className="mt-1 text-[10px] text-slate-500">Spatial coherence index</p>
            </div>
          </div>

          <div className="grid min-h-[260px] grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="ocean-panel flex flex-col rounded-2xl p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="flex items-center gap-2 text-[10px] font-bold tracking-[0.16em] text-slate-400">
                  <Activity size={13} className="text-cyan-400" /> OBSERVED VS. MODEL SCATTER
                </p>
                <span className="font-mono text-[9px] text-slate-500">{summary.unit}</span>
              </div>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 16, bottom: 12, left: 0 }}>
                    <CartesianGrid stroke="#123047" strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      dataKey="modelValue"
                      name="Model"
                      tick={{ fill: '#6f89a8', fontSize: 10 }}
                      label={{ value: 'Model', position: 'insideBottom', offset: -6, fill: '#6f89a8', fontSize: 10 }}
                    />
                    <YAxis
                      type="number"
                      dataKey="observedValue"
                      name="Observed"
                      tick={{ fill: '#6f89a8', fontSize: 10 }}
                      width={42}
                    />
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(3, 14, 24, .96)',
                        border: '1px solid rgba(56, 189, 248, .25)',
                        borderRadius: 10,
                        fontSize: 11
                      }}
                    />
                    <Scatter data={summary.comparisons} fill="#22d3ee" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="ocean-panel flex flex-col rounded-2xl p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="flex items-center gap-2 text-[10px] font-bold tracking-[0.16em] text-slate-400">
                  <BarChart3 size={13} className="text-amber-400" /> PER-FLOAT RESIDUALS (Δ)
                </p>
                <span className="font-mono text-[9px] text-slate-500">Obs − Model</span>
              </div>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.comparisons} margin={{ top: 10, right: 16, bottom: 12, left: 0 }}>
                    <CartesianGrid stroke="#123047" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="floatId" tick={{ fill: '#6f89a8', fontSize: 9 }} />
                    <YAxis tick={{ fill: '#6f89a8', fontSize: 10 }} width={40} />
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(3, 14, 24, .96)',
                        border: '1px solid rgba(56, 189, 248, .25)',
                        borderRadius: 10,
                        fontSize: 11
                      }}
                    />
                    <Bar dataKey="difference" fill="#fb923c" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="ocean-panel rounded-2xl p-4">
            <p className="mb-3 text-[10px] font-bold tracking-[0.16em] text-slate-400">
              MATCHED FLOAT OBSERVATIONS
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-sky-900/40 text-[9px] font-bold tracking-wider text-slate-500">
                    <th className="pb-2">FLOAT ID</th>
                    <th className="pb-2">POSITION</th>
                    <th className="pb-2">DEPTH</th>
                    <th className="pb-2">MODEL</th>
                    <th className="pb-2">OBSERVED</th>
                    <th className="pb-2">DELTA</th>
                    <th className="pb-2">AGREEMENT</th>
                    <th className="pb-2 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-900/25 font-mono">
                  {summary.comparisons.map((row) => (
                    <tr key={row.floatId} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 text-cyan-300">#{row.floatId}</td>
                      <td className="py-2.5 text-slate-300">
                        {row.lat}°N, {row.lon}°E
                      </td>
                      <td className="py-2.5 text-slate-400">{row.atDepth}m</td>
                      <td className="py-2.5 text-slate-200">{row.modelValue}</td>
                      <td className="py-2.5 text-amber-300">{row.observedValue}</td>
                      <td className="py-2.5 text-slate-300">
                        {row.difference > 0 ? `+${row.difference}` : row.difference}
                      </td>
                      <td className="py-2.5">
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-300">
                          <CheckCircle2 size={10} /> {row.agreementPct}%
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => onSelectFloatInExplore(row.floatId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-400/25 bg-sky-400/10 px-2.5 py-1 font-sans text-[10px] font-medium text-sky-200 hover:bg-sky-400/20"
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
