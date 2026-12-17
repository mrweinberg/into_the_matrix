<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="show"
        class="modal-overlay"
        :class="{ 'draft-mode': !isReviewingPool, 'full-width-mode': isReviewingPool }"
        role="dialog"
        aria-modal="true"
        aria-label="Draft"
        @click.self="handleClose"
      >
        <div class="modal-content" :class="{ 'full-width-content': isReviewingPool }">
          <button class="close-modal" aria-label="Close modal" @click="handleClose">&times;</button>

          <!-- Draft in progress -->
          <template v-if="active">
            <h2 class="modal-title">
              DRAFT: PACK {{ round }} / PICK {{ pick }}
            </h2>
            <div class="pack-grid">
              <template v-for="card in currentPack" :key="card.pickId || card.id">
                <CardDFC
                  v-if="card.hasBackFace"
                  :card="card"
                  :back-card="getBackFace(card)"
                  @click="pickCard(card.pickId || card.id)"
                />
                <CardItem
                  v-else
                  :card="card"
                  @click="pickCard(card.pickId || card.id)"
                />
              </template>
            </div>
          </template>

          <!-- Draft complete - reviewing pool -->
          <template v-else-if="isReviewingPool">
            <h2 class="modal-title">
              DECK BUILDER
            </h2>
            <div class="deck-builder-container">
              <DeckBuilder
                :key="deckBuilderKey"
                :initial-pool="sortedPool"
                :initial-deck="initialDeck"
                :initial-basic-lands="initialBasicLands"
                ref="deckBuilderRef"
                @open-print-proxies="onOpenPrintProxies"
                @open-playtest="onOpenPlaytest"
              />
            </div>
          </template>
        </div>

        <!-- Sidebar shown during draft -->
        <DraftSidebar
          v-if="active"
          :pool="pool"
          @hover="hoverCard = $event"
          @hover-end="hoverCard = null"
        />

        <!-- Hover preview -->
        <HoverPreview v-if="active" :card="hoverCard" />
      </div>
    </Transition>
  </Teleport>

  <PlaytestModal
    :show="showPlaytest"
    :deck="playtestData.deck"
    :basic-lands="playtestData.basicLands"
    :basic-land-cards="playtestData.basicLandCards"
    @close="showPlaytest = false"
  />

  <PrintProxyModal
    :show="showPrintProxies"
    mode="deck"
    :initial-cards="printProxyCards"
    @close="showPrintProxies = false"
  />
</template>

<script setup>
import { ref, reactive, computed, watch, onUnmounted } from 'vue'
import { useCardStore } from '@/stores/cardStore'
import CardItem from '@/components/cards/CardItem.vue'
import CardDFC from '@/components/cards/CardDFC.vue'
import DraftSidebar from './DraftSidebar.vue'
import HoverPreview from './HoverPreview.vue'
import DeckBuilder from '@/components/deck/DeckBuilder.vue'
import PlaytestModal from './PlaytestModal.vue'
import PrintProxyModal from './PrintProxyModal.vue'

const props = defineProps({
  show: Boolean,
  active: Boolean,
  isReviewingPool: Boolean,
  round: Number,
  pick: Number,
  currentPack: Array,
  pool: Array,
  sortedPool: Array,
  initialDeck: {
    type: Array,
    default: null
  },
  initialBasicLands: {
    type: Object,
    default: null
  }
})

const emit = defineEmits(['close', 'pick', 'download', 'view-card'])

const cardStore = useCardStore()
const hoverCard = ref(null)
const deckBuilderRef = ref(null)

const deckBuilderKey = computed(() => {
  const poolIds = (props.sortedPool || []).map(c => c.pickId || c.id).join(',')
  const deckIds = (props.initialDeck || []).map(c => c.pickId || c.id).join(',')
  return `${poolIds}-${deckIds}`
})

const handleKeydown = (e) => {
  if (e.key === 'Escape' && !showPlaytest.value && !showPrintProxies.value) {
    handleClose()
  }
}

watch(() => props.show, (isVisible) => {
  document.removeEventListener('keydown', handleKeydown)
  if (isVisible) {
    document.addEventListener('keydown', handleKeydown)
    document.body.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = ''
  }
}, { immediate: true })

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
  document.body.style.overflow = ''
})

// Playtest modal state
const showPlaytest = ref(false)
const playtestData = reactive({
  deck: [],
  basicLands: {},
  basicLandCards: {}
})

// Print proxy modal state
const showPrintProxies = ref(false)
const printProxyCards = ref([])

function getBackFace(card) {
  return cardStore.getBackFace(card)
}

function pickCard(cardId) {
  emit('pick', cardId)
}

function handleClose() {
  // Include deck state if we're in the deck builder phase
  if (deckBuilderRef.value) {
    emit('close', {
      pool: deckBuilderRef.value.pool || [],
      mainDeck: deckBuilderRef.value.mainDeck || [],
      basicLands: deckBuilderRef.value.basicLands || {},
      basicLandCards: deckBuilderRef.value.basicLandCards || {}
    })
  } else {
    emit('close', null)
  }
}

function downloadDeck() {
  if (deckBuilderRef.value) {
    deckBuilderRef.value.exportDeck()
  } else {
    emit('download')
  }
}

function viewCard(card) {
  emit('view-card', card)
}

function onOpenPlaytest(data) {
  playtestData.deck = data.mainDeck || []
  playtestData.basicLands = data.basicLands || {}
  playtestData.basicLandCards = data.basicLandCards || {}
  showPlaytest.value = true
}

function onOpenPrintProxies(cards) {
  printProxyCards.value = cards || []
  showPrintProxies.value = true
}
</script>

