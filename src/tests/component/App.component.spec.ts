import { flushPromises, mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import App from '@/App.vue';
import { askNasShell } from '@/services/nasShell';
import { setLocale } from '@/i18n';
import { antivirusStatus } from '@/tests/fixtures/antivirus';

vi.mock('@/services/nasShell', () => ({ askNasShell: vi.fn(), pickPath: vi.fn() }));

it('opens on the antivirus and reads its state from the launcher', async () => {
  setLocale('it');
  vi.mocked(askNasShell).mockResolvedValue(antivirusStatus(true));
  const wrapper = mount(App);
  await flushPromises();

  expect(wrapper.get('h1').text()).toBe('Antivirus');
  expect(askNasShell).toHaveBeenCalledWith('antivirus-status');
  expect(wrapper.find('[data-testid="antivirus_scans"]').exists()).toBe(true);
  wrapper.unmount();
});
