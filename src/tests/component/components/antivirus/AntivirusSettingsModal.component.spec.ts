import { mount } from '@vue/test-utils';
import { beforeEach, expect, it } from 'vitest';
import AntivirusSettingsModal from '@/components/antivirus/AntivirusSettingsModal.vue';
import { antivirusStatus } from '@/tests/fixtures/antivirus';
import { setLocale } from '@/i18n';

beforeEach(() => setLocale('it'));

it('edits a draft and sends the settings only on save', async () => {
  const settings = antivirusStatus(true).settings;
  const wrapper = mount(AntivirusSettingsModal, {
    props: { modelValue: true, settings, busy: false },
  });
  await wrapper.get('[data-tab="quarantine"]').trigger('click');
  await wrapper.get('input[type="checkbox"]').setValue(true);
  expect(settings.autoQuarantine).toBe(false);
  await wrapper.get('form').trigger('submit');
  expect(wrapper.emitted('save')?.at(-1)?.[0]).toMatchObject({ autoQuarantine: true });
  wrapper.unmount();
});
it('supports keyboard tabs, cancellation and new settings when reopened', async () => {
  const wrapper = mount(AntivirusSettingsModal, {
    props: { modelValue: true, settings: antivirusStatus(true).settings, busy: true },
  });
  await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'ArrowRight' });
  expect(wrapper.get('[data-tab="scans"]').attributes('aria-selected')).toBe('true');
  await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'End' });
  expect(wrapper.get('[data-tab="quarantine"]').attributes('aria-selected')).toBe('true');
  await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'ArrowLeft' });
  expect(wrapper.get('[data-tab="scans"]').attributes('aria-selected')).toBe('true');
  await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'ArrowRight' });
  await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'ArrowRight' });
  expect(wrapper.get('[data-tab="general"]').attributes('aria-selected')).toBe('true');
  await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'Home' });
  await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'Enter' });
  await wrapper.setProps({ modelValue: false });
  await wrapper.setProps({ modelValue: true });
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Annulla')
    ?.trigger('click');
  expect(wrapper.emitted('update:modelValue')).toEqual([[false]]);
  expect(wrapper.emitted('save')).toBeUndefined();
  wrapper.unmount();
});

it('offers only to turn the antivirus on while it is off', async () => {
  const wrapper = mount(AntivirusSettingsModal, {
    props: { modelValue: true, settings: antivirusStatus().settings, busy: false },
  });
  expect(wrapper.findAll('[role="tab"]').map((tab) => tab.text())).toEqual(['Generale']);
  expect(wrapper.find('button[type="submit"]').exists()).toBe(false);
  await wrapper.get('[data-testid="antivirus_enable"]').trigger('click');
  expect(wrapper.emitted('toggle')).toEqual([[true]]);
  wrapper.unmount();
});

it('turns the antivirus off only after a confirmation', async () => {
  const wrapper = mount(AntivirusSettingsModal, {
    props: { modelValue: true, settings: antivirusStatus(true).settings, busy: false },
  });
  await wrapper.get('[data-tab="general"]').trigger('click');
  await wrapper.get('[data-testid="antivirus_disable"]').trigger('click');
  expect(wrapper.emitted('toggle')).toBeUndefined();
  expect(wrapper.get('[role="alert"]').text()).toContain('L’antivirus resta installato');
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Annulla' && button.element.closest('.general_confirm'))
    ?.trigger('click');
  expect(wrapper.find('[data-testid="antivirus_disable_confirm"]').exists()).toBe(false);
  await wrapper.get('[data-testid="antivirus_disable"]').trigger('click');
  await wrapper.get('[data-testid="antivirus_disable_confirm"]').trigger('click');
  expect(wrapper.emitted('toggle')).toEqual([[false]]);
  wrapper.unmount();
});

it('shows every card closed', async () => {
  const wrapper = mount(AntivirusSettingsModal, {
    props: { modelValue: true, settings: antivirusStatus(true).settings, busy: false },
  });
  expect(wrapper.get('.modal').classes()).toContain('modal_wide');
  await wrapper.get('[data-tab="scans"]').trigger('click');
  const closed = wrapper
    .findAll('details')
    .map((card) => !(card.element as HTMLDetailsElement).open);
  expect(closed).toEqual([true, true, true, true, true]);
  wrapper.unmount();
});

it('groups the options of every kind of scan in one tab, as cards', async () => {
  const wrapper = mount(AntivirusSettingsModal, {
    props: { modelValue: true, settings: antivirusStatus(true).settings, busy: false },
  });
  await wrapper.get('[data-tab="scans"]').trigger('click');
  const cards = wrapper.findAll('.scan_card');
  expect(cards.map((card) => card.get('h3').text())).toEqual([
    'Rapida',
    'Totale',
    'File',
    'Personalizzata',
    'File già controllati',
  ]);
  await wrapper.get('[data-testid="antivirus_forget"]').trigger('click');
  expect(wrapper.emitted('forget')).toHaveLength(1);
  await wrapper
    .get('[data-testid="antivirus_options_full"] input[type="checkbox"]')
    .setValue(false);
  await wrapper.get('form').trigger('submit');
  expect(wrapper.emitted('save')?.[0]?.[0]).toMatchObject({ full: { archives: false } });
  wrapper.unmount();
});
