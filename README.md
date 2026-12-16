# Wilma Exam Grades Exporter

A Manifest V3 browser extension for Chrome and Edge that extracts exam grades from Wilma (`Kokeet`), organizes them into a filterable table with per-subject statistics and an interactive grade trend chart, and exports to Excel (`.xlsx`), CSV, or clipboard.

## Features

- **Smart Column Parsing**: Automatically splits Wilma's `Koe` column into **Exam Name**, **Course Code**, and **Subject**, extracts full teacher names from `Opettaja`, and preserves multi-line exam details.
- **Accurate Grade Classification**:
  - **4–10 School Grades**: Converts modifiers (`10+` → `10.25`, `10-` → `9.75`, `9½` / `9,5` → `9.5`, `9-` → `8.75`) for sorting and averaging.
  - **Point-Based Tests**: Detects ratios such as `13 / 13` or `11,75 / 13` and calculates point percentages separately without skewing 4–10 averages.
  - **Verbal & Pending Grades**: Properly categorizes verbal evaluations (`hyvä`, `hyväksytty +`) and ungraded entries.
- **Interactive Line Chart**: Plots 4–10 grade trends over time with distinct colors per subject, subject checkboxes (`All` / `Clear`), optional full `4–10` Y-axis scale, overall average reference line, and hover tooltips.
- **Multi-Language UI**: Defaults to **Finnish (`Suomi`)** and switches dynamically between **Finnish**, **English**, and **Chinese (`中文`)**, including localized export headers and sheet names.
- **Multi-Institution Background Keep-Alive**: Runs a 10-minute `chrome.alarms` heartbeat across all logged-in `https://*.inschool.fi` instances (e.g., `omnia.inschool.fi` and `espoo.inschool.fi` simultaneously) with `credentials: 'include'`, displays a `!` badge alert if any session expires or redirects to login, and provides a bottom status bar with per-instance status chips, removal buttons, manual ping, and an on/off toggle.
- **Zero-Dependency Exports**:
  - **Excel (`.xlsx`)**: Two worksheets (Exam Details with frozen header & auto-filter, plus Subject Summary).
  - **CSV (`.csv`)**: UTF-8 with BOM for clean opening in Excel.
  - **Clipboard (TSV)**: One-click copy for pasting into Excel or Google Sheets.

## Installation (Chrome Developer Mode)

1. Clone or download this repository to your computer.
2. Open Chrome and navigate to `chrome://extensions` (or `edge://extensions` in Microsoft Edge).
3. Enable **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked** and select the [`wilma-exam-exporter`](wilma-exam-exporter) folder.
5. Pin the extension to your toolbar, open your Wilma **Kokeet (Exams)** page, and click the extension icon to extract and export your grades.

> **Tip**: You can also test locally without a Wilma session by clicking **Import HTML** inside the extension popup and selecting a saved Wilma `Kokeet` HTML page.

## Development & Verification

```bash
node tests/verify.mjs
```
