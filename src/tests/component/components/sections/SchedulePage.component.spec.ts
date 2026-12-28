import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import SchedulePage from '@/components/sections/SchedulePage.vue';
import { askNasShell } from '@/services/nasShell';
import { antivirusStatus } from '@/tests/fixtures/antivirus';
import { setLocale } from '@/i18n';
import type { ScheduleSettings } from '@/types';

vi.mock('@/services/nasShell', () => ({ askNasShell: vi.fn() }));

function page(settings = antivirusStatus(true).settings, saved = true) {
  const save = vi.fn(async (_schedule: ScheduleSettings) => saved);
  return { wrapper: mount(SchedulePage, { props: { settings, busy: false, save } }), save };
}

afterEach(() => vi.unstubAllGlobals());
beforeEach(() => {
  setLocale('it');
  vi.mocked(askNasShell).mockReset().mockResolvedValue({ enabled: false, rules: [] });
});

it('edits a draft, manages jobs and saves only on request', async () => {
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
  const settings = antivirusStatus(true).settings;
  const { wrapper, save } = page(settings);
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Aggiungi scansione pianificata')
    ?.trigger('click');
  expect(settings.schedules).toHaveLength(0);
  await wrapper.get('[data-testid="antivirus_scheduler"]').setValue(true);
  const job = wrapper.get('[data-testid="antivirus_job_0"]');
  await job.get('input[type="checkbox"]').setValue(false);
  await job.get('select[name="job_day"]').setValue('Mon');
  await job.get('select[name="job_kind"]').setValue('custom');
  await job.get('textarea').setValue('/srv/storage/a\n/srv/storage/b');
  await job.get('input[type="time"]').setValue('04:25');
  await wrapper.get('form').trigger('submit');
  expect(save.mock.calls[0]?.[0]).toMatchObject({
    schedules: [
      {
        id: expect.stringMatching(
          /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/,
        ),
        enabled: false,
        kind: 'custom',
        day: 'Mon',
        time: '04:25',
        paths: ['/srv/storage/a', '/srv/storage/b'],
      },
    ],
    schedulerEnabled: true,
  });
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Rimuovi')
    ?.trigger('click');
  expect(wrapper.findAll('[data-testid^="antivirus_job_"]')).toHaveLength(0);
  wrapper.unmount();
});

it('saves independent configurable boot and shutdown scans', async () => {
  const { wrapper, save } = page();
  await wrapper.get('[data-testid="antivirus_bootScan"]').setValue(true);
  await wrapper.get('[data-testid="antivirus_bootScan_kind"]').setValue('full');
  await wrapper.get('[data-testid="antivirus_shutdownScan"]').setValue(true);
  await wrapper.get('[data-testid="antivirus_shutdownScan_kind"]').setValue('custom');
  await wrapper.get('textarea').setValue('/srv/storage/a\n\n /srv/storage/b ');
  await wrapper.get('form').trigger('submit');
  expect(save.mock.calls[0]?.[0]).toMatchObject({
    bootScan: { enabled: true, kind: 'full', paths: [] },
    shutdownScan: { enabled: true, kind: 'custom', paths: ['/srv/storage/a', '/srv/storage/b'] },
  });
  wrapper.unmount();
});

it('blocks an off-time job and warns about shutdown or restart soon', async () => {
  vi.mocked(askNasShell).mockResolvedValue({
    enabled: true,
    rules: [
      { day: 'everyday', time: '23:00', action: 'shutdown' },
      { day: 'everyday', time: '07:00', action: 'start' },
    ],
  });
  const settings = antivirusStatus(true).settings;
  settings.schedulerEnabled = true;
  settings.schedules = [
    { id: 'one', enabled: true, kind: 'quick', day: '*', time: '03:00', paths: [] },
  ];
  const { wrapper, save } = page(settings);
  await flushPromises();
  expect(wrapper.get('[role="alert"]').text()).toContain('NAS risulta spento');
  expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined();
  await wrapper.get('form').trigger('submit');
  expect(save).not.toHaveBeenCalled();
  await wrapper.get('input[type="time"]').setValue('22:45');
  expect(wrapper.get('[role="alert"]').text()).toContain('entro 30 minuti');
  expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined();
  await wrapper.get('form').trigger('submit');
  expect(save).toHaveBeenCalledTimes(1);
  wrapper.unmount();
});

it('shows unreadable power rules without preventing changes', async () => {
  vi.mocked(askNasShell).mockRejectedValue(new Error('unavailable'));
  const { wrapper } = page();
  await flushPromises();
  expect(wrapper.get('[role="alert"]').text()).toContain('non disponibili');
  await wrapper.get('[data-testid="antivirus_scheduler"]').setValue(true);
  expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined();
  wrapper.unmount();
});

