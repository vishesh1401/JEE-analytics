"""SQLite and CSV persistence for JEE Analytics mock test history."""

from __future__ import annotations

from contextlib import contextmanager
import csv
from datetime import date
from io import StringIO
import re
import sqlite3
from pathlib import Path
from typing import Mapping

import pandas as pd

from modules.analytics import (
    MAX_SUBJECT_MARKS,
    QUESTIONS_PER_SUBJECT,
    SUBJECTS,
    TOTAL_QUESTIONS,
    calculate_accuracy,
    calculate_attempt_rate,
    calculate_negative_marks,
    calculate_score,
)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = PROJECT_ROOT / "data" / "jee_analytics.db"

REQUIRED_CSV_COLUMNS: tuple[str, ...] = (
    "mock_name",
    "mock_date",
    "physics_correct",
    "physics_incorrect",
    "chemistry_correct",
    "chemistry_incorrect",
    "math_correct",
    "math_incorrect",
)

TARGET_DEFAULTS = (75, 75, 50)
CSV_COLUMNS = (*REQUIRED_CSV_COLUMNS, "physics_target", "chemistry_target", "math_target", "notes")
RECORD_COLUMNS = (*CSV_COLUMNS, "is_sample")
INSERT_MOCK = (
    f"INSERT INTO mocks ({', '.join(RECORD_COLUMNS)}) "
    f"VALUES ({', '.join('?' for _ in RECORD_COLUMNS)})"
)
MATCH_RECORD = " AND ".join(f"{col} = ?" for col in RECORD_COLUMNS)
SCHEMA_VERSION = 2


@contextmanager
def _connect(db_path: Path | str = DEFAULT_DB_PATH):
    path = Path(db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def init_db(db_path: Path | str = DEFAULT_DB_PATH) -> None:
    """Upgrade an existing unversioned database without rewriting its records."""
    with _connect(db_path) as conn:
        version = conn.execute("PRAGMA user_version").fetchone()[0]
        if version == SCHEMA_VERSION:
            return
        conn.execute("BEGIN IMMEDIATE")
        version = conn.execute("PRAGMA user_version").fetchone()[0]
        if version == SCHEMA_VERSION:
            return
        if version not in (0, 1):
            raise ValueError(f"Unsupported mock database version: {version}.")
        if version == 0:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS mocks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    mock_name TEXT NOT NULL,
                    mock_date TEXT NOT NULL,
                    physics_correct INTEGER NOT NULL,
                    physics_incorrect INTEGER NOT NULL,
                    chemistry_correct INTEGER NOT NULL,
                    chemistry_incorrect INTEGER NOT NULL,
                    math_correct INTEGER NOT NULL,
                    math_incorrect INTEGER NOT NULL,
                    physics_target INTEGER NOT NULL DEFAULT 75,
                    chemistry_target INTEGER NOT NULL DEFAULT 75,
                    math_target INTEGER NOT NULL DEFAULT 50,
                    notes TEXT NOT NULL DEFAULT '',
                    is_sample INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS mocks_origin_date_idx "
                "ON mocks (is_sample, mock_date DESC, id DESC)"
            )
        conn.execute("DELETE FROM mocks WHERE is_sample = 1")
        conn.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")


def _validate_row_counts(
    p_c: int, p_i: int, c_c: int, c_i: int, m_c: int, m_i: int
) -> None:
    for subj, corr, inc in (
        ("Physics", p_c, p_i),
        ("Chemistry", c_c, c_i),
        ("Mathematics", m_c, m_i),
    ):
        if corr < 0 or inc < 0:
            raise ValueError(f"{subj} counts cannot be negative.")
        if corr + inc > QUESTIONS_PER_SUBJECT:
            raise ValueError(
                f"{subj} total ({corr + inc}) exceeds {QUESTIONS_PER_SUBJECT} questions."
            )
    if (p_c + p_i + c_c + c_i + m_c + m_i) == 0:
        raise ValueError("At least one attempted question is required to save a mock.")


