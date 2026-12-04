"""Refresh the local metadata mirror for every active INCOIS ERDDAP dataset."""

from __future__ import annotations

import json
import ssl
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[2]
METADATA = ROOT / "datasets" / "metadata"
BASE = "https://erddap.incois.gov.in/erddap"


def download_json(url: str) -> dict:
    request = Request(url, headers={"User-Agent": "DEEPSYNC-Metadata-Sync/1.0"})
    try:
        with urlopen(request, timeout=60, context=ssl.create_default_context()) as response:
            return json.load(response)
    except Exception:
        with urlopen(request, timeout=60, context=ssl._create_unverified_context()) as response:
            return json.load(response)


def main() -> None:
    METADATA.mkdir(parents=True, exist_ok=True)
    catalog_url = (
        f"{BASE}/tabledap/allDatasets.json?"
        "datasetID,title,institution,cdm_data_type,griddap,tabledap"
    )
    catalog = download_json(catalog_url)
    (METADATA / "allDatasets.json").write_text(json.dumps(catalog, indent=2), encoding="utf-8")
    columns = catalog["table"]["columnNames"]
    for values in catalog["table"]["rows"]:
        row = dict(zip(columns, values))
        dataset_id = row["datasetID"]
        if dataset_id == "allDatasets":
            continue
        metadata = download_json(f"{BASE}/info/{dataset_id}/index.json")
        (METADATA / f"{dataset_id}.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
        print(f"updated {dataset_id}")


if __name__ == "__main__":
    main()

