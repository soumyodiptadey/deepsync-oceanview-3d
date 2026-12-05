// High-resolution Indian Ocean geographic polygons, island arcs, coral atolls,
// submarine trenches/ridges/canyons, and regional biome profiles.
import type { BoundingBox, RegionLandmark, StudyRegionId } from '../types';

export type LandBiome = 'tropical' | 'arid' | 'delta' | 'volcanic' | 'coral';

export interface CoastPolyline {
  name: string;
  closed: boolean;
  biome: LandBiome;
  peakElev: number;
  coords: Array<[number, number]>; // [lat, lon]
}

interface IndexedPolygon extends CoastPolyline {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export const INDIAN_OCEAN_COASTLINES: CoastPolyline[] = [
  {
    name: 'India & Northern Rim',
    closed: true,
    biome: 'tropical',
    peakElev: 0.44,
    coords: [
      [28.5, 56.0],
      [25.6, 57.6],
      [25.3, 60.6],
      [25.1, 62.3],
      [25.2, 64.6],
      [24.9, 66.9],
      [23.9, 67.5],
      [22.9, 68.7],
      [22.85, 70.1],
      [22.35, 69.05],
      [21.65, 69.6],
      [20.72, 70.95],
      [21.75, 72.18],
      [21.15, 72.65],
      [19.1, 72.82],
      [17.5, 73.12],
      [15.42, 73.78],
      [13.85, 74.6],
      [12.75, 74.84],
      [11.25, 75.76],
      [9.95, 76.24],
      [8.52, 76.92],
      [8.08, 77.55],
      [8.82, 78.18],
      [9.28, 79.18],
      [10.28, 79.86],
      [11.75, 79.79],
      [13.08, 80.29],
      [14.75, 80.12],
      [15.85, 80.92],
      [16.65, 82.32],
      [17.7, 83.32],
      [19.25, 84.9],
      [19.8, 85.85],
      [20.72, 87.02],
      [21.58, 87.75],
      [21.65, 88.65],
      [21.72, 89.55],
      [22.25, 90.65],
      [21.35, 91.98],
      [19.8, 93.15],
      [18.1, 94.3],
      [16.05, 94.28],
      [16.48, 96.35],
      [15.4, 97.72],
      [16.0, 100.5],
      [28.5, 100.5]
    ]
  },
  {
    name: 'Arabian Peninsula & Horn of Africa',
    closed: true,
    biome: 'arid',
    peakElev: 0.46,
    coords: [
      [28.5, 44.0],
      [26.35, 56.45],
      [25.1, 56.38],
      [23.62, 58.58],
      [22.55, 59.82],
      [21.2, 59.05],
      [20.38, 58.15],
      [19.65, 57.72],
      [18.15, 56.55],
      [17.02, 54.12],
      [16.65, 53.05],
      [15.1, 50.85],
      [14.52, 49.15],
      [13.45, 46.75],
      [12.78, 45.02],
      [11.92, 51.28],
      [10.25, 50.92],
      [8.55, 50.25],
      [6.45, 49.15],
      [4.55, 47.95],
      [1.95, 45.25],
      [-1.5, 41.6],
      [-7.5, 39.5],
      [-7.5, 36.0],
      [28.5, 36.0]
    ]
  },
  {
    name: 'Masirah Island',
    closed: true,
    biome: 'arid',
    peakElev: 0.14,
    coords: [
      [20.68, 58.95],
      [20.42, 58.96],
      [20.16, 58.68],
      [20.32, 58.62],
      [20.62, 58.82]
    ]
  },
  {
    name: 'Socotra Archipelago',
    closed: true,
    biome: 'arid',
    peakElev: 0.22,
    coords: [
      [12.69, 54.05],
      [12.52, 54.52],
      [12.32, 54.15],
      [12.42, 53.35],
      [12.66, 53.45]
    ]
  },
  {
    name: 'Sri Lanka',
    closed: true,
    biome: 'tropical',
    peakElev: 0.34,
    coords: [
      [9.83, 80.12],
      [9.28, 80.82],
      [8.58, 81.24],
      [7.72, 81.72],
      [6.82, 81.84],
      [6.18, 81.28],
      [5.94, 80.59],
      [6.04, 80.18],
      [6.93, 79.84],
      [7.95, 79.74],
      [8.98, 79.88],
      [9.58, 79.96]
    ]
  },
  // Andaman & Nicobar Volcanic Island Arc (Closed island polygons)
  {
    name: 'North & Middle Andaman',
    closed: true,
    biome: 'volcanic',
    peakElev: 0.22,
    coords: [
      [13.62, 92.98],
      [13.15, 93.04],
      [12.45, 92.96],
      [12.38, 92.72],
      [12.95, 92.74],
      [13.48, 92.84]
    ]
  },
  {
    name: 'South Andaman',
    closed: true,
    biome: 'volcanic',
    peakElev: 0.2,
    coords: [
      [12.32, 92.78],
      [11.88, 92.78],
      [11.52, 92.68],
      [11.56, 92.52],
      [12.05, 92.58]
    ]
  },
  {
    name: 'Little Andaman',
    closed: true,
    biome: 'volcanic',
    peakElev: 0.14,
    coords: [
      [10.9, 92.54],
      [10.53, 92.59],
      [10.52, 92.36],
      [10.86, 92.38]
    ]
  },
  {
    name: 'Barren Volcanic Isle',
    closed: true,
    biome: 'volcanic',
    peakElev: 0.24,
    coords: [
      [12.33, 93.86],
      [12.26, 93.92],
      [12.22, 93.85],
      [12.28, 93.79]
    ]
  },
  {
    name: 'Car Nicobar & Nancowry',
    closed: true,
    biome: 'volcanic',
    peakElev: 0.14,
    coords: [
      [9.28, 92.8],
      [9.09, 92.85],
      [9.07, 92.7],
      [9.24, 92.71]
    ]
  },
  {
    name: 'Great Nicobar',
    closed: true,
    biome: 'volcanic',
    peakElev: 0.18,
    coords: [
      [7.28, 93.76],
      [6.78, 93.88],
      [6.79, 93.64],
      [7.21, 93.64]
    ]
  },
  // Lakshadweep Coral Reef Atolls
  {
    name: 'Lakshadweep Kavaratti Reef',
    closed: true,
    biome: 'coral',
    peakElev: 0.06,
    coords: [
      [11.24, 72.76],
      [11.02, 72.82],
      [10.88, 72.62],
      [11.12, 72.56]
    ]
  },
  {
    name: 'Minicoy Atoll',
    closed: true,
    biome: 'coral',
    peakElev: 0.055,
    coords: [
      [8.38, 73.12],
      [8.21, 73.14],
      [8.19, 72.95],
      [8.34, 72.94]
    ]
  },
  // Maldives Coral Atoll Chain
  {
    name: 'Haa Alif Atoll',
    closed: true,
    biome: 'coral',
    peakElev: 0.055,
    coords: [
      [7.04, 72.98],
      [6.82, 73.1],
      [6.78, 72.86],
      [6.98, 72.82]
    ]
  },
  {
    name: 'Baa & Raa Atoll',
    closed: true,
    biome: 'coral',
    peakElev: 0.055,
    coords: [
      [5.35, 73.08],
      [5.05, 73.14],
      [5.02, 72.88],
      [5.28, 72.86]
    ]
  },
  {
    name: 'Kaafu Male Atoll',
    closed: true,
    biome: 'coral',
    peakElev: 0.06,
    coords: [
      [4.36, 73.54],
      [4.06, 73.62],
      [4.04, 73.38],
      [4.32, 73.36]
    ]
  },
  {
    name: 'Ari Atoll',
    closed: true,
    biome: 'coral',
    peakElev: 0.055,
    coords: [
      [4.02, 72.92],
      [3.68, 72.96],
      [3.66, 72.72],
      [3.98, 72.72]
    ]
  },
  {
    name: 'Huvadhu Atoll',
    closed: true,
    biome: 'coral',
    peakElev: 0.06,
    coords: [
      [0.72, 73.32],
      [0.36, 73.44],
      [0.32, 73.08],
      [0.68, 73.06]
    ]
  },
  {
    name: 'Addu Atoll',
    closed: true,
    biome: 'coral',
    peakElev: 0.055,
    coords: [
      [-0.52, 73.22],
      [-0.76, 73.26],
      [-0.78, 73.02],
      [-0.56, 73.02]
    ]
  },
  {
    name: 'Great Chagos Bank',
    closed: true,
    biome: 'coral',
    peakElev: 0.055,
    coords: [
      [-5.18, 72.05],
      [-5.62, 72.32],
      [-5.82, 71.75],
      [-5.38, 71.48]
    ]
  },
  // Sunda / North Sumatra Tip (visible at Equatorial IO eastern rim)
  {
    name: 'North Sumatra Rim',
    closed: true,
    biome: 'tropical',
    peakElev: 0.28,
    coords: [
      [5.55, 95.3],
      [5.4, 96.5],
      [3.2, 96.5],
      [3.9, 95.35],
      [4.95, 94.95]
    ]
  }
];

const INDEXED_POLYGONS: IndexedPolygon[] = INDIAN_OCEAN_COASTLINES.map((poly) => {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const [lat, lon] of poly.coords) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
  }
  return { ...poly, minLat, maxLat, minLon, maxLon };
});

