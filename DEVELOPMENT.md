# Development of nas-antivirus

The Vue/TypeScript UI is in `src/`; the Rust/Axum backend, which serves only the interface and
`/health`, is in `backend/axum/`. The shared scripts are in the library `@valeriogc/nas-base-app`;
manifest and version are in `nas-app.json`, `package.json` and the Cargo metadata.
`src/assets/logo.svg` is the source of the logo and the UI icons are in `src/assets/icons/`.

## Structure

```text
src/
  App.vue                       # The page in its scrolling area
  components/antivirus/         # Page, settings, choice and options of the scan, progress
  components/common/            # CommonModal (on NasModal), CollapsibleCard, EmptyState
  composables/useAntivirus.ts   # State and actions
  composables/usePowerSchedule.ts # Times when the NAS is off, for the scheduled scans
  composables/useNasLauncherContext.ts # The context of the library with the catalogue of the app
  services/nasShell.ts          # The conversation with the shell on the bridge of the library
  types.ts
```

## How it talks to the launcher

All data goes through `askNasShell(type, payload)`, a message to the shell with a `requestId`, to
which the shell answers with `<type>-result`. The requests are listed in [APPS.md](APPS.md). The
launcher accepts them only from the frame of `nas-antivirus` and checks them again in
`src/api/antivirus.ts`. The `payload` travels as plain data, because a reactive Vue object does not
pass through `postMessage`.

`useAntivirus` reads `antivirus-status` every two seconds and stops when the page closes. The actions
answer at once that they were taken in charge. `antivirus-update` is offered only when the launcher
answers with `operation.step`.

`AntivirusSettingsModal` edits a copy and saves it explicitly. Its General tab emits `toggle`, which
the page forwards as `antivirus-enable`, closing the window to show the progress.

The Schedule tab reads `power-schedule` every time the window opens. It forbids saving active jobs
while the NAS is off and warns about a shutdown or restart within 30 minutes, even across midnight.
If the rules cannot be read, the limit is reported and the settings can still be saved.

`pickPath` opens the picker of File Manager and converts the logical path into an absolute one under
`/srv/storage`, without downloading the file into the browser.

## The engine

The manifest asks for `clamav` and `clamav-freshclam`, which the launcher installs before the
application takes its place. Settings, schedule, notifications and the root unit that runs ClamAV
are in the `nas-launcher` repository, in the section "Antivirus" of its `DEVELOPMENT.md`, with their
tests. Those tests use isolated directories and fake processes that follow the ClamAV contract, so
they do not replace a test on Debian with ClamAV.

## Conventions

Composition API with `<script setup lang="ts">`, imports through the `@/` alias, scoped SFC styles,
CSS names with `_` and UI texts in the catalogues `src/i18n/locales/en.ts` and `it.ts`, with the
same keys. Code, method names, test descriptions, this document and the README are in English.

The FE tests are in `src/tests/unit`, `component`, `scripts`, `e2e`, with sub-paths mirroring
`src/`. The e2e tests open the app inside a fake shell (`openInShell`) that answers the requests
like the launcher and starts with two EICAR files in quarantine. The Rust tests are in
`backend/axum/tests/unit`.

## Coverage

The threshold is 80% on every file of the frontend, components included (`perFile` in
`vitest.config.ts`), and 80% of the lines of the Rust backend (`--fail-under-lines 80` passed to
`cargo llvm-cov` in the `coverage:rust` command of `package.json`).

## Dependencies and shared library

Dependencies, lockfiles and the use of `@valeriogc/nas-base-app` follow the section "For the
applications" of `DEVELOPMENT.md` in nas-base-app. In short, run `pnpm run lock:npm` after
`pnpm add`, `update` or `remove`, and keep a token with `read:packages` in `~/.npmrc` to install
the library.

## Checks

```bash
pnpm install
pnpm run format:check
pnpm run lint
pnpm run type-check
pnpm test
pnpm run test:e2e
pnpm run test:coverage
pnpm run coverage:rust
cargo fmt --manifest-path backend/Cargo.toml --all --check
cargo clippy --manifest-path backend/Cargo.toml --all-targets -- -D warnings
cargo test --locked --manifest-path backend/Cargo.toml
pnpm run nas:package
pnpm run nas:test
```

The E2E tests start Vite on port 14235. `release:merge` creates commit and tag, so try it only in an
isolated temporary Git repository.
