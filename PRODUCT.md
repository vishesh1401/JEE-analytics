# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

JEE Main aspirants preparing across Physics, Chemistry, and Mathematics who take regular 300-mark mock tests (25 questions per subject, +4 for correct, -1 for incorrect) and want a focused workspace to log tests, spot negative-marking bleed, track score progression, and turn weak subjects into concrete study priorities.

## Product Purpose

Help JEE aspirants turn raw mock test answer counts into clear diagnostic insight, target gap tracking, multi-mock progression, and actionable study recommendations.

## Positioning

Unlike generic spreadsheets or static calculators, JEE Analytics frames every mock around the true +4 / -1 JEE Main scoring economics: gross marks earned, negative marks lost vs. skipping, attempt discipline out of 25 questions per subject, and concrete study-session next actions.

## Operating Context

Used at a study desk on laptop or phone immediately after completing a mock test or during weekly revision planning. Requires glare-free readability, fast keyboard/number entry, zero accidental data loss on widget interaction, and a private workspace for the student's own logged mocks.

## Capabilities and Constraints

- **Stack:** Next.js App Router, React, Node.js 22.16+, SQLite (`node:sqlite`), CSV import/export.
- **Exam Rules:** JEE Main standard pattern — 3 subjects (Physics, Chemistry, Mathematics), 25 questions per subject (75 total), +4 marks per correct answer, -1 mark per incorrect answer, 0 for unattempted, 100 marks max per subject (300 total, min -75).
- **Persistence:** SQLite for local use and browser-scoped IndexedDB for the public Vercel build. Both support CSV export and import.
- **Honesty:** Study guidance uses recorded results and explicit rules. Avoid fabricated percentiles and official NTA rank claims.

## Brand Commitments

- **Name:** JEE Analytics
- **Tone:** Calm, encouraging, analytical, productive — focused on measurable progress rather than anxiety or gamification.
- **Aesthetic direction.** A petrol rail frames a mineral-green workspace. Condensed headings and numerals, leaf and clay answer marks, and ruled data rows support mock review and score logging. A dark appearance is available.

## Evidence on Hand

- The Next.js workspace includes mock logging, previews, target simulation, progression, and rule-based study suggestions.
- History, progression, and CSV exports use personal records. First-run onboarding points students to the mock logger and CSV import.
- Tests cover scoring, recommendations, the SQLite migration, and CSV integrity.

## Product Principles

1. **Zero lost work:** Widget changes, target simulations, and refreshes never silently erase entered data or logged mocks.
2. **Surface the real +4 / -1 cost:** Always make negative-marking bleed and attempt rate visible alongside net score.
3. **Every screen ends in action:** Diagnostics name the exact bottleneck (accuracy vs. attempt volume) and suggest the next study move.
4. **Stay calm and scannable** with tabular numerals, readable contrast, and restrained status colors.
