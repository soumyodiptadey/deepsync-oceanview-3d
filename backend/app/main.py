"""
DEEPSYNC - OceanView 3D FastAPI Service
Exposes INCOIS ERDDAP dataset discovery, bounded 3D ocean subsetting,
current velocity fields, Argo float & autonomous glider observations,
and model-vs-observation comparison analytics.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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
