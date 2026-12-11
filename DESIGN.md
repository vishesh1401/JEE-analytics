---
name: JEE Analytics
description: A study workspace for logging and reviewing JEE Main mock tests.
colors:
  canvas: "#eaf0eb"
  surface: "#f8fbf7"
  quiet: "#e2ebe3"
  ink: "#162e2b"
  secondary: "#425a52"
  border: "#c7d6cc"
  control: "#668479"
  accent: "#1e5a49"
  action-text: "#f8fbf7"
  action-hover: "#164638"
  sage: "#306749"
  penalty: "#8b392b"
  warning: "#775019"
  rail: "#172f35"
  rail-text: "#f2f7ef"
  rail-muted: "#b7c9c5"
  rail-edge: "#40585b"
  rail-active: "#2b4549"
  ledger: "#1a423d"
  ledger-text: "#f5f9ef"
  ledger-muted: "#c2d5c7"
  ledger-edge: "#53746a"
  leaf: "#d9eea3"
  clay: "#f3ab92"
  unmarked: "#789990"
typography:
  display:
    fontFamily: "Barlow Condensed, Public Sans Variable, sans-serif"
    fontSize: "clamp(2.55rem, 4.8vw, 4.15rem)"
    fontWeight: 700
    lineHeight: 0.97
    letterSpacing: "-0.018em"
  section:
    fontFamily: "Barlow Condensed, Public Sans Variable, sans-serif"
    fontSize: "1.85rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.002em"
  score:
    fontFamily: "Barlow Condensed, Public Sans Variable, sans-serif"
    fontSize: "clamp(4rem, 8.2vw, 6rem)"
    fontWeight: 700
    lineHeight: 0.87
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Public Sans Variable, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  field-label:
    fontFamily: "Public Sans Variable, sans-serif"
    fontSize: "0.87rem"
    fontWeight: 650
rounded:
  mark: "1px"
  control: "7px"
  segment: "8px"
  disclosure: "9px"
  surface: "14px"
spacing:
  action-gap: "8px"
  analysis-gap: "22px"
  section-gap: "23px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.action-text}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.9rem"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
    textColor: "{colors.action-text}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.9rem"
  button-danger:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.penalty}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.9rem"
  number-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0.55rem 0.7rem"
  navigation-current:
    backgroundColor: "{colors.rail-active}"
    textColor: "{colors.rail-text}"
    rounded: "{rounded.control}"
    padding: "0.5rem 0.9rem"
  score-ledger:
    backgroundColor: "{colors.ledger}"
    textColor: "{colors.ledger-text}"
    rounded: "{rounded.surface}"
    padding: "20px 24px 17px"
  study-plan:
    backgroundColor: "{colors.quiet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
    padding: "18px 20px"
  trend-metrics:
    backgroundColor: "{colors.quiet}"
    rounded: "{rounded.segment}"
    padding: "2px"
---

# Design System: JEE Analytics

## Overview

**Creative North Star:** Mock score sheet

A petrol rail frames a mineral-green workspace. Large condensed numerals lead the score review. A row of answer marks connects the score to the submitted counts, and ruled rows organize subject targets and study actions.

### Key Characteristics

- A dark score surface with leaf-green, clay, and muted green answer marks.
- Condensed headings and large scores, with open sans-serif text for entry and reading.
- Flat panels, straight rules, and restrained color for status and data.

## Colors

- **Workspace.** Mineral canvas, pale surface, and a quiet green tint establish the panel hierarchy. Ink carries primary text and secondary green carries supporting text. Use the stronger control border for interactive outlines.
- **Actions and status.** Deep green fills primary buttons in light mode. Sage signals progress, rust signals a penalty or error, and ochre signals a shortfall.
- **Score and navigation.** The petrol rail uses pale text and leaf focus. The deep green score surface uses leaf for correct marks and the net score, clay for incorrect marks and marks lost, and muted green for skipped answers.
- **Dark appearance.** The workspace shifts to dark green (`#182624` canvas, `#21322f` surface), pale ink (`#eff6ef`), and a light action fill (`#cdeba9`). The rail and score surface keep their distinct tones. The Dark mode switch saves the preference in the browser.

## Typography

- **Barlow Condensed 700** sets the page title, section headings, and score numerals. The overview score sizes from 4 to 6 rem on wider screens and uses 4.3 rem at 560 px and below.
- **Public Sans Variable** sets body copy, field labels, controls, chart labels, and supporting score text. Body text uses 15 px at a 1.5 line height and 14 px at 560 px and below.
- Use tabular numerals for scores, answer entry, tables, and subject comparisons.

## Layout

The desktop rail is 209 px wide and sticky. The content column has a 1380 px maximum width and 24 to 61 px side padding. The overview places the score and subject targets left of the study plan. The logger places answer fields left of the live score and notes.

The rail narrows to 176 px at 1100 px and becomes a two-row header at 860 px. Overview and logger columns stack at 700 px. At 560 px, History shows labeled records and the overview table keeps its subject column visible during horizontal scrolling. At 350 px, the wordmark and theme switch compact, navigation uses text labels, and the logger metadata fields stack.

## Elevation & Depth

Flat surfaces use tonal fills and one-pixel rules. The darker score surface gives result figures the strongest visual weight. A view change enters over 190 ms with a 4 px rise and a short fade. Reduced-motion preferences disable the animation.

## Shapes

Panels and the score ledger use 14 px corners. Buttons and fields use 7 px corners, and the what-if disclosure uses 9 px. Each answer mark is a small rectangle with a 1 px corner. Horizontal rules divide subject entry groups, study actions, and records.

## Components

- **Controls.** Primary actions use a solid fill and darken on hover in light mode. Secondary actions have a stronger control border, and destructive confirmation uses penalty text and border. Most controls have a 44 px minimum height. Disabled buttons dim, and keyboard focus uses a 2 px outline with a 3 px offset.
- **Score ledger.** The headline shows the net score and the gross-minus-penalty calculation. The strip contains 75 equal-width marks grouped by correct, incorrect, and skipped counts. A labeled legend and accessible summary state the counts. A ruled row shows accuracy, marks lost, and the target gap. The logger’s live score preview shares the dark surface and score treatment.
- **Study plan and subject targets.** The quiet plan panel groups subject diagnoses and next actions in ruled rows. The subject score track uses a solid fill and a vertical target tick. Below-zero scores use the penalty color.
- **Navigation and progression.** The current workspace view uses a filled rail row with an icon and chevron. History uses a solid result line, a dotted target line, and a dashed rolling average. A labeled mock selector exposes the point readout by keyboard.

## Do's and Don'ts

### Do

- Do pair every score encoding with a visible label or legend and an accessible description.
- Do use the score surface for the overview result and the live logging readout.

### Don't

- Don't use the leaf and clay answer marks for unrelated decoration.
- Don't introduce shadows to divide data rows.
