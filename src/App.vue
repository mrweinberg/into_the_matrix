<template>
  <div class="app">
    <h1>{{ setInfo.title }}</h1>

    <Dashboard
      :visible-count="filteredCards.length"
      :mechanics="setInfo.mechanics"
      :stats="setInfo.stats"
      v-model:search-text="searchText"
      v-model:active-rarities="activeRarities"
      v-model:type-text="typeText"
      v-model:active-colors="activeColors"
      v-model:active-m-vs="activeMVs"
      @toggle-color="toggleColor"
      @toggle-rarity="toggleRarity"
      @toggle-mv="toggleMV"
      @reset-filters="resetFilters"
      @open-booster="openBooster"
      @start-draft="startDraft"
      @generate-sealed="generateSealed"
      @open-notes="showNotes = true"
      @open-stats="showStats = true"
      @resume-pool="resumePool"
      @open-print-proxies="openPrintProxiesFromDashboard"
      @open-archetypes="showArchetypes = true"
      @open-notes-manager="showNotesManager = true"
      @open-changelog="showChangelog = true"
    />

    <div class="filter-status">
      <span>SHOWING <strong>{{ filteredCards.length }}</strong> / {{ totalCards }} DATA ENTRIES</span>
      <div class="sort-controls">
        <SortSelect v-model="sortBy" />
        <button class="btn-sort-dir" @click="toggleSortDirection" :title="'Sort ' + (sortDirection === 'asc' ? 'Descending' : 'Ascending')">
          <i :class="sortDirection === 'asc' ? 'ms ms-planeswalker' : 'ms ms-planeswalker ms-b'"></i>
          {{ sortDirection === 'asc' ? 'ASC' : 'DESC' }}
        </button>
      </div>
    </div>

    <CardGallery
      :cards="sortedFilteredCards"
      @card-click="openCardDetail"
      @edit-note="openCardNote"
    />

    <!-- Booster Pack Modal -->
    <BoosterModal
      :show="booster.isOpen.value"
      :pack="booster.currentPack.value"
      @close="booster.closePack()"
      @view-card="openCardDetailFromPack"
    />

    <!-- Card Detail Modal -->
    <CardDetailModal
      :show="showCardDetail"
      :card="selectedCard"
      @close="closeCardDetail"
    />

    <!-- Design Notes Modal -->
    <NotesModal
      :show="showNotes"
      :notes="designNotes"
      @close="showNotes = false"
    />

    <!-- Draft Modal -->
    <DraftModal
      :show="draft.isOpen.value"
      :active="draft.active.value"
      :is-reviewing-pool="draft.isReviewingPool.value"
      :round="draft.round.value"
      :pick="draft.pick.value"
      :current-pack="draft.currentPack.value"
      :pool="draft.pool.value"
      :sorted-pool="draft.sortedPool.value"
      :initial-deck="draftInitialDeck"
      :initial-basic-lands="draftInitialBasicLands"
      @close="closeDraft"
      @pick="draft.pickCard"
      @download="draft.downloadDeck()"
      @view-card="openCardDetailFromDraft"
    />

    <!-- Sealed Pool Modal -->
    <SealedModal
      :show="showSealedPool"
      :pool="sealedPool"
      :initial-deck="sealedInitialDeck"
      :initial-basic-lands="sealedInitialBasicLands"
      @close="closeSealed"
      @view-card="openCardDetailFromSealed"
      @open-print-proxies="openPrintProxiesFromDeck"
    />

    <!-- Set Stats Modal -->
    <SetStatsModal
      :show="showStats"
      :stats="setInfo.stats"
      @close="showStats = false"
    />

    <!-- Print Proxy Modal -->
    <PrintProxyModal
      :show="showPrintProxy"
      :mode="printProxyMode"
      :initial-cards="printProxyInitialCards"
      @close="showPrintProxy = false"
    />

    <!-- Archetype Analysis Modal -->
    <ArchetypeModal
      :show="showArchetypes"
      @close="showArchetypes = false"
      @view-card="openCardDetailFromArchetype"
    />

    <!-- Card Note Editor Modal -->
    <CardNoteModal
      :show="showCardNote"
      :card="cardNoteTarget"
      @close="showCardNote = false"
    />

    <!-- Notes Manager Modal -->
    <NotesManagerModal
      :show="showNotesManager"
      @close="showNotesManager = false"
      @edit-card="openCardNote"
    />

    <!-- Changelog Modal -->
    <ChangelogModal
      :show="showChangelog"
      @close="showChangelog = false"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useCardStore } from '@/stores/cardStore'

