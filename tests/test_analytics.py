"""Unit tests for JEE Analytics scoring, persistence, and recommendations."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

import pandas as pd

from modules.analytics import (
    calculate_accuracy,
    calculate_attempt_rate,
    calculate_gross_score,
    calculate_negative_marks,
    calculate_score,
    evaluate_mock,
    validate_subject_counts,
)
from modules.database import (
    delete_mock,
    export_mocks_csv,
    import_mocks_csv,
    init_db,
    load_mocks,
    save_mock,
)
from modules.recommendations import generate_study_plan


class TestAnalytics(unittest.TestCase):
    def test_scoring_and_accuracy_basics(self) -> None:
        self.assertEqual(calculate_score(18, 4), 68)
        self.assertEqual(calculate_score(0, 25), -25)
        self.assertEqual(calculate_gross_score(18), 72)
        self.assertEqual(calculate_negative_marks(4), 4)
        self.assertEqual(calculate_accuracy(0, 0), 0.0)
        self.assertEqual(calculate_accuracy(18, 4), 81.82)
        self.assertEqual(calculate_attempt_rate(18, 4), 88.0)

    def test_validate_subject_counts(self) -> None:
        self.assertIsNone(validate_subject_counts(20, 5))
        err = validate_subject_counts(20, 10)
        self.assertIsNotNone(err)
        self.assertIn("reduce by 5", err)

    def test_evaluate_mock_handles_ties_and_surplus_shortfall(self) -> None:
        counts = {
            "Physics": (15, 5),     # 55 (gap 20 vs 75)
            "Chemistry": (22, 0),   # 88 (gap -13 vs 75)
            "Mathematics": (10, 5), # 35 (gap 20 vs 55)
        }
        targets = {"Physics": 75, "Chemistry": 75, "Mathematics": 55}
        df, summary = evaluate_mock(counts, targets)

        self.assertEqual(summary["total_score"], 178)
        self.assertEqual(summary["signed_delta"], -27)
        self.assertEqual(summary["shortfall_total"], 40)
        self.assertEqual(summary["below_target_count"], 2)
        self.assertEqual(summary["priority_subjects"], ["Physics", "Mathematics"])
        self.assertEqual(len(df), 3)


class TestDatabaseAndRecommendations(unittest.TestCase):
    def test_sqlite_roundtrip(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = Path(tmpdir) / "test.db"
            init_db(db_path)

            new_id = save_mock(
                mock_name="Personal Mock 1",
                mock_date="2026-12-10",
                counts={"Physics": (19, 2), "Chemistry": (21, 1), "Mathematics": (14, 3)},
                targets={"Physics": 75, "Chemistry": 75, "Mathematics": 50},
                notes="Focused session",
                db_path=db_path,
            )
            self.assertGreater(new_id, 0)

            remaining = load_mocks(db_path=db_path)
            self.assertEqual(len(remaining), 1)
            self.assertEqual(remaining.iloc[0]["mock_name"], "Personal Mock 1")

            csv_bytes = export_mocks_csv(db_path=db_path)
            self.assertIn(b"Personal Mock 1", csv_bytes)

            delete_mock(new_id, db_path=db_path)
            self.assertTrue(load_mocks(db_path=db_path).empty)

    def test_csv_import_rejects_invalid_question_counts(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = Path(tmpdir) / "bad.db"
            bad_df = pd.DataFrame(
                [
                    {
                        "mock_name": "Invalid Mock",
                        "mock_date": "2026-12-01",
                        "physics_correct": 20,
                        "physics_incorrect": 10,
                        "chemistry_correct": 10,
                        "chemistry_incorrect": 2,
                        "math_correct": 10,
                        "math_incorrect": 2,
                    }
                ]
            )
            with self.assertRaises(ValueError):
                import_mocks_csv(bad_df, db_path=db_path)

    def test_recommendations_detect_bleed_and_volume(self) -> None:
        counts = {
            "Physics": (12, 8),      # 40 marks, 60% acc -> bleed
            "Chemistry": (16, 1),    # 63 marks, 94.1% acc, 68% attempt -> volume
            "Mathematics": (15, 2),  # 58 marks >= 50 -> on_track
        }
        targets = {"Physics": 75, "Chemistry": 75, "Mathematics": 50}
        df, summary = evaluate_mock(counts, targets)
        plan = generate_study_plan(df, summary)

        statuses = {a["subject"]: a["status"] for a in plan["subject_actions"]}
        self.assertEqual(statuses["Physics"], "bleed")
        self.assertEqual(statuses["Chemistry"], "volume")
        self.assertEqual(statuses["Mathematics"], "on_track")


if __name__ == "__main__":
    unittest.main()
