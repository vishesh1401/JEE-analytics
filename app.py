"""JEE Analytics — Warm daylight study-desk workspace for JEE Main mock analysis."""

from __future__ import annotations

from datetime import date
import html
import sqlite3

import pandas as pd
import streamlit as st

from modules.analytics import (
    MAX_SUBJECT_MARKS,
    QUESTIONS_PER_SUBJECT,
    SUBJECTS,
    TARGET_PRESETS,
    calculate_accuracy,
    calculate_score,
    evaluate_mock,
    validate_subject_counts,
)
from modules.database import (
    delete_mock,
    export_mocks_csv,
    import_mocks_csv,
    load_mocks,
    read_mocks_csv,
    save_mock,
    update_mock,
)
from modules.recommendations import generate_study_plan
from modules.ui import (
    build_subject_comparison_chart,
    build_subject_correct_pie,
    build_trend_chart,
    inject_workspace_styles,
    render_history_table,
    render_kpi_grid,
    render_score_ledger,
    render_study_plan_panel,
    render_subject_breakdown_table,
    render_workspace_header,
)

st.set_page_config(
    page_title="JEE Analytics",
    page_icon=":material/analytics:",
    layout="wide",
    initial_sidebar_state="expanded",
)

inject_workspace_styles()


def _init_session_state() -> None:
    defaults: dict = {
        "active_mock_id": None,
        "preview_mock": None,
        "active_view": "Overview",
        "editing_mock_id": None,
        "whatif_mock_key": None,
        "whatif_Physics": 75,
        "whatif_Chemistry": 75,
        "whatif_Mathematics": 50,
        "log_mock_name": "",
        "log_mock_date": date.today(),
        "log_notes": "",
        "log_preset": "Focused 200 (75 / 75 / 50)",
    }
    for key, value in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = value

    for subj in SUBJECTS:
        st.session_state.setdefault(f"log_{subj}_correct", 0)
        st.session_state.setdefault(f"log_{subj}_incorrect", 0)
        st.session_state.setdefault(
            f"log_{subj}_target",
            TARGET_PRESETS["Focused 200 (75 / 75 / 50)"][subj],
        )


    # Keep the new-mock draft when History, Overview, or the editor is visible.
    for key in st.session_state:
        if key.startswith("log_") or (st.session_state["editing_mock_id"] is not None and key.startswith("edit_")):
            st.session_state[key] = st.session_state[key]


def _apply_preset_to_logger(prefix: str) -> None:
    preset_name = st.session_state[f"{prefix}_preset"]
    if preset_name in TARGET_PRESETS:
        for subj, val in TARGET_PRESETS[preset_name].items():
            st.session_state[f"{prefix}_{subj}_target"] = val


def _reset_logger_inputs() -> None:
    st.session_state["log_mock_name"] = ""
    st.session_state["log_mock_date"] = date.today()
    st.session_state["log_notes"] = ""
    for subj in SUBJECTS:
        st.session_state[f"log_{subj}_correct"] = 0
        st.session_state[f"log_{subj}_incorrect"] = 0


def _start_edit(mock: dict) -> None:
    st.session_state["editing_mock_id"] = mock["id"]
    st.session_state["edit_mock_name"] = mock["mock_name"]
    try:
        st.session_state["edit_mock_date"] = date.fromisoformat(mock["mock_date"])
    except ValueError:
        st.session_state["edit_mock_date"] = None
    st.session_state["edit_preset"] = "Custom"
    st.session_state["edit_notes"] = mock["notes"]
    for subj in SUBJECTS:
        correct, incorrect = mock["counts"][subj]
        st.session_state[f"edit_{subj}_correct"] = min(QUESTIONS_PER_SUBJECT, max(0, correct))
        st.session_state[f"edit_{subj}_incorrect"] = min(QUESTIONS_PER_SUBJECT, max(0, incorrect))
        st.session_state[f"edit_{subj}_target"] = min(MAX_SUBJECT_MARKS, max(0, mock["targets"][subj]))
    st.session_state["next_view"] = "Log Mock"
    st.rerun()


