<template>
  <div class="gallery">
    <template v-if="loadError">
      <div class="empty-gallery error-gallery">
        SYSTEM ERROR: {{ loadError }}
      </div>
    </template>
    <template v-else-if="isLoading">
      <div class="empty-gallery loading-gallery">
        DECRYPTING MATRIX DATABASE...
      </div>
    </template>
    <template v-else-if="cards.length === 0">
      <div class="empty-gallery">NO CARDS FOUND IN THE MATRIX</div>
    </template>
    <template v-else>
      <template v-for="card in cards" :key="card.id + (card.isBackFace ? '-back' : '')">
        <CardDFC
          v-if="card.hasBackFace"
          :card="card"
          :back-card="getBackFace(card)"
          @click="handleCardClick"
          @edit-note="handleEditNote"
        />
        <CardItem
          v-else
          :card="card"
          @click="handleCardClick"
          @edit-note="handleEditNote"
        />
      </template>
    </template>
  </div>
</template>

<script setup>
import { useCardStore } from '@/stores/cardStore'
import CardItem from './CardItem.vue'
import CardDFC from './CardDFC.vue'

const props = defineProps({
  cards: {
    type: Array,
    required: true
  },
  isLoading: {
    type: Boolean,
    default: false
  },
  loadError: {
    type: String,
    default: null
  }
})

const emit = defineEmits(['card-click', 'edit-note'])
const cardStore = useCardStore()

function getBackFace(card) {
  return cardStore.getBackFace(card)
}

function handleCardClick(card) {
  emit('card-click', card)
}

function handleEditNote(card) {
  emit('edit-note', card)
}
</script>

<style scoped>
.empty-gallery {
  grid-column: 1 / -1;
  text-align: center;
  padding: 50px;
  color: #555;
  font-family: 'Courier New', monospace;
  letter-spacing: 1px;
}

.loading-gallery {
  color: var(--matrix-green);
}

.error-gallery {
  color: #ff6b6b;
}
</style>

