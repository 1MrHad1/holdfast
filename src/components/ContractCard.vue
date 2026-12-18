<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import StateBadge from './StateBadge.vue'
import { availableCommands, reviewTimeLeft, settle } from '@/domain/machine'
import { formatMoney } from '@/domain/money'
import { formatCountdown } from '@/lib/format'
import type { Contract, Role } from '@/domain/types'

const props = defineProps<{
  contract: Contract
  role: Role
  now: number
}>()

/**
 * Settle before reading anything off it.
 *
 * This row used to render `contract.state` straight from the prop while the
 * countdown beside it went through `reviewTimeLeft`, which settles. So the
 * clock would run out, the countdown would vanish, and the badge would carry
 * on saying "Awaiting review" until something else forced a refetch. Two
 * readings of the same contract, a few pixels apart, disagreeing about whether
 * the money had moved.
 *
 * That is the exact bug this project is about, and it got in anyway, because
 * the component reached past the one function that knows what time it is.
 * Everything below now reads from `live`.
 */
const live = computed(() => settle(props.contract, props.now))

const timeLeft = computed(() => reviewTimeLeft(live.value, props.now))
const waitingOnYou = computed(
  () => availableCommands(live.value, props.role, props.now).length > 0,
)
const counterparty = computed(() =>
  props.role === 'freelancer' ? live.value.clientName : live.value.freelancerName,
)
</script>

<template>
  <li class="row">
    <RouterLink class="row__link" :to="{ name: 'contract', params: { id: live.id } }">
      <div class="row__main">
        <div class="row__top">
          <h2 class="row__title">{{ live.title }}</h2>
          <StateBadge :state="live.state" size="sm" />
        </div>
        <p class="row__meta">
          {{ counterparty }}
          <span v-if="timeLeft !== null" class="row__sep" aria-hidden="true">&middot;</span>
          <span v-if="timeLeft !== null" class="row__clock num">
            {{ formatCountdown(timeLeft) }} left
          </span>
        </p>
      </div>

      <div class="row__right">
        <span class="row__amount num">{{ formatMoney(live.amountMinor) }}</span>
        <span v-if="waitingOnYou" class="row__flag">Needs you</span>
      </div>
    </RouterLink>
  </li>
</template>

<style scoped>
.row + .row {
  border-top: 1px solid var(--line);
}

.row__link {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 18px;
  text-decoration: none;
  color: inherit;
  transition: background var(--fast) var(--ease);
}

.row__link:hover {
  background: var(--muted-soft);
}

.row__main {
  flex: 1;
  min-width: 0;
}

.row__top {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.row__title {
  font-size: 15px;
  font-weight: 600;
}

.row__meta {
  margin-top: 3px;
  font-size: 13px;
  color: var(--ink-3);
}

.row__sep {
  margin: 0 6px;
}

.row__clock {
  font-size: 12.5px;
}

.row__right {
  text-align: right;
  flex: none;
}

.row__amount {
  display: block;
  font-size: 15px;
  font-weight: 600;
}

.row__flag {
  display: inline-block;
  margin-top: 3px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--accent);
}

@media (max-width: 560px) {
  .row__link {
    padding: 14px;
    gap: 12px;
  }

  .row__title {
    font-size: 14.5px;
  }
}
</style>
