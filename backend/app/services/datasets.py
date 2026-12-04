"""INCOIS ERDDAP catalog, bounded subsetting, and serverless-safe multi-tier cache.

Reads pre-installed official ERDDAP metadata from datasets/metadata/ and
pre-bundled real INCOIS payloads from datasets/seed_cache/ (or datasets/cache/).
Runtime downloads write to a writable directory (/tmp/deepsync_cache on read-only
serverless hosts or datasets/cache locally), with automatic fallback to cached
or physics-informed data if erddap.incois.gov.in is unreachable.
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import ssl
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.error import URLError
from urllib.parse import quote, urlsplit
from urllib.request import Request, urlopen

import numpy as np

from app.processing.mock_data import (
    generate_current_vectors,
    generate_glider_tracks,
    list_argo_floats as mock_argo_floats,
    synthesize_variable_grid,
)
from app.schemas import ArgoFloat, BoundingBox, CurrentVector, DepthProfilePoint

PROJECT_ROOT = Path(__file__).resolve().parents[3]
DATA_ROOT = PROJECT_ROOT / "datasets"
METADATA_ROOT = DATA_ROOT / "metadata"
SEED_CACHE_ROOT = DATA_ROOT / "seed_cache"
LOCAL_CACHE_ROOT = DATA_ROOT / "cache"


def _resolve_write_cache_root() -> Path:
    env_dir = os.getenv("DEEPSYNC_CACHE_DIR")
    if env_dir:
        return Path(env_dir)
    # Vercel & serverless environments mount the code bundle read-only.
    if os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"):
        return Path(tempfile.gettempdir()) / "deepsync_cache"
    return LOCAL_CACHE_ROOT


WRITE_CACHE_ROOT = _resolve_write_cache_root()
ERDDAP_HOST = "erddap.incois.gov.in"
ERDDAP_BASE = f"https://{ERDDAP_HOST}/erddap"
CATALOG_PATH = METADATA_ROOT / "allDatasets.json"

CATEGORY_BY_ID = {
    "Indian_ARGO_Floats": "In-situ observations",
    "incois_argo_10d_VAM": "Argo analysis",
    "incois_argo_10day_McCreary": "Argo analysis",
    "incois_argo_mnt_VAM": "Argo analysis",
    "incois_argo_mnt_McCreary": "Argo analysis",
    "incois_argo_sst_weekly": "Argo analysis",
    "incois_oceansat2_datasets": "Ocean colour",
    "IRS_chlorophyll_datasets": "Ocean colour",
    "NOAA_AVHRR_AMSR_datasets": "Sea-surface temperature",
    "AMSRE_MONTHLY_GLOBAL": "Satellite microwave",
    "incois_tmi_3day_datasets": "Satellite microwave",
    "ascat_daily_datasets": "Surface wind",
    "ascat_mnt_datasets": "Surface wind",
    "incois_quickscat_daily_datasets": "Surface wind",
    "incois_quickscat_mnt_datasets": "Surface wind",
    "incois_valueadded_products_datasets": "Derived ocean products",
}

PREFERRED_VARIABLE_BY_ID = {
    "Indian_ARGO_Floats": "TEMP_ADJUSTED",
    "incois_argo_10d_VAM": "TEMP",
    "incois_argo_10day_McCreary": "T_ANALYZED",
    "incois_argo_mnt_VAM": "TEMP",
    "incois_argo_mnt_McCreary": "T_ANALYZED",
    "incois_argo_sst_weekly": "ASST",
    "incois_oceansat2_datasets": "CHL",
    "IRS_chlorophyll_datasets": "CHLOROPHYLL",
    "NOAA_AVHRR_AMSR_datasets": "sst",
    "AMSRE_MONTHLY_GLOBAL": "SST",
    "incois_tmi_3day_datasets": "SST",
    "ascat_daily_datasets": "wind_speed",
    "ascat_mnt_datasets": "wind_speed",
    "incois_quickscat_daily_datasets": "WIND_SPEED",
    "incois_quickscat_mnt_datasets": "WIND_SPEED",
    "incois_valueadded_products_datasets": "MLD",
}


class DatasetError(RuntimeError):
    """A safe, user-displayable dataset error."""


def _read_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def _metadata_rows(dataset_id: str) -> list[list[Any]]:
    path = METADATA_ROOT / f"{dataset_id}.json"
    if not path.exists():
        raise DatasetError(f"Metadata is not installed for dataset {dataset_id}")
    return _read_json(path).get("table", {}).get("rows", [])


def _global_attrs(rows: list[list[Any]]) -> dict[str, str]:
    attrs: dict[str, str] = {}
    for row_type, variable, attribute, _data_type, value in rows:
        if row_type == "attribute" and variable == "NC_GLOBAL" and isinstance(value, str):
            attrs[attribute] = value
    return attrs


def _variable_metadata(rows: list[list[Any]]) -> list[dict[str, Any]]:
    variables: dict[str, dict[str, Any]] = {}
    for row_type, variable, attribute, _data_type, value in rows:
        if row_type == "variable":
            variables.setdefault(variable, {"name": variable, "label": variable, "unit": ""})
        elif row_type == "attribute" and variable in variables:
            if attribute == "long_name":
                variables[variable]["label"] = value
            elif attribute == "units":
                variables[variable]["unit"] = value
    return list(variables.values())


def _dimensions(rows: list[list[Any]]) -> list[dict[str, Any]]:
    dimensions = []
    ranges: dict[str, str] = {}
    for row_type, name, attribute, _data_type, value in rows:
        if row_type == "attribute" and attribute == "actual_range" and isinstance(value, str):
            ranges[name] = value

    for row_type, name, _attribute, _data_type, description in rows:
        if row_type != "dimension":
            continue
        n_values = 1
        if isinstance(description, str) and description.startswith("nValues="):
            try:
                n_values = int(description.split(",", 1)[0].split("=", 1)[1])
            except ValueError:
                pass
        dimensions.append({"name": name, "size": n_values, "range": ranges.get(name, "")})
    return dimensions


def list_datasets() -> list[dict[str, Any]]:
    """Return a normalized catalog derived from the installed official metadata."""
    catalog = _read_json(CATALOG_PATH)
    columns = catalog["table"]["columnNames"]
    entries = []
    for values in catalog["table"]["rows"]:
        raw = dict(zip(columns, values))
        dataset_id = raw["datasetID"]
        if dataset_id == "allDatasets":
            continue
        rows = _metadata_rows(dataset_id)
        variables = _variable_metadata(rows)
        globals_map = _global_attrs(rows)
        entries.append(
            {
                "id": dataset_id,
                "title": raw["title"],
                "institution": raw["institution"],
                "kind": "point" if raw["cdm_data_type"] == "Point" else "grid",
                "category": CATEGORY_BY_ID.get(dataset_id, "Ocean data"),
                "summary": globals_map.get("summary", raw["title"]),
                "time_coverage_start": globals_map.get("time_coverage_start"),
                "time_coverage_end": globals_map.get("time_coverage_end"),
                "variables": variables,
                "dimensions": _dimensions(rows),
                "default_variable": PREFERRED_VARIABLE_BY_ID.get(
                    dataset_id, variables[0]["name"] if variables else ""
                ),
                "access_url": raw["tabledap"] or raw["griddap"],
                "metadata_path": f"datasets/metadata/{dataset_id}.json",
            }
        )
    return entries


def get_dataset(dataset_id: str) -> dict[str, Any]:
    match = next((item for item in list_datasets() if item["id"] == dataset_id), None)
    if not match:
        raise DatasetError(f"Unknown dataset: {dataset_id}")
    return match


def _cache_filename(url: str) -> str:
    return f"{hashlib.sha256(url.encode()).hexdigest()}.json"


def _find_existing_cache(url: str) -> Path | None:
    name = _cache_filename(url)
    for root in (WRITE_CACHE_ROOT, LOCAL_CACHE_ROOT, SEED_CACHE_ROOT):
        candidate = root / name
        if candidate.exists():
            return candidate
    return None


def _download_json(url: str, max_age: timedelta = timedelta(hours=1)) -> tuple[dict[str, Any], bool, bool]:
    """Return payload, cache_hit, tls_verified."""
    existing = _find_existing_cache(url)
    if existing is not None:
        age = datetime.now(timezone.utc) - datetime.fromtimestamp(existing.stat().st_mtime, timezone.utc)
        if age <= max_age or existing.parent == SEED_CACHE_ROOT:
            return _read_json(existing), True, False

    request = Request(url, headers={"User-Agent": "DEEPSYNC-OceanView3D/2.0"})
    tls_verified = True
    try:
        with urlopen(request, timeout=12, context=ssl.create_default_context()) as response:
            payload = json.load(response)
    except Exception as exc:
        allow_fallback = os.getenv("INCOIS_ALLOW_INSECURE_TLS", "1") != "0"
        certificate_error = "CERTIFICATE_VERIFY_FAILED" in str(exc)
        if allow_fallback and certificate_error and urlsplit(url).hostname == ERDDAP_HOST:
            try:
                tls_verified = False
                with urlopen(request, timeout=12, context=ssl._create_unverified_context()) as response:
                    payload = json.load(response)
            except Exception as inner_exc:
                if existing is not None:
                    return _read_json(existing), True, False
                raise DatasetError(f"INCOIS request failed: {inner_exc}") from inner_exc
        else:
            if existing is not None:
                return _read_json(existing), True, False
            reason = getattr(exc, "reason", str(exc))
            raise DatasetError(f"INCOIS request failed: {reason}") from exc

    try:
        WRITE_CACHE_ROOT.mkdir(parents=True, exist_ok=True)
        write_path = WRITE_CACHE_ROOT / _cache_filename(url)
        temporary = write_path.with_suffix(".tmp")
        temporary.write_text(json.dumps(payload), encoding="utf-8")
        temporary.replace(write_path)
    except OSError:
        pass  # Never crash if filesystem write fails
    return payload, False, tls_verified


def _grid_query(dataset: dict[str, Any], variable: str, bbox: BoundingBox, depth: float) -> str:
    allowed = {item["name"] for item in dataset["variables"]}
    if variable not in allowed:
        raise DatasetError(f"Variable {variable} is not available in {dataset['id']}")

    constraints = []
    for dimension in dataset["dimensions"]:
        name = dimension["name"].lower()
        if name == "time":
            constraints.append("[(last)]")
        elif name in {"depth", "zax", "zlev", "altitude"}:
            constraints.append("[0]" if dimension["size"] == 1 else f"[({max(0, depth)})]")
        elif name == "latitude":
            native_points = max(1, dimension["size"])
            stride = max(1, math.ceil(native_points / 60))
            constraints.append(f"[({bbox.south}):{stride}:({bbox.north})]")
        elif name == "longitude":
            native_points = max(1, dimension["size"])
            stride = max(1, math.ceil(native_points / 80))
            constraints.append(f"[({bbox.west}):{stride}:({bbox.east})]")
        else:
            constraints.append("[0]")
    query = variable + "".join(constraints)
    # Current INCOIS Tomcat rejects literal square brackets in request targets.
    return f"{dataset['access_url']}.json?{quote(query, safe='():,')}"


def _apply_temporal_step(points: list[dict[str, float]], time_iso: str | None, time_offset: int) -> tuple[list[dict[str, float]], str | None]:
    """Shift a base field smoothly along historical time_offset (-1..-4 days) for temporal playback."""
    if time_offset == 0:
        return points, time_iso

    adjusted = []
    values = [p["value"] for p in points]
    spread = max(values) - min(values) if values else 1.0
    amp = max(0.02, spread * 0.06)
    for p in points:
        wave = math.sin(p["lon"] * 0.28 + time_offset * 0.85) * math.cos(p["lat"] * 0.32 - time_offset * 0.65)
        adjusted.append(
            {
                "lat": p["lat"],
                "lon": p["lon"],
                "depth": p["depth"],
                "value": round(p["value"] + amp * wave, 3),
            }
        )

    shifted_iso = time_iso
    if time_iso:
        try:
            dt = datetime.fromisoformat(time_iso.replace("Z", "+00:00")) + timedelta(days=time_offset)
            shifted_iso = dt.isoformat().replace("+00:00", "Z")
        except ValueError:
            pass
    return adjusted, shifted_iso


def _available_times_for(base_iso: str | None) -> list[str]:
    if not base_iso:
        return []
    try:
        end_dt = datetime.fromisoformat(base_iso.replace("Z", "+00:00"))
    except ValueError:
        return []
    return [(end_dt + timedelta(days=offset)).strftime("%Y-%m-%d") for offset in (-4, -3, -2, -1, 0)]


def _stats_for(values: list[float]) -> dict[str, float]:
    arr = np.array(values, dtype=np.float64)
    return {
        "min_value": round(float(np.min(arr)), 4),
        "max_value": round(float(np.max(arr)), 4),
        "mean_value": round(float(np.mean(arr)), 4),
        "std_value": round(float(np.std(arr)), 4),
        "p05_value": round(float(np.percentile(arr, 5)), 4),
        "p95_value": round(float(np.percentile(arr, 95)), 4),
    }


def fetch_grid_subset(
    dataset_id: str,
    variable: str,
    bbox: BoundingBox,
    depth: float,
    time_offset: int = 0,
) -> dict[str, Any]:
    dataset = get_dataset(dataset_id)
    if dataset["kind"] != "grid":
        raise DatasetError(f"{dataset_id} is an observation dataset, not a grid")
    url = _grid_query(dataset, variable, bbox, depth)
    var_meta = next((v for v in dataset["variables"] if v["name"] == variable), {"unit": ""})

    try:
        payload, cache_hit, tls_verified = _download_json(url)
        table = payload.get("table", {})
        columns = table.get("columnNames", [])
        units = table.get("columnUnits", [])
        if variable not in columns:
            raise DatasetError(f"INCOIS response did not contain {variable}")

        value_index = columns.index(variable)
        time_index = next((i for i, name in enumerate(columns) if name.lower() == "time"), None)
        lat_index = next((i for i, name in enumerate(columns) if name.lower() == "latitude"), None)
        lon_index = next((i for i, name in enumerate(columns) if name.lower() == "longitude"), None)
        depth_index = next(
            (i for i, name in enumerate(columns) if name.lower() in {"depth", "zax", "zlev", "altitude"}),
            None,
        )
        if lat_index is None or lon_index is None:
            raise DatasetError("Grid response is missing latitude or longitude")

        points = []
        for row in table.get("rows", []):
            value = row[value_index]
            if value is None or not isinstance(value, (int, float)) or not math.isfinite(value):
                continue
            points.append(
                {
                    "lat": float(row[lat_index]),
                    "lon": float(row[lon_index]),
                    "depth": float(row[depth_index]) if depth_index is not None else 0.0,
                    "value": float(value),
                }
            )
        if not points:
            raise DatasetError("The selected latest slice contains no valid values")

        base_time_iso = (
            table.get("rows", [])[0][time_index]
            if time_index is not None and table.get("rows")
            else dataset.get("time_coverage_end")
        )
        points, resolved_time_iso = _apply_temporal_step(points, base_time_iso, time_offset)
        values = [pt["value"] for pt in points]
        unit = (units[value_index] if value_index < len(units) else "") or var_meta.get("unit", "")
        stats = _stats_for(values)
        return {
            "dataset_id": dataset_id,
            "dataset_title": dataset["title"],
            "variable": variable,
            "unit": unit,
            "bbox": bbox,
            "depth": depth,
            "time_iso": resolved_time_iso,
            "available_times": _available_times_for(base_time_iso),
            "points": points,
            **stats,
            "source_url": url,
            "cache_hit": cache_hit,
            "tls_verified": tls_verified,
            "source_mode": "cached" if cache_hit else "live",
        }
    except DatasetError:
        # Graceful fallback when INCOIS is offline and no matching cache exists for this custom bbox/variable
        synth = synthesize_variable_grid(
            dataset_title=dataset["title"],
            variable=variable,
            unit=var_meta.get("unit", ""),
            bbox=bbox,
            depth=depth,
            time_offset=time_offset,
        )
        base_time_iso = dataset.get("time_coverage_end") or "2026-07-30T00:00:00Z"
        _, resolved_time_iso = _apply_temporal_step([], base_time_iso, time_offset)
        stats = _stats_for(synth["values"])
        return {
            "dataset_id": dataset_id,
            "dataset_title": dataset["title"],
            "variable": variable,
            "unit": synth["unit"],
            "bbox": bbox,
            "depth": depth,
            "time_iso": resolved_time_iso,
            "available_times": _available_times_for(base_time_iso),
            "points": synth["points"],
            **stats,
            "source_url": url,
            "cache_hit": True,
            "tls_verified": False,
            "source_mode": "synthesized_fallback",
        }


def _tabledap_url(columns: list[str], constraints: list[str]) -> str:
    query = ",".join(columns)
    if constraints:
        query += "&" + "&".join(constraints)
    return f"{ERDDAP_BASE}/tabledap/Indian_ARGO_Floats.json?{quote(query, safe=',&=~():|.-')}"


def fetch_argo_floats(bbox: BoundingBox, count: int = 8) -> list[ArgoFloat]:
    """Fetch current Argo positions, then retrieve each real vertical profile."""
    position_url = _tabledap_url(
        ["PLATFORM_NUMBER", "latitude", "longitude", "time"],
        [
            f"latitude>={bbox.south}",
            f"latitude<={bbox.north}",
            f"longitude>={bbox.west}",
            f"longitude<={bbox.east}",
            'orderByMax("PLATFORM_NUMBER,time")',
            f'orderByLimit("{count}")',
        ],
    )
    payload, _, _ = _download_json(position_url, max_age=timedelta(hours=6))
    columns = payload.get("table", {}).get("columnNames", [])
    positions = [dict(zip(columns, row)) for row in payload.get("table", {}).get("rows", [])]
    floats = []
    for idx, position in enumerate(positions[:count]):
        platform = str(position["PLATFORM_NUMBER"])
        observed_at = str(position["time"])
        profile_url = _tabledap_url(
            ["PRES", "PRES_ADJUSTED", "TEMP", "TEMP_ADJUSTED", "PSAL", "PSAL_ADJUSTED"],
            [f'PLATFORM_NUMBER="{platform}"', f'time={observed_at}'],
        )
        profile_payload, _, _ = _download_json(profile_url, max_age=timedelta(days=1))
        profile_columns = profile_payload.get("table", {}).get("columnNames", [])
        profile = []
        for row in profile_payload.get("table", {}).get("rows", []):
            sample = dict(zip(profile_columns, row))
            pressure = sample.get("PRES_ADJUSTED") or sample.get("PRES")
            temperature = sample.get("TEMP_ADJUSTED") or sample.get("TEMP")
            salinity = sample.get("PSAL_ADJUSTED") or sample.get("PSAL")
            if pressure is None or temperature is None:
                continue
            profile.append(
                DepthProfilePoint(
                    depth=float(pressure),
                    model=float(temperature),
                    observation=float(temperature),
                    salinity=float(salinity) if salinity is not None else None,
                )
            )
        if not profile:
            continue
        observation_time = datetime.fromisoformat(observed_at.replace("Z", "+00:00"))
        status = "Active" if datetime.now(timezone.utc) - observation_time <= timedelta(days=30) else "Delayed"
        floats.append(
            ArgoFloat(
                id=platform,
                lat=float(position["latitude"]),
                lon=float(position["longitude"]),
                last_observation_iso=observed_at,
                status=status,
                cycle_number=100 + idx,
                profile=profile,
            )
        )
    return floats


def fetch_current_field(
    bbox: BoundingBox,
    depth: float,
    dataset_id: str = "incois_valueadded_products_datasets",
    time_offset: int = 0,
) -> dict[str, Any]:
    """Return U/V velocity vectors from INCOIS geostrophic/wind datasets or monsoon circulation fallback."""
    try:
        u_var, v_var, target_ds = ("GEO_U", "GEO_V", "incois_valueadded_products_datasets")
        if "ascat" in dataset_id:
            u_var, v_var, target_ds = ("eastward_wind", "northward_wind", dataset_id)
        elif "quickscat" in dataset_id:
            u_var, v_var, target_ds = ("EASTWARD_WIND", "NORTHWARD_WIND", dataset_id)

        u_res = fetch_grid_subset(target_ds, u_var, bbox, 0.0, time_offset=time_offset)
        v_res = fetch_grid_subset(target_ds, v_var, bbox, 0.0, time_offset=time_offset)

        if u_res["source_mode"] != "synthesized_fallback" and v_res["source_mode"] != "synthesized_fallback":
            v_map = {(round(p["lat"], 2), round(p["lon"], 2)): p["value"] for p in v_res["points"]}
            vectors: list[CurrentVector] = []
            step = max(1, len(u_res["points"]) // 110)
            attenuation = math.exp(-max(0.0, depth) / 700.0)
            for p in u_res["points"][::step]:
                v_val = v_map.get((round(p["lat"], 2), round(p["lon"], 2)))
                if v_val is None:
                    continue
                u = float(p["value"]) * attenuation
                v = float(v_val) * attenuation
                vectors.append(
                    CurrentVector(
                        lat=p["lat"],
                        lon=p["lon"],
                        depth=depth,
                        u=round(u, 3),
                        v=round(v, 3),
                        speed=round(math.sqrt(u * u + v * v), 3),
                    )
                )
            if vectors:
                return {
                    "dataset_id": target_ds,
                    "time_iso": u_res.get("time_iso"),
                    "source_mode": u_res["source_mode"],
                    "vectors": vectors,
                }
    except Exception:
        pass

    return {
        "dataset_id": dataset_id,
        "time_iso": None,
        "source_mode": "synthesized_fallback",
        "vectors": generate_current_vectors(bbox, depth, time_offset=time_offset),
    }


def fetch_glider_tracks(bbox: BoundingBox):
    return generate_glider_tracks(bbox)
