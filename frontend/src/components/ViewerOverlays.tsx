import React from 'react';
import { Compass, Hand, LocateFixed, MousePointer2, Ruler, X } from 'lucide-react';
import type { BoundingBox, ColorPaletteId, LayerToggles, VariableDef, ViewerTool } from '../types';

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
    <div className="absolute left-5 top-[72px] w-[156px] rounded-xl border border-sky-400/15 bg-abyss-950/65 p-3 shadow-panel backdrop-blur-xl">
      <div className="mb-2.5">
        <p className="text-[8px] font-bold tracking-[0.16em] text-slate-600">HEAT SCALE</p>
        <p className="mt-1 truncate text-[10px] font-medium text-slate-200" title={variable.label}>
          {variable.label}
        </p>
      </div>
      <div className="flex h-28 gap-2.5">
        <div
          className={`${gradientClass} relative w-3 overflow-hidden rounded-full shadow-[0_0_18px_rgba(34,211,238,0.18)]`}
        >
          <span className="absolute inset-x-0 top-1/2 h-px bg-white/70" />
        </div>
        <div className="flex flex-1 flex-col justify-between font-mono text-[8px] text-slate-500">
          {labels.map((value, index) => (
            <span key={index} className={index === 0 || index === labels.length - 1 ? 'text-slate-300' : ''}>
              {value.toFixed(hasRange ? 2 : 0)} {hasRange && index === 0 ? variable.unit : ''}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-2.5 flex justify-between text-[7px] font-bold tracking-widest text-slate-700">
        <span>LOW</span>
        <span>HIGH</span>
      </div>
    </div>
  );
}

export function CompassBadge() {
  return (
    <div className="absolute right-5 top-5 grid h-14 w-14 place-items-center rounded-full border border-sky-400/15 bg-abyss-950/60 shadow-panel backdrop-blur-xl">
      <Compass size={20} className="text-cyan-300" />
      <span className="absolute top-1 text-[7px] font-bold text-rose-400">N</span>
      <span className="absolute bottom-1 text-[7px] text-slate-600">S</span>
      <span className="absolute left-1.5 text-[7px] text-slate-600">W</span>
      <span className="absolute right-1.5 text-[7px] text-slate-600">E</span>
    </div>
  );
}

export function MapSymbolsLegend({ layers }: { layers: LayerToggles }) {
  const rows = [
    {
      label: 'Dataset heat cell',
      active: layers.showModelField,
      symbol: (
        <span className="h-3 w-3 rounded-[3px] bg-gradient-to-br from-cyan-400 via-emerald-300 to-rose-400 shadow-[0_0_8px_rgba(34,211,238,0.55)]" />
      )
    },
    {
      label: 'Active Argo float',
      active: layers.showArgoObservations,
      symbol: <span className="h-2.5 w-2.5 rounded-full bg-orange-400 ring-4 ring-orange-400/10" />
    },
    {
      label: 'Inactive / delayed float',
      active: layers.showArgoObservations,
      symbol: <span className="h-2.5 w-2.5 rounded-full bg-slate-400 ring-1 ring-slate-300/30" />
    },
    {
      label: 'Selected observation',
      active: layers.showArgoObservations,
      symbol: (
        <span className="h-2.5 w-2.5 rounded-full border-2 border-cyan-200 bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
      )
    },
    {
      label: 'Current vector',
      active: layers.showCurrents,
      symbol: (
        <span className="h-0 w-0 border-x-[5px] border-b-[11px] border-x-transparent border-b-cyan-200/80" />
      )
    },
    {
      label: 'Glider sawtooth track',
      active: layers.showGliderTracks,
      symbol: <span className="h-0.5 w-3.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
    },
    {
      label: 'Depth grid / boundary',
      active: true,
      symbol: <span className="h-3 w-3 border border-sky-500/70 bg-sky-500/5" />
    }
  ];

  return (
    <section
      aria-label="Map symbol legend"
      className="pointer-events-none absolute right-5 top-[92px] w-[184px] rounded-xl border border-sky-400/15 bg-abyss-950/72 p-3 shadow-panel backdrop-blur-xl"
    >
      <div className="mb-2.5 flex items-center justify-between">
        <p className="text-[8px] font-bold tracking-[0.16em] text-slate-500">MAP SYMBOLS</p>
        <span className="rounded bg-cyan-400/10 px-1.5 py-0.5 text-[7px] font-bold tracking-wider text-cyan-300">
          LEGEND
        </span>
      </div>
      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.label} className={`flex items-center gap-2.5 ${row.active ? '' : 'opacity-35'}`}>
            <span className="grid h-4 w-4 shrink-0 place-items-center">{row.symbol}</span>
            <span className="text-[9px] leading-none text-slate-300">{row.label}</span>
            {!row.active ? <span className="ml-auto text-[7px] font-bold text-slate-600">OFF</span> : null}
          </div>
        ))}
      </div>
    </section>
  );
}

