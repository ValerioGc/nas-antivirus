<script setup lang="ts">

import { formatMoment } from '@/utils/formatMoment';
import type { AntivirusDetection } from '@/types';

interface Threat {
  detection: AntivirusDetection;
  at?: number;
}

defineProps<{ items: Threat[] }>();

defineSlots<{ default(props: { item: Threat }): unknown }>();

</script>

<template>
  <ul class="threat_list">
    <li
      v-for="item in items"
      :key="item.detection.id"
      class="threat"
      :data-testid="`threat_${item.detection.id}`"
    >
      <span class="threat_text">
        <strong>{{ item.detection.threat }}</strong>
        <code>{{ item.detection.path }}</code>
        <small v-if="item.at">{{ formatMoment(item.at) }}</small>
      </span>
      <span class="app_toolbar">
        <slot :item="item"></slot>
      </span>
    </li>
  </ul>
</template>

<style scoped lang="scss">

.threat_list {
  @extend %reset_list;
  display: grid;
  gap: 8px;
}

.threat {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid color-mix(in srgb, var(--nas-error) 30%, var(--nas-border));
  border-radius: 10px;
  background: color-mix(in srgb, var(--nas-error) 5%, var(--nas-sunken));
}

.threat_text {
  display: grid;
  gap: 2px;
  min-width: 0;

  code {
    color: var(--nas-muted);
    font-size: 12px;
    overflow-wrap: anywhere;
  }

  small {
    color: var(--nas-muted);
    font-size: 12px;
  }
}

</style>
