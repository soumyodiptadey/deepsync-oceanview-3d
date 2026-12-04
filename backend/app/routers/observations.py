"""Observation endpoints: Argo floats and autonomous underwater glider tracks."""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, HTTPException, Query

from app.processing.mock_data import list_argo_floats
from app.schemas import ArgoFloat, BoundingBox, GliderTrack, VariableKind
from app.services.datasets import DatasetError, fetch_argo_floats, fetch_glider_tracks

router = APIRouter()


@router.get("/argo", response_model=List[ArgoFloat])
def get_argo_floats(
    variable: VariableKind = Query(VariableKind.temperature),
    count: int = Query(10, ge=1, le=20),
    dataset_id: str = Query("Indian_ARGO_Floats"),
    fallback_mock: bool = Query(True),
    north: float = Query(22.0, ge=-90, le=90),
    south: float = Query(4.0, ge=-90, le=90),
    east: float = Query(92.0, ge=-180, le=180),
    west: float = Query(60.0, ge=-180, le=180),
) -> List[ArgoFloat]:
    bbox = BoundingBox(north=north, south=south, east=east, west=west)
    if dataset_id == "mock":
        return list_argo_floats(variable=variable, count=count, bbox=bbox)
    if dataset_id != "Indian_ARGO_Floats":
        raise HTTPException(status_code=400, detail="Only Indian_ARGO_Floats is a profile source")
    try:
        floats = fetch_argo_floats(bbox, count=count)
        if floats:
            return floats
        raise DatasetError("INCOIS returned no usable Argo profiles")
    except DatasetError as exc:
        if fallback_mock:
            return list_argo_floats(variable=variable, count=count, bbox=bbox)
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/gliders", response_model=List[GliderTrack])
def get_glider_tracks(
    north: float = Query(22.0, ge=-90, le=90),
    south: float = Query(4.0, ge=-90, le=90),
    east: float = Query(92.0, ge=-180, le=180),
    west: float = Query(60.0, ge=-180, le=180),
) -> List[GliderTrack]:
    bbox = BoundingBox(north=north, south=south, east=east, west=west)
    return fetch_glider_tracks(bbox)
