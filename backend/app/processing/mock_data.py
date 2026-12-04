"""
Physics-informed Indian Ocean generators for development, mock mode,
autonomous glider missions, and graceful fallback when INCOIS ERDDAP is offline.
Uses pure NumPy (no xarray/netCDF4 dependencies).
"""

from __future__ import annotations

import math
import random
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

import numpy as np

from app.schemas import (
    ArgoFloat,
    BoundingBox,
    CurrentVector,
    DepthProfilePoint,
    GliderTrack,
    GliderWaypoint,
    VariableKind,
)

SURFACE_BY_VAR = {
    VariableKind.temperature: 28.4,
    VariableKind.salinity: 35.1,
    VariableKind.currents: 0.92,
    VariableKind.chlorophyll: 0.48,
}
DEEP_BY_VAR = {
    VariableKind.temperature: 3.4,
    VariableKind.salinity: 34.7,
    VariableKind.currents: 0.06,
    VariableKind.chlorophyll: 0.02,
}
UNIT_BY_VAR = {
    VariableKind.temperature: "°C",
    VariableKind.salinity: "PSU",
    VariableKind.currents: "m/s",
    VariableKind.chlorophyll: "mg/m³",
}


def open_model_subset(
    variable: VariableKind,
    depth_min: float,
    depth_max: float,
    bbox: BoundingBox,
    n_lat: int = 22,
    n_lon: int = 28,
    n_depth: int = 1,
    time_offset: int = 0,
) -> Dict[str, Any]:
    """Generate a spatially-coherent Indian Ocean grid dict (lat, lon, depth, value)."""
    if abs(depth_max - depth_min) < 1.0 or n_depth == 1:
        depths = np.array([float(depth_min)])
    else:
        depths = np.linspace(depth_min, depth_max, n_depth)

    lats = np.linspace(bbox.south, bbox.north, n_lat)
    lons = np.linspace(bbox.west, bbox.east, n_lon)

    surface = SURFACE_BY_VAR[variable]
    deep = DEEP_BY_VAR[variable]

    lat_grid, lon_grid = np.meshgrid(lats, lons, indexing="ij")

    # Realistic Indian Ocean gradients: warmer/saltier Arabian Sea vs fresher Bay of Bengal,
    # coastal upwelling chlorophyll & equatorial current jets.
    phase = time_offset * 0.45
    basin_gradient = np.sin((lon_grid - 60.0) * 0.09 + phase) * np.cos((lat_grid - 10.0) * 0.11)
    eddy = 0.65 * np.exp(-(((lat_grid - (13.0 + time_offset * 0.35)) ** 2) / 14.0 + ((lon_grid - (70.0 - time_offset * 0.4)) ** 2) / 18.0))

    points = []
    values = []
    for d in depths:
        depth_t = np.clip(d / 2000.0, 0.0, 1.0)
        if variable == VariableKind.salinity:
            # Arabian Sea high salinity (>36 PSU west of 74E) vs Bay of Bengal fresher (<33.5 PSU east of 80E)
            ew_shift = -1.15 * np.tanh((lon_grid - 76.5) / 5.5)
            base = deep + (surface - deep) * math.exp(-depth_t * 2.4) + ew_shift + 0.25 * basin_gradient
        elif variable == VariableKind.chlorophyll:
            # Coastal upwelling peaks near Oman/Somalia/west coast of India & river plumes
            coastal = 0.55 * np.exp(-((lon_grid - 63.0) ** 2) / 30.0) + 0.32 * np.exp(-((lat_grid - 18.0) ** 2 + (lon_grid - 87.0) ** 2) / 16.0)
            base = deep + (surface - deep) * math.exp(-depth_t * 5.0) + coastal + 0.08 * basin_gradient
            base = np.clip(base, 0.02, 2.4)
        elif variable == VariableKind.currents:
            # Somali Current + Equatorial Countercurrent + East India Coastal Current
            jet = 0.45 * np.exp(-((lat_grid - 6.5) ** 2) / 12.0) + 0.35 * eddy
            base = deep + (surface - deep) * math.exp(-depth_t * 3.0) * (0.65 + 0.45 * np.abs(basin_gradient)) + jet
            base = np.clip(base, 0.02, 1.95)
        else:
            # Temperature with warm pool and thermocline
            warm_pool = 1.4 * np.exp(-(((lat_grid - 9.0) ** 2) / 35.0 + ((lon_grid - 77.0) ** 2) / 60.0))
            base = deep + (surface - deep) * math.exp(-depth_t * 3.1) + (warm_pool + eddy * 0.9 + 0.45 * basin_gradient) * math.exp(-depth_t * 2.0)

        for i, lat_v in enumerate(lats):
            for j, lon_v in enumerate(lons):
                # Mask approximate Indian Peninsula landmass (73E-81E, 8N-22N triangle)
                if _is_indian_landmass(float(lat_v), float(lon_v)):
                    continue
                val = round(float(base[i, j]), 3)
                values.append(val)
                points.append(
                    {
                        "lat": round(float(lat_v), 3),
                        "lon": round(float(lon_v), 3),
                        "depth": round(float(d), 1),
                        "value": val,
                    }
                )

    return {
        "points": points,
        "values": values,
        "unit": UNIT_BY_VAR[variable],
    }


