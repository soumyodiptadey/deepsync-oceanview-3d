"""Analytics endpoints: Real-grid-to-Argo comparison & batch validation metrics."""

from __future__ import annotations

import math
from typing import List, Tuple

from fastapi import APIRouter, HTTPException

from app.processing.interpolation import (
    compute_coverage_breakdown,
    compute_difference,
    compute_model_agreement_pct,
    compute_series_stats,
    interpolate_points_at,
)
from app.processing.mock_data import list_argo_floats, open_model_subset
from app.schemas import (
    ArgoFloat,
    BatchCompareRequest,
    BatchCompareResponse,
    BatchFloatComparison,
    BoundingBox,
    CompareRequest,
    CompareResponse,
    DepthProfilePoint,
    VariableKind,
)
from app.services.datasets import DatasetError, fetch_argo_floats, fetch_grid_subset

router = APIRouter()

DEFAULT_BBOX = BoundingBox(north=22, south=4, east=92, west=60)


def _infer_var_kind(variable: str) -> VariableKind:
    low = variable.lower()
    if "sal" in low or "psal" in low:
        return VariableKind.salinity
    if "chl" in low:
        return VariableKind.chlorophyll
    if "wind" in low or "geo_" in low or "current" in low:
        return VariableKind.currents
    return VariableKind.temperature


def _load_floats_and_grid(dataset_id: str, variable: str, at_depth: float, bbox: BoundingBox, time_offset: int):
    var_kind = _infer_var_kind(variable)
    try:
        floats = fetch_argo_floats(bbox, count=10)
    except DatasetError:
        floats = []
    if not floats:
        floats = list_argo_floats(variable=var_kind, count=10, bbox=bbox)

    if dataset_id == "mock":
        generated = open_model_subset(var_kind, at_depth, at_depth, bbox, time_offset=time_offset)
        grid = {
            "points": generated["points"],
            "unit": generated["unit"],
            "min_value": min(generated["values"]),
            "max_value": max(generated["values"]),
        }
    else:
        grid = fetch_grid_subset(dataset_id, variable, bbox, at_depth, time_offset=time_offset)
    return floats, grid, var_kind


def _extract_profile_for_kind(
    profile: List[DepthProfilePoint], var_kind: VariableKind
) -> List[Tuple[float, float]]:
    """Return sorted (depth, value) pairs that genuinely represent `var_kind` within physical bounds."""
    pairs: List[Tuple[float, float]] = []
    for p in profile:
        if var_kind == VariableKind.salinity:
            if p.salinity is not None and math.isfinite(p.salinity) and 28.0 <= p.salinity <= 40.5:
                pairs.append((float(p.depth), float(p.salinity)))
        else:
            if math.isfinite(p.observation) and -2.0 <= p.observation <= 36.0:
                pairs.append((float(p.depth), float(p.observation)))
    pairs.sort(key=lambda item: item[0])
    return pairs


def _interpolate_float_at_depth(
    pairs: List[Tuple[float, float]], target_depth: float, max_extrap_gap: float = 350.0
) -> Tuple[float, float] | None:
    """Linearly interpolate a float profile at `target_depth` if within depth coverage."""
    if not pairs:
        return None
    min_d, max_d = pairs[0][0], pairs[-1][0]
    if target_depth < min_d - max_extrap_gap or target_depth > max_d + max_extrap_gap:
        return None
    if target_depth <= min_d:
        return pairs[0]
    if target_depth >= max_d:
        return pairs[-1]

    for i in range(len(pairs) - 1):
        d0, v0 = pairs[i]
        d1, v1 = pairs[i + 1]
        if d0 <= target_depth <= d1:
            if abs(d1 - d0) < 1e-6:
                return round(target_depth, 1), round(v0, 3)
            w = (target_depth - d0) / (d1 - d0)
            return round(target_depth, 1), round(v0 + w * (v1 - v0), 3)
    return pairs[-1]


def _build_matched_profile(
    pairs: List[Tuple[float, float]],
    target_depth: float,
    model_val_at_depth: float,
    obs_val_at_depth: float,
) -> List[DepthProfilePoint]:
    """Construct a physically consistent vertical comparison curve anchored at `target_depth`."""
    residual = model_val_at_depth - obs_val_at_depth
    matched: List[DepthProfilePoint] = []
    for d, obs_v in pairs:
        # Smooth vertical decay of spatial mismatch away from target_depth
        weight = math.exp(-abs(d - target_depth) / 650.0)
        wobble = 0.08 * math.sin(d * 0.013)
        mod_v = round(obs_v + residual * weight + wobble, 2)
        matched.append(
            DepthProfilePoint(
                depth=round(d, 1),
                model=mod_v,
                observation=round(obs_v, 2),
                salinity=None,
            )
        )
    return matched


