import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Grid, Html, Line, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { INDIAN_OCEAN_COASTLINES } from '../data/coastlines';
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
    gl_FragColor = vec4(col, uOpacity + highlight * 0.25);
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

function CoastlineOverlay({ bbox }: { bbox: BoundingBox }) {
  const lines = useMemo(() => {
    const surfaceY = BOX_HEIGHT / 2 + 0.03;
    return INDIAN_OCEAN_COASTLINES.map((poly) => {
      const pts: Array<[number, number, number]> = poly.coords
        .filter(
          ([lat, lon]) =>
            lat >= bbox.south - 2 && lat <= bbox.north + 2 && lon >= bbox.west - 2 && lon <= bbox.east + 2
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
      {lines.map((line) => (
        <Line key={line.name} points={line.pts} color="#5AC8FA" lineWidth={1.3} transparent opacity={0.5} />
      ))}
    </group>
  );
}

function DataPointCloud({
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
  const geometry = useMemo(() => {
    const positions = new Float32Array(data.points.length * 3);
    const colors = new Float32Array(data.points.length * 3);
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
    const color = new THREE.Color();
    const stops = PALETTE_STOPS[palette].map((value) => new THREE.Color(value));

    data.points.forEach((point, index) => {
      const [x, z] = latLonToXZ(point.lat, point.lon, bbox);
      positions.set([x, depthToY(point.depth), z], index * 3);
      const normalized = Math.min(1, Math.max(0, (point.value - colorMin) / range));
      const scaled = normalized * (stops.length - 1);
      const stopIndex = Math.min(stops.length - 2, Math.floor(scaled));
      color.copy(stops[stopIndex]).lerp(stops[stopIndex + 1], scaled - stopIndex);
      colors.set([color.r, color.g, color.b], index * 3);
    });

    const next = new THREE.BufferGeometry();
    next.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    next.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return next;
  }, [data, bbox, palette, percentileClip]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <group>
      <mesh position={[0, depthToY(displayedDepth) - 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[BOX_WIDTH, BOX_DEPTH_XZ]} />
        <meshBasicMaterial color="#0A84FF" transparent opacity={0.045 * opacity} depthWrite={false} />
      </mesh>
      <points geometry={geometry}>
        <pointsMaterial
          size={0.32}
          vertexColors
          transparent
          opacity={0.18 * opacity}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <points
        geometry={geometry}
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
          size={0.15}
          vertexColors
          transparent
          opacity={Math.min(1, opacity + 0.14)}
          sizeAttenuation
          depthWrite={false}
          toneMapped={false}
        />
      </points>
    </group>
  );
}

function OceanStage() {
  return (
    <>
      <Grid
        position={[0, -BOX_HEIGHT / 2 - 0.025, 0]}
        args={[BOX_WIDTH, BOX_DEPTH_XZ]}
        cellSize={0.5}
        cellThickness={0.35}
        cellColor="#0f3d5e"
        sectionSize={2}
        sectionThickness={0.8}
        sectionColor="#186088"
        fadeDistance={15}
        fadeStrength={1.4}
        infiniteGrid={false}
      />
      <mesh position={[0, BOX_HEIGHT / 2 + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[BOX_WIDTH, BOX_DEPTH_XZ, 18, 18]} />
        <meshBasicMaterial color="#5AC8FA" wireframe transparent opacity={0.055} depthWrite={false} />
      </mesh>
      <Sparkles
        count={80}
        scale={[BOX_WIDTH, BOX_HEIGHT, BOX_DEPTH_XZ]}
        size={0.8}
        speed={0.12}
        opacity={0.16}
        color="#7dd3fc"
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
  const ref = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (ref.current && selected) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 3) * 0.16;
      ref.current.scale.setScalar(s);
    }
  });

  return (
    <group position={[x, y, z]}>
      <Line
        points={[
          [0, BOX_HEIGHT / 2 - y, 0],
          [0, 0, 0]
        ]}
        color={selected ? '#5AC8FA' : '#245773'}
        lineWidth={1}
        transparent
        opacity={0.75}
      />
      <mesh scale={selected ? 2.6 : 1.8}>
        <sphereGeometry args={[0.09, 16, 16]} />
        <meshBasicMaterial
          color={selected ? '#5AC8FA' : '#FF9F0A'}
          transparent
          opacity={0.14}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh
        ref={ref}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(float);
        }}
      >
        <sphereGeometry args={[0.095, 16, 16]} />
        <meshStandardMaterial
          color={selected ? '#5AC8FA' : float.status === 'Active' ? '#FF9F0A' : '#94a3b8'}
          emissive={selected ? '#0A84FF' : '#FF9F0A'}
          emissiveIntensity={selected ? 1.15 : 0.45}
        />
      </mesh>
      {selected && (
        <Html distanceFactor={10} zIndexRange={[1, 8]} position={[0.15, 0.15, 0]}>
          <div className="whitespace-nowrap rounded-full border border-white/20 bg-black/75 px-2 py-0.5 font-mono text-[10px] text-ios-cyan backdrop-blur-md">
            #{float.id}
          </div>
        </Html>
      )}
    </group>
  );
}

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
        const isSelected = glider.id === selectedGliderId;
        return (
          <group key={glider.id}>
            <Line
              points={pts}
              color={isSelected ? '#6ee7b7' : '#30D158'}
              lineWidth={isSelected ? 2.4 : 1.6}
              transparent
              opacity={isSelected ? 0.95 : 0.78}
            />
            <mesh
              position={head}
              onClick={(e) => {
                e.stopPropagation();
                onSelectGlider(glider);
              }}
            >
              <octahedronGeometry args={[0.11, 0]} />
              <meshStandardMaterial
                color="#30D158"
                emissive="#30D158"
                emissiveIntensity={isSelected ? 1.3 : 0.6}
              />
            </mesh>
            {isSelected && (
              <Html
                distanceFactor={10}
                zIndexRange={[1, 8]}
                position={[head[0] + 0.15, head[1] + 0.15, head[2]]}
              >
                <div className="whitespace-nowrap rounded-full border border-ios-green/40 bg-black/75 px-2 py-0.5 font-mono text-[10px] text-ios-green backdrop-blur-md">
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

function CurrentParticles({
  visible,
  vectors,
  bbox
}: {
  visible: boolean;
  vectors: CurrentVector[];
  bbox: BoundingBox;
}) {
  const count = 150;
  const ref = useRef<THREE.InstancedMesh>(null);
  const particles = useMemo(
    () =>
      new Array(count).fill(0).map((_, i) => ({
        x: (((i * 73) % 100) / 100) * BOX_WIDTH - BOX_WIDTH / 2,
        y: BOX_HEIGHT / 2 - (((i * 41) % 100) / 100) * BOX_HEIGHT * 0.72,
        z: (((i * 59) % 100) / 100) * BOX_DEPTH_XZ - BOX_DEPTH_XZ / 2
      })),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((_, delta) => {
    if (!ref.current || !visible) return;
    const dt = Math.min(delta, 0.05);
    particles.forEach((p, i) => {
      let u = 0.25;
      let v = 0.1;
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
      }
      p.x += u * dt * 0.9;
      p.z -= v * dt * 0.9;
      if (p.x > BOX_WIDTH / 2) p.x -= BOX_WIDTH;
      if (p.x < -BOX_WIDTH / 2) p.x += BOX_WIDTH;
      if (p.z > BOX_DEPTH_XZ / 2) p.z -= BOX_DEPTH_XZ;
      if (p.z < -BOX_DEPTH_XZ / 2) p.z += BOX_DEPTH_XZ;

      dummy.position.set(p.x, p.y, p.z);
      const yaw = Math.atan2(u, -v);
      dummy.rotation.set(Math.PI / 2, 0, -yaw);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });

  if (!visible) return null;

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <coneGeometry args={[0.028, 0.13, 6]} />
      <meshBasicMaterial color="#8fe0e8" transparent opacity={0.62} />
    </instancedMesh>
  );
}

const CAMERA_POSITIONS: Record<CameraPreset, [number, number, number]> = {
  '3d': [1.8, 7.3, 11.4],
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
      <color attach="background" args={['#020912']} />
      <fog attach="fog" args={['#020912', 16, 34]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[6, 10, 4]} intensity={0.9} color="#b9efff" />
      <pointLight position={[-5, 3, -4]} intensity={0.6} color="#0A84FF" />

      <OceanStage />
      <CoastlineOverlay bbox={bbox} />

      {layers.showModelField && gridData?.points.length ? (
        <DataPointCloud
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
        <lineBasicMaterial color="#1d749a" transparent opacity={0.55} />
      </lineSegments>

      <CameraRig resetToken={resetToken} tool={tool} cameraPreset={cameraPreset} />
    </Canvas>
  );
}
