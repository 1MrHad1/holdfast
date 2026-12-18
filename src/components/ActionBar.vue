<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { availableCommands } from '@/domain/machine'
import { useNow } from '@/composables/useNow'
import type { CommandName, Contract, Role } from '@/domain/types'

const props = defineProps<{
  contract: Contract
  role: Role
  pending: CommandName | undefined
}>()

const emit = defineEmits<{
  run: [name: CommandName, note: string | undefined]
}>()

interface Spec {
  label: string
  busy: string
  tone: 'primary' | 'default' | 'danger' | 'ghost'
  /** Opens a note field instead of firing straight away. */
  note?: { prompt: string; placeholder: string; required: boolean }
}

const SPECS: Record<CommandName, Spec> = {
  fund: { label: 'Fund escrow', busy: 'Funding', tone: 'primary' },
  deliver: { label: 'Submit work', busy: 'Submitting', tone: 'primary' },
  approve: { label: 'Approve and release', busy: 'Releasing', tone: 'primary' },
  requestChanges: {
    label: 'Request changes',
    busy: 'Sending',
    tone: 'default',
    note: {
      prompt: 'What needs changing?',
      placeholder: 'Be specific. This is what the freelancer works from.',
      required: true,
    },
  },
  dispute: {
    label: 'Open a dispute',
    busy: 'Opening',
    tone: 'danger',
    note: {
      prompt: 'Why are you disputing this?',
      placeholder: 'Loxala support reads this. The money stays held until they decide.',
      required: true,
    },
  },
  cancel: { label: 'Cancel contract', busy: 'Cancelling', tone: 'ghost' },
  resolveRelease: { label: 'Release to freelancer', busy: 'Releasing', tone: 'primary' },
  resolveRefund: { label: 'Refund the client', busy: 'Refunding', tone: 'danger' },
}

const now = useNow(1000)

/**
 * The buttons are whatever the machine says this role could do, right now.
 * Nothing here maps a state to a list of actions by hand, which is why the
 * controls cannot drift away from the rules.
 */
const commands = computed(() => availableCommands(props.contract, props.role, now.value))

const noteFor = ref<CommandName | null>(null)
const noteText = ref('')
const noteField = useTemplateRef<HTMLTextAreaElement>('noteField')

// If the clock or the other side removes an action mid-thought, close the
// form rather than leaving a composer open for something no longer possible.
watch(commands, (next) => {
  if (noteFor.value && !next.includes(noteFor.value)) closeNote()
})

const busyLabel = computed(() => (props.pending ? SPECS[props.pending].busy : null))

async function pick(name: CommandName): Promise<void> {
  const spec = SPECS[name]
  if (!spec.note) {
    emit('run', name, undefined)
    return
  }
  noteFor.value = name
  noteText.value = ''
  await nextTick()
  noteField.value?.focus()
}

function submitNote(): void {
  const name = noteFor.value
  if (!name) return
  const spec = SPECS[name].note!
  const text = noteText.value.trim()
  if (spec.required && !text) {
    noteField.value?.focus()
    return
  }
  emit('run', name, text || undefined)
  closeNote()
}

function closeNote(): void {
  noteFor.value = null
  noteText.value = ''
}

const openSpec = computed(() => (noteFor.value ? SPECS[noteFor.value] : null))
</script>

<template>
  <div class="actions">
    <p v-if="commands.length === 0" class="actions__none">
      Nothing for you to do here.
    </p>

    <div v-else-if="!noteFor" class="actions__row">
      <button
        v-for="name in commands"
        :key="name"
        type="button"
        class="btn"
        :class="{
          'btn--primary': SPECS[name].tone === 'primary',
          'btn--danger': SPECS[name].tone === 'danger',
          'btn--ghost': SPECS[name].tone === 'ghost',
        }"
        :disabled="Boolean(pending)"
        @click="pick(name)"
      >
        <span v-if="pending === name" class="spinner" aria-hidden="true" />
        {{ pending === name ? SPECS[name].busy : SPECS[name].label }}
      </button>

      <span v-if="busyLabel" class="sr-only" role="status">{{ busyLabel }}</span>
    </div>

    <form v-else class="note" @submit.prevent="submitNote">
      <label class="note__label" :for="`note-${contract.id}`">
        {{ openSpec!.note!.prompt }}
      </label>
      <textarea
        :id="`note-${contract.id}`"
        ref="noteField"
        v-model="noteText"
        class="note__field"
        rows="3"
        :placeholder="openSpec!.note!.placeholder"
        :required="openSpec!.note!.required"
        @keydown.esc="closeNote"
      />
      <div class="note__row">
        <button type="submit" class="btn btn--primary">Send</button>
        <button type="button" class="btn btn--ghost" @click="closeNote">Cancel</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.actions__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.actions__none {
  font-size: 13.5px;
  color: var(--ink-3);
}

.note__label {
  display: block;
  font-size: 13px;
  font-weight: 580;
  margin-bottom: 6px;
}

.note__field {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius);
  background: var(--paper);
  color: inherit;
  font: inherit;
  font-size: 14px;
  resize: vertical;
}

.note__row {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.spinner {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 2px solid currentColor;
  border-top-color: transparent;
  animation: spin 650ms linear infinite;
  flex: none;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
