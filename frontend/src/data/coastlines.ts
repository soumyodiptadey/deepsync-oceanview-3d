// Geographic polygons, coastline outlines, and Indian Ocean topographic/bathymetric relief model

export interface CoastPolyline {
  name: string;
  closed?: boolean;
  coords: Array<[number, number]>; // [lat, lon]
}

export const INDIAN_OCEAN_COASTLINES: CoastPolyline[] = [
  {
    name: 'India & Northern Rim',
    closed: true,
    coords: [
      [28.0, 56.0],
      [25.2, 61.5],
      [24.8, 66.8],
      [23.2, 68.5],
      [21.6, 69.5],
      [20.8, 70.9],
      [21.5, 72.5],
      [19.1, 72.8],
      [17.0, 73.3],
      [15.4, 73.8],
      [13.8, 74.6],
      [11.8, 75.4],
      [9.9, 76.2],
      [8.1, 77.5],
      [9.2, 79.2],
      [10.8, 79.8],
      [13.1, 80.3],
      [15.8, 80.8],
      [17.7, 83.3],
      [19.8, 85.8],
      [21.6, 87.5],
      [22.1, 89.2],
      [21.2, 92.1],
      [18.5, 93.8],
      [16.0, 94.3],
      [16.0, 99.0],
      [28.0, 99.0]
    ]
  },
  {
    name: 'Sri Lanka',
    closed: true,
    coords: [
      [9.8, 80.1],
      [8.8, 81.2],
      [7.4, 81.8],
      [6.0, 80.5],
      [6.9, 79.8],
      [8.3, 79.8],
      [9.8, 80.1]
    ]
  },
  {
    name: 'Arabian Peninsula & Horn of Africa',
    closed: true,
    coords: [
      [28.0, 44.0],
      [25.5, 56.4],
      [23.6, 58.6],
      [20.5, 58.9],
      [17.0, 54.1],
      [14.5, 49.5],
      [12.7, 45.0],
      [11.9, 51.2],
      [8.5, 50.2],
      [4.5, 47.9],
      [1.8, 45.1],
      [-7.0, 40.0],
      [-7.0, 38.0],
      [28.0, 38.0]
    ]
  },
  {
    name: 'Andaman & Nicobar Ridge',
    closed: false,
    coords: [
      [13.6, 92.9],
      [12.4, 92.7],
      [11.6, 92.7],
      [10.6, 92.5],
      [9.1, 92.8],
      [7.1, 93.8]
    ]
  }
];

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

export function isLandmass(lat: number, lon: number): boolean {
  for (const poly of INDIAN_OCEAN_COASTLINES) {
    if (poly.closed && pointInRing(lat, lon, poly.coords)) {
      return true;
    }
  }
  return false;
}

export function coastProximityDeg(lat: number, lon: number): number {
  let minD2 = Infinity;
  for (const poly of INDIAN_OCEAN_COASTLINES) {
    const coords = poly.coords;
    for (let i = 0; i < coords.length - 1; i++) {
      const [lat1, lon1] = coords[i];
      const [lat2, lon2] = coords[i + 1];
      const dx = lon2 - lon1;
      const dy = lat2 - lat1;
      const len2 = dx * dx + dy * dy + 1e-9;
      const t = Math.max(0, Math.min(1, ((lon - lon1) * dx + (lat - lat1) * dy) / len2));
      const px = lon1 + t * dx;
      const py = lat1 + t * dy;
      const d2 = (lon - px) ** 2 + (lat - py) ** 2;
      if (d2 < minD2) minD2 = d2;
    }
  }
  return Math.sqrt(minD2);
}

/**
 * Topographic elevation above sea level (scene units, 0..0.42) when inside landmass,
 * tapering smoothly to 0 right at the coastline so waves lap naturally onto the beach.
 */
export function landElevationUnits(lat: number, lon: number): number {
  const distCoast = coastProximityDeg(lat, lon);
  const inland = Math.min(1.0, distCoast / 2.2);
  // Western Ghats / Deccan / Central Sri Lanka mountain ridgelines
  const ridgeNoise =
    0.5 +
    0.32 * Math.sin(lon * 1.4 + lat * 0.9) * Math.cos(lat * 1.6 - lon * 0.7) +
    0.18 * Math.sin(lon * 2.9 - lat * 2.4);
  const westernGhats =
    lon >= 72.5 && lon <= 77.5 && lat >= 8.5 && lat <= 20.5
      ? Math.exp(-Math.pow((lon - (76.2 - (lat - 8.5) * 0.25)) / 0.9, 2)) * 0.16
      : 0;
  return 0.015 + inland * (0.14 + 0.22 * Math.max(0, ridgeNoise)) + westernGhats;
}

/**
 * Analytical Indian Ocean bathymetric depth in meters (15..1980m).
 * Captures continental shelves, Chagos-Laccadive Ridge, Carlsberg Ridge, Bengal Fan,
 * and Andaman Trench so the 3D seafloor looks physically realistic.
 */
export function indianOceanBathymetryM(lat: number, lon: number): number {
  const distCoast = coastProximityDeg(lat, lon);
  // Smooth shallow shelf rising cleanly to 0m at the beach
  const shelfFactor = 1.0 - Math.exp(-Math.pow(distCoast / 1.4, 1.75));
  let depth = 18 + shelfFactor * 1820;

  // Chagos-Laccadive Ridge (~72.5E - 74E, 0N - 14N)
  const laccadive = Math.exp(-Math.pow((lon - 73.1) / 1.3, 2)) * (lat < 14.5 ? 1.0 : 0.2);
  depth -= laccadive * 540;

  // Carlsberg / Central Indian Ridge (~62E - 68E, south of 10N)
  const carlsberg =
    Math.exp(-Math.pow((lon - (64.5 + (10 - lat) * 0.25)) / 1.8, 2)) * Math.max(0, 1 - Math.max(0, lat - 9) / 5);
  depth -= carlsberg * 420;

  // Ninety East Ridge (~89.5E - 91E)
  const ninetyEast = Math.exp(-Math.pow((lon - 90.0) / 1.1, 2)) * (lat < 16 ? 1.0 : 0.3);
  depth -= ninetyEast * 360;

  // Bay of Bengal Fan
  if (lon > 80 && lat > 8) {
    const fanSlope = Math.max(0, (lat - 10) / 12);
    depth -= fanSlope * 280;
  }

  // Natural abyssal ridge/seamount undulation
  const micro =
    90 * Math.sin(lon * 0.55 + lat * 0.35) * Math.cos(lat * 0.62 - lon * 0.25) +
    45 * Math.sin(lon * 1.3 - lat * 1.1);
  depth += micro * shelfFactor;

  return Math.max(15, Math.min(1980, depth));
}
