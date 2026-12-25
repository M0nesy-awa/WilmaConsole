# Wilma Console (`Wilma-konsoli`)

A minimalist Manifest V3 browser extension for Chrome and Edge featuring a **Home Dashboard + Sub-page** console for Finnish Wilma (`*.inschool.fi`) users: custom banner/GIF cover, daily check-in with campus/geek fortune, exam grade extraction with analytics & trend charts, an independent **Opinnot & Yhteishaku** calculator with stage charts & What-if simulation, and multi-institution background keep-alive with customizable intervals.

## Features

- **Home Dashboard (`Wilma-konsoli`)**:
  - **Custom Hero Banner**: Upload any local image or animated GIF (`≤ 3 MB`, stored in `chrome.storage.local`) with hover controls to change or restore the default cover.
  - **Daily Check-In & Fortune**: Displays the current local date, tracks consecutive check-in streaks, and generates a deterministic daily campus/geek fortune (`Good` / `Avoid`) synchronized across all three languages.
  - **Compact Bento Module Grid**: Clean, extensible overview cards linking into dedicated sub-pages with a unified `← Home` navigation bar.
- **Exam Grades Sub-page**:
  - **Smart Column Parsing**: Splits Wilma's `Koe` column into **Exam Name**, **Course Code**, and **Subject**, extracts full teacher names from `Opettaja`, and preserves multi-line exam details.
  - **Accurate Grade Classification**: Handles Finnish **4–10 school grades** (`10+` → `10.25`, `10-` → `9.75`, `9½` / `9,5` → `9.5`, `9-` → `8.75`), **point-based tests** (`13 / 13`, `11,75 / 13`), **verbal evaluations**, and pending entries.
  - **Interactive Line Chart**: Plots 4–10 grade trends with distinct colors per subject, subject checkboxes, optional full `4–10` Y-axis scale, overall average reference line, and hover tooltips.
  - **Zero-Dependency Exports**: Export to **Excel (`.xlsx`)** (two worksheets), **CSV** (UTF-8 BOM), or **Clipboard (TSV)**.
- **Opinnot & Yhteishaku Sub-page** (independent from exams & keep-alive):
  - **Gradebook Parsing**: Parses Wilma's `#gradebook` hierarchy (2-level and 3-level subjects, including collapsed rows) and ignores conduct (`Käyttäytyminen`) and pass/fail (`S`) entries in averages.
  - **Yhteishaku Calculators**: Computes **Academic avg (`Lukuaineet`)**, **All subjects avg**, **Arts & skills avg & top-3**, and **Vocational points (`1–16 + 1–8`, plus optional `+6` graduation / `+2` 1st preference)**.
  - **Custom Weighting & Presets**: Switch between `LUMA`, `Languages`, `Academic`, `All`, or `Custom` subject selections with custom numeric subject weights.
  - **What-if Grade Simulation**: Temporarily override any numeric subject grade locally to preview how Yhteishaku averages and points change, with one-click reset.
  - **Course-Stage Line Chart**: Plots course grades across stages (`01`, `02`, `03`…) with per-subject checkboxes and quick filters (`All / Academic / Skills / Clear`).
- **Multi-Institution Background Keep-Alive Sub-page**:
  - Runs a configurable `chrome.alarms` heartbeat (presets `5 / 10 / 15 / 20 / 30 min` or custom `1–60 min`) across all logged-in `https://*.inschool.fi` instances (e.g., `omnia.inschool.fi` and `espoo.inschool.fi` simultaneously) with `credentials: 'include'`.
  - Shows a `!` badge alert on the extension icon if any session expires or redirects to login, with a dedicated control & instance management sub-page.
- **Multi-Language UI**: Defaults to **Finnish (`Suomi`)** and switches dynamically between **Finnish**, **English**, and **Chinese (`中文`)**, including localized export headers and sheet names.

## Installation (Chrome Developer Mode)

1. Clone or download this repository to your computer.
2. Open Chrome and navigate to `chrome://extensions` (or `edge://extensions` in Microsoft Edge).
3. Enable **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked** and select the [`wilma-exam-exporter`](wilma-exam-exporter) folder.
5. Pin the extension to your toolbar, open your Wilma page, and click the extension icon to open the Wilma Console.

> **Tip**: Inside both the **Exam Grades** and **Opinnot & Yhteishaku** sub-pages, you can test locally without an active Wilma session by clicking **Import HTML** and selecting a saved Wilma `Kokeet` or `Opinnot` HTML page.

## Development & Verification

```bash
node tests/verify.mjs
```
