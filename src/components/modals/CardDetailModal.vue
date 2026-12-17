<template>
  <BaseModal :show="show" title="CARD VIEW" @close="$emit('close')">
    <div class="detail-nav-row" v-if="hasPrev || hasNext">
      <button
        type="button"
        class="nav-card-btn"
        :disabled="!hasPrev"
        title="Previous card (Left Arrow)"
        @click="$emit('prev')"
      >
        ← Prev
      </button>
      <span v-if="positionLabel" class="nav-position">{{ positionLabel }}</span>
      <button
        type="button"
        class="nav-card-btn"
        :disabled="!hasNext"
        title="Next card (Right Arrow)"
        @click="$emit('next')"
      >
        Next →
      </button>
    </div>

    <div class="single-view">
      <CardDFC
        v-if="card?.hasBackFace && backCard"
        :card="card"
        :back-card="backCard"
        :clickable="false"
      />
      <CardItem
        v-else-if="card"
        :card="card"
        :clickable="false"
      />
    </div>

    <!-- Related Gun Token Reminder -->
    <div v-if="mentionsGunToken" class="token-reminder-box">
      <span class="token-reminder-title">RELATED TOKEN — GUN TOKEN (Artifact — Equipment):</span>
      <span class="token-reminder-text" v-html="gunTokenRules"></span>
    </div>

    <div v-if="card" class="detail-note-bar">
      <div v-if="existingNote" class="detail-note-preview">
        <span class="detail-note-label">NOTE:</span>
        <span class="detail-note-text">{{ existingNote.text }}</span>
      </div>
      <div class="detail-actions">
        <button type="button" class="btn-detail-note" @click="$emit('edit-note', card)">
          {{ existingNote ? 'Edit Note' : 'Add Note' }}
        </button>
        <button type="button" class="btn-detail-secondary" @click="$emit('print-card', card)">
          Print Proxy
        </button>
        <button type="button" class="btn-detail-secondary" @click="copyShareLink">
          {{ linkCopied ? 'Link Copied!' : 'Copy Link' }}
        </button>
      </div>
    </div>
  </BaseModal>
</template>

<script setup>
import { computed, ref, watch, onUnmounted } from 'vue'
import { useCardStore } from '@/stores/cardStore'
import { useCardNotes } from '@/composables/useCardNotes'
import { replaceSymbols } from '@/utils/manaSymbols'
import BaseModal from './BaseModal.vue'
import CardItem from '@/components/cards/CardItem.vue'
import CardDFC from '@/components/cards/CardDFC.vue'

const props = defineProps({
  show: {
    type: Boolean,
    default: false
  },
  card: {
    type: Object,
    default: null
  },
  hasPrev: {
    type: Boolean,
    default: false
  },
  hasNext: {
    type: Boolean,
    default: false
  },
  positionLabel: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['close', 'edit-note', 'prev', 'next', 'print-card'])

const cardStore = useCardStore()
const { getNote } = useCardNotes()
const linkCopied = ref(false)

const backCard = computed(() =>
  props.card?.hasBackFace ? cardStore.getBackFace(props.card) : null
)

const existingNote = computed(() =>
  props.card ? getNote(props.card.id) : null
)

const mentionsGunToken = computed(() => {
  if (!props.card) return false
  const text = [...(props.card.text || []), ...(backCard.value?.text || [])].join(' ')
  return /\bgun tokens?\b/i.test(text)
})

const gunTokenRules = computed(() =>
  replaceSymbols('Equipped creature gets +1/+0 and has first strike while attacking. When equipped creature deals combat damage, sacrifice this artifact. Equip {1}.')
)

async function copyShareLink() {
  if (!props.card) return
  const url = new URL(window.location.href)
  url.searchParams.set('card', props.card.id)
  try {
    await navigator.clipboard.writeText(url.toString())
    linkCopied.value = true
    setTimeout(() => { linkCopied.value = false }, 2000)
  } catch {
    // Fallback: update URL directly
    window.history.replaceState({}, '', url.toString())
  }
}

function handleArrowNav(e) {
  if (!props.show) return
  if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
  if (e.key === 'ArrowLeft' && props.hasPrev) {
    e.preventDefault()
    emit('prev')
  } else if (e.key === 'ArrowRight' && props.hasNext) {
    e.preventDefault()
    emit('next')
  }
}

watch(() => props.show, (isVisible) => {
  document.removeEventListener('keydown', handleArrowNav)
  if (isVisible) {
    document.addEventListener('keydown', handleArrowNav)
  } else {
    linkCopied.value = false
  }
}, { immediate: true })

onUnmounted(() => {
  document.removeEventListener('keydown', handleArrowNav)
})
</script>

<style scoped>
.detail-nav-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin-bottom: 6px;
}

.nav-card-btn {
  padding: 5px 14px;
  background: rgba(0, 255, 65, 0.1);
  border: 1px solid rgba(0, 255, 65, 0.45);
  border-radius: 4px;
  color: var(--matrix-green);
  font-family: 'Courier New', monospace;
  font-size: 0.82rem;
  font-weight: bold;
  cursor: pointer;
  transition: background 0.15s;
}

.nav-card-btn:hover:not(:disabled) {
  background: rgba(0, 255, 65, 0.28);
}

.nav-card-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.nav-position {
  color: #888;
  font-family: 'Courier New', monospace;
  font-size: 0.8rem;
}

.token-reminder-box {
  max-width: 720px;
  margin: 14px auto 0;
  padding: 8px 14px;
  background: rgba(255, 200, 0, 0.08);
  border: 1px solid rgba(255, 200, 0, 0.35);
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  font-size: 0.8rem;
  color: #ddd;
  line-height: 1.4;
}

.token-reminder-title {
  color: #ffc800;
  font-weight: bold;
  margin-right: 6px;
}

.detail-note-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 16px;
  padding: 10px 16px;
  border-top: 1px solid rgba(0, 255, 65, 0.2);
}

.detail-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.detail-note-preview {
  color: #ccc;
  font-family: 'Courier New', monospace;
  font-size: 0.85rem;
  max-width: 600px;
}

.detail-note-label {
  color: var(--matrix-green);
  font-weight: bold;
  margin-right: 6px;
}

.btn-detail-note {
  background: rgba(0, 255, 65, 0.12);
  color: var(--matrix-green);
  border: 1px solid var(--matrix-green);
  border-radius: 4px;
  padding: 8px 16px;
  font-family: 'Courier New', monospace;
  font-size: 0.85rem;
  cursor: pointer;
  transition: background 0.15s;
}

.btn-detail-note:hover {
  background: rgba(0, 255, 65, 0.28);
}

.btn-detail-secondary {
  background: rgba(255, 255, 255, 0.05);
  color: #ccc;
  border: 1px solid #555;
  border-radius: 4px;
  padding: 8px 14px;
  font-family: 'Courier New', monospace;
  font-size: 0.82rem;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-detail-secondary:hover {
  border-color: var(--matrix-green);
  color: var(--matrix-green);
}
</style>
