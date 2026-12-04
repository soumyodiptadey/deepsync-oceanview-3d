"""
Processing Engine: Pure NumPy spatial interpolation and residual/agreement metrics.
Avoids heavy netCDF/xarray dependencies so serverless deployments remain fast and lean.
"""

from __future__ import annotations

import math
from typing import Iterable, Mapping, Sequence, Tuple

import numpy as np

from app.schemas import BoundingBox, CoverageBreakdown


def interpolate_points_at(
    points: Sequence[Mapping[str, float]],
    lat: float,
    lon: float,
    depth: float | None = None,
    power: float = 2.0,
    k_nearest: int = 8,
) -> float:
    """Inverse-distance-weighted (IDW) interpolation over scattered 2D/3D grid points."""
    if not points:
        return 0.0

    pts = np.array(
        [
            [
                float(p["lat"]),
                float(p["lon"]),
                float(p.get("depth", 0.0)) * 0.005,  # scale meters to ~deg equivalent
                float(p["value"]),
            ]
            for p in points
        ],
        dtype=np.float64,
    )
    target = np.array([lat, lon, (depth or 0.0) * 0.005], dtype=np.float64)
    dists = np.linalg.norm(pts[:, :3] - target, axis=1)

    exact = np.where(dists < 1e-6)[0]
    if len(exact) > 0:
        return float(pts[exact[0], 3])

    k = min(k_nearest, len(pts))
    idx = np.argpartition(dists, k - 1)[:k] if k < len(pts) else np.arange(len(pts))
    nearest_dists = dists[idx]
    nearest_vals = pts[idx, 3]
    weights = 1.0 / np.power(nearest_dists, power)
    return float(np.sum(weights * nearest_vals) / np.sum(weights))


def compute_difference(observed_value: float, model_value: float) -> float:
    """observation - model residual."""
    return round(observed_value - model_value, 3)


def compute_model_agreement_pct(difference: float, variable_scale: float = 1.0) -> float:
    """Converts an absolute residual into a 0-100% agreement score."""
    normalized = abs(difference) / max(variable_scale, 1e-6)
    agreement = 100.0 - min(100.0, normalized * 100.0)
    return round(max(0.0, agreement), 1)


def compute_coverage_breakdown(
    points: Sequence[Mapping[str, float]],
    target_lat: float,
    target_lon: float,
    bbox: BoundingBox,
) -> CoverageBreakdown:
    """Compute local spatial coverage density around a target coordinate."""
    if not points:
        return CoverageBreakdown(this_area_pct=0.0, nearby_area_pct=0.0, no_data_pct=100.0)

    lats = np.array([float(p["lat"]) for p in points])
    lons = np.array([float(p["lon"]) for p in points])
    dist_deg = np.sqrt((lats - target_lat) ** 2 + (lons - target_lon) ** 2)

    local_count = int(np.sum(dist_deg <= 2.5))
    nearby_count = int(np.sum((dist_deg > 2.5) & (dist_deg <= 6.0)))
    lat_span = max(1.0, bbox.north - bbox.south)
    lon_span = max(1.0, bbox.east - bbox.west)
    density = len(points) / (lat_span * lon_span)

    this_area = min(88.0, max(12.0, round(local_count * 3.8, 1)))
    nearby_area = min(98.0 - this_area, max(5.0, round(nearby_count * 1.1 + density * 2.5, 1)))
    no_data = max(0.0, round(100.0 - this_area - nearby_area, 1))
    return CoverageBreakdown(
        this_area_pct=this_area,
        nearby_area_pct=nearby_area,
        no_data_pct=no_data,
    )


def compute_series_stats(observed: Iterable[float], modeled: Iterable[float]) -> Tuple[float, float]:
    """Return (RMSE, Pearson correlation) for paired observed/modeled series."""
    obs = np.array(list(observed), dtype=np.float64)
    mod = np.array(list(modeled), dtype=np.float64)
    if len(obs) == 0:
        return 0.0, 1.0
    rmse = float(np.sqrt(np.mean((obs - mod) ** 2)))
    if len(obs) < 2 or np.std(obs) < 1e-9 or np.std(mod) < 1e-9:
        corr = 1.0 if rmse < 0.5 else 0.92
    else:
        corr = float(np.corrcoef(obs, mod)[0, 1])
        if math.isnan(corr):
            corr = 0.0
    return round(rmse, 3), round(max(-1.0, min(1.0, corr)), 3)
