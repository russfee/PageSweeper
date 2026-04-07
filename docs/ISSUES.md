# Issues

- 2026-03-16: A responsive regression caused the compact header to reopen into a two-column layout at mid-width breakpoints. Fix: explicitly kept `.hero.hero-compact` at a single column inside the breakpoint rules so the title and controls stay grouped.
- 2026-03-16: Local verification briefly failed because port `4173` was already in use from an earlier server session. Fix: reused the existing running instance for browser validation and shut down the duplicate startup attempt.
- 2026-03-16: Active filter pills did not fully sync all controls when clearing a filter, which would have left the new updated-year dropdown showing a stale value after pill removal. Fix: route pill removal through a dedicated `clearFilter()` helper and sync each corresponding input/select explicitly.
