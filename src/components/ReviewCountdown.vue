<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { reviewTimeLeft } from '@/domain/machine'
import { describeDuration, formatCountdown } from '@/lib/format'
import { useAnnouncer } from '@/composables/useAnnouncer'
import { useNow } from '@/composables/useNow'
import type { Contract } from '@/domain/types'

const props = defineProps<{ contract: Contract }>()

const now = useNow(1000)
const { announce } = useAnnouncer()

const msLeft = computed(() => reviewTimeLeft(props.contract, now.value))
const urgent = computed(() => msLeft.value !== null && msLeft.value < 60 * 60 * 1000)

/**
 * The visible clock ticks every second. The announcement does not.
 *
 * A live region wired straight to a countdown reads a new number every second
 * and makes the page unusable with a screen reader on. This announces only
 * when the answer a person would care about changes: crossing a day, an hour,
 * ten minutes, one minute, and running out.
 */
const THRESHOLDS = [24 * 60 * 60_000, 60 * 60_000, 10 * 60_000, 60_000, 0]

function bucket(ms: number | null): number {
  if (ms === null) return -1
  return THRESHOLDS.findIndex((t) => ms >= t)
}

const lastBucket = ref(bucket(msLeft.value))

watch(msLeft, (ms) => {
  const next = bucket(ms)
  if (next === lastBucket.value) return
  lastBucket.value = next

  if (ms === null) {
    announce('The review window has closed. The payment auto released to the freelancer.')
  } else {
    announce(`Review window: ${describeDuration(ms)}.`)
  }
})
</script>

<template>
  <div v-if="msLeft !== null" class="countdown" :class="{ 'countdown--urgent': urgent }">
    <div class="countdown__label">Client has</div>
    <div class="countdown__clock num" :aria-label="describeDuration(msLeft)">
      {{ formatCountdown(msLeft) }}
    </div>
    <p class="countdown__note">
      If nobody answers, the money auto releases to
      {{ contract.freelancerName.split(' ')[0] }}. That is not the same as an approval, and the
      log will say so.
    </p>
  </div>
</template>

<style scoped>
.countdown {
  padding: 14px 16px;
  border-radius: var(--radius);
  background: var(--muted-soft);
  border: 1px solid var(--line);
}

.countdown--urgent {
  background: var(--warn-soft);
  border-color: color-mix(in srgb, var(--warn) 30%, transparent);
}

.countdown__label {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  font-weight: 600;
  color: var(--ink-3);
}

.countdown__clock {
  font-size: 30px;
  font-weight: 600;
  margin-top: 2px;
  line-height: 1.1;
}

.countdown--urgent .countdown__clock {
  color: var(--warn);
}

.countdown__note {
  margin-top: 8px;
  font-size: 13px;
  color: var(--ink-2);
  max-width: 46ch;
}
</style>
