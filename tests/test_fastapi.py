"""Automated tests for the SkillLink FastAPI backend."""
import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi.testclient import TestClient
from backend.main import app


class TestFastAPIBackend(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_health_and_summary(self) -> None:
        res_health = self.client.get("/api/health")
        self.assertEqual(res_health.status_code, 200)
        health = res_health.json()
        self.assertEqual(health["status"], "ok")
        self.assertIn(health["storage_backend"], ("json", "sqlite"))
        self.assertFalse(health["database_connected"])

        res_sum = self.client.get("/api/summary")
        self.assertEqual(res_sum.status_code, 200)
        data = res_sum.json()["data"]
        self.assertGreaterEqual(data["student_count"], 24)
        self.assertGreaterEqual(data["subjects_count"], 7)

    def test_students_anonymize_and_validation(self) -> None:
        res_anon = self.client.get("/api/students?anonymize=true")
        self.assertEqual(res_anon.status_code, 200)
        students = res_anon.json()["students"]
        self.assertGreater(len(students), 0)
        for stu in students:
            self.assertTrue(stu["name"].startswith("Student-"))
            self.assertNotIn("real_name", stu)

        # Invalid rating (> 5.0) returns 422
        res_bad = self.client.post(
            "/api/students",
            json={"name": "Invalid Rating", "past_rating": 9.0},
        )
        self.assertEqual(res_bad.status_code, 422)

        # Duplicate ID returns 409
        existing_id = students[0]["id"]
        res_dup = self.client.post(
            "/api/students",
            json={"id": existing_id, "name": "Duplicate Student"},
        )
        self.assertEqual(res_dup.status_code, 409)

    def test_graph_matching_communities_centrality_benchmark(self) -> None:
        res_graph = self.client.get("/api/graph?type=directed&subject=OS&threshold=0.4")
        self.assertEqual(res_graph.status_code, 200)
        graph_data = res_graph.json()["data"]
        self.assertIn("nodes", graph_data)
        self.assertIn("edges", graph_data)

        res_match = self.client.post(
            "/api/match/bipartite",
            json={"subject": "OS", "algorithm": "max_weight", "threshold": 0.4, "capacity": 1},
        )
        self.assertEqual(res_match.status_code, 200)
        self.assertIn("matches", res_match.json()["data"])

        res_comm = self.client.post(
            "/api/communities/louvain",
            json={"tolerance": 0.65, "max_swaps": 25, "num_groups": 4},
        )
        self.assertEqual(res_comm.status_code, 200)
        self.assertEqual(res_comm.json()["data"]["num_groups_created"], 4)

        res_cent = self.client.get("/api/centrality")
        self.assertEqual(res_cent.status_code, 200)
        self.assertIn("top_connectors", res_cent.json()["data"])

        res_bench = self.client.get("/api/benchmark?subject=OS")
        self.assertEqual(res_bench.status_code, 200)
        self.assertIn("bipartite_benchmark", res_bench.json()["data"])


if __name__ == "__main__":
    unittest.main()