def _is_indian_landmass(lat: float, lon: float) -> bool:
    """Rough polygonal mask for peninsular India and Sri Lanka so ocean points stay offshore."""
    if lat > 15.5 and 73.2 <= lon <= 84.5:
        return True
    if 8.2 <= lat <= 15.5:
        # Peninsula narrows southward toward Cape Comorin (77.5E, 8.1N)
        t = (lat - 8.2) / (15.5 - 8.2)
        west_edge = 77.3 - t * 4.0
        east_edge = 77.8 + t * 4.8
        if west_edge <= lon <= east_edge:
            return True
    if 6.0 <= lat <= 9.6 and 79.8 <= lon <= 81.9:
        return True
    return False


def synthesize_variable_grid(
    dataset_title: str,
    variable: str,
    unit: str,
    bbox: BoundingBox,
    depth: float,
    time_offset: int = 0,
) -> Dict[str, Any]:
    """Fallback synthesizer tuned to variable semantics when INCOIS cannot be reached."""
    low_name = variable.lower()
    if "sal" in low_name or "psal" in low_name:
        kind = VariableKind.salinity
    elif "chl" in low_name or "kd490" in low_name or "tsm" in low_name:
        kind = VariableKind.chlorophyll
    elif "wind" in low_name or "stress" in low_name or "geo_" in low_name or "curl" in low_name:
        kind = VariableKind.currents
    else:
        kind = VariableKind.temperature

    generated = open_model_subset(
        variable=kind,
        depth_min=depth,
        depth_max=depth,
        bbox=bbox,
        time_offset=time_offset,
    )
    scale_factor = 1.0
    if "wind" in low_name:
        scale_factor = 8.5  # typical 4 - 12 m/s wind speeds
    elif "mld" in low_name or "ild" in low_name:
        scale_factor = 32.0  # mixed layer depth ~25-75m
    elif "d20" in low_name:
        scale_factor = 4.2  # 20C isotherm depth ~90-140m
    elif "d26" in low_name:
        scale_factor = 2.1

    if scale_factor != 1.0:
        for pt in generated["points"]:
            pt["value"] = round(pt["value"] * scale_factor, 3)
        generated["values"] = [pt["value"] for pt in generated["points"]]

    return {
        "points": generated["points"],
        "values": generated["values"],
        "unit": unit or generated["unit"],
        "dataset_title": dataset_title,
    }


def list_argo_floats(
    variable: VariableKind = VariableKind.temperature,
    count: int = 10,
    bbox: BoundingBox | None = None,
) -> List[ArgoFloat]:
    """Generate realistic offshore Indian Ocean Argo floats inside bbox."""
    region = bbox or BoundingBox(north=22, south=4, east=92, west=60)
    floats: List[ArgoFloat] = []
    rng = random.Random(42)

    base_time = datetime(2026, 8, 26, 9, 30, tzinfo=timezone.utc)
    attempts = 0
    while len(floats) < count and attempts < count * 8:
        attempts += 1
        lat = round(region.south + rng.random() * max(0.5, region.north - region.south), 2)
        lon = round(region.west + rng.random() * max(0.5, region.east - region.west), 2)
        if _is_indian_landmass(lat, lon):
            continue
        idx = len(floats)
        float_id = str(2902100 + idx * 17 + rng.randint(0, 13))
        obs_time = base_time - timedelta(hours=idx * 7 + rng.randint(0, 5))
        floats.append(
            ArgoFloat(
                id=float_id,
                lat=lat,
                lon=lon,
                last_observation_iso=obs_time,
                status="Active" if rng.random() > 0.2 else "Delayed",
                cycle_number=45 + idx * 6,
                profile=generate_depth_profile(variable, seed=1000 + idx, lat=lat, lon=lon),
            )
        )
    return floats


def generate_depth_profile(
    variable: VariableKind,
    seed: int,
    depth_max: float = 2000,
    steps: int = 16,
    lat: float = 12.0,
    lon: float = 70.0,
) -> List[DepthProfilePoint]:
    rng = random.Random(seed)
    surface = SURFACE_BY_VAR[variable]
    deep = DEEP_BY_VAR[variable]
    ew_sal_offset = -0.9 * math.tanh((lon - 76.5) / 5.5) if variable == VariableKind.salinity else 0.0
    points = []
    for i in range(steps + 1):
        depth = round((depth_max / steps) * i)
        t = depth / max(depth_max, 1)
        baseline = deep + (surface - deep) * math.exp(-t * 3.1) + ew_sal_offset * math.exp(-t * 2.0)
        noise = (rng.random() - 0.5) * (0.04 if variable == VariableKind.currents else 0.35)
        observation = round(float(baseline + noise), 2)
        bias = (rng.random() - 0.5) * (0.06 if variable == VariableKind.currents else 0.55)
        model = round(observation - bias, 2)
        sal = round(34.7 + (35.2 - 34.7 - 0.9 * math.tanh((lon - 76.5) / 5.5)) * math.exp(-t * 2.4) + (rng.random() - 0.5) * 0.12, 2)
        points.append(DepthProfilePoint(depth=depth, model=model, observation=observation, salinity=sal))
    return points


