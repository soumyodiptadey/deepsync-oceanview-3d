import React from 'react';
import {
  Activity,
  Anchor,
  Compass,
  Database,
  Eye,
  Gauge,
  Layers3,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Waves
} from 'lucide-react';
import type { BoundingBox, DatasetDefinition, LayerToggles, VariableDef, VariableKind } from '../types';
import { REGION_PRESETS } from '../data/mockData';

interface LeftSidebarProps {
  datasets: DatasetDefinition[];
  datasetId: string;
  onDatasetChange: (datasetId: string) => void;
  catalogLoading: boolean;
  variables: VariableDef[];
  variable: VariableKind;
  onVariableChange: (variable: VariableKind) => void;
  depth: number;
  onDepthChange: (depth: number) => void;
  regionId: string;
  bbox: BoundingBox;
  onRegionPresetChange: (regionId: string) => void;
  onCustomBboxChange: (bbox: BoundingBox) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStep: (direction: -1 | 1) => void;
  speed: number;
  onSpeedChange: (speed: number) => void;
  timeLabel: string;
  layers: LayerToggles;
  onToggleLayer: (key: keyof LayerToggles) => void;
  opacity: number;
  onOpacityChange: (opacity: number) => void;
  onResetView: () => void;
}

function SectionTitle({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center gap-2">
      <span className="text-sky-400">{icon}</span>
      <h3 className="text-[9px] font-bold tracking-[0.18em] text-slate-500">{children}</h3>
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      aria-label={label}
      aria-pressed={checked}
      onClick={onChange}
      className={`relative h-[22px] w-10 rounded-full border ${
        checked ? 'border-cyan-300/40 bg-cyan-400/25' : 'border-slate-700 bg-slate-900/70'
      }`}
    >
      <span
        className={`absolute top-[3px] h-3.5 w-3.5 rounded-full shadow-sm transition-all ${
          checked ? 'left-[21px] bg-cyan-200 shadow-cyan-300/50' : 'left-[3px] bg-slate-500'
        }`}
      />
    </button>
  );
}

