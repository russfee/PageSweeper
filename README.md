# DashboardBot

Static spreadsheet-to-dashboard prototype for turning CSV exports into an interactive content audit.

## Run

```bash
npm start
```

Then open `http://localhost:4173`.

## Current capabilities

- Load the bundled sample CSV or upload another CSV
- Filter by search, status, content type, author, authored year, and URL mode
- Inspect KPI cards, authored-year trends, status/type/author breakdowns, and generated insights
- Review a searchable page list
- Export the current filtered result set as CSV

## Current limitation

The current dashboard is optimized for CSVs that look like the bundled content export and expect columns such as `Title`, `Content type`, `Author`, `Authored on`, `Status`, `Updated`, and `Page Alias`.
