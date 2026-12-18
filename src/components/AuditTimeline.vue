<script setup lang="ts">
import { computed } from 'vue'
import { formatTimestamp } from '@/lib/format'
import type { AuditEntry, CommandName, Contract } from '@/domain/types'

const props = defineProps<{ contract: Contract }>()

const VERB: Record<CommandName | 'expire', string> = {
  fund: 'funded the escrow',
  cancel: 'cancelled the contract',
  deliver: 'submitted the work',
  approve: 'approved the work and released the payment',
  requestChanges: 'requested changes',
  dispute: 'opened a dispute',
  resolveRelease: 'ruled for the freelancer and released the payment',
  resolveRefund: 'ruled for the client and refunded the escrow',
  expire: 'auto released the payment',
}

const WHO: Record<string, string> = {
  client: 'Client',
  freelancer: 'Freelancer',
  admin: 'Loxala support',
  system: 'The review window closed, and the system',
}

const entries = computed(() => [...props.contract.audit].reverse())

function who(entry: AuditEntry): string {
  if (entry.actor === 'client') return props.contract.clientName
  if (entry.actor === 'freelancer') return props.contract.freelancerName
  return WHO[entry.actor] ?? entry.actor
}
</script>

<template>
  <ol class="timeline">
    <li v-for="entry in entries" :key="entry.id" class="timeline__item">
      <div
        class="timeline__dot"
        :class="{ 'timeline__dot--system': entry.actor === 'system' }"
        aria-hidden="true"
      />
      <div class="timeline__body">
        <p class="timeline__line">
          <strong>{{ who(entry) }}</strong>
          {{ VERB[entry.action] }}.
        </p>

        <p v-if="entry.note" class="timeline__note">{{ entry.note }}</p>

        <!--
          The one piece of copy this whole project is for. The money moved and
          nobody approved anything, and the log says both of those out loud
          rather than filing it under "approved" and hoping it never matters.
        -->
        <p v-if="entry.notAnApproval" class="timeline__flag">
          Recorded as an auto release, not an approval. The client never reviewed this work.
        </p>

        <time class="timeline__at num" :datetime="new Date(entry.at).toISOString()">
          {{ formatTimestamp(entry.at) }}
        </time>
      </div>
    </li>

    <li v-if="entries.length === 0" class="timeline__empty">
      Nothing has happened yet.
    </li>
  </ol>
</template>

<style scoped>
.timeline {
  list-style: none;
  margin: 0;
  padding: 0;
}

.timeline__item {
  display: grid;
  grid-template-columns: 18px 1fr;
  gap: 12px;
  padding-bottom: 18px;
  position: relative;
}

.timeline__item:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 8px;
  top: 16px;
  bottom: 0;
  width: 1px;
  background: var(--line);
}

.timeline__dot {
  width: 9px;
  height: 9px;
  margin: 6px 0 0 4px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 0 3px var(--surface);
  position: relative;
  z-index: 1;
}

.timeline__dot--system {
  background: var(--warn);
}

.timeline__line {
  font-size: 14px;
}

.timeline__note {
  margin-top: 4px;
  font-size: 13.5px;
  color: var(--ink-2);
  border-left: 2px solid var(--line-strong);
  padding-left: 10px;
}

.timeline__flag {
  margin-top: 6px;
  font-size: 13px;
  font-weight: 560;
  color: var(--warn);
  background: var(--warn-soft);
  border: 1px solid color-mix(in srgb, var(--warn) 26%, transparent);
  border-radius: var(--radius-sm);
  padding: 7px 10px;
}

.timeline__at {
  display: block;
  margin-top: 5px;
  font-size: 12px;
  color: var(--ink-3);
}

.timeline__empty {
  font-size: 13.5px;
  color: var(--ink-3);
}
</style>
