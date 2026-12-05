import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import {
  INDIAN_OCEAN_COASTLINES,
  indianOceanBathymetryM,
  isLandmass,
  landElevationUnits
} from '../data/coastlines';
import type {
  ArgoFloat,
  BoundingBox,
  CameraPreset,
  ColorPaletteId,
  CurrentVector,
  GliderTrack,
  GridPoint,
  LayerToggles,
  ModelSubset,
  ViewerTool
} from '../types';

const BOX_WIDTH = 10;
const BOX_DEPTH_XZ = 7;
const BOX_HEIGHT = 4.5;
const MAX_DEPTH_M = 2000;

function latLonToXZ(lat: number, lon: number, bbox: BoundingBox): [number, number] {
  const x = ((lon - bbox.west) / Math.max(0.1, bbox.east - bbox.west) - 0.5) * BOX_WIDTH;
  const z = (0.5 - (lat - bbox.south) / Math.max(0.1, bbox.north - bbox.south)) * BOX_DEPTH_XZ;
  return [x, z];
}

function xzToLatLon(x: number, z: number, bbox: BoundingBox): [number, number] {
  const lon = bbox.west + (x / BOX_WIDTH + 0.5) * (bbox.east - bbox.west);
  const lat = bbox.south + (0.5 - z / BOX_DEPTH_XZ) * (bbox.north - bbox.south);
  return [lat, lon];
}

function depthToY(depthM: number): number {
  const t = Math.min(1, Math.max(0, depthM / MAX_DEPTH_M));
  return BOX_HEIGHT / 2 - t * BOX_HEIGHT;
}