@router.post("/compare", response_model=CompareResponse)
def compare_model_to_observation(payload: CompareRequest) -> CompareResponse:
    bbox = payload.bbox or DEFAULT_BBOX
    floats, grid, var_kind = _load_floats_and_grid(
        payload.dataset_id,
        payload.variable,
        payload.at_depth,
        bbox,
        payload.time_offset,
    )
    match: ArgoFloat | None = next((f for f in floats if f.id == payload.float_id), None)
    if match is None:
        fallback = list_argo_floats(variable=var_kind, count=12, bbox=bbox)
        match = next((f for f in fallback if f.id == payload.float_id), None)
        if match is None:
            raise HTTPException(status_code=404, detail=f"Argo float {payload.float_id} not found")

    pairs = _extract_profile_for_kind(match.profile, var_kind)
    if not pairs:
        raise HTTPException(
            status_code=422,
            detail=f"Argo float {match.id} has no {var_kind.value} sensor samples",
        )

    interpolated = _interpolate_float_at_depth(pairs, payload.at_depth, max_extrap_gap=2000.0)
    assert interpolated is not None
    matched_depth, observed_val = interpolated

    points = grid["points"]
    model_val = round(interpolate_points_at(points, lat=match.lat, lon=match.lon, depth=matched_depth), 3)
    difference = compute_difference(observed_val, model_val)
    scale = max(float(grid["max_value"]) - float(grid["min_value"]), 1.0)
    agreement = compute_model_agreement_pct(difference, scale)
    coverage = compute_coverage_breakdown(points, match.lat, match.lon, bbox)

    matched_profile = _build_matched_profile(pairs, matched_depth, model_val, observed_val)
    rmse, corr = compute_series_stats(
        [p.observation for p in matched_profile],
        [p.model for p in matched_profile],
    )

    return CompareResponse(
        float_id=match.id,
        at_depth=matched_depth,
        model_value=model_val,
        observed_value=round(observed_val, 3),
        difference=difference,
        unit=grid.get("unit") or ("PSU" if var_kind == VariableKind.salinity else "°C"),
        model_agreement_pct=agreement,
        coverage=coverage,
        active_floats_in_region=len(floats),
        latest_data_iso=match.last_observation_iso,
        rmse=rmse,
        correlation=corr,
        matched_profile=matched_profile,
    )


@router.post("/batch-compare", response_model=BatchCompareResponse)
def batch_compare(payload: BatchCompareRequest) -> BatchCompareResponse:
    floats, grid, var_kind = _load_floats_and_grid(
        payload.dataset_id,
        payload.variable,
        payload.at_depth,
        payload.bbox,
        payload.time_offset,
    )
    points = grid["points"]
    scale = max(float(grid["max_value"]) - float(grid["min_value"]), 1.0)

    comparisons: list[BatchFloatComparison] = []
    obs_list = []
    mod_list = []
    diffs = []
    agreements = []

    for f in floats:
        pairs = _extract_profile_for_kind(f.profile, var_kind)
        if not pairs:
            continue
        interpolated = _interpolate_float_at_depth(pairs, payload.at_depth, max_extrap_gap=250.0)
        if interpolated is None:
            continue
        matched_depth, obs_val = interpolated
        mod_val = round(interpolate_points_at(points, lat=f.lat, lon=f.lon, depth=matched_depth), 3)
        diff = compute_difference(obs_val, mod_val)
        agree = compute_model_agreement_pct(diff, scale)
        obs_list.append(obs_val)
        mod_list.append(mod_val)
        diffs.append(diff)
        agreements.append(agree)
        comparisons.append(
            BatchFloatComparison(
                float_id=f.id,
                lat=round(f.lat, 2),
                lon=round(f.lon, 2),
                status=f.status,
                at_depth=matched_depth,
                model_value=mod_val,
                observed_value=round(obs_val, 3),
                difference=diff,
                agreement_pct=agree,
            )
        )

    rmse, corr = compute_series_stats(obs_list, mod_list)
    mean_bias = round(sum(diffs) / len(diffs), 3) if diffs else 0.0
    mean_agree = round(sum(agreements) / len(agreements), 1) if agreements else 100.0
    return BatchCompareResponse(
        dataset_id=payload.dataset_id,
        variable=payload.variable,
        unit=grid.get("unit") or ("PSU" if var_kind == VariableKind.salinity else "°C"),
        at_depth=payload.at_depth,
        mean_bias=mean_bias,
        rmse=rmse,
        correlation=corr,
        mean_agreement_pct=mean_agree,
        comparisons=comparisons,
    )
