import type {
  ArgoFloat,
  AuthUser,
  BatchComparisonSummary,
  BoundingBox,
  ComparisonReadout,
  CurrentField,
  DataSchemasPayload,
  DatasetDefinition,
  GliderTrack,
  ModelSubset,
  VariableKind
} from '../types';
import { buildComparisonReadout, generateMockArgoFloats } from '../data/mockData';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export const MOCK_DATASET: DatasetDefinition = {
  id: 'mock',
  title: 'Synthetic Indian Ocean 3D Model',
  institution: 'DEEPSYNC',
  kind: 'grid',
  category: 'Development',
  summary: 'Multi-depth synthetic Indian Ocean thermocline, salinity, current, and chlorophyll model.',
  variables: [
    { name: 'temperature', label: 'Temperature', unit: '°C' },
    { name: 'salinity', label: 'Salinity', unit: 'PSU' },
    { name: 'currents', label: 'Currents', unit: 'm/s' },
    { name: 'chlorophyll', label: 'Chlorophyll', unit: 'mg/m³' }
  ],
  dimensions: [
    { name: 'depth', size: 40, range: '0, 2000' },
    { name: 'latitude', size: 22 },
    { name: 'longitude', size: 28 }
  ],
  default_variable: 'temperature',
  access_url: 'local://mock',
  metadata_path: ''
};

export interface SubsetParams {
  datasetId: string;
  variable: VariableKind;
  depthMin: number;
  depthMax: number;
  bbox: BoundingBox;
  timeISO: string;
  timeOffset?: number;
}

export async function fetchDatasets(): Promise<DatasetDefinition[]> {
  if (USE_MOCK) return [MOCK_DATASET];
  const res = await fetch(`${API_BASE_URL}/datasets`);
  if (!res.ok) throw new Error(`dataset catalog failed: ${res.status}`);
  const items: DatasetDefinition[] = await res.json();
  return [...items, MOCK_DATASET];
}

export async function fetchDataSchemas(): Promise<DataSchemasPayload> {
  const res = await fetch(`${API_BASE_URL}/datasets/schemas`);
  if (!res.ok) throw new Error(`schemas failed: ${res.status}`);
  return res.json();
}

export async function fetchModelSubset(params: SubsetParams): Promise<ModelSubset> {
  const res = await fetch(`${API_BASE_URL}/model/subset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dataset_id: USE_MOCK ? 'mock' : params.datasetId,
      variable: params.variable,
      depth_min: params.depthMin,
      depth_max: params.depthMax,
      bbox: params.bbox,
      time_iso: params.timeISO,
      time_offset: params.timeOffset ?? 0
    })
  });
  if (!res.ok) throw new Error(`model/subset failed: ${await errorDetail(res)}`);
  const item = await res.json();
  return {
    datasetId: item.dataset_id,
    datasetTitle: item.dataset_title,
    variable: item.variable,
    unit: item.unit,
    bbox: item.bbox,
    depth: item.depth,
    timeISO: item.time_iso,
    availableTimes: item.available_times ?? [],
    points: item.points,
    minValue: item.min_value,
    maxValue: item.max_value,
    meanValue: item.mean_value ?? 0,
    stdValue: item.std_value ?? 0,
    p05Value: item.p05_value ?? item.min_value,
    p95Value: item.p95_value ?? item.max_value,
    sourceUrl: item.source_url,
    cacheHit: item.cache_hit,
    tlsVerified: item.tls_verified,
    sourceMode: item.source_mode ?? (item.cache_hit ? 'cached' : 'live')
  };
}

export async function fetchCurrentField(params: {
  datasetId: string;
  depth: number;
  bbox: BoundingBox;
  timeOffset?: number;
}): Promise<CurrentField> {
  const res = await fetch(`${API_BASE_URL}/model/currents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dataset_id: params.datasetId,
      depth: params.depth,
      bbox: params.bbox,
      time_offset: params.timeOffset ?? 0
    })
  });
  if (!res.ok) throw new Error(`model/currents failed: ${await errorDetail(res)}`);
  const item = await res.json();
  return {
    datasetId: item.dataset_id,
    timeISO: item.time_iso,
    sourceMode: item.source_mode,
    vectors: item.vectors
  };
}

export async function fetchArgoFloats(
  variable: VariableKind,
  count = 10,
  bbox?: BoundingBox
): Promise<ArgoFloat[]> {
  if (USE_MOCK) return generateMockArgoFloats(count, variable);
  const query = new URLSearchParams({
    variable: canonicalVariable(variable),
    count: String(count),
    ...(bbox
      ? {
          north: String(bbox.north),
          south: String(bbox.south),
          east: String(bbox.east),
          west: String(bbox.west)
        }
      : {})
  });
  const res = await fetch(`${API_BASE_URL}/observations/argo?${query}`);
  if (!res.ok) throw new Error(`observations/argo failed: ${await errorDetail(res)}`);
  const payload = await res.json();
  return payload.map((item: any) => ({
    id: item.id,
    lat: item.lat,
    lon: item.lon,
    lastObservationISO: item.last_observation_iso,
    status: item.status,
    cycleNumber: item.cycle_number,
    profile: item.profile
  }));
}