def _row_to_mock_dict(row: pd.Series) -> dict:
    return {
        "id": int(row["id"]),
        "mock_name": str(row["mock_name"]),
        "mock_date": str(row["mock_date"]),
        "notes": str(row["notes"] or ""),
        "counts": {
            "Physics": (int(row["physics_correct"]), int(row["physics_incorrect"])),
            "Chemistry": (
                int(row["chemistry_correct"]),
                int(row["chemistry_incorrect"]),
            ),
            "Mathematics": (int(row["math_correct"]), int(row["math_incorrect"])),
        },
        "targets": {
            "Physics": int(row["physics_target"]),
            "Chemistry": int(row["chemistry_target"]),
            "Mathematics": int(row["math_target"]),
        },
    }


def _sync_whatif_targets(mock_key: str, targets: dict[str, int]) -> None:
    if st.session_state["whatif_mock_key"] != mock_key:
        st.session_state["whatif_mock_key"] = mock_key
        for subj in SUBJECTS:
            st.session_state[f"whatif_{subj}"] = min(MAX_SUBJECT_MARKS, max(0, targets[subj]))


def _render_logger_section() -> None:
    """Render the 3-subject mock logger with live scoring and error prevention."""
    edit_id = st.session_state["editing_mock_id"]
    editing = edit_id is not None
    prefix = "edit" if editing else "log"
    if editing:
        st.subheader("Edit saved mock")
    meta_col1, meta_col2, meta_col3 = st.columns([2.2, 1.2, 1.8])
    with meta_col1:
        mock_name = st.text_input(
            "Mock test title",
            key=f"{prefix}_mock_name",
            placeholder="e.g., Full Syllabus Mock 07",
            help="Give this mock a recognizable name for your trend history.",
        )
    with meta_col2:
        mock_date = st.date_input(
            "Test date",
            key=f"{prefix}_mock_date",
            min_value=min(date(2000, 1, 1), st.session_state[f"{prefix}_mock_date"] or date.today()),
            max_value=max(date(2100, 12, 31), st.session_state[f"{prefix}_mock_date"] or date.today()),
        )
    with meta_col3:
        st.selectbox(
            "Target preset",
            options=[*TARGET_PRESETS.keys(), "Custom"],
            key=f"{prefix}_preset",
            on_change=_apply_preset_to_logger,
            args=(prefix,),
            help="Apply a balanced or high-push target template across all three subjects.",
        )

    cols = st.columns(3)
    counts: dict[str, tuple[int, int]] = {}
    targets: dict[str, int] = {}
    errors: list[str] = []

    for subj, col in zip(SUBJECTS, cols):
        with col:
            with st.container(border=True):
                st.markdown(
                    f'<div class="subject-card-title">{subj}</div>'
                    f'<div class="subject-card-meta">25 questions · 100 marks max</div>',
                    unsafe_allow_html=True,
                )

                correct = int(
                    st.number_input(
                        f"{subj} — Correct",
                        min_value=0,
                        max_value=QUESTIONS_PER_SUBJECT,
                        step=1,
                        key=f"{prefix}_{subj}_correct",
                        help=f"Questions answered correctly in {subj} (+4 marks each).",
                    )
                )
                incorrect = int(
                    st.number_input(
                        f"{subj} — Incorrect",
                        min_value=0,
                        max_value=QUESTIONS_PER_SUBJECT,
                        step=1,
                        key=f"{prefix}_{subj}_incorrect",
                        help=f"Questions answered incorrectly in {subj} (-1 mark each).",
                    )
                )
                target = int(
                    st.number_input(
                        f"{subj} — Target (/100)",
                        min_value=0,
                        max_value=100,
                        step=5,
                        key=f"{prefix}_{subj}_target",
                        help=f"Your target score in {subj} out of 100.",
                    )
                )

                counts[subj] = (correct, incorrect)
                targets[subj] = target

                err = validate_subject_counts(correct, incorrect)
                if err:
                    st.error(err)
                    errors.append(f"{subj}: {err}")
                else:
                    live_score = calculate_score(correct, incorrect)
                    live_acc = calculate_accuracy(correct, incorrect)
                    attempted = correct + incorrect
                    skipped = QUESTIONS_PER_SUBJECT - attempted
                    st.markdown(
                        f'<div class="subject-live-bar">'
                        f"<span><strong>{live_score}/100</strong> marks</span>"
                        f"<span>{attempted}/25 attempted · {skipped} skip · {live_acc:.0f}% acc</span>"
                        f"</div>",
                        unsafe_allow_html=True,
                    )

    notes = st.text_input(
        "Session reflection (optional)",
        key=f"{prefix}_notes",
        placeholder="e.g., Rushed last 4 Calculus questions; revise Rotational Motion.",
    )

    total_attempted = sum(c + i for c, i in counts.values())
    can_submit = not errors and total_attempted > 0 and mock_date is not None

    if errors:
        st.warning("Fix the question count overflow above before analysing or saving.")
    elif total_attempted == 0:
        st.caption(
            "Enter at least 1 correct or incorrect answer across Physics, Chemistry, or Mathematics."
        )

    if mock_date is None:
        st.warning("Choose a test date to continue.")

    btn_save, btn_preview, btn_reset = st.columns([2, 1.5, 1])
    with btn_save:
        save_clicked = st.button(
            "Save Changes" if editing else "Save & Analyse Mock",
            type="primary",
            disabled=not can_submit,
            width="stretch",
            key=f"save_btn_{prefix}",
        )
    with btn_preview:
        preview_clicked = not editing and st.button(
            "Preview Only",
            type="secondary",
            disabled=not can_submit,
            width="stretch",
            key=f"preview_btn_{prefix}",
        )
    with btn_reset:
        if editing:
            if st.button("Cancel Edit", width="stretch"):
                st.session_state["editing_mock_id"] = None
                st.session_state["next_view"] = "History"
                st.rerun()
        else:
            st.button("Clear Inputs", width="stretch", on_click=_reset_logger_inputs)

    if save_clicked and can_submit:
        try:
            if editing:
                update_mock(edit_id, mock_name, str(mock_date), counts, targets, notes)
                saved_id = edit_id
            else:
                saved_id = save_mock(mock_name, str(mock_date), counts, targets, notes)
        except ValueError as exc:
            st.error(str(exc))
            return
        except sqlite3.Error:
            st.error("Could not save the mock. Your inputs are still here. Try again.")
            return
        st.session_state["active_mock_id"] = saved_id
        st.session_state["editing_mock_id"] = None
        st.session_state["preview_mock"] = None
        st.session_state["whatif_mock_key"] = None
        st.session_state["next_view"] = "Overview"
        st.toast("Mock updated." if editing else "Mock saved to your study history.")
        st.rerun()

    if preview_clicked and can_submit:
        st.session_state["preview_mock"] = {
            "id": None,
            "mock_name": mock_name.strip() or f"Preview ({mock_date})",
            "mock_date": str(mock_date),
            "notes": notes.strip(),
            "counts": counts,
            "targets": targets,
        }
        st.session_state["whatif_mock_key"] = None
        st.session_state["next_view"] = "Overview"
        st.rerun()