// Region-specific geological & oceanographic landmarks shown in 3D when toggled
export const REGION_LANDMARKS: Record<StudyRegionId, RegionLandmark[]> = {
  'northern-io': [
    { name: 'Western Ghats Ridge', lat: 14.2, lon: 74.8, kind: 'arc' },
    { name: 'Chagos–Laccadive Ridge', lat: 10.2, lon: 73.0, depthM: 920, kind: 'ridge' },
    { name: 'Carlsberg Rift Valley', lat: 6.4, lon: 65.2, depthM: 1480, kind: 'ridge' },
    { name: 'Bengal Deep-Sea Fan', lat: 14.5, lon: 86.2, depthM: 1520, kind: 'delta' },
    { name: 'Ninety East Ridge', lat: 9.8, lon: 90.0, depthM: 1210, kind: 'ridge' },
    { name: "Adam's Bridge Shoal", lat: 9.1, lon: 79.5, depthM: 18, kind: 'atoll' }
  ],
  'arabian-sea': [
    { name: 'Ras al-Hadd Upwelling', lat: 21.8, lon: 60.4, depthM: 180, kind: 'upwelling' },
    { name: 'Murray Ridge', lat: 22.1, lon: 62.6, depthM: 760, kind: 'ridge' },
    { name: 'Owen Fracture Zone', lat: 15.8, lon: 59.2, depthM: 1920, kind: 'trench' },
    { name: 'Bombay High Shelf', lat: 19.3, lon: 71.2, depthM: 75, kind: 'atoll' },
    { name: 'Carlsberg Ridge', lat: 8.6, lon: 64.4, depthM: 1420, kind: 'ridge' },
    { name: 'Lakshadweep Lagoons', lat: 10.9, lon: 72.7, depthM: 25, kind: 'atoll' }
  ],
  'bay-of-bengal': [
    { name: 'Swatch of No Ground', lat: 20.9, lon: 89.3, depthM: 1180, kind: 'canyon' },
    { name: 'Sundarbans Delta Plume', lat: 21.5, lon: 89.8, depthM: 22, kind: 'delta' },
    { name: 'Trincomalee Canyon', lat: 8.6, lon: 81.5, depthM: 1450, kind: 'canyon' },
    { name: 'Ninety East Ridge', lat: 12.2, lon: 90.1, depthM: 1240, kind: 'ridge' },
    { name: 'Andaman Volcanic Arc', lat: 12.3, lon: 93.4, depthM: 420, kind: 'arc' },
    { name: 'Andaman Trench', lat: 11.4, lon: 92.1, depthM: 1960, kind: 'trench' }
  ],
  'equatorial-io': [
    { name: 'Carlsberg Axial Ridge', lat: 3.4, lon: 65.8, depthM: 1360, kind: 'ridge' },
    { name: 'Maldives Atoll Chain', lat: 3.9, lon: 73.1, depthM: 32, kind: 'atoll' },
    { name: 'Great Chagos Bank', lat: -5.3, lon: 71.9, depthM: 24, kind: 'atoll' },
    { name: 'Ceylon Abyssal Plain', lat: 2.5, lon: 81.5, depthM: 1920, kind: 'trench' },
    { name: 'Ninety East Ridge', lat: 1.4, lon: 90.0, depthM: 1190, kind: 'ridge' },
    { name: 'Sunda Outer Trench', lat: 4.6, lon: 93.7, depthM: 1970, kind: 'trench' }
  ],
  custom: [
    { name: 'Chagos–Laccadive Ridge', lat: 9.0, lon: 73.1, depthM: 920, kind: 'ridge' },
    { name: 'Carlsberg Ridge', lat: 6.5, lon: 65.5, depthM: 1440, kind: 'ridge' },
    { name: 'Ninety East Ridge', lat: 10.0, lon: 90.0, depthM: 1220, kind: 'ridge' }
  ]
};

