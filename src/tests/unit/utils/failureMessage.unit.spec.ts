import { expect, it } from 'vitest';
import { messages } from '@/i18n';
import { failureMessage } from '@/utils/failureMessage';

it('translates the silence of the launcher and passes the others through', () => {
  const t = messages.it;

  expect(failureMessage(new Error('Launcher unavailable'), messages.en)).toBe(
    messages.en.launcherUnavailable,
  );
  expect(failureMessage(new Error('disk full'), t)).toBe('disk full');
  expect(failureMessage('plain', t)).toBe('plain');
});
