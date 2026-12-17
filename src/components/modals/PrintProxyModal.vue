<template>
  <BaseModal :show="show" title="" @close="$emit('close')" :full-width="true">
    <div class="print-proxy-container">
      <!-- Controls Header -->
      <div class="print-controls no-print">
        <div class="print-mode-toggle">
          <button :class="{ active: displayMode === 'art' }" @click="displayMode = 'art'">
            With Art
          </button>
          <button :class="{ active: displayMode === 'text' }" @click="displayMode = 'text'">
            Text Only
          </button>
          <button
            type="button"
            :class="{ active: includeBasics }"
            title="Include custom Matrix basic lands"
            @click="toggleIncludeBasics"
          >
            {{ includeBasics ? '✓' : '+' }} Basic Lands
          </button>
          <button
            type="button"
            :class="{ active: showCutGuides }"
            title="Show dashed cutting guides around cards"
            @click="showCutGuides = !showCutGuides"
          >
            {{ showCutGuides ? '✓' : '+' }} Cut Guides
          </button>
        </div>
        <div class="print-info">
          <strong>{{ totalCards }}</strong> cards / <strong>{{ pageCount }}</strong> pages
        </div>
        <button class="print-btn" :disabled="totalCards === 0" @click="handlePrint">
          PRINT
        </button>
      </div>

      <!-- Card Selector (Dashboard Mode Only) -->
      <div v-if="mode === 'dashboard'" class="print-card-selector no-print">
        <div class="selector-available">
          <div class="selector-header selector-header-row">
            <span>Available Cards ({{ filteredAvailableCards.length }})</span>
            <div class="selector-tools">
              <button
                v-if="filteredGalleryCards.length > 0"
                type="button"
                class="selector-tool-btn"
                title="Add all currently filtered gallery cards"
                @click="addFilteredGallery"
              >
                + Filtered Gallery ({{ filteredGalleryCards.length }})
              </button>
              <button
                type="button"
                class="selector-tool-btn"
                :class="{ active: showDeckImport }"
                @click="showDeckImport = !showDeckImport"
              >
                Import List
              </button>
              <input
                v-model="searchQuery"
                type="text"
                class="selector-search"
                placeholder="Filter by name or ID..."
                aria-label="Filter available cards"
              />
            </div>
          </div>

          <!-- Inline Decklist Import Drawer -->
          <div v-if="showDeckImport" class="deck-import-box">
            <textarea
              v-model="deckImportText"
              class="deck-import-textarea"
              rows="4"
              placeholder="Paste decklist (e.g.&#10;2 Neo, The One&#10;4 Plains)"
            ></textarea>
            <div class="deck-import-actions">
              <span v-if="importStatus" class="deck-import-status">{{ importStatus }}</span>
              <button type="button" class="selector-tool-btn" @click="applyDeckImport">
                Add to Print Queue
              </button>
            </div>
          </div>

          <div class="selector-grid">
            <div
              v-for="card in filteredAvailableCards"
              :key="card.id"
              class="selector-card"
              role="button"
              tabindex="0"
              @click="addCard(card)"
              @keydown.enter.prevent="addCard(card)"
              @keydown.space.prevent="addCard(card)"
            >
              <span class="selector-card-name">{{ card.name }}</span>
              <span class="selector-card-cost" v-html="formatCost(card.cost)"></span>
            </div>
          </div>
        </div>
        <div class="selector-selected">
          <div class="selector-header selector-header-row">
            <span>Selected ({{ totalCards }})</span>
            <button
              v-if="selectedCards.length > 0"
              type="button"
              class="selector-clear-btn"
              @click="clearSelection"
            >
              Clear All
            </button>
          </div>
          <div v-if="selectedCards.length === 0" class="empty-selection">
            Click cards to add them
          </div>
          <div v-for="item in selectedCards" :key="item.card.id" class="selected-card-row">
            <div class="selected-card-info">
              <span class="selected-card-name">{{ item.card.name }}</span>
            </div>
            <div class="quantity-controls">
              <button @click="decreaseQuantity(item.card.id)">-</button>
              <span class="quantity-value">{{ item.quantity }}</span>
              <button @click="increaseQuantity(item.card.id)">+</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Deck Mode: Show cards from deck -->
      <div v-if="mode === 'deck' && selectedCards.length > 0" class="print-card-selector no-print">
        <div class="selector-selected" style="width: 100%; max-width: 600px; margin: 0 auto;">
          <div class="selector-header">Deck Cards ({{ totalCards }})</div>
          <div v-for="item in selectedCards" :key="item.card.id" class="selected-card-row">
            <div class="selected-card-info">
              <span class="selected-card-name">{{ item.card.name }}</span>
            </div>
            <div class="quantity-controls">
              <button @click="decreaseQuantity(item.card.id)">-</button>
              <span class="quantity-value">{{ item.quantity }}</span>
              <button @click="increaseQuantity(item.card.id)">+</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Print Preview Area (in modal) -->
      <div class="print-preview no-print">
        <PrintProxyGrid
          v-if="expandedCards.length > 0"
          :cards="expandedCards"
          :display-mode="displayMode"
          :show-cut-guides="showCutGuides"
        />
        <div v-else class="empty-selection" style="padding: 60px; text-align: center;">
          <p>No cards selected for printing.</p>
          <p v-if="mode === 'dashboard'">Click cards above to add them to your print list.</p>
        </div>
      </div>
    </div>
  </BaseModal>

  <!-- Teleport print content to body for clean printing -->
  <Teleport to="body">
    <div v-if="show && expandedCards.length > 0" ref="printContainerRef" class="print-only-container">
      <PrintProxyGrid
        :cards="expandedCards"
        :display-mode="displayMode"
        :show-cut-guides="showCutGuides"
      />
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import BaseModal from './BaseModal.vue'
import PrintProxyGrid from '@/components/print/PrintProxyGrid.vue'
import { useCardStore } from '@/stores/cardStore'
import { BASIC_LAND_CARDS } from '@/composables/useDeckBuilder'
import { replaceSymbols } from '@/utils/manaSymbols'

