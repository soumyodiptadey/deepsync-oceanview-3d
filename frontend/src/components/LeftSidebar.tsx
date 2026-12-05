import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Anchor,
  Check,
  ChevronsUpDown,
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
  Waves,
  X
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
    <div className="mb-2 flex items-center gap-1.5">
      <span className="text-ios-cyan">{icon}</span>
      <h3 className="text-[11px] font-semibold tracking-tight text-slate-200">{children}</h3>
    </div>
  );
}

function IosSwitch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      aria-label={label}
      aria-pressed={checked}
      onClick={onChange}
      className={`relative h-[26px] w-[46px] shrink-0 rounded-full transition-colors ${
        checked ? 'bg-ios-green shadow-[inset_0_0_8px_rgba(0,0,0,0.18)]' : 'bg-white/18'
      }`}
    >
      <span
        className={`absolute top-[2px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.4)] transition-all ${
          checked ? 'left-[22px]' : 'left-[2px]'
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

  const [showCustomBbox, setShowCustomBbox] = useState(false);
  const [showDatasetSheet, setShowDatasetSheet] = useState(false);

  const selectedDataset = datasets.find((dataset) => dataset.id === datasetId);
  const depthDim = selectedDataset?.dimensions.find((d) =>
    ['depth', 'zax', 'zlev', 'altitude'].includes(d.name.toLowerCase())
  );
  const isSurfaceOnly = Boolean(
    selectedDataset && selectedDataset.kind === 'grid' && (!depthDim || depthDim.size <= 1)
  );

  const depthPct = (depth / 2000) * 100;
  const opacityPct = Math.round(opacity * 100);
  const layerRows: Array<[keyof LayerToggles, string, string, React.ReactNode]> = [
    ['showModelField', 'Data heatmap', 'bg-ios-blue/25 text-ios-cyan', <Sparkles size={12} />],
    ['showArgoObservations', 'Argo observations', 'bg-ios-orange/25 text-ios-orange', <Anchor size={12} />],
    ['showCurrents', 'Current particles', 'bg-ios-teal/25 text-ios-cyan', <Activity size={12} />],
    ['showGliderTracks', 'Glider tracks', 'bg-ios-green/25 text-ios-green', <Waves size={12} />],
    ['showLandmarks', 'Geo landmarks', 'bg-ios-indigo/25 text-indigo-300', <MapPin size={12} />]
  ];

  return (
    <aside
      className={
        className ??
        'ios-glass relative flex w-[288px] shrink-0 flex-col overflow-y-auto rounded-[28px] p-3.5'
      }
    >
      <div className="mb-3 flex items-center justify-between px-0.5">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-white">Ocean Controls</h2>
          <p className="text-[11px] text-slate-300/70">Basin & live sensors</p>
        </div>
        <button
          aria-label="Reset 3D view"
          title="Reset camera & orientation"
          onClick={onResetView}
          className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.09] text-slate-200 ring-1 ring-white/15 hover:bg-white/20 hover:text-white"
        >
          <RotateCcw size={13} />
        </button>
      </div>

      <div className="space-y-2.5">
        {/* Study Regions (2x2 iOS Cards + Custom BBox Switch) */}
        <section className="ios-inset-group rounded-[20px] p-2.5">
          <div className="flex items-center justify-between">
            <SectionHeader icon={<Compass size={13} />}>Study Regions</SectionHeader>
            <button
              onClick={() => setShowCustomBbox((s) => !s)}
              className="mb-1.5 rounded-full bg-white/[0.09] px-2.5 py-0.5 text-[10px] font-medium text-ios-cyan hover:bg-white/18"
            >
              {showCustomBbox ? 'Presets' : 'Custom'}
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
                    className={`rounded-[15px] border p-2 text-left transition-all ${
                      selected
                        ? 'border-ios-blue/75 bg-gradient-to-br from-ios-blue/28 via-ios-cyan/12 to-transparent shadow-[0_6px_18px_rgba(10,132,255,0.25),inset_0_1px_0_rgba(255,255,255,0.28)]'
                        : 'border-white/10 bg-black/25 hover:border-white/20 hover:bg-white/[0.07]'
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
                    <p className="mt-0.5 truncate text-[9px] text-slate-300/75">{preset.subtitle}</p>
                    <p className="mt-1 font-mono text-[8px] text-ios-cyan/90">{preset.coordsLabel}</p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
              {(['north', 'south', 'west', 'east'] as const).map((dir) => (
                <label
                  key={dir}
                  className="flex items-center justify-between rounded-[12px] bg-black/35 px-2.5 py-1.5"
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

        {/* Native iOS Source Picker + Variable Pills */}
        <section className="ios-inset-group rounded-[20px] p-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <SectionHeader icon={<Database size={13} />}>Data Source</SectionHeader>
            <span className="mb-1.5 rounded-full bg-white/[0.08] px-2 py-0.5 font-mono text-[9px] text-slate-300">
              {datasets.length} feeds
            </span>
          </div>

          <button
            type="button"
            aria-label="Ocean dataset"
            disabled={catalogLoading}
            onClick={() => setShowDatasetSheet(true)}
            className="flex w-full items-center justify-between gap-2 rounded-[14px] border border-white/12 bg-black/30 px-2.5 py-2 text-left hover:border-white/25 hover:bg-white/[0.08] disabled:opacity-50"
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold text-white">
                {selectedDataset?.title ?? 'Loading dataset…'}
              </p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="rounded-full bg-ios-blue/25 px-1.5 py-0.5 text-[8px] font-semibold uppercase text-ios-cyan">
                  {selectedDataset?.kind ?? 'grid'}
                </span>
                <span className="truncate text-[9px] text-slate-300/75">
                  {selectedDataset?.category ?? 'INCOIS'}
                </span>
              </div>
            </div>
            <ChevronsUpDown size={14} className="shrink-0 text-slate-400" />
          </button>

          <div className="mt-2.5 border-t border-white/10 pt-2">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-tight text-slate-200">
              <Gauge size={12} className="text-ios-cyan" /> Variable
            </div>
            <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Ocean variable">
              {variables.map((item) => {
                const active = item.key === variable;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onVariableChange(item.key)}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition-all ${
                      active
                        ? 'bg-ios-blue text-white shadow-[0_3px_12px_rgba(10,132,255,0.4)]'
                        : 'bg-white/[0.08] text-slate-300 hover:bg-white/16 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Depth Slider */}
        <section className="ios-inset-group rounded-[20px] p-2.5">
          <div className="flex items-center justify-between">
            <SectionHeader icon={<Waves size={13} />}>Depth Slice</SectionHeader>
            <div className="mb-1.5 flex items-center gap-1">
              {isSurfaceOnly && (
                <span className="rounded-full bg-ios-orange/25 px-2 py-0.5 text-[8px] font-semibold text-ios-orange">
                  Surface
                </span>
              )}
              <span className="rounded-full bg-ios-blue/25 px-2.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-ios-cyan">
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
          <div className="mt-2 grid grid-cols-5 gap-1 rounded-full bg-black/30 p-0.5 font-mono text-[9px] text-slate-300">
            {[0, 150, 500, 1000, 2000].map((d) => (
              <button
                key={d}
                onClick={() => onDepthChange(d)}
                className={`rounded-full py-1 text-center transition-all ${
                  depth === d ? 'bg-white/20 font-semibold text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                {d === 0 ? '0m' : d >= 1000 ? `${d / 1000}k` : d}
              </button>
            ))}
          </div>
        </section>

        {/* iOS Media-Style Playback & Segmented Speed */}
        <section className="ios-inset-group rounded-[20px] p-2.5">
          <SectionHeader icon={<Activity size={13} />}>Playback</SectionHeader>
          <p className="mb-2 truncate rounded-[11px] bg-black/30 px-2.5 py-1 font-mono text-[9px] text-slate-300">
            {timeLabel}
          </p>
          <div className="flex items-center gap-1.5">
            <button
              aria-label="Previous time step"
              onClick={() => onStep(-1)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.08] text-slate-200 hover:bg-white/18 hover:text-white"
            >
              <SkipBack size={13} />
            </button>
            <button
              aria-label={isPlaying ? 'Pause timeline' : 'Play timeline'}
              onClick={onTogglePlay}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ios-blue text-white shadow-[0_4px_14px_rgba(10,132,255,0.45)]"
            >
              {isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
            </button>
            <button
              aria-label="Next time step"
              onClick={() => onStep(1)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.08] text-slate-200 hover:bg-white/18 hover:text-white"
            >
              <SkipForward size={13} />
            </button>

            <div className="ml-auto grid grid-cols-4 gap-0.5 rounded-full bg-black/35 p-0.5 font-mono text-[9px]">
              {[0.5, 1, 2, 4].map((value) => (
                <button
                  key={value}
                  aria-label={`Speed ${value}x`}
                  onClick={() => onSpeedChange(value)}
                  className={`rounded-full px-1.5 py-1 transition-all ${
                    speed === value ? 'bg-white/22 font-semibold text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {value}×
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* iOS Settings-Style Grouped Layers */}
        <section className="ios-inset-group divide-y divide-white/[0.08] rounded-[20px] px-3 py-1">
          <div className="flex items-center gap-1.5 py-2">
            <Layers3 size={13} className="text-ios-cyan" />
            <span className="text-[11px] font-semibold tracking-tight text-slate-200">Map Layers</span>
          </div>
          {layerRows.map(([key, label, iconBg, icon]) => (
            <div key={key} className="flex items-center gap-2.5 py-2">
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-[7px] ${iconBg}`}>
                {icon}
              </span>
              <span className="text-[12px] font-medium text-slate-100">{label}</span>
              <div className="ml-auto">
                <IosSwitch checked={layers[key]} label={label} onChange={() => onToggleLayer(key)} />
              </div>
            </div>
          ))}
        </section>

        {/* Opacity Slider */}
        <section className="ios-inset-group rounded-[20px] p-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <SectionHeader icon={<Eye size={13} />}>Heatmap Intensity</SectionHeader>
            <span className="mb-1.5 font-mono text-[10px] font-semibold tabular-nums text-ios-cyan">
              {opacityPct}%
            </span>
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

      {/* Opaque Solid iOS Dataset Sheet Picker (Portal to body so Liquid Glass backdrop-filter doesn't trap fixed positioning) */}
      {showDatasetSheet &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
            onClick={() => setShowDatasetSheet(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Select Ocean Data Source"
              className="ios-popover-solid flex max-h-[75vh] w-[min(420px,100%)] flex-col rounded-[26px] p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-[15px] font-semibold text-white">Select Data Source</h3>
                  <p className="text-[11px] text-slate-400">{datasets.length} INCOIS ERDDAP feeds available</p>
                </div>
                <button
                  aria-label="Close dataset picker"
                  onClick={() => setShowDatasetSheet(false)}
                  className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-slate-300 hover:text-white"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="ios-popover-card divide-y divide-white/[0.07] overflow-y-auto rounded-[18px]">
                {datasets.map((ds) => {
                  const selected = ds.id === datasetId;
                  return (
                    <button
                      key={ds.id}
                      onClick={() => {
                        onDatasetChange(ds.id);
                        setShowDatasetSheet(false);
                      }}
                      className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                        selected ? 'bg-ios-blue/20' : 'hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-medium text-white">{ds.title}</p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {ds.category} · {ds.variables.length} vars
                        </p>
                      </div>
                      {selected && <Check size={15} className="shrink-0 text-ios-cyan" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </aside>
  );
}
