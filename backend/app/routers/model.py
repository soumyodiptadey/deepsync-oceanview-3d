"""Endpoints: POST /api/v1/model/subset and POST /api/v1/model/currents."""

from __future__ import annotations

import numpy as np
from fastapi import APIRouter, HTTPException

from app.processing.mock_data import open_model_subset
from app.schemas import (
    CurrentFieldResponse,
    CurrentVectorRequest,
    ModelSubsetRequest,
    ModelSubsetResponse,
    VariableKind,
)
from app.services.datasets import DatasetError, fetch_current_field, fetch_grid_subset

router = APIRouter()


@router.post("/subset", response_model=ModelSubsetResponse)
def get_model_subset(payload: ModelSubsetRequest) -> ModelSubsetResponse:
    if payload.dataset_id != "mock":
        try:
            return ModelSubsetResponse.model_validate(
                fetch_grid_subset(
                    payload.dataset_id,
                    payload.variable,
                    payload.bbox,
                    payload.depth_min,
                    time_offset=payload.time_offset,
                )
            )
        except DatasetError as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc

    try:
        mock_variable = VariableKind(payload.variable)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"Unsupported mock variable: {payload.variable}") from exc

    generated = open_model_subset(
        variable=mock_variable,
        depth_min=payload.depth_min,
        depth_max=payload.depth_max,
        bbox=payload.bbox,
        time_offset=payload.time_offset,
    )
    arr = np.array(generated["values"], dtype=np.float64)
    return ModelSubsetResponse(
        dataset_id="mock",
        dataset_title="Synthetic Indian Ocean 3D Model",
        variable=payload.variable,
        unit=generated["unit"],
        bbox=payload.bbox,
        depth=payload.depth_min,
        time_iso=payload.time_iso,
        available_times=[],
        points=generated["points"],
        min_value=round(float(np.min(arr)), 4) if len(arr) else 0.0,
        max_value=round(float(np.max(arr)), 4) if len(arr) else 0.0,
        mean_value=round(float(np.mean(arr)), 4) if len(arr) else 0.0,
        std_value=round(float(np.std(arr)), 4) if len(arr) else 0.0,
        p05_value=round(float(np.percentile(arr, 5)), 4) if len(arr) else 0.0,
        p95_value=round(float(np.percentile(arr, 95)), 4) if len(arr) else 0.0,
        source_url="local://backend/app/processing/mock_data.py",
        cache_hit=False,
        tls_verified=True,
        source_mode="mock",
    )


@router.post("/currents", response_model=CurrentFieldResponse)
def get_model_currents(payload: CurrentVectorRequest) -> CurrentFieldResponse:
    result = fetch_current_field(
        bbox=payload.bbox,
        depth=payload.depth,
        dataset_id=payload.dataset_id,
        time_offset=payload.time_offset,
    )
    return CurrentFieldResponse.model_validate(result)
