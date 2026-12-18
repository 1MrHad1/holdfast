<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
import RoleSwitch from '@/components/RoleSwitch.vue'
import { useAnnouncer } from '@/composables/useAnnouncer'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
const { message } = useAnnouncer()
</script>

<template>
  <a class="skip" href="#main">Skip to content</a>

  <header class="bar">
    <div class="bar__inner shell">
      <RouterLink class="brand" :to="{ name: 'contracts' }">
        <span class="brand__mark" aria-hidden="true" />
        Holdfast
      </RouterLink>

      <div class="bar__right">
        <span class="bar__who">{{ session.label }}</span>
        <RoleSwitch :model-value="session.role" @update:model-value="session.setRole($event)" />
      </div>
    </div>
  </header>

  <main id="main" class="shell">
    <RouterView v-slot="{ Component }">
      <Transition name="pop" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>
  </main>

  <!--
    One polite live region for the whole app. Everything that needs saying out
    loud is routed through useAnnouncer and lands here, rather than scattering
    aria-live attributes across components that then talk over each other.
  -->
  <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">
    {{ message }}
  </div>
</template>

<style scoped>
.skip {
  position: absolute;
  left: 12px;
  top: -60px;
  z-index: 10;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius);
  padding: 10px 16px;
  font-size: 14px;
  text-decoration: none;
  transition: top var(--fast) var(--ease);
}

.skip:focus {
  top: 12px;
}

.bar {
  border-bottom: 1px solid var(--line);
  background: color-mix(in srgb, var(--surface) 80%, transparent);
  backdrop-filter: blur(10px);
  position: sticky;
  top: 0;
  z-index: 5;
}

.bar__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-block: 12px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  font-weight: 650;
  font-size: 15px;
  letter-spacing: -0.015em;
  text-decoration: none;
}

.brand__mark {
  width: 15px;
  height: 15px;
  border-radius: 4px;
  background: var(--accent);
  box-shadow: inset 0 0 0 3px var(--surface);
}

.bar__right {
  display: flex;
  align-items: center;
  gap: 14px;
}

.bar__who {
  font-size: 13px;
  color: var(--ink-3);
}

@media (max-width: 560px) {
  .bar__who {
    display: none;
  }
}
</style>
