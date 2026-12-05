import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import {
  REGION_LANDMARKS,
  REGION_OPTICS,
  createRegionSampler,
  type RegionSampler
} from '../data/coastlines';
import type {
  ArgoFloat,
  BoundingBox,
  CameraPreset,
  ColorPaletteId,
  CurrentVector,
  GliderTrack,
  GraphicsQuality,
  GridPoint,
  LayerToggles,
  ModelSubset,
  StudyRegionId,
  ViewerTool
} from '../types';

const BOX_WIDTH = 10;
const BOX_DEPTH_XZ = 7;
const BOX_HEIGHT = 4.5;
const MAX_DEPTH_M = 2000;
const BASE_FLOOR_Y = -BOX_HEIGHT / 2 - 0.16;

interface QualityProfile {
  dpr: number | [number, number];
  antialias: boolean;
  terrainSegX: number;
  terrainSegZ: number;
  waveSegX: number;
  waveSegZ: number;
  envW: number;
  envH: number;
  heatW: number;
  heatH: number;
  wallSegs: number;
  particles: number;
  sparkles: number;
  highDetail: number;
}

const QUALITY_PROFILES: Record<GraphicsQuality, QualityProfile> = {
  eco: {
    dpr: 1,
    antialias: false,
    terrainSegX: 68,
    terrainSegZ: 52,
    waveSegX: 56,
    waveSegZ: 42,
    envW: 80,
    envH: 60,
    heatW: 52,
    heatH: 40,
    wallSegs: 32,
    particles: 90,
    sparkles: 28,
    highDetail: 0
  },
  balanced: {
    dpr: [1, 1.35],
    antialias: true,
    terrainSegX: 96,
    terrainSegZ: 72,
    waveSegX: 84,
    waveSegZ: 62,
    envW: 112,
    envH: 84,
    heatW: 70,
    heatH: 52,
    wallSegs: 44,
    particles: 150,
    sparkles: 56,
    highDetail: 1
  },
  ultra: {
    dpr: [1, 1.75],
    antialias: true,
    terrainSegX: 128,
    terrainSegZ: 96,
    waveSegX: 112,
    waveSegZ: 84,
    envW: 136,
    envH: 102,
    heatW: 88,
    heatH: 66,
    wallSegs: 56,
    particles: 220,
    sparkles: 88,
    highDetail: 1
  }
};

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
    vec3 abyss = vec3(0.012, 0.036, 0.078);
    vec3 horizon = vec3(0.052, 0.165, 0.285);
    vec3 zenith = vec3(0.018, 0.068, 0.145);
    vec3 col = mix(abyss, horizon, smoothstep(0.32, 0.52, h));
    col = mix(col, zenith, smoothstep(0.52, 0.92, h));
    vec3 sunDir = normalize(vec3(0.52, 0.44, -0.46));
    float sun = pow(max(dot(dir, sunDir), 0.0), 32.0);
    float corona = pow(max(dot(dir, sunDir), 0.0), 6.0);
    col += vec3(0.45, 0.68, 0.85) * sun * 0.48 + vec3(0.12, 0.28, 0.46) * corona * 0.18;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function OceanSkyDome() {
  return (
    <mesh>
      <sphereGeometry args={[42, 24, 18]} />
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
// 2. Real Sunlit Ocean Surface Shader (Regional Optics, Gerstner Swell, Surf)
// ---------------------------------------------------------------------------
const oceanSurfaceVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uWaveAmp;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying float vWaveHeight;

  void main() {
    vUv = uv;
    vec3 pos = position;

    float amp = uWaveAmp;
    float w1 = sin(pos.x * 1.35 + pos.y * 0.45 + uTime * 1.15) * 0.042 * amp;
    float w2 = cos(pos.x * 2.45 - pos.y * 1.85 + uTime * 1.65) * 0.022 * amp;
    float w3 = sin(pos.x * 4.8 + pos.y * 3.7 - uTime * 2.35) * 0.009 * amp;
    float w4 = cos(pos.x * 7.6 - pos.y * 6.2 + uTime * 2.95) * 0.004 * amp;
    float h = w1 + w2 + w3 + w4;
    pos.z += h;
    vWaveHeight = h;

    float dx = cos(pos.x * 1.35 + pos.y * 0.45 + uTime * 1.15) * 1.35 * 0.042 * amp
             - sin(pos.x * 2.45 - pos.y * 1.85 + uTime * 1.65) * 2.45 * 0.022 * amp
             + cos(pos.x * 4.8 + pos.y * 3.7 - uTime * 2.35) * 4.8 * 0.009 * amp;
    float dy = cos(pos.x * 1.35 + pos.y * 0.45 + uTime * 1.15) * 0.45 * 0.042 * amp
             + sin(pos.x * 2.45 - pos.y * 1.85 + uTime * 1.65) * 1.85 * 0.022 * amp
             + cos(pos.x * 4.8 + pos.y * 3.7 - uTime * 2.35) * 3.7 * 0.009 * amp;
    vec3 localNormal = normalize(vec3(-dx, -dy, 1.0));

    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormal = normalize(mat3(modelMatrix) * localNormal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const oceanSurfaceFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uHighDetail;
  uniform vec3 uDeepColor;
  uniform vec3 uMidColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSssColor;
  uniform sampler2D uEnvTex; // R = landMask, G = normDepth, B = coastProximity, A = reef/plume
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying float vWaveHeight;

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
    float shallow = 1.0 - env.g;
    float coastNear = env.b;
    float reefOrPlume = env.a;

    if (land > 0.62) discard;

    vec3 normal = vNormal;
    if (uHighDetail > 0.5) {
      vec2 rippleUv = vWorldPos.xz * 2.9;
      float r1 = vnoise(rippleUv + vec2(uTime * 0.42, -uTime * 0.31));
      float r2 = vnoise(rippleUv * 2.25 - vec2(uTime * 0.55, uTime * 0.48));
      vec3 rippleN = normalize(vec3((r1 - 0.5) * 0.25, 1.0, (r2 - 0.5) * 0.25));
      normal = normalize(mix(vNormal, rippleN, 0.4));
    }

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndotv = max(dot(viewDir, normal), 0.0);
    float fresnel = pow(1.0 - ndotv, 3.3);

    vec3 waterBase = mix(uDeepColor, uMidColor, smoothstep(0.0, 0.55, shallow));
    waterBase = mix(waterBase, uShallowColor, smoothstep(0.45, 0.96, shallow));
    waterBase = mix(waterBase, uShallowColor * vec3(0.95, 1.12, 1.06), reefOrPlume * 0.45);

    vec3 sunDir = normalize(vec3(0.55, 0.62, -0.45));
    float sss = pow(max(0.0, dot(viewDir, -sunDir + normal * 0.5)), 3.0) * (0.4 + 0.6 * shallow);
    float crest = smoothstep(0.015, 0.06, vWaveHeight);
    waterBase += uSssColor * (sss * 0.36 + crest * 0.16);

    vec3 skyReflect = vec3(0.24, 0.55, 0.8);
    vec3 col = mix(waterBase, skyReflect, fresnel * 0.72);

    vec3 halfVec = normalize(sunDir + viewDir);
    float specSharp = pow(max(dot(normal, halfVec), 0.0), 190.0);
    float specBroad = pow(max(dot(normal, halfVec), 0.0), 22.0);
    col += vec3(1.0, 0.97, 0.9) * specSharp * 1.18;
    col += vec3(0.55, 0.78, 0.95) * specBroad * 0.18;

    float foamNoise = vnoise(vWorldPos.xz * 4.4 + vec2(uTime * 0.34, uTime * 0.24));
    float shoreWaves = sin(coastNear * 25.0 - uTime * 2.4) * 0.5 + 0.5;
    float shoreFoam = smoothstep(0.28, 0.64, coastNear) * smoothstep(0.32, 0.76, foamNoise * 0.68 + shoreWaves * 0.46);
    float crestFoam = smoothstep(0.048, 0.075, vWaveHeight) * smoothstep(0.45, 0.8, foamNoise);
    float foam = clamp(shoreFoam * 0.85 + crestFoam * 0.55, 0.0, 1.0);
    col = mix(col, vec3(0.88, 0.96, 0.99), foam * 0.84);

    float alpha = mix(0.4, 0.77, fresnel) + foam * 0.35 + specSharp * 0.28;
    alpha = mix(alpha, 0.74, smoothstep(0.6, 0.98, shallow) * 0.32);
    gl_FragColor = vec4(col, clamp(alpha, 0.32, 0.92));
  }
`;

function AnimatedOceanSurface({
  bbox,
  sampler,
  quality
}: {
  bbox: BoundingBox;
  sampler: RegionSampler;
  quality: QualityProfile;
}) {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const optics = REGION_OPTICS[sampler.regionId];

  const envTex = useMemo(() => {
    const w = quality.envW;
    const h = quality.envH;
    const data = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) {
      const lat = bbox.south + (j / (h - 1)) * (bbox.north - bbox.south);
      for (let i = 0; i < w; i++) {
        const lon = bbox.west + (i / (w - 1)) * (bbox.east - bbox.west);
        const geo = sampler.sample(lat, lon);
        let landVal = geo.isLand ? 1.0 : 0.0;
        if (!geo.isLand && geo.coastDistDeg < 0.32) {
          landVal = (1 - geo.coastDistDeg / 0.32) * 0.55;
        }
        const normDepth = Math.min(1, Math.max(0, geo.depthM / 1800));
        const coastNear = geo.isLand ? 1.0 : Math.max(0, 1.0 - geo.depthM / 320);
        const reefOrPlume = geo.isLand ? 0 : Math.min(1, Math.max(geo.reefGlow, geo.sedimentPlume));

        const idx = (j * w + i) * 4;
        data[idx] = Math.round(landVal * 255);
        data[idx + 1] = Math.round(normDepth * 255);
        data[idx + 2] = Math.round(coastNear * 255);
        data[idx + 3] = Math.round(reefOrPlume * 255);
      }
    }
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }, [bbox, sampler, quality.envW, quality.envH]);

  useEffect(() => () => envTex.dispose(), [envTex]);

  const regionUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uEnvTex: { value: envTex },
      uWaveAmp: { value: optics.waveAmplitude },
      uHighDetail: { value: quality.highDetail },
      uDeepColor: { value: new THREE.Vector3(...optics.deepWater) },
      uMidColor: { value: new THREE.Vector3(...optics.midWater) },
      uShallowColor: { value: new THREE.Vector3(...optics.shallowWater) },
      uSssColor: { value: new THREE.Vector3(...optics.sssColor) }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    if (!matRef.current) return;
    const u = matRef.current.uniforms;
    u.uEnvTex.value = envTex;
    u.uWaveAmp.value = optics.waveAmplitude;
    u.uHighDetail.value = quality.highDetail;
    u.uDeepColor.value.set(...optics.deepWater);
    u.uMidColor.value.set(...optics.midWater);
    u.uShallowColor.value.set(...optics.shallowWater);
    u.uSssColor.value.set(...optics.sssColor);
    matRef.current.uniformsNeedUpdate = true;
  }, [envTex, optics, quality.highDetail]);

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }
  });

  return (
    <mesh position={[0, BOX_HEIGHT / 2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[BOX_WIDTH, BOX_DEPTH_XZ, quality.waveSegX, quality.waveSegZ]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={oceanSurfaceVertexShader}
        fragmentShader={oceanSurfaceFragmentShader}
        uniforms={regionUniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// 3. Multi-Biome Topographic Land + Bathymetric Contour & Caustic Seafloor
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
  uniform float uHighDetail;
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
    vec3 sunDir = normalize(vec3(0.56, 0.72, -0.4));
    float diff = max(dot(normal, sunDir), 0.0);
    float rim = pow(1.0 - max(dot(normal, normalize(cameraPosition - vWorldPos)), 0.0), 2.5);
    float ambient = 0.42;

    vec3 baseCol = vColor;
    float depthUnits = uSeaLevelY - vWorldPos.y;

    // Micro rock/sand relief grain + subtle bathymetric isoline strata
    if (uHighDetail > 0.5) {
      float grain = sin(vWorldPos.x * 22.0 + vWorldPos.z * 19.0) * cos(vWorldPos.z * 26.0 - vWorldPos.x * 17.0);
      baseCol *= 1.0 + grain * 0.035;
      if (depthUnits > 0.12) {
        float contour = abs(fract(depthUnits * 3.4) - 0.5);
        float lineMask = 1.0 - smoothstep(0.0, 0.06, contour);
        baseCol = mix(baseCol, baseCol * 1.28 + vec3(0.02, 0.08, 0.14), lineMask * 0.32);
      }
    }

    vec3 lit = baseCol * (ambient + diff * 0.78) + vec3(0.08, 0.16, 0.24) * rim * 0.25;

    // Underwater sunlight caustics on shallow shelves and coral atolls
    if (depthUnits > 0.01 && depthUnits < 1.45) {
      float shelfMask = 1.0 - smoothstep(0.06, 1.45, depthUnits);
      float c = causticPattern(vWorldPos.xz * 1.85, uTime);
      lit += vec3(0.24, 0.74, 0.86) * c * shelfMask * 0.36;
    }

    // Beer-Lambert deep ocean attenuation on abyssal trenches & plains
    if (depthUnits > 0.0) {
      float abyssFade = smoothstep(0.0, 4.5, depthUnits);
      lit = mix(lit, vec3(0.015, 0.075, 0.165), abyssFade * 0.38);
    }

    gl_FragColor = vec4(lit, 1.0);
  }
`;

function EarthBathymetryTerrain({
  bbox,
  sampler,
  quality
}: {
  bbox: BoundingBox;
  sampler: RegionSampler;
  quality: QualityProfile;
}) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(BOX_WIDTH, BOX_DEPTH_XZ, quality.terrainSegX, quality.terrainSegZ);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    // Biome palettes
    const wetSandCol = new THREE.Color('#9e8e67');
    const tropicalLowCol = new THREE.Color('#235d3b');
    const tropicalPeakCol = new THREE.Color('#5a6757');

    const aridSandCol = new THREE.Color('#c8ae7d');
    const aridRockCol = new THREE.Color('#8c6d4e');
    const aridPeakCol = new THREE.Color('#5e4c3f');

    const deltaSiltCol = new THREE.Color('#5a6d52');
    const deltaMangroveCol = new THREE.Color('#275b3d');

    const volcanicShoreCol = new THREE.Color('#474d50');
    const volcanicForestCol = new THREE.Color('#215538');
    const volcanicCraterCol = new THREE.Color('#68594f');

    const coralSandCol = new THREE.Color('#e6dfc4');
    const coralPalmCol = new THREE.Color('#2c764b');

    // Bathymetric palettes
    const coralReefCol = new THREE.Color('#30cbb8');
    const shelfTealCol = new THREE.Color('#197c8a');
    const slopeCol = new THREE.Color('#0c385a');
    const abyssCol = new THREE.Color('#031224');
    const plumeTintCol = new THREE.Color('#2b8b7d');
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const [lat, lon] = xzToLatLon(x, z, bbox);
      const g = sampler.sample(lat, lon);

      if (g.isLand) {
        pos.setY(i, BOX_HEIGHT / 2 + g.landElev);
        if (g.biome === 'arid') {
          if (g.landElev < 0.08) {
            c.copy(aridSandCol).lerp(aridRockCol, g.landElev / 0.08);
          } else {
            c.copy(aridRockCol).lerp(aridPeakCol, Math.min(1, (g.landElev - 0.08) / 0.34));
          }
        } else if (g.biome === 'delta') {
          c.copy(deltaSiltCol).lerp(deltaMangroveCol, Math.min(1, g.landElev / 0.14));
        } else if (g.biome === 'volcanic') {
          if (g.landElev < 0.06) {
            c.copy(volcanicShoreCol).lerp(volcanicForestCol, g.landElev / 0.06);
          } else {
            c.copy(volcanicForestCol).lerp(volcanicCraterCol, Math.min(1, (g.landElev - 0.06) / 0.2));
          }
        } else if (g.biome === 'coral') {
          c.copy(coralSandCol).lerp(coralPalmCol, Math.min(1, g.landElev / 0.055));
        } else {
          if (g.landElev < 0.05) {
            c.copy(wetSandCol).lerp(tropicalLowCol, g.landElev / 0.05);
          } else {
            c.copy(tropicalLowCol).lerp(tropicalPeakCol, Math.min(1, (g.landElev - 0.05) / 0.34));
          }
        }
      } else {
        pos.setY(i, depthToY(g.depthM));
        const t = Math.min(1, Math.max(0, g.depthM / 1950));
        if (t < 0.12) {
          c.copy(coralReefCol).lerp(shelfTealCol, t / 0.12);
        } else if (t < 0.42) {
          c.copy(shelfTealCol).lerp(slopeCol, (t - 0.12) / 0.3);
        } else {
          c.copy(slopeCol).lerp(abyssCol, (t - 0.42) / 0.58);
        }
        if (g.reefGlow > 0.05) {
          c.lerp(coralReefCol, g.reefGlow * 0.55);
        }
        if (g.sedimentPlume > 0.05) {
          c.lerp(plumeTintCol, g.sedimentPlume * 0.45);
        }
      }

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [bbox, sampler, quality.terrainSegX, quality.terrainSegZ]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSeaLevelY: { value: BOX_HEIGHT / 2 },
      uHighDetail: { value: quality.highDetail }
    }),
    [quality.highDetail]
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
// 4. Stratified Geological Bedrock Cutaway Skirt + Translucent Water Walls
// ---------------------------------------------------------------------------
function EarthCutawaySkirt({
  bbox,
  sampler,
  wallSegs
}: {
  bbox: BoundingBox;
  sampler: RegionSampler;
  wallSegs: number;
}) {
  const { rockGeo, waterGeo } = useMemo(() => {
    const rockPos: number[] = [];
    const rockColors: number[] = [];
    const rockIdx: number[] = [];
    let rOff = 0;

    const waterPos: number[] = [];
    const waterUvs: number[] = [];
    const waterIdx: number[] = [];
    let wOff = 0;

    const crustTopCol = new THREE.Color('#24384f');
    const crustBaseCol = new THREE.Color('#091320');
    const landCrustCol = new THREE.Color('#4d493f');

    const buildPerimeterEdge = (ptsXZ: Array<[number, number]>, flipWinding: boolean) => {
      for (let i = 0; i < ptsXZ.length; i++) {
        const [x, z] = ptsXZ[i];
        const [lat, lon] = xzToLatLon(x, z, bbox);
        const g = sampler.sample(lat, lon);
        const surfaceTopY = g.isLand ? BOX_HEIGHT / 2 + g.landElev : depthToY(g.depthM);
        const topColor = g.isLand ? landCrustCol : crustTopCol;

        rockPos.push(x, surfaceTopY, z, x, BASE_FLOOR_Y, z);
        rockColors.push(topColor.r, topColor.g, topColor.b, crustBaseCol.r, crustBaseCol.g, crustBaseCol.b);

        if (i < ptsXZ.length - 1) {
          const a = rOff + i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          if (flipWinding) rockIdx.push(a, c, b, c, d, b);
          else rockIdx.push(a, b, c, c, b, d);
        }

        const waterBottomY = g.isLand ? BOX_HEIGHT / 2 : depthToY(g.depthM);
        const u = i / (ptsXZ.length - 1);
        waterPos.push(x, BOX_HEIGHT / 2, z, x, waterBottomY, z);
        waterUvs.push(u, 1, u, 0);

        if (i < ptsXZ.length - 1) {
          const a = wOff + i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          waterIdx.push(a, b, c, c, b, d);
        }
      }
      rOff += ptsXZ.length * 2;
      wOff += ptsXZ.length * 2;
    };

    const hx = BOX_WIDTH / 2;
    const hz = BOX_DEPTH_XZ / 2;
    const front: Array<[number, number]> = [];
    const back: Array<[number, number]> = [];
    const left: Array<[number, number]> = [];
    const right: Array<[number, number]> = [];
    for (let i = 0; i <= wallSegs; i++) {
      const t = i / wallSegs;
      const x = -hx + t * BOX_WIDTH;
      const z = -hz + t * BOX_DEPTH_XZ;
      front.push([x, hz]);
      back.push([x, -hz]);
      left.push([-hx, z]);
      right.push([hx, z]);
    }
    buildPerimeterEdge(front, false);
    buildPerimeterEdge(back, true);
    buildPerimeterEdge(left, true);
    buildPerimeterEdge(right, false);

    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rockPos, 3));
    rGeo.setAttribute('color', new THREE.Float32BufferAttribute(rockColors, 3));
    rGeo.setIndex(rockIdx);
    rGeo.computeVertexNormals();

    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.Float32BufferAttribute(waterPos, 3));
    wGeo.setAttribute('uv', new THREE.Float32BufferAttribute(waterUvs, 2));
    wGeo.setIndex(waterIdx);

    return { rockGeo: rGeo, waterGeo: wGeo };
  }, [bbox, sampler, wallSegs]);

  useEffect(
    () => () => {
      rockGeo.dispose();
      waterGeo.dispose();
    },
    [rockGeo, waterGeo]
  );

  return (
    <group>
      <mesh geometry={rockGeo}>
        <meshStandardMaterial vertexColors roughness={0.92} metalness={0.05} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, BASE_FLOOR_Y, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[BOX_WIDTH, BOX_DEPTH_XZ]} />
        <meshBasicMaterial color="#050d17" side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={waterGeo}>
        <shaderMaterial
          vertexShader={`
            varying float vDepthFrac;
            void main() {
              vDepthFrac = 1.0 - uv.y;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            varying float vDepthFrac;
            void main() {
              vec3 surfaceCol = vec3(0.08, 0.5, 0.74);
              vec3 midCol = vec3(0.04, 0.24, 0.46);
              vec3 deepCol = vec3(0.015, 0.08, 0.18);
              vec3 col = mix(surfaceCol, midCol, smoothstep(0.0, 0.4, vDepthFrac));
              col = mix(col, deepCol, smoothstep(0.4, 1.0, vDepthFrac));
              float thermocline = exp(-pow((vDepthFrac - 0.22) / 0.08, 2.0)) * 0.08;
              col += vec3(0.18, 0.65, 0.85) * thermocline;
              float alpha = mix(0.24, 0.38, vDepthFrac);
              gl_FragColor = vec4(col, alpha);
            }
          `}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------------------