export default function LeftSidebar(props: LeftSidebarProps) {
  const {
    datasets,
    datasetId,
    onDatasetChange,
    catalogLoading,
    variables,
    variable,
    onVariableChange,
    depth,
    onDepthChange,
    regionId,
    bbox,
    onRegionPresetChange,
    onCustomBboxChange,
    isPlaying,
    onTogglePlay,
    onStep,
    speed,
    onSpeedChange,
    timeLabel,
    layers,
    onToggleLayer,
    opacity,
    onOpacityChange,
    onResetView
  } = props;

  const [showCustomBbox, setShowCustomBbox] = React.useState(false);
  const selectedDataset = datasets.find((dataset) => dataset.id === datasetId);
  const depthDim = selectedDataset?.dimensions.find((d) =>
    ['depth', 'zax', 'zlev', 'altitude'].includes(d.name.toLowerCase())
  );
  const isSurfaceOnly = Boolean(selectedDataset && selectedDataset.kind === 'grid' && (!depthDim || depthDim.size <= 1));

  const depthPct = (depth / 2000) * 100;
  const opacityPct = Math.round(opacity * 100);
  const layerRows: Array<[keyof LayerToggles, string, React.ReactNode]> = [
    ['showModelField', 'Data heatmap', <Sparkles size={13} />],
    ['showArgoObservations', 'Argo observations', <Anchor size={13} />],
    ['showCurrents', 'Current particles', <Activity size={13} />],
    ['showGliderTracks', 'Glider tracks', <Waves size={13} />]
  ];

  return (
    <aside className="ocean-panel w-[296px] shrink-0 overflow-y-auto rounded-2xl p-3.5">
      <div className="mb-4 flex items-center justify-between px-1">
        <div>
          <p className="text-[9px] font-bold tracking-[0.2em] text-cyan-400">CONTROL DECK</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Configure your ocean view</p>
        </div>
        <button
          aria-label="Reset 3D view"
          title="Reset camera & orientation"
          onClick={onResetView}
          className="grid h-8 w-8 place-items-center rounded-xl border border-sky-900/50 bg-slate-950/30 text-slate-500 hover:text-sky-300"
        >
          <RotateCcw size={14} />
        </button>
      </div>

      <div className="space-y-3">
        <section className="control-surface rounded-xl p-3">
          <div className="flex items-center justify-between">
            <SectionTitle icon={<Compass size={13} />}>STUDY REGION</SectionTitle>
            <button
              onClick={() => setShowCustomBbox((s) => !s)}
              className="mb-2 text-[9px] font-medium text-sky-400 hover:text-cyan-300"
            >
              {showCustomBbox ? 'Presets' : 'Custom'}
            </button>
          </div>
          {!showCustomBbox ? (
            <select
              aria-label="Study region"
              value={regionId}
              onChange={(e) => onRegionPresetChange(e.target.value)}
              className="w-full rounded-lg border border-sky-900/60 bg-abyss-950/70 px-2.5 py-2 text-[11px] font-medium text-slate-100 outline-none hover:border-sky-700/70"
            >
              {REGION_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
              {(['north', 'south', 'west', 'east'] as const).map((dir) => (
                <label key={dir} className="flex items-center justify-between rounded-lg bg-abyss-950/60 px-2 py-1">
                  <span className="uppercase text-slate-500">{dir[0]}</span>
                  <input
                    type="number"
                    value={bbox[dir]}
                    onChange={(e) =>
                      onCustomBboxChange({
                        ...bbox,
                        [dir]: Number(e.target.value)
                      })
                    }
                    className="w-12 bg-transparent text-right text-slate-200 outline-none"
                  />
                </label>
              ))}
            </div>
          )}
        </section>

        <section className="control-surface rounded-xl p-3">
          <SectionTitle icon={<Database size={13} />}>DATA SOURCE</SectionTitle>
          <select
            aria-label="Ocean dataset"
            value={datasetId}
            disabled={catalogLoading}
            onChange={(event) => onDatasetChange(event.target.value)}
            className="w-full rounded-lg border border-sky-900/60 bg-abyss-950/70 px-2.5 py-2 text-[11px] font-medium text-slate-100 outline-none hover:border-sky-700/70 disabled:opacity-50"
          >
            {datasets.map((dataset) => (
              <option key={dataset.id} value={dataset.id}>
                {dataset.title}
              </option>
            ))}
          </select>
          <div className="mt-2 flex items-center gap-1.5">
            <span className="rounded-md border border-cyan-400/20 bg-cyan-400/10 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-cyan-300">
              {selectedDataset?.kind ?? 'grid'}
            </span>
            <span className="min-w-0 truncate text-[9px] text-slate-500">
              {selectedDataset?.category ?? 'Development'}
            </span>
            <span className="ml-auto whitespace-nowrap font-mono text-[8px] text-slate-600">
              {datasets.length} sources
            </span>
          </div>
        </section>

        <section className="control-surface rounded-xl p-3">
          <SectionTitle icon={<Gauge size={13} />}>VISUAL VARIABLE</SectionTitle>
          <select
            aria-label="Ocean variable"
            value={variable}
            onChange={(event) => onVariableChange(event.target.value)}
            className="w-full rounded-lg border border-sky-900/60 bg-abyss-950/70 px-2.5 py-2 text-[11px] font-medium text-slate-100 outline-none hover:border-sky-700/70"
          >
            {variables.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        </section>

        <section className="control-surface rounded-xl p-3">
          <div className="flex items-start justify-between">
            <SectionTitle icon={<Waves size={13} />}>DEPTH SLICE</SectionTitle>
            <div className="flex items-center gap-1.5">
              {isSurfaceOnly && (
                <span className="rounded border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 text-[8px] font-semibold text-amber-300">
                  SURFACE
                </span>
              )}
              <div className="rounded-lg border border-cyan-400/20 bg-cyan-400/10 px-2 py-1 font-mono text-[10px] font-medium text-cyan-200">
                {depth.toLocaleString()} m
              </div>
            </div>
          </div>
          <input
            aria-label="Depth in metres"
            type="range"
            min={0}
            max={2000}
            step={10}
            value={depth}
            onChange={(event) => onDepthChange(Number(event.target.value))}
            style={{ ['--range-fill' as any]: `${depthPct}%` }}
            className="w-full"
          />
          <div className="mt-2 flex justify-between font-mono text-[8px] text-slate-500">
            {[0, 150, 500, 1000, 2000].map((d) => (
              <button
                key={d}
                onClick={() => onDepthChange(d)}
                className={`rounded px-1 py-0.5 hover:bg-sky-400/10 hover:text-cyan-300 ${
                  depth === d ? 'text-cyan-300 font-bold' : ''
                }`}
              >
                {d === 0 ? '0m' : d >= 1000 ? `${d / 1000}K` : d}
              </button>
            ))}
          </div>
        </section>

        <section className="control-surface rounded-xl p-3">
          <SectionTitle icon={<Activity size={13} />}>TIME & PLAYBACK</SectionTitle>
          <p className="mb-2.5 truncate rounded-lg bg-slate-950/35 px-2.5 py-1.5 font-mono text-[9px] text-slate-400">
            {timeLabel}
          </p>
          <div className="flex items-center gap-2">
            <button
              aria-label="Previous time step"
              onClick={() => onStep(-1)}
              className="grid h-8 w-8 place-items-center rounded-lg border border-sky-900/50 text-slate-500 hover:bg-sky-400/10 hover:text-sky-300"
            >
              <SkipBack size={13} />
            </button>
            <button
              aria-label={isPlaying ? 'Pause timeline' : 'Play timeline'}
              onClick={onTogglePlay}
              className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-cyan-500 text-white shadow-lg shadow-sky-500/20"
            >
              {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
            </button>
            <button
              aria-label="Next time step"
              onClick={() => onStep(1)}
              className="grid h-8 w-8 place-items-center rounded-lg border border-sky-900/50 text-slate-500 hover:bg-sky-400/10 hover:text-sky-300"
            >
              <SkipForward size={13} />
            </button>
            <select
              aria-label="Timeline speed"
              value={speed}
              onChange={(event) => onSpeedChange(Number(event.target.value))}
              className="ml-auto h-8 rounded-lg border border-sky-900/50 bg-slate-950/35 px-2 font-mono text-[9px] text-slate-400"
            >
              {[0.5, 1, 2, 4].map((value) => (
                <option key={value} value={value}>
                  {value}×
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="control-surface rounded-xl p-3">
          <SectionTitle icon={<Layers3 size={13} />}>MAP LAYERS</SectionTitle>
          <div className="space-y-1">
            {layerRows.map(([key, label, icon]) => (
              <div
                key={key}
                className="flex items-center gap-2 rounded-lg px-1.5 py-1.5 hover:bg-white/[0.025]"
              >
                <span className={layers[key] ? 'text-cyan-300' : 'text-slate-600'}>{icon}</span>
                <span className="text-[10px] text-slate-400">{label}</span>
                <div className="ml-auto">
                  <Toggle checked={layers[key]} label={label} onChange={() => onToggleLayer(key)} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="control-surface rounded-xl p-3">
          <div className="mb-2 flex items-center justify-between">
            <SectionTitle icon={<Eye size={13} />}>HEATMAP INTENSITY</SectionTitle>
            <span className="font-mono text-[10px] text-cyan-300">{opacityPct}%</span>
          </div>
          <input
            aria-label="Model layer opacity"
            type="range"
            min={5}
            max={100}
            value={opacityPct}
            onChange={(event) => onOpacityChange(Number(event.target.value) / 100)}
            style={{ ['--range-fill' as any]: `${opacityPct}%` }}
            className="w-full"
          />
        </section>
      </div>
    </aside>
  );
}
