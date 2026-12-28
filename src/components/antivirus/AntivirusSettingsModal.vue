<script setup lang="ts">

import { computed, ref, watch, toRaw } from 'vue';
import { useI18n } from '@/i18n';
import type { AntivirusSchedule, AntivirusSettings, LifecycleScan, ScanKind } from '@/types';

import { NasSwitch, randomUuid } from '@valeriogc/nas-base-app';
import { usePowerSchedule } from '@/composables/usePowerSchedule';
import CollapsibleCard from '@/components/common/CollapsibleCard.vue';
import CommonModal from '@/components/common/CommonModal.vue';
import ScanOptionsForm from '@/components/antivirus/ScanOptionsForm.vue';

const { t } = useI18n();

const props = defineProps<{
  settings: AntivirusSettings;
  busy: boolean;
  signatures?: { outdated: boolean; text: string } | null;
  /** Whether the launcher can update the signatures on request */
  updatable?: boolean;
}>();
const emit = defineEmits<{
  save: [settings: AntivirusSettings];
  toggle: [enabled: boolean];
  forget: [];
  updateSignatures: [];
}>();

const open = defineModel<boolean>({ required: true });

const draft = ref<AntivirusSettings>(structuredClone(toRaw(props.settings)));

const tabs = computed(() =>
  props.settings.enabled
    ? (['general', 'scheduler', 'scans', 'quarantine'] as const)
    : (['general'] as const),
);

type Tab = 'general' | 'scheduler' | 'scans' | 'quarantine';
const tab = ref<Tab>(props.settings.enabled ? 'scheduler' : 'general');
const confirmingDisable = ref(false);
const addedJob = ref<string | null>(null);
const power = usePowerSchedule();
const invalidSchedules = computed(
  () =>
    draft.value.schedulerEnabled &&
    draft.value.schedules.some((job) => power.conflict(job) === 'off'),
);

const lifecycleScans = ['bootScan', 'shutdownScan'] as const;
const kinds: ScanKind[] = ['quick', 'full', 'file', 'custom'];
const days = [
  { id: '*', key: 'everyday' },
  { id: 'Mon', key: 'monday' },
  { id: 'Tue', key: 'tuesday' },
  { id: 'Wed', key: 'wednesday' },
  { id: 'Thu', key: 'thursday' },
  { id: 'Fri', key: 'friday' },
  { id: 'Sat', key: 'saturday' },
  { id: 'Sun', key: 'sunday' },
] as const;

watch(open, (value) => {
  if (value) {
    draft.value = structuredClone(toRaw(props.settings));
    addedJob.value = null;
    void power.load();
  }
});

function dayLabel(day: string) {
  const key = days.find((item) => item.id === day)?.key ?? 'everyday';
  return t.value.days[key];
}

function lifecycleStatus(scan: LifecycleScan) {
  return scan.enabled ? `${t.value.stateOn} · ${t.value.kinds[scan.kind]}` : t.value.stateOff;
}

function jobSummary(job: AntivirusSchedule) {
  return [t.value.kinds[job.kind], dayLabel(job.day), job.time].join(' · ');
}

function jobTone(job: AntivirusSchedule) {
  if (draft.value.schedulerEnabled && power.conflict(job) === 'off') {
    return 'warning';
  }
  return job.enabled ? 'on' : 'off';
}

function jobStatus(job: AntivirusSchedule) {
  if (jobTone(job) === 'warning') {
    return t.value.stateConflict;
  }
  return job.enabled ? t.value.stateOn : t.value.stateOff;
}

if (open.value) {
  void power.load();
}

function submit() {
  if (!invalidSchedules.value) {
    emit('save', draft.value);
  }
}

function addJob() {
  const id = randomUuid();
  addedJob.value = id;
  draft.value.schedules.push({
    id,
    enabled: true,
    kind: 'quick',
    day: '*',
    time: '03:00',
    paths: [],
  });
}

function keyboard(event: KeyboardEvent) {
  if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) {
    return;
  }

  event.preventDefault();
  const list: readonly Tab[] = tabs.value;
  const index = list.indexOf(tab.value);

  let nextIndex: number;
  if (event.key === 'Home') {
    nextIndex = 0;
  } else if (event.key === 'End') {
    nextIndex = list.length - 1;
  } else {
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    nextIndex = (index + direction + list.length) % list.length;
  }

  tab.value = list[nextIndex] ?? 'general';
  const target = event.currentTarget as HTMLElement;
  target.querySelector<HTMLButtonElement>(`[data-tab="${tab.value}"]`)?.focus();
}

</script>