def _whole_number(value, field: str, maximum: int) -> int:
    message = f"{field} must be a whole number from 0 to {maximum}."
    if not re.fullmatch(r"[+-]?[0-9]+(?:\.0+)?", str(value).strip()):
        raise ValueError(message)
    try:
        number = int(str(value).strip().split(".")[0])
    except ValueError:
        raise ValueError(message) from None
    if not 0 <= number <= maximum:
        raise ValueError(message)
    return number


def _mock_record(mock_name, mock_date, counts, targets, notes) -> tuple:
    date_text = str(mock_date).strip()
    try:
        date.fromisoformat(date_text)
    except ValueError:
        raise ValueError("Mock date must be a valid date in YYYY-MM-DD format.") from None
    if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", date_text):
        raise ValueError("Mock date must use YYYY-MM-DD format.")

    answers = tuple(
        _whole_number(value, f"{subject} {outcome}", QUESTIONS_PER_SUBJECT)
        for subject in SUBJECTS
        for outcome, value in zip(("correct", "incorrect"), counts.get(subject, (0, 0)))
    )
    _validate_row_counts(*answers)
    goals = tuple(
        _whole_number(targets.get(subject, default), f"{subject} target", MAX_SUBJECT_MARKS)
        for subject, default in zip(SUBJECTS, TARGET_DEFAULTS)
    )
    return (mock_name.strip() or f"Mock ({date_text})", date_text,
            *answers, *goals, notes.strip(), 0)


def save_mock(
    mock_name: str,
    mock_date: str,
    counts: Mapping[str, tuple[int, int]],
    targets: Mapping[str, int],
    notes: str = "",
    db_path: Path | str = DEFAULT_DB_PATH,
) -> int:
    """Validate and insert a mock test record, returning its row ID."""
    record = _mock_record(mock_name, mock_date, counts, targets, notes)
    init_db(db_path)
    with _connect(db_path) as conn:
        return int(conn.execute(INSERT_MOCK, record).lastrowid)


def update_mock(
    mock_id: int,
    mock_name: str,
    mock_date: str,
    counts: Mapping[str, tuple[int, int]],
    targets: Mapping[str, int],
    notes: str = "",
    db_path: Path | str = DEFAULT_DB_PATH,
) -> None:
    """Update the selected personal mock in place, keeping its ID and creation time."""
    record = _mock_record(mock_name, mock_date, counts, targets, notes)
    assignments = ", ".join(f"{col} = ?" for col in CSV_COLUMNS)
    init_db(db_path)
    with _connect(db_path) as conn:
        updated = conn.execute(
            f"UPDATE mocks SET {assignments} WHERE id = ? AND is_sample = 0",
            (*record[:-1], mock_id),
        )
        if updated.rowcount == 0:
            raise ValueError("This mock is no longer available in History.")


