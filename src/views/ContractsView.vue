<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import ContractCard from '@/components/ContractCard.vue'
import DemoControls from '@/components/DemoControls.vue'
import { availableCommands, settle } from '@/domain/machine'
import { formatMoney } from '@/domain/money'
import { isTerminal } from '@/domain/types'
import { useNow } from '@/composables/useNow'
import { useContractsStore } from '@/stores/contracts'
import { useSessionStore } from '@/stores/session'

const contracts = useContractsStore()
const session = useSessionStore()
const { loading, loadError } = storeToRefs(contracts)
const now = useNow(1000)

onMounted(() => {
  if (contracts.all.length === 0) contracts.load()
})

/**
 * Everything on this screen reads from here, never from the stored record.
 *
 * A contract whose review window ran out while this tab sat open has already
 * auto released, and it belongs under Settled even though nothing has been
 * refetched. Grouping off the raw state is how a row ends up in the wrong
 * list, with the wrong badge, for as long as nobody reloads.
 */
const live = computed(() => contracts.all.map((c) => settle(c, now.value)))

const open = computed(() => live.value.filter((c) => !isTerminal(c.state)))
const settled = computed(() => live.value.filter((c) => isTerminal(c.state)))

const needsYou = computed(
  () => open.value.filter((c) => availableCommands(c, session.role, now.value).length > 0).length,
)

const heldMinor = computed(() =>
  open.value
    .filter((c) => c.state !== 'DRAFT')
    .reduce((total, c) => total + c.amountMinor, 0),
)
</script>

<template>
  <div>
    <header class="head">
      <h1 class="head__title">Contracts</h1>
      <p class="head__sub">
        <span class="num">{{ formatMoney(heldMinor) }}</span> held in escrow across
        {{ open.length }} open contract{{ open.length === 1 ? '' : 's' }}.
        <template v-if="needsYou > 0">
          <strong>{{ needsYou }}</strong> waiting on you.
        </template>
      </p>
    </header>

    <p v-if="loading" class="state">Loading contracts</p>

    <div v-else-if="loadError" class="state state--error" role="alert">
      {{ loadError }}
      <button type="button" class="btn" @click="contracts.load()">Try again</button>
    </div>

    <template v-else>
      <section v-if="open.length" class="group">
        <h2 class="group__title">Open</h2>
        <ul class="card list">
          <ContractCard
            v-for="contract in open"
            :key="contract.id"
            :contract="contract"
            :role="session.role"
            :now="now"
          />
        </ul>
      </section>

      <section v-if="settled.length" class="group">
        <h2 class="group__title">Settled</h2>
        <ul class="card list">
          <ContractCard
            v-for="contract in settled"
            :key="contract.id"
            :contract="contract"
            :role="session.role"
            :now="now"
          />
        </ul>
      </section>

      <DemoControls />
    </template>
  </div>
</template>

<style scoped>
.head {
  padding: 36px 0 26px;
}

.head__title {
  font-size: clamp(26px, 4vw, 32px);
}

.head__sub {
  margin-top: 6px;
  color: var(--ink-2);
  font-size: 14.5px;
}

.group + .group {
  margin-top: 30px;
}

.group__title {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--ink-3);
  margin-bottom: 9px;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow: hidden;
}

.state {
  padding: 40px 0;
  color: var(--ink-3);
  font-size: 14px;
}

.state--error {
  color: var(--danger);
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
</style>
