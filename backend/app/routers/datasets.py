"""Dataset catalog and architecture schema endpoints."""

from __future__ import annotations

import json
from pathlib import Path

from fastapi import APIRouter

from app.services.datasets import PROJECT_ROOT, list_datasets

router = APIRouter()


@router.get("")
def get_datasets():
    return list_datasets()


@router.get("/schemas")
def get_data_schemas():
    schemas_dir = PROJECT_ROOT / "data_schemas"
    netcdf_path = schemas_dir / "netcdf_metadata.json"
    postgis_path = schemas_dir / "postgis_schema.sql"
    return {
        "netcdf_metadata": json.loads(netcdf_path.read_text(encoding="utf-8")) if netcdf_path.exists() else {},
        "postgis_sql": postgis_path.read_text(encoding="utf-8") if postgis_path.exists() else "",
    }
