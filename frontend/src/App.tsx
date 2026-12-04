import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import TopNavBar from './components/TopNavBar';
import LeftSidebar from './components/LeftSidebar';
import RightSidebar from './components/RightSidebar';
import OceanCanvas from './components/OceanCanvas';
import ArgoFloatModal from './components/ArgoFloatModal';
import GliderModal from './components/GliderModal';
import TimelineBar from './components/TimelineBar';
import CompareView from './components/CompareView';
import CatalogView from './components/CatalogView';
import {
  CompassBadge,
  DepthLegend,
  MapSymbolsLegend,
  ProbeReadoutPill,
  RegionLabels,
  ViewerToolbar
} from './components/ViewerOverlays';
import {
  MOCK_DATASET,
  fetchArgoFloats,
  fetchComparison,
  fetchCurrentField,
  fetchDatasets,
  fetchGliderTracks,
  fetchModelSubset
} from './api/client';
import { REGION_PRESETS } from './data/mockData';
import type {
  AppTab,
  ArgoFloat,
  BoundingBox,
  ColorPaletteId,
  ComparisonReadout,
  CurrentVector,
  DatasetDefinition,
  GliderTrack,
  GridPoint,
  LayerToggles,
  ModelSubset,
  NotificationItem,
  VariableKind,
  ViewerTool
} from './types';

function formatDataTimestamp(timeISO: string | null): string {
  if (!timeISO) return 'Awaiting dataset timestamp';
  const timestamp = new Date(timeISO);
  if (Number.isNaN(timestamp.getTime())) return timeISO;
  return `${timestamp.toISOString().replace('T', ' ').slice(0, 16)} UTC`;
}