import { useFilters } from '@/composables/useFilters'
import { useBooster } from '@/composables/useBooster'
import { useDraft } from '@/composables/useDraft'
import { useSavedPool } from '@/composables/useSavedPool'
import { generateSealedPool } from '@/utils/boosterLogic'
import { sortCards } from '@/utils/cardUtils'
import SortSelect from '@/components/filters/SortSelect.vue'

import Dashboard from '@/components/layout/Dashboard.vue'
import CardGallery from '@/components/cards/CardGallery.vue'

import BoosterModal from '@/components/modals/BoosterModal.vue'
import CardDetailModal from '@/components/modals/CardDetailModal.vue'
import NotesModal from '@/components/modals/NotesModal.vue'
import DraftModal from '@/components/modals/DraftModal.vue'
import SealedModal from '@/components/modals/SealedModal.vue'
import SetStatsModal from '@/components/modals/SetStatsModal.vue'
import PrintProxyModal from '@/components/modals/PrintProxyModal.vue'
import ArchetypeModal from '@/components/modals/ArchetypeModal.vue'
import CardNoteModal from '@/components/modals/CardNoteModal.vue'
import NotesManagerModal from '@/components/modals/NotesManagerModal.vue'
import ChangelogModal from '@/components/modals/ChangelogModal.vue'

const cardStore = useCardStore()

// Load data on mount
onMounted(async () => {
  await cardStore.loadData()
})

// Computed properties from store
const setInfo = computed(() => cardStore.setInfo)
const designNotes = computed(() => cardStore.designNotes)
const allCards = computed(() => cardStore.cards)
const totalCards = computed(() => cardStore.frontFaceCards.length)
const sortBy = ref('color')
const sortDirection = ref('asc')

function toggleSortDirection() {
  sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc'
}

// Filter before sorting so sort only operates on visible cards
const frontFaceCards = computed(() => cardStore.frontFaceCards)

// Filters
const {
  searchText,
  activeRarities,
  typeText,
  activeColors,
  activeMVs,
  filteredCards,
  toggleColor,
  toggleRarity,
  toggleMV,
  resetFilters
} = useFilters(frontFaceCards, allCards)

const sortedFilteredCards = computed(() =>
  sortCards(filteredCards.value, sortBy.value, sortDirection.value)
)

// Booster pack
const booster = useBooster(allCards)

// Draft
const draft = useDraft(allCards)

// Saved pool for resuming
const { savedPool, savedDeck, savedBasicLands, poolType, savePool } = useSavedPool()

// Card detail modal state
const showCardDetail = ref(false)
const selectedCard = ref(null)
const returnToModal = ref(null) // 'pack' | 'draft' | 'sealed' | 'archetype' | null

// Sealed pool state
const showSealedPool = ref(false)
const sealedPool = ref([])

// Notes modal state
const showNotes = ref(false)

// Stats modal state
const showStats = ref(false)

// Archetypes modal state
const showArchetypes = ref(false)

// Card notes modal state
const showCardNote = ref(false)
const cardNoteTarget = ref(null)
const showNotesManager = ref(false)
const showChangelog = ref(false)

// Print proxy modal state
const showPrintProxy = ref(false)
const printProxyMode = ref('dashboard')
const printProxyInitialCards = ref([])

function openBooster() {
  booster.openPack()
}

function startDraft() {
  draftInitialDeck.value = null
  draftInitialBasicLands.value = null
  draft.startDraft()
}

function generateSealed() {
  sealedPool.value = generateSealedPool(allCards.value)
  // Clear any previous deck state when generating new pool
  sealedInitialDeck.value = null
  sealedInitialBasicLands.value = null
  showSealedPool.value = true
}

// Track initial deck state for sealed and draft restoration
const sealedInitialDeck = ref(null)
const sealedInitialBasicLands = ref(null)
const draftInitialDeck = ref(null)
const draftInitialBasicLands = ref(null)

/**
 * Subtract deck cards from a full pool while preserving duplicate copies.
 * Matches by pickId when present, otherwise subtracts by per-id occurrence count.
 */
function subtractDeckFromPool(fullPool, deck) {
  if (!deck || deck.length === 0) return [...fullPool]

  const deckPickIds = new Set(deck.filter(c => c.pickId).map(c => c.pickId))
  const remainingByIdCount = new Map()
  deck.filter(c => !c.pickId).forEach(c => {
    remainingByIdCount.set(c.id, (remainingByIdCount.get(c.id) || 0) + 1)
  })

  const remaining = []
  for (const card of fullPool) {
    if (card.pickId && deckPickIds.has(card.pickId)) {
      deckPickIds.delete(card.pickId)
      continue
    }
    const countToRemove = remainingByIdCount.get(card.id) || 0
    if (countToRemove > 0) {
      remainingByIdCount.set(card.id, countToRemove - 1)
      continue
    }
    remaining.push(card)
  }
  return remaining
}