def generate_current_vectors(bbox: BoundingBox, depth: float, time_offset: int = 0) -> List[CurrentVector]:
    """Generate realistic Indian Ocean monsoon & geostrophic circulation vectors."""
    lats = np.linspace(bbox.south + 0.5, bbox.north - 0.5, 9)
    lons = np.linspace(bbox.west + 0.5, bbox.east - 0.5, 11)
    attenuation = math.exp(-max(0.0, depth) / 650.0)
    phase = time_offset * 0.4
    vectors: List[CurrentVector] = []
    for lat_v in lats:
        for lon_v in lons:
            lat = float(lat_v)
            lon = float(lon_v)
            if _is_indian_landmass(lat, lon):
                continue
            # Southwest Monsoon Current / East India Coastal Current gyre pattern
            if lon < 77.0:
                # Arabian Sea anticyclonic gyre + Somali jet
                u = (0.55 * math.cos((lat - 12.0) * 0.2 + phase) + 0.25) * attenuation
                v = (0.48 * math.sin((lon - 64.0) * 0.22 + phase) + 0.15) * attenuation
            else:
                # Bay of Bengal cyclonic/anticyclonic eddy dipole
                u = (-0.42 * math.sin((lat - 13.0) * 0.25 + phase) + 0.18) * attenuation
                v = (0.45 * math.cos((lon - 85.0) * 0.25 + phase)) * attenuation
            speed = math.sqrt(u * u + v * v)
            vectors.append(
                CurrentVector(
                    lat=round(lat, 2),
                    lon=round(lon, 2),
                    depth=round(depth, 1),
                    u=round(u, 3),
                    v=round(v, 3),
                    speed=round(speed, 3),
                )
            )
    return vectors


def generate_glider_tracks(bbox: BoundingBox) -> List[GliderTrack]:
    """Generate realistic autonomous underwater glider sawtooth dive missions."""
    missions = [
        {
            "id": "SG-642",
            "name": "BoB Seaglider SG-642",
            "agency": "INCOIS / NIOT",
            "status": "Active Mission",
            "battery_pct": 84,
            "start": (11.5, 83.2),
            "end": (17.2, 87.8),
            "max_depth": 1000.0,
        },
        {
            "id": "SL-418",
            "name": "Arabian Sea Slocum SL-418",
            "agency": "INCOIS Autonomous Fleet",
            "status": "Active Mission",
            "battery_pct": 76,
            "start": (10.2, 65.5),
            "end": (16.8, 71.4),
            "max_depth": 950.0,
        },
        {
            "id": "SP-109",
            "name": "Equatorial Spray SP-109",
            "agency": "IORA Ocean Watch",
            "status": "Surfacing",
            "battery_pct": 91,
            "start": (5.2, 74.0),
            "end": (8.6, 82.8),
            "max_depth": 800.0,
        },
    ]

    tracks: List[GliderTrack] = []
    base_time = datetime(2026, 8, 24, 0, 0, tzinfo=timezone.utc)
    for m_idx, mission in enumerate(missions):
        waypoints: List[GliderWaypoint] = []
        n_steps = 25
        lat0, lon0 = mission["start"]
        lat1, lon1 = mission["end"]
        for i in range(n_steps):
            frac = i / (n_steps - 1)
            lat = lat0 + (lat1 - lat0) * frac + 0.35 * math.sin(frac * math.pi * 2 + m_idx)
            lon = lon0 + (lon1 - lon0) * frac
            if not (bbox.south <= lat <= bbox.north and bbox.west <= lon <= bbox.east):
                continue
            # Sawtooth dive cycle between surface (10m) and max_depth
            cycle = abs(math.sin(frac * math.pi * 3.0))
            depth = round(10.0 + cycle * mission["max_depth"], 1)
            t = depth / 2000.0
            temp = round(3.8 + (28.5 - 3.8) * math.exp(-t * 3.1), 2)
            sal = round(34.7 + (35.3 - 34.7 - 0.8 * math.tanh((lon - 76.5) / 5.5)) * math.exp(-t * 2.4), 2)
            chl = round(max(0.02, 0.45 * math.exp(-t * 5.2)), 3)
            waypoints.append(
                GliderWaypoint(
                    lat=round(lat, 3),
                    lon=round(lon, 3),
                    depth=depth,
                    time_iso=(base_time + timedelta(hours=i * 3)).isoformat(),
                    temperature=temp,
                    salinity=sal,
                    chlorophyll=chl,
                )
            )
        if len(waypoints) >= 2:
            tracks.append(
                GliderTrack(
                    id=mission["id"],
                    name=mission["name"],
                    agency=mission["agency"],
                    status=mission["status"],
                    battery_pct=mission["battery_pct"],
                    waypoints=waypoints,
                )
            )
    return tracks
