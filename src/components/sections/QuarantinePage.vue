<script setup lang="ts">

import { ref } from 'vue';
import { useI18n } from '@/i18n';
import type { AntivirusDetection, QuarantineEntry } from '@/types';

import antivirusIcon from '@/assets/icons/antivirus.svg?url';

import CommonModal from '@/components/common/CommonModal.vue';
import EmptyState from '@/components/common/EmptyState.vue';
import ThreatList from '@/components/antivirus/ThreatList.vue';

interface Props {
  entries: QuarantineEntry[];
  busy: boolean;
  restore: (id: string) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
}

const props = defineProps<Props>();

const { t } = useI18n();
const confirmation = ref<null | { action: 'restore' | 'delete'; detection: AntivirusDetection }>(
  null,
);
const confirmationOpen = ref(false);

function confirm(action: 'restore' | 'delete', detection: AntivirusDetection) {
  confirmation.value = { action, detection };
  confirmationOpen.value = true;
}

async function confirmed() {
  if (!confirmation.value) {
    return;
  }

  const { action, detection } = confirmation.value;
  if (await (action === 'restore' ? props.restore(detection.id) : props.remove(detection.id))) {
    confirmationOpen.value = false;
  }
}

</script>

<template>
  <div class="surface_card page_panel" data-testid="antivirus_quarantine">
    <EmptyState
      v-if="!entries.length"
      :svg="antivirusIcon"
      :title="t.emptyQuarantine"
      testid="antivirus_quarantine_empty"
    />
    <ThreatList v-else v-slot="{ item }" :items="entries">
      <button
        type="button"
        class="action_button"
        :disabled="busy"
        @click="confirm('restore', item.detection)"
      >
        {{ t.restore }}
      </button>
      <button
        type="button"
        class="action_button danger"
        :disabled="busy"
        @click="confirm('delete', item.detection)"
      >
        {{ t.delete }}
      </button>
    </ThreatList>

    <CommonModal
      v-model="confirmationOpen"
      :title="confirmation?.action === 'restore' ? t.restore : t.delete"
    >
      <p>
        {{ confirmation?.action === 'restore' ? t.restoreNote : t.deleteNote }}
      </p>
      <p class="nas_selectable">{{ confirmation?.detection.path }}</p>
      <template #footer>
        <button type="button" class="action_button" @click="confirmationOpen = false">
          {{ t.cancel }}
        </button>
        <button
          type="button"
          class="action_button danger"
          :disabled="busy"
          data-testid="quarantine_confirm"
          @click="confirmed"
        >
          {{ t.confirm }}
        </button>
      </template>
    </CommonModal>
  </div>
</template>
