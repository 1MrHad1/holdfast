<script setup lang="ts">
import type { ActionProblem } from '@/stores/contracts'

defineProps<{ problem: ActionProblem }>()
defineEmits<{ dismiss: [] }>()

const TITLE: Record<ActionProblem['kind'], string> = {
  refused: 'That is not possible right now',
  conflict: 'This contract moved while you were reading it',
  network: 'That did not go through',
}
</script>

<template>
  <!--
    role="alert" rather than a toast that fades. A failed escrow action is not
    an ambient notification: the person needs to know their click did nothing,
    and they need to still be able to read it ten seconds later.
  -->
  <div class="problem" :class="`problem--${problem.kind}`" role="alert">
    <div class="problem__body">
      <p class="problem__title">{{ TITLE[problem.kind] }}</p>
      <p class="problem__message">{{ problem.message }}</p>
    </div>
    <button type="button" class="problem__close" aria-label="Dismiss" @click="$emit('dismiss')">
      &times;
    </button>
  </div>
</template>

<style scoped>
.problem {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 12px 12px 14px;
  border-radius: var(--radius);
  border: 1px solid;
  margin-bottom: 18px;
}

.problem--refused,
.problem--conflict {
  background: var(--warn-soft);
  border-color: color-mix(in srgb, var(--warn) 30%, transparent);
  color: var(--warn);
}

.problem--network {
  background: var(--danger-soft);
  border-color: color-mix(in srgb, var(--danger) 30%, transparent);
  color: var(--danger);
}

.problem__body {
  flex: 1;
}

.problem__title {
  font-size: 13.5px;
  font-weight: 620;
}

.problem__message {
  font-size: 13.5px;
  color: var(--ink);
  margin-top: 2px;
}

.problem__close {
  background: none;
  border: 0;
  cursor: pointer;
  font-size: 20px;
  line-height: 1;
  padding: 2px 6px;
  border-radius: 6px;
  color: inherit;
}

.problem__close:hover {
  background: color-mix(in srgb, currentColor 14%, transparent);
}
</style>