// 5. Continuous IDW Interpolated Fluid Heatmap Slice + Interactive Probe Nodes
// ---------------------------------------------------------------------------
function ContinuousHeatmapSlice({
  data,
  bbox,
  sampler,
  quality,
  opacity,
  palette,
  percentileClip,
  tool,
  onProbePoint,
  onMeasureClick
}: {
  data: ModelSubset;
  bbox: BoundingBox;
  sampler: RegionSampler;
  quality: QualityProfile;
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

    const texW = quality.heatW;
    const texH = quality.heatH;
    const pixels = new Uint8Array(texW * texH * 4);
    const maxRadius2 = 9.0;

    for (let j = 0; j < texH; j++) {
      const lat = bbox.south + (j / (texH - 1)) * (bbox.north - bbox.south);
      for (let i = 0; i < texW; i++) {
        const lon = bbox.west + (i / (texW - 1)) * (bbox.east - bbox.west);
        const idx = (j * texW + i) * 4;
        const geo = sampler.sample(lat, lon);
        if (geo.isLand || geo.depthM < displayedDepth - 40) {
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
  }, [data, bbox, sampler, quality.heatW, quality.heatH, palette, percentileClip, displayedDepth]);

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
// 6. Simple Subtle 3D Geographical Labels + Depth Axis
// ---------------------------------------------------------------------------
function GeoLandmarksLayer({
  bbox,
  sampler,
  visible
}: {
  bbox: BoundingBox;
  sampler: RegionSampler;
  visible: boolean;
}) {
  if (!visible) return null;
  const landmarks = (REGION_LANDMARKS[sampler.regionId] ?? []).filter(
    (lm) => lm.lat >= bbox.south && lm.lat <= bbox.north && lm.lon >= bbox.west && lm.lon <= bbox.east
  );

  return (
    <group>
      {landmarks.map((lm) => {
        const [x, z] = latLonToXZ(lm.lat, lm.lon, bbox);
        const geo = sampler.sample(lm.lat, lm.lon);
        const anchorY = geo.isLand ? BOX_HEIGHT / 2 + geo.landElev : depthToY(geo.depthM);
        const labelY = Math.max(BOX_HEIGHT / 2 + 0.16, anchorY + 0.2);

        return (
          <group key={`${sampler.regionId}-${lm.name}`} position={[x, 0, z]}>
            <Line
              points={[
                [0, anchorY, 0],
                [0, labelY - 0.04, 0]
              ]}
              color="#94d2f5"
              lineWidth={0.75}
              transparent
              opacity={0.28}
            />
            <Html zIndexRange={[1, 6]} position={[0, labelY, 0]} style={{ pointerEvents: 'none' }}>
              <span className="-translate-x-1/2 block whitespace-nowrap text-[9px] font-medium tracking-[0.04em] text-white/75 [text-shadow:0_1px_3px_rgba(0,0,0,0.95)]">
                {lm.name}
              </span>
            </Html>
          </group>
        );
      })}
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
        <ringGeometry args={[0.07, 0.1, 20]} />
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
          <cylinderGeometry args={[0.055, 0.055, 0.24, 12]} />
          <meshStandardMaterial
            color={hullColor}
            emissive={hullColor}
            emissiveIntensity={selected ? 0.9 : 0.35}
            roughness={0.35}
            metalness={0.3}
          />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.02, 12]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.01, 0.014, 0.14, 6]} />
          <meshStandardMaterial color="#f8fafc" emissive="#5AC8FA" emissiveIntensity={0.4} />
        </mesh>
      </group>

      {selected && (
        <Html distanceFactor={10} zIndexRange={[1, 8]} position={[0.16, y + 0.22, 0]}>
          <div className="whitespace-nowrap rounded-full border border-white/25 bg-[#071525]/95 px-2 py-0.5 font-mono text-[10px] text-ios-cyan">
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
                <capsuleGeometry args={[0.042, 0.2, 5, 10]} />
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
                <div className="whitespace-nowrap rounded-full border border-ios-green/45 bg-[#071525]/95 px-2 py-0.5 font-mono text-[10px] text-ios-green">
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
// 9. O(1) Grid-Indexed Hydrodynamic Current Streamlines (Mid-End Optimized)
// ---------------------------------------------------------------------------
function CurrentParticles({
  visible,
  vectors,
  bbox,
  count
}: {
  visible: boolean;
  vectors: CurrentVector[];
  bbox: BoundingBox;
  count: number;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const particles = useMemo(
    () =>
      new Array(count).fill(0).map((_, i) => ({
        x: (((i * 73) % 100) / 100) * BOX_WIDTH - BOX_WIDTH / 2,
        y: BOX_HEIGHT / 2 - 0.12 - (((i * 41) % 100) / 100) * BOX_HEIGHT * 0.52,
        z: (((i * 59) % 100) / 100) * BOX_DEPTH_XZ - BOX_DEPTH_XZ / 2
      })),
    [count]
  );

  // Precompute a 24x18 Float32Array velocity grid once per vector/bbox change so useFrame runs in O(1)
  const velGrid = useMemo(() => {
    const gw = 24;
    const gh = 18;
    const buf = new Float32Array(gw * gh * 3);
    for (let j = 0; j < gh; j++) {
      const z = (j / (gh - 1) - 0.5) * BOX_DEPTH_XZ;
      for (let i = 0; i < gw; i++) {
        const x = (i / (gw - 1) - 0.5) * BOX_WIDTH;
        let u = 0.25;
        let v = 0.1;
        let speed = 0.27;
        if (vectors.length > 0) {
          const [lat, lon] = xzToLatLon(x, z, bbox);
          let best = vectors[0];
          let bestDist = Infinity;
          for (let k = 0; k < vectors.length; k++) {
            const vec = vectors[k];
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
        const idx = (j * gw + i) * 3;
        buf[idx] = u;
        buf[idx + 1] = v;
        buf[idx + 2] = speed;
      }
    }
    return { gw, gh, buf };
  }, [vectors, bbox]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const slowCol = useMemo(() => new THREE.Color('#38bdf8'), []);
  const fastCol = useMemo(() => new THREE.Color('#ecfeff'), []);

  useFrame((_, delta) => {
    if (!ref.current || !visible) return;
    const dt = Math.min(delta, 0.05);
    const { gw, gh, buf } = velGrid;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const gx = Math.min(gw - 1, Math.max(0, Math.round(((p.x / BOX_WIDTH) + 0.5) * (gw - 1))));
      const gz = Math.min(gh - 1, Math.max(0, Math.round(((p.z / BOX_DEPTH_XZ) + 0.5) * (gh - 1))));
      const idx = (gz * gw + gx) * 3;
      const u = buf[idx];
      const v = buf[idx + 1];
      const speed = buf[idx + 2];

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
      ref.current.setMatrixAt(i, dummy.matrix);

      color.copy(slowCol).lerp(fastCol, Math.min(1, speed / 1.1));
      ref.current.setColorAt(i, color);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  });

  if (!visible) return null;

  return (
    <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]}>
      <coneGeometry args={[0.022, 0.16, 5]} />
      <meshBasicMaterial transparent opacity={0.78} />
    </instancedMesh>
  );
}

const CAMERA_POSITIONS: Record<CameraPreset, [number, number, number]> = {
  '3d': [0, 7.2, 11.4],
  top: [0, 12.8, 0.01],
  side: [0, 0.4, 12.2]
};

function CameraRig({
  resetToken,
  tool,
  cameraPreset,
  onCompassHeading
}: {
  resetToken: number;
  tool: ViewerTool;
  cameraPreset: CameraPreset;
  onCompassHeading?: (deg: number) => void;
}) {
  const controlsRef = useRef<any>(null);
  const { camera } = useThree();
  const lookDirRef = useRef(new THREE.Vector3());
  const upDirRef = useRef(new THREE.Vector3());
  const lastDegRef = useRef(999);

  useEffect(() => {
    const pos = CAMERA_POSITIONS[cameraPreset];
    camera.position.set(pos[0], pos[1], pos[2]);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [cameraPreset, resetToken, camera]);

  useFrame(() => {
    if (!onCompassHeading) return;
    camera.getWorldDirection(lookDirRef.current);
    upDirRef.current.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const lookHoriz = Math.hypot(lookDirRef.current.x, lookDirRef.current.z);
    const upHoriz = Math.hypot(upDirRef.current.x, upDirRef.current.z);
    const hx = lookHoriz >= upHoriz ? lookDirRef.current.x : upDirRef.current.x;
    const hz = lookHoriz >= upHoriz ? lookDirRef.current.z : upDirRef.current.z;
    // Horizontal compass bearing: 0° = North (-Z), +90° = East (+X), 180° = South (+Z), -90°/270° = West (-X)
    const bearingDeg = (Math.atan2(hx, -hz) * 180) / Math.PI;
    if (Math.abs(bearingDeg - lastDegRef.current) > 0.15) {
      lastDegRef.current = bearingDeg;
      onCompassHeading(bearingDeg);
    }
  });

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
  regionId: StudyRegionId;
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
  quality: GraphicsQuality;
  active: boolean;
  onCompassHeading?: (deg: number) => void;
  measurePoints: Array<[number, number, number]>;
  onAddMeasurePoint: (
    pt: [number, number, number],
    summary: { distanceKm: number; depthDeltaM: number; pointsCount: number }
  ) => void;
}

class CanvasErrorBoundary extends Component<
  { children: React.ReactNode; onReset: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="grid h-full w-full place-items-center bg-[#020810] p-6 text-center">
          <div className="ios-popover-solid max-w-xs rounded-[24px] p-5">
            <p className="text-[14px] font-semibold text-white">3D Renderer Paused</p>
            <p className="mt-1 text-[11px] text-slate-400">
              WebGL context was interrupted. Reload the 3D scene or switch to Eco mode in Settings.
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onReset();
              }}
              className="mt-3 rounded-full bg-ios-blue px-4 py-1.5 text-[11px] font-semibold text-white"
            >
              Reload 3D Engine
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function OceanCanvas(props: OceanCanvasProps) {
  const [mountKey, setMountKey] = useState(0);
  const [contextLost, setContextLost] = useState(false);

  return (
    <CanvasErrorBoundary onReset={() => setMountKey((k) => k + 1)}>
      {contextLost ? (
        <div className="grid h-full w-full place-items-center bg-[#020810] p-6 text-center">
          <div className="ios-popover-solid max-w-xs rounded-[24px] p-5">
            <p className="text-[14px] font-semibold text-white">WebGL Context Lost</p>
            <p className="mt-1 text-[11px] text-slate-400">
              Your GPU driver suspended the 3D canvas. Tap below to restore cleanly.
            </p>
            <button
              onClick={() => {
                setContextLost(false);
                setMountKey((k) => k + 1);
              }}
              className="mt-3 rounded-full bg-ios-blue px-4 py-1.5 text-[11px] font-semibold text-white"
            >
              Restore 3D Ocean
            </button>
          </div>
        </div>
      ) : (
        <OceanCanvasInner key={mountKey} {...props} onContextLost={() => setContextLost(true)} />
      )}
    </CanvasErrorBoundary>
  );
}

function OceanCanvasInner({
  regionId,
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
  quality,
  active,
  onCompassHeading,
  measurePoints,
  onAddMeasurePoint,
  onContextLost
}: OceanCanvasProps & { onContextLost: () => void }) {
  const q = QUALITY_PROFILES[quality];
  const sampler = useMemo(() => createRegionSampler(bbox, regionId), [bbox, regionId]);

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
      frameloop={active ? 'always' : 'never'}
      camera={{ position: CAMERA_POSITIONS['3d'], fov: 42 }}
      gl={{ antialias: q.antialias, powerPreference: 'high-performance' }}
      dpr={q.dpr}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener(
          'webglcontextlost',
          (event) => {
            event.preventDefault();
            onContextLost();
          },
          false
        );
      }}
    >
      <fog attach="fog" args={['#06182c', 18, 44]} />
      <OceanSkyDome />
      <hemisphereLight args={['#9ee7ff', '#051a30', 0.78]} />
      <directionalLight position={[7, 11, -5]} intensity={1.15} color="#fff7e8" />
      <pointLight position={[-6, 4, 5]} intensity={0.55} color="#38bdf8" />

      <Sparkles
        count={q.sparkles}
        scale={[BOX_WIDTH * 0.94, BOX_HEIGHT * 0.88, BOX_DEPTH_XZ * 0.94]}
        size={0.8}
        speed={0.14}
        opacity={0.16}
        color="#bae6fd"
      />

      {/* Region-specific geological terrain, cutaway skirt, sunlit ocean & subtle labels */}
      <group key={`${regionId}-${bbox.south}-${bbox.north}-${bbox.west}-${bbox.east}`}>
        <EarthBathymetryTerrain bbox={bbox} sampler={sampler} quality={q} />
        <EarthCutawaySkirt bbox={bbox} sampler={sampler} wallSegs={q.wallSegs} />
        <AnimatedOceanSurface bbox={bbox} sampler={sampler} quality={q} />
        <GeoLandmarksLayer bbox={bbox} sampler={sampler} visible={layers.showLandmarks} />
      </group>

      {layers.showModelField && gridData?.points.length ? (
        <ContinuousHeatmapSlice
          data={gridData}
          bbox={bbox}
          sampler={sampler}
          quality={q}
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
              <sphereGeometry args={[0.1, 12, 12]} />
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

      <CurrentParticles visible={layers.showCurrents} vectors={vectors} bbox={bbox} count={q.particles} />

      <lineSegments geometry={boxEdges}>
        <lineBasicMaterial color="#38bdf8" transparent opacity={0.26} />
      </lineSegments>

      <CameraRig
        resetToken={resetToken}
        tool={tool}
        cameraPreset={cameraPreset}
        onCompassHeading={onCompassHeading}
      />
    </Canvas>
  );
}
