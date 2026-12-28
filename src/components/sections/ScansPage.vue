<script setup lang="ts">

import { ref } from 'vue';
import { pickPath } from '@/services/nasShell';
import { failureMessage } from '@/utils/failureMessage';
import { formatMoment } from '@/utils/formatMoment';
import { useI18n } from '@/i18n';
import type { AntivirusReport, AntivirusSettings, ScanKind, SignaturesState } from '@/types';
import { NasSwitch } from '@valeriogc/nas-base-app';

import antivirusIcon from '@/assets/icons/antivirus.svg?url';

import EmptyState from '@/components/common/EmptyState.vue';
import ScanKindPicker from '@/components/antivirus/ScanKindPicker.vue';
import ThreatList from '@/components/antivirus/ThreatList.vue';

interface Props {
  settings: AntivirusSettings;
  report: AntivirusReport;
  busy: boolean;
  signatures: SignaturesState | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  scan: [kind: ScanKind, paths: string[], skipUnchanged: boolean];
  quarantine: [id: string];
}>();

const { t } = useI18n();
const selected = ref<ScanKind>('quick');
const paths = ref('');
const skipUnchanged = ref(false);
const picking = ref(false);
const pickError = ref('');

function scanPaths() {
  return paths.value
    .split('\n')
    .map((path) => path.trim())
    .filter(Boolean);
}

async function choosePath(folder: boolean) {
  picking.value = true;
  pickError.value = '';
  try {
    const path = await pickPath(folder);
    if (path) {
      paths.value = selected.value === 'file' ? path : [...scanPaths(), path].join('\n');
    }
  } catch (error) {
    pickError.value = failureMessage(error, t.value);
  } finally {
    picking.value = false;
  }
}

function startScan() {
  const defaults = selected.value === 'custom' ? props.settings.custom.paths : [];
  let requestedPaths: string[] = [];
  if (selected.value === 'file' || selected.value === 'custom') {
    const enteredPaths = scanPaths();
    requestedPaths = enteredPaths.length ? enteredPaths : defaults;
  }

  emit('scan', selected.value, requestedPaths, selected.value === 'custom' && skipUnchanged.value);
}

</script>

<template>
  <div>
    <div class="surface_card page_panel" data-testid="antivirus_scans">
      <p v-if="pickError" class="alert" role="alert">{{ pickError }}</p>
      <p
        v-if="signatures"
        :class="signatures.outdated ? 'alert alert_warning' : 'muted'"
        data-testid="antivirus_signatures"
      >
        {{ signatures.text }}
      </p>
      <ScanKindPicker v-model="selected" :disabled="busy" />
      <label v-if="selected === 'file' || selected === 'custom'" class="field"
        >{{ t.paths
        }}<textarea
          v-model="paths"
          name="paths"
          rows="3"
          :placeholder="t.pathsHint"
          :disabled="busy"
          data-testid="antivirus_paths"
        ></textarea>
      </label>
      <NasSwitch
        v-if="selected === 'custom'"
        v-model="skipUnchanged"
        :label="t.skipUnchanged"
        :disabled="busy"
        testid="antivirus_skip_unchanged"
      />
      <p v-if="selected === 'quick' || (selected === 'custom' && skipUnchanged)" class="muted">
        {{ t.incrementalNote }}
      </p>
      <div class="app_toolbar scan_actions">
        <template v-if="selected === 'file' || selected === 'custom'">
          <button
            type="button"
            class="action_button"
            :disabled="busy || picking"
            @click="choosePath(false)"
          >
            {{ t.chooseFile }}
          </button>
          <button
            v-if="selected === 'custom'"
            type="button"
            class="action_button"
            :disabled="busy || picking"
            @click="choosePath(true)"
          >
            {{ t.chooseFolder }}
          </button>
        </template>
        <button
          type="button"
          class="action_button primary scan_start"
          :disabled="
            busy ||
            (selected === 'file' && scanPaths().length !== 1) ||
            (selected === 'custom' && !scanPaths().length && !settings.custom.paths.length)
          "
          data-testid="antivirus_scan"
          @click="startScan"
        >
          {{ t.startScan }}
        </button>
      </div>
    </div>

    <div v-if="report.at" class="surface_card page_panel">
      <h2>{{ t.result }}</h2>
      <p class="muted">
        {{ formatMoment(report.at) }} · {{ t.scanned }}: {{ report.scanned }} · {{ t.found }}:
        {{ report.found }}

        <template v-if="report.skipped"> · {{ t.skipped }}: {{ report.skipped }} </template>
      </p>
      <p v-if="report.error" class="alert" role="alert">{{ report.error }}</p>
      <EmptyState
        v-else-if="!report.found && !busy"
        :svg="antivirusIcon"
        :title="t.clean"
        testid="antivirus_clean"
      />
      <ThreatList
        v-if="report.detections.length"
        v-slot="{ item }"
        :items="report.detections.map((detection) => ({ detection }))"
      >
        <button
          type="button"
          class="action_button"
          :disabled="busy"
          @click="emit('quarantine', item.detection.id)"
        >
          {{ t.moveToQuarantine }}
        </button>
      </ThreatList>
    </div>
  </div>
</template>

<style scoped lang="scss">

.scan_actions {
  flex-wrap: wrap;
}

.scan_start {
  margin-left: auto;
}

</style>