export async function fetchGliderTracks(bbox: BoundingBox): Promise<GliderTrack[]> {
  const query = new URLSearchParams({
    north: String(bbox.north),
    south: String(bbox.south),
    east: String(bbox.east),
    west: String(bbox.west)
  });
  const res = await fetch(`${API_BASE_URL}/observations/gliders?${query}`);
  if (!res.ok) throw new Error(`observations/gliders failed: ${await errorDetail(res)}`);
  const payload = await res.json();
  return payload.map((track: any) => ({
    id: track.id,
    name: track.name,
    agency: track.agency,
    status: track.status,
    batteryPct: track.battery_pct,
    waypoints: track.waypoints.map((wp: any) => ({
      lat: wp.lat,
      lon: wp.lon,
      depth: wp.depth,
      timeISO: wp.time_iso,
      temperature: wp.temperature,
      salinity: wp.salinity,
      chlorophyll: wp.chlorophyll
    }))
  }));
}

export async function fetchComparison(params: {
  float: ArgoFloat;
  atDepth: number;
  variable: VariableKind;
  datasetId: string;
  bbox: BoundingBox;
  timeOffset?: number;
  activeFloatsInRegion: number;
}): Promise<ComparisonReadout> {
  if (USE_MOCK) {
    return buildComparisonReadout(params.float, params.atDepth, params.variable, params.activeFloatsInRegion);
  }
  const res = await fetch(`${API_BASE_URL}/analytics/compare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      float_id: params.float.id,
      at_depth: params.atDepth,
      variable: params.variable,
      dataset_id: params.datasetId,
      bbox: params.bbox,
      time_offset: params.timeOffset ?? 0
    })
  });
  if (!res.ok) throw new Error(`analytics/compare failed: ${await errorDetail(res)}`);
  const item = await res.json();
  return {
    floatId: item.float_id,
    atDepth: item.at_depth,
    modelValue: item.model_value,
    observedValue: item.observed_value,
    difference: item.difference,
    unit: item.unit,
    modelAgreementPct: item.model_agreement_pct,
    coverage: {
      thisAreaPct: item.coverage.this_area_pct,
      nearbyAreaPct: item.coverage.nearby_area_pct,
      noDataPct: item.coverage.no_data_pct
    },
    activeFloatsInRegion: item.active_floats_in_region,
    latestDataISO: item.latest_data_iso,
    rmse: item.rmse,
    correlation: item.correlation,
    matchedProfile: item.matched_profile
  };
}

export async function fetchBatchComparison(params: {
  datasetId: string;
  variable: string;
  atDepth: number;
  bbox: BoundingBox;
  timeOffset?: number;
}): Promise<BatchComparisonSummary> {
  const res = await fetch(`${API_BASE_URL}/analytics/batch-compare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dataset_id: params.datasetId,
      variable: params.variable,
      at_depth: params.atDepth,
      bbox: params.bbox,
      time_offset: params.timeOffset ?? 0
    })
  });
  if (!res.ok) throw new Error(`analytics/batch-compare failed: ${await errorDetail(res)}`);
  const item = await res.json();
  return {
    datasetId: item.dataset_id,
    variable: item.variable,
    unit: item.unit,
    atDepth: item.at_depth,
    meanBias: item.mean_bias,
    rmse: item.rmse,
    correlation: item.correlation,
    meanAgreementPct: item.mean_agreement_pct,
    comparisons: item.comparisons.map((c: any) => ({
      floatId: c.float_id,
      lat: c.lat,
      lon: c.lon,
      status: c.status,
      atDepth: c.at_depth,
      modelValue: c.model_value,
      observedValue: c.observed_value,
      difference: c.difference,
      agreementPct: c.agreement_pct
    }))
  };
}

export async function signInSession(params: {
  provider: 'google' | 'email';
  email: string;
  name?: string;
  organization?: string;
}): Promise<AuthUser> {
  const res = await fetch(`${API_BASE_URL}/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: params.provider,
      email: params.email,
      name: params.name,
      organization: params.organization
    })
  });
  if (!res.ok) throw new Error(`auth/session failed: ${await errorDetail(res)}`);
  return mapAuthUser(await res.json());
}

export async function registerAccount(params: {
  name: string;
  email: string;
  password: string;
  organization?: string;
}): Promise<AuthUser> {
  const res = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  if (!res.ok) throw new Error(await errorDetail(res));
  return mapAuthUser(await res.json());
}

export async function loginAccount(params: { email: string; password: string }): Promise<AuthUser> {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  if (!res.ok) throw new Error(await errorDetail(res));
  return mapAuthUser(await res.json());
}

function mapAuthUser(item: any): AuthUser {
  return {
    id: item.id,
    name: item.name,
    email: item.email,
    initials: item.initials,
    organization: item.organization ?? null,
    provider: item.provider,
    token: item.token,
    signedInAt: item.signed_in_at
  };
}

export function canonicalVariable(variable: string): 'temperature' | 'salinity' | 'currents' | 'chlorophyll' {
  const normalized = variable.toLowerCase();
  if (normalized.includes('sal')) return 'salinity';
  if (normalized.includes('chl')) return 'chlorophyll';
  if (normalized.includes('wind') || normalized.includes('geo_u') || normalized.includes('geo_v') || normalized.includes('current')) {
    return 'currents';
  }
  return 'temperature';
}

async function errorDetail(response: Response): Promise<string> {
  try {
    const payload = await response.json();
    return payload.detail ?? response.statusText;
  } catch {
    return response.statusText || String(response.status);
  }
}
