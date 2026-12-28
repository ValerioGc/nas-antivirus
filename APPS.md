# Contract of nas-antivirus with the NAS launcher

The contract every application shares with the launcher (package, manifest, permissions, frame
protocol, launcher socket and providers) is `docs/development/external_apps/APPS.md` in the
nas-launcher repository, and the bridge is the one of `@valeriogc/nas-base-app`. This file keeps
only what is specific to nas-antivirus, which builds and releases on its own.

## Identity

- id `nas-antivirus`, category `system`
- system packages `clamav` and `clamav-freshclam`, no permission on the disks and no capability

## Specific to this application

Only the registered `nas-antivirus` frame can request `antivirus-status`, `antivirus-enable`
(`{ enabled }`), `antivirus-settings` (the settings document), `antivirus-scan`
(`{ kind: 'full' | 'quick' | 'file' | 'custom', paths: string[], skipUnchanged?: boolean }`),
`antivirus-quarantine`, `antivirus-restore`, `antivirus-delete` (`{ id }`), `antivirus-forget` and
`antivirus-update`. The requests use the envelope `{ nas: 1, type, requestId, payload }` and the shell
answers with `<type>-result`, after checking the payload again. Paths are absolute paths of the NAS.
The picker of File Manager stays limited to the storage of the NAS.

The application also reads `power-schedule`, open to every application, to check the times of the
scheduled scans.

The launcher installs the packages of the manifest before the application takes its place, turns the
antivirus on after the first installation and leaves the choice as it is at every update. It keeps the
settings, runs the scheduled scans, reports the state of the operations and records the notifications
with the application closed too. It refuses to uninstall the application while an operation is
running. Machine operations require `NAS_APPS_MODE=real`.

The application does not ask to stay running in the background.

The commands that check the repository are in [DEVELOPMENT.md](DEVELOPMENT.md).
