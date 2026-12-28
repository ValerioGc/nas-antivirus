<script setup lang="ts">

import { computed, ref, watch, toRaw } from 'vue';
import { useI18n } from '@/i18n';
import type { AntivirusSettings, ScanKind, SignaturesState } from '@/types';

import { NasSwitch } from '@valeriogc/nas-base-app';
import CollapsibleCard from '@/components/common/CollapsibleCard.vue';
import CommonModal from '@/components/common/CommonModal.vue';
import ScanOptionsForm from '@/components/antivirus/ScanOptionsForm.vue';

const { t } = useI18n();

const props = defineProps<{
  settings: AntivirusSettings;
  busy: boolean;
  signatures?: SignaturesState | null;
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
  props.settings.enabled ? (['general', 'scans', 'quarantine'] as const) : (['general'] as const),
);

type Tab = 'general' | 'scans' | 'quarantine';
const tab = ref<Tab>('general');
const confirmingDisable = ref(false);
const kinds: ScanKind[] = ['quick', 'full', 'file', 'custom'];
watch(open, (value) => {
  if (value) {
    draft.value = structuredClone(toRaw(props.settings));
  }
});

function submit() {
  emit('save', draft.value);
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

        <div v-else-if="tab === 'quarantine'" class="settings_section">
          <div class="settings_group surface_card quarantine_card">
            <NasSwitch v-model="draft.autoQuarantine" :label="t.autoQuarantine" />
            <p class="muted">{{ t.autoQuarantineNote }}</p>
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
        :disabled="busy"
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
