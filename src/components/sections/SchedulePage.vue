<script setup lang="ts">

import { computed, onActivated, onMounted, ref, toRaw, watch } from 'vue';
import { useI18n } from '@/i18n';
import type {
  AntivirusSchedule,
  AntivirusSettings,
  LifecycleScan,
  ScanKind,
  ScheduleSettings,
} from '@/types';

import { NasSwitch, randomUuid } from '@valeriogc/nas-base-app';
import { usePowerSchedule } from '@/composables/usePowerSchedule';
import CollapsibleCard from '@/components/common/CollapsibleCard.vue';

interface Props {
  settings: AntivirusSettings;
  busy: boolean;
  save: (schedule: ScheduleSettings) => Promise<boolean>;
}

const props = defineProps<Props>();

const { t } = useI18n();

/** The part of the settings this page changes. */
function scheduleOf(settings: AntivirusSettings): ScheduleSettings {
  const { schedulerEnabled, bootScan, shutdownScan, schedules } = toRaw(settings);
  return structuredClone({
    schedulerEnabled,
    bootScan: toRaw(bootScan),
    shutdownScan: toRaw(shutdownScan),
    schedules: toRaw(schedules),
  });
}

const draft = ref(scheduleOf(props.settings));
const stored = ref(JSON.stringify(draft.value));
const changed = computed(() => JSON.stringify(draft.value) !== stored.value);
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

function reset() {
  draft.value = scheduleOf(props.settings);
  stored.value = JSON.stringify(draft.value);
  addedJob.value = null;
}

// The state is read again every two seconds, the edits in progress stay.
watch(
  () => JSON.stringify(scheduleOf(props.settings)),
  () => {
    if (!changed.value) {
      reset();
    }
  },
);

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

async function submit() {
  if (props.busy || !changed.value || invalidSchedules.value) {
    return;
  }

  const saved = structuredClone(toRaw(draft.value));
  if (await props.save(saved)) {
    stored.value = JSON.stringify(saved);
    addedJob.value = null;
  }
}

onMounted(power.load);
onActivated(power.load);

</script>

<template>
  <form data-testid="antivirus_schedule" @submit.prevent="submit">
    <section class="surface_card page_panel" :aria-label="t.lifecycleTitle">
      <header class="schedule_heading">
        <h2>{{ t.lifecycleTitle }}</h2>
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

    <section class="surface_card page_panel" :aria-label="t.schedulesTitle">
      <header class="schedule_heading">
        <h2>{{ t.schedulesTitle }}</h2>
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

        <div class="schedule_fields">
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

    <div class="app_toolbar schedule_actions">
      <button type="button" class="action_button" :disabled="busy || !changed" @click="reset">
        {{ t.cancel }}
      </button>
      <button
        type="submit"
        class="action_button primary"
        :disabled="busy || !changed || invalidSchedules"
        data-testid="antivirus_schedule_save"
      >
        {{ t.save }}
      </button>
    </div>
  </form>
</template>

<style scoped lang="scss">

.schedule_heading {
  display: grid;
  gap: 4px;

  h2,
  p {
    margin: 0;
  }

  p {
    line-height: 1.5;
  }
}

.schedule_fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
}

.page_panel > .action_button,
.collapsible_card .action_button {
  justify-self: start;
}

.schedule_actions {
  justify-content: flex-end;
}

</style>
