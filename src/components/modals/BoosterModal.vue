<template>
  <BaseModal :show="show" title="BOOSTER PACK UNLOCKED" @close="$emit('close')">
    <div class="booster-toolbar">
      <span class="pack-counter">PACK #{{ packNumber }} &middot; {{ pack.length }} CARDS</span>
      <button type="button" class="open-another-btn" @click="$emit('open-another')">
        &#9635; Open Another Pack
      </button>
    </div>
    <div class="pack-grid">
      <template v-for="(card, idx) in pack" :key="card.pickId || `${card.id}-${idx}`">
        <CardDFC
          v-if="card.hasBackFace"
          :card="card"
          :back-card="getBackFace(card)"
          @click="viewCard(card)"
        />
        <CardItem
          v-else
          :card="card"
          @click="viewCard(card)"
        />
      </template>
    </div>
  </BaseModal>
</template>

<script setup>
import { useCardStore } from '@/stores/cardStore'
import BaseModal from './BaseModal.vue'
import CardItem from '@/components/cards/CardItem.vue'
import CardDFC from '@/components/cards/CardDFC.vue'

defineProps({
  show: {
    type: Boolean,
    default: false
  },
  pack: {
    type: Array,
    required: true
  },
  packNumber: {
    type: Number,
    default: 1
  }
})

const emit = defineEmits(['close', 'view-card', 'open-another'])
const cardStore = useCardStore()

function getBackFace(card) {
  return cardStore.getBackFace(card)
}

function viewCard(card) {
  emit('view-card', card)
}
</script>

<style scoped>
.booster-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 8px 14px;
  margin-bottom: 12px;
  background: rgba(0, 255, 65, 0.06);
  border: 1px solid rgba(0, 255, 65, 0.25);
  border-radius: 4px;
  font-family: 'Courier New', monospace;
}

.pack-counter {
  color: #aaa;
  font-size: 0.85rem;
  letter-spacing: 1px;
}

.open-another-btn {
  padding: 7px 16px;
  background: rgba(0, 255, 65, 0.15);
  border: 1px solid var(--matrix-green);
  border-radius: 4px;
  color: var(--matrix-green);
  font-family: 'Courier New', monospace;
  font-size: 0.85rem;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
}

.open-another-btn:hover {
  background: var(--matrix-green);
  color: #000;
}
</style>
