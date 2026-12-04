-- DEEPSYNC / OceanView 3D
-- Layer 04: PostGIS schema for in-situ observation platforms
-- (Argo floats, Gliders, CTD casts, BGC sensors) and their trajectories.

CREATE EXTENSION IF NOT EXISTS postgis;

-- One row per platform (Argo float / glider / CTD deployment / BGC sensor)
CREATE TABLE platforms (
    platform_id      TEXT PRIMARY KEY,          -- e.g. WMO float id '2901234'
    platform_type    TEXT NOT NULL CHECK (platform_type IN ('argo', 'glider', 'ctd', 'bgc')),
    status           TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'delayed')),
    deployed_at      TIMESTAMPTZ,
    last_observed_at TIMESTAMPTZ,
    home_location    GEOGRAPHY(POINT, 4326)     -- deployment position
);

CREATE INDEX idx_platforms_home_location ON platforms USING GIST (home_location);
CREATE INDEX idx_platforms_type_status ON platforms (platform_type, status);

-- One row per observation "cycle" (a surfacing / cast / ping), with its
-- current position. Trajectories are reconstructed by ordering on time.
CREATE TABLE observation_fixes (
    fix_id        BIGSERIAL PRIMARY KEY,
    platform_id   TEXT NOT NULL REFERENCES platforms(platform_id) ON DELETE CASCADE,
    observed_at   TIMESTAMPTZ NOT NULL,
    location      GEOGRAPHY(POINT, 4326) NOT NULL,
    cycle_number  INTEGER
);

CREATE INDEX idx_fixes_location ON observation_fixes USING GIST (location);
CREATE INDEX idx_fixes_platform_time ON observation_fixes (platform_id, observed_at DESC);

-- One row per depth sample within a given fix (the vertical profile),
-- keyed by variable so Argo/CTD/BGC sensors can share the same table.
CREATE TABLE profile_samples (
    sample_id    BIGSERIAL PRIMARY KEY,
    fix_id       BIGINT NOT NULL REFERENCES observation_fixes(fix_id) ON DELETE CASCADE,
    depth_m      REAL NOT NULL CHECK (depth_m >= 0),
    variable     TEXT NOT NULL CHECK (variable IN ('temperature', 'salinity', 'currents', 'chlorophyll')),
    value        REAL NOT NULL,
    qc_flag      SMALLINT DEFAULT 1  -- 1 = good, per Argo QC convention
);

CREATE INDEX idx_profile_fix_depth ON profile_samples (fix_id, depth_m);
CREATE INDEX idx_profile_variable ON profile_samples (variable);

-- Materialized view: latest fix per platform, used for the "active floats
-- in region" marker layer without scanning full history each request.
CREATE MATERIALIZED VIEW latest_platform_fix AS
SELECT DISTINCT ON (platform_id)
    platform_id,
    fix_id,
    observed_at,
    location
FROM observation_fixes
ORDER BY platform_id, observed_at DESC;

CREATE UNIQUE INDEX idx_latest_fix_platform ON latest_platform_fix (platform_id);

-- Example spatial query mirroring GET /api/v1/observations/argo:
-- Active Argo floats currently inside the Arabian Sea / Bay of Bengal bbox.
--
-- SELECT p.platform_id, p.status, l.observed_at,
--        ST_Y(l.location::geometry) AS lat, ST_X(l.location::geometry) AS lon
-- FROM platforms p
-- JOIN latest_platform_fix l ON l.platform_id = p.platform_id
-- WHERE p.platform_type = 'argo'
--   AND p.status = 'active'
--   AND ST_Within(
--         l.location::geometry,
--         ST_MakeEnvelope(60, 4, 92, 22, 4326)
--       );