def _render_analysis_view(active_mock: dict, history_df: pd.DataFrame) -> None:
    """Render target simulation, chart, study plan, and detailed breakdown."""
    mock_key = (
        f"id_{active_mock['id']}"
        if active_mock.get("id") is not None
        else f"preview_{active_mock['mock_name']}"
    )
    _sync_whatif_targets(mock_key, active_mock["targets"])

    with st.expander("Adjust Score Targets (Live What-If Simulator)", expanded=False):
        t_cols = st.columns(3)
        for subj, t_col in zip(SUBJECTS, t_cols):
            with t_col:
                st.number_input(
                    f"{subj} target (/100)",
                    min_value=0,
                    max_value=100,
                    step=5,
                    key=f"whatif_{subj}",
                )
        if any(not 0 <= target <= MAX_SUBJECT_MARKS for target in active_mock["targets"].values()):
            st.caption("An older saved target falls outside 0–100. The simulator starts at the nearest valid value.")
        st.caption(
            "Tweaking targets updates all gap charts and study priorities live without losing your analysis."
        )

    live_targets = {
        subj: int(st.session_state[f"whatif_{subj}"]) for subj in SUBJECTS
    }
    df, summary = evaluate_mock(active_mock["counts"], live_targets)
    plan_history = history_df
    if not plan_history.empty and active_mock.get("id") is not None:
        dates = plan_history["mock_date"]
        mock_date = active_mock["mock_date"]
        plan_history = plan_history[
            (dates < mock_date) | ((dates == mock_date) & (plan_history["id"] <= active_mock["id"]))
        ]
    plan = generate_study_plan(df, summary, plan_history)

    prev_score: int | None = None
    if active_mock.get("id") is not None and len(history_df) >= 2:
        chron = history_df.sort_values(
            by=["mock_date", "id"], ascending=[True, True]
        ).reset_index(drop=True)
        matches = chron.index[chron["id"] == active_mock["id"]].tolist()
        if matches and matches[0] > 0:
            prev_score = int(chron.loc[matches[0] - 1, "total_score"])

    render_kpi_grid(summary, previous_score=prev_score)
    render_score_ledger(summary)

    with st.container(key="analysis_panels"):
        chart_col, plan_col = st.columns([1.25, 1.0], gap="medium")
        with chart_col:
            with st.container(border=True):
                st.subheader("Subject Score vs. Target")
                fig = build_subject_comparison_chart(df)
                st.plotly_chart(
                    fig,
                    use_container_width=True,
                    config={"displayModeBar": False},
                )

            with st.container(border=True):
                st.subheader("Correct Answers by Subject")
                if summary["total_correct"]:
                    st.plotly_chart(
                        build_subject_correct_pie(df),
                        width="stretch",
                        config={"displayModeBar": False},
                    )
                else:
                    st.caption("This mock has no correct answers to chart.")

        with plan_col:
            with st.container(border=True):
                st.subheader("Study Action Plan")
                render_study_plan_panel(plan)

    with st.container(border=True):
        st.subheader("Subject Breakdown")
        render_subject_breakdown_table(df, summary)
        if active_mock.get("notes"):
            st.caption(f"Session note: {active_mock['notes']}")


