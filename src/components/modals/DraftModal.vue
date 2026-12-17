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
            <div class="draft-header-bar">
              <h2 class="modal-title">
                DRAFT: PACK {{ round }} / PICK {{ pick }}
              </h2>
              <div class="draft-header-meta">
                <span class="pass-badge">
                  {{ passDirection === 'right' ? 'PASSING RIGHT →' : '← PASSING LEFT' }}
                </span>
                <button
                  type="button"
                  class="undo-pick-btn"
                  :disabled="!canUndo"
                  title="Undo last pick"
                  @click="$emit('undo')"
                >
                  ↩ Undo Pick
                </button>
              </div>
            </div>
            <div class="pack-grid">
              <div
                v-for="card in currentPack"
                :key="card.pickId || card.id"
                class="draft-card-slot"
              >
                <button
                  type="button"
                  class="inspect-card-btn"
                  title="Inspect card without picking"
                  :aria-label="'Inspect ' + card.name"
                  @click.stop="viewCard(card)"
                >
                  🔍
                </button>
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
              </div>
            </div>
          </template>

          <!-- Draft complete - reviewing pool -->
          <template v-else-if="isReviewingPool">
            <div class="deck-builder-top-bar">
              <h2 class="modal-title">
                DECK BUILDER
              </h2>
              <button
                v-if="botRecap && botRecap.length > 0"
                type="button"
                class="bot-recap-toggle"
                :class="{ active: showBotRecap }"
                @click="showBotRecap = !showBotRecap"
              >
                {{ showBotRecap ? 'Hide' : 'Show' }} Bot Seats ({{ botRecap.length }})
              </button>
            </div>
            <div v-if="showBotRecap && botRecap && botRecap.length > 0" class="bot-recap-bar">
              <div v-for="bot in botRecap" :key="bot.seat" class="bot-seat-pill">
                <span class="bot-seat-label">Seat {{ bot.seat }}:</span>
                <span class="bot-seat-colors">
                  <i v-for="c in bot.colors" :key="c" :class="'ms ms-' + c.toLowerCase() + ' ms-cost'"></i>
                  <span v-if="bot.colors.length === 0" class="bot-none">—</span>
                </span>
                <span v-if="bot.rares.length > 0" class="bot-rares" :title="bot.rares.join(', ')">
                  ({{ bot.rares.length }} R/M)
                </span>
              </div>
            </div>
            <div class="deck-builder-container">
              <DeckBuilder
                :key="deckBuilderKey"
                :initial-pool="sortedPool"
                :initial-deck="initialDeck"
                :initial-basic-lands="initialBasicLands"
                ref="deckBuilderRef"
                @state-change="onDeckStateChange"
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
  passDirection: {
    type: String,
    default: 'left'
  },
  canUndo: {
    type: Boolean,
    default: false
  },
  botRecap: {
    type: Array,
    default: () => []
  },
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
  },
  suppressEscape: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['close', 'pick', 'undo', 'download', 'view-card', 'state-change'])

const cardStore = useCardStore()
const hoverCard = ref(null)
const deckBuilderRef = ref(null)
const showBotRecap = ref(false)

const deckBuilderKey = computed(() => {
  const poolIds = (props.sortedPool || []).map(c => c.pickId || c.id).join(',')
  const deckIds = (props.initialDeck || []).map(c => c.pickId || c.id).join(',')
  return `${poolIds}-${deckIds}`
})

const handleKeydown = (e) => {
  if (e.key === 'Escape' && !showPlaytest.value && !showPrintProxies.value && !props.suppressEscape) {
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

function onDeckStateChange(state) {
  emit('state-change', state)
}
</script>

<style scoped>
.draft-header-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 6px;
  padding-right: 40px;
}

.draft-header-bar .modal-title {
  margin: 0;
}

.draft-header-meta {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pass-badge {
  padding: 4px 10px;
  background: rgba(0, 255, 65, 0.12);
  border: 1px solid rgba(0, 255, 65, 0.4);
  border-radius: 4px;
  color: var(--matrix-green);
  font-family: 'Courier New', monospace;
  font-size: 0.78rem;
  font-weight: bold;
  letter-spacing: 1px;
}

.undo-pick-btn {
  padding: 4px 12px;
  background: rgba(255, 200, 0, 0.12);
  border: 1px solid #ffc800;
  border-radius: 4px;
  color: #ffc800;
  font-family: 'Courier New', monospace;
  font-size: 0.78rem;
  font-weight: bold;
  cursor: pointer;
  transition: background 0.15s;
}

.undo-pick-btn:hover:not(:disabled) {
  background: rgba(255, 200, 0, 0.28);
}

.undo-pick-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.draft-card-slot {
  position: relative;
}

.inspect-card-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 15;
  width: 28px;
  height: 28px;
  border-radius: 4px;
  border: 1px solid rgba(0, 255, 65, 0.6);
  background: rgba(0, 0, 0, 0.85);
  color: var(--matrix-green);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85rem;
  opacity: 0.75;
  transition: opacity 0.15s, background 0.15s;
}

.draft-card-slot:hover .inspect-card-btn,
.inspect-card-btn:focus {
  opacity: 1;
}

.inspect-card-btn:hover {
  background: var(--matrix-green);
  color: #000;
}

.deck-builder-top-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding-right: 44px;
}

.deck-builder-top-bar .modal-title {
  margin: 2px 0;
}

.bot-recap-toggle {
  padding: 3px 10px;
  background: rgba(0, 255, 65, 0.08);
  border: 1px solid rgba(0, 255, 65, 0.4);
  border-radius: 4px;
  color: var(--matrix-green);
  font-family: 'Courier New', monospace;
  font-size: 0.75rem;
  cursor: pointer;
}

.bot-recap-toggle.active,
.bot-recap-toggle:hover {
  background: rgba(0, 255, 65, 0.22);
}

.bot-recap-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding: 6px 10px;
  margin-bottom: 4px;
  background: rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(0, 255, 65, 0.2);
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  font-size: 0.78rem;
}

.bot-seat-pill {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 4px;
}

.bot-seat-label {
  color: #aaa;
}

.bot-seat-colors {
  display: flex;
  gap: 2px;
}

.bot-rares {
  color: #c3ae66;
  font-size: 0.72rem;
}
</style>

