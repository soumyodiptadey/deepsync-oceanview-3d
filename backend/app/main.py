"""
DEEPSYNC - OceanView 3D FastAPI Service
Exposes INCOIS ERDDAP dataset discovery, bounded 3D ocean subsetting,
current velocity fields, Argo float & autonomous glider observations,
model-vs-observation comparison analytics, and SPA static serving when built.
"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.routers import analytics, datasets, model, observations

app = FastAPI(
    title="DEEPSYNC OceanView 3D API",
    description=(
        "Integrated Ocean Model & Observation Platform for INCOIS. "
        "Serves subset volumetric model fields, geostrophic/wind current vectors, "
        "in-situ Argo float & glider observations, and live statistical comparisons."
    ),
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(model.router, prefix="/api/v1/model", tags=["model"])
app.include_router(observations.router, prefix="/api/v1/observations", tags=["observations"])
app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["analytics"])
app.include_router(datasets.router, prefix="/api/v1/datasets", tags=["datasets"])


@app.get("/api/v1/health")
def health_check():
    return {
        "status": "ok",
        "service": "deepsync-oceanview3d-api",
        "version": "2.0.0",
    }


FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"

if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            from fastapi import HTTPException

            raise HTTPException(status_code=404, detail="API route not found")
        candidate = (FRONTEND_DIST / full_path).resolve()
        if full_path and candidate.is_file() and FRONTEND_DIST in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
