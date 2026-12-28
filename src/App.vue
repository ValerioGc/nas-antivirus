<script setup lang="ts">

import { useNasLauncherContext } from '@/composables/useNasLauncherContext';
import AntivirusPage from '@/components/antivirus/AntivirusPage.vue';

useNasLauncherContext();

</script>

<template>
  <div class="app_shell app_surface">
    <main class="content" data-testid="app_content">
      <AntivirusPage class="content_page" />
    </main>
  </div>
</template>

<style scoped lang="scss">

.app_shell {
  position: fixed;
  inset: 0;
  overflow: hidden;
}

.content {
  height: 100%;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 42px clamp(20px, 4vw, 64px);
  background: var(--nas-app-content, var(--app-bg));
}

.content_page {
  max-width: 1100px;
  margin: 0 auto;
}

@media (max-width: $nas_mobile_breakpoint) {
  .content {
    padding: 26px 16px;
  }
}

</style>
