<script setup lang="ts">
import { ref } from 'vue'
import { resetDb, settings } from '@/server/fakeApi'
import { useContractsStore } from '@/stores/contracts'

const contracts = useContractsStore()
const open = ref(false)
const failureRate = ref(Math.round(settings.failureRate * 100))

function setFailureRate(value: number): void {
  failureRate.value = value
  settings.failureRate = value / 100
}

async function reset(): Promise<void> {
  resetDb()
  await contracts.load()
}
</script>

<template>
  <aside class="demo">
    <button
      type="button"
      class="demo__toggle"
      :aria-expanded="open"
      aria-controls="demo-panel"
      @click="open = !open"
    >
      Server conditions
      <span class="demo__chevron" :class="{ 'demo__chevron--open': open }" aria-hidden="true">
        &#8963;
      </span>
    </button>

    <Transition name="fade">
      <div v-if="open" id="demo-panel" class="demo__panel">
        <p class="demo__intro">
          The fake backend is slow and unreliable on purpose. Turn the failures up and click
          something: the screen updates first, retries three times behind one idempotency key,
          and puts the old state back if it never lands.
        </p>

        <label class="demo__field" for="failure-rate">
          Write failure rate
          <output class="num" for="failure-rate">{{ failureRate }}%</output>
        </label>
        <input
          id="failure-rate"
          type="range"
          min="0"
          max="100"
          step="5"
          :value="failureRate"
          @input="setFailureRate(Number(($event.target as HTMLInputElement).value))"
        />

        <button type="button" class="btn demo__reset" @click="reset">Reset the data</button>
      </div>
    </Transition>
  </aside>
</template>

<style scoped>
.demo {
  margin-top: 28px;
}

.demo__toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: none;
  border: 0;
  padding: 4px 0;
  font-size: 13px;
  font-weight: 560;
  color: var(--ink-3);
  cursor: pointer;
}

.demo__toggle:hover {
  color: var(--ink);
}

.demo__chevron {
  display: inline-block;
  transition: transform var(--base) var(--ease);
}

.demo__chevron--open {
  transform: rotate(180deg);
}

.demo__panel {
  margin-top: 10px;
  padding: 16px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius);
  max-width: 560px;
}

.demo__intro {
  font-size: 13px;
  color: var(--ink-2);
  margin-bottom: 14px;
}

.demo__field {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 560;
  margin-bottom: 6px;
}

input[type='range'] {
  width: 100%;
  accent-color: var(--accent);
}

.demo__reset {
  margin-top: 14px;
}
</style>
