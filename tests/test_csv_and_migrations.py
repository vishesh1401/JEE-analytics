"""Regression tests for data integrity across mock workspaces and CSV imports."""

from contextlib import closing
import sqlite3
import tempfile
import unittest

import pandas as pd
from pathlib import Path

from modules.analytics import evaluate_mock
from modules.database import (
    REQUIRED_CSV_COLUMNS,
    export_mocks_csv,
    import_mocks_csv,
    init_db,
    load_mocks,
    read_mocks_csv,
    save_mock,
    update_mock,
)


class TestDataIntegrity(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.db = Path(directory.name) / "analytics.db"

    def mock_rows(self):
        return pd.DataFrame(
            [(f"Test {index}", f"2026-11-{index:02d}", 12, 2, 8, 4, 6, 3)
             for index in range(6, 10)],
            columns=REQUIRED_CSV_COLUMNS,
        )

    def test_scoring_recovery_uses_two_distinct_baselines(self):
        _, score = evaluate_mock({"Physics": (1, 2)}, {})
        self.assertEqual(score["total_score"], 2)
        self.assertEqual(score["skip_marks_recovered"], 2)
        self.assertEqual(score["correction_marks_gained"], 10)

    def test_import_validates_entire_batch_before_saving(self):
        rows = self.mock_rows()
        rows["math_correct"] = rows["math_correct"].astype(str)
        rows.loc[1, "math_correct"] = "1.25"
        rows.loc[2, "mock_date"] = "2026-02-29"
        rows["chemistry_target"] = ""
        rows.loc[3, "chemistry_target"] = "101"
        with self.assertRaises(ValueError) as error:
            import_mocks_csv(rows, db_path=self.db)
        for row in (3, 4, 5):
            self.assertIn(f"CSV row {row}", str(error.exception))
        self.assertTrue(load_mocks(self.db).empty)

    def test_import_rolls_back_a_database_failure(self):
        rows = self.mock_rows().head(2)
        init_db(self.db)
        with closing(sqlite3.connect(self.db)) as conn, conn:
            conn.execute("""
                CREATE TRIGGER reject_second_mock BEFORE INSERT ON mocks
                WHEN NEW.mock_date = '2026-11-07'
                BEGIN SELECT RAISE(ABORT, 'Test transaction rollback'); END
            """)
        with self.assertRaises(sqlite3.IntegrityError):
            import_mocks_csv(rows, db_path=self.db)
        self.assertTrue(load_mocks(self.db).empty)

    def test_sample_isolation_personal_roundtrip_and_retry(self):
        fixtures = self.mock_rows().assign(is_sample=1)
        with self.assertRaisesRegex(ValueError, "is_sample"):
            import_mocks_csv(fixtures, db_path=self.db)
        self.assertTrue(load_mocks(self.db).empty)

        save_mock("NA", "2026-11-07", {"Physics": (1, 2)}, {},
                  'First line, with comma\n"Second line"', db_path=self.db)
        exported = export_mocks_csv(self.db)
        records = read_mocks_csv(exported)
        self.assertEqual(records["mock_name"].tolist(), ["NA"])
        self.assertEqual(records.at[0, "notes"], 'First line, with comma\n"Second line"')
        copy = self.db.with_name("copy.db")
        self.assertEqual(import_mocks_csv(records, db_path=copy), 1)
        self.assertEqual(import_mocks_csv(records, db_path=copy), 0)
        self.assertEqual(export_mocks_csv(copy), exported)

    def test_csv_parser_rejects_bad_structure(self):
        for content in (b"a,b\n1,2,3", b"a,a\n1,2", b"a,b\n1,\"unclosed"):
            with self.subTest(content=content), self.assertRaises(ValueError):
                read_mocks_csv(content)

    def test_migration_removes_only_flagged_legacy_samples(self):
        personal = save_mock("Personal", "2026-11-07", {"Physics": (20, 1)},
                             {"Physics": 88}, "Notes", db_path=self.db)
        sample = save_mock("Legacy synthetic", "2026-11-07", {"Physics": (20, 1)}, {}, db_path=self.db)
        for old_version in (0, 1):
            with closing(sqlite3.connect(self.db)) as conn, conn:
                conn.execute(f"PRAGMA user_version = {old_version}")
                if old_version == 0:
                    conn.execute("DROP INDEX mocks_origin_date_idx")
                conn.execute(
                    "INSERT OR IGNORE INTO mocks (id, mock_name, mock_date, physics_correct, "
                    "physics_incorrect, chemistry_correct, chemistry_incorrect, math_correct, "
                    "math_incorrect, is_sample) VALUES (?, 'Legacy synthetic', '2026-11-07', 20, 1, 0, 0, 0, 0, 1)",
                    (sample,),
                )
                conn.execute("UPDATE mocks SET is_sample = 1 WHERE id = ?", (sample,))
                before = conn.execute("SELECT * FROM mocks WHERE id = ?", (personal,)).fetchone()
            init_db(self.db)
            init_db(self.db)
            with closing(sqlite3.connect(self.db)) as conn:
                self.assertEqual(conn.execute("PRAGMA user_version").fetchone()[0], 2)
                self.assertEqual(conn.execute("SELECT * FROM mocks").fetchall(), [before])
        last = save_mock("Next", "2026-11-08", {"Chemistry": (20, 1)}, {}, db_path=self.db)
        self.assertGreater(last, sample)

    def test_edit_updates_existing_record_and_rejects_invalid_changes(self):
        mock_id = save_mock("Before", "2026-11-07", {"Physics": (20, 1)}, {}, db_path=self.db)
        before = load_mocks(self.db).iloc[0]
        update_mock(mock_id, "After", "2026-11-08", {"Physics": (21, 2)}, {"Physics": 88},
                    "Updated", db_path=self.db)
        with self.assertRaises(ValueError):
            update_mock(mock_id, "Invalid", "2026-11-08", {"Physics": (25, 2)}, {}, db_path=self.db)
        rows = load_mocks(self.db)
        self.assertEqual(len(rows), 1)
        after = rows.iloc[0]
        self.assertEqual(after["id"], mock_id)
        self.assertEqual(after["created_at"], before["created_at"])
        self.assertEqual(after["mock_name"], "After")
        self.assertEqual(after["total_score"], 82)
        self.assertEqual(after["physics_target"], 88)
