import { expect, test, type Page } from '@playwright/test';

async function openInShell(page: Page, enabled = false) {
  await page.route('**/shell.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><iframe src="/" title="app" style="width:100%;height:95vh"></iframe>
<script>
  const antivirusOptions = () => ({ archives: true, detectPua: false, maxFileMb: 100, paths: [], exclusions: [] });
  const state = {
    antivirus: {
      settings: { enabled: ${enabled}, schedulerEnabled: false,
      bootScan: { enabled: false, kind: 'quick', paths: [] },
      shutdownScan: { enabled: false, kind: 'quick', paths: [] }, autoQuarantine: false, full: antivirusOptions(), quick: antivirusOptions(), file: antivirusOptions(), custom: antivirusOptions(), schedules: [] },
      installed: false,
      operation: { phase: '', progress: null, error: null },
      report: { at: 0, kind: null, scanned: 0, found: 0, skipped: 0, planned: 0, detections: [], error: null,
        quarantine: [{ at: Date.UTC(2026, 9, 10, 9, 30),
          detection: { id: 'q-eicar', path: '/srv/storage/Documenti/eicar.com', threat: 'Eicar-Test-Signature' } },
          { at: Date.UTC(2026, 9, 10, 9, 31),
          detection: { id: 'q-eicar-zip', path: '/srv/storage/Download/eicar.zip', threat: 'Eicar-Test-Signature' } }] },
    },
  };
  window.asked = [];
  const answers = {
    'power-schedule': () => ({ enabled: false, rules: [] }),
    'antivirus-status': () => state.antivirus,
    'antivirus-enable': ({ enabled }) => {
      if (!enabled) { state.antivirus.settings.enabled = false; return null; }
      state.antivirus.operation = { phase: 'installing', progress: 25, error: null, step: { kind: 'unpack', name: 'clamav' } };
      setTimeout(() => {
        state.antivirus.settings.enabled = true;
        state.antivirus.installed = true;
        state.antivirus.definitions_at = Date.now();
        state.antivirus.operation = { phase: '', progress: null, error: null, step: null };
      }, 2500);
      return null;
    },
    'antivirus-settings': (settings) => { state.antivirus.settings = settings; return settings; },
    'antivirus-restore': ({ id }) => {
      state.antivirus.report.quarantine = state.antivirus.report.quarantine.filter((entry) => entry.detection.id !== id);
      return null;
    },
    'antivirus-delete': ({ id }) => {
      state.antivirus.report.quarantine = state.antivirus.report.quarantine.filter((entry) => entry.detection.id !== id);
      return null;
    },
    'antivirus-scan': ({ kind, skipUnchanged }) => {
      const skipped = kind === 'quick' || skipUnchanged ? 30 : 0;
      state.antivirus.report = { ...state.antivirus.report, at: Date.now(), kind, scanned: 12, found: 0, skipped, planned: skipped ? 12 : 0, error: null };
      return null;
    },
    'antivirus-forget': () => null,
    'antivirus-update': () => {
      state.antivirus.operation = { phase: 'refreshing', progress: 40, error: null, step: { kind: 'signatures', name: 'main' } };
      return null;
    },
  };
  addEventListener('message', ({ data, source }) => {
    if (!data || data.nas !== 1 || !(data.type in answers)) return;
    window.asked.push([data.type, data.payload]);
    let answer;
    try {
      answer = { success: true, data: answers[data.type](data.payload) };
    } catch (error) {
      answer = { success: false, error: error.message };
    }
    source.postMessage(
      { nas: 1, type: data.type + '-result', requestId: data.requestId, ...answer },
      location.origin,
    );
  });
</script>`,
    }),
  );
  await page.goto('/shell.html');
  return page.frameLocator('iframe');
}

const asked = (page: Page) =>
  page.evaluate(() => (window as unknown as { asked: [string, unknown][] }).asked);

test('only the content scrolls on desktop and mobile', async ({ page }) => {
  for (const viewport of [
    { width: 1280, height: 340 },
    { width: 390, height: 650 },
  ]) {
    await page.setViewportSize(viewport);
    const app = await openInShell(page, true);
    const content = app.getByRole('main');
    await expect(app.getByTestId('antivirus_scans')).toBeVisible();
    await content.hover();
    await page.mouse.wheel(0, 10_000);
    await expect
      .poll(() =>
        content.evaluate((element) =>
          Math.abs(element.scrollHeight - element.clientHeight - element.scrollTop),
        ),
      )
      .toBeLessThanOrEqual(1);
    expect(
      await content.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight),
    ).toBe(true);
    expect(await content.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true,
    );
  }
});

test('antivirus installs on request, scans files and saves periodic jobs in their section', async ({
  page,
}) => {
  const app = await openInShell(page);
  await expect(app.getByTestId('antivirus_off')).toContainText('Antivirus disabilitato');
  await expect(app.getByTestId('antivirus_scans')).toHaveCount(0);
  await app.getByTestId('antivirus_open_settings').click();
  await expect(app.getByRole('dialog').getByRole('tab')).toHaveCount(1);
  await app.getByRole('dialog').getByTestId('antivirus_enable').click();
  await expect(app.getByRole('dialog')).toHaveCount(0);
  await expect(app.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
  await expect(app.getByText('Estrazione di clamav')).toBeVisible();
  await expect(app.getByTestId('antivirus_scans')).toBeVisible();
  await app.getByTestId('antivirus_kind_file').click();
  await expect(app.getByTestId('antivirus_kind_file').getByRole('radio')).toBeChecked();
  await expect(app.getByTestId('antivirus_kind_quick').getByRole('radio')).not.toBeChecked();
  await app.getByTestId('antivirus_paths').fill('/srv/storage/sample.txt');
  await app.getByTestId('antivirus_scan').click();
  await expect(app.getByText('Scansione completata senza minacce rilevate.')).toBeVisible();
  await app.getByTestId('antivirus_settings').click();
  const dialog = app.getByRole('dialog');
  await expect(dialog.getByRole('tab')).toHaveCount(3);
  await dialog.getByRole('tab', { name: 'Scansioni' }).click();
  for (const kind of ['quick', 'full', 'file', 'custom']) {
    await expect(dialog.getByTestId(`antivirus_options_${kind}`)).toBeVisible();
  }
  await dialog.getByRole('button', { name: 'Annulla' }).click();
  await app.getByTestId('section_schedule').click();
  await app.getByTestId('antivirus_scheduler_switch').click();
  await app.getByTestId('antivirus_bootScan_card').locator('summary').click();
  await app.getByTestId('antivirus_bootScan_switch').click();
  await app.getByTestId('antivirus_bootScan_kind').selectOption('full');
  await app.getByTestId('antivirus_shutdownScan_card').locator('summary').click();
  await app.getByTestId('antivirus_shutdownScan_switch').click();
  await app.getByTestId('antivirus_shutdownScan_kind').selectOption('quick');
  await app.getByRole('button', { name: 'Aggiungi scansione pianificata' }).click();
  await expect(app.getByTestId('antivirus_job_0')).toHaveAttribute('open', '');
  await app.getByTestId('antivirus_schedule_save').click();
  await expect(app.getByTestId('antivirus_schedule_save')).toBeDisabled();
  await expect
    .poll(async () => (await asked(page)).map(([type]) => type))
    .toContain('antivirus-settings');
  const requests = await asked(page);
  expect(requests).toContainEqual([
    'antivirus-scan',
    { kind: 'file', paths: ['/srv/storage/sample.txt'] },
  ]);
  expect(requests.find(([type]) => type === 'antivirus-settings')?.[1]).toMatchObject({
    schedulerEnabled: true,
    bootScan: { enabled: true, kind: 'full' },
    shutdownScan: { enabled: true, kind: 'quick' },
    schedules: [{ kind: 'quick', time: '03:00' }],
  });
});

test('restores or deletes a file in quarantine, and turns the antivirus off from its settings', async ({
  page,
}) => {
  const app = await openInShell(page);
  await app.getByTestId('antivirus_open_settings').click();
  await app.getByRole('dialog').getByTestId('antivirus_enable').click();
  await app.getByTestId('section_quarantine').click();
  const entry = app.getByTestId('threat_q-eicar');
  await expect(entry).toContainText('Eicar-Test-Signature');
  await expect(entry).toContainText('/srv/storage/Documenti/eicar.com');

  await entry.getByRole('button', { name: 'Ripristina' }).click();
  await expect(app.getByRole('dialog')).toContainText('/srv/storage/Documenti/eicar.com');
  await app.getByTestId('quarantine_confirm').click();
  await expect(entry).toHaveCount(0);
  expect(await asked(page)).toContainEqual(['antivirus-restore', { id: 'q-eicar' }]);

  await app
    .getByTestId('threat_q-eicar-zip')
    .getByRole('button', { name: 'Elimina definitivamente' })
    .click();
  await expect(app.getByRole('dialog')).toContainText('verrà eliminato definitivamente');
  await app.getByTestId('quarantine_confirm').click();
  await expect(app.getByTestId('antivirus_quarantine_empty')).toContainText(
    'La quarantena è vuota.',
  );
  expect(await asked(page)).toContainEqual(['antivirus-delete', { id: 'q-eicar-zip' }]);

  await app.getByTestId('antivirus_settings').click();
  const dialog = app.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Generale' }).click();
  await dialog.getByTestId('antivirus_disable').click();
  await expect(dialog.getByRole('alert')).toContainText('L’antivirus resta installato');
  await dialog.getByTestId('antivirus_disable_confirm').click();
  await expect(app.getByTestId('antivirus_off')).toBeVisible();
  expect(await asked(page)).toContainEqual(['antivirus-enable', { enabled: false }]);
});

test('a custom scan skips the unchanged files when asked, and the settings forget them', async ({
  page,
}) => {
  const app = await openInShell(page);
  await app.getByTestId('antivirus_open_settings').click();
  await app.getByRole('dialog').getByTestId('antivirus_enable').click();
  await expect(app.getByTestId('antivirus_scans')).toBeVisible();
  await expect(app.getByTestId('antivirus_scans')).toContainText('dopo 30 giorni');
  await expect(app.getByTestId('antivirus_skip_unchanged')).toHaveCount(0);
  await app.getByTestId('antivirus_kind_custom').click();
  await expect(app.getByTestId('antivirus_skip_unchanged')).not.toBeChecked();
  await app.getByTestId('antivirus_skip_unchanged_switch').click();
  await app.getByTestId('antivirus_paths').fill('/srv/storage/Documenti');
  await app.getByTestId('antivirus_scan').click();
  await expect(app.getByText('Saltati perché non modificati: 30')).toBeVisible();
  expect(await asked(page)).toContainEqual([
    'antivirus-scan',
    { kind: 'custom', paths: ['/srv/storage/Documenti'], skipUnchanged: true },
  ]);

  await app.getByTestId('antivirus_settings').click();
  const dialog = app.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Scansioni' }).click();
  await expect(dialog.getByTestId('antivirus_scanned_archive')).toContainText(
    'File già controllati',
  );
  await dialog.getByTestId('antivirus_scanned_archive').locator('summary').click();
  await dialog.getByTestId('antivirus_forget').click();
  await expect(dialog).toHaveCount(0);
  expect(await asked(page)).toContainEqual(['antivirus-forget', undefined]);
});

test('the antivirus signatures are updated from the general settings', async ({ page }) => {
  const app = await openInShell(page);
  await app.getByTestId('antivirus_open_settings').click();
  await app.getByTestId('antivirus_enable').click();
  await expect(app.getByTestId('antivirus_scans')).toBeVisible();

  await app.getByTestId('antivirus_settings').click();
  const dialog = app.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Generale' }).click();
  await expect(dialog.getByTestId('antivirus_general')).toContainText('Firme antivirus del');
  await dialog.getByRole('button', { name: 'Aggiorna firme' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(app.getByText('Aggiornamento delle firme in corso')).toBeVisible();
  await expect(app.getByText('Download delle firme main')).toBeVisible();
  expect(await asked(page)).toContainEqual(['antivirus-update', undefined]);
});
