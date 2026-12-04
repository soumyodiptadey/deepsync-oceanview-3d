# DEEPSYNC datasets

This directory is the local catalog and bounded cache for external ocean data.
It intentionally does **not** mirror complete upstream archives.

- `metadata/` contains the official ERDDAP catalog response and one metadata
  record for every dataset exposed by the INCOIS ERDDAP server.
- `cache/` is populated on demand by the FastAPI service. Each entry is a
  small geographic/depth subset requested by the UI.

The backend only accepts dataset IDs and variables found in these metadata
records. Remote requests are constrained to the configured Indian Ocean
bounding box and downsampled to keep browser payloads manageable.

Refresh the metadata with:

```bash
python backend/scripts/sync_incois_metadata.py
```

INCOIS ERDDAP currently presents an incomplete TLS chain in some development
environments. The sync script and runtime connector try normal certificate
verification first, and only retry without verification for the exact host
`erddap.incois.gov.in`. Set `INCOIS_ALLOW_INSECURE_TLS=0` to disable that
host-specific fallback.

