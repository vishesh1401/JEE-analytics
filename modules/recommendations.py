"""Diagnostic study-action engine tailored to JEE Main +4 / -1 mechanics."""

from __future__ import annotations

import pandas as pd


def _classify_subject(row: pd.Series) -> dict:
    subject = str(row["Subject"])
    correct = int(row["Correct"])
    incorrect = int(row["Incorrect"])
    unattempted = int(row["Unattempted"])
    score = int(row["Score"])
    target = int(row["Target"])
    gap = int(row["Gap"])
    accuracy = float(row["Accuracy (%)"])
    attempt_pct = float(row["Attempt (%)"])

    if incorrect >= 5 and accuracy < 75.0:
        recoverable = incorrect  # eliminating -1s; plus 4-pt upside on converted Qs
        return {
            "subject": subject,
            "status": "bleed",
            "status_label": "Accuracy & Bleed",
            "diagnosis": (
                f"{incorrect} wrong answers cost {incorrect} negative marks "
                f"({accuracy:.1f}% accuracy)."
            ),
            "next_action": (
                f"Review those {incorrect} errors by root cause (concept vs. rush) and "
                f"skip low-confidence guesses next mock to save +{recoverable} marks immediately."
            ),
            "gap": gap,
            "score": score,
            "target": target,
        }

    if gap > 0 and accuracy >= 80.0 and attempt_pct < 76.0:
        extra_qs = min(unattempted, max(2, (gap + 3) // 4))
        return {
            "subject": subject,
            "status": "volume",
            "status_label": "Expand Attempts",
            "diagnosis": (
                f"High accuracy ({accuracy:.1f}%), but {unattempted} questions were left "
                f"unattempted ({attempt_pct:.0f}% coverage)."
            ),
            "next_action": (
                f"Run a 20-minute timed drill on {subject} medium-difficulty PYQs to add "
                f"{extra_qs} clean attempts (+{extra_qs * 4} gross marks)."
            ),
            "gap": gap,
            "score": score,
            "target": target,
        }

    if gap > 0:
        return {
            "subject": subject,
            "status": "rebuild",
            "status_label": "Gap to Target",
            "diagnosis": (
                f"Currently {gap} marks below target ({score}/{target}) with "
                f"{accuracy:.1f}% accuracy across {correct + incorrect} attempts."
            ),
            "next_action": (
                f"Pick 2 high-weightage {subject} chapters from missed questions and "
                f"solve 25 mixed PYQs before your next mock."
            ),
            "gap": gap,
            "score": score,
            "target": target,
        }

    return {
        "subject": subject,
        "status": "on_track",
        "status_label": "Target Met",
        "diagnosis": (
            f"Ahead of target by {abs(gap)} marks ({score}/{target}) at "
            f"{accuracy:.1f}% accuracy."
        ),
        "next_action": (
            f"Keep {subject} sharp with 15-minute mixed revision sets and protect "
            f"your {incorrect} negative-mark ceiling."
        ),
        "gap": gap,
        "score": score,
        "target": target,
    }


def generate_study_plan(
    df: pd.DataFrame,
    summary: dict,
    history_df: pd.DataFrame | None = None,
) -> dict:
    """Produce structured diagnostic headline, subject actions, and trend note."""
    total_neg = int(summary["total_negative"])
    overall_acc = float(summary["overall_accuracy"])
    attempt_rate = float(summary["overall_attempt_rate"])
    priority_subjects = summary["priority_subjects"]
    max_gap = int(summary["max_gap"])

    if not priority_subjects:
        headline = "All subject targets achieved — lock in consistency"
        headline_tone = "success"
        headline_detail = (
            f"Total score {summary['total_score']}/300 met your combined goal of "
            f"{summary['total_target']} with {overall_acc:.1f}% accuracy."
        )
    elif total_neg >= 12 and overall_acc < 78.0:
        headline = "Tighten accuracy to stop negative-mark bleed"
        headline_tone = "warning"
        headline_detail = (
            f"You lost {total_neg} marks to {summary['total_incorrect']} wrong answers "
            f"({overall_acc:.1f}% accuracy). Priority focus: {', '.join(priority_subjects)} "
            f"(-{max_gap} marks vs target)."
        )
    elif overall_acc >= 82.0 and attempt_rate < 72.0:
        headline = "Strong accuracy — build pacing to attempt more questions"
        headline_tone = "info"
        headline_detail = (
            f"Your {overall_acc:.1f}% accuracy is reliable, with {summary['total_unattempted']} "
            f"questions unattempted. Priority focus: {', '.join(priority_subjects)} "
            f"(-{max_gap} marks vs target)."
        )
    else:
        headline = f"Priority focus: {', '.join(priority_subjects)}"
        headline_tone = "info"
        headline_detail = (
            f"Largest target shortfall is {max_gap} marks in {', '.join(priority_subjects)}. "
            f"Total shortfall across below-target subjects: {summary['shortfall_total']} marks."
        )

    subject_actions = [_classify_subject(row) for _, row in df.iterrows()]

    trajectory_note = ""
    if history_df is not None and len(history_df) >= 2:
        chronological = history_df.sort_values(
            by=["mock_date", "id"], ascending=[True, True]
        ).reset_index(drop=True)
        latest = chronological.iloc[-1]
        previous = chronological.iloc[-2]
        delta = int(latest["total_score"]) - int(previous["total_score"])
        best = int(chronological["total_score"].max())
        recent = chronological.tail(3)
        recent_avg = round(float(recent["total_score"].mean()), 1)
        direction = f"+{delta}" if delta >= 0 else str(delta)
        trajectory_note = (
            f"Across {len(chronological)} saved mocks: latest is {direction} marks vs "
            f"previous ({previous['mock_name']}), {len(recent)}-mock average is {recent_avg}/300, "
            f"personal best is {best}/300."
        )

    return {
        "headline": headline,
        "headline_tone": headline_tone,
        "headline_detail": headline_detail,
        "subject_actions": subject_actions,
        "trajectory_note": trajectory_note,
    }
