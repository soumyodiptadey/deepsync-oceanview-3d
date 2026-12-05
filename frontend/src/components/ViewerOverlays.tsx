import React from 'react';
import { Hand, LocateFixed, MousePointer2, Ruler, X } from 'lucide-react';
import { REGION_PRESETS } from '../data/mockData';
import type {
  CameraPreset,
  ColorPaletteId,
  LayerToggles,
  StudyRegionId,
  VariableDef,
  ViewerTool
} from '../types';

export function DepthLegend({
  variable,
  minValue,
  maxValue,
  palette
}: {
  variable: VariableDef;
  minValue?: number;
  maxValue?: number;
  palette: ColorPaletteId;
}) {
  const hasRange = minValue !== undefined && maxValue !== undefined;
  const high = hasRange ? maxValue : 2000;
  const low = hasRange ? minValue : 0;
  const labels = [
    high,
    low + (high - low) * 0.75,
    low + (high - low) * 0.5,
    low + (high - low) * 0.25,
    low
  ];
  const gradientClass =
    palette === 'viridis'
      ? 'heat-gradient-viridis'
      : palette === 'chlorophyll'
        ? 'heat-gradient-chlorophyll'
        : 'heat-gradient';

  return (
    <div className="ios-glass pointer-events-none absolute left-0 top-[46px] hidden w-[148px] rounded-[22px] p-3 sm:block">
      <div className="mb-2">
        <p className="text-[10px] font-semibold tracking-tight text-slate-300/80">Heat Scale</p>
        <p className="mt-0.5 truncate text-[10px] font-medium text-white" title={variable.label}>
          {variable.label}
        </p>
      </div>
      <div className="flex h-24 gap-2">
        <div className={`${gradientClass} relative w-2.5 overflow-hidden rounded-full`}>
          <span className="absolute inset-x-0 top-1/2 h-px bg-white/75" />
        </div>
        <div className="flex flex-1 flex-col justify-between font-mono text-[8px] tabular-nums text-slate-400">
          {labels.map((value, index) => (
            <span key={index} className={index === 0 || index === labels.length - 1 ? 'text-white' : ''}>
              {value.toFixed(hasRange ? 2 : 0)} {hasRange && index === 0 ? variable.unit : ''}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-2 flex justify-between text-[7px] font-semibold tracking-widest text-slate-500">
        <span>LOW</span>
        <span>HIGH</span>
      </div>
    </div>
  );
}

export function CompassBadge({
  dialRef,
  headingLabelRef,
  onResetNorth
}: {
  dialRef?: React.RefObject<HTMLDivElement>;
  headingLabelRef?: React.RefObject<HTMLSpanElement>;
  onResetNorth?: () => void;
}) {
  return (
    <div className="pointer-events-none absolute right-0 top-0 flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={onResetNorth}
        aria-label="Compass — tap to face North"
        title="Tap to reset camera heading to North (0° N)"
        className="ios-glass pointer-events-auto relative grid h-12 w-12 place-items-center rounded-full transition-transform hover:scale-105 active:scale-95"
      >
        {/* Fixed stationary bezel & cardinal directions (N top, E right, S bottom, W left) */}
        <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">
          <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="0.9" />
          <circle cx="24" cy="24" r="14.5" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.6" strokeDasharray="1.5 2.5" />
          {/* Cardinal tick marks */}
          <line x1="24" y1="3.5" x2="24" y2="6.5" stroke="#FF453A" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="24" y1="41.5" x2="24" y2="44.5" stroke="rgba(255,255,255,0.4)" strokeWidth="1.1" />
          <line x1="3.5" y1="24" x2="6.5" y2="24" stroke="rgba(255,255,255,0.4)" strokeWidth="1.1" />
          <line x1="41.5" y1="24" x2="44.5" y2="24" stroke="rgba(255,255,255,0.4)" strokeWidth="1.1" />
        </svg>
        <span className="pointer-events-none absolute top-[2px] text-[7px] font-bold leading-none text-ios-red">N</span>
        <span className="pointer-events-none absolute bottom-[2px] text-[6px] font-semibold leading-none text-slate-300">S</span>
        <span className="pointer-events-none absolute left-[3px] text-[6px] font-semibold leading-none text-slate-300">W</span>
        <span className="pointer-events-none absolute right-[3px] text-[6px] font-semibold leading-none text-slate-300">E</span>

        {/* ONLY the inner needle rotates to indicate exact bearing */}
        <div
          ref={dialRef}
          className="pointer-events-none absolute inset-0 grid place-items-center will-change-transform"
          style={{ transform: 'rotate(0deg)' }}
        >
          <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">
            <polygon points="24,10.5 27,24 21,24" fill="#FF453A" />
            <polygon points="24,37.5 27,24 21,24" fill="rgba(226,232,240,0.72)" />
            <circle cx="24" cy="24" r="2.2" fill="#ffffff" />
          </svg>
        </div>
      </button>

      <span
        ref={headingLabelRef}
        className="ios-pill rounded-full px-1.5 py-0.5 font-mono text-[8px] font-semibold tabular-nums text-white"
      >
        0° N
      </span>
    </div>
  );
}

export function MapSymbolsLegend({ layers }: { layers: LayerToggles }) {
  const rows = [
    {
      label: 'Dataset heat cell',
      active: layers.showModelField,
      symbol: (
        <span className="h-3 w-3 rounded-[4px] bg-gradient-to-br from-ios-cyan via-ios-green to-ios-red" />
      )
    },
    {
      label: 'Active Argo float',
      active: layers.showArgoObservations,
      symbol: <span className="h-2.5 w-2.5 rounded-full bg-ios-orange ring-4 ring-ios-orange/15" />
    },
    {
      label: 'Delayed float',
      active: layers.showArgoObservations,
      symbol: <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
    },
    {
      label: 'Selected float',
      active: layers.showArgoObservations,
      symbol: <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-ios-blue" />
    },
    {
      label: 'Current vector',
      active: layers.showCurrents,
      symbol: (
        <span className="h-0 w-0 border-x-[5px] border-b-[10px] border-x-transparent border-b-ios-cyan" />
      )
    },
    {
      label: 'Glider track',
      active: layers.showGliderTracks,
      symbol: <span className="h-0.5 w-3.5 rounded-full bg-ios-green" />
    },
    {
      label: 'Ridge / Atoll pin',
      active: layers.showLandmarks,
      symbol: <span className="h-2.5 w-2.5 rounded-full bg-ios-yellow ring-2 ring-ios-yellow/25" />
    }
  ];

  return (
    <section
      aria-label="Map symbol legend"
      className="ios-glass pointer-events-none absolute right-0 top-[74px] hidden w-[166px] rounded-[22px] p-3 md:block"
    >
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[10px] font-semibold tracking-tight text-slate-300/80">Symbols</p>
        <span className="rounded-full bg-white/12 px-1.5 py-0.5 text-[8px] font-semibold text-ios-cyan">
          Key
        </span>
      </div>
      <div className="space-y-1.5">
        {rows.map((row) => (
          <div key={row.label} className={`flex items-center gap-2 ${row.active ? '' : 'opacity-35'}`}>
            <span className="grid h-3.5 w-3.5 shrink-0 place-items-center">{row.symbol}</span>
            <span className="text-[9px] leading-none text-slate-200">{row.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ViewerToolbar({
  tool,
  onToolChange,
  cameraPreset,
  onCameraPresetChange,
  onRecenter
}: {
  tool: ViewerTool;
  onToolChange: (tool: ViewerTool) => void;
  cameraPreset: CameraPreset;
  onCameraPresetChange: (preset: CameraPreset) => void;
  onRecenter: () => void;
}) {
  const tools: Array<{ id: ViewerTool | 'recenter'; icon: any; label: string }> = [
    { id: 'select', icon: MousePointer2, label: 'Select & Probe' },
    { id: 'pan', icon: Hand, label: 'Pan View' },
    { id: 'measure', icon: Ruler, label: 'Measure 3D Distance' },
    { id: 'recenter', icon: LocateFixed, label: 'Recenter Camera' }
  ];

  const presets: Array<{ id: CameraPreset; label: string }> = [
    { id: '3d', label: '3D' },
    { id: 'top', label: 'Top' },
    { id: 'side', label: 'Side' }
  ];

  return (
    <div className="ios-pill pointer-events-auto absolute bottom-0 left-0 flex items-center gap-1 rounded-full p-1">
      {tools.map(({ id, icon: Icon, label }) => {
        const isActive = id === tool;
        return (
          <button
            key={id}
            aria-label={label}
            aria-pressed={id === 'recenter' ? undefined : isActive}
            title={label}
            onClick={() => (id === 'recenter' ? onRecenter() : onToolChange(id))}
            className={`grid h-8 w-8 place-items-center rounded-full ${
              isActive
                ? 'bg-ios-blue text-white shadow-[0_3px_10px_rgba(10,132,255,0.45)]'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Icon size={14} />
          </button>
        );
      })}
      <span className="mx-0.5 h-4 w-px bg-white/15" />
      {presets.map((p) => (
        <button
          key={p.id}
          aria-pressed={cameraPreset === p.id}
          onClick={() => onCameraPresetChange(p.id)}
          className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
            cameraPreset === p.id
              ? 'bg-white/20 text-white'
              : 'text-slate-400 hover:bg-white/10 hover:text-white'
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

export function ProbeReadoutPill({
  probedPoint,
  measureSummary,
  unit,
  onClear
}: {
  probedPoint: { lat: number; lon: number; depth: number; value: number } | null;
  measureSummary: { distanceKm: number; depthDeltaM: number; pointsCount: number } | null;
  unit: string;
  onClear: () => void;
}) {
  if (!probedPoint && !measureSummary) return null;

  return (
    <div className="ios-pill pointer-events-auto absolute left-0 top-[34px] flex max-w-[calc(100%-58px)] items-center gap-2 rounded-full px-3 py-1 font-mono text-[10px] text-ios-cyan sm:bottom-12 sm:top-auto sm:max-w-full sm:gap-2.5 sm:px-3.5 sm:py-1.5">
      {measureSummary ? (
        <span className="truncate">
          {measureSummary.pointsCount === 1
            ? 'Measure: tap 2nd point…'
            : `Distance: ${measureSummary.distanceKm.toFixed(1)} km · ΔDepth: ${measureSummary.depthDeltaM.toFixed(0)} m`}
        </span>
      ) : probedPoint ? (
        <span className="truncate">
          ({probedPoint.lat.toFixed(2)}°N, {probedPoint.lon.toFixed(2)}°E · {probedPoint.depth}m):{' '}
          <strong className="text-white">
            {probedPoint.value.toFixed(3)} {unit}
          </strong>
        </span>
      ) : null}
      <button
        onClick={onClear}
        aria-label="Clear probe"
        className="shrink-0 p-0.5 text-slate-300 hover:text-white"
      >
        <X size={12} />
      </button>
    </div>
  );
}

export function QuickRegionBar({
  regionId,
  bbox,
  onSelectRegion
}: {
  regionId: StudyRegionId;
  bbox: { north: number; south: number; east: number; west: number };
  onSelectRegion: (id: StudyRegionId) => void;
}) {
  const activePreset = REGION_PRESETS.find((r) => r.id === regionId);

  return (
    <>
      {/* Mobile compact active region badge */}
      <div className="ios-pill pointer-events-auto absolute left-0 top-0 flex items-center gap-1.5 rounded-full px-3 py-1 sm:hidden">
        <span className="h-2 w-2 rounded-full bg-ios-cyan shadow-[0_0_8px_#5AC8FA]" />
        <span className="text-[10px] font-semibold text-white">
          {activePreset?.shortName ?? 'Custom Basin'}
        </span>
        <span className="font-mono text-[9px] text-slate-300">
          {bbox.south}°–{bbox.north}°
        </span>
      </div>

      {/* Tablet / Desktop 4-Region Liquid Glass Segmented Capsule */}
      <div
        role="tablist"
        aria-label="Quick study region switcher"
        className="ios-pill pointer-events-auto absolute left-0 top-0 hidden items-center gap-0.5 rounded-full p-1 sm:flex"
      >
        {REGION_PRESETS.map((preset) => {
          const active = preset.id === regionId;
          return (
            <button
              key={preset.id}
              role="tab"
              aria-selected={active}
              title={preset.label}
              onClick={() => onSelectRegion(preset.id)}
              className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold transition-all ${
                active
                  ? 'bg-ios-blue text-white shadow-[0_3px_12px_rgba(10,132,255,0.45)]'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {preset.shortName}
            </button>
          );
        })}
      </div>
    </>
  );
}
