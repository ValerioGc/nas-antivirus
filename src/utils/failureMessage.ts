import type { Translations } from '@/i18n';

export function failureMessage(cause: unknown, t: Translations) {
  const reason = cause instanceof Error ? cause.message : String(cause);
  return reason === 'Launcher unavailable' ? t.launcherUnavailable : reason;
}
