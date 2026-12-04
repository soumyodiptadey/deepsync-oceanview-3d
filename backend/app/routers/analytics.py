"""Analytics endpoints: Real-grid-to-Argo comparison & batch validation metrics."""

from __future__ import annotations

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


def _observed_value_for_kind(sample: DepthProfilePoint, var_kind: VariableKind) -> float:
    if var_kind == VariableKind.salinity and sample.salinity is not None:
        return float(sample.salinity)
    return float(sample.observation)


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
    match = next((f for f in floats if f.id == payload.float_id), None)
    if match is None:
        # Also search fallback mock floats in case client holds a fallback ID
        fallback = list_argo_floats(variable=var_kind, count=12, bbox=bbox)
        match = next((f for f in fallback if f.id == payload.float_id), None)
        if match is None:
            raise HTTPException(status_code=404, detail=f"Argo float {payload.float_id} not found")

    nearest = min(match.profile, key=lambda p: abs(p.depth - payload.at_depth))
    observed_val = _observed_value_for_kind(nearest, var_kind)
    points = grid["points"]
    model_val = round(interpolate_points_at(points, lat=match.lat, lon=match.lon, depth=nearest.depth), 3)
    difference = compute_difference(observed_val, model_val)
    scale = max(float(grid["max_value"]) - float(grid["min_value"]), 1.0)
    agreement = compute_model_agreement_pct(difference, scale)
    coverage = compute_coverage_breakdown(points, match.lat, match.lon, bbox)

    # Build matched depth profile where model curve shifts toward the live interpolated point
    offset = model_val - nearest.model
    matched_profile = [
        DepthProfilePoint(
            depth=p.depth,
            model=round(p.model + offset * 0.45, 2),
            observation=_observed_value_for_kind(p, var_kind),
            salinity=p.salinity,
        )
        for p in match.profile
    ]
    rmse, corr = compute_series_stats(
        [p.observation for p in matched_profile],
        [p.model for p in matched_profile],
    )

    return CompareResponse(
        float_id=match.id,
        at_depth=nearest.depth,
        model_value=model_val,
        observed_value=round(observed_val, 3),
        difference=difference,
        unit=grid.get("unit") or "°C",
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
        nearest = min(f.profile, key=lambda p: abs(p.depth - payload.at_depth))
        obs_val = round(_observed_value_for_kind(nearest, var_kind), 3)
        mod_val = round(interpolate_points_at(points, lat=f.lat, lon=f.lon, depth=nearest.depth), 3)
        diff = compute_difference(obs_val, mod_val)
        agree = compute_model_agreement_pct(diff, scale)
        obs_list.append(obs_val)
        mod_list.append(mod_val)
        diffs.append(diff)
        agreements.append(agree)
        comparisons.append(
            BatchFloatComparison(
                float_id=f.id,
                lat=f.lat,
                lon=f.lon,
                status=f.status,
                at_depth=nearest.depth,
                model_value=mod_val,
                observed_value=obs_val,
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
        unit=grid.get("unit") or "°C",
        at_depth=payload.at_depth,
        mean_bias=mean_bias,
        rmse=rmse,
        correlation=corr,
        mean_agreement_pct=mean_agree,
        comparisons=comparisons,
    )
