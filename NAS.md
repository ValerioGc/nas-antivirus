# NAS package of nas-antivirus

Stable identity: `nas-antivirus`. The launcher installs the archive produced by
`pnpm run nas:package`, serves it under `/apps/nas-antivirus/` and starts the backend over a Unix
socket. The manifest `nas-app.json` declares executable, socket, logo, protocol and the Debian
packages of the engine, and no path. The source logo `src/assets/logo.svg` becomes `icon.svg` in the
archive. `pnpm run nas:test` extracts the archive into an isolated directory and checks UI,
`/health`, version and the absence of TCP listeners.

The workflows are `.github/workflows/ci.yml`, `build.yml`, `audit.yml` and `.github/dependabot.yml`.
A release requires consistent versions in `package.json`, the npm lock, manifest, Cargo and
changelog. The shared details and the iframe protocol are in [APPS.md](APPS.md).

The application needs a launcher that lists it in its catalogue, with the unit
`nas-os-antivirus.service` and the polkit rule `57-nas-os-antivirus.rules`. On an earlier launcher the
package installs the engine, but the page gets no answer.

Scans at boot and at shutdown use `nas-os-antivirus-lifecycle.service`, installed by the launcher and
enabled only while the antivirus is on and at least one of the two options is selected. Shutdown and
restart wait for the scan, up to 24 hours. A failed scan at boot is notified and leaves the one at
shutdown active. A forced stop or a power loss leaves no room for a final scan.