function timelineDaysFor(timeISO: string | null, availableTimes: string[]): string[] {
  if (availableTimes.length >= 2) return availableTimes;
  if (!timeISO || Number.isNaN(new Date(timeISO).getTime())) {
    return ['T-4', 'T-3', 'T-2', 'T-1', 'Latest'];
  }
  const centre = new Date(timeISO);
  return [-4, -3, -2, -1, 0].map((offset) => {
    const day = new Date(centre);
    day.setUTCDate(day.getUTCDate() + offset);
    return day.toISOString().slice(0, 10);
  });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('explore');
  const [datasets, setDatasets] = useState<DatasetDefinition[]>([MOCK_DATASET]);
  const [datasetId, setDatasetId] = useState('mock');
  const [variable, setVariable] = useState<VariableKind>('temperature');
  const [depth, setDepth] = useState(500);
  const deferredDepth = useDeferredValue(depth);

  const [regionId, setRegionId] = useState(REGION_PRESETS[0].id);
  const [bbox, setBbox] = useState<BoundingBox>(REGION_PRESETS[0].bbox);

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [gridData, setGridData] = useState<ModelSubset | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [timelineStep, setTimelineStep] = useState(4); // 0..4 (4 = Latest, timeOffset = 0)
  const timeOffset = timelineStep - 4; // -4..0

  const [opacity, setOpacity] = useState(0.75);
  const [resetToken, setResetToken] = useState(0);
  const [tool, setTool] = useState<ViewerTool>('select');
  const [palette, setPalette] = useState<ColorPaletteId>('thermal');
  const [percentileClip, setPercentileClip] = useState(true);

  const [layers, setLayers] = useState<LayerToggles>({
    showArgoObservations: true,
    showGliderTracks: true,
    showModelField: true,
    showCurrents: true
  });

  const [floats, setFloats] = useState<ArgoFloat[]>([]);
  const [gliders, setGliders] = useState<GliderTrack[]>([]);
  const [vectors, setVectors] = useState<CurrentVector[]>([]);

  const [selectedFloat, setSelectedFloat] = useState<ArgoFloat | null>(null);
  const [selectedGlider, setSelectedGlider] = useState<GliderTrack | null>(null);
  const [showFloatModal, setShowFloatModal] = useState(false);
  const [showGliderModal, setShowGliderModal] = useState(false);
  const [readout, setReadout] = useState<ComparisonReadout | null>(null);

  const [probedPoint, setProbedPoint] = useState<GridPoint | null>(null);
  const [measurePoints, setMeasurePoints] = useState<Array<[number, number, number]>>([]);
  const [measureSummary, setMeasureSummary] = useState<{
    distanceKm: number;
    depthDeltaM: number;
    pointsCount: number;
  } | null>(null);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const pushNotice = useCallback((title: string, detail: string, level: NotificationItem['level'] = 'info') => {
    const timestamp = new Date().toISOString().slice(11, 19);
    setNotifications((prev) => [{ id: `${Date.now()}-${Math.random()}`, timestamp, title, detail, level }, ...prev].slice(0, 15));
  }, []);

  const selectedDataset = useMemo(
    () => datasets.find((dataset) => dataset.id === datasetId) ?? datasets[0],
    [datasetId, datasets]
  );

  const variables = useMemo(
    () =>
      (selectedDataset?.variables ?? []).map((item) => ({
        key: item.name,
        label: `${item.label}${item.unit ? ` (${item.unit})` : ''}`,
        unit: item.unit
      })),
    [selectedDataset]
  );
  const activeVariableDef = variables.find((item) => item.key === variable) ?? variables[0];

  const canCompare = Boolean(
    gridData &&
      (variable.toLowerCase().includes('temp') ||
        variable.toLowerCase().includes('sst') ||
        variable.toLowerCase().includes('sal') ||
        variable === 'T_ANALYZED' ||
        variable === 'ASST')
  );

  // Initial catalog load
  useEffect(() => {
    let cancelled = false;
    fetchDatasets()
      .then((catalog) => {
        if (cancelled) return;
        if (catalog.length) {
          setDatasets(catalog);
          const preferred = catalog.find((item) => item.id === 'incois_argo_10d_VAM') ?? catalog[0];
          setDatasetId(preferred.id);
          setVariable(preferred.default_variable);
          pushNotice('Catalog Synced', `Loaded ${catalog.length} INCOIS & model sources.`, 'success');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDataError('Live catalog unavailable; using synthetic development source.');
          pushNotice('Catalog Fallback', 'Using synthetic ocean development source.', 'warning');
        }
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pushNotice]);

  // Fetch Argo floats & glider tracks whenever bbox changes
  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([fetchArgoFloats(variable, 10, bbox), fetchGliderTracks(bbox)]).then(
      ([argoRes, gliderRes]) => {
        if (cancelled) return;
        if (argoRes.status === 'fulfilled') setFloats(argoRes.value);
        if (gliderRes.status === 'fulfilled') setGliders(gliderRes.value);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [bbox, variable]);

  // Fetch 3D model / satellite grid subset
  useEffect(() => {
    if (!selectedDataset || selectedDataset.kind !== 'grid' || !variable) {
      setGridData(null);
      return;
    }
    let cancelled = false;
    setDataLoading(true);
    setDataError(null);
    fetchModelSubset({
      datasetId: selectedDataset.id,
      variable,
      depthMin: deferredDepth,
      depthMax: deferredDepth,
      bbox,
      timeISO: new Date().toISOString(),
      timeOffset
    })
      .then((result) => {
        if (cancelled) return;
        setGridData(result);
        pushNotice(
          `${result.variable} Loaded`,
          `${result.points.length} cells (${result.sourceMode}) at ${result.depth}m.`,
          result.sourceMode === 'live' ? 'success' : 'info'
        );
      })
      .catch((error) => {
        if (!cancelled) {
          setGridData(null);
          const msg = error instanceof Error ? error.message : String(error);
          setDataError(msg);
          pushNotice('Subset Error', msg, 'warning');
        }
      })
      .finally(() => {
        if (!cancelled) setDataLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [deferredDepth, selectedDataset, variable, bbox, timeOffset, pushNotice]);

  // Fetch U/V current vectors for particle advection
  useEffect(() => {
    if (!layers.showCurrents) return;
    let cancelled = false;
    fetchCurrentField({
      datasetId: selectedDataset?.id ?? 'incois_valueadded_products_datasets',
      depth: deferredDepth,
      bbox,
      timeOffset
    })
      .then((res) => {
        if (!cancelled) setVectors(res.vectors);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [layers.showCurrents, selectedDataset?.id, deferredDepth, bbox, timeOffset]);

  // Timeline playback loop advancing real discrete slices 0..4
  useEffect(() => {
    if (!isPlaying) return;
    const delayMs = Math.max(700, Math.round(2400 / speed));
    const timer = setInterval(() => {
      setTimelineStep((prev) => (prev + 1) % 5);
    }, delayMs);
    return () => clearInterval(timer);
  }, [isPlaying, speed]);

  const handleDatasetChange = (nextId: string) => {
    const next = datasets.find((dataset) => dataset.id === nextId);
    if (!next) return;
    setDatasetId(nextId);
    setVariable(next.default_variable);
    setGridData(null);
    setReadout(null);
    setProbedPoint(null);
  };

  const handleCompareWithModel = () => {
    if (!selectedFloat || !gridData || !canCompare) return;
    setComparing(true);
    fetchComparison({
      float: selectedFloat,
      atDepth: depth,
      variable,
      datasetId: selectedDataset.id,
      bbox,
      timeOffset,
      activeFloatsInRegion: floats.length
    })
      .then((res) => {
        setReadout(res);
        setSelectedGlider(null);
        setShowFloatModal(false);
        pushNotice(
          `Float #${res.floatId} Compared`,
          `Agreement ${res.modelAgreementPct}% · Δ ${res.difference} ${res.unit}`,
          'success'
        );
      })
      .catch((err) => {
        setDataError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => setComparing(false));
  };

  const handleExportCsv = () => {
    if (!gridData) return;
    const header = 'lat,lon,depth_m,value,unit,dataset_id,variable\n';
    const rows = gridData.points
      .map((p) => `${p.lat},${p.lon},${p.depth},${p.value},"${gridData.unit}",${gridData.datasetId},${gridData.variable}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deepsync_${gridData.datasetId}_${gridData.variable}_${gridData.depth}m.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushNotice('Export Complete', `Downloaded ${gridData.points.length} grid samples as CSV.`, 'success');
  };

  const currentDateLabel = formatDataTimestamp(gridData?.timeISO ?? null);
  const timelineDays = timelineDaysFor(gridData?.timeISO ?? null, gridData?.availableTimes ?? []);

  const sourceStatus = dataLoading
    ? 'Loading INCOIS subset…'
    : gridData
      ? `${gridData.sourceMode === 'live' ? 'Live' : gridData.sourceMode === 'cached' ? 'Cached' : 'Synthesized'} · ${gridData.points.length.toLocaleString()} values${
          gridData.timeISO ? ` · ${gridData.timeISO.slice(0, 10)}` : ''
        }`
      : selectedDataset?.kind === 'point'
        ? `${floats.length} Argo profiles`
        : 'No grid loaded';

  return (
    <div className="flex h-screen w-screen flex-col text-[13px]">
      <TopNavBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        dateTimeLabel={currentDateLabel}
        connectionLabel={dataLoading ? 'Fetching INCOIS' : 'INCOIS connected'}
        notifications={notifications}
        onClearNotifications={() => setNotifications([])}
        palette={palette}
        onPaletteChange={setPalette}
        percentileClip={percentileClip}
        onTogglePercentileClip={() => setPercentileClip((v) => !v)}
      />

      {activeTab === 'compare' ? (
        <CompareView
          datasets={datasets}
          datasetId={datasetId}
          variable={variable}
          depth={depth}
          bbox={bbox}
          timeOffset={timeOffset}
          onSelectFloatInExplore={(floatId) => {
            const found = floats.find((f) => f.id === floatId);
            if (found) {
              setSelectedFloat(found);
              setShowFloatModal(true);
            }
            setActiveTab('explore');
          }}
        />
      ) : activeTab === 'catalog' ? (
        <CatalogView
          datasets={datasets}
          activeDatasetId={datasetId}
          onLoadDataset={(id) => {
            handleDatasetChange(id);
            setActiveTab('explore');
          }}
        />
      ) : (
        <div className="flex min-h-0 flex-1 gap-3 p-3">
          <LeftSidebar
            datasets={datasets}
            datasetId={datasetId}
            onDatasetChange={handleDatasetChange}
            catalogLoading={catalogLoading}
            variables={variables}
            variable={variable}
            onVariableChange={setVariable}
            depth={depth}
            onDepthChange={setDepth}
            regionId={regionId}
            bbox={bbox}
            onRegionPresetChange={(nextId) => {
              const found = REGION_PRESETS.find((r) => r.id === nextId);
              if (found) {
                setRegionId(found.id);
                setBbox(found.bbox);
              }
            }}
            onCustomBboxChange={(next) => {
              if (next.north > next.south && next.east > next.west) {
                setBbox(next);
              }
            }}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((previous) => !previous)}
            onStep={(direction) => setTimelineStep((prev) => Math.min(4, Math.max(0, prev + direction)))}
            speed={speed}
            onSpeedChange={setSpeed}
            timeLabel={currentDateLabel}
            layers={layers}
            onToggleLayer={(key) => setLayers((previous) => ({ ...previous, [key]: !previous[key] }))}
            opacity={opacity}
            onOpacityChange={setOpacity}
            onResetView={() => {
              setResetToken((previous) => previous + 1);
              setMeasurePoints([]);
              setMeasureSummary(null);
            }}
          />

          <main className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="ocean-panel relative flex-1 overflow-hidden rounded-2xl">
              <OceanCanvas
                bbox={bbox}
                floats={floats}
                gliders={gliders}
                vectors={vectors}
                selectedFloatId={selectedFloat?.id ?? null}
                selectedGliderId={selectedGlider?.id ?? null}
                onSelectFloat={(item) => {
                  setSelectedFloat(item);
                  setSelectedGlider(null);
                  setShowGliderModal(false);
                  setShowFloatModal(true);
                }}
                onSelectGlider={(g) => {
                  setSelectedGlider(g);
                  setSelectedFloat(null);
                  setShowFloatModal(false);
                  setShowGliderModal(true);
                }}
                onProbePoint={(pt) => {
                  if (tool === 'select') setProbedPoint(pt);
                }}
                layers={layers}
                modelOpacity={opacity}
                sliceDepthM={depth}
                resetToken={resetToken}
                gridData={gridData}
                tool={tool}
                palette={palette}
                percentileClip={percentileClip}
                measurePoints={measurePoints}
                onAddMeasurePoint={(pt, summary) => {
                  setMeasurePoints((prev) => (prev.length >= 2 ? [pt] : [...prev, pt]));
                  setMeasureSummary(summary);
                }}
              />
              <RegionLabels bbox={bbox} />
              {activeVariableDef ? (
                <DepthLegend
                  variable={activeVariableDef}
                  minValue={gridData?.minValue}
                  maxValue={gridData?.maxValue}
                  palette={palette}
                />
              ) : null}
              <CompassBadge />
              <MapSymbolsLegend layers={layers} />
              <ViewerToolbar
                tool={tool}
                onToolChange={(nextTool) => {
                  setTool(nextTool);
                  if (nextTool !== 'measure') {
                    setMeasurePoints([]);
                    setMeasureSummary(null);
                  }
                }}
                onRecenter={() => setResetToken((prev) => prev + 1)}
              />
              <ProbeReadoutPill
                probedPoint={probedPoint}
                measureSummary={measureSummary}
                unit={gridData?.unit ?? ''}
                onClear={() => {
                  setProbedPoint(null);
                  setMeasurePoints([]);
                  setMeasureSummary(null);
                }}
              />

              <div className="absolute left-5 top-5 flex items-center gap-2 rounded-xl border border-sky-400/15 bg-abyss-950/60 px-3 py-2 backdrop-blur-xl">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_10px_#22d3ee]" />
                <span className="text-[9px] font-semibold tracking-[0.14em] text-slate-300">INDIAN OCEAN</span>
                <span className="text-[9px] text-slate-500">
                  {bbox.south}°–{bbox.north}°N · {bbox.west}°–{bbox.east}°E
                </span>
              </div>

              <div className="absolute bottom-5 right-5 max-w-[390px] rounded-xl border border-sky-400/15 bg-abyss-950/70 px-3.5 py-2.5 shadow-panel backdrop-blur-xl">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-sky-400/10 px-1.5 py-0.5 text-[8px] font-bold tracking-wider text-sky-300">
                    ACTIVE
                  </span>
                  <p className="truncate text-[10px] font-medium text-slate-200">{selectedDataset?.title}</p>
                </div>
                <p className={`mt-1 text-[9px] ${dataError ? 'text-orange-300' : 'text-emerald-300'}`}>
                  {dataError ?? sourceStatus}
                </p>
              </div>

              {showFloatModal && selectedFloat ? (
                <ArgoFloatModal
                  float={selectedFloat}
                  canCompare={canCompare}
                  comparing={comparing}
                  onClose={() => setShowFloatModal(false)}
                  onCompareWithModel={handleCompareWithModel}
                />
              ) : null}

              {showGliderModal && selectedGlider ? (
                <GliderModal glider={selectedGlider} onClose={() => setShowGliderModal(false)} />
              ) : null}
            </div>

            <TimelineBar
              days={timelineDays}
              activeStepIndex={timelineStep}
              isPlaying={isPlaying}
              onTogglePlay={() => setIsPlaying((previous) => !previous)}
              onSelectStep={setTimelineStep}
            />
          </main>

          <RightSidebar
            readout={readout}
            profile={selectedFloat?.profile ?? []}
            selectedGlider={selectedGlider}
            variableLabel={activeVariableDef?.label ?? variable}
            gridData={gridData}
            floatCount={floats.length}
            gliderCount={gliders.length}
            onExportCsv={handleExportCsv}
          />
        </div>
      )}
    </div>
  );
}
