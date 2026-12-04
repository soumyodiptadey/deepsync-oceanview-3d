# DEEPSYNC — OceanView 3D

OceanView 3D is an integrated Indian Ocean intelligence platform built with React Three Fiber, Tailwind CSS, and FastAPI, consuming official INCOIS ERDDAP metadata and datasets.

## Features

- **3D WebGL Ocean Explorer**: Interactive bounding volume with Indian Ocean coastline overlays, 5th–95th percentile heat-colored data cells, selectable colormaps (`thermal`, `viridis`, `chlorophyll`), volumetric shader fallback, depth axis (`0–2,000 m`), and interactive `Select & Probe`, `Pan`, `Recenter`, and `3D Distance Measure` tools.
- **16 Official INCOIS ERDDAP Sources + Synthetic 3D Model**: Full metadata catalog (`datasets/metadata/`) with pre-bundled seed snapshots (`datasets/seed_cache/`), live ERDDAP fetch with writable cache, and physics-informed fallback.
- **U/V-Driven Current Particles & Autonomous Gliders**: Real-time current advection driven by geostrophic (`GEO_U`/`GEO_V`) or wind vectors, plus 3D sawtooth glider dive tracks (`SG-642`, `SL-418`, `SP-109`).
- **Temporal Playback & Multi-Region Selection**: Step and scrub across temporal slices (`T-4` to `Latest`), switch between Indian Ocean sub-basins or custom coordinates, and export active slices to CSV.
- **Compare & Catalog Workbenches**: Multi-float statistical validation (`RMSE`, `Mean Bias`, `Pearson r`, scatter & residual charts) and searchable ERDDAP dataset + Zarr/PostGIS schema explorer.

## Local Development

### Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

## Validation

```powershell
# Backend tests
$env:PYTHONPATH="backend"; python -m unittest discover -s backend/tests

# Frontend type-check & production build
cd frontend; npm run build
```
