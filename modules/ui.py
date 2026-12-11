"""Presentation helpers, warm daylight styling, and Plotly charts for JEE Analytics."""

from __future__ import annotations

import html

import pandas as pd
import plotly.graph_objects as go
import streamlit as st

def inject_workspace_styles() -> None:
    """Match the workspace surfaces and semantic states to Streamlit’s active theme."""
    st.markdown(
        """
        <style>
        .stApp {
            --bg-canvas: light-dark(#F7F5F0, #101318);
            --bg-card: light-dark(#FFFFFF, #1B2028);
            --bg-recessed: light-dark(#EFECE5, #242B35);
            --border-hairline: light-dark(#E4E0D8, #36414F);
            --border-strong: light-dark(#AAA194, #647184);
            --ink-primary: light-dark(#1B2028, #EDF0F4);
            --ink-secondary: light-dark(#525B66, #BEC7D3);
            --ink-muted: light-dark(#616A77, #A9B4C2);
            --accent-cobalt: light-dark(#23569B, #A3C9FF);
            --action-ink: light-dark(#FFFFFF, #131820);
            --action-hover: light-dark(#1B437A, #C1DAFF);
            --info-bg: light-dark(#EBF2FA, #202F45);
            --info-border: light-dark(#B8CEE8, #496891);
            --state-sage: light-dark(#236B4E, #97DCB6);
            --state-sage-bg: light-dark(#EAF4EE, #20382E);
            --state-sage-border: light-dark(#B4DEC8, #49785F);
            --state-ochre: light-dark(#925705, #FFD08B);
            --state-ochre-bg: light-dark(#FDF3E3, #3D3021);
            --state-ochre-border: light-dark(#ECCFA0, #816340);
            --state-crimson: light-dark(#A63232, #FFACA7);
            --state-crimson-bg: light-dark(#FCECEC, #41292C);
            --state-crimson-border: light-dark(#E8B8B8, #89545B);
            --plot-skipped: light-dark(#C8C0B3, #647184);
        }

        .stMainBlockContainer {
            padding-top: 3.5rem;
            padding-bottom: 2.5rem;
            max-width: 1200px;
        }
        button:focus-visible,
        input:focus-visible,
        textarea:focus-visible,
        [tabindex]:focus-visible {
            outline: 2px solid var(--accent-cobalt);
            outline-offset: 2px;
        }
        div[data-testid="stVerticalBlockBorderWrapper"] {
            background-color: var(--bg-card);
            border-radius: 12px;
        }

        .stApp [data-testid="stBaseButton-segmented_controlActive"] {
            color: var(--accent-cobalt);
            background-color: var(--info-bg);
            border-color: var(--accent-cobalt);
        }
        .stApp [data-testid="stBaseButton-primary"]:not(:disabled) {
            color: var(--action-ink);
            background-color: var(--accent-cobalt);
            border-color: var(--accent-cobalt);
        }
        .stApp [data-testid="stBaseButton-primary"]:hover:not(:disabled) {
            background-color: var(--action-hover);
            border-color: var(--action-hover);
        }
        .stApp [data-testid="stPlotlyChart"] :is(.xtick, .ytick) text {
            fill: var(--ink-secondary) !important;
        }
        @media (max-width: 760px) {
            .st-key-analysis_panels [data-testid="stHorizontalBlock"] {
                flex-direction: column;
            }
            .st-key-analysis_panels [data-testid="stColumn"] {
                width: 100%;
            }
        }

        /* Workspace Header */
        .jee-header {
            display: flex;
            flex-wrap: wrap;
            align-items: flex-end;
            justify-content: space-between;
            gap: 0.75rem 1.25rem;
            padding-bottom: 0.9rem;
            margin-bottom: 0.9rem;
            border-bottom: 1px solid var(--border-hairline);
        }
        .jee-title {
            font-size: 1.7rem;
            font-weight: 700;
            letter-spacing: -0.025em;
            color: var(--ink-primary);
            line-height: 1.15;
            margin: 0;
        }
        .jee-subtitle {
            font-size: 0.9rem;
            color: var(--ink-secondary);
            margin-top: 0.25rem;
        }
        .jee-context-pill {
            display: inline-flex;
            align-items: center;
            gap: 0.45rem;
            padding: 0.35rem 0.75rem;
            border-radius: 999px;
            border: 1px solid var(--border-hairline);
            background-color: var(--bg-card);
            font-size: 0.82rem;
            font-weight: 600;
            color: var(--ink-secondary);
            overflow-wrap: anywhere;
            min-width: 0;
        }
        /* Responsive 4-up / 2x2 KPI Grid */
        .kpi-grid {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 0.75rem;
            margin-bottom: 0.85rem;
        }
        @media (max-width: 760px) {
            .kpi-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 0.6rem;
            }
        }
        .kpi-card {
            background-color: var(--bg-card);
            border: 1px solid var(--border-hairline);
            border-radius: 12px;
            padding: 0.9rem 1rem;
        }
        .kpi-label {
            font-size: 0.78rem;
            font-weight: 600;
            color: var(--ink-secondary);
            margin-bottom: 0.3rem;
        }
        .kpi-value {
            font-variant-numeric: tabular-nums;
            font-size: 1.48rem;
            font-weight: 600;
            color: var(--ink-primary);
            line-height: 1.2;
        }
        .kpi-sub {
            font-size: 0.78rem;
            font-weight: 500;
            margin-top: 0.3rem;
            line-height: 1.3;
        }
        .tone-neutral { color: var(--ink-secondary); }
        .tone-sage { color: var(--state-sage); }
        .tone-ochre { color: var(--state-ochre); }
        .tone-crimson { color: var(--state-crimson); }
        .tone-cobalt { color: var(--accent-cobalt); }

        /* Score Ledger Strip (Signature Move) */
        .ledger-card {
            background-color: var(--bg-card);
            border: 1px solid var(--border-hairline);
            border-radius: 12px;
            padding: 0.85rem 1.05rem;
            margin-bottom: 1rem;
        }
        .ledger-top {
            display: flex;
            flex-wrap: wrap;
            justify-content: space-between;
            align-items: center;
            gap: 0.5rem 1rem;
            margin-bottom: 0.55rem;
        }
        .ledger-title {
            font-size: 0.85rem;
            font-weight: 700;
            color: var(--ink-primary);
        }
        .ledger-math {
            font-variant-numeric: tabular-nums;
            font-size: 0.82rem;
            color: var(--ink-secondary);
        }
        .ledger-bar {
            display: flex;
            width: 100%;
            height: 10px;
            border-radius: 999px;
            overflow: hidden;
            background-color: var(--bg-recessed);
        }
        .ledger-seg-correct { background-color: var(--state-sage); }
        .ledger-seg-incorrect { background-color: var(--state-crimson); }
        .ledger-seg-skip { background-color: var(--plot-skipped); }
        .ledger-legend {
            display: flex;
            flex-wrap: wrap;
            gap: 0.75rem 1.25rem;
            margin-top: 0.5rem;
            font-size: 0.78rem;
            color: var(--ink-secondary);
        }
        .dot {
            display: inline-block;
            width: 8px;
            height: 8px;
            border-radius: 999px;
            margin-right: 0.35rem;
        }

        /* Diagnostic Banner & Subject Action Cards */
        .diag-banner {
            border-radius: 12px;
            padding: 0.85rem 1rem;
            margin-bottom: 0.75rem;
            border: 1px solid var(--border-hairline);
            background-color: var(--bg-card);
        }
        .diag-banner.success {
            background-color: var(--state-sage-bg);
            border-color: var(--state-sage-border);
        }
        .diag-banner.warning {
            background-color: var(--state-ochre-bg);
            border-color: var(--state-ochre-border);
        }
        .diag-banner.info {
            background-color: var(--info-bg);
            border-color: var(--info-border);
        }
        .diag-title {
            font-size: 0.95rem;
            font-weight: 700;
            color: var(--ink-primary);
            margin-bottom: 0.2rem;
        }
        .diag-body {
            font-size: 0.85rem;
            color: var(--ink-secondary);
            line-height: 1.45;
        }

        .action-card {
            background-color: var(--bg-card);
            border: 1px solid var(--border-hairline);
            border-radius: 12px;
            padding: 0.75rem 0.9rem;
            margin-bottom: 0.6rem;
        }
        .action-head {
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 0.5rem;
            margin-bottom: 0.25rem;
        }
        .action-subj {
            font-size: 0.9rem;
            font-weight: 700;
            color: var(--ink-primary);
        }
        .status-pill {
            font-size: 0.72rem;
            font-weight: 600;
            padding: 0.16rem 0.55rem;
            border-radius: 999px;
            border: 1px solid transparent;
            white-space: nowrap;
        }
        .pill-on_track {
            background-color: var(--state-sage-bg);
            border-color: var(--state-sage-border);
            color: var(--state-sage);
        }
        .pill-bleed {
            background-color: var(--state-crimson-bg);
            border-color: var(--state-crimson-border);
            color: var(--state-crimson);
        }
        .pill-volume {
            background-color: var(--info-bg);
            border-color: var(--info-border);
            color: var(--accent-cobalt);
        }
        .pill-rebuild {
            background-color: var(--state-ochre-bg);
            border-color: var(--state-ochre-border);
            color: var(--state-ochre);
        }
        .action-text {
            font-size: 0.82rem;
            color: var(--ink-secondary);
            line-height: 1.45;
        }

        /* Live subject card preview footer */
        .subject-live-bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 0.25rem 0.6rem;
            padding: 0.5rem 0.65rem;
            margin-top: 0.45rem;
            border-radius: 8px;
            background-color: var(--bg-canvas);
            border: 1px solid var(--border-hairline);
            font-size: 0.79rem;
            color: var(--ink-secondary);
            font-variant-numeric: tabular-nums;
        }
        .subject-card-title {
            font-size: 1.02rem;
            font-weight: 700;
            color: var(--ink-primary);
            margin-bottom: 0.1rem;
        }
        .subject-card-meta {
            font-size: 0.76rem;
            color: var(--ink-muted);
            margin-bottom: 0.55rem;
        }

        /* Clean warm-daylight responsive tables */
        .jee-table-wrap {
            width: 100%;
            overflow-x: auto;
            border: 1px solid var(--border-hairline);
            border-radius: 10px;
            background-color: var(--bg-card);
        }
        .jee-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 0.85rem;
            font-variant-numeric: tabular-nums;
        }
        .jee-table th {
            background-color: var(--bg-recessed);
            color: var(--ink-secondary);
            font-weight: 600;
            text-align: right;
            padding: 0.55rem 0.75rem;
            border-bottom: 1px solid var(--border-hairline);
            white-space: nowrap;
        }
        .jee-table th:first-child,
        .jee-table td:first-child {
            text-align: left;
            font-weight: 600;
            color: var(--ink-primary);
        }
        .jee-table td {
            padding: 0.55rem 0.75rem;
            text-align: right;
            color: var(--ink-primary);
            border-bottom: 1px solid var(--border-hairline);
            white-space: nowrap;
        }
        .jee-table tr:last-child td {
            border-bottom: none;
        }
        .jee-table tr.total-row td {
            background-color: var(--bg-canvas);
            font-weight: 700;
            border-top: 1px solid var(--border-strong);
        }
        .cell-sage { color: var(--state-sage) !important; font-weight: 600; }
        .cell-crimson { color: var(--state-crimson) !important; font-weight: 600; }
        .cell-ochre { color: var(--state-ochre) !important; font-weight: 600; }
        </style>
        """,
        unsafe_allow_html=True,
    )


