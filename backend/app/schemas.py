"""Pydantic request/response schemas for the DEEPSYNC OceanView 3D API."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, Field


class VariableKind(str, Enum):
    temperature = "temperature"
    salinity = "salinity"
    currents = "currents"
    chlorophyll = "chlorophyll"


class BoundingBox(BaseModel):
    north: float = Field(..., ge=-90, le=90, description="Northern latitude bound")
    south: float = Field(..., ge=-90, le=90, description="Southern latitude bound")
    east: float = Field(..., ge=-180, le=180, description="Eastern longitude bound")
    west: float = Field(..., ge=-180, le=180, description="Western longitude bound")


class ModelSubsetRequest(BaseModel):
    dataset_id: str = "mock"
    variable: str
    depth_min: float = Field(0, ge=0, le=6000)
    depth_max: float = Field(2000, ge=0, le=6000)
    bbox: BoundingBox
    time_iso: datetime
    time_offset: int = Field(0, ge=-10, le=0, description="Steps back from latest ERDDAP slice (0 = latest)")


class GridPoint(BaseModel):
    lat: float
    lon: float
    depth: float
    value: float


class ModelSubsetResponse(BaseModel):
    dataset_id: str
    dataset_title: str
    variable: str
    unit: str
    bbox: BoundingBox
    depth: float
    time_iso: Optional[datetime] = None
    available_times: List[str] = Field(default_factory=list)
    points: List[GridPoint]
    min_value: float
    max_value: float
    mean_value: float
    std_value: float
    p05_value: float
    p95_value: float
    source_url: str
    cache_hit: bool = False
    tls_verified: bool = True
    source_mode: str = "live"  # live | cached | synthesized_fallback | mock


class CurrentVectorRequest(BaseModel):
    dataset_id: str = "incois_valueadded_products_datasets"
    depth: float = Field(0, ge=0, le=6000)
    bbox: BoundingBox
    time_offset: int = Field(0, ge=-10, le=0)


class CurrentVector(BaseModel):
    lat: float
    lon: float
    depth: float
    u: float
    v: float
    speed: float


class CurrentFieldResponse(BaseModel):
    dataset_id: str
    time_iso: Optional[str] = None
    source_mode: str = "live"
    vectors: List[CurrentVector]


class DepthProfilePoint(BaseModel):
    depth: float
    model: float
    observation: float
    salinity: Optional[float] = None


class ArgoFloat(BaseModel):
    id: str
    lat: float
    lon: float
    last_observation_iso: datetime
    status: str
    cycle_number: int = 1
    profile: List[DepthProfilePoint]


class GliderWaypoint(BaseModel):
    lat: float
    lon: float
    depth: float
    time_iso: str
    temperature: float
    salinity: float
    chlorophyll: float


class GliderTrack(BaseModel):
    id: str
    name: str
    agency: str
    status: str
    battery_pct: int
    waypoints: List[GliderWaypoint]


class CompareRequest(BaseModel):
    float_id: str
    at_depth: float
    variable: str = "temperature"
    dataset_id: str = "incois_argo_10d_VAM"
    bbox: Optional[BoundingBox] = None
    time_offset: int = 0


class BatchCompareRequest(BaseModel):
    dataset_id: str = "incois_argo_10d_VAM"
    variable: str = "TEMP"
    at_depth: float = Field(500, ge=0, le=2000)
    bbox: BoundingBox
    time_offset: int = 0


class CoverageBreakdown(BaseModel):
    this_area_pct: float
    nearby_area_pct: float
    no_data_pct: float


class CompareResponse(BaseModel):
    float_id: str
    at_depth: float
    model_value: float
    observed_value: float
    difference: float = Field(
        ..., description="observation - model. Reflects spatial/temporal mismatch, not raw model error."
    )
    unit: str
    model_agreement_pct: float
    coverage: CoverageBreakdown
    active_floats_in_region: int
    latest_data_iso: datetime
    rmse: float = 0.0
    correlation: float = 1.0
    matched_profile: List[DepthProfilePoint] = Field(default_factory=list)


class BatchFloatComparison(BaseModel):
    float_id: str
    lat: float
    lon: float
    status: str
    at_depth: float
    model_value: float
    observed_value: float
    difference: float
    agreement_pct: float


class BatchCompareResponse(BaseModel):
    dataset_id: str
    variable: str
    unit: str
    at_depth: float
    mean_bias: float
    rmse: float
    correlation: float
    mean_agreement_pct: float
    comparisons: List[BatchFloatComparison]
