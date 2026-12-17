<template>
  <div class="app">
    <h1>{{ setInfo.title }}</h1>

    <Dashboard
      :visible-count="filteredCards.length"
      :total-count="totalCards"
      :mechanics="setInfo.mechanics"
      :stats="setInfo.stats"
      v-model:search-text="searchText"
      v-model:active-rarities="activeRarities"
      v-model:type-text="typeText"
      v-model:active-colors="activeColors"
      v-model:active-m-vs="activeMVs"
      v-model:active-mechanics="activeMechanics"
      v-model:only-with-notes="onlyWithNotes"
      @toggle-color="toggleColor"
      @toggle-rarity="toggleRarity"
      @toggle-mv="toggleMV"
      @toggle-mechanic="toggleMechanic"
      @toggle-only-notes="toggleOnlyWithNotes"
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
    >
      <template #results-actions>
        <div class="sort-controls">
          <SortSelect v-model="sortBy" />
          <button
            class="btn-sort-dir"
            type="button"
            @click="toggleSortDirection"
            :aria-label="'Sort ' + (sortDirection === 'asc' ? 'Descending' : 'Ascending')"
            :title="'Sort ' + (sortDirection === 'asc' ? 'Descending' : 'Ascending')"
          >
            <span aria-hidden="true">{{ sortDirection === 'asc' ? '↑' : '↓' }}</span>
            {{ sortDirection === 'asc' ? 'ASC' : 'DESC' }}
          </button>
        </div>
      </template>
    </Dashboard>

    <CardGallery
      :cards="sortedFilteredCards"
      :is-loading="!cardStore.isLoaded"
      :load-error="cardStore.loadError"
      @card-click="openCardDetail"
      @edit-note="openCardNote"
    />

    <!-- Booster Pack Modal -->
    <BoosterModal
      :show="booster.isOpen.value"
      :pack="booster.currentPack.value"
      :pack-number="booster.packCount.value"
      @close="booster.closePack()"
      @view-card="openCardDetailFromPack"
      @open-another="openBooster"
    />

    <!-- Card Detail Modal -->
    <CardDetailModal
      :show="showCardDetail"
      :card="selectedCard"
      :has-prev="hasPrevCard"
      :has-next="hasNextCard"
      :position-label="cardPositionLabel"
      @close="closeCardDetail"
      @edit-note="openCardNote"
      @prev="navigateCard(-1)"
      @next="navigateCard(1)"
      @print-card="openPrintProxyForCard"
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
      :pass-direction="draft.passDirection.value"
      :can-undo="draft.canUndo.value"
      :bot-recap="draft.botRecap.value"
      :suppress-escape="showCardDetail"
      :current-pack="draft.currentPack.value"
      :pool="draft.pool.value"
      :sorted-pool="draft.sortedPool.value"
      :initial-deck="draftInitialDeck"
      :initial-basic-lands="draftInitialBasicLands"
      @close="closeDraft"
      @pick="draft.pickCard"
      @undo="draft.undoLastPick()"
      @download="draft.downloadDeck()"
      @view-card="openCardDetailFromDraft"
      @state-change="onDraftDeckStateChange"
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
      @filter-gallery="applyStatsFilter"
    />

    <!-- Print Proxy Modal -->
    <PrintProxyModal
      :show="showPrintProxy"
      :mode="printProxyMode"
      :initial-cards="printProxyInitialCards"
      :filtered-gallery-cards="sortedFilteredCards"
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
      @view-card="openCardDetailFromChangelog"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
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
const urlHydrated = ref(false)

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
  activeMechanics,
  onlyWithNotes,
  filteredCards,
  toggleColor,
  toggleRarity,
  toggleMV,
  toggleMechanic,
  toggleOnlyWithNotes,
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
const { savedPool, savedDeck, savedBasicLands, poolType, poolMetadata, savePool } = useSavedPool()

// Card detail modal state
const showCardDetail = ref(false)
const selectedCard = ref(null)
const returnToModal = ref(null) // 'pack' | 'draft' | 'sealed' | 'archetype' | 'changelog' | null

// Gallery prev/next navigation when viewing from gallery
const currentGalleryIndex = computed(() => {
  if (!showCardDetail.value || !selectedCard.value || returnToModal.value !== null) return -1
  return sortedFilteredCards.value.findIndex(c => c.id === selectedCard.value.id)
})

const hasPrevCard = computed(() => currentGalleryIndex.value > 0)
const hasNextCard = computed(() =>
  currentGalleryIndex.value >= 0 && currentGalleryIndex.value < sortedFilteredCards.value.length - 1
)
const cardPositionLabel = computed(() => {
  if (currentGalleryIndex.value < 0) return ''
  return `${currentGalleryIndex.value + 1} / ${sortedFilteredCards.value.length}`
})

function navigateCard(delta) {
  const nextIndex = currentGalleryIndex.value + delta
  if (nextIndex >= 0 && nextIndex < sortedFilteredCards.value.length) {
    selectedCard.value = sortedFilteredCards.value[nextIndex]
  }
}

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

// Load data & hydrate filters / deep-linked card from URL query params
onMounted(async () => {
  await cardStore.loadData()
  hydrateFromUrl()
  urlHydrated.value = true
})

function hydrateFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get('q')) searchText.value = params.get('q')
    if (params.get('type')) typeText.value = params.get('type')
    if (params.get('colors')) activeColors.value = params.get('colors').split(',').filter(Boolean)
    if (params.get('rarities')) activeRarities.value = params.get('rarities').split(',').filter(Boolean)
    if (params.get('mv')) activeMVs.value = params.get('mv').split(',').filter(Boolean)
    if (params.get('mech')) activeMechanics.value = params.get('mech').split(',').filter(Boolean)
    if (params.get('notes') === '1') onlyWithNotes.value = true
    if (params.get('sort')) sortBy.value = params.get('sort')
    if (params.get('dir') === 'desc') sortDirection.value = 'desc'

    const cardId = params.get('card')
    if (cardId) {
      const target = cardStore.getCardById(cardId)
      if (target) {
        selectedCard.value = target
        returnToModal.value = null
        showCardDetail.value = true
      }
    }
  } catch {
    // Ignore malformed query strings
  }
}

watch(
  [searchText, typeText, activeColors, activeRarities, activeMVs, activeMechanics, onlyWithNotes, sortBy, sortDirection, showCardDetail, selectedCard],
  () => {
    if (!urlHydrated.value) return
    try {
      const params = new URLSearchParams()
      if (searchText.value) params.set('q', searchText.value)
      if (typeText.value) params.set('type', typeText.value)
      if (activeColors.value.length > 0) params.set('colors', activeColors.value.join(','))
      if (activeRarities.value.length > 0) params.set('rarities', activeRarities.value.join(','))
      if (activeMVs.value.length > 0) params.set('mv', activeMVs.value.join(','))
      if (activeMechanics.value.length > 0) params.set('mech', activeMechanics.value.join(','))
      if (onlyWithNotes.value) params.set('notes', '1')
      if (sortBy.value !== 'color') params.set('sort', sortBy.value)
      if (sortDirection.value !== 'asc') params.set('dir', sortDirection.value)
      if (showCardDetail.value && selectedCard.value) params.set('card', selectedCard.value.id)

      const qs = params.toString()
      const newUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
      window.history.replaceState({}, '', newUrl)
    } catch {
      // Ignore history API restrictions
    }
  },
  { deep: true }
)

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
    if (poolMetadata.value?.inProgress) {
      draftInitialDeck.value = null
      draftInitialBasicLands.value = null
      draft.restoreDraftState(savedPool.value, poolMetadata.value)
      return
    }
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

function onDraftDeckStateChange(state) {
  if (!state) return
  const fullPool = [...(state.pool || []), ...(state.mainDeck || [])]
  if (fullPool.length > 0) {
    savePool(fullPool, 'draft', {
      mainDeck: state.mainDeck || [],
      basicLands: state.basicLands || {}
    })
  }
}

function closeDraft(deckState) {
  if (draft.active.value) {
    const draftMeta = draft.serializeDraftState()
    if (draftMeta) {
      savePool([...draft.pool.value], 'draft', null, draftMeta)
    }
  } else {
    // Combine remaining pool + deck cards so savedPool always holds the complete pool
    const fullPool = deckState && (deckState.pool || deckState.mainDeck)
      ? [...(deckState.pool || []), ...(deckState.mainDeck || [])]
      : [...draft.pool.value]

    if (fullPool.length > 0) {
      savePool(fullPool, 'draft', deckState, null)
    }
  }
  draftInitialDeck.value = null
  draftInitialBasicLands.value = null
  draft.closeDraft()
}

function closeSealed() {
  // Saving is now handled automatically by SealedModal on state changes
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
  showSealedPool.value = false
}

function openCardDetailFromArchetype(card) {
  selectedCard.value = card
  returnToModal.value = 'archetype'
  showCardDetail.value = true
  showArchetypes.value = false
}

function openCardDetailFromChangelog(card) {
  selectedCard.value = card
  returnToModal.value = 'changelog'
  showCardDetail.value = true
  showChangelog.value = false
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
  } else if (target === 'changelog') {
    showChangelog.value = true
  }
}

function applyStatsFilter(filter) {
  resetFilters()
  if (filter.rarity) activeRarities.value = [filter.rarity]
  if (filter.type) typeText.value = filter.type
  if (filter.color) activeColors.value = [filter.color]
  if (filter.search) searchText.value = filter.search
  showStats.value = false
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

function openPrintProxyForCard(card) {
  if (!card) return
  showCardDetail.value = false
  printProxyMode.value = 'deck'
  printProxyInitialCards.value = [card]
  showPrintProxy.value = true
}
</script>

<style>
.app {
  min-height: 100vh;
}

.sort-controls {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-sort-dir {
  background: transparent;
  border: 1px solid var(--matrix-green);
  border-radius: 4px;
  color: var(--matrix-green);
  padding: 5px 10px;
  cursor: pointer;
  font-family: inherit;
  font-weight: bold;
  font-size: 0.85rem;
  display: flex;
  align-items: center;
  gap: 5px;
}

.btn-sort-dir:hover {
  background: var(--matrix-green);
  color: #000;
}

@media (max-width: 600px) {
  .sort-controls {
    gap: 8px;
  }

  .btn-sort-dir {
    padding: 4px 8px;
  }
}
</style>
