import type {
  ArgoFloat,
  ComparisonReadout,
  DepthProfilePoint,
  RegionPreset,
  VariableDef,
  VariableKind
} from '../types';

export const REGION_PRESETS: RegionPreset[] = [
  {
    id: 'northern-io',
    shortName: 'Northern IO',
    label: 'Northern Indian Ocean (4°N–22°N, 60°E–92°E)',
    subtitle: 'Chagos–Laccadive & Peninsula',
    coordsLabel: '4°–22°N · 60°–92°E',
    bbox: { north: 22, south: 4, east: 92, west: 60 }
  },
  {
    id: 'arabian-sea',
    shortName: 'Arabian Sea',
    label: 'Arabian Sea Upwelling (6°N–24°N, 55°E–77°E)',
    subtitle: 'Murray Ridge & Oman Shelf',
    coordsLabel: '6°–24°N · 55°–77°E',
    bbox: { north: 24, south: 6, east: 77, west: 55 }
  },
  {
    id: 'bay-of-bengal',
    shortName: 'Bay of Bengal',
    label: 'Bay of Bengal Basin (5°N–22°N, 78°E–95°E)',
    subtitle: 'Bengal Fan & Andaman Arc',
    coordsLabel: '5°–22°N · 78°–95°E',
    bbox: { north: 22, south: 5, east: 95, west: 78 }
  },
  {
    id: 'equatorial-io',
    shortName: 'Equatorial IO',
    label: 'Equatorial Indian Ocean (6°S–8°N, 55°E–94°E)',
    subtitle: 'Maldives Atolls & Carlsberg',
    coordsLabel: '6°S–8°N · 55°–94°E',
    bbox: { north: 8, south: -6, east: 94, west: 55 }
  }
];

export const VARIABLES: VariableDef[] = [
  { key: 'temperature', label: 'Temperature (°C)', unit: '°C' },
  { key: 'salinity', label: 'Salinity (PSU)', unit: 'PSU' },
  { key: 'currents', label: 'Currents (m/s)', unit: 'm/s' },
  { key: 'chlorophyll', label: 'Chlorophyll (mg/m³)', unit: 'mg/m³' }
];

function seededRandom(seed: number) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

export function generateDepthProfile(
  variable: VariableKind,
  seed: number,
  depthMax = 2000,
  steps = 12
): DepthProfilePoint[] {
  const rand = seededRandom(seed);
  const points: DepthProfilePoint[] = [];

  const surfaceByVar: Record<string, number> = {
    temperature: 27.5,
    salinity: 35.2,
    currents: 0.85,
    chlorophyll: 0.42
  };
  const deepByVar: Record<string, number> = {
    temperature: 4.0,
    salinity: 34.6,
    currents: 0.05,
    chlorophyll: 0.02
  };

  const surface = surfaceByVar[variable] ?? surfaceByVar.temperature;
  const deep = deepByVar[variable] ?? deepByVar.temperature;

  for (let i = 0; i <= steps; i++) {
    const depth = Math.round((depthMax / steps) * i);
    const t = depth / depthMax;
    const baseline = deep + (surface - deep) * Math.exp(-t * 3.2);
    const noise = (rand() - 0.5) * (variable === 'currents' ? 0.05 : 0.3);
    const observation = Number((baseline + noise).toFixed(2));
    const bias = (rand() - 0.5) * (variable === 'currents' ? 0.08 : 0.6);
    const model = Number((observation - bias).toFixed(2));
    points.push({ depth, model, observation });
  }

  return points;
}

export function generateMockArgoFloats(count: number, variable: VariableKind): ArgoFloat[] {
  const bbox = { north: 22, south: 4, east: 92, west: 60 };
  const floats: ArgoFloat[] = [];

  for (let i = 0; i < count; i++) {
    const rand = seededRandom(1000 + i * 37);
    const lat = Number((bbox.south + rand() * (bbox.north - bbox.south)).toFixed(2));
    const lon = Number((bbox.west + rand() * (bbox.east - bbox.west)).toFixed(2));
    const id = String(2901000 + Math.floor(rand() * 9999));
    floats.push({
      id,
      lat,
      lon,
      lastObservationISO: '2026-08-26T09:30:00Z',
      status: rand() > 0.15 ? 'Active' : 'Delayed',
      profile: generateDepthProfile(variable, 5000 + i * 91)
    });
  }
  return floats;
}

export function buildComparisonReadout(
  float: ArgoFloat,
  atDepth: number,
  variable: VariableKind,
  activeFloatsInRegion: number
): ComparisonReadout {
  const unit = VARIABLES.find((v) => v.key === variable)?.unit ?? '';
  const nearest = float.profile.reduce((prev, curr) =>
    Math.abs(curr.depth - atDepth) < Math.abs(prev.depth - atDepth) ? curr : prev
  );
  const difference = Number((nearest.observation - nearest.model).toFixed(2));

  return {
    floatId: float.id,
    atDepth: nearest.depth,
    modelValue: nearest.model,
    observedValue: nearest.observation,
    difference,
    unit,
    modelAgreementPct: Math.max(60, Math.round(100 - Math.abs(difference) * 12)),
    coverage: { thisAreaPct: 72, nearbyAreaPct: 18, noDataPct: 10 },
    activeFloatsInRegion,
    latestDataISO: '2026-08-26T09:30:00Z'
  };
}
