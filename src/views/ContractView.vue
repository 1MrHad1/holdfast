<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import ActionBar from '@/components/ActionBar.vue'
import AuditTimeline from '@/components/AuditTimeline.vue'
import ProblemBanner from '@/components/ProblemBanner.vue'
import ReviewCountdown from '@/components/ReviewCountdown.vue'
import StateBadge from '@/components/StateBadge.vue'
import { describeState } from '@/domain/machine'
import { formatMoney } from '@/domain/money'
import { useAnnouncer } from '@/composables/useAnnouncer'
import { useNow } from '@/composables/useNow'
import { useContractsStore } from '@/stores/contracts'
import { useSessionStore } from '@/stores/session'
import type { CommandName } from '@/domain/types'

const route = useRoute()
const contracts = useContractsStore()
const session = useSessionStore()
const now = useNow(1000)
const { announce } = useAnnouncer()

const id = computed(() => String(route.params.id))
const contract = computed(() => contracts.current(id.value, now.value))
const pending = computed(() => contracts.pending[id.value])
const problem = computed(() =>
  contracts.problem?.contractId === id.value ? contracts.problem : null,
)

const clientTotal = computed(() =>
  contract.value ? contract.value.amountMinor + contract.value.clientFeeMinor : 0,
)

onMounted(() => {
  if (contracts.all.length === 0) contracts.load()
})

/**
 * Say the new state out loud.
 *
 * The visible change is a word and a colour swapping in place. Without this a
 * screen reader user clicks Approve, hears nothing, and has no way to know
 * whether the money moved.
 */
watch(
  () => contract.value?.state,
  (next, previous) => {
    if (next && previous && next !== previous) {
      announce(`This contract is now ${describeState(next)}.`)
    }
  },
)

function onRun(name: CommandName, note: string | undefined): void {
  contracts.run(id.value, { name, actor: session.role, ...(note ? { note } : {}) })
}
</script>

<template>
  <div v-if="contract" class="detail">
    <RouterLink class="back" :to="{ name: 'contracts' }">&larr; All contracts</RouterLink>

    <header class="detail__head">
      <div>
        <h1 class="detail__title">{{ contract.title }}</h1>
        <p class="detail__parties">
          {{ contract.clientName }} and {{ contract.freelancerName }}
        </p>
      </div>
      <StateBadge :state="contract.state" />
    </header>

    <div class="detail__grid">
      <main class="detail__main">
        <ProblemBanner
          v-if="problem"
          :problem="problem"
          @dismiss="contracts.dismissProblem()"
        />

        <section class="card panel">
          <h2 class="panel__title">Escrow</h2>

          <dl class="money">
            <div class="money__row">
              <dt>Freelancer receives</dt>
              <dd class="num">{{ formatMoney(contract.amountMinor) }}</dd>
            </div>
            <div class="money__row money__row--muted">
              <dt>Platform fee, paid by the client</dt>
              <dd class="num">{{ formatMoney(contract.clientFeeMinor) }}</dd>
            </div>
            <div class="money__row money__row--total">
              <dt>Client pays</dt>
              <dd class="num">{{ formatMoney(clientTotal) }}</dd>
            </div>
          </dl>

          <p class="money__note">
            0% commission. The fee sits on the client side and the freelancer keeps the whole
            amount.
          </p>

          <ReviewCountdown v-if="contract.state === 'DELIVERED'" :contract="contract" />

          <div class="panel__actions">
            <ActionBar
              :contract="contract"
              :role="session.role"
              :pending="pending"
              @run="onRun"
            />
          </div>

          <p class="revisions">
            {{ contract.revisionsUsed }} of {{ contract.revisionLimit }} revisions used
          </p>
        </section>
      </main>

      <aside class="detail__side">
        <section class="card panel">
          <h2 class="panel__title">History</h2>
          <p class="panel__hint">Append only. Nothing in this app can edit a line of it.</p>
          <AuditTimeline :contract="contract" />
        </section>
      </aside>
    </div>
  </div>

  <p v-else-if="contracts.loading" class="loading">Loading</p>

  <div v-else class="loading">
    <p>No contract with that id.</p>
    <RouterLink class="btn" :to="{ name: 'contracts' }">Back to contracts</RouterLink>
  </div>
</template>

<style scoped>
.back {
  display: inline-block;
  margin-top: 28px;
  font-size: 13.5px;
  color: var(--ink-3);
  text-decoration: none;
}

.back:hover {
  color: var(--ink);
}

.detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  margin: 14px 0 26px;
}

.detail__title {
  font-size: clamp(22px, 3.4vw, 28px);
}

.detail__parties {
  margin-top: 4px;
  color: var(--ink-3);
  font-size: 14px;
}

.detail__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

.panel {
  padding: 20px;
}

.panel + .panel {
  margin-top: 20px;
}

.panel__title {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink-3);
}

.panel__hint {
  margin-top: 4px;
  margin-bottom: 14px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.money {
  margin: 14px 0 0;
}

.money__row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 7px 0;
  font-size: 14px;
}

.money__row dt,
.money__row dd {
  margin: 0;
}

.money__row--muted {
  color: var(--ink-3);
}

.money__row--total {
  border-top: 1px solid var(--line);
  margin-top: 4px;
  padding-top: 11px;
  font-weight: 620;
}

.money__note {
  font-size: 12.5px;
  color: var(--ink-3);
  margin-bottom: 18px;
}

.panel__actions {
  margin-top: 18px;
}

.revisions {
  margin-top: 16px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.loading {
  padding: 60px 0;
  color: var(--ink-3);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
}

@media (max-width: 860px) {
  .detail__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
