"""
DEEPSYNC - OceanView 3D FastAPI Service
Exposes INCOIS ERDDAP dataset discovery, bounded 3D ocean subsetting,
current velocity fields, Argo float & autonomous glider observations,
model-vs-observation comparison analytics, and SPA static serving when built.
"""

import hashlib
import mimetypes
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from app.routers import analytics, auth, datasets, model, observations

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


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response

app.include_router(model.router, prefix="/api/v1/model", tags=["model"])
app.include_router(observations.router, prefix="/api/v1/observations", tags=["observations"])
app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["analytics"])
app.include_router(datasets.router, prefix="/api/v1/datasets", tags=["datasets"])
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])


@app.api_route("/api/v1/health", methods=["GET", "HEAD"])
def health_check():
    return {
        "status": "ok",
        "service": "deepsync-oceanview3d-api",
        "version": "2.0.0",
    }


FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
INDEX_PATH = FRONTEND_DIST / "index.html"

if FRONTEND_DIST.exists() and INDEX_PATH.exists():
    _INDEX_BYTES = INDEX_PATH.read_bytes()
    _INDEX_ETAG = f'"{hashlib.sha256(_INDEX_BYTES).hexdigest()[:20]}"'

    def _index_response(head_only: bool = False) -> Response:
        return Response(
            content=b"" if head_only else _INDEX_BYTES,
            media_type="text/html; charset=utf-8",
            headers={
                "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
                "Pragma": "no-cache",
                "Expires": "0",
                "ETag": _INDEX_ETAG,
                "Content-Length": str(len(_INDEX_BYTES)),
            },
        )

    @app.api_route("/assets/{asset_path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def serve_asset(asset_path: str, request: Request):
        candidate = (FRONTEND_DIST / "assets" / asset_path).resolve()
        assets_root = (FRONTEND_DIST / "assets").resolve()
        if not candidate.is_file() or assets_root not in candidate.parents:
            raise HTTPException(status_code=404, detail="Asset not found")
        content = candidate.read_bytes()
        media_type, _ = mimetypes.guess_type(str(candidate))
        etag = f'"{hashlib.sha256(content).hexdigest()[:20]}"'
        return Response(
            content=b"" if request.method == "HEAD" else content,
            media_type=media_type or "application/octet-stream",
            headers={
                "Cache-Control": "public, max-age=31536000, immutable",
                "ETag": etag,
                "Content-Length": str(len(content)),
            },
        )

    @app.api_route("/{full_path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def serve_spa(full_path: str, request: Request):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        if full_path and full_path != "index.html":
            candidate = (FRONTEND_DIST / full_path).resolve()
            if candidate.is_file() and FRONTEND_DIST.resolve() in candidate.parents:
                content = candidate.read_bytes()
                media_type, _ = mimetypes.guess_type(str(candidate))
                return Response(
                    content=b"" if request.method == "HEAD" else content,
                    media_type=media_type or "application/octet-stream",
                    headers={
                        "Cache-Control": "public, max-age=3600",
                        "Content-Length": str(len(content)),
                    },
                )
        return _index_response(head_only=(request.method == "HEAD"))