const props = defineProps({
  show: {
    type: Boolean,
    default: false
  },
  mode: {
    type: String,
    default: 'dashboard' // 'dashboard' or 'deck'
  },
  initialCards: {
    type: Array,
    default: () => []
  },
  filteredGalleryCards: {
    type: Array,
    default: () => []
  }
})

defineEmits(['close'])

const cardStore = useCardStore()
const displayMode = ref('art')
const includeBasics = ref(false)
const showCutGuides = ref(false)
const selectedCards = ref([])
const searchQuery = ref('')
const showDeckImport = ref(false)
const deckImportText = ref('')
const importStatus = ref('')
const printContainerRef = ref(null)

const basicLandList = Object.values(BASIC_LAND_CARDS)

// Helper to check if a card is a basic land
function isBasicLand(card) {
  const type = (card.type || card.displayType || '').toLowerCase()
  return type.includes('basic land')
}

// Available cards for dashboard mode
const availableCards = computed(() => {
  const base = cardStore.frontFaceCards.filter(card => !isBasicLand(card))
  return includeBasics.value ? [...base, ...basicLandList] : base
})

const filteredAvailableCards = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return availableCards.value
  return availableCards.value.filter(card =>
    card.name.toLowerCase().includes(q) || card.id.toLowerCase().includes(q)
  )
})

function populateFromDeckCards(cards) {
  const grouped = new Map()
  cards
    .filter(card => includeBasics.value || !isBasicLand(card))
    .forEach(card => {
      if (!grouped.has(card.name)) {
        grouped.set(card.name, { card, quantity: 0 })
      }
      grouped.get(card.name).quantity++
    })
  selectedCards.value = Array.from(grouped.values())
}

function toggleIncludeBasics() {
  includeBasics.value = !includeBasics.value
  if (props.mode === 'deck' && props.initialCards.length > 0) {
    populateFromDeckCards(props.initialCards)
  }
}

// Initialize selected cards when modal opens or initialCards changes
watch(
  () => [props.show, props.initialCards],
  ([show, cards]) => {
    if (show && props.mode === 'deck' && cards.length > 0) {
      populateFromDeckCards(cards)
    } else if (show && props.mode === 'dashboard') {
      selectedCards.value = []
    }
  },
  { immediate: true }
)

// Reset when modal closes
watch(
  () => props.show,
  (show) => {
    if (!show) {
      displayMode.value = 'art'
      searchQuery.value = ''
      showDeckImport.value = false
      deckImportText.value = ''
      importStatus.value = ''
    }
  }
)

// Expand selected cards into individual card entries (including DFC back faces)
const expandedCards = computed(() => {
  const expanded = []
  selectedCards.value.forEach(({ card, quantity }) => {
    for (let i = 0; i < quantity; i++) {
      // Add front face
      expanded.push({ ...card })
      // Add back face if it's a DFC
      if (card.hasBackFace) {
        const backFace = cardStore.getBackFace(card)
        if (backFace) {
          expanded.push({ ...backFace })
        }
      }
    }
  })
  return expanded
})