function resumePool() {
  if (poolType.value === 'draft') {
    const remainingPool = subtractDeckFromPool(savedPool.value, savedDeck.value)
    draft.pool.value = remainingPool
    draftInitialDeck.value = savedDeck.value ? [...savedDeck.value] : null
    draftInitialBasicLands.value = savedBasicLands.value ? { ...savedBasicLands.value } : null
    draft.isOpen.value = true
    draft.active.value = false
    draft.isReviewingPool.value = true
  } else if (poolType.value === 'sealed') {
    const remainingPool = subtractDeckFromPool(savedPool.value, savedDeck.value)
    sealedPool.value = remainingPool
    sealedInitialDeck.value = savedDeck.value ? [...savedDeck.value] : null
    sealedInitialBasicLands.value = savedBasicLands.value ? { ...savedBasicLands.value } : null
    showSealedPool.value = true
  }
}

function closeDraft(deckState) {
  // Combine remaining pool + deck cards so savedPool always holds the complete pool
  const fullPool = deckState && (deckState.pool || deckState.mainDeck)
    ? [...(deckState.pool || []), ...(deckState.mainDeck || [])]
    : [...draft.pool.value]

  if (fullPool.length > 0) {
    savePool(fullPool, 'draft', deckState)
  }
  draftInitialDeck.value = null
  draftInitialBasicLands.value = null
  draft.closeDraft()
}

function closeSealed() {
  // Saving is now handled automatically by SealedModal on state changes
  // Clear initial deck state
  sealedInitialDeck.value = null
  sealedInitialBasicLands.value = null
  showSealedPool.value = false
}

function openCardDetail(card) {
  selectedCard.value = card
  returnToModal.value = null
  showCardDetail.value = true
}

function openCardDetailFromPack(card) {
  selectedCard.value = card
  returnToModal.value = 'pack'
  showCardDetail.value = true
  booster.closePack()
}

function openCardDetailFromDraft(card) {
  selectedCard.value = card
  returnToModal.value = 'draft'
  showCardDetail.value = true
}

function openCardDetailFromSealed(card) {
  selectedCard.value = card
  returnToModal.value = 'sealed'
  showCardDetail.value = true
  showSealedPool.value = false // Temporarily hide to show modal
}

function openCardDetailFromArchetype(card) {
  selectedCard.value = card
  returnToModal.value = 'archetype'
  showCardDetail.value = true
  showArchetypes.value = false // Temporarily hide to show modal
}

function openCardNote(card) {
  cardNoteTarget.value = card
  showCardNote.value = true
}

function closeCardDetail() {
  showCardDetail.value = false
  selectedCard.value = null

  const target = returnToModal.value
  returnToModal.value = null

  if (target === 'pack') {
    booster.isOpen.value = true
  } else if (target === 'sealed') {
    showSealedPool.value = true
  } else if (target === 'archetype') {
    showArchetypes.value = true
  }
}

function openPrintProxiesFromDashboard() {
  printProxyMode.value = 'dashboard'
  printProxyInitialCards.value = []
  showPrintProxy.value = true
}

function openPrintProxiesFromDeck(cards) {
  printProxyMode.value = 'deck'
  printProxyInitialCards.value = cards
  showPrintProxy.value = true
}
</script>

<style>
.app {
  min-height: 100vh;
}

.filter-status {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 30px;
  background-color: var(--card-bg);
  border-bottom: 1px solid var(--matrix-green);
  border-top: 1px solid var(--matrix-green);
  color: var(--matrix-green);
  font-family: 'Courier New', monospace;
  margin-bottom: 20px;
}

.sort-controls {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-sort-dir {
  background: transparent;
  border: 1px solid var(--matrix-green);
  color: var(--matrix-green);
  padding: 5px 10px;
  cursor: pointer;
  font-family: inherit;
  font-weight: bold;
  display: flex;
  align-items: center;
  gap: 5px;
}

.btn-sort-dir:hover {
  background: var(--matrix-green);
  color: #000;
}

@media (max-width: 600px) {
  .filter-status {
    padding: 10px 12px;
  }

  .sort-controls {
    gap: 8px;
  }

  .btn-sort-dir {
    padding: 4px 8px;
  }
}
</style>