export interface RegionOpticalProfile {
  deepWater: [number, number, number];
  midWater: [number, number, number];
  shallowWater: [number, number, number];
  sssColor: [number, number, number];
  waveAmplitude: number;
  clarity: number;
}

export const REGION_OPTICS: Record<StudyRegionId, RegionOpticalProfile> = {
  'northern-io': {
    deepWater: [0.022, 0.16, 0.35],
    midWater: [0.04, 0.31, 0.54],
    shallowWater: [0.08, 0.59, 0.69],
    sssColor: [0.07, 0.72, 0.78],
    waveAmplitude: 1.0,
    clarity: 1.0
  },
  'arabian-sea': {
    deepWater: [0.02, 0.17, 0.33],
    midWater: [0.045, 0.36, 0.52],
    shallowWater: [0.09, 0.62, 0.64], // richer upwelling emerald-turquoise
    sssColor: [0.08, 0.78, 0.72],
    waveAmplitude: 1.18, // stronger SW monsoon swell
    clarity: 0.94
  },
  'bay-of-bengal': {
    deepWater: [0.024, 0.17, 0.34],
    midWater: [0.04, 0.35, 0.5],
    shallowWater: [0.1, 0.57, 0.58], // riverine estuarine jade-turquoise shelf
    sssColor: [0.1, 0.74, 0.68],
    waveAmplitude: 0.95,
    clarity: 0.9
  },
  'equatorial-io': {
    deepWater: [0.018, 0.14, 0.38], // deep clear cobalt equatorial abyss
    midWater: [0.035, 0.29, 0.58],
    shallowWater: [0.06, 0.68, 0.78], // luminous coral atoll aqua lagoons
    sssColor: [0.06, 0.76, 0.86],
    waveAmplitude: 1.05,
    clarity: 1.12
  },
  custom: {
    deepWater: [0.022, 0.16, 0.35],
    midWater: [0.04, 0.31, 0.54],
    shallowWater: [0.08, 0.59, 0.69],
    sssColor: [0.07, 0.72, 0.78],
    waveAmplitude: 1.0,
    clarity: 1.0
  }
};

