from __future__ import annotations

import unittest

from fastapi.testclient import TestClient

from app.main import app
from app.schemas import BoundingBox
from app.services.datasets import DatasetError, _grid_query, get_dataset, list_datasets


class DatasetCatalogTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_all_official_sources_are_installed(self):
        datasets = list_datasets()
        self.assertEqual(len(datasets), 16)
        self.assertEqual(sum(item["kind"] == "point" for item in datasets), 1)

    def test_griddap_query_encodes_brackets_for_incois_tomcat(self):
        dataset = get_dataset("incois_oceansat2_datasets")
        url = _grid_query(dataset, "CHL", BoundingBox(north=15, south=10, east=75, west=70), 0)
        self.assertIn("%5B", url)
        self.assertNotIn("[", url)

    def test_unknown_variable_is_rejected_before_network_access(self):
        dataset = get_dataset("incois_oceansat2_datasets")
        with self.assertRaises(DatasetError):
            _grid_query(dataset, "NOT_A_VARIABLE", BoundingBox(north=15, south=10, east=75, west=70), 0)

    def test_health_and_schemas_endpoints(self):
        res = self.client.get("/api/v1/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "ok")

        schemas = self.client.get("/api/v1/datasets/schemas")
        self.assertEqual(schemas.status_code, 200)
        self.assertIn("netcdf_metadata", schemas.json())
        self.assertIn("CREATE TABLE platforms", schemas.json()["postgis_sql"])

    def test_gliders_and_currents_and_mock_subset(self):
        gliders = self.client.get("/api/v1/observations/gliders")
        self.assertEqual(gliders.status_code, 200)
        self.assertGreaterEqual(len(gliders.json()), 2)

        subset = self.client.post(
            "/api/v1/model/subset",
            json={
                "dataset_id": "mock",
                "variable": "temperature",
                "depth_min": 100,
                "depth_max": 100,
                "bbox": {"north": 22, "south": 4, "east": 92, "west": 60},
                "time_iso": "2026-08-26T00:00:00Z",
                "time_offset": -1,
            },
        )
        self.assertEqual(subset.status_code, 200)
        body = subset.json()
        self.assertGreater(len(body["points"]), 50)
        self.assertIn("p05_value", body)

    def test_cached_incois_grid_and_batch_compare(self):
        subset = self.client.post(
            "/api/v1/model/subset",
            json={
                "dataset_id": "incois_argo_10d_VAM",
                "variable": "TEMP",
                "depth_min": 500,
                "depth_max": 500,
                "bbox": {"north": 22, "south": 4, "east": 92, "west": 60},
                "time_iso": "2026-08-26T00:00:00Z",
                "time_offset": 0,
            },
        )
        self.assertEqual(subset.status_code, 200)
        self.assertGreater(len(subset.json()["points"]), 10)

        batch = self.client.post(
            "/api/v1/analytics/batch-compare",
            json={
                "dataset_id": "mock",
                "variable": "temperature",
                "at_depth": 500,
                "bbox": {"north": 22, "south": 4, "east": 92, "west": 60},
                "time_offset": 0,
            },
        )
        self.assertEqual(batch.status_code, 200)
        self.assertGreater(len(batch.json()["comparisons"]), 0)

    def test_salinity_compare_stays_in_salinity_units(self):
        sal_batch = self.client.post(
            "/api/v1/analytics/batch-compare",
            json={
                "dataset_id": "incois_argo_10d_VAM",
                "variable": "SAL",
                "at_depth": 500,
                "bbox": {"north": 22, "south": 4, "east": 92, "west": 60},
                "time_offset": 0,
            },
        )
        self.assertEqual(sal_batch.status_code, 200)
        data = sal_batch.json()
        self.assertLess(data["rmse"], 3.0)
        if data["comparisons"]:
            fid = data["comparisons"][0]["float_id"]
            single = self.client.post(
                "/api/v1/analytics/compare",
                json={
                    "float_id": fid,
                    "at_depth": 500,
                    "variable": "SAL",
                    "dataset_id": "incois_argo_10d_VAM",
                    "bbox": {"north": 22, "south": 4, "east": 92, "west": 60},
                },
            )
            self.assertEqual(single.status_code, 200)
            matched = single.json()["matched_profile"]
            self.assertTrue(all(30.0 <= p["model"] <= 39.0 for p in matched))

    def test_auth_session_google_and_email(self):
        res = self.client.post(
            "/api/v1/auth/session",
            json={"provider": "google", "email": "researcher@incois.gov.in", "name": "Ocean Researcher"},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["provider"], "google")
        self.assertEqual(body["initials"], "OR")
        self.assertTrue(len(body["token"]) > 10)

        bad = self.client.post(
            "/api/v1/auth/session",
            json={"provider": "email", "email": "not-an-email"},
        )
        self.assertEqual(bad.status_code, 422)

    def test_auth_register_and_login_flow(self):
        import uuid

        unique_email = f"ravi.menon.{uuid.uuid4().hex[:8]}@incois.gov.in"
        reg = self.client.post(
            "/api/v1/auth/register",
            json={
                "name": "Ravi Menon",
                "email": unique_email,
                "password": "ocean-password-1",
                "organization": "INCOIS",
            },
        )
        self.assertEqual(reg.status_code, 200)
        self.assertEqual(reg.json()["initials"], "RM")
        self.assertEqual(reg.json()["organization"], "INCOIS")

        dup = self.client.post(
            "/api/v1/auth/register",
            json={
                "name": "Ravi Menon",
                "email": unique_email,
                "password": "ocean-password-1",
            },
        )
        self.assertEqual(dup.status_code, 409)

        wrong = self.client.post(
            "/api/v1/auth/login",
            json={"email": unique_email, "password": "wrong"},
        )
        self.assertEqual(wrong.status_code, 401)

        ok = self.client.post(
            "/api/v1/auth/login",
            json={"email": unique_email, "password": "ocean-password-1"},
        )
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.json()["name"], "Ravi Menon")


if __name__ == "__main__":
    unittest.main()