def _enrich_mocks_df(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        return df

    df = df.copy()
    df["physics_score"] = df.apply(
        lambda r: calculate_score(r["physics_correct"], r["physics_incorrect"]), axis=1
    )
    df["chemistry_score"] = df.apply(
        lambda r: calculate_score(r["chemistry_correct"], r["chemistry_incorrect"]),
        axis=1,
    )
    df["math_score"] = df.apply(
        lambda r: calculate_score(r["math_correct"], r["math_incorrect"]), axis=1
    )
    df["total_score"] = df["physics_score"] + df["chemistry_score"] + df["math_score"]
    df["total_target"] = (
        df["physics_target"] + df["chemistry_target"] + df["math_target"]
    )
    df["total_correct"] = (
        df["physics_correct"] + df["chemistry_correct"] + df["math_correct"]
    )
    df["total_incorrect"] = (
        df["physics_incorrect"] + df["chemistry_incorrect"] + df["math_incorrect"]
    )
    df["total_negative"] = df["total_incorrect"].apply(calculate_negative_marks)
    df["overall_accuracy"] = df.apply(
        lambda r: calculate_accuracy(r["total_correct"], r["total_incorrect"]), axis=1
    )
    df["attempt_rate"] = df.apply(
        lambda r: calculate_attempt_rate(
            r["total_correct"], r["total_incorrect"], TOTAL_QUESTIONS
        ),
        axis=1,
    )
    return df


def load_mocks(db_path: Path | str = DEFAULT_DB_PATH) -> pd.DataFrame:
    """Return personal mocks ordered newest first."""
    init_db(db_path)
    with _connect(db_path) as conn:
        df = pd.read_sql_query(
            "SELECT * FROM mocks WHERE is_sample = 0 ORDER BY mock_date DESC, id DESC", conn
        )
    return _enrich_mocks_df(df)


def delete_mock(mock_id: int, db_path: Path | str = DEFAULT_DB_PATH) -> None:
    """Delete a mock record by ID."""
    init_db(db_path)
    with _connect(db_path) as conn:
        conn.execute("DELETE FROM mocks WHERE id = ? AND is_sample = 0", (int(mock_id),))
        conn.commit()


def read_mocks_csv(content: bytes) -> pd.DataFrame:
    """Read UTF-8 CSV while retaining text and checking the shape of every record."""
    try:
        reader = csv.reader(StringIO(content.decode("utf-8-sig"), newline=""), strict=True)
        headers = next(reader, None)
        if not headers:
            raise ValueError("The CSV needs a header row.")
        if len(headers) != len(set(headers)):
            raise ValueError("The CSV has duplicate column names.")
        records = []
        for row_number, values in enumerate(reader, start=2):
            if len(values) != len(headers):
                raise ValueError(f"CSV row {row_number}: expected {len(headers)} columns, found {len(values)}.")
            records.append(values)
        return pd.DataFrame(records, columns=headers)
    except UnicodeDecodeError:
        raise ValueError("Save the CSV with UTF-8 encoding and upload it again.") from None
    except csv.Error as exc:
        raise ValueError(f"Invalid CSV near line {reader.line_num}: {exc}") from None


def _csv_value(row: pd.Series, column: str) -> str:
    value = row.get(column, "")
    return "" if pd.isna(value) else str(value)


def _csv_records(df: pd.DataFrame) -> list[tuple]:
    missing = [col for col in REQUIRED_CSV_COLUMNS if col not in df.columns]
    if missing:
        raise ValueError(f"CSV is missing required columns: {', '.join(missing)}")

    records = []
    errors = []
    for row_number, (_, row) in enumerate(df.iterrows(), start=2):
        try:
            origin = _csv_value(row, "is_sample").strip()
            if origin not in ("", "0", "0.0"):
                raise ValueError("Personal imports require is_sample to be blank or 0.")
            subjects = dict(zip(SUBJECTS, ("physics", "chemistry", "math")))
            counts = {
                subject: (_csv_value(row, f"{prefix}_correct"), _csv_value(row, f"{prefix}_incorrect"))
                for subject, prefix in subjects.items()
            }
            targets = {
                subject: value
                for subject, prefix in subjects.items()
                if (value := _csv_value(row, f"{prefix}_target").strip())
            }
            records.append(_mock_record(
                _csv_value(row, "mock_name"), _csv_value(row, "mock_date"),
                counts, targets, _csv_value(row, "notes"),
            ))
        except ValueError as exc:
            errors.append(f"CSV row {row_number}: {exc}")

    if errors:
        remaining = len(errors) - 10
        if remaining > 0:
            errors[10:] = [f"{remaining} more invalid row(s)."]
        raise ValueError("\n".join(errors))
    return records


def import_mocks_csv(
    df: pd.DataFrame,
    db_path: Path | str = DEFAULT_DB_PATH,
) -> int:
    """Validate the entire batch, then insert previously unseen records atomically."""
    records = _csv_records(df)
    init_db(db_path)
    inserted = 0
    with _connect(db_path) as conn:
        conn.execute("BEGIN IMMEDIATE")
        for record in records:
            if conn.execute(f"SELECT 1 FROM mocks WHERE {MATCH_RECORD}", record).fetchone():
                continue
            conn.execute(INSERT_MOCK, record)
            inserted += 1
    return inserted


def export_mocks_csv(db_path: Path | str = DEFAULT_DB_PATH) -> bytes:
    """Serialize personal mocks to a UTF-8 CSV, including headers when empty."""
    df = load_mocks(db_path)
    return df[list(CSV_COLUMNS)].to_csv(index=False).encode("utf-8")
