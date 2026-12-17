<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="show"
        class="modal-overlay"
        :class="{ 'draft-mode': variant === 'draft', 'full-width-mode': fullWidth }"
        role="dialog"
        aria-modal="true"
        :aria-label="title || 'Dialog'"
        @click.self="$emit('close')"
      >
        <div
          class="modal-content"
          :class="[
            { 'full-width-content': fullWidth },
            size !== 'default' ? `modal-size-${size}` : ''
          ]"
        >
          <button class="close-modal" aria-label="Close modal" @click="$emit('close')">&times;</button>
          <h2 v-if="title || $slots.title" class="modal-title">
            <slot name="title">{{ title }}</slot>
          </h2>
          <slot></slot>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
// Shared modal stack across all BaseModal instances so nested modals
// only close the topmost dialog on Escape and only restore body scroll
// when the last modal closes.
const openModalStack = []
</script>

<script setup>
import { watch, onUnmounted } from 'vue'

const props = defineProps({
  show: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: ''
  },
  variant: {
    type: String,
    default: 'default',
    validator: (v) => ['default', 'draft'].includes(v)
  },
  size: {
    type: String,
    default: 'default',
    validator: (v) => ['default', 'small', 'large'].includes(v)
  },
  fullWidth: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['close'])

const modalToken = Symbol('modal')

const handleKeydown = (e) => {
  if (e.key === 'Escape' && openModalStack[openModalStack.length - 1] === modalToken) {
    emit('close')
  }
}

function registerModal() {
  if (!openModalStack.includes(modalToken)) {
    openModalStack.push(modalToken)
    document.addEventListener('keydown', handleKeydown)
    document.body.style.overflow = 'hidden'
  }
}

function unregisterModal() {
  const idx = openModalStack.indexOf(modalToken)
  if (idx !== -1) {
    openModalStack.splice(idx, 1)
  }
  document.removeEventListener('keydown', handleKeydown)
  if (openModalStack.length === 0) {
    document.body.style.overflow = ''
  }
}

watch(() => props.show, (isVisible) => {
  if (isVisible) {
    registerModal()
  } else {
    unregisterModal()
  }
}, { immediate: true })

onUnmounted(() => {
  unregisterModal()
})
</script>
