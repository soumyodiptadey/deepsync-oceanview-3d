import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Grid, Html, Line, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import {
  INDIAN_OCEAN_COASTLINES,
  indianOceanBathymetryM,
  isLandmass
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
// 1. Animated Gerstner-Wave Ocean Surface Shader (Fresnel + Sun Specular)
// ---------------------------------------------------------------------------
const oceanSurfaceVertexShader = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float w1 = sin(pos.x * 1.45 + uTime * 1.15) * cos(pos.y * 1.2 + uTime * 0.85) * 0.032;
    float w2 = sin(pos.x * 2.8 - pos.y * 2.1 + uTime * 1.75) * 0.016;
    float w3 = cos(pos.x * 4.5 + pos.y * 3.9 - uTime * 2.25) * 0.007;
    pos.z += w1 + w2 + w3;

    // Approximate analytical surface slope for realistic wave highlights
    float dx = cos(pos.x * 1.45 + uTime * 1.15) * 1.45 * cos(pos.y * 1.2 + uTime * 0.85) * 0.032
             + cos(pos.x * 2.8 - pos.y * 2.1 + uTime * 1.75) * 2.8 * 0.016;
    float dy = -sin(pos.x * 1.45 + uTime * 1.15) * sin(pos.y * 1.2 + uTime * 0.85) * 1.2 * 0.032
             - cos(pos.x * 2.8 - pos.y * 2.1 + uTime * 1.75) * 2.1 * 0.016;
    vec3 localNormal = normalize(vec3(-dx, -dy, 1.0));

    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormal = normalize(mat3(modelMatrix) * localNormal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const oceanSurfaceFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uLandMask;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec2 vUv;

  void main() {
    float land = texture2D(uLandMask, vUv).r;
    if (land > 0.55) discard;

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 normal = normalize(vNormal);

    // Fresnel term: shallow sky reflection at grazing angles, clear downward look
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);

    vec3 deepWater = vec3(0.02, 0.14, 0.28);
    vec3 skyReflect = vec3(0.16, 0.56, 0.82);
    vec3 sunDir = normalize(vec3(0.45, 0.78, 0.35));
    vec3 halfVec = normalize(sunDir + viewDir);
    float spec = pow(max(dot(normal, halfVec), 0.0), 72.0);

    // Subtle animated surface caustics shimmer
    float caustic = sin(vWorldPos.x * 3.5 + uTime * 1.4) * sin(vWorldPos.z * 3.8 - uTime * 1.1);
    vec3 col = mix(deepWater, skyReflect, fresnel * 0.78 + 0.14);
    col += vec3(0.45, 0.85, 1.0) * max(0.0, caustic) * 0.04;
    col += vec3(0.95, 0.98, 1.0) * spec * 0.68;

    // Soft coastal foam brightening near landmass edge
    float foam = smoothstep(0.12, 0.52, land);
    col = mix(col, vec3(0.65, 0.92, 1.0), foam * 0.45);

    float alpha = mix(0.24, 0.62, fresnel) + foam * 0.22 + spec * 0.3;
    gl_FragColor = vec4(col, clamp(alpha, 0.18, 0.82));
  }
`;

function AnimatedOceanSurface({ bbox }: { bbox: BoundingBox }) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const landMaskTex = useMemo(() => {
    const w = 96;
    const h = 72;
    const data = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) {
      // PlaneGeometry UV v=0 is bottom (+Z/south), v=1 is top (-Z/north)
      const lat = bbox.south + (j / (h - 1)) * (bbox.north - bbox.south);
      for (let i = 0; i < w; i++) {
        const lon = bbox.west + (i / (w - 1)) * (bbox.east - bbox.west);
        const onLand = isLandmass(lat, lon);
        // Smooth blur along coast by sampling 4 neighbors
        let shore = onLand ? 1.0 : 0.0;
        if (!onLand) {
          const step = 0.45;
          let hits = 0;
          if (isLandmass(lat + step, lon)) hits++;
          if (isLandmass(lat - step, lon)) hits++;
          if (isLandmass(lat, lon + step)) hits++;
          if (isLandmass(lat, lon - step)) hits++;
          shore = hits * 0.11;
        }
        const idx = (j * w + i) * 4;
        const val = Math.round(shore * 255);
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }, [bbox]);

  useEffect(() => () => landMaskTex.dispose(), [landMaskTex]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uLandMask: { value: landMaskTex }
    }),
    [landMaskTex]
  );

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }
  });

  return (
    <mesh position={[0, BOX_HEIGHT / 2 + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[BOX_WIDTH, BOX_DEPTH_XZ, 72, 52]} />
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
// 2. 3D Indian Ocean Bathymetric Seabed Terrain
// ---------------------------------------------------------------------------
function BathymetryTerrain({ bbox }: { bbox: BoundingBox }) {
  const geometry = useMemo(() => {
    const segX = 72;
    const segZ = 52;
    const geo = new THREE.PlaneGeometry(BOX_WIDTH, BOX_DEPTH_XZ, segX, segZ);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const shelfCol = new THREE.Color('#196b7c');
    const slopeCol = new THREE.Color('#0c3657');
    const abyssCol = new THREE.Color('#041323');
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const [lat, lon] = xzToLatLon(x, z, bbox);
      const depthM = indianOceanBathymetryM(lat, lon);
      const y = depthToY(depthM);
      pos.setY(i, y);

      const t = Math.min(1, Math.max(0, depthM / 1950));
      if (t < 0.35) {
        c.copy(shelfCol).lerp(slopeCol, t / 0.35);
      } else {
        c.copy(slopeCol).lerp(abyssCol, (t - 0.35) / 0.65);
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

  return (
    <group>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          vertexColors
          roughness={0.86}
          metalness={0.08}
          transparent
          opacity={0.92}
        />
      </mesh>
      <mesh geometry={geometry} position={[0, 0.006, 0]}>
        <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.055} depthWrite={false} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------------------
// 3. 3D Extruded Landmasses (Clipped Cleanly to Tank Bounds) + Shorelines
// ---------------------------------------------------------------------------
function LandmassRelief3D({ bbox }: { bbox: BoundingBox }) {
  const clippingPlanes = useMemo(
    () => [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), BOX_WIDTH / 2),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), BOX_WIDTH / 2),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), BOX_DEPTH_XZ / 2),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), BOX_DEPTH_XZ / 2)
    ],
    []
  );

  const landGeometries = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    for (const poly of INDIAN_OCEAN_COASTLINES) {
      if (!poly.closed || poly.coords.length < 3) continue;
      const shape = new THREE.Shape();
      poly.coords.forEach(([lat, lon], idx) => {
        const [x, z] = latLonToXZ(lat, lon, bbox);
        // Shape sits in XY, then rotatedX(-PI/2) so shapeY = -worldZ
        if (idx === 0) shape.moveTo(x, -z);
        else shape.lineTo(x, -z);
      });
      shape.closePath();

      const extrude = new THREE.ExtrudeGeometry(shape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2
      });
      extrude.rotateX(-Math.PI / 2);
      geos.push(extrude);
    }
    return geos;
  }, [bbox]);

  useEffect(() => () => landGeometries.forEach((g) => g.dispose()), [landGeometries]);

  const coastLines = useMemo(() => {
    const surfaceY = BOX_HEIGHT / 2 + 0.045;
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
      {landGeometries.map((geo, idx) => (
        <mesh key={idx} geometry={geo} position={[0, BOX_HEIGHT / 2 - 0.14, 0]}>
          <meshStandardMaterial
            color="#0e2030"
            emissive="#071826"
            emissiveIntensity={0.35}
            roughness={0.85}
            metalness={0.12}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
      ))}
      {coastLines.map((line) => (
        <Line key={line.name} points={line.pts} color="#64D2FF" lineWidth={1.6} transparent opacity={0.75} />
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// 4. Continuous IDW Interpolated Fluid Heatmap Slice + Interactive Probe Nodes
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
  const sliceY = depthToY(displayedDepth);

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

    // Build smooth continuous 72x54 RGBA DataTexture via fast IDW over active points
    const texW = 72;
    const texH = 54;
    const pixels = new Uint8Array(texW * texH * 4);
    const maxRadius2 = 9.0; // degrees^2 interpolation influence radius

    for (let j = 0; j < texH; j++) {
      // PlaneGeometry UV v=0 is bottom (south), v=1 is top (north)
      const lat = bbox.south + (j / (texH - 1)) * (bbox.north - bbox.south);
      for (let i = 0; i < texW; i++) {
        const lon = bbox.west + (i / (texW - 1)) * (bbox.east - bbox.west);
        const idx = (j * texW + i) * 4;
        if (isLandmass(lat, lon)) {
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
        pixels[idx + 3] = Math.round(215 * fade);
      }
    }

    const tex = new THREE.DataTexture(pixels, texW, texH, THREE.RGBAFormat);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

    // Interactive sample nodes on top for crisp cell probing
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
  }, [data, bbox, palette, percentileClip]);

  useEffect(
    () => () => {
      texture.dispose();
      pointGeo.dispose();
    },
    [texture, pointGeo]
  );

  return (
    <group>
      {/* Continuous interpolated ocean field layer */}
      <mesh position={[0, sliceY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[BOX_WIDTH, BOX_DEPTH_XZ]} />
        <meshBasicMaterial
          map={texture}
          transparent
          opacity={Math.min(0.92, opacity * 0.95)}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Subtle crisp interactive data nodes for probing */}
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
          size={0.09}
          vertexColors
          transparent
          opacity={Math.min(0.85, opacity * 0.65)}
          sizeAttenuation
          depthWrite={false}
          toneMapped={false}
        />
      </points>
    </group>
  );
}

// ---------------------------------------------------------------------------
// 5. Fallback Volumetric Water-Column Shader + Tank Frame
// ---------------------------------------------------------------------------
const volumeVertexShader = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const volumeFragmentShader = /* glsl */ `
  varying vec3 vWorldPos;
  uniform float uBoxHeight;
  uniform float uOpacity;
  uniform float uSliceY;
  uniform float uSliceThickness;

  vec3 depthColor(float t) {
    vec3 warm = vec3(0.95, 0.75, 0.20);
    vec3 mid1 = vec3(0.90, 0.30, 0.20);
    vec3 mid2 = vec3(0.15, 0.75, 0.70);
    vec3 cold = vec3(0.08, 0.42, 0.90);
    if (t < 0.18) return mix(mid1, warm, 1.0 - t / 0.18);
    if (t < 0.45) return mix(mid2, mid1, 1.0 - (t - 0.18) / 0.27);
    return mix(cold, mid2, 1.0 - (t - 0.45) / 0.55);
  }

  void main() {
    float t = clamp((uBoxHeight / 2.0 - vWorldPos.y) / uBoxHeight, 0.0, 1.0);
    vec3 col = depthColor(t);
    float highlight = smoothstep(uSliceThickness, 0.0, abs(vWorldPos.y - uSliceY));
    col = mix(col, vec3(1.0), highlight * 0.55);
    gl_FragColor = vec4(col, uOpacity * 0.45 + highlight * 0.25);
  }
`;

function OceanVolume({ opacity, sliceDepthM }: { opacity: number; sliceDepthM: number }) {
  const uniforms = useMemo(
    () => ({
      uBoxHeight: { value: BOX_HEIGHT },
      uOpacity: { value: opacity },
      uSliceY: { value: depthToY(sliceDepthM) },
      uSliceThickness: { value: 0.04 }
    }),
    []
  );
  uniforms.uOpacity.value = opacity;
  uniforms.uSliceY.value = depthToY(sliceDepthM);

  return (
    <mesh position={[0, 0, 0]}>
      <boxGeometry args={[BOX_WIDTH, BOX_HEIGHT, BOX_DEPTH_XZ, 24, 48, 24]} />
      <shaderMaterial
        vertexShader={volumeVertexShader}
        fragmentShader={volumeFragmentShader}
        uniforms={uniforms}
        transparent
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

function OceanStage() {
  return (
    <>
      <Grid
        position={[0, -BOX_HEIGHT / 2 - 0.04, 0]}
        args={[BOX_WIDTH, BOX_DEPTH_XZ]}
        cellSize={0.5}
        cellThickness={0.3}
        cellColor="#0a2e47"
        sectionSize={2}
        sectionThickness={0.6}
        sectionColor="#124a6e"
        fadeDistance={16}
        fadeStrength={1.4}
        infiniteGrid={false}
      />
      <Sparkles
        count={110}
        scale={[BOX_WIDTH * 0.94, BOX_HEIGHT * 0.9, BOX_DEPTH_XZ * 0.94]}
        size={0.85}
        speed={0.14}
        opacity={0.2}
        color="#a5f3fc"
      />
    </>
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
        color="#3a5a7a"
        lineWidth={1}
      />
      {ticks.map((d) => (
        <group key={d} position={[0, depthToY(d), 0]}>
          <Line
            points={[
              [-0.07, 0, 0],
              [0.07, 0, 0]
            ]}
            color="#3a5a7a"
            lineWidth={1}
          />
          <Html distanceFactor={13} zIndexRange={[1, 8]} style={{ pointerEvents: 'none' }}>
            <span className="-translate-x-full block whitespace-nowrap pr-2 font-mono text-[9px] text-slate-400">
              {d}m
            </span>
          </Html>
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// 6. Realistic Argo Float Hull + CTD Antenna + Acoustic Ring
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
      mat.opacity = (1 - pulse) * (selected ? 0.55 : 0.28);
    }
  });

  const hullColor = selected ? '#5AC8FA' : float.status === 'Active' ? '#FF9F0A' : '#94a3b8';

  return (
    <group position={[x, 0, z]}>
      {/* Vertical profile tether from surface to parking depth */}
      <Line
        points={[
          [0, BOX_HEIGHT / 2, 0],
          [0, y, 0]
        ]}
        color={selected ? '#5AC8FA' : '#266185'}
        lineWidth={1.1}
        transparent
        opacity={0.75}
      />

      {/* Surface acoustic ping ring */}
      <mesh ref={ringRef} position={[0, BOX_HEIGHT / 2 + 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.07, 0.1, 24]} />
        <meshBasicMaterial color={hullColor} transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>

      {/* Autonomous Argo float cylinder hull + antenna mast */}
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
        {/* Top damping disk */}
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.02, 14]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
        </mesh>
        {/* Satellite Iridium antenna */}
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
// 7. Winged Autonomous Glider Models + Sawtooth Dive Path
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
            {/* Winged underwater glider body */}
            <group
              position={head}
              quaternion={quat}
              onClick={(e) => {
                e.stopPropagation();
                onSelectGlider(glider);
              }}
            >
              {/* Torpedo fuselage along local Z */}
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <capsuleGeometry args={[0.042, 0.2, 6, 12]} />
                <meshStandardMaterial
                  color="#30D158"
                  emissive="#10b981"
                  emissiveIntensity={isSelected ? 1.1 : 0.45}
                  roughness={0.3}
                />
              </mesh>
              {/* Swept hydrofoil wings */}
              <mesh>
                <boxGeometry args={[0.34, 0.012, 0.07]} />
                <meshStandardMaterial color="#a7f3d0" roughness={0.4} />
              </mesh>
              {/* Vertical rudder fin */}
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
// 8. Hydrodynamic Current Streamline Particles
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
        y: BOX_HEIGHT / 2 - 0.06 - (((i * 41) % 100) / 100) * BOX_HEIGHT * 0.62,
        z: (((i * 59) % 100) / 100) * BOX_DEPTH_XZ - BOX_DEPTH_XZ / 2
      })),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const slowCol = useMemo(() => new THREE.Color('#22d3ee'), []);
  const fastCol = useMemo(() => new THREE.Color('#e0f7ff'), []);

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
      <meshBasicMaterial transparent opacity={0.72} />
    </instancedMesh>
  );
}

const CAMERA_POSITIONS: Record<CameraPreset, [number, number, number]> = {
  '3d': [1.0, 7.3, 11.6],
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
    <Canvas
      camera={{ position: CAMERA_POSITIONS['3d'], fov: 42 }}
      gl={{ antialias: true, localClippingEnabled: true }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#020912']} />
      <fog attach="fog" args={['#020912', 17, 36]} />
      <hemisphereLight args={['#7dd3fc', '#03101e', 0.65]} />
      <directionalLight position={[7, 11, 5]} intensity={1.05} color="#fff5e6" />
      <pointLight position={[-6, 4, -5]} intensity={0.65} color="#0A84FF" />

      <OceanStage />
      <BathymetryTerrain bbox={bbox} />
      <LandmassRelief3D bbox={bbox} />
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
      ) : layers.showModelField ? (
        <OceanVolume opacity={modelOpacity} sliceDepthM={sliceDepthM} />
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
        <lineBasicMaterial color="#2183ad" transparent opacity={0.48} />
      </lineSegments>

      <CameraRig resetToken={resetToken} tool={tool} cameraPreset={cameraPreset} />
    </Canvas>
  );
}