export function ViewerToolbar({
  tool,
  onToolChange,
  onRecenter
}: {
  tool: ViewerTool;
  onToolChange: (tool: ViewerTool) => void;
  onRecenter: () => void;
}) {
  const tools: Array<{ id: ViewerTool | 'recenter'; icon: any; label: string }> = [
    { id: 'select', icon: MousePointer2, label: 'Select & Probe' },
    { id: 'pan', icon: Hand, label: 'Pan View' },
    { id: 'recenter', icon: LocateFixed, label: 'Recenter Camera' },
    { id: 'measure', icon: Ruler, label: 'Measure 3D Distance' }
  ];

  return (
    <div className="absolute bottom-5 left-5 flex gap-1 rounded-xl border border-sky-400/15 bg-abyss-950/65 p-1.5 shadow-panel backdrop-blur-xl">
      {tools.map(({ id, icon: Icon, label }) => {
        const isActive = id === tool;
        return (
          <button
            key={id}
            aria-label={label}
            title={label}
            onClick={() => (id === 'recenter' ? onRecenter() : onToolChange(id))}
            className={`grid h-8 w-8 place-items-center rounded-lg ${
              isActive
                ? 'bg-gradient-to-br from-sky-400 to-cyan-500 text-white shadow-lg shadow-sky-500/20'
                : 'text-slate-500 hover:bg-white/5 hover:text-slate-200'
            }`}
          >
            <Icon size={14} />
          </button>
        );
      })}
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
    <div className="absolute bottom-5 left-[188px] flex items-center gap-3 rounded-xl border border-cyan-400/25 bg-abyss-950/80 px-3 py-2 font-mono text-[10px] text-cyan-200 shadow-panel backdrop-blur-xl">
      {measureSummary ? (
        <span>
          {measureSummary.pointsCount === 1
            ? 'Measure: click 2nd point in volume…'
            : `Distance: ${measureSummary.distanceKm.toFixed(1)} km · ΔDepth: ${measureSummary.depthDeltaM.toFixed(0)} m`}
        </span>
      ) : probedPoint ? (
        <span>
          Cell ({probedPoint.lat.toFixed(2)}°N, {probedPoint.lon.toFixed(2)}°E · {probedPoint.depth}m):{' '}
          <strong className="text-white">
            {probedPoint.value.toFixed(3)} {unit}
          </strong>
        </span>
      ) : null}
      <button onClick={onClear} aria-label="Clear probe" className="text-slate-400 hover:text-white">
        <X size={12} />
      </button>
    </div>
  );
}

export function RegionLabels({ bbox }: { bbox: BoundingBox }) {
  const showIndia = bbox.north >= 14 && bbox.west <= 82 && bbox.east >= 72;
  const showArabian = bbox.west <= 72 && bbox.north >= 10;
  const showBay = bbox.east >= 82 && bbox.north >= 10;
  const showLanka = bbox.south <= 9 && bbox.north >= 6 && bbox.west <= 82 && bbox.east >= 79;

  return (
    <div className="pointer-events-none absolute inset-0">
      {showIndia && (
        <span className="absolute left-[46%] top-[16%] text-[11px] font-medium tracking-wide text-white/45">
          INDIA
        </span>
      )}
      {showArabian && (
        <span className="absolute left-[22%] top-[30%] text-[9px] tracking-wider text-sky-200/25">
          ARABIAN SEA
        </span>
      )}
      {showBay && (
        <span className="absolute left-[63%] top-[30%] text-[9px] tracking-wider text-sky-200/25">
          BAY OF BENGAL
        </span>
      )}
      {showLanka && (
        <span className="absolute left-[50%] top-[44%] text-[9px] text-white/25">SRI LANKA</span>
      )}
    </div>
  );
}
