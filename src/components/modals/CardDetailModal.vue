<template>
  <BaseModal :show="show" title="CARD VIEW" @close="$emit('close')">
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
    <div v-if="card" class="detail-note-bar">
      <div v-if="existingNote" class="detail-note-preview">
        <span class="detail-note-label">NOTE:</span>
        <span class="detail-note-text">{{ existingNote.text }}</span>
      </div>
      <button type="button" class="btn-detail-note" @click="$emit('edit-note', card)">
        {{ existingNote ? 'Edit Note' : 'Add Note' }}
      </button>
    </div>
  </BaseModal>
</template>

<script setup>
import { computed } from 'vue'
import { useCardStore } from '@/stores/cardStore'
import { useCardNotes } from '@/composables/useCardNotes'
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
  }
})

defineEmits(['close', 'edit-note'])

const cardStore = useCardStore()
const { getNote } = useCardNotes()

const backCard = computed(() =>
  props.card?.hasBackFace ? cardStore.getBackFace(props.card) : null
)

const existingNote = computed(() =>
  props.card ? getNote(props.card.id) : null
)
</script>

<style scoped>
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
</style>
