# CLAUDE.md — ARTEX-V

ARTEX-V is the Victorious Fleet fork of [BaaRai/ARTEX](https://github.com/BaaRai/ARTEX), a self-hosted, model-agnostic autonomous penetration-testing platform (Go backend, Next.js UI embedded in one binary, PostgreSQL). Licence: **AGPL-3.0**.

## What the fork changes

Only branding, from PR #2:

- README header, ARTEX-V logo, credit line to upstream, and an authorized-use note. The upstream README follows unchanged.
- Web UI: a **Victorious** theme preset (`web/src/styles/presets/victorious.css`), dark mode by default, app name `ARTEX-V`, new logo, favicon and app icon.
- English-only UI: `LOCALES` in `web/src/i18n/index.ts` lists only English. Translation files stay in the repo so upstream merges stay clean; `web/scripts/i18n.test.mjs` checks the English-only behaviour.

The Go module path, Docker images (`ghcr.io/baarai/artex`), workflows and `LICENSE` are deliberately unchanged.

## Rules for this fork

- Keep Victorious changes small and away from upstream code so syncs stay clean. Branding goes in the preset, config and assets, not scattered through components.
- Sync upstream in its own PR named like `sync/upstream-YYYYMMDD` (PR #1 is the example).
- Keep `LICENSE`, the upstream credit and the authorized-use note. AGPL means anyone who uses a hosted ARTEX-V must be able to get its source.
- Authorized use only: test systems you own or have written permission to test. Do not add features that weaken scope rules, approval gates, budgets or the egress guard.

## Build and test

Upstream's guides apply: [INSTALL.md](INSTALL.md), [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md). `.github/workflows/ci.yml` runs on every PR and push; its jobs cover Go (gofmt, cross-compile, `go test -race`), govulncheck, shell, web and Python.

For a UI change, run in `web/`: `npm ci`, `npx biome ci .`, `npx tsc --noEmit`, the web test scripts (including `test:i18n`) and `npm run build:static`. For Go: `go build ./...` and `go vet ./...`.

## Where it stands

Synced with upstream `521e0121` (v0.7.2) on 2026-12-21, after the 2026-12-13 sync to `ad8d12f8` and branding merge, CI green on `main`. The fork publishes no releases of its own.

*Victorious Framework*