function yToDepth(y: number): number {
  const t = Math.min(1, Math.max(0, (BOX_HEIGHT / 2 - y) / BOX_HEIGHT));
  return t * MAX_DEPTH_M;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const PALETTE_STOPS: Record<ColorPaletteId, string[]> = {
  thermal: ['#0a84ff', '#5ac8fa', '#30d158', '#ffd60a', '#ff9f0a', '#ff453a'],
  viridis: ['#440154', '#2a788e', '#22a884', '#7ad151', '#fde725'],
  chlorophyll: ['#0a84ff', '#5ac8fa', '#30d158', '#bef264']
};

// ---------------------------------------------------------------------------
// 1. Atmospheric Oceanic Sky Gradient Dome
// ---------------------------------------------------------------------------
const skyVertexShader = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const skyFragmentShader = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 abyss = vec3(0.012, 0.035, 0.075);
    vec3 horizon = vec3(0.045, 0.145, 0.255);
    vec3 zenith = vec3(0.02, 0.065, 0.135);
    vec3 col = mix(abyss, horizon, smoothstep(0.32, 0.52, h));
    col = mix(col, zenith, smoothstep(0.52, 0.92, h));
    // Soft sun halo in upper-right sky
    vec3 sunDir = normalize(vec3(0.52, 0.42, -0.45));
    float sun = pow(max(dot(dir, sunDir), 0.0), 28.0);
    col += vec3(0.35, 0.55, 0.72) * sun * 0.42;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function OceanSkyDome() {
  return (
    <mesh>
      <sphereGeometry args={[42, 32, 24]} />
      <shaderMaterial
        vertexShader={skyVertexShader}
        fragmentShader={skyFragmentShader}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// 2. Real Sunlit Ocean Surface Shader (Depth-tinted, SSS, Waves, Surf Foam)
// ---------------------------------------------------------------------------
const oceanSurfaceVertexShader = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying float vWaveHeight;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Multi-directional Gerstner-like ocean swell synthesis
    float w1 = sin(pos.x * 1.35 + pos.y * 0.45 + uTime * 1.15) * 0.042;
    float w2 = cos(pos.x * 2.4 - pos.y * 1.9 + uTime * 1.65) * 0.022;
    float w3 = sin(pos.x * 4.8 + pos.y * 3.7 - uTime * 2.35) * 0.009;
    float w4 = cos(pos.x * 7.6 - pos.y * 6.2 + uTime * 2.95) * 0.004;
    float h = w1 + w2 + w3 + w4;
    pos.z += h;
    vWaveHeight = h;

    float dx = cos(pos.x * 1.35 + pos.y * 0.45 + uTime * 1.15) * 1.35 * 0.042
             - sin(pos.x * 2.4 - pos.y * 1.9 + uTime * 1.65) * 2.4 * 0.022
             + cos(pos.x * 4.8 + pos.y * 3.7 - uTime * 2.35) * 4.8 * 0.009;
    float dy = cos(pos.x * 1.35 + pos.y * 0.45 + uTime * 1.15) * 0.45 * 0.042
             + sin(pos.x * 2.4 - pos.y * 1.9 + uTime * 1.65) * 1.9 * 0.022
             + cos(pos.x * 4.8 + pos.y * 3.7 - uTime * 2.35) * 3.7 * 0.009;
    vec3 localNormal = normalize(vec3(-dx, -dy, 1.0));

    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormal = normalize(mat3(modelMatrix) * localNormal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const oceanSurfaceFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uEnvTex; // R = landMask (0..1), G = normalized depth (0 shallow .. 1 abyss), B = coastProximity
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying float vWaveHeight;

  // Procedural hash & value noise for micro-ripples and breaking shoreline foam
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec4 env = texture2D(uEnvTex, vUv);
    float land = env.r;
    float shallow = 1.0 - env.g; // 1 = shallow shelf, 0 = deep ocean
    float coastNear = env.b;     // 1 right on coast, 0 offshore

    // Discard pixels firmly inside raised landmass so terrain emerges naturally
    if (land > 0.62) discard;

    // Fine capillary wave normal perturbation for realistic water glitter
    vec2 rippleUv = vWorldPos.xz * 2.8;
    float r1 = vnoise(rippleUv + vec2(uTime * 0.42, -uTime * 0.31));
    float r2 = vnoise(rippleUv * 2.3 - vec2(uTime * 0.55, uTime * 0.48));
    vec3 rippleN = normalize(vec3((r1 - 0.5) * 0.24, 1.0, (r2 - 0.5) * 0.24));
    vec3 normal = normalize(mix(vNormal, rippleN, 0.38));

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndotv = max(dot(viewDir, normal), 0.0);
    float fresnel = pow(1.0 - ndotv, 3.4);

    // Real Indian Ocean water absorption: shallow turquoise lagoon -> deep pelagic sapphire
    vec3 deepPelagic = vec3(0.025, 0.17, 0.35);
    vec3 midOcean = vec3(0.045, 0.31, 0.52);
    vec3 shallowTurquoise = vec3(0.08, 0.58, 0.68);
    vec3 waterBase = mix(deepPelagic, midOcean, smoothstep(0.0, 0.55, shallow));
    waterBase = mix(waterBase, shallowTurquoise, smoothstep(0.45, 0.96, shallow));

    // Subsurface scattering through wave crests when backlit by the sun
    vec3 sunDir = normalize(vec3(0.55, 0.62, -0.45));
    float sss = pow(max(0.0, dot(viewDir, -sunDir + normal * 0.5)), 3.0) * (0.4 + 0.6 * shallow);
    float crest = smoothstep(0.015, 0.06, vWaveHeight);
    vec3 sssColor = vec3(0.08, 0.72, 0.78);
    waterBase += sssColor * (sss * 0.38 + crest * 0.16);

    // Sky reflection + crisp solar glitter path
    vec3 skyReflect = vec3(0.24, 0.54, 0.78);
    vec3 col = mix(waterBase, skyReflect, fresnel * 0.72);

    vec3 halfVec = normalize(sunDir + viewDir);
    float specSharp = pow(max(dot(normal, halfVec), 0.0), 180.0);
    float specBroad = pow(max(dot(normal, halfVec), 0.0), 22.0);
    col += vec3(1.0, 0.97, 0.9) * specSharp * 1.15;
    col += vec3(0.55, 0.78, 0.95) * specBroad * 0.18;

    // Animated shoreline breaking surf & subtle wave whitecaps
    float foamNoise = vnoise(vWorldPos.xz * 4.5 + vec2(uTime * 0.35, uTime * 0.25));
    float shoreWaves = sin(coastNear * 26.0 - uTime * 2.4) * 0.5 + 0.5;
    float shoreFoam = smoothstep(0.28, 0.62, coastNear) * smoothstep(0.32, 0.75, foamNoise * 0.7 + shoreWaves * 0.45);
    float crestFoam = smoothstep(0.048, 0.072, vWaveHeight) * smoothstep(0.45, 0.8, foamNoise);
    float foam = clamp(shoreFoam * 0.85 + crestFoam * 0.55, 0.0, 1.0);
    col = mix(col, vec3(0.86, 0.95, 0.99), foam * 0.85);

    // Keep open water semi-transparent so underwater bathymetry, floats, and heatmap remain clearly visible
    float alpha = mix(0.42, 0.78, fresnel) + foam * 0.35 + specSharp * 0.3;
    alpha = mix(alpha, 0.72, smoothstep(0.65, 0.98, shallow) * 0.35);
    gl_FragColor = vec4(col, clamp(alpha, 0.34, 0.92));
  }
`;

function AnimatedOceanSurface({ bbox }: { bbox: BoundingBox }) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const envTex = useMemo(() => {
    const w = 112;
    const h = 84;
    const data = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) {
      const lat = bbox.south + (j / (h - 1)) * (bbox.north - bbox.south);
      for (let i = 0; i < w; i++) {
        const lon = bbox.west + (i / (w - 1)) * (bbox.east - bbox.west);
        const onLand = isLandmass(lat, lon);
        const depthM = onLand ? 0 : indianOceanBathymetryM(lat, lon);

        // Smooth shoreline feathering
        let landVal = onLand ? 1.0 : 0.0;
        if (!onLand) {
          const step = 0.28;
          let hits = 0;
          if (isLandmass(lat + step, lon)) hits++;
          if (isLandmass(lat - step, lon)) hits++;
          if (isLandmass(lat, lon + step)) hits++;
          if (isLandmass(lat, lon - step)) hits++;
          landVal = hits * 0.14;
        }
        const normDepth = Math.min(1, Math.max(0, depthM / 1800));
        const coastNear = onLand ? 1.0 : Math.max(0, 1.0 - depthM / 340);

        const idx = (j * w + i) * 4;
        data[idx] = Math.round(landVal * 255);
        data[idx + 1] = Math.round(normDepth * 255);
        data[idx + 2] = Math.round(coastNear * 255);
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }, [bbox]);

  useEffect(() => () => envTex.dispose(), [envTex]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uEnvTex: { value: envTex }
    }),
    [envTex]
  );

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }
  });

  return (
    <mesh position={[0, BOX_HEIGHT / 2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[BOX_WIDTH, BOX_DEPTH_XZ, 96, 72]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={oceanSurfaceVertexShader}
        fragmentShader={oceanSurfaceFragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// 3. Unified Seamless Topographic Land + Sunlit Caustic Bathymetric Seafloor
// ---------------------------------------------------------------------------
const terrainVertexShader = /* glsl */ `
  attribute vec3 color;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vColor = color;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const terrainFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uSeaLevelY;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  float causticPattern(vec2 p, float t) {
    float c1 = sin(p.x * 3.1 + t * 1.2 + cos(p.y * 2.6 - t * 0.9));
    float c2 = cos(p.y * 3.4 - t * 1.1 + sin(p.x * 2.9 + t * 0.8));
    return pow(clamp(0.5 + 0.5 * (c1 * c2), 0.0, 1.0), 3.0);
  }

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 sunDir = normalize(vec3(0.55, 0.72, -0.4));
    float diff = max(dot(normal, sunDir), 0.0);
    float ambient = 0.42;

    vec3 lit = vColor * (ambient + diff * 0.78);

    // Underwater sunlight caustics on shallow continental shelves
    float depthUnits = uSeaLevelY - vWorldPos.y;
    if (depthUnits > 0.01 && depthUnits < 1.35) {
      float shelfMask = 1.0 - smoothstep(0.08, 1.35, depthUnits);
      float c = causticPattern(vWorldPos.xz * 1.8, uTime);
      lit += vec3(0.22, 0.68, 0.82) * c * shelfMask * 0.34;
    }

    // Subtle deep-water attenuation on abyssal seafloor
    if (depthUnits > 0.0) {
      float abyssFade = smoothstep(0.0, 4.5, depthUnits);
      lit = mix(lit, vec3(0.02, 0.09, 0.18), abyssFade * 0.38);
    }

    gl_FragColor = vec4(lit, 1.0);
  }
`;

function EarthBathymetryTerrain({ bbox }: { bbox: BoundingBox }) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const geometry = useMemo(() => {
    const segX = 112;
    const segZ = 84;
    const geo = new THREE.PlaneGeometry(BOX_WIDTH, BOX_DEPTH_XZ, segX, segZ);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const sandCol = new THREE.Color('#b6a178');
    const coastalGreen = new THREE.Color('#28593a');
    const plateauCol = new THREE.Color('#4d5a3f');
    const ridgeCol = new THREE.Color('#6b665d');

    const shallowReef = new THREE.Color('#2b878c');
    const shelfCol = new THREE.Color('#13536e');
    const slopeCol = new THREE.Color('#0a2e4d');
    const abyssCol = new THREE.Color('#041528');
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const [lat, lon] = xzToLatLon(x, z, bbox);

      if (isLandmass(lat, lon)) {
        const elev = landElevationUnits(lat, lon);
        pos.setY(i, BOX_HEIGHT / 2 + elev);
        if (elev < 0.055) {
          c.copy(sandCol).lerp(coastalGreen, elev / 0.055);
        } else if (elev < 0.2) {
          c.copy(coastalGreen).lerp(plateauCol, (elev - 0.055) / 0.145);
        } else {
          c.copy(plateauCol).lerp(ridgeCol, Math.min(1, (elev - 0.2) / 0.22));
        }
      } else {
        const depthM = indianOceanBathymetryM(lat, lon);
        pos.setY(i, depthToY(depthM));
        const t = Math.min(1, Math.max(0, depthM / 1950));
        if (t < 0.12) {
          c.copy(shallowReef).lerp(shelfCol, t / 0.12);
        } else if (t < 0.42) {
          c.copy(shelfCol).lerp(slopeCol, (t - 0.12) / 0.3);
        } else {
          c.copy(slopeCol).lerp(abyssCol, (t - 0.42) / 0.58);
        }
      }

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [bbox]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSeaLevelY: { value: BOX_HEIGHT / 2 }
    }),
    []
  );

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }
  });

  return (
    <mesh geometry={geometry}>
      <shaderMaterial
        ref={matRef}
        vertexShader={terrainVertexShader}
        fragmentShader={terrainFragmentShader}
        uniforms={uniforms}
      />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// 4. Translucent Water-Column Cutaway Diorama Walls (Sea Level -> Seafloor)
// ---------------------------------------------------------------------------
const waterWallVertexShader = /* glsl */ `
  varying float vDepthFrac;
  void main() {
    // uv.y: 1 = top (sea surface), 0 = bottom (seafloor)
    vDepthFrac = 1.0 - uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const waterWallFragmentShader = /* glsl */ `
  varying float vDepthFrac;
  void main() {
    vec3 surfaceCol = vec3(0.08, 0.48, 0.72);
    vec3 midCol = vec3(0.04, 0.24, 0.46);
    vec3 deepCol = vec3(0.015, 0.08, 0.18);
    vec3 col = mix(surfaceCol, midCol, smoothstep(0.0, 0.4, vDepthFrac));
    col = mix(col, deepCol, smoothstep(0.4, 1.0, vDepthFrac));
    float alpha = mix(0.24, 0.36, vDepthFrac);
    gl_FragColor = vec4(col, alpha);
  }
`;

function WaterColumnWalls({ bbox }: { bbox: BoundingBox }) {
  const geometry = useMemo(() => {
    const segs = 48;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let vOffset = 0;

    const addWall = (ptsXZ: Array<[number, number]>) => {
      for (let i = 0; i < ptsXZ.length; i++) {
        const [x, z] = ptsXZ[i];
        const [lat, lon] = xzToLatLon(x, z, bbox);
        const topY = BOX_HEIGHT / 2;
        const bottomY = isLandmass(lat, lon)
          ? BOX_HEIGHT / 2
          : depthToY(indianOceanBathymetryM(lat, lon));
        const u = i / (ptsXZ.length - 1);

        positions.push(x, topY, z);
        uvs.push(u, 1);
        positions.push(x, bottomY, z);
        uvs.push(u, 0);

        if (i < ptsXZ.length - 1) {
          const a = vOffset + i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, b, c, c, b, d);
        }
      }
      vOffset += ptsXZ.length * 2;
    };

    const hx = BOX_WIDTH / 2;
    const hz = BOX_DEPTH_XZ / 2;
    const front: Array<[number, number]> = [];
    const back: Array<[number, number]> = [];
    const left: Array<[number, number]> = [];
    const right: Array<[number, number]> = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = -hx + t * BOX_WIDTH;
      const z = -hz + t * BOX_DEPTH_XZ;
      front.push([x, hz]);
      back.push([x, -hz]);
      left.push([-hx, z]);
      right.push([hx, z]);
    }
    addWall(front);
    addWall(back);
    addWall(left);
    addWall(right);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }, [bbox]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry}>
      <shaderMaterial
        vertexShader={waterWallVertexShader}
        fragmentShader={waterWallFragmentShader}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// 5. Continuous IDW Interpolated Fluid Heatmap Slice + Interactive Probe Nodes
// ---------------------------------------------------------------------------
function ContinuousHeatmapSlice({
  data,
  bbox,
  opacity,
  palette,
  percentileClip,
  tool,
  onProbePoint,
  onMeasureClick
}: {
  data: ModelSubset;
  bbox: BoundingBox;
  opacity: number;
  palette: ColorPaletteId;
  percentileClip: boolean;
  tool: ViewerTool;
  onProbePoint: (pt: GridPoint) => void;
  onMeasureClick: (pt: THREE.Vector3) => void;
}) {
  const displayedDepth = data.points[0]?.depth ?? data.depth;
  const sliceY = depthToY(displayedDepth) - (displayedDepth < 15 ? 0.04 : 0);

  const { texture, pointGeo } = useMemo(() => {
    const sortedValues = data.points.map((point) => point.value).sort((a, b) => a - b);
    const percentile = (fraction: number) => {
      if (sortedValues.length === 0) return 0;
      const position = (sortedValues.length - 1) * fraction;
      const lower = Math.floor(position);
      const upper = Math.ceil(position);
      const weight = position - lower;
      return sortedValues[lower] * (1 - weight) + sortedValues[upper] * weight;
    };
    const colorMin = percentileClip ? percentile(0.05) : data.minValue;
    const colorMax = percentileClip ? percentile(0.95) : data.maxValue;
    const range = Math.max(colorMax - colorMin, Number.EPSILON);
    const stops = PALETTE_STOPS[palette].map((value) => new THREE.Color(value));
    const sampleColor = new THREE.Color();

    const colorForValue = (val: number) => {
      const normalized = Math.min(1, Math.max(0, (val - colorMin) / range));
      const scaled = normalized * (stops.length - 1);
      const stopIndex = Math.min(stops.length - 2, Math.floor(scaled));
      sampleColor.copy(stops[stopIndex]).lerp(stops[stopIndex + 1], scaled - stopIndex);
      return sampleColor;
    };

    const texW = 72;
    const texH = 54;
    const pixels = new Uint8Array(texW * texH * 4);
    const maxRadius2 = 9.0;

    for (let j = 0; j < texH; j++) {
      const lat = bbox.south + (j / (texH - 1)) * (bbox.north - bbox.south);
      for (let i = 0; i < texW; i++) {
        const lon = bbox.west + (i / (texW - 1)) * (bbox.east - bbox.west);
        const idx = (j * texW + i) * 4;
        if (isLandmass(lat, lon) || indianOceanBathymetryM(lat, lon) < displayedDepth - 40) {
          pixels[idx + 3] = 0;
          continue;
        }
        let wSum = 0;
        let vSum = 0;
        let minD2 = Infinity;
        for (let k = 0; k < data.points.length; k++) {
          const pt = data.points[k];
          const d2 = (pt.lat - lat) ** 2 + (pt.lon - lon) ** 2;
          if (d2 < minD2) minD2 = d2;
          if (d2 < 1e-6) {
            wSum = 1;
            vSum = pt.value;
            break;
          }
          if (d2 < maxRadius2) {
            const w = 1.0 / (d2 * d2 + 0.04);
            wSum += w;
            vSum += w * pt.value;
          }
        }
        if (wSum <= 0 || minD2 > 14.0) {
          pixels[idx + 3] = 0;
          continue;
        }
        const val = vSum / wSum;
        const c = colorForValue(val);
        const fade = minD2 > 4.0 ? Math.max(0, 1.0 - (minD2 - 4.0) / 10.0) : 1.0;
        pixels[idx] = Math.round(c.r * 255);
        pixels[idx + 1] = Math.round(c.g * 255);
        pixels[idx + 2] = Math.round(c.b * 255);
        pixels[idx + 3] = Math.round(185 * fade);
      }
    }

    const tex = new THREE.DataTexture(pixels, texW, texH, THREE.RGBAFormat);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

    const positions = new Float32Array(data.points.length * 3);
    const colors = new Float32Array(data.points.length * 3);
    data.points.forEach((point, index) => {
      const [x, z] = latLonToXZ(point.lat, point.lon, bbox);
      positions.set([x, depthToY(point.depth) + 0.015, z], index * 3);
      const c = colorForValue(point.value);
      colors.set([c.r, c.g, c.b], index * 3);
    });
    const nextGeo = new THREE.BufferGeometry();
    nextGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    nextGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    return { texture: tex, pointGeo: nextGeo };
  }, [data, bbox, palette, percentileClip, displayedDepth]);

  useEffect(
    () => () => {
      texture.dispose();
      pointGeo.dispose();
    },
    [texture, pointGeo]
  );

  return (
    <group>
      <mesh position={[0, sliceY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[BOX_WIDTH, BOX_DEPTH_XZ]} />
        <meshBasicMaterial
          map={texture}
          transparent
          opacity={Math.min(0.88, opacity * 0.85)}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <points
        geometry={pointGeo}
        onClick={(e) => {
          if (tool === 'measure') {
            e.stopPropagation();
            onMeasureClick(e.point);
            return;
          }
          if (tool === 'select' && e.index !== undefined && data.points[e.index]) {
            e.stopPropagation();
            onProbePoint(data.points[e.index]);
          }
        }}
      >
        <pointsMaterial
          size={0.08}
          vertexColors
          transparent
          opacity={Math.min(0.75, opacity * 0.55)}
          sizeAttenuation
          depthWrite={false}
          toneMapped={false}
        />
      </points>
    </group>
  );
}

// ---------------------------------------------------------------------------
// 6. Depth Axis + Marine Snow + Shoreline Highlights
// ---------------------------------------------------------------------------
function CoastlineFoamRim({ bbox }: { bbox: BoundingBox }) {
  const coastLines = useMemo(() => {
    const surfaceY = BOX_HEIGHT / 2 + 0.018;
    return INDIAN_OCEAN_COASTLINES.map((poly) => {
      const pts: Array<[number, number, number]> = poly.coords
        .filter(
          ([lat, lon]) =>
            lat >= bbox.south - 1.5 && lat <= bbox.north + 1.5 && lon >= bbox.west - 1.5 && lon <= bbox.east + 1.5
        )
        .map(([lat, lon]) => {
          const [x, z] = latLonToXZ(
            Math.min(bbox.north, Math.max(bbox.south, lat)),
            Math.min(bbox.east, Math.max(bbox.west, lon)),
            bbox
          );
          return [x, surfaceY, z];
        });
      return { name: poly.name, pts };
    }).filter((item) => item.pts.length >= 2);
  }, [bbox]);

  return (
    <group>
      {coastLines.map((line) => (
        <Line key={line.name} points={line.pts} color="#bceeff" lineWidth={1.3} transparent opacity={0.55} />
      ))}
    </group>
  );
}

function DepthAxis() {
  const ticks = [0, 400, 800, 1200, 1600, 2000];
  return (
    <group position={[-BOX_WIDTH / 2 - 0.18, 0, 0]}>
      <Line
        points={[
          [0, BOX_HEIGHT / 2, 0],
          [0, -BOX_HEIGHT / 2, 0]
        ]}
        color="#4a7fa6"
        lineWidth={1}
      />
      {ticks.map((d) => (
        <group key={d} position={[0, depthToY(d), 0]}>
          <Line
            points={[
              [-0.07, 0, 0],
              [0.07, 0, 0]
            ]}
            color="#4a7fa6"
            lineWidth={1}
          />
          <Html distanceFactor={13} zIndexRange={[1, 8]} style={{ pointerEvents: 'none' }}>
            <span className="-translate-x-full block whitespace-nowrap pr-2 font-mono text-[9px] text-slate-300">
              {d}m
            </span>
          </Html>
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// 7. Realistic Argo Float Hull + CTD Antenna + Acoustic Surface Ring
// ---------------------------------------------------------------------------
function ArgoMarker({
  float,
  bbox,
  selected,
  onSelect
}: {
  float: ArgoFloat;
  bbox: BoundingBox;
  selected: boolean;
  onSelect: (f: ArgoFloat) => void;
}) {
  const [x, z] = latLonToXZ(float.lat, float.lon, bbox);
  const y = depthToY(float.profile[Math.floor(float.profile.length / 2)]?.depth ?? 500);
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.position.y = y + Math.sin(t * 1.4 + x) * 0.03;
      if (selected) {
        groupRef.current.scale.setScalar(1.15 + Math.sin(t * 3) * 0.1);
      } else {
        groupRef.current.scale.setScalar(1);
      }
    }
    if (ringRef.current) {
      const pulse = (t * 0.6 + Math.abs(x)) % 1;
      ringRef.current.scale.setScalar(0.8 + pulse * 1.8);
      const mat = ringRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - pulse) * (selected ? 0.6 : 0.32);
    }
  });

  const hullColor = selected ? '#5AC8FA' : float.status === 'Active' ? '#FF9F0A' : '#94a3b8';

  return (
    <group position={[x, 0, z]}>
      <Line
        points={[
          [0, BOX_HEIGHT / 2, 0],
          [0, y, 0]
        ]}
        color={selected ? '#5AC8FA' : '#327ca8'}
        lineWidth={1.1}
        transparent
        opacity={0.75}
      />

      <mesh ref={ringRef} position={[0, BOX_HEIGHT / 2 + 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.07, 0.1, 24]} />
        <meshBasicMaterial color={hullColor} transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>

      <group
        ref={groupRef}
        position={[0, y, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(float);
        }}
      >
        <mesh>
          <cylinderGeometry args={[0.055, 0.055, 0.24, 14]} />
          <meshStandardMaterial
            color={hullColor}
            emissive={hullColor}
            emissiveIntensity={selected ? 0.9 : 0.35}
            roughness={0.35}
            metalness={0.3}
          />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.02, 14]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.01, 0.014, 0.14, 8]} />
          <meshStandardMaterial color="#f8fafc" emissive="#5AC8FA" emissiveIntensity={0.4} />
        </mesh>
      </group>

      {selected && (
        <Html distanceFactor={10} zIndexRange={[1, 8]} position={[0.16, y + 0.22, 0]}>
          <div className="whitespace-nowrap rounded-full border border-white/25 bg-black/80 px-2 py-0.5 font-mono text-[10px] text-ios-cyan backdrop-blur-md">
            #{float.id}
          </div>
        </Html>
      )}
    </group>
  );
}

// ---------------------------------------------------------------------------
// 8. Winged Autonomous Gliders + Sawtooth Dive Path
// ---------------------------------------------------------------------------
function GliderTracksLayer({
  gliders,
  bbox,
  selectedGliderId,
  onSelectGlider
}: {
  gliders: GliderTrack[];
  bbox: BoundingBox;
  selectedGliderId: string | null;
  onSelectGlider: (g: GliderTrack) => void;
}) {
  return (
    <group>
      {gliders.map((glider) => {
        const pts: Array<[number, number, number]> = glider.waypoints.map((wp) => {
          const [x, z] = latLonToXZ(wp.lat, wp.lon, bbox);
          return [x, depthToY(wp.depth), z];
        });
        if (pts.length < 2) return null;
        const head = pts[pts.length - 1];
        const prev = pts[pts.length - 2];
        const dir = new THREE.Vector3(head[0] - prev[0], head[1] - prev[1], head[2] - prev[2]).normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
        const isSelected = glider.id === selectedGliderId;

        return (
          <group key={glider.id}>
            <Line
              points={pts}
              color={isSelected ? '#6ee7b7' : '#30D158'}
              lineWidth={isSelected ? 2.6 : 1.7}
              transparent
              opacity={isSelected ? 0.95 : 0.8}
            />
            <group
              position={head}
              quaternion={quat}
              onClick={(e) => {
                e.stopPropagation();
                onSelectGlider(glider);
              }}
            >
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <capsuleGeometry args={[0.042, 0.2, 6, 12]} />
                <meshStandardMaterial
                  color="#30D158"
                  emissive="#10b981"
                  emissiveIntensity={isSelected ? 1.1 : 0.45}
                  roughness={0.3}
                />
              </mesh>
              <mesh>
                <boxGeometry args={[0.34, 0.012, 0.07]} />
                <meshStandardMaterial color="#a7f3d0" roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.055, -0.09]}>
                <boxGeometry args={[0.012, 0.09, 0.06]} />
                <meshStandardMaterial color="#34d399" />
              </mesh>
            </group>

            {isSelected && (
              <Html
                distanceFactor={10}
                zIndexRange={[1, 8]}
                position={[head[0] + 0.16, head[1] + 0.16, head[2]]}
              >
                <div className="whitespace-nowrap rounded-full border border-ios-green/45 bg-black/80 px-2 py-0.5 font-mono text-[10px] text-ios-green backdrop-blur-md">
                  {glider.id}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}

// ---------------------------------------------------------------------------
// 9. Hydrodynamic Current Streamlines
// ---------------------------------------------------------------------------
function CurrentParticles({
  visible,
  vectors,
  bbox
}: {
  visible: boolean;
  vectors: CurrentVector[];
  bbox: BoundingBox;
}) {
  const count = 180;
  const ref = useRef<THREE.InstancedMesh>(null);
  const particles = useMemo(
    () =>
      new Array(count).fill(0).map((_, i) => ({
        x: (((i * 73) % 100) / 100) * BOX_WIDTH - BOX_WIDTH / 2,
        y: BOX_HEIGHT / 2 - 0.12 - (((i * 41) % 100) / 100) * BOX_HEIGHT * 0.52,
        z: (((i * 59) % 100) / 100) * BOX_DEPTH_XZ - BOX_DEPTH_XZ / 2
      })),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const slowCol = useMemo(() => new THREE.Color('#38bdf8'), []);
  const fastCol = useMemo(() => new THREE.Color('#ecfeff'), []);

  useFrame((_, delta) => {
    if (!ref.current || !visible) return;
    const dt = Math.min(delta, 0.05);
    particles.forEach((p, i) => {
      let u = 0.25;
      let v = 0.1;
      let speed = 0.27;
      if (vectors.length > 0) {
        const [lat, lon] = xzToLatLon(p.x, p.z, bbox);
        let best = vectors[0];
        let bestDist = Infinity;
        for (let j = 0; j < vectors.length; j++) {
          const vec = vectors[j];
          const d = (vec.lat - lat) ** 2 + (vec.lon - lon) ** 2;
          if (d < bestDist) {
            bestDist = d;
            best = vec;
          }
        }
        u = best.u;
        v = best.v;
        speed = best.speed;
      }
      p.x += u * dt * 0.95;
      p.z -= v * dt * 0.95;
      if (p.x > BOX_WIDTH / 2) p.x -= BOX_WIDTH;
      if (p.x < -BOX_WIDTH / 2) p.x += BOX_WIDTH;
      if (p.z > BOX_DEPTH_XZ / 2) p.z -= BOX_DEPTH_XZ;
      if (p.z < -BOX_DEPTH_XZ / 2) p.z += BOX_DEPTH_XZ;

      dummy.position.set(p.x, p.y, p.z);
      const yaw = Math.atan2(u, -v);
      dummy.rotation.set(Math.PI / 2, 0, -yaw);
      const stretch = 0.8 + Math.min(1.6, speed * 1.4);
      dummy.scale.set(1, stretch, 1);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);

      color.copy(slowCol).lerp(fastCol, Math.min(1, speed / 1.1));
      ref.current!.setColorAt(i, color);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  });

  if (!visible) return null;

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <coneGeometry args={[0.022, 0.16, 6]} />
      <meshBasicMaterial transparent opacity={0.78} />
    </instancedMesh>
  );
}

const CAMERA_POSITIONS: Record<CameraPreset, [number, number, number]> = {
  '3d': [1.0, 7.2, 11.4],
  top: [0, 12.8, 0.01],
  side: [0, 0.4, 12.2]
};

function CameraRig({
  resetToken,
  tool,
  cameraPreset
}: {
  resetToken: number;
  tool: ViewerTool;
  cameraPreset: CameraPreset;
}) {
  const controlsRef = useRef<any>(null);
  const { camera } = useThree();

  useEffect(() => {
    const pos = CAMERA_POSITIONS[cameraPreset];
    camera.position.set(pos[0], pos[1], pos[2]);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [cameraPreset, resetToken, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={4}
      maxDistance={24}
      target={[0, 0, 0]}
      mouseButtons={{
        LEFT: tool === 'pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN
      }}
    />
  );
}

interface OceanCanvasProps {
  bbox: BoundingBox;
  floats: ArgoFloat[];
  gliders: GliderTrack[];
  vectors: CurrentVector[];
  selectedFloatId: string | null;
  selectedGliderId: string | null;
  onSelectFloat: (f: ArgoFloat) => void;
  onSelectGlider: (g: GliderTrack) => void;
  onProbePoint: (pt: GridPoint) => void;
  layers: LayerToggles;
  modelOpacity: number;
  sliceDepthM: number;
  resetToken: number;
  cameraPreset: CameraPreset;
  gridData: ModelSubset | null;
  tool: ViewerTool;
  palette: ColorPaletteId;
  percentileClip: boolean;
  measurePoints: Array<[number, number, number]>;
  onAddMeasurePoint: (
    pt: [number, number, number],
    summary: { distanceKm: number; depthDeltaM: number; pointsCount: number }
  ) => void;
}

export default function OceanCanvas({
  bbox,
  floats,
  gliders,
  vectors,
  selectedFloatId,
  selectedGliderId,
  onSelectFloat,
  onSelectGlider,
  onProbePoint,
  layers,
  modelOpacity,
  sliceDepthM,
  resetToken,
  cameraPreset,
  gridData,
  tool,
  palette,
  percentileClip,
  measurePoints,
  onAddMeasurePoint
}: OceanCanvasProps) {
  const boxEdges = useMemo(() => {
    const box = new THREE.BoxGeometry(BOX_WIDTH, BOX_HEIGHT, BOX_DEPTH_XZ);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, []);

  useEffect(() => () => boxEdges.dispose(), [boxEdges]);

  const handleMeasurePoint = (vec: THREE.Vector3) => {
    if (tool !== 'measure') return;
    const p: [number, number, number] = [vec.x, vec.y, vec.z];
    if (measurePoints.length === 0 || measurePoints.length >= 2) {
      onAddMeasurePoint(p, { distanceKm: 0, depthDeltaM: 0, pointsCount: 1 });
    } else {
      const a = measurePoints[0];
      const [lat1, lon1] = xzToLatLon(a[0], a[2], bbox);
      const [lat2, lon2] = xzToLatLon(p[0], p[2], bbox);
      const distanceKm = haversineKm(lat1, lon1, lat2, lon2);
      const depthDeltaM = Math.abs(yToDepth(p[1]) - yToDepth(a[1]));
      onAddMeasurePoint(p, { distanceKm, depthDeltaM, pointsCount: 2 });
    }
  };

  const handleSlicePlaneClick = (e: ThreeEvent<MouseEvent>) => {
    if (tool !== 'measure') return;
    e.stopPropagation();
    handleMeasurePoint(e.point);
  };

  return (
    <Canvas camera={{ position: CAMERA_POSITIONS['3d'], fov: 42 }} gl={{ antialias: true }} dpr={[1, 2]}>
      <fog attach="fog" args={['#06182c', 18, 44]} />
      <OceanSkyDome />
      <hemisphereLight args={['#9ee7ff', '#051a30', 0.78]} />
      <directionalLight position={[7, 11, -5]} intensity={1.15} color="#fff7e8" />
      <pointLight position={[-6, 4, 5]} intensity={0.55} color="#38bdf8" />

      <Sparkles
        count={90}
        scale={[BOX_WIDTH * 0.94, BOX_HEIGHT * 0.88, BOX_DEPTH_XZ * 0.94]}
        size={0.8}
        speed={0.14}
        opacity={0.18}
        color="#bae6fd"
      />

      {/* Unified topographic India/Sri Lanka + caustic-lit seafloor terrain */}
      <EarthBathymetryTerrain bbox={bbox} />
      <CoastlineFoamRim bbox={bbox} />
      <WaterColumnWalls bbox={bbox} />
      <AnimatedOceanSurface bbox={bbox} />

      {layers.showModelField && gridData?.points.length ? (
        <ContinuousHeatmapSlice
          data={gridData}
          bbox={bbox}
          opacity={modelOpacity}
          palette={palette}
          percentileClip={percentileClip}
          tool={tool}
          onProbePoint={onProbePoint}
          onMeasureClick={handleMeasurePoint}
        />
      ) : null}

      {/* Invisible interactive slice plane for 3D Measure tool */}
      <mesh
        position={[0, depthToY(sliceDepthM), 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={handleSlicePlaneClick}
      >
        <planeGeometry args={[BOX_WIDTH, BOX_DEPTH_XZ]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {measurePoints.length > 0 && (
        <group>
          {measurePoints.map((pt, i) => (
            <mesh key={i} position={pt}>
              <sphereGeometry args={[0.1, 14, 14]} />
              <meshBasicMaterial color="#5AC8FA" />
            </mesh>
          ))}
          {measurePoints.length === 2 && (
            <Line points={[measurePoints[0], measurePoints[1]]} color="#5AC8FA" lineWidth={2.2} />
          )}
        </group>
      )}

      <DepthAxis />

      {layers.showArgoObservations &&
        floats.map((f) => (
          <ArgoMarker
            key={f.id}
            float={f}
            bbox={bbox}
            selected={f.id === selectedFloatId}
            onSelect={onSelectFloat}
          />
        ))}

      {layers.showGliderTracks && (
        <GliderTracksLayer
          gliders={gliders}
          bbox={bbox}
          selectedGliderId={selectedGliderId}
          onSelectGlider={onSelectGlider}
        />
      )}

      <CurrentParticles visible={layers.showCurrents} vectors={vectors} bbox={bbox} />

      <lineSegments geometry={boxEdges}>
        <lineBasicMaterial color="#38bdf8" transparent opacity={0.28} />
      </lineSegments>

      <CameraRig resetToken={resetToken} tool={tool} cameraPreset={cameraPreset} />
    </Canvas>
  );
}
