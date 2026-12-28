import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';
import QuarantinePage from '@/components/sections/QuarantinePage.vue';
import { setLocale } from '@/i18n';

const entries = [
  { detection: { id: 'a', path: '/srv/storage/a', threat: 'Eicar' }, at: 1000 },
  { detection: { id: 'b', path: '/srv/storage/b', threat: 'Eicar' }, at: 1000 },
];

beforeEach(() => setLocale('it'));

it('asks before it restores a file, and stays open when that fails', async () => {
  const restore = vi.fn(async () => false);
  const remove = vi.fn(async () => true);
  const wrapper = mount(QuarantinePage, { props: { entries, busy: false, restore, remove } });
  const press = (label: string) =>
    wrapper
      .findAll('button')
      .find((item) => item.text() === label)
      ?.trigger('click');
  expect(wrapper.findAll('.threat')).toHaveLength(2);

  await press('Ripristina');
  expect(wrapper.get('dialog').text()).toContain('/srv/storage/a');
  await press('Annulla');
  expect(wrapper.find('dialog').exists()).toBe(false);
  expect(restore).not.toHaveBeenCalled();

  await press('Ripristina');
  await wrapper.get('[data-testid="quarantine_confirm"]').trigger('click');
  await flushPromises();
  expect(restore).toHaveBeenCalledWith('a');
  expect(wrapper.find('dialog').exists()).toBe(true);
  await wrapper.get('dialog').trigger('cancel');
  wrapper.unmount();
});