export function inferStudyRegionId(bbox: BoundingBox): StudyRegionId {
  const presets: Array<[StudyRegionId, BoundingBox]> = [
    ['northern-io', { north: 22, south: 4, east: 92, west: 60 }],
    ['arabian-sea', { north: 24, south: 6, east: 77, west: 55 }],
    ['bay-of-bengal', { north: 22, south: 5, east: 95, west: 78 }],
    ['equatorial-io', { north: 8, south: -6, east: 94, west: 55 }]
  ];
  for (const [id, p] of presets) {
    if (
      Math.abs(bbox.north - p.north) < 0.2 &&
      Math.abs(bbox.south - p.south) < 0.2 &&
      Math.abs(bbox.east - p.east) < 0.2 &&
      Math.abs(bbox.west - p.west) < 0.2
    ) {
      return id;
    }
  }
  const midLat = (bbox.north + bbox.south) * 0.5;
  const midLon = (bbox.east + bbox.west) * 0.5;
  if (midLat < 4.5) return 'equatorial-io';
  if (midLon < 75.5) return 'arabian-sea';
  if (midLon > 81.5) return 'bay-of-bengal';
  return 'northern-io';
}

function pointInRing(lat: number, lon: number, ring: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i];
    const [yj, xj] = ring[j];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToPolygonBoundaryDeg(lat: number, lon: number, coords: Array<[number, number]>): number {
  let minD2 = Infinity;
  const n = coords.length;
  for (let i = 0; i < n; i++) {
    const [lat1, lon1] = coords[i];
    const [lat2, lon2] = coords[(i + 1) % n];
    const dx = lon2 - lon1;
    const dy = lat2 - lat1;
    const len2 = dx * dx + dy * dy + 1e-9;
    const t = Math.max(0, Math.min(1, ((lon - lon1) * dx + (lat - lat1) * dy) / len2));
    const px = lon1 + t * dx;
    const py = lat1 + t * dy;
    const d2 = (lon - px) ** 2 + (lat - py) ** 2;
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

export interface SampledGeoPoint {
  isLand: boolean;
  biome: LandBiome;
  landElev: number;
  depthM: number;
  coastDistDeg: number;
  reefGlow: number;
  sedimentPlume: number;
}

export interface RegionSampler {
  regionId: StudyRegionId;
  activePolygons: IndexedPolygon[];
  sample: (lat: number, lon: number) => SampledGeoPoint;
}

/**
 * Builds a fast spatially-filtered sampler for the active bounding box & region.
 * Uses polygon AABB early-outs so 10k-vertex terrain generation takes only a few milliseconds
 * even on mid-end CPUs.
 */
export function createRegionSampler(bbox: BoundingBox, explicitRegionId?: StudyRegionId): RegionSampler {
  const regionId = explicitRegionId && explicitRegionId !== 'custom' ? explicitRegionId : inferStudyRegionId(bbox);
  const padLat = 3.2;
  const padLon = 3.2;
  const activePolygons = INDEXED_POLYGONS.filter(
    (p) =>
      p.maxLat >= bbox.south - padLat &&
      p.minLat <= bbox.north + padLat &&
      p.maxLon >= bbox.west - padLon &&
      p.minLon <= bbox.east + padLon
  );

  const sample = (lat: number, lon: number): SampledGeoPoint => {
    let hitPoly: IndexedPolygon | null = null;
    let minCoastD = 12.0;

    for (let pIdx = 0; pIdx < activePolygons.length; pIdx++) {
      const poly = activePolygons[pIdx];
      // Fast AABB distance lower bound check before touching vertices
      const dLatBox = lat < poly.minLat ? poly.minLat - lat : lat > poly.maxLat ? lat - poly.maxLat : 0;
      const dLonBox = lon < poly.minLon ? poly.minLon - lon : lon > poly.maxLon ? lon - poly.maxLon : 0;
      const boxDist = Math.sqrt(dLatBox * dLatBox + dLonBox * dLonBox);

      if (boxDist === 0 && poly.closed && !hitPoly && pointInRing(lat, lon, poly.coords)) {
        hitPoly = poly;
      }
      if (boxDist < minCoastD) {
        const d = distToPolygonBoundaryDeg(lat, lon, poly.coords);
        if (d < minCoastD) minCoastD = d;
      }
    }

    // Subtle organic fractal shoreline perturbation for coastal micro-realism
    const fbm =
      0.55 * Math.sin(lon * 1.9 + lat * 1.3) * Math.cos(lat * 2.1 - lon * 1.1) +
      0.3 * Math.sin(lon * 4.1 - lat * 3.6) +
      0.15 * Math.cos(lon * 7.8 + lat * 6.9);

    if (hitPoly) {
      let biome: LandBiome = hitPoly.biome;
      if (hitPoly.name === 'India & Northern Rim') {
        if (lon < 71.2 && lat > 20.5) biome = 'arid';
        else if (lon > 86.0 && lat > 20.2) biome = 'delta';
      }

      const inlandScale = hitPoly.name.includes('Atoll') || hitPoly.name.includes('Chagos') ? 0.18 : 2.1;
      const inland = Math.min(1.0, minCoastD / inlandScale);
      let elev = 0.014 + inland * (hitPoly.peakElev * 0.45 + Math.max(0, 0.5 + 0.45 * fbm) * hitPoly.peakElev * 0.65);

      // Western Ghats escarpment (Arabian Sea & Northern IO)
      if (lon >= 72.5 && lon <= 77.6 && lat >= 8.3 && lat <= 20.5) {
        const ghatAxis = 76.4 - (lat - 8.3) * 0.27;
        elev += Math.exp(-Math.pow((lon - ghatAxis) / 0.72, 2)) * 0.19;
      }
      // Eastern Ghats & Sri Lanka Central Highlands
      if (hitPoly.name === 'Sri Lanka') {
        const centralPeak = Math.exp(-((lat - 7.15) ** 2 / 0.35 + (lon - 80.7) ** 2 / 0.25));
        elev += centralPeak * 0.16;
      }
      // Dhofar / Al-Hajar Coastal Mountains (Arabian Peninsula)
      if (hitPoly.name === 'Arabian Peninsula & Horn of Africa') {
        const hajar = Math.exp(-((lat - 23.1) ** 2 / 1.1 + (lon - 57.3) ** 2 / 2.2));
        const dhofar = Math.exp(-((lat - 17.3) ** 2 / 0.9 + (lon - 54.0) ** 2 / 2.4));
        elev += (hajar + dhofar) * 0.18;
      }
      // Andaman Saddle Peak & Barren Volcano
      if (hitPoly.biome === 'volcanic') {
        elev += Math.max(0, 0.05 + 0.04 * fbm);
      }

      return {
        isLand: true,
        biome,
        landElev: Math.min(0.48, elev),
        depthM: 0,
        coastDistDeg: minCoastD,
        reefGlow: 0,
        sedimentPlume: 0
      };
    }

    // -----------------------------------------------------------------------
    // Offshore Bathymetry: Continental Shelf + Region-Specific Seafloor Relief
    // -----------------------------------------------------------------------
    // Wider continental shelf off Mumbai/Gujarat (Bombay High) & Sundarbans Delta
    let shelfWidth = 1.25;
    if (lon >= 68 && lon <= 73.2 && lat >= 16.5 && lat <= 22.8) shelfWidth = 1.95; // Bombay High carbonate shelf
    if (lon >= 86.5 && lon <= 93.2 && lat >= 19.2 && lat <= 22.4) shelfWidth = 1.85; // Bengal Delta shelf

    const shelfFactor = 1.0 - Math.exp(-Math.pow(minCoastD / shelfWidth, 1.8));
    let depth = 16 + shelfFactor * 1810;
    let reefGlow = Math.max(0, 1.0 - minCoastD / 0.55) * 0.35;
    let sedimentPlume = 0;

    // 1) Chagos-Laccadive Ridge & Coral Atoll Platforms (~72.4E - 73.8E, 6S - 14N)
    const laccadiveAxis = 73.0 + Math.sin(lat * 0.25) * 0.35;
    const chagosLacc =
      Math.exp(-Math.pow((lon - laccadiveAxis) / 1.05, 2)) *
      (lat <= 14.5 ? (lat < 8 ? 1.05 : Math.max(0.2, 1 - (lat - 8) / 7)) : 0.15);
    depth -= chagosLacc * 760;

    // Maldives / Lakshadweep / Chagos submerged coral lagoon rings glow turquoise
    const atollNodes: Array<[number, number, number]> = [
      [11.1, 72.7, 0.55],
      [10.55, 72.62, 0.45],
      [8.3, 73.04, 0.48],
      [6.9, 73.0, 0.52],
      [5.2, 72.98, 0.55],
      [4.18, 73.45, 0.58],
      [3.82, 72.82, 0.54],
      [1.92, 73.4, 0.5],
      [0.52, 73.25, 0.62],
      [-0.64, 73.14, 0.48],
      [-5.52, 71.88, 0.85]
    ];
    for (let k = 0; k < atollNodes.length; k++) {
      const [aLat, aLon, r] = atollNodes[k];
      const dist2 = (lat - aLat) ** 2 + (lon - aLon) ** 2;
      if (dist2 < 1.5) {
        const bank = Math.exp(-dist2 / (r * r));
        depth -= bank * 980;
        reefGlow = Math.max(reefGlow, bank * 0.95);
      }
    }

    // Adam's Bridge (Rama's Bridge) & Palk Strait shallow turquoise shoal (8.8N-9.9N, 79.1E-80.1E)
    const palkBank = Math.exp(-((lat - 9.25) ** 2 / 0.45 + (lon - 79.6) ** 2 / 0.45));
    depth -= palkBank * 620;
    reefGlow = Math.max(reefGlow, palkBank * 0.9);

    // 2) Carlsberg / Central Indian Ridge (NW-SE spreading ridge 61E-69E, 6S-12N)
    const carlsbergLon = 64.2 + (8.0 - lat) * 0.34;
    const carlsbergDist = (lon - carlsbergLon) / 1.45;
    const carlsbergMask = lat <= 12.5 ? Math.max(0, 1 - Math.max(0, lat - 9.5) / 3.5) : 0;
    const carlsbergRidge = Math.exp(-carlsbergDist * carlsbergDist) * carlsbergMask;
    // Median rift valley notch right along the ridge crest!
    const riftNotch = Math.exp(-Math.pow((lon - carlsbergLon) / 0.24, 2)) * carlsbergMask;
    depth -= carlsbergRidge * 620;
    depth += riftNotch * 210;

    // 3) Arabian Sea: Murray Ridge (~21.8N, 62.4E) & Owen Fracture Zone (~14N-21N, 58E-60.8E)
    if (lon < 77 && lat > 6) {
      const murrayAxis = 61.8 + (22.5 - lat) * 0.42;
      const murray =
        Math.exp(-Math.pow((lon - murrayAxis) / 0.85, 2)) *
        Math.exp(-Math.pow((lat - 21.6) / 2.6, 2));
      depth -= murray * 680;

      const owenAxis = 59.0 + (lat - 14.0) * 0.18;
      const owenTrench =
        Math.exp(-Math.pow((lon - owenAxis) / 0.45, 2)) *
        Math.exp(-Math.pow((lat - 16.5) / 5.2, 2));
      depth += owenTrench * 320;

      // Coastal Upwelling nutrient band off Oman & Southwest India
      if (minCoastD < 1.75 && (lon < 62.5 || (lon > 73 && lat < 15))) {
        sedimentPlume = Math.max(sedimentPlume, (1 - minCoastD / 1.75) * 0.55);
      }
    }

    // 4) Bay of Bengal: Ninety East Ridge, Swatch of No Ground Canyon, Bengal Fan, Andaman Trench
    if (lon >= 77.5) {
      // Ninety East Ridge (~89.8E, guyot/seamount chain)
      const ninetyMask = lat < 17.5 ? 1.0 : Math.max(0, 1 - (lat - 17.5) / 3.0);
      const ninetyEast = Math.exp(-Math.pow((lon - 90.0) / 0.95, 2)) * ninetyMask;
      const guyotPeaks = 0.72 + 0.28 * Math.sin(lat * 2.3);
      depth -= ninetyEast * 640 * guyotPeaks;

      // Swatch of No Ground Submarine Canyon (~20.2N-21.7N, 89.2E)
      const canyonLon = 89.45 - (21.6 - lat) * 0.28;
      const swatch =
        Math.exp(-Math.pow((lon - canyonLon) / 0.34, 2)) *
        Math.exp(-Math.pow((lat - 20.85) / 1.15, 2));
      depth += swatch * 820;

      // Trincomalee Submarine Canyon off NE Sri Lanka (8.55N, 81.4E)
      const trinco = Math.exp(-((lat - 8.6) ** 2 / 0.28 + (lon - 81.5) ** 2 / 0.38));
      depth += trinco * 680;

      // Bengal Fan sediment apron + braided submarine channels
      if (lat > 7 && lon > 80.5 && lon < 91) {
        const fanSlope = Math.max(0, Math.min(1, (lat - 9) / 11));
        const channels = Math.sin(lon * 2.8 + lat * 0.4) * 55;
        depth -= fanSlope * 240 - channels * fanSlope;
      }

      // Ganga-Brahmaputra & Irrawaddy river sediment plume tint
      if (lat > 17.8 && minCoastD < 2.2) {
        sedimentPlume = Math.max(sedimentPlume, (1 - minCoastD / 2.2) * 0.78);
      }

      // Andaman & Sunda Subduction Trench (west of Andaman-Nicobar & Sumatra rim)
      const trenchLon = lat > 6 ? 92.05 + (13 - lat) * 0.14 : 93.45 + (6 - lat) * 0.32;
      const trench =
        Math.exp(-Math.pow((lon - trenchLon) / 0.58, 2)) *
        (lat < 14.5 ? 1.0 : 0.25);
      depth += trench * 480;
    }

    // Subtle regional abyssal seamounts & abyssal fracture ridges
    const ridgeNoise =
      (95 * Math.sin(lon * 0.65 + lat * 0.42) * Math.cos(lat * 0.72 - lon * 0.32) +
        52 * Math.sin(lon * 1.45 - lat * 1.25)) *
      shelfFactor;
    depth += ridgeNoise;

    const clampedDepth = Math.max(14, Math.min(1980, depth));
    if (clampedDepth < 85) {
      reefGlow = Math.max(reefGlow, (1 - clampedDepth / 85) * 0.7);
    }

    return {
      isLand: false,
      biome: 'tropical',
      landElev: 0,
      depthM: clampedDepth,
      coastDistDeg: minCoastD,
      reefGlow: Math.min(1, reefGlow),
      sedimentPlume: Math.min(1, sedimentPlume)
    };
  };

  return { regionId, activePolygons, sample };
}

export function isLandmass(lat: number, lon: number): boolean {
  for (const poly of INDEXED_POLYGONS) {
    if (
      poly.closed &&
      lat >= poly.minLat &&
      lat <= poly.maxLat &&
      lon >= poly.minLon &&
      lon <= poly.maxLon &&
      pointInRing(lat, lon, poly.coords)
    ) {
      return true;
    }
  }
  return false;
}

export function indianOceanBathymetryM(lat: number, lon: number, regionId: StudyRegionId = 'northern-io'): number {
  const sampler = createRegionSampler(
    { north: lat + 2, south: lat - 2, east: lon + 2, west: lon - 2 },
    regionId
  );
  const res = sampler.sample(lat, lon);
  return res.isLand ? 0 : res.depthM;
}