def _render_history_view(history_df: pd.DataFrame) -> None:
    """Render multi-mock score trajectory, history manager, and CSV import/export."""
    if history_df.empty:
        st.info(
            "No personal mocks yet. Log a mock or import a CSV to start your history."
        )
    else:
        with st.container(border=True):
            st.subheader("Mock Progression")
            if len(history_df) >= 2:
                metric = st.radio(
                    "Trend metric", ["Score", "Accuracy", "Marks lost"], horizontal=True
                )
                st.plotly_chart(
                    build_trend_chart(history_df, metric),
                    use_container_width=True,
                    config={"displayModeBar": False},
                )
            else:
                st.info(
                    "Log at least one more mock test to unlock your multi-mock trend chart."
                )

        with st.container(border=True):
            st.subheader("Saved Mock Tests")
            render_history_table(history_df)

            options = {
                int(row["id"]): f"{row['mock_name']} ({row['mock_date']}) — {int(row['total_score'])}/300"
                for _, row in history_df.iterrows()
            }
            selected_id = st.selectbox(
                "Select a mock",
                options=list(options),
                format_func=lambda mid: options[mid],
                key="history_manage_select",
            )
            open_col, edit_col, delete_col = st.columns(3)
            if open_col.button("Open in Overview", width="stretch"):
                st.session_state["active_mock_id"] = selected_id
                st.session_state["preview_mock"] = None
                st.session_state["next_view"] = "Overview"
                st.rerun()
            if edit_col.button("Edit Mock", width="stretch"):
                _start_edit(_row_to_mock_dict(history_df.loc[history_df["id"] == selected_id].iloc[0]))
            if delete_col.button("Delete Mock", width="stretch"):
                st.session_state["confirm_delete_id"] = selected_id

            if st.session_state.get("confirm_delete_id") == selected_id:
                st.warning(f"Delete {options[selected_id]} from your history?")
                confirm, cancel = st.columns(2)
                if confirm.button("Confirm Delete", type="primary", width="stretch"):
                    try:
                        delete_mock(selected_id)
                    except sqlite3.Error:
                        st.error("Could not delete this mock. Try again.")
                    else:
                        st.session_state.pop("confirm_delete_id", None)
                        if st.session_state["active_mock_id"] == selected_id:
                            st.session_state["active_mock_id"] = None
                        st.toast("Mock removed from history.")
                        st.rerun()
                if cancel.button("Keep Mock", width="stretch"):
                    st.session_state.pop("confirm_delete_id", None)
                    st.rerun()
            else:
                st.session_state.pop("confirm_delete_id", None)

    with st.container(border=True):
        st.subheader("Import & Export CSV")
        csv_col1, csv_col2 = st.columns([1.6, 1])
        with csv_col1:
            uploaded = st.file_uploader(
                "Import mocks from CSV",
                type=["csv"],
                help="Required columns: mock_name, mock_date, physics_correct, physics_incorrect, chemistry_correct, chemistry_incorrect, math_correct, math_incorrect.",
            )
            if uploaded is not None:
                if st.button("Import Uploaded CSV", type="primary"):
                    try:
                        added = import_mocks_csv(read_mocks_csv(uploaded.getvalue()))
                    except ValueError as exc:
                        messages = str(exc).splitlines()
                        st.error(messages[0])
                        for message in messages[1:]:
                            st.text(message)
                    except sqlite3.Error:
                        st.error("Could not import the CSV. No rows were saved. Try again.")
                    else:
                        if added:
                            st.session_state["refresh_history"] = f"Imported {added} personal mock(s)."
                            st.rerun()
                        else:
                            st.info("No new mocks to import. Exact duplicates are skipped.")
        with csv_col2:
            st.write("Backup or open your mock log in spreadsheets:")
            st.download_button(
                "Export Personal Mocks (CSV)",
                data=export_mocks_csv(),
                file_name="jee_mocks_export.csv",
                mime="text/csv",
                width="stretch",
            )


