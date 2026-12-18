<script setup lang="ts">
import type { Role } from '@/domain/types'

defineProps<{ modelValue: Role }>()
defineEmits<{ 'update:modelValue': [role: Role] }>()

const OPTIONS: Array<{ value: Role; label: string }> = [
  { value: 'client', label: 'Client' },
  { value: 'freelancer', label: 'Freelancer' },
  { value: 'admin', label: 'Support' },
]
</script>

<template>
  <!--
    Native radios under the styling. A hand-rolled segmented control means
    hand-rolling arrow keys, roving tabindex and the announced group name, and
    getting at least one of them wrong. The browser already does all three.
  -->
  <fieldset class="switch">
    <legend class="sr-only">View this as</legend>
    <div class="switch__track">
      <label v-for="option in OPTIONS" :key="option.value" class="switch__option">
        <input
          class="sr-only"
          type="radio"
          name="role"
          :value="option.value"
          :checked="modelValue === option.value"
          @change="$emit('update:modelValue', option.value)"
        />
        <span class="switch__pill">{{ option.label }}</span>
      </label>
    </div>
  </fieldset>
</template>

<style scoped>
.switch {
  border: 0;
  margin: 0;
  padding: 0;
  min-inline-size: 0;
}

.switch__track {
  display: inline-flex;
  padding: 3px;
  gap: 2px;
  background: var(--muted-soft);
  border: 1px solid var(--line);
  border-radius: 999px;
}

.switch__option {
  cursor: pointer;
}

.switch__pill {
  display: block;
  padding: 5px 14px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 560;
  color: var(--ink-2);
  white-space: nowrap;
  transition:
    background var(--fast) var(--ease),
    color var(--fast) var(--ease);
}

.switch__option:hover .switch__pill {
  color: var(--ink);
}

input:checked + .switch__pill {
  background: var(--surface);
  color: var(--ink);
  box-shadow: var(--shadow-1);
}

input:focus-visible + .switch__pill {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}
</style>