const totalCards = computed(() => expandedCards.value.length)
const pageCount = computed(() => Math.ceil(totalCards.value / 9))

// Dashboard mode: add card to selection
function addCard(card, qty = 1) {
  const existing = selectedCards.value.find(item => item.card.id === card.id)
  if (existing) {
    existing.quantity += qty
  } else {
    selectedCards.value.push({ card, quantity: qty })
  }
}

function addFilteredGallery() {
  for (const card of props.filteredGalleryCards) {
    if (!card.isBackFace) {
      addCard(card, 1)
    }
  }
}

function applyDeckImport() {
  const lines = deckImportText.value.split('\n').map(l => l.trim()).filter(Boolean)
  if (lines.length === 0) return

  const lookup = new Map()
  for (const c of [...cardStore.frontFaceCards, ...basicLandList]) {
    lookup.set(c.name.toLowerCase(), c)
    lookup.set(c.id.toLowerCase(), c)
  }

  let matched = 0
  let missing = 0
  for (const line of lines) {
    if (line.startsWith('//') || line.startsWith('#')) continue
    const match = line.match(/^(\d+)\s*x?\s+(.+)$/i)
    const qty = match ? parseInt(match[1], 10) : 1
    const rawName = (match ? match[2] : line).trim().toLowerCase()
    const card = lookup.get(rawName)
    if (card) {
      addCard(card, Math.max(1, qty))
      matched += qty
    } else {
      missing++
    }
  }

  importStatus.value = missing > 0
    ? `Added ${matched} cards (${missing} unrecognized line${missing > 1 ? 's' : ''})`
    : `Added ${matched} cards`
}

function increaseQuantity(cardId) {
  const item = selectedCards.value.find(i => i.card.id === cardId)
  if (item) {
    item.quantity++
  }
}

function decreaseQuantity(cardId) {
  const index = selectedCards.value.findIndex(i => i.card.id === cardId)
  if (index !== -1) {
    if (selectedCards.value[index].quantity > 1) {
      selectedCards.value[index].quantity--
    } else {
      selectedCards.value.splice(index, 1)
    }
  }
}

function clearSelection() {
  selectedCards.value = []
}

function formatCost(cost) {
  return replaceSymbols(cost || '')
}

function handlePrint() {
  window.print()
}
</script>

<style scoped>
.selector-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.selector-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.selector-tool-btn {
  padding: 4px 10px;
  background: rgba(0, 255, 65, 0.1);
  border: 1px solid rgba(0, 255, 65, 0.4);
  color: var(--matrix-green);
  border-radius: 3px;
  font-family: 'Courier New', monospace;
  font-size: 0.74rem;
  cursor: pointer;
  transition: all 0.15s;
}

.selector-tool-btn:hover,
.selector-tool-btn.active {
  background: rgba(0, 255, 65, 0.25);
  border-color: var(--matrix-green);
}

.deck-import-box {
  margin-bottom: 10px;
  padding: 8px;
  background: rgba(0, 0, 0, 0.55);
  border: 1px solid rgba(0, 255, 65, 0.3);
  border-radius: 4px;
}

.deck-import-textarea {
  width: 100%;
  box-sizing: border-box;
  background: #0a0a0a;
  border: 1px solid #444;
  color: #fff;
  font-family: 'Courier New', monospace;
  font-size: 0.8rem;
  padding: 6px 8px;
  border-radius: 3px;
  resize: vertical;
}

.deck-import-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 6px;
  gap: 8px;
}

.deck-import-status {
  color: var(--matrix-green);
  font-family: 'Courier New', monospace;
  font-size: 0.75rem;
}

.selector-search {
  background: rgba(0, 0, 0, 0.7);
  border: 1px solid rgba(0, 255, 65, 0.35);
  border-radius: 3px;
  color: #fff;
  padding: 4px 8px;
  font-family: 'Courier New', monospace;
  font-size: 0.8rem;
  width: 190px;
}

.selector-search:focus {
  outline: none;
  border-color: var(--matrix-green);
}

.selector-clear-btn {
  background: rgba(255, 107, 107, 0.12);
  border: 1px solid #ff6b6b;
  color: #ff6b6b;
  border-radius: 3px;
  padding: 2px 8px;
  font-family: 'Courier New', monospace;
  font-size: 0.75rem;
  cursor: pointer;
}

.selector-clear-btn:hover {
  background: rgba(255, 107, 107, 0.3);
}
</style>
