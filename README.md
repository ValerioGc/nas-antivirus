# nas-antivirus

External application for the NAS launcher that scans the files of the NAS with ClamAV and isolates the
threats it finds.

The aside on the left moves between Scans, Quarantine and Scheduled.

- **Installation**: the launcher installs `clamav` and `clamav-freshclam` with the application, then downloads the signatures and turns the antivirus on. Uninstalling the application stops scans and updates and removes the packages, unless another application needs them. Settings and quarantine stay for a later installation.
- **Scans**: full, quick, single file or custom, chosen from cards and started with a button. Files and folders are chosen through File Manager or written as absolute paths. The quick scan skips the files found clean and not changed since, the custom one does so on request, and after 30 days a file is checked again.
- **Schedule**: periodic scans follow the time zone of the NAS and run with the application closed. The times when the NAS is off are refused, and a shutdown or restart within 30 minutes is reported. Two options, off by default, scan at boot and at shutdown.
- **Quarantine**: automatic by default. An isolated file can be restored, without overwriting an existing one, or deleted for good after a confirmation.
- **Signatures**: updated on their own while the antivirus is on, or at once from the settings. Their date is shown, with a warning after seven days without updates.
- **Settings**: at the bottom of the aside, with the tabs General, Scans and Quarantine. General also turns the antivirus off, which keeps engine, settings and quarantine.

Results, threats and errors produce notifications of the launcher.

The application has no permissions on the system and never reaches ClamAV. It asks the launcher, which
accepts these requests from this application only and runs every scan in a dedicated root unit.

## Local start

Requires Node.js 24, pnpm and Rust/Cargo.

```bash
pnpm install
pnpm run build
pnpm run backend:dev
```

In a second terminal:

```bash
pnpm run dev
```

Vite serves the UI on `http://127.0.0.1:1420/`. The backend serves only the interface and `/health`.
Every function goes through the launcher, so outside it the page says that the launcher does not
answer.

For structure, tests and checks see [DEVELOPMENT.md](DEVELOPMENT.md). The contract with the launcher
is in [APPS.md](APPS.md); packaging and release are in [NAS.md](NAS.md).
