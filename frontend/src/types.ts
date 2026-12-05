// Shared domain types for OceanView 3D / DEEPSYNC

export type VariableKind = string;
export type AppTab = 'explore' | 'compare' | 'catalog';
export type ViewerTool = 'select' | 'pan' | 'measure';
export type CameraPreset = '3d' | 'top' | 'side';
export type ColorPaletteId = 'thermal' | 'viridis' | 'chlorophyll';
export type GraphicsQuality = 'eco' | 'balanced' | 'ultra';
export type StudyRegionId = 'northern-io' | 'arabian-sea' | 'bay-of-bengal' | 'equatorial-io' | 'custom';
export type MobileSheet = 'none' | 'controls' | 'inspector';

export interface BoundingBox {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface RegionLandmark {
  name: string;
  lat: number;
  lon: number;
  depthM?: number;
  kind: 'ridge' | 'trench' | 'canyon' | 'atoll' | 'delta' | 'upwelling' | 'arc';
}

export interface RegionPreset {
  id: StudyRegionId;
  shortName: string;
  label: string;
  subtitle: string;
  coordsLabel: string;
  bbox: BoundingBox;
}

export interface VariableDef {
  key: VariableKind;
  label: string;
  unit: string;
}

export interface DatasetDimension {
  name: string;
  size: number;
  range?: string;
}

export interface DatasetDefinition {
  id: string;
  title: string;
  institution: string;
  kind: 'grid' | 'point';
  category: string;
  summary?: string;
  time_coverage_start?: string | null;
  time_coverage_end?: string | null;
  variables: Array<{ name: string; label: string; unit: string }>;
  dimensions: DatasetDimension[];
  default_variable: string;
  access_url: string;
  metadata_path: string;
}

export interface GridPoint {
  lat: number;
  lon: number;
  depth: number;
  value: number;
}

export interface ModelSubset {
  datasetId: string;
  datasetTitle: string;
  variable: string;
  unit: string;
  bbox: BoundingBox;
  depth: number;
  timeISO: string | null;
  availableTimes: string[];
  points: GridPoint[];
  minValue: number;
  maxValue: number;
  meanValue: number;
  stdValue: number;
  p05Value: number;
  p95Value: number;
  sourceUrl: string;
  cacheHit: boolean;
  tlsVerified: boolean;
  sourceMode: 'live' | 'cached' | 'synthesized_fallback' | 'mock';
}

export interface CurrentVector {
  lat: number;
  lon: number;
  depth: number;
  u: number;
  v: number;
  speed: number;
}

export interface CurrentField {
  datasetId: string;
  timeISO: string | null;
  sourceMode: string;
  vectors: CurrentVector[];
}

export interface LayerToggles {
  showArgoObservations: boolean;
  showGliderTracks: boolean;
  showModelField: boolean;
  showCurrents: boolean;
  showLandmarks: boolean;
}

export interface DepthProfilePoint {
  depth: number;
  model: number;
  observation: number;
  salinity?: number | null;
}

export interface ArgoFloat {
  id: string;
  lat: number;
  lon: number;
  lastObservationISO: string;
  status: 'Active' | 'Inactive' | 'Delayed';
  cycleNumber?: number;
  profile: DepthProfilePoint[];
}

export interface GliderWaypoint {
  lat: number;
  lon: number;
  depth: number;
  timeISO: string;
  temperature: number;
  salinity: number;
  chlorophyll: number;
}

export interface GliderTrack {
  id: string;
  name: string;
  agency: string;
  status: string;
  batteryPct: number;
  waypoints: GliderWaypoint[];
}

export interface ComparisonReadout {
  floatId: string;
  atDepth: number;
  modelValue: number;
  observedValue: number;
  difference: number;
  unit: string;
  modelAgreementPct: number;
  coverage: {
    thisAreaPct: number;
    nearbyAreaPct: number;
    noDataPct: number;
  };
  activeFloatsInRegion: number;
  latestDataISO: string;
  rmse?: number;
  correlation?: number;
  matchedProfile?: DepthProfilePoint[];
}

export interface BatchFloatComparison {
  floatId: string;
  lat: number;
  lon: number;
  status: string;
  atDepth: number;
  modelValue: number;
  observedValue: number;
  difference: number;
  agreementPct: number;
}

export interface BatchComparisonSummary {
  datasetId: string;
  variable: string;
  unit: string;
  atDepth: number;
  meanBias: number;
  rmse: number;
  correlation: number;
  meanAgreementPct: number;
  comparisons: BatchFloatComparison[];
}

export interface NotificationItem {
  id: string;
  timestamp: string;
  title: string;
  detail: string;
  level: 'info' | 'success' | 'warning';
}

export interface DataSchemasPayload {
  netcdf_metadata: Record<string, unknown>;
  postgis_sql: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  initials: string;
  organization?: string | null;
  provider: 'google' | 'email';
  token: string;
  signedInAt: string;
}
