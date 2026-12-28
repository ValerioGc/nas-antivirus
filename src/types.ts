export type ScanKind = 'full' | 'quick' | 'file' | 'custom';

export interface ScanOptions {
  archives: boolean;
  detectPua: boolean;
  maxFileMb: number;
  paths: string[];
  exclusions: string[];
}

export interface AntivirusSchedule {
  id: string;
  enabled: boolean;
  kind: ScanKind;
  day: string;
  time: string;
  paths: string[];
}

export interface LifecycleScan {
  enabled: boolean;
  kind: ScanKind;
  paths: string[];
}

export interface AntivirusSettings {
  enabled: boolean;
  schedulerEnabled: boolean;
  bootScan: LifecycleScan;
  shutdownScan: LifecycleScan;
  autoQuarantine: boolean;
  full: ScanOptions;
  quick: ScanOptions;
  file: ScanOptions;
  custom: ScanOptions;
  schedules: AntivirusSchedule[];
}

/** The part of the settings about the scans that start on their own. */
export type ScheduleSettings = Pick<
  AntivirusSettings,
  'schedulerEnabled' | 'bootScan' | 'shutdownScan' | 'schedules'
>;

export type SectionCode = 'scans' | 'quarantine' | 'schedule';

/** The date of the signatures as shown, and whether they are old. */
export interface SignaturesState {
  outdated: boolean;
  text: string;
}

export interface AntivirusDetection {
  id: string;
  path: string;
  threat: string;
}

export interface QuarantineEntry {
  detection: AntivirusDetection;
  at: number;
}

export interface AntivirusReport {
  at: number;
  kind: ScanKind | null;
  scanned: number;
  found: number;
  skipped: number;
  planned: number;
  detections: AntivirusDetection[];
  quarantine: QuarantineEntry[];
  error: string | null;
}

export interface AntivirusStep {
  kind: 'download' | 'unpack' | 'configure' | 'signatures' | 'verify' | 'settings';
  /** The package, the signature database or the file being downloaded out of the total */
  name: string | null;
}

export interface AntivirusStatus {
  settings: AntivirusSettings;
  installed: boolean;
  operation: {
    phase: string;
    progress: number | null;
    error: string | null;
    /** What is being done now, missing from a launcher that does not say it. */
    step?: AntivirusStep | null;
  };
  report: AntivirusReport;
  /** When the signatures were built, missing from a launcher that does not say it. */
  definitions_at?: number | null;
}