it('shows every card closed with its state, and opens a new scheduled scan', async () => {
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
  const settings = antivirusStatus(true).settings;
  settings.bootScan = { enabled: true, kind: 'full', paths: [] };
  settings.schedules = [
    { id: 'one', enabled: false, kind: 'quick', day: 'Mon', time: '02:30', paths: [] },
  ];
  const { wrapper } = page(settings);
  await flushPromises();
  const card = (testid: string) => wrapper.get(`[data-testid="${testid}"]`);
  const isOpen = (testid: string) => (card(testid).element as HTMLDetailsElement).open;

  expect(isOpen('antivirus_bootScan_card')).toBe(false);
  expect(isOpen('antivirus_shutdownScan_card')).toBe(false);
  expect(isOpen('antivirus_job_0')).toBe(false);
  expect(card('antivirus_bootScan_card').get('summary').text()).toContain('Attiva · Totale');
  expect(card('antivirus_shutdownScan_card').get('summary').text()).toContain('Disattivata');
  expect(card('antivirus_job_0').get('summary').text()).toContain('Rapida · Lunedì · 02:30');
  expect(card('antivirus_job_0').get('.collapsible_card_status--off').text()).toBe('Disattivata');

  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Aggiungi scansione pianificata')
    ?.trigger('click');
  expect(isOpen('antivirus_job_1')).toBe(true);
  expect(card('antivirus_job_1').get('.collapsible_card_status--on').text()).toBe('Attiva');

  wrapper.unmount();
});

it('opens and marks a scheduled scan that falls while the NAS is off', async () => {
  vi.mocked(askNasShell).mockResolvedValue({
    enabled: true,
    rules: [
      { day: 'everyday', time: '23:00', action: 'shutdown' },
      { day: 'everyday', time: '07:00', action: 'start' },
    ],
  });
  const settings = antivirusStatus(true).settings;
  settings.schedulerEnabled = true;
  settings.schedules = [
    { id: 'one', enabled: true, kind: 'quick', day: '*', time: '03:00', paths: [] },
  ];
  const { wrapper } = page(settings);
  await flushPromises();
  const job = wrapper.get('[data-testid="antivirus_job_0"]');

  expect((job.element as HTMLDetailsElement).open).toBe(true);
  expect(job.get('.collapsible_card_status--warning').text()).toBe('NAS spento');
  expect(job.get('[role="alert"]').classes()).not.toContain('alert_warning');
  await job.get('input[type="time"]').setValue('22:45');
  expect(job.get('.collapsible_card_status--on').text()).toBe('Attiva');
  expect(job.get('[role="alert"]').classes()).toContain('alert_warning');
  wrapper.unmount();
});

it('follows the saved settings, but keeps the edits in progress until they are saved', async () => {
  const { wrapper, save } = page();
  const scheduler = wrapper.get<HTMLInputElement>('[data-testid="antivirus_scheduler"]');
  const button = wrapper.get('[data-testid="antivirus_schedule_save"]');
  const from = (schedulerEnabled: boolean, hour = '03:00') => ({
    ...antivirusStatus(true).settings,
    schedulerEnabled,
    schedules: [
      { id: 'one', enabled: false, kind: 'quick' as const, day: '*', time: hour, paths: [] },
    ],
  });
  expect(button.attributes('disabled')).toBeDefined();
  await wrapper.get('form').trigger('submit');
  expect(save).not.toHaveBeenCalled();

  await wrapper.setProps({ settings: from(true) });
  expect(scheduler.element.checked).toBe(true);

  await scheduler.setValue(false);
  await wrapper.setProps({ settings: from(true, '05:00') });
  expect(scheduler.element.checked).toBe(false);
  await wrapper
    .findAll('button')
    .find((item) => item.text() === 'Annulla')
    ?.trigger('click');
  expect(scheduler.element.checked).toBe(true);
  expect(wrapper.text()).toContain('05:00');

  await scheduler.setValue(false);
  await wrapper.get('form').trigger('submit');
  await flushPromises();
  expect(save).toHaveBeenCalledTimes(1);
  expect(button.attributes('disabled')).toBeDefined();
  wrapper.unmount();
});

it('keeps the edits when the launcher refuses them', async () => {
  const { wrapper } = page(antivirusStatus(true).settings, false);
  await wrapper.get('[data-testid="antivirus_scheduler"]').setValue(true);
  await wrapper.get('form').trigger('submit');
  await flushPromises();
  expect(
    wrapper.get('[data-testid="antivirus_schedule_save"]').attributes('disabled'),
  ).toBeUndefined();
  wrapper.unmount();
});