def _render_sidebar(history_df: pd.DataFrame) -> None:
    st.sidebar.header("Study Workspace")

    if not history_df.empty:
        mock_ids = history_df["id"].astype(int).tolist()
        if st.session_state["active_mock_id"] not in mock_ids:
            st.session_state["active_mock_id"] = mock_ids[0]

        labels = {
            int(r["id"]): f"{r['mock_name']} ({int(r['total_score'])}/300)"
            for _, r in history_df.iterrows()
        }
        chosen_id = st.sidebar.selectbox(
            "Inspecting mock",
            options=mock_ids,
            index=mock_ids.index(st.session_state["active_mock_id"]),
            format_func=lambda mid: labels[mid],
        )
        if chosen_id != st.session_state["active_mock_id"]:
            st.session_state["active_mock_id"] = chosen_id
            st.session_state["preview_mock"] = None
            st.session_state["whatif_mock_key"] = None
            st.rerun()

    st.sidebar.caption("Light or Dark is under ⋮ → Settings → Theme.")
    st.sidebar.divider()
    st.sidebar.subheader("JEE Main Marking Scheme")
    st.sidebar.markdown(
        "- **Correct:** `+4` marks\n"
        "- **Incorrect:** `−1` mark (`+1` if skipped, `+5` if corrected)\n"
        "- **Unattempted:** `0` marks\n"
        "- **Paper:** `25` Qs per subject (`300` total)"
    )


def main() -> None:
    _init_session_state()
    next_view = st.session_state.pop("next_view", None)
    if next_view is not None:
        st.session_state["active_view"] = next_view
    try:
        history_df = load_mocks()
    except (ValueError, OSError, sqlite3.Error):
        st.error("Could not open mock history. Check that the local database is accessible and supported.")
        return
    _render_sidebar(history_df)

    active_mock: dict | None = st.session_state.get("preview_mock")
    if active_mock is None and not history_df.empty:
        selected_id = st.session_state.get("active_mock_id")
        matched = history_df[history_df["id"] == selected_id]
        row = matched.iloc[0] if not matched.empty else history_df.iloc[0]
        active_mock = _row_to_mock_dict(row)

    render_workspace_header(
        active_label=active_mock["mock_name"] if active_mock else None,
        total_saved=len(history_df),
    )

    message = st.session_state.pop("refresh_history", None)
    if message:
        st.success(message)

    if active_mock is None and st.session_state["active_view"] != "History":
        st.subheader("Log your first mock")
        st.write(
            "Enter the answer counts for each subject to see your score and study priorities. "
            "Already tracking mocks in a spreadsheet? Import them from History."
        )

    if active_mock is not None and active_mock.get("id") is None:
        p_col1, p_col2 = st.columns([3, 1])
        with p_col1:
            st.info(
                f"Previewing **{html.escape(active_mock['mock_name'])}** (not yet saved to history)."
            )
        with p_col2:
            if st.button("Exit Preview", width="stretch"):
                st.session_state["preview_mock"] = None
                st.rerun()

    nav_options = ["Log Mock", "History"] if active_mock is None else ["Overview", "Log Mock", "History"]
    if st.session_state["active_view"] not in nav_options:
        st.session_state["active_view"] = nav_options[0]

    selected_view = st.segmented_control(
        "Workspace view",
        options=nav_options,
        key="active_view",
        label_visibility="collapsed",
    )
    if selected_view == "Log Mock" or (active_mock is None and selected_view is None):
        if st.session_state["editing_mock_id"] is not None and history_df.empty:
            st.session_state["editing_mock_id"] = None
        _render_logger_section()
    elif selected_view == "History":
        _render_history_view(history_df)
    else:
        _render_analysis_view(active_mock, history_df)


if __name__ == "__main__":
    main()
