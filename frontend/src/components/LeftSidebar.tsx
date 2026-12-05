import React from 'react';
import {
  Activity,
  Anchor,
  Compass,
  Database,
  Eye,
  Gauge,
  Layers3,
  MapPin,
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
  className?: string;
}

function SectionHeader({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center gap-1.5">
      <span className="text-ios-cyan">{icon}</span>
      <h3 className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
        {children}
      </h3>
    </div>
  );
}

function IosSwitch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      aria-label={label}
      aria-pressed={checked}
      onClick={onChange}
      className={`relative h-[24px] w-[42px] shrink-0 rounded-full transition-colors ${
        checked ? 'bg-ios-green' : 'bg-white/15'
      }`}
    >
      <span
        className={`absolute top-[2px] h-[20px] w-[20px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.4)] transition-all ${
          checked ? 'left-[20px]' : 'left-[2px]'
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
    onResetView,
    className
  } = props;

  const [showCustomBbox, setShowCustomBbox] = React.useState(false);
  const selectedDataset = datasets.find((dataset) => dataset.id === datasetId);
  const depthDim = selectedDataset?.dimensions.find((d) =>
    ['depth', 'zax', 'zlev', 'altitude'].includes(d.name.toLowerCase())
  );
  const isSurfaceOnly = Boolean(
    selectedDataset && selectedDataset.kind === 'grid' && (!depthDim || depthDim.size <= 1)
  );

  const depthPct = (depth / 2000) * 100;
  const opacityPct = Math.round(opacity * 100);
  const layerRows: Array<[keyof LayerToggles, string, React.ReactNode]> = [
    ['showModelField', 'Data heatmap', <Sparkles size={13} />],
    ['showArgoObservations', 'Argo observations', <Anchor size={13} />],
    ['showCurrents', 'Current particles', <Activity size={13} />],
    ['showGliderTracks', 'Glider tracks', <Waves size={13} />],
    ['showLandmarks', 'Geo ridges & trenches', <MapPin size={13} />]
  ];

  return (
    <aside className={className ?? 'ios-glass w-[292px] shrink-0 overflow-y-auto rounded-[24px] p-3'}>
      <div className="mb-2.5 flex items-center justify-between px-1">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ios-cyan">
            Control Deck
          </p>
          <p className="text-[11px] text-slate-400">Ocean parameters</p>
        </div>
        <button
          aria-label="Reset 3D view"
          title="Reset camera & orientation"
          onClick={onResetView}
          className="grid h-8 w-8 place-items-center rounded-full border border-white/12 bg-white/[0.06] text-slate-300 hover:bg-white/15 hover:text-white"
        >
          <RotateCcw size={13} />
        </button>
      </div>

      <div className="space-y-2">
        <section className="ios-inset-group rounded-[18px] p-2.5">
          <div className="flex items-center justify-between">
            <SectionHeader icon={<Compass size={12} />}>Study Regions (4)</SectionHeader>
            <button
              onClick={() => setShowCustomBbox((s) => !s)}
              className="mb-1 rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium text-ios-cyan hover:bg-white/15"
            >
              {showCustomBbox ? 'Presets' : 'Custom BBox'}
            </button>
          </div>
          {!showCustomBbox ? (
            <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Study region">
              {REGION_PRESETS.map((preset) => {
                const selected = preset.id === regionId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onRegionPresetChange(preset.id)}
                    className={`group rounded-[13px] border p-2 text-left transition-all ${
                      selected
                        ? 'border-ios-blue/70 bg-gradient-to-br from-ios-blue/25 via-ios-cyan/10 to-transparent shadow-[0_6px_16px_rgba(10,132,255,0.22),inset_0_1px_0_rgba(255,255,255,0.22)]'
                        : 'border-white/10 bg-black/30 hover:border-white/20 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`truncate text-[11px] font-semibold ${
                          selected ? 'text-white' : 'text-slate-200'
                        }`}
                      >
                        {preset.shortName}
                      </span>
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          selected ? 'bg-ios-cyan shadow-[0_0_6px_#5AC8FA]' : 'bg-white/20'
                        }`}
                      />
                    </div>
                    <p className="mt-0.5 truncate text-[9px] text-slate-400">{preset.subtitle}</p>
                    <p className="mt-1 font-mono text-[8px] text-ios-cyan/85">{preset.coordsLabel}</p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
              {(['north', 'south', 'west', 'east'] as const).map((dir) => (
                <label
                  key={dir}
                  className="flex items-center justify-between rounded-[10px] bg-black/35 px-2 py-1"
                >
                  <span className="uppercase text-slate-400">{dir[0]}</span>
                  <input
                    type="number"
                    value={bbox[dir]}
                    onChange={(e) =>
                      onCustomBboxChange({
                        ...bbox,
                        [dir]: Number(e.target.value)
                      })
                    }
                    className="w-12 bg-transparent text-right text-white outline-none"
                  />
                </label>
              ))}
            </div>
          )}
        </section>

        <section className="ios-inset-group rounded-[16px] p-2.5">
          <SectionHeader icon={<Database size={12} />}>Data Source & Variable</SectionHeader>
          <select
            aria-label="Ocean dataset"
            value={datasetId}
            disabled={catalogLoading}
            onChange={(event) => onDatasetChange(event.target.value)}
            className="w-full rounded-[11px] border border-white/10 bg-black/35 px-2.5 py-1.5 text-[11px] font-medium text-white outline-none hover:border-white/20 disabled:opacity-50"
          >
            {datasets.map((dataset) => (
              <option key={dataset.id} value={dataset.id} className="bg-[#081526]">
                {dataset.title}
              </option>
            ))}
          </select>

          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="rounded-full bg-ios-blue/20 px-2 py-0.5 text-[9px] font-semibold uppercase text-ios-cyan">
              {selectedDataset?.kind ?? 'grid'}
            </span>
            <span className="min-w-0 truncate text-[10px] text-slate-400">
              {selectedDataset?.category ?? 'Development'}
            </span>
            <span className="ml-auto whitespace-nowrap font-mono text-[9px] text-slate-500">
              {datasets.length} src
            </span>
          </div>

          <div className="mt-2 border-t border-white/10 pt-2">
            <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
              <Gauge size={11} className="text-ios-cyan" /> Variable
            </div>
            <select
              aria-label="Ocean variable"
              value={variable}
              onChange={(event) => onVariableChange(event.target.value)}
              className="w-full rounded-[11px] border border-white/10 bg-black/35 px-2.5 py-1.5 text-[11px] font-medium text-white outline-none hover:border-white/20"
            >
              {variables.map((item) => (
                <option key={item.key} value={item.key} className="bg-[#081526]">
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="ios-inset-group rounded-[16px] p-2.5">
          <div className="flex items-center justify-between">
            <SectionHeader icon={<Waves size={12} />}>Depth Slice</SectionHeader>
            <div className="flex items-center gap-1">
              {isSurfaceOnly && (
                <span className="rounded-full bg-ios-orange/20 px-1.5 py-0.5 text-[8px] font-semibold text-ios-orange">
                  SURFACE
                </span>
              )}
              <span className="rounded-full bg-ios-blue/20 px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums text-ios-cyan">
                {depth.toLocaleString()} m
              </span>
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
            className="mt-1 w-full"
          />
          <div className="mt-1.5 flex justify-between font-mono text-[9px] text-slate-400">
            {[0, 150, 500, 1000, 2000].map((d) => (
              <button
                key={d}
                onClick={() => onDepthChange(d)}
                className={`rounded-md px-1.5 py-0.5 hover:bg-white/10 hover:text-white ${
                  depth === d ? 'bg-white/12 font-semibold text-ios-cyan' : ''
                }`}
              >
                {d === 0 ? '0m' : d >= 1000 ? `${d / 1000}K` : d}
              </button>
            ))}
          </div>
        </section>

        <section className="ios-inset-group rounded-[16px] p-2.5">
          <SectionHeader icon={<Activity size={12} />}>Time & Playback</SectionHeader>
          <p className="mb-2 truncate rounded-[10px] bg-black/35 px-2.5 py-1 font-mono text-[9px] text-slate-300">
            {timeLabel}
          </p>
          <div className="flex items-center gap-1.5">
            <button
              aria-label="Previous time step"
              onClick={() => onStep(-1)}
              className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/[0.05] text-slate-300 hover:bg-white/15 hover:text-white"
            >
              <SkipBack size={13} />
            </button>
            <button
              aria-label={isPlaying ? 'Pause timeline' : 'Play timeline'}
              onClick={onTogglePlay}
              className="grid h-8 w-8 place-items-center rounded-full bg-ios-blue text-white shadow-[0_4px_14px_rgba(10,132,255,0.45)]"
            >
              {isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
            </button>
            <button
              aria-label="Next time step"
              onClick={() => onStep(1)}
              className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/[0.05] text-slate-300 hover:bg-white/15 hover:text-white"
            >
              <SkipForward size={13} />
            </button>
            <select
              aria-label="Timeline speed"
              value={speed}
              onChange={(event) => onSpeedChange(Number(event.target.value))}
              className="ml-auto h-8 rounded-full border border-white/10 bg-black/35 px-2.5 font-mono text-[10px] text-slate-200"
            >
              {[0.5, 1, 2, 4].map((value) => (
                <option key={value} value={value} className="bg-[#081526]">
                  {value}×
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="ios-inset-group divide-y divide-white/[0.07] rounded-[16px] px-2.5 py-1">
          <div className="flex items-center justify-between py-1.5">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              <Layers3 size={12} className="text-ios-cyan" /> Map Layers
            </span>
          </div>
          {layerRows.map(([key, label, icon]) => (
            <div key={key} className="flex items-center gap-2 py-1.5">
              <span className={layers[key] ? 'text-ios-cyan' : 'text-slate-500'}>{icon}</span>
              <span className="text-[11px] text-slate-200">{label}</span>
              <div className="ml-auto">
                <IosSwitch checked={layers[key]} label={label} onChange={() => onToggleLayer(key)} />
              </div>
            </div>
          ))}
        </section>

        <section className="ios-inset-group rounded-[16px] p-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <SectionHeader icon={<Eye size={12} />}>Heatmap Intensity</SectionHeader>
            <span className="font-mono text-[10px] tabular-nums text-ios-cyan">{opacityPct}%</span>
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