<template>
  <CommonModal v-model="open" :title="t.settings" wide>
    <form id="antivirus_settings_form" class="antivirus_settings" @submit.prevent="submit">
      <div
        class="app_toolbar settings_tabs"
        role="tablist"
        :aria-label="t.settings"
        @keydown="keyboard"
      >
        <button
          v-for="item in tabs"
          :id="`antivirus_tab_${item}`"
          :key="item"
          type="button"
          class="action_button"
          role="tab"
          :aria-selected="tab === item"
          :tabindex="tab === item ? 0 : -1"
          :aria-controls="`antivirus_panel_${item}`"
          :data-tab="item"
          @click="tab = item"
        >
          {{ t.tabs[item] }}
        </button>
      </div>

      <div
        :id="`antivirus_panel_${tab}`"
        class="settings_panel"
        role="tabpanel"
        :aria-labelledby="`antivirus_tab_${tab}`"
      >
        <div v-if="tab === 'general'" class="settings_section" data-testid="antivirus_general">
          <div class="general_state" :class="{ 'general_state--on': settings.enabled }">
            <strong>{{ settings.enabled ? t.enabled : t.disabled }}</strong>
            <p class="muted">
              {{ settings.enabled ? t.enabledNote : t.disabledNote }}
            </p>
          </div>

          <section
            v-if="settings.enabled && updatable"
            class="settings_group"
            :aria-label="t.signaturesTitle"
          >
            <header class="settings_group_heading">
              <h3>{{ t.signaturesTitle }}</h3>
              <p v-if="signatures" :class="signatures.outdated ? 'alert alert_warning' : 'muted'">
                {{ signatures.text }}
              </p>
            </header>
            <button
              type="button"
              class="action_button"
              :disabled="busy"
              data-testid="antivirus_update_signatures"
              @click="emit('updateSignatures')"
            >
              {{ t.updateSignatures }}
            </button>
          </section>

          <button
            v-if="!settings.enabled"
            type="button"
            class="action_button primary"
            :disabled="busy"
            data-testid="antivirus_enable"
            @click="emit('toggle', true)"
          >
            {{ t.enable }}
          </button>

          <template v-else-if="!confirmingDisable">
            <button
              type="button"
              class="action_button danger"
              :disabled="busy"
              data-testid="antivirus_disable"
              @click="confirmingDisable = true"
            >
              {{ t.disable }}
            </button>
          </template>

          <div v-else class="alert general_confirm" role="alert">
            <span class="alert_message">{{ t.disableConfirm }}</span>
            <button type="button" class="action_button" @click="confirmingDisable = false">
              {{ t.cancel }}
            </button>
            <button
              type="button"
              class="action_button danger"
              :disabled="busy"
              data-testid="antivirus_disable_confirm"
              @click="emit('toggle', false)"
            >
              {{ t.confirmDisable }}
            </button>
          </div>
        </div>

        <div v-else-if="tab === 'scheduler'" class="settings_section">
          <section class="settings_group" :aria-label="t.lifecycleTitle">
            <header class="settings_group_heading">
              <h3>{{ t.lifecycleTitle }}</h3>
              <p class="muted">{{ t.lifecycleNote }}</p>
            </header>

            <CollapsibleCard
              v-for="phase in lifecycleScans"
              :key="phase"
              :title="t[phase]"
              :status="lifecycleStatus(draft[phase])"
              :tone="draft[phase].enabled ? 'on' : 'off'"
              :testid="`antivirus_${phase}_card`"
            >
              <NasSwitch
                v-model="draft[phase].enabled"
                :label="t.lifecycleEnabled"
                :testid="`antivirus_${phase}`"
              />

              <label v-if="draft[phase].enabled" class="field">
                {{ t.scanType }}
                <select
                  v-model="draft[phase].kind"
                  name="scan_kind"
                  :data-testid="`antivirus_${phase}_kind`"
                >
                  <option v-for="kind in kinds" :key="kind" :value="kind">
                    {{ t.kinds[kind] }}
                  </option>
                </select>
              </label>

              <label
                v-if="draft[phase].enabled && ['file', 'custom'].includes(draft[phase].kind)"
                class="field"
              >
                {{ t.paths }}
                <textarea
                  name="scan_paths"
                  :value="draft[phase].paths.join('\n')"
                  required
                  rows="2"
                  @input="
                    draft[phase].paths = ($event.target as HTMLTextAreaElement).value
                      .split('\n')
                      .map((path) => path.trim())
                      .filter(Boolean)
                  "
                ></textarea>
              </label>
            </CollapsibleCard>
          </section>

          <section class="settings_group" :aria-label="t.schedulesTitle">
            <header class="settings_group_heading">
              <h3>{{ t.schedulesTitle }}</h3>
              <p class="muted">{{ t.scheduleNote }}</p>
            </header>

            <NasSwitch
              v-model="draft.schedulerEnabled"
              :label="t.schedulerEnabled"
              testid="antivirus_scheduler"
            />

            <p v-if="power.state.value === 'loading'" class="muted">
              <output>{{ t.powerLoading }}</output>
            </p>

            <p v-else-if="power.state.value === 'unavailable'" class="alert" role="alert">
              {{ t.powerUnavailable }}
            </p>

            <CollapsibleCard
              v-for="(job, index) in draft.schedules"
              :key="job.id"
              :title="`${t.job} ${index + 1}`"
              :description="jobSummary(job)"
              :status="jobStatus(job)"
              :tone="jobTone(job)"
              :open="job.id === addedJob || jobTone(job) === 'warning'"
              :testid="`antivirus_job_${index}`"
            >
              <NasSwitch v-model="job.enabled" :label="t.jobEnabled" />

              <div class="settings_fields">
                <label class="field">
                  {{ t.scanType }}
                  <select v-model="job.kind" name="job_kind">
                    <option v-for="kind in kinds" :key="kind" :value="kind">
                      {{ t.kinds[kind] }}
                    </option>
                  </select>
                </label>
                <label class="field">
                  {{ t.day }}
                  <select v-model="job.day" name="job_day">
                    <option v-for="day in days" :key="day.id" :value="day.id">
                      {{ t.days[day.key] }}
                    </option>
                  </select>
                </label>
                <label class="field">
                  {{ t.time }}
                  <input v-model="job.time" name="job_time" type="time" required />
                </label>
              </div>

              <label v-if="job.kind === 'file' || job.kind === 'custom'" class="field">
                {{ t.paths }}
                <textarea
                  name="job_paths"
                  :value="job.paths.join('\n')"
                  required
                  rows="2"
                  :placeholder="t.pathsHint"
                  @input="
                    job.paths = ($event.target as HTMLTextAreaElement).value
                      .split('\n')
                      .map((path) => path.trim())
                      .filter(Boolean)
                  "
                ></textarea>
              </label>

              <p
                v-if="draft.schedulerEnabled && power.conflict(job)"
                class="alert"
                :class="{ alert_warning: power.conflict(job) !== 'off' }"
                role="alert"
              >
                {{ power.conflict(job) === 'off' ? t.powerOff : t.powerSoon }}
              </p>

              <button
                type="button"
                class="action_button danger"
                @click="draft.schedules.splice(index, 1)"
              >
                {{ t.remove }}
              </button>
            </CollapsibleCard>

            <button
              type="button"
              class="action_button"
              :disabled="draft.schedules.length >= 20"
              @click="addJob"
            >
              {{ t.addJob }}
            </button>
          </section>
        </div>

        <div v-else-if="tab === 'quarantine'" class="settings_section">
          <div class="settings_group surface_card quarantine_card">
            <NasSwitch v-model="draft.autoQuarantine" :label="t.autoQuarantine" />
            <p class="muted">{{ t.quarantineNote }}</p>
          </div>
        </div>

        <div v-else class="settings_section" :aria-label="t.scanCards">
          <p class="muted">{{ t.scanCards }}</p>
          <CollapsibleCard
            v-for="kind in kinds"
            :key="kind"
            class="scan_card"
            :title="t.kinds[kind]"
            :description="t.scope[kind]"
            :testid="`antivirus_options_${kind}`"
          >
            <ScanOptionsForm v-model="draft[kind]" :kind="kind" />
          </CollapsibleCard>
          <CollapsibleCard
            class="scan_card"
            :title="t.scannedArchive"
            :description="t.scannedArchiveNote"
            testid="antivirus_scanned_archive"
          >
            <button
              type="button"
              class="action_button"
              :disabled="busy"
              data-testid="antivirus_forget"
              @click="emit('forget')"
            >
              {{ t.forgetScanned }}
            </button>
          </CollapsibleCard>
        </div>
      </div>
    </form>

    <template #footer>
      <button type="button" class="action_button" @click="open = false">{{ t.cancel }}</button>
      <button
        v-if="settings.enabled"
        type="submit"
        form="antivirus_settings_form"
        class="action_button primary"
        :disabled="busy || invalidSchedules"
      >
        {{ t.save }}
      </button>
    </template>
  </CommonModal>
</template>

<style scoped lang="scss">

.antivirus_settings {
  display: grid;
  gap: 18px;
}

.settings_tabs {
  flex-wrap: wrap;
  gap: 6px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--nas-border);

  [aria-selected='true'] {
    border-color: var(--accent);
    color: var(--accent);
  }
}

.settings_section {
  display: grid;
  gap: 22px;
}

.settings_group {
  display: grid;
  gap: 10px;
}

.settings_group_heading {
  display: grid;
  gap: 4px;

  h3 {
    margin: 0;
    font-size: 16px;
  }

  p {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
  }
}

.settings_fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
}

.settings_section > .action_button,
.settings_group > .action_button,
.collapsible_card .action_button {
  justify-self: start;
}

.general_state {
  display: grid;
  gap: 6px;
  padding: 14px 16px;
  border-left: 3px solid var(--nas-border);
  border-radius: 8px;
  background: var(--nas-sunken);

  &--on {
    border-left-color: var(--accent);
  }
}

.general_confirm {
  color: var(--nas-foreground);
}

.quarantine_card {
  padding: 16px 18px;

  p {
    margin: 0;
    line-height: 1.5;
  }
}

.scan_card :deep(.page_panel) {
  margin-bottom: 0;
  padding: 0;
}

</style>
