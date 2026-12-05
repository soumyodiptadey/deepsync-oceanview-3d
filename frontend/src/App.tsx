import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  GitCompareArrows,
  LayoutDashboard,
  SlidersHorizontal,
  X
} from 'lucide-react';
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
  QuickRegionBar,
  ViewerToolbar
} from './components/ViewerOverlays';
import {
  MOCK_DATASET,
  canonicalVariable,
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
  AuthUser,
  BoundingBox,
  CameraPreset,
  ColorPaletteId,
  ComparisonReadout,
  CurrentVector,
  DatasetDefinition,
  DepthProfilePoint,
  GliderTrack,
  GraphicsQuality,
  GridPoint,
  LayerToggles,
  MobileSheet,
  ModelSubset,
  NotificationItem,
  StudyRegionId,
  VariableKind,
  ViewerTool
} from './types';

function formatDataTimestamp(timeISO: string | null): string {
  if (!timeISO) return 'Awaiting timestamp';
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
  const [mobileSheet, setMobileSheet] = useState<MobileSheet>('none');
  const [panelsVisible, setPanelsVisible] = useState(true);
  const [datasets, setDatasets] = useState<DatasetDefinition[]>([MOCK_DATASET]);
  const [datasetId, setDatasetId] = useState('mock');
  const [variable, setVariable] = useState<VariableKind>('temperature');
  const [depth, setDepth] = useState(500);
  const deferredDepth = useDeferredValue(depth);

  const [regionId, setRegionId] = useState<StudyRegionId>(REGION_PRESETS[0].id);
  const [bbox, setBbox] = useState<BoundingBox>(REGION_PRESETS[0].bbox);

  const [quality, setQuality] = useState<GraphicsQuality>(() => {
    try {
      const saved = localStorage.getItem('deepsync_gfx_quality') as GraphicsQuality | null;
      if (saved === 'eco' || saved === 'balanced' || saved === 'ultra') return saved;
    } catch {}
    if (typeof navigator !== 'undefined' && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) {
      return 'eco';
    }
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'eco';
    }
    return 'balanced';
  });

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [gridData, setGridData] = useState<ModelSubset | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [timelineStep, setTimelineStep] = useState(4);
  const timeOffset = timelineStep - 4;

  const [opacity, setOpacity] = useState(0.58);
  const [resetToken, setResetToken] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('3d');
  const [tool, setTool] = useState<ViewerTool>('select');
  const [palette, setPalette] = useState<ColorPaletteId>('thermal');
  const [percentileClip, setPercentileClip] = useState(true);

  const [layers, setLayers] = useState<LayerToggles>({
    showArgoObservations: true,
    showGliderTracks: true,
    showModelField: true,
    showCurrents: true,
    showLandmarks: true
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

  const compassDialRef = useRef<HTMLDivElement>(null);
  const compassHeadingLabelRef = useRef<HTMLSpanElement>(null);

  const handleCompassHeading = useCallback((bearingDeg: number) => {
    const normalized = ((Math.round(bearingDeg) % 360) + 360) % 360;
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const cardinal = dirs[Math.round(normalized / 45) % 8];
    if (compassDialRef.current) {
      compassDialRef.current.style.transform = `rotate(${bearingDeg.toFixed(1)}deg)`;
    }
    if (compassHeadingLabelRef.current) {
      compassHeadingLabelRef.current.textContent = `${normalized}° ${cardinal}`;
    }
  }, []);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem('deepsync_auth_user');
      return saved ? (JSON.parse(saved) as AuthUser) : null;
    } catch {
      return null;
    }
  });

  const pushNotice = useCallback(
    (title: string, detail: string, level: NotificationItem['level'] = 'info') => {
      const timestamp = new Date().toISOString().slice(11, 19);
      setNotifications((prev) =>
        [{ id: `${Date.now()}-${Math.random()}`, timestamp, title, detail, level }, ...prev].slice(0, 15)
      );
    },
    []
  );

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

  useEffect(() => {
    setProbedPoint(null);
  }, [variable, deferredDepth, bbox, timeOffset]);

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
    // Preserve matching physical variable kind when switching datasets
    const currentKind = canonicalVariable(variable);
    const matchingVar = next.variables.find((v) => canonicalVariable(v.name) === currentKind);
    setDatasetId(nextId);
    setVariable(matchingVar ? matchingVar.name : next.default_variable);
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
      .map(
        (p) =>
          `${p.lat},${p.lon},${p.depth},${p.value},"${gridData.unit}",${gridData.datasetId},${gridData.variable}`
      )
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
      ? `${gridData.sourceMode === 'live' ? 'Live' : gridData.sourceMode === 'cached' ? 'Cached' : 'Synthesized'} · ${gridData.points.length.toLocaleString()} pts${
          gridData.timeISO ? ` · ${gridData.timeISO.slice(0, 10)}` : ''
        }`
      : selectedDataset?.kind === 'point'
        ? `${floats.length} Argo profiles`
        : 'No grid loaded';

  const activeRegionPreset = REGION_PRESETS.find((r) => r.id === regionId);
  const activeRegionName = activeRegionPreset?.shortName ?? 'Custom Basin';

  const handleSelectRegionPreset = useCallback((nextId: string) => {
    const found = REGION_PRESETS.find((r) => r.id === nextId);
    if (found) {
      setRegionId(found.id);
      setBbox(found.bbox);
      setProbedPoint(null);
      setMeasurePoints([]);
      setMeasureSummary(null);
    }
  }, []);

  const handleQualityChange = useCallback(
    (nextQuality: GraphicsQuality) => {
      setQuality(nextQuality);
      try {
        localStorage.setItem('deepsync_gfx_quality', nextQuality);
      } catch {}
      pushNotice('Graphics Profile', `Switched 3D engine to ${nextQuality.toUpperCase()} mode.`, 'info');
    },
    [pushNotice]
  );

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden text-[13px]">
      <TopNavBar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          setMobileSheet('none');
        }}
        dateTimeLabel={currentDateLabel}
        connectionLabel={dataLoading ? 'Syncing INCOIS' : 'INCOIS Ready'}
        activeRegionName={activeRegionName}
        isFetching={dataLoading}
        notifications={notifications}
        onClearNotifications={() => setNotifications([])}
        palette={palette}
        onPaletteChange={setPalette}
        percentileClip={percentileClip}
        onTogglePercentileClip={() => setPercentileClip((v) => !v)}
        quality={quality}
        onQualityChange={handleQualityChange}
        panelsVisible={panelsVisible}
        onTogglePanels={() => setPanelsVisible((v) => !v)}
        user={user}
        onSignedIn={(signed) => {
          setUser(signed);
          try {
            localStorage.setItem('deepsync_auth_user', JSON.stringify(signed));
          } catch {}
          pushNotice(
            'Signed In',
            `Welcome ${signed.name} (${signed.provider === 'google' ? 'Google' : 'Email'}).`,
            'success'
          );
        }}
        onSignOut={() => {
          setUser(null);
          try {
            localStorage.removeItem('deepsync_auth_user');
          } catch {}
          pushNotice('Signed Out', 'Session closed cleanly.', 'info');
        }}
      />

      {activeTab === 'compare' && (
        <div className="flex min-h-0 flex-1 flex-col pt-[60px] md:pt-[64px]">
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
        </div>
      )}
      {activeTab === 'catalog' && (
        <div className="flex min-h-0 flex-1 flex-col pt-[60px] md:pt-[64px]">
          <CatalogView
            datasets={datasets}
            activeDatasetId={datasetId}
            onLoadDataset={(id) => {
              handleDatasetChange(id);
              setActiveTab('explore');
            }}
          />
        </div>
      )}
      <div
        className={
          activeTab === 'explore'
            ? 'relative min-h-0 flex-1 overflow-hidden'
            : 'hidden'
        }
      >
        {/* Full-bleed edge-to-edge 3D Ocean Spatial Canvas */}
        <main className="absolute inset-0">
          <OceanCanvas
            regionId={regionId}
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
            cameraPreset={cameraPreset}
            gridData={gridData}
            tool={tool}
            palette={palette}
            percentileClip={percentileClip}
            quality={quality}
            active={activeTab === 'explore'}
            onCompassHeading={handleCompassHeading}
            measurePoints={measurePoints}
            onAddMeasurePoint={(pt, summary) => {
              setMeasurePoints((prev) => (prev.length >= 2 ? [pt] : [...prev, pt]));
              setMeasureSummary(summary);
            }}
          />
        </main>

        {/* Center Safe-Zone Floating Liquid Glass Overlays */}
        <div
          className={`pointer-events-none absolute bottom-[148px] top-[64px] z-10 transition-all duration-300 md:bottom-[92px] md:top-[68px] ${
            panelsVisible ? 'left-3 right-3 lg:left-[312px] lg:right-[332px]' : 'left-3 right-3'
          }`}
        >
          <QuickRegionBar
            regionId={regionId}
            bbox={bbox}
            onSelectRegion={handleSelectRegionPreset}
          />
          {activeVariableDef ? (
            <DepthLegend
              variable={activeVariableDef}
              minValue={gridData?.minValue}
              maxValue={gridData?.maxValue}
              palette={palette}
            />
          ) : null}
          <CompassBadge
            dialRef={compassDialRef}
            headingLabelRef={compassHeadingLabelRef}
            onResetNorth={() => {
              setCameraPreset('3d');
              setResetToken((prev) => prev + 1);
            }}
          />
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
            cameraPreset={cameraPreset}
            onCameraPresetChange={setCameraPreset}
            onRecenter={() => {
              setCameraPreset('3d');
              setTool('select');
              setResetToken((prev) => prev + 1);
            }}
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

          {/* Bottom-right Active Dataset & Basin Pill */}
          <div className="ios-glass pointer-events-auto absolute bottom-0 right-0 hidden max-w-[300px] rounded-[20px] px-3 py-2 sm:block">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-ios-blue/25 px-2 py-0.5 text-[8px] font-semibold uppercase text-ios-cyan">
                {activeRegionName}
              </span>
              <p className="truncate text-[10px] font-medium text-white">{selectedDataset?.title}</p>
            </div>
            <p className={`mt-0.5 text-[9px] ${dataError ? 'text-ios-orange' : 'text-ios-green'}`}>
              {dataError ?? sourceStatus}
            </p>
          </div>

          {/* Mobile/Tablet Floating Sheet Triggers (< lg) */}
          <div className="pointer-events-auto absolute bottom-12 right-0 flex gap-1.5 sm:bottom-14 lg:hidden">
            <button
              onClick={() => setMobileSheet((s) => (s === 'controls' ? 'none' : 'controls'))}
              className="ios-pill flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-white"
            >
              <SlidersHorizontal size={12} className="text-ios-cyan" /> Controls
            </button>
            <button
              onClick={() => setMobileSheet((s) => (s === 'inspector' ? 'none' : 'inspector'))}
              className="ios-pill flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-white"
            >
              <Activity size={12} className="text-ios-green" /> Inspector
            </button>
          </div>
        </div>

        {/* Bottom Center Floating Liquid Glass Scrubber */}
        <div
          className={`pointer-events-none absolute bottom-[68px] z-20 transition-all duration-300 md:bottom-3 ${
            panelsVisible ? 'left-3 right-3 lg:left-[312px] lg:right-[332px]' : 'left-3 right-3'
          }`}
        >
          <TimelineBar
            days={timelineDays}
            activeStepIndex={timelineStep}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((previous) => !previous)}
            onSelectStep={setTimelineStep}
          />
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

        {/* Desktop Floating Left Sidebar */}
        {panelsVisible && (
          <div className="pointer-events-auto absolute bottom-3 left-3 top-[68px] z-20 hidden lg:flex">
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
              onRegionPresetChange={handleSelectRegionPreset}
              onCustomBboxChange={(next) => {
                if (next.north > next.south && next.east > next.west) {
                  setRegionId('custom');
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
                setCameraPreset('3d');
                setResetToken((previous) => previous + 1);
                setMeasurePoints([]);
                setMeasureSummary(null);
              }}
            />
          </div>
        )}

        {/* Desktop Floating Right Sidebar */}
        {panelsVisible && (
          <div className="pointer-events-auto absolute bottom-3 right-3 top-[68px] z-20 hidden lg:flex">
            <RightSidebar
              readout={readout}
              profile={selectedFloat?.profile ?? []}
              floats={floats}
              gliders={gliders}
              selectedFloatId={selectedFloat?.id ?? null}
              selectedGlider={selectedGlider}
              onQuickSelectFloat={(f) => {
                setSelectedFloat(f);
                setSelectedGlider(null);
                setShowGliderModal(false);
                setShowFloatModal(true);
              }}
              onQuickSelectGlider={(g) => {
                setSelectedGlider(g);
                setSelectedFloat(null);
                setShowFloatModal(false);
                setShowGliderModal(true);
              }}
              variableLabel={activeVariableDef?.label ?? variable}
              gridData={gridData}
              onExportCsv={handleExportCsv}
            />
          </div>
        )}

          {/* Mobile/Tablet iOS Pull-Up Sheet Overlay */}
          {mobileSheet !== 'none' && (
            <div
              className="fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-sm lg:hidden"
              onClick={() => setMobileSheet('none')}
            >
              <div
                className="ios-popover-solid flex max-h-[82vh] w-full flex-col rounded-t-[28px] p-3.5 pb-6"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="w-8" />
                  <span className="h-1 w-10 rounded-full bg-white/30" />
                  <button
                    aria-label="Close sheet"
                    onClick={() => setMobileSheet('none')}
                    className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-slate-300"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {mobileSheet === 'controls' ? (
                    <LeftSidebar
                      className="w-full"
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
                      onRegionPresetChange={handleSelectRegionPreset}
                      onCustomBboxChange={(next) => {
                        if (next.north > next.south && next.east > next.west) {
                          setRegionId('custom');
                          setBbox(next);
                        }
                      }}
                      isPlaying={isPlaying}
                      onTogglePlay={() => setIsPlaying((previous) => !previous)}
                      onStep={(direction) =>
                        setTimelineStep((prev) => Math.min(4, Math.max(0, prev + direction)))
                      }
                      speed={speed}
                      onSpeedChange={setSpeed}
                      timeLabel={currentDateLabel}
                      layers={layers}
                      onToggleLayer={(key) =>
                        setLayers((previous) => ({ ...previous, [key]: !previous[key] }))
                      }
                      opacity={opacity}
                      onOpacityChange={setOpacity}
                      onResetView={() => {
                        setCameraPreset('3d');
                        setResetToken((previous) => previous + 1);
                      }}
                    />
                  ) : (
                    <RightSidebar
                      className="w-full"
                      readout={readout}
                      profile={selectedFloat?.profile ?? []}
                      floats={floats}
                      gliders={gliders}
                      selectedFloatId={selectedFloat?.id ?? null}
                      selectedGlider={selectedGlider}
                      onQuickSelectFloat={(f) => {
                        setSelectedFloat(f);
                        setSelectedGlider(null);
                        setMobileSheet('none');
                        setShowFloatModal(true);
                      }}
                      onQuickSelectGlider={(g) => {
                        setSelectedGlider(g);
                        setSelectedFloat(null);
                        setMobileSheet('none');
                        setShowGliderModal(true);
                      }}
                      variableLabel={activeVariableDef?.label ?? variable}
                      gridData={gridData}
                      onExportCsv={handleExportCsv}
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

      {/* Mobile Native iOS 26 Floating Liquid Glass Pill Dock (< md) */}
      <nav
        aria-label="Mobile Navigation"
        className="ios-glass fixed inset-x-3 bottom-2.5 z-40 flex h-[54px] items-center justify-around rounded-full px-2 md:hidden"
      >
        {[
          { id: 'explore' as AppTab, label: 'Explore', icon: LayoutDashboard },
          { id: 'compare' as AppTab, label: 'Compare', icon: GitCompareArrows },
          { id: 'catalog' as AppTab, label: 'Catalog', icon: BookOpen }
        ].map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => {
                setActiveTab(id);
                setMobileSheet('none');
              }}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 transition-all ${
                active
                  ? 'bg-ios-blue/20 text-ios-cyan shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon size={17} />
              <span className="text-[10px] font-semibold">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
