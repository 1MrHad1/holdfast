<script setup lang="ts">
import { computed } from 'vue'
import type { ContractState } from '@/domain/types'

const props = withDefaults(
  defineProps<{
    state: ContractState
    size?: 'sm' | 'md'
  }>(),
  { size: 'md' },
)

/**
 * RELEASED and AUTO_RELEASED get different words and different colours on
 * purpose. They are the same amount of money and not the same event, and a
 * badge that renders them identically is the first place that difference goes
 * missing.
 */
const LABEL: Record<ContractState, string> = {
  DRAFT: 'Draft',
  FUNDED: 'In escrow',
  DELIVERED: 'Awaiting review',
  CHANGES_REQUESTED: 'Changes requested',
  DISPUTED: 'In dispute',
  RELEASED: 'Released',
  AUTO_RELEASED: 'Auto released',
  REFUNDED: 'Refunded',
  CANCELLED: 'Cancelled',
}

const TONE: Record<ContractState, string> = {
  DRAFT: 'muted',
  FUNDED: 'accent',
  DELIVERED: 'warn',
  CHANGES_REQUESTED: 'warn',
  DISPUTED: 'danger',
  RELEASED: 'good',
  AUTO_RELEASED: 'warn',
  REFUNDED: 'muted',
  CANCELLED: 'muted',
}

const label = computed(() => LABEL[props.state])
const tone = computed(() => TONE[props.state])
</script>

<template>
  <span class="badge" :class="[`badge--${tone}`, `badge--${size}`]">
    <span class="badge__dot" aria-hidden="true" />
    {{ label }}
  </span>
</template>

<style scoped>
.badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 3px 10px 3px 8px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-size: 12.5px;
  font-weight: 580;
  white-space: nowrap;
  line-height: 1.5;
}

.badge--sm {
  font-size: 11.5px;
  padding: 2px 8px 2px 7px;
}

.badge__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}

.badge--accent {
  color: var(--accent);
  background: var(--accent-soft);
  border-color: color-mix(in srgb, var(--accent) 22%, transparent);
}

.badge--warn {
  color: var(--warn);
  background: var(--warn-soft);
  border-color: color-mix(in srgb, var(--warn) 26%, transparent);
}

.badge--danger {
  color: var(--danger);
  background: var(--danger-soft);
  border-color: color-mix(in srgb, var(--danger) 26%, transparent);
}

.badge--good {
  color: var(--good);
  background: var(--good-soft);
  border-color: color-mix(in srgb, var(--good) 26%, transparent);
}

.badge--muted {
  color: var(--ink-2);
  background: var(--muted-soft);
  border-color: var(--line);
}
</style>
