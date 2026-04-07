# Decisions

- 2026-02-26: Keep `/docs/CONTEXT` as a standard persona/context pack for new projects. Rationale: improves tone matching, clarifying-question behavior, and stakeholder-aware drafting quality.
- 2026-02-26: Remove `/docs/CONTEXT/GLOBAL-INSTRUCTIONS.md`. Rationale: it duplicates `about-me.md` and increases drift risk; a smaller context set is easier to maintain reliably.
- 2026-03-16: Build the first DashboardBot release as a lightweight static app with a tiny Node server. Rationale: it keeps setup nearly zero, works well for rapid CSV exploration, and avoids framework overhead while the product shape is still being discovered.
- 2026-03-16: Optimize the current parser and charts for a known content-export schema instead of trying to infer arbitrary spreadsheet structures. Rationale: this delivers a working dashboard immediately and creates a concrete baseline before investing in schema mapping.
- 2026-03-16: Export filtered page-list results as CSV from the client. Rationale: the dashboard is acting as an audit tool, so users need a way to carry the narrowed list back into spreadsheet workflows.
- 2026-03-16: Keep date filtering symmetrical across created and updated timestamps at the year level. Rationale: the CSV already provides both `Authored on` and `Updated`, and year-level controls add useful audit slicing without adding the complexity of full date-range UX yet.
- 2026-03-16: Make authored-year and updated-year filters multi-select instead of single-select. Rationale: year slicing is often comparative rather than exclusive, and checkbox dropdowns preserve a compact layout while allowing users to combine several years in one view.