def render_workspace_header(
    active_label: str | None = None,
    total_saved: int = 0,
) -> None:
    """Render the clean top workspace header with optional active-mock context pill."""
    pill_html = ""
    if active_label:
        pill_html = (
            '<div class="jee-context-pill">'
            f"{html.escape(active_label)} "
            f"({total_saved} saved)</div>"
        )

    st.markdown(
        f"""
        <div class="jee-header">
            <div>
                <h1 class="jee-title">JEE Analytics</h1>
                <div class="jee-subtitle">
                    JEE Main Mock Workspace · +4 Correct, −1 Incorrect · 300 Marks
                </div>
            </div>
            {pill_html}
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_kpi_grid(summary: dict, previous_score: int | None = None) -> None:
    """Render the 4-card KPI grid (4 columns desktop, 2x2 mobile)."""
    score = int(summary["total_score"])
    target = int(summary["total_target"])
    signed_delta = int(summary["signed_delta"])
    accuracy = float(summary["overall_accuracy"])
    attempt_rate = float(summary["overall_attempt_rate"])
    neg_marks = int(summary["total_negative"])
    skip_recovery = int(summary["skip_marks_recovered"])
    shortfall_total = int(summary["shortfall_total"])
    below_count = int(summary.get("below_target_count", len(summary["priority_subjects"])))

    if previous_score is not None:
        diff = score - previous_score
        score_sub = f"{diff:+d} vs previous mock · {summary['total_attempted']}/75 Qs"
        score_tone = "tone-sage" if diff >= 0 else "tone-ochre"
    else:
        score_sub = f"+{summary['total_gross']} gross · −{neg_marks} negative"
        score_tone = "tone-neutral"

    acc_tone = (
        "tone-sage"
        if accuracy >= 82.0
        else ("tone-ochre" if accuracy >= 70.0 else "tone-crimson")
    )
    neg_tone = (
        "tone-sage"
        if neg_marks <= 6
        else ("tone-ochre" if neg_marks <= 14 else "tone-crimson")
    )

    if signed_delta >= 0 and shortfall_total == 0:
        delta_val = f"+{signed_delta}"
        delta_sub = f"All targets met (goal {target})"
        delta_tone = "tone-sage"
    elif signed_delta >= 0:
        delta_val = f"+{signed_delta}"
        delta_sub = f"Surplus overall · {shortfall_total} short in {below_count} subject(s)"
        delta_tone = "tone-ochre"
    else:
        delta_val = f"{signed_delta:+d}"
        delta_sub = f"{shortfall_total} marks needed across {below_count or 1} subject(s)"
        delta_tone = "tone-crimson" if signed_delta <= -30 else "tone-ochre"

    cards_html = f"""
    <div class="kpi-grid">
        <div class="kpi-card">
            <div class="kpi-label">Net Score</div>
            <div class="kpi-value">{score}<span style="font-size:0.95rem;color:var(--ink-muted);">/300</span></div>
            <div class="kpi-sub {score_tone}">{html.escape(score_sub)}</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-label">Accuracy</div>
            <div class="kpi-value">{accuracy:.1f}%</div>
            <div class="kpi-sub {acc_tone}">{summary['total_correct']} right · {attempt_rate:.0f}% attempted</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-label">Negative Bleed</div>
            <div class="kpi-value">−{neg_marks}</div>
            <div class="kpi-sub {neg_tone}">{summary['total_incorrect']} wrong · +{skip_recovery} if skipped</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-label">Vs. Target ({target})</div>
            <div class="kpi-value">{delta_val}</div>
            <div class="kpi-sub {delta_tone}">{html.escape(delta_sub)}</div>
        </div>
    </div>
    """
    st.markdown(cards_html, unsafe_allow_html=True)


def render_score_ledger(summary: dict) -> None:
    """Render the JEE +4/-1 Score Ledger & 75-question attempt proportion bar."""
    correct = int(summary["total_correct"])
    incorrect = int(summary["total_incorrect"])
    unattempted = int(summary["total_unattempted"])
    total_q = max(1, correct + incorrect + unattempted)

    pct_c = round((correct / total_q) * 100, 2)
    pct_i = round((incorrect / total_q) * 100, 2)
    pct_u = max(0.0, round(100.0 - pct_c - pct_i, 2))

    st.markdown(
        f"""
        <div class="ledger-card">
            <div class="ledger-top">
                <div class="ledger-title">Question &amp; Marks Ledger (75 Questions)</div>
                <div class="ledger-math">
                    +{summary['total_gross']} earned − {summary['total_negative']} penalty = {summary['total_score']} net
                </div>
            </div>
            <div class="ledger-bar" role="img" aria-label="Question distribution: {correct} correct, {incorrect} incorrect, {unattempted} unattempted">
                <div class="ledger-seg-correct" style="width:{pct_c}%"></div>
                <div class="ledger-seg-incorrect" style="width:{pct_i}%"></div>
                <div class="ledger-seg-skip" style="width:{pct_u}%"></div>
            </div>
            <div class="ledger-legend">
                <span><span class="dot" style="background:var(--state-sage);"></span>Correct: <strong>{correct}</strong> (+{summary['total_gross']})</span>
                <span><span class="dot" style="background:var(--state-crimson);"></span>Incorrect: <strong>{incorrect}</strong> (−{summary['total_negative']})</span>
                <span><span class="dot" style="background:var(--plot-skipped);"></span>Unattempted: <strong>{unattempted}</strong> (0)</span>
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_study_plan_panel(plan: dict) -> None:
    """Render the study-action headline and per-subject coaching cards."""
    tone = html.escape(plan["headline_tone"])
    st.markdown(
        f"""
        <div class="diag-banner {tone}">
            <div class="diag-title">{html.escape(plan['headline'])}</div>
            <div class="diag-body">{html.escape(plan['headline_detail'])}</div>
        </div>
        """,
        unsafe_allow_html=True,
    )

    for item in plan["subject_actions"]:
        status = html.escape(item["status"])
        st.markdown(
            f"""
            <div class="action-card">
                <div class="action-head">
                    <span class="action-subj">{html.escape(item['subject'])} ({item['score']}/{item['target']})</span>
                    <span class="status-pill pill-{status}">{html.escape(item['status_label'])}</span>
                </div>
                <div class="action-text">
                    <strong>Diagnosis:</strong> {html.escape(item['diagnosis'])}<br/>
                    <strong>Next drill:</strong> {html.escape(item['next_action'])}
                </div>
            </div>
            """,
            unsafe_allow_html=True,
        )

    if plan.get("trajectory_note"):
        st.caption(plan["trajectory_note"])


def render_subject_breakdown_table(df: pd.DataFrame, summary: dict) -> None:
    """Render a crisp, warm-daylight HTML subject breakdown table with Totals row."""
    rows_html = ""
    for _, r in df.iterrows():
        gap = int(r["Gap"])
        gap_cls = "cell-sage" if gap <= 0 else ("cell-crimson" if gap >= 15 else "cell-ochre")
        gap_str = f"{-gap:+d}" if gap != 0 else "0"
        rows_html += (
            f"<tr>"
            f"<td>{html.escape(str(r['Subject']))}</td>"
            f"<td>{int(r['Correct'])}</td>"
            f"<td>{int(r['Incorrect'])}</td>"
            f"<td>{int(r['Unattempted'])}</td>"
            f"<td>−{int(r['Neg. Marks'])}</td>"
            f"<td><strong>{int(r['Score'])}</strong></td>"
            f"<td>{int(r['Target'])}</td>"
            f'<td class="{gap_cls}">{gap_str}</td>'
            f"<td>{float(r['Accuracy (%)']):.1f}%</td>"
            f"<td>{float(r['Attempt (%)']):.0f}%</td>"
            f"</tr>"
        )

    delta = int(summary["signed_delta"])
    tot_cls = "cell-sage" if delta >= 0 else "cell-crimson"
    rows_html += (
        f'<tr class="total-row">'
        f"<td>Total (300)</td>"
        f"<td>{int(summary['total_correct'])}</td>"
        f"<td>{int(summary['total_incorrect'])}</td>"
        f"<td>{int(summary['total_unattempted'])}</td>"
        f"<td>−{int(summary['total_negative'])}</td>"
        f"<td>{int(summary['total_score'])}</td>"
        f"<td>{int(summary['total_target'])}</td>"
        f'<td class="{tot_cls}">{delta:+d}</td>'
        f"<td>{float(summary['overall_accuracy']):.1f}%</td>"
        f"<td>{float(summary['overall_attempt_rate']):.0f}%</td>"
        f"</tr>"
    )

    st.markdown(
        f"""
        <div class="jee-table-wrap" tabindex="0" role="region" aria-label="Scrollable mock results">
            <table class="jee-table">
                <thead>
                    <tr>
                        <th>Subject</th>
                        <th>Correct</th>
                        <th>Wrong</th>
                        <th>Skip</th>
                        <th>Neg (−1)</th>
                        <th>Score</th>
                        <th>Target</th>
                        <th>Vs. Target</th>
                        <th>Accuracy</th>
                        <th>Attempted</th>
                    </tr>
                </thead>
                <tbody>
                    {rows_html}
                </tbody>
            </table>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_history_table(history_df: pd.DataFrame) -> None:
    """Render saved mocks in a warm-daylight table with zero horizontal clipping."""
    rows_html = ""
    for _, r in history_df.iterrows():
        rows_html += (
            f"<tr>"
            f"<td>{html.escape(str(r['mock_name']))}</td>"
            f"<td>{html.escape(str(r['mock_date']))}</td>"
            f"<td><strong>{int(r['total_score'])}</strong>/300</td>"
            f"<td>{int(r['total_target'])}</td>"
            f'<td class="cell-crimson">−{int(r["total_negative"])}</td>'
            f"<td>{float(r['overall_accuracy']):.1f}%</td>"
            f"<td>{int(r['physics_score'])}</td>"
            f"<td>{int(r['chemistry_score'])}</td>"
            f"<td>{int(r['math_score'])}</td>"
            f"</tr>"
        )

    st.markdown(
        f"""
        <div class="jee-table-wrap" tabindex="0" role="region" aria-label="Scrollable mock results">
            <table class="jee-table">
                <thead>
                    <tr>
                        <th>Mock Test</th>
                        <th>Date</th>
                        <th>Net Score</th>
                        <th>Target</th>
                        <th>Neg. Lost</th>
                        <th>Accuracy</th>
                        <th>Phy</th>
                        <th>Chem</th>
                        <th>Math</th>
                    </tr>
                </thead>
                <tbody>
                    {rows_html}
                </tbody>
            </table>
        </div>
        """,
        unsafe_allow_html=True,
    )


def build_subject_comparison_chart(df: pd.DataFrame) -> go.Figure:
    """Compare each subject with its target using the active Streamlit chart theme."""
    fig = go.Figure()
    for label, column, pattern in (("Score", "Score", ""), ("Target", "Target", "/")):
        fig.add_bar(
            name=label,
            x=df["Subject"],
            y=df[column],
            marker_pattern_shape=pattern,
            text=df[column],
            textposition="outside",
            hovertemplate="%{x} · %{y}/100<extra>%{fullData.name}</extra>",
        )
    fig.update_layout(
        barmode="group",
        height=320,
        margin=dict(l=10, r=12, t=16, b=16),
        legend=dict(orientation="h", y=1.12),
        yaxis=dict(title="Marks", range=[min(-5, int(df["Score"].min()) - 10), 115]),
    )
    return fig


def build_subject_correct_pie(df: pd.DataFrame) -> go.Figure:
    """Show each subject's share of the mock's correct answers."""
    fig = go.Figure()
    fig.add_pie(
        labels=df["Subject"].tolist(),
        values=df["Correct"].tolist(),
        sort=False,
        textinfo="percent",
        hovertemplate="%{label}<br>%{value} correct · %{percent}<extra></extra>",
    )
    fig.update_layout(
        height=290,
        margin=dict(l=12, r=12, t=8, b=8),
        legend=dict(orientation="h", x=0.5, xanchor="center", y=-0.06),
    )
    return fig


def build_trend_chart(history_df: pd.DataFrame, metric: str = "Score") -> go.Figure:
    """Show a compact trend, with a rolling average based on three complete mocks."""
    ordered = history_df.sort_values(["mock_date", "id"]).reset_index(drop=True)
    data_column, unit = {
        "Score": ("total_score", "marks"),
        "Accuracy": ("overall_accuracy", "%"),
        "Marks lost": ("total_negative", "marks"),
    }[metric]
    values = ordered[data_column]
    mock_numbers = ordered.index + 1
    mock_names = ordered["mock_name"].map(html.escape)
    dates = ordered["mock_date"].map(html.escape)
    hover_data = list(zip(mock_names, dates))
    hover_value = "%{y:.1f}%" if unit == "%" else "%{y:.1f} marks"

    fig = go.Figure()
    fig.add_scatter(
        name=metric,
        x=mock_numbers,
        y=values,
        mode="lines+markers",
        customdata=hover_data,
        hovertemplate=f"%{{customdata[0]}} · %{{customdata[1]}}<br>{hover_value}<extra>%{{fullData.name}}</extra>",
    )
    if metric == "Score":
        fig.add_scatter(
            name="Saved target", x=mock_numbers, y=ordered["total_target"],
            mode="lines", line=dict(dash="dot"),
        )
    if len(values) >= 3:
        fig.add_scatter(
            name="3-mock average", x=mock_numbers, y=values.rolling(3).mean(),
            mode="lines", line=dict(dash="dash", width=2),
            hovertemplate=hover_value + "<extra>%{fullData.name}</extra>",
        )

    fig.update_layout(
        height=330,
        margin=dict(l=10, r=12, t=16, b=16),
        legend=dict(orientation="h", y=1.14),
        xaxis=dict(title="Mock number (oldest first)", dtick=max(1, len(ordered) // 6)),
        yaxis=dict(title="Percent" if unit == "%" else "Marks"),
        hovermode="x",
    )
    return fig
