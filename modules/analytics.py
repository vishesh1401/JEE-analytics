"""Core JEE Main scoring and mock evaluation calculations."""

from __future__ import annotations

from typing import Mapping

import pandas as pd

SUBJECTS: tuple[str, ...] = ("Physics", "Chemistry", "Mathematics")
QUESTIONS_PER_SUBJECT: int = 25
MARKS_PER_CORRECT: int = 4
PENALTY_PER_INCORRECT: int = 1
MAX_SUBJECT_MARKS: int = QUESTIONS_PER_SUBJECT * MARKS_PER_CORRECT
TOTAL_QUESTIONS: int = QUESTIONS_PER_SUBJECT * len(SUBJECTS)
MAX_TOTAL_MARKS: int = MAX_SUBJECT_MARKS * len(SUBJECTS)

TARGET_PRESETS: dict[str, dict[str, int]] = {
    "Balanced 180 (60 / 60 / 60)": {
        "Physics": 60,
        "Chemistry": 60,
        "Mathematics": 60,
    },
    "Focused 200 (75 / 75 / 50)": {
        "Physics": 75,
        "Chemistry": 75,
        "Mathematics": 50,
    },
    "High Push 240 (85 / 85 / 70)": {
        "Physics": 85,
        "Chemistry": 85,
        "Mathematics": 70,
    },
}


def calculate_score(correct: int, incorrect: int) -> int:
    """Return net JEE Main marks (+4 correct, -1 incorrect)."""
    return (int(correct) * MARKS_PER_CORRECT) - (int(incorrect) * PENALTY_PER_INCORRECT)


def calculate_gross_score(correct: int) -> int:
    """Return positive marks earned before negative penalties."""
    return int(correct) * MARKS_PER_CORRECT


def calculate_negative_marks(incorrect: int) -> int:
    """Return positive count of marks lost to negative marking."""
    return int(incorrect) * PENALTY_PER_INCORRECT


def calculate_accuracy(correct: int, incorrect: int) -> float:
    """Return percentage of attempted questions answered correctly."""
    attempted = int(correct) + int(incorrect)
    if attempted == 0:
        return 0.0
    return round((int(correct) / attempted) * 100, 2)


def calculate_attempt_rate(
    correct: int,
    incorrect: int,
    total_questions: int = QUESTIONS_PER_SUBJECT,
) -> float:
    """Return percentage of available questions attempted."""
    if total_questions <= 0:
        return 0.0
    attempted = int(correct) + int(incorrect)
    return round((attempted / total_questions) * 100, 2)


def validate_subject_counts(correct: int, incorrect: int) -> str | None:
    """Return a clear error message if subject counts violate JEE Main bounds."""
    if correct < 0 or incorrect < 0:
        return "Counts cannot be negative."
    attempted = correct + incorrect
    if attempted > QUESTIONS_PER_SUBJECT:
        overflow = attempted - QUESTIONS_PER_SUBJECT
        return (
            f"{attempted}/{QUESTIONS_PER_SUBJECT} questions entered — "
            f"reduce by {overflow} to fit a {QUESTIONS_PER_SUBJECT}-question section."
        )
    return None


def evaluate_mock(
    counts: Mapping[str, tuple[int, int]],
    targets: Mapping[str, int],
) -> tuple[pd.DataFrame, dict]:
    """Build per-subject breakdown DataFrame and overall summary metrics."""
    rows: list[dict] = []

    for subject in SUBJECTS:
        correct, incorrect = counts.get(subject, (0, 0))
        target = int(targets.get(subject, 0))
        attempted = correct + incorrect
        unattempted = QUESTIONS_PER_SUBJECT - attempted
        gross = calculate_gross_score(correct)
        neg_marks = calculate_negative_marks(incorrect)
        score = calculate_score(correct, incorrect)
        gap = target - score

        rows.append(
            {
                "Subject": subject,
                "Correct": int(correct),
                "Incorrect": int(incorrect),
                "Unattempted": int(unattempted),
                "Gross": int(gross),
                "Neg. Marks": int(neg_marks),
                "Score": int(score),
                "Target": int(target),
                "Gap": int(gap),
                "Accuracy (%)": calculate_accuracy(correct, incorrect),
                "Attempt (%)": calculate_attempt_rate(correct, incorrect),
            }
        )

    df = pd.DataFrame(rows)

    total_correct = int(df["Correct"].sum())
    total_incorrect = int(df["Incorrect"].sum())
    total_unattempted = int(df["Unattempted"].sum())
    total_attempted = total_correct + total_incorrect
    total_gross = int(df["Gross"].sum())
    total_negative = int(df["Neg. Marks"].sum())
    total_score = int(df["Score"].sum())
    total_target = int(df["Target"].sum())
    signed_delta = total_score - total_target
    shortfall_total = int(df.loc[df["Gap"] > 0, "Gap"].sum())
    below_target_count = int((df["Gap"] > 0).sum())

    max_gap = int(df["Gap"].max())
    if max_gap > 0:
        priority_subjects = df.loc[df["Gap"] == max_gap, "Subject"].tolist()
    else:
        priority_subjects = []

    summary = {
        "total_score": total_score,
        "total_gross": total_gross,
        "total_negative": total_negative,
        "total_correct": total_correct,
        "total_incorrect": total_incorrect,
        "total_attempted": total_attempted,
        "total_unattempted": total_unattempted,
        "overall_accuracy": calculate_accuracy(total_correct, total_incorrect),
        "overall_attempt_rate": calculate_attempt_rate(
            total_correct, total_incorrect, TOTAL_QUESTIONS
        ),
        "total_target": total_target,
        "signed_delta": signed_delta,
        "shortfall_total": shortfall_total,
        "below_target_count": below_target_count,
        "max_gap": max_gap,
        "priority_subjects": priority_subjects,
        "skip_marks_recovered": total_negative,
        "correction_marks_gained": total_incorrect * (MARKS_PER_CORRECT + PENALTY_PER_INCORRECT),
    }

    return df, summary
