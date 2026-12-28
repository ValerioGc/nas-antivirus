<script setup lang="ts">

import { computed, ref, toRaw } from 'vue';
import { NasAppLayout, NasIcon, type NasCategory } from '@valeriogc/nas-base-app';
import { useNasLauncherContext } from '@/composables/useNasLauncherContext';
import { useAntivirus } from '@/composables/useAntivirus';
import { formatMoment } from '@/utils/formatMoment';
import type { AntivirusSettings, ScheduleSettings, SectionCode, SignaturesState } from '@/types';

import AntivirusSettingsModal from '@/components/antivirus/AntivirusSettingsModal.vue';
import EmptyState from '@/components/common/EmptyState.vue';
import OperationProgress from '@/components/antivirus/OperationProgress.vue';
import QuarantinePage from '@/components/sections/QuarantinePage.vue';
import ScansPage from '@/components/sections/ScansPage.vue';
import SchedulePage from '@/components/sections/SchedulePage.vue';

import antivirusIcon from '@/assets/icons/antivirus.svg?url';
import quarantineIcon from '@/assets/icons/quarantine.svg?url';
import scanIcon from '@/assets/icons/scan.svg?url';
import scheduledIcon from '@/assets/icons/scheduled.svg?url';
import settingsIcon from '@/assets/icons/settings.svg?url';

const { t } = useNasLauncherContext();
const {
  status,
  error,
  busy,
  enable,
  scan,
  save,
  quarantine,
  restore,
  remove,
  forget,
  updateSignatures,
  load,
} = useAntivirus();

const section = ref<SectionCode>('scans');
const settingsOpen = ref(false);

const icons: Record<SectionCode, string> = {
  scans: scanIcon,
  quarantine: quarantineIcon,
  schedule: scheduledIcon,
};

const sections = computed<NasCategory<SectionCode>[]>(() =>
  (['scans', 'quarantine', 'schedule'] as const).map((code) => ({
    value: code,
    label: t.value.sections[code],
    icon: icons[code],
    testid: `section_${code}`,
  })),
);

const activating = computed(() =>
  ['installing', 'updating', 'resuming'].includes(status.value?.operation.phase ?? ''),
);

const preparing = computed(() => {
  const { phase, progress } = status.value?.operation ?? {};
  return (
    activating.value &&
    (phase === 'installing' ? (progress ?? 0) >= 100 : typeof progress !== 'number')
  );
});

const detail = computed(() => {
  if (!status.value) {
    return undefined;
  }
  const { operation, report } = status.value;
  if (operation.phase === 'scanning') {
    const total = report.planned ? ` / ${report.planned}` : '';
    return `${t.value.scanned}: ${report.scanned}${total}`;
  }
  const { step } = operation;
  return step ? t.value.steps[step.kind]?.replace('{name}', step.name ?? '').trimEnd() : undefined;
});

/** The age at which ClamAV considers its signatures old, the same the launcher notifies. */
const SIGNATURES_OLD_AFTER = 7 * 24 * 60 * 60 * 1000;

const signatures = computed<SignaturesState | null>(() => {
  const at = status.value?.definitions_at;
  if (!at) {
    return null;
  }
  const outdated = Date.now() - at > SIGNATURES_OLD_AFTER;
  const text = outdated ? t.value.signaturesOutdated : t.value.signatures;
  return { outdated, text: text.replace('{date}', formatMoment(at)) };
});

async function saveSettings(settings: AntivirusSettings) {
  if (await save(settings)) {
    settingsOpen.value = false;
  }
}

async function forgetScanned() {
  if (await forget()) {
    settingsOpen.value = false;
  }
}

async function refreshSignatures() {
  if (await updateSignatures()) {
    settingsOpen.value = false;
  }
}

async function toggle(enabled: boolean) {
  if (await enable(enabled)) {
    settingsOpen.value = false;
  }
}

function phaseLabel(phase: string) {
  return t.value.phases[phase as keyof typeof t.value.phases] || t.value.loading;
}

function saveSchedule(schedule: ScheduleSettings) {
  return status.value
    ? save({ ...toRaw(status.value.settings), ...schedule })
    : Promise.resolve(false);
}

</script>

<template>
  <NasAppLayout
    v-model="section"
    :categories="sections"
    :navigation-label="t.sectionsLabel"
    contained
    :content-attrs="{ 'data-testid': 'app_content' }"
  >
    <template #sidebar-footer>
      <button
        type="button"
        class="category_button settings_item"
        :disabled="!status || activating"
        data-testid="antivirus_settings"
        @click="settingsOpen = true"
      >
        <NasIcon class="category_icon" :svg="settingsIcon" />
        {{ t.settings }}
      </button>
    </template>

    <section class="content_page" :aria-label="t.sections[section]">
      <header class="page_header">
        <h1>{{ t.sections[section] }}</h1>
        <p>{{ t.intro[section] }}</p>
      </header>
      <div v-if="error || status?.operation.error" class="alert antivirus_alert" role="alert">
        <span class="alert_message">{{ error || status?.operation.error }}</span>
        <button type="button" class="action_button" @click="load">{{ t.retry }}</button>
      </div>
      <EmptyState
        v-if="!status && !error"
        loading
        :title="t.loadingStatus"
        testid="antivirus_loading"
      />
      <template v-if="status">
        <OperationProgress
          v-if="status.operation.phase && !preparing"
          class="antivirus_operation"
          :label="t.progress"
          :phase="phaseLabel(status.operation.phase)"
          :progress="status.operation.progress"
          :detail="detail"
        />
        <EmptyState
          v-if="preparing"
          loading
          :title="t.preparing"
          :text="phaseLabel(status.operation.phase)"
          testid="antivirus_preparing"
        />
        <EmptyState
          v-else-if="!activating && !status.settings.enabled"
          :svg="antivirusIcon"
          :title="t.disabled"
          :text="t.disabledNote"
          testid="antivirus_off"
        >
          <button
            type="button"
            class="action_button primary"
            :disabled="busy"
            data-testid="antivirus_open_settings"
            @click="settingsOpen = true"
          >
            <NasIcon :svg="settingsIcon" />
            {{ t.openSettings }}
          </button>
        </EmptyState>

        <KeepAlive v-else-if="!activating">
          <ScansPage
            v-if="section === 'scans'"
            :settings="status.settings"
            :report="status.report"
            :busy="busy"
            :signatures="signatures"
            @scan="scan"
            @quarantine="quarantine"
          />
          <QuarantinePage
            v-else-if="section === 'quarantine'"
            :entries="status.report.quarantine"
            :busy="busy"
            :restore="restore"
            :remove="remove"
          />
          <SchedulePage v-else :settings="status.settings" :busy="busy" :save="saveSchedule" />
        </KeepAlive>
      </template>
    </section>

    <!-- Rendered inside the layout so the shared control and toolbar styles apply -->
    <AntivirusSettingsModal
      v-if="status && settingsOpen"
      v-model="settingsOpen"
      :settings="status.settings"
      :busy="busy"
      :signatures="signatures"
      :updatable="status.operation.step !== undefined"
      @save="saveSettings"
      @toggle="toggle"
      @forget="forgetScanned"
      @update-signatures="refreshSignatures"
    />
  </NasAppLayout>
</template>

<style scoped lang="scss">

.settings_item {
  margin-top: auto;
}

.content_page {
  max-width: 1100px;
  margin: 0 auto;
}

.antivirus_alert,
.antivirus_operation {
  margin-bottom: 20px;
}

</style>
