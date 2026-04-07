# Commands

## Template safety (once per new repo clone)
- Enable template guard hook: `git config core.hooksPath .githooks`
- Bypass once (if needed): `SKIP_TEMPLATE_GUARD=1 git commit -m "..."`.

## Install
- No install step required for the current prototype.

## Run
- `npm start`

## Test
- No automated test suite yet.
- For manual verification, run `npm start` and review the dashboard at `http://localhost:4173`.

## Lint/Format
- No lint or format command configured yet.
