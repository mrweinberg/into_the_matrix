<template>
  <BaseModal :show="show" title="PLAYTEST" @close="handleClose" size="large">
    <div class="playtest-container" @click="hideContextMenu">
      <!-- Status & Resource Bar -->
      <div class="playtest-status">
        <div class="status-item">
          <span class="status-label">Turn:</span>
          <span class="status-value turn-value">{{ turn }}</span>
        </div>
        <div class="status-item counter-item">
          <span class="status-label">Life:</span>
          <button type="button" class="counter-btn" aria-label="Decrease life" @click="adjustLife(-1)">-</button>
          <span class="status-value life-value">{{ life }}</span>
          <button type="button" class="counter-btn" aria-label="Increase life" @click="adjustLife(1)">+</button>
        </div>
        <div class="status-item counter-item">
          <span class="status-label"><i class="ms ms-e" aria-hidden="true"></i> Energy:</span>
          <button type="button" class="counter-btn" aria-label="Decrease energy" :disabled="energy <= 0" @click="adjustEnergy(-1)">-</button>
          <span class="status-value energy-value">{{ energy }}</span>
          <button type="button" class="counter-btn" aria-label="Increase energy" @click="adjustEnergy(1)">+</button>
        </div>
        <div class="status-divider"></div>
        <div class="status-item">
          <span class="status-label">Lib:</span>
          <span class="status-value">{{ librarySize }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">Hand:</span>
          <span class="status-value">{{ handSize }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">Board:</span>
          <span class="status-value battlefield-count">{{ battlefieldSize }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">GY:</span>
          <span class="status-value graveyard-count">{{ graveyardSize }}</span>
        </div>
        <div class="status-item">
          <span class="status-label">Exile:</span>
          <span class="status-value exile-count">{{ exileSize }}</span>
        </div>
        <div class="status-item" v-if="mulliganCount > 0">
          <span class="status-label">Mull:</span>
          <span class="status-value mulligan-count">{{ mulliganCount }}</span>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="playtest-actions">
        <template v-if="!hasKept">
          <button
            type="button"
            class="action-btn mulligan-btn"
            @click="handleMulligan"
            :disabled="mulliganCount >= 6"
            :title="mulliganCount >= 6 ? 'Cannot mulligan further' : `Draw ${7 - mulliganCount - 1} cards`"
          >
            Mulligan to {{ 7 - mulliganCount - 1 }}
          </button>
          <button type="button" class="action-btn keep-btn" @click="handleKeep">
            Keep Hand
          </button>
        </template>
        <template v-else-if="!needsToBottom">
          <button
            type="button"
            class="action-btn next-turn-btn"
            @click="nextTurn"
            title="Increment turn, untap all permanents, and draw a card"
          >
            ⏭ Next Turn
          </button>
          <button
            type="button"
            class="action-btn draw-btn"
            @click="handleDraw"
            :disabled="librarySize === 0"
          >
            Draw
          </button>
          <button
            type="button"
            class="action-btn util-btn"
            @click="untapAll"
            :disabled="battlefieldSize === 0"
          >
            ↺ Untap All
          </button>
          <button
            type="button"
            class="action-btn util-btn"
            @click="mill(1)"
            :disabled="librarySize === 0"
          >
            Mill 1
          </button>
          <button
            type="button"
            class="action-btn util-btn"
            @click="startScry(1)"
            :disabled="librarySize === 0"
          >
            Scry / Peek
          </button>
          <button
            type="button"
            class="action-btn util-btn"
            @click="shuffleLibrary"
            :disabled="librarySize <= 1"
          >
            Shuffle
          </button>
          <div class="token-menu-wrapper" @click.stop>
            <button
              type="button"
              class="action-btn token-btn"
              @click="showTokenMenu = !showTokenMenu"
            >
              + Token ▾
            </button>
            <div v-if="showTokenMenu" class="token-dropdown">
              <button
                v-for="preset in tokenPresets"
                :key="preset.key"
                type="button"
                class="menu-item"
                @click="handleCreateToken(preset.key)"
              >
                + {{ preset.label }}
              </button>
            </div>
          </div>
        </template>
        <button type="button" class="action-btn reset-btn" @click="handleReset">
          New Game
        </button>
      </div>

      <!-- Bottom Cards Mode (London Mulligan) -->
      <div v-if="needsToBottom" class="bottom-mode">
        <p class="bottom-instruction">
          Select {{ cardsToBottomRemaining }} card{{ cardsToBottomRemaining > 1 ? 's' : '' }} to put on bottom of library
        </p>
      </div>

      <!-- Scry / Peek Overlay Bar -->
      <div v-if="scryCards.length > 0" class="scry-panel">
        <div class="scry-header">
          <span>TOP OF LIBRARY ({{ scryCards.length }})</span>
          <button
            type="button"
            class="scry-more-btn"
            :disabled="librarySize === 0"
            @click="startScry(1)"
          >
            + Peek 1 More
          </button>
        </div>
        <div class="scry-cards">
          <div v-for="(card, idx) in scryCards" :key="card.playtestId" class="scry-card-item">
            <div class="zone-card">
              <CardItem :card="card" :clickable="false" />
            </div>
            <div class="scry-actions">
              <button type="button" class="scry-btn top" @click="resolveScryCard(idx, 'top')">Top</button>
              <button type="button" class="scry-btn bottom" @click="resolveScryCard(idx, 'bottom')">Bottom</button>
              <button type="button" class="scry-btn gy" @click="resolveScryCard(idx, 'graveyard')">Mill</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Main Play Area -->
      <div class="play-area">
        <!-- Battlefield Zone -->
        <div class="zone battlefield-zone">
          <div class="zone-header battlefield-header">
            <span>Battlefield ({{ battlefieldSize }})</span>
            <span class="zone-hint">Click permanent to tap/untap &middot; Right-click or ⋮ for actions</span>
          </div>
          <div v-if="battlefield.length === 0" class="empty-zone">
            Play cards from your hand or create tokens above
          </div>
          <div v-else class="battlefield-rows">
            <!-- Nonlands Row -->
            <div v-if="nonLandBattlefield.length > 0" class="bf-row">
              <div
                v-for="entry in nonLandBattlefield"
                :key="entry.card.playtestId"
                class="zone-card bf-card"
                :class="{ tapped: entry.card.tapped, 'is-token': entry.card.isToken }"
                @click.stop="toggleTap(entry.index)"
                @contextmenu.prevent.stop="showCardMenu('battlefield', entry.index, $event)"
              >
                <div class="bf-card-badges">
                  <span v-if="entry.card.counters" class="counter-badge">
                    {{ entry.card.counters > 0 ? '+' : '' }}{{ entry.card.counters }}/{{ entry.card.counters > 0 ? '+' : '' }}{{ entry.card.counters }}
                  </span>
                  <button
                    v-if="entry.card.hasBackFace"
                    type="button"
                    class="bf-mini-btn flip-btn"
                    title="Jack-in / Eject (Transform)"
                    @click.stop="toggleTransform(entry.index)"
                  >
                    ⇄
                  </button>
                  <button
                    type="button"
                    class="bf-mini-btn"
                    title="Card actions"
                    @click.stop="showCardMenu('battlefield', entry.index, $event)"
                  >
                    ⋮
                  </button>
                </div>
                <CardItem :card="getDisplayCard(entry.card)" :clickable="false" />
              </div>
            </div>

            <!-- Lands Row -->
            <div v-if="landBattlefield.length > 0" class="bf-row bf-lands-row">
              <div
                v-for="entry in landBattlefield"
                :key="entry.card.playtestId"
                class="zone-card bf-card land-card"
                :class="{ tapped: entry.card.tapped }"
                @click.stop="toggleTap(entry.index)"
                @contextmenu.prevent.stop="showCardMenu('battlefield', entry.index, $event)"
              >
                <div class="bf-card-badges">
                  <button
                    type="button"
                    class="bf-mini-btn"
                    title="Card actions"
                    @click.stop="showCardMenu('battlefield', entry.index, $event)"
                  >
                    ⋮
                  </button>
                </div>
                <CardItem :card="entry.card" :clickable="false" />
              </div>
            </div>
          </div>
        </div>

        <!-- Side Zones: Graveyard & Exile -->
        <div class="side-zones">
          <!-- Graveyard Zone (Collapsible) -->
          <div class="zone graveyard-zone" :class="{ expanded: graveyardExpanded }">
            <h3 class="zone-header graveyard-header" @click="graveyardExpanded = !graveyardExpanded">
              <span class="graveyard-toggle">{{ graveyardExpanded ? '▼' : '►' }}</span>
              Graveyard ({{ graveyardSize }})
            </h3>
            <div v-if="graveyardExpanded" class="zone-cards graveyard-cards">
              <div
                v-for="(card, index) in graveyard"
                :key="card.playtestId"
                class="zone-card graveyard-card"
                @click.stop="showCardMenu('graveyard', index, $event)"
              >
                <CardItem :card="card" :clickable="false" />
              </div>
              <div v-if="graveyard.length === 0" class="empty-zone">
                Empty
              </div>
            </div>
          </div>

          <!-- Exile Zone (Collapsible) -->
          <div class="zone exile-zone" :class="{ expanded: exileExpanded }">
            <h3 class="zone-header graveyard-header" @click="exileExpanded = !exileExpanded">
              <span class="graveyard-toggle">{{ exileExpanded ? '▼' : '►' }}</span>
              Exile ({{ exileSize }})
            </h3>
            <div v-if="exileExpanded" class="zone-cards graveyard-cards">
              <div
                v-for="(card, index) in exile"
                :key="card.playtestId"
                class="zone-card graveyard-card"
                @click.stop="showCardMenu('exile', index, $event)"
              >
                <CardItem :card="card" :clickable="false" />
              </div>
              <div v-if="exile.length === 0" class="empty-zone">
                Empty
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Hand Display -->
      <div class="hand-area">
        <h3 class="hand-header">Hand ({{ handSize }})</h3>
        <div class="hand-cards" :class="{ 'selection-mode': needsToBottom }">
          <div
            v-for="(card, index) in hand"
            :key="card.playtestId"
            class="hand-card"
            :class="{ selectable: needsToBottom || hasKept }"
            @click.stop="handleHandCardClick(index, $event)"
          >
            <CardItem :card="card" :clickable="false" />
            <div v-if="needsToBottom" class="select-overlay">
              <span class="select-hint">Click to bottom</span>
            </div>
          </div>
        </div>
        <div v-if="hand.length === 0" class="empty-hand">
          No cards in hand
        </div>
      </div>

      <!-- Context Menu -->
      <div
        v-if="contextMenu.visible"
        class="context-menu"
        :style="{ top: contextMenu.y + 'px', left: contextMenu.x + 'px' }"
        @click.stop
        @mouseleave="hideContextMenu"
      >
        <template v-if="contextMenu.zone === 'hand'">
          <button type="button" class="menu-item" @click="handlePlayCard">▶ Play to Battlefield</button>
          <button type="button" class="menu-item" @click="handleDiscardCard">✕ Discard</button>
          <button type="button" class="menu-item" @click="handleExileFromHand">✦ Exile</button>
          <button type="button" class="menu-item" @click="handleInspectCard">🔍 Inspect</button>
        </template>
        <template v-else-if="contextMenu.zone === 'battlefield'">
          <button type="button" class="menu-item" @click="handleTapToggle">
            {{ activeBattlefieldCard?.tapped ? '↺ Untap' : '↻ Tap' }}
          </button>
          <button
            v-if="activeBattlefieldCard?.hasBackFace"
            type="button"
            class="menu-item"
            @click="handleTransformCard"
          >
            ⇄ Transform (Jack-in / Eject)
          </button>
          <button type="button" class="menu-item" @click="handleAddCounter(1)">+ Add +1/+1 Counter</button>
          <button type="button" class="menu-item" @click="handleAddCounter(-1)">- Remove Counter</button>
          <button type="button" class="menu-item" @click="handleInspectCard">🔍 Inspect</button>
          <button type="button" class="menu-item" @click="handleBounceCard">↩ Return to Hand</button>
          <button type="button" class="menu-item" @click="handleDestroyCard">☠ Destroy / Sacrifice</button>
          <button type="button" class="menu-item" @click="handleExileFromBattlefield">✦ Exile</button>
        </template>
        <template v-else-if="contextMenu.zone === 'graveyard'">
          <button type="button" class="menu-item" @click="handleReturnFromGraveyard">↑ Return to Hand</button>
          <button type="button" class="menu-item" @click="handleReanimate">▶ Return to Battlefield</button>
          <button type="button" class="menu-item" @click="handleExileFromGraveyard">✦ Exile</button>
          <button type="button" class="menu-item" @click="handleInspectCard">🔍 Inspect</button>
        </template>
        <template v-else-if="contextMenu.zone === 'exile'">
          <button type="button" class="menu-item" @click="handleReturnFromExile('hand')">↑ Return to Hand</button>
          <button type="button" class="menu-item" @click="handleReturnFromExile('battlefield')">▶ Return to Battlefield</button>
          <button type="button" class="menu-item" @click="handleInspectCard">🔍 Inspect</button>
        </template>
      </div>

      <!-- Inspect Card Overlay -->
      <div v-if="inspectedCard" class="inspect-overlay" @click.stop="inspectedCard = null">
        <div class="inspect-card-box" @click.stop>
          <button type="button" class="inspect-close-btn" @click="inspectedCard = null">&times;</button>
          <CardDFC
            v-if="inspectedCard.hasBackFace && getBackFace(inspectedCard)"
            :card="inspectedCard"
            :back-card="getBackFace(inspectedCard)"
            :clickable="false"
          />
          <CardItem v-else :card="inspectedCard" :clickable="false" />
        </div>
      </div>
    </div>
  </BaseModal>
</template>

<script setup>
import { watch, ref, reactive, computed } from 'vue'
import BaseModal from './BaseModal.vue'
import CardItem from '@/components/cards/CardItem.vue'
import CardDFC from '@/components/cards/CardDFC.vue'
import { useCardStore } from '@/stores/cardStore'
import { usePlaytest, MATRIX_TOKEN_PRESETS } from '@/composables/usePlaytest'

const props = defineProps({
  show: {
    type: Boolean,
    default: false
  },
  deck: {
    type: Array,
    default: () => []
  },
  basicLands: {
    type: Object,
    default: () => ({})
  },
  basicLandCards: {
    type: Object,
    default: () => ({})
  }
})

const emit = defineEmits(['close'])
const cardStore = useCardStore()
const tokenPresets = MATRIX_TOKEN_PRESETS

const {
  hand,
  battlefield,
  graveyard,
  exile,
  scryCards,
  turn,
  life,
  energy,
  mulliganCount,
  hasKept,
  cardsToBottomRemaining,
  librarySize,
  handSize,
  battlefieldSize,
  graveyardSize,
  exileSize,
  needsToBottom,
  startPlaytest,
  mulligan,
  keepHand,
  putOnBottom,
  drawStep,
  untapAll,
  nextTurn,
  adjustLife,
  adjustEnergy,
  toggleTap,
  toggleTransform,
  adjustCounters,
  playCard,
  destroyCard,
  exileFromBattlefield,
  discardFromHand,
  exileFromHand,
  bounceToHand,
  returnFromGraveyard,
  returnFromGraveyardToBattlefield,
  exileFromGraveyard,
  returnFromExile,
  mill,
  shuffleLibrary,
  startScry,
  resolveScryCard,
  createToken,
  reset,
  endPlaytest
} = usePlaytest()

const graveyardExpanded = ref(false)
const exileExpanded = ref(false)
const showTokenMenu = ref(false)
const inspectedCard = ref(null)

const contextMenu = reactive({
  visible: false,
  x: 0,
  y: 0,
  zone: '',
  cardIndex: -1
})

function isLandCard(card) {
  return (card?.type || card?.displayType || '').toLowerCase().includes('land')
}

const nonLandBattlefield = computed(() =>
  battlefield.value
    .map((card, index) => ({ card, index }))
    .filter(entry => !isLandCard(entry.card))
)

const landBattlefield = computed(() =>
  battlefield.value
    .map((card, index) => ({ card, index }))
    .filter(entry => isLandCard(entry.card))
)

const activeBattlefieldCard = computed(() =>
  contextMenu.zone === 'battlefield' ? battlefield.value[contextMenu.cardIndex] : null
)

function getBackFace(card) {
  return card?.hasBackFace ? cardStore.getBackFace(card) : null
}

function getDisplayCard(card) {
  if (card.transformed && card.hasBackFace) {
    return cardStore.getBackFace(card) || card
  }
  return card
}

// Start playtest when modal opens with deck or basic lands
watch(() => props.show, (newShow) => {
  if (!newShow) return
  const basicCount = Object.values(props.basicLands || {}).reduce((sum, n) => sum + (n || 0), 0)
  if (props.deck.length > 0 || basicCount > 0) {
    startPlaytest(props.deck, props.basicLands, props.basicLandCards)
  }
}, { immediate: true })

function handleMulligan() {
  mulligan()
}

function handleKeep() {
  keepHand()
}

function handleDraw() {
  drawStep()
}

function handleCreateToken(presetKey) {
  createToken(presetKey)
  showTokenMenu.value = false
}

function handleReset() {
  reset()
  graveyardExpanded.value = false
  exileExpanded.value = false
  showTokenMenu.value = false
  inspectedCard.value = null
}

function handleHandCardClick(index, event) {
  if (needsToBottom.value) {
    putOnBottom(index)
  } else if (hasKept.value) {
    showCardMenu('hand', index, event)
  }
}

function showCardMenu(zone, index, event) {
  event.stopPropagation()
  showTokenMenu.value = false
  contextMenu.visible = true
  contextMenu.x = Math.min(Math.max(event.clientX, 12), window.innerWidth - 220)
  contextMenu.y = Math.min(Math.max(event.clientY, 12), window.innerHeight - 260)
  contextMenu.zone = zone
  contextMenu.cardIndex = index
}

function hideContextMenu() {
  contextMenu.visible = false
  showTokenMenu.value = false
}

function getContextCard() {
  if (contextMenu.zone === 'hand') return hand.value[contextMenu.cardIndex]
  if (contextMenu.zone === 'battlefield') return battlefield.value[contextMenu.cardIndex]
  if (contextMenu.zone === 'graveyard') return graveyard.value[contextMenu.cardIndex]
  if (contextMenu.zone === 'exile') return exile.value[contextMenu.cardIndex]
  return null
}

function handleInspectCard() {
  inspectedCard.value = getContextCard()
  hideContextMenu()
}

function handlePlayCard() {
  playCard(contextMenu.cardIndex)
  hideContextMenu()
}

function handleDiscardCard() {
  discardFromHand(contextMenu.cardIndex)
  hideContextMenu()
}

function handleExileFromHand() {
  exileFromHand(contextMenu.cardIndex)
  hideContextMenu()
}

function handleTapToggle() {
  toggleTap(contextMenu.cardIndex)
  hideContextMenu()
}

function handleTransformCard() {
  toggleTransform(contextMenu.cardIndex)
  hideContextMenu()
}

function handleAddCounter(delta) {
  adjustCounters(contextMenu.cardIndex, delta)
  hideContextMenu()
}

function handleDestroyCard() {
  destroyCard(contextMenu.cardIndex)
  hideContextMenu()
}

function handleExileFromBattlefield() {
  exileFromBattlefield(contextMenu.cardIndex)
  hideContextMenu()
}

function handleBounceCard() {
  bounceToHand(contextMenu.cardIndex)
  hideContextMenu()
}

function handleReturnFromGraveyard() {
  returnFromGraveyard(contextMenu.cardIndex)
  hideContextMenu()
}

function handleReanimate() {
  returnFromGraveyardToBattlefield(contextMenu.cardIndex)
  hideContextMenu()
}

function handleExileFromGraveyard() {
  exileFromGraveyard(contextMenu.cardIndex)
  hideContextMenu()
}

function handleReturnFromExile(dest) {
  returnFromExile(contextMenu.cardIndex, dest)
  hideContextMenu()
}

function handleClose() {
  graveyardExpanded.value = false
  exileExpanded.value = false
  showTokenMenu.value = false
  inspectedCard.value = null
  contextMenu.visible = false
  endPlaytest()
  emit('close')
}
</script>

<style scoped>
.playtest-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 440px;
  position: relative;
}

.playtest-status {
  display: flex;
  gap: 14px;
  justify-content: center;
  align-items: center;
  padding: 8px 12px;
  background: rgba(0, 0, 0, 0.4);
  border: 1px solid rgba(0, 255, 65, 0.2);
  border-radius: 4px;
  flex-wrap: wrap;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-family: 'Courier New', monospace;
}

.status-divider {
  width: 1px;
  height: 20px;
  background: rgba(0, 255, 65, 0.2);
}

.status-label {
  color: #888;
  font-size: 0.82rem;
}

.status-value {
  color: var(--matrix-green);
  font-size: 1.05rem;
  font-weight: bold;
  min-width: 1.4ch;
  text-align: center;
}

.status-value.turn-value { color: #fff; }
.status-value.life-value { color: #4db87a; }
.status-value.energy-value { color: #ffc800; }
.status-value.mulligan-count { color: #ff6b6b; }
.status-value.battlefield-count { color: #0cf; }
.status-value.graveyard-count { color: #a0a0a0; }
.status-value.exile-count { color: #c77dff; }

.counter-btn {
  width: 22px;
  height: 22px;
  padding: 0;
  background: rgba(0, 255, 65, 0.1);
  border: 1px solid rgba(0, 255, 65, 0.45);
  border-radius: 3px;
  color: var(--matrix-green);
  font-weight: bold;
  cursor: pointer;
  line-height: 1;
}

.counter-btn:hover:not(:disabled) {
  background: var(--matrix-green);
  color: #000;
}

.counter-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.playtest-actions {
  display: flex;
  gap: 8px;
  justify-content: center;
  flex-wrap: wrap;
  align-items: center;
}

.action-btn {
  padding: 7px 14px;
  font-family: 'Courier New', monospace;
  font-size: 0.82rem;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.next-turn-btn {
  background: rgba(0, 255, 65, 0.25);
  color: var(--matrix-green);
  border: 1px solid var(--matrix-green);
  font-weight: bold;
}
.next-turn-btn:hover { background: var(--matrix-green); color: #000; }

.mulligan-btn {
  background: rgba(255, 107, 107, 0.2);
  color: #ff6b6b;
  border: 1px solid #ff6b6b;
}
.mulligan-btn:hover:not(:disabled) { background: rgba(255, 107, 107, 0.4); }
.mulligan-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.keep-btn, .draw-btn {
  background: rgba(0, 255, 65, 0.15);
  color: var(--matrix-green);
  border: 1px solid var(--matrix-green);
}
.keep-btn:hover, .draw-btn:hover:not(:disabled) { background: rgba(0, 255, 65, 0.35); }
.draw-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.util-btn {
  background: rgba(0, 200, 255, 0.1);
  color: #7dd3fc;
  border: 1px solid rgba(0, 200, 255, 0.4);
}
.util-btn:hover:not(:disabled) { background: rgba(0, 200, 255, 0.25); }
.util-btn:disabled { opacity: 0.35; cursor: not-allowed; }

.token-menu-wrapper {
  position: relative;
}

.token-btn {
  background: rgba(255, 200, 0, 0.12);
  color: #ffc800;
  border: 1px solid rgba(255, 200, 0, 0.5);
}
.token-btn:hover { background: rgba(255, 200, 0, 0.28); }

.token-dropdown {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 950;
  min-width: 190px;
  background: rgba(18, 18, 18, 0.98);
  border: 1px solid var(--matrix-green);
  border-radius: 4px;
  padding: 4px 0;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.7);
}

.reset-btn {
  background: rgba(100, 100, 100, 0.2);
  color: #aaa;
  border: 1px solid #666;
}
.reset-btn:hover { background: rgba(100, 100, 100, 0.4); color: #fff; border-color: #888; }

.bottom-mode {
  text-align: center;
  padding: 10px;
  background: rgba(255, 200, 0, 0.1);
  border: 1px solid rgba(255, 200, 0, 0.4);
  border-radius: 4px;
}
.bottom-instruction {
  color: #ffc800;
  font-family: 'Courier New', monospace;
  font-size: 0.95rem;
  margin: 0;
}

/* Scry Panel */
.scry-panel {
  padding: 10px;
  background: rgba(0, 200, 255, 0.08);
  border: 1px solid rgba(0, 200, 255, 0.45);
  border-radius: 4px;
}

.scry-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-family: 'Courier New', monospace;
  font-size: 0.82rem;
  color: #7dd3fc;
}

.scry-more-btn {
  padding: 3px 8px;
  background: rgba(0, 200, 255, 0.15);
  border: 1px solid #7dd3fc;
  color: #7dd3fc;
  border-radius: 3px;
  font-family: inherit;
  font-size: 0.75rem;
  cursor: pointer;
}
.scry-more-btn:disabled { opacity: 0.35; cursor: not-allowed; }

.scry-cards {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.scry-card-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.scry-actions {
  display: flex;
  gap: 4px;
}

.scry-btn {
  flex: 1;
  padding: 4px 6px;
  font-family: 'Courier New', monospace;
  font-size: 0.72rem;
  border-radius: 3px;
  cursor: pointer;
  border: 1px solid #555;
  background: rgba(0, 0, 0, 0.5);
  color: #ccc;
}
.scry-btn.top:hover { border-color: var(--matrix-green); color: var(--matrix-green); }
.scry-btn.bottom:hover { border-color: #ffc800; color: #ffc800; }
.scry-btn.gy:hover { border-color: #ff6b6b; color: #ff6b6b; }

/* Play Area with Battlefield and Side Zones */
.play-area {
  display: flex;
  gap: 12px;
  flex: 1;
  min-height: 140px;
}

.zone {
  display: flex;
  flex-direction: column;
  border-radius: 4px;
  overflow: hidden;
}

.battlefield-zone {
  flex: 1;
  background: rgba(0, 200, 255, 0.04);
  border: 1px solid rgba(0, 200, 255, 0.25);
}

.battlefield-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.zone-hint {
  font-size: 0.72rem;
  color: #777;
  font-weight: normal;
}

.battlefield-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 8px;
}

.bf-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: flex-start;
}

.bf-lands-row {
  padding-top: 8px;
  border-top: 1px dashed rgba(0, 255, 65, 0.18);
}

.bf-card {
  position: relative;
  transition: transform 0.2s ease, opacity 0.2s ease, box-shadow 0.2s;
}

.bf-card.tapped {
  transform: rotate(12deg) translateY(6px);
  opacity: 0.78;
}

.bf-card.tapped:hover {
  transform: rotate(12deg) translateY(3px);
}

.bf-card.is-token :deep(.card) {
  border-style: dashed;
}

.bf-card-badges {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 15;
  display: flex;
  gap: 4px;
  align-items: center;
}

.counter-badge {
  padding: 2px 6px;
  background: rgba(0, 0, 0, 0.9);
  border: 1px solid #ffc800;
  border-radius: 10px;
  color: #ffc800;
  font-family: 'Courier New', monospace;
  font-size: 0.72rem;
  font-weight: bold;
}

.bf-mini-btn {
  width: 22px;
  height: 22px;
  padding: 0;
  background: rgba(0, 0, 0, 0.85);
  border: 1px solid rgba(0, 255, 65, 0.5);
  border-radius: 3px;
  color: var(--matrix-green);
  font-size: 0.8rem;
  cursor: pointer;
  line-height: 1;
}

.bf-mini-btn:hover {
  background: var(--matrix-green);
  color: #000;
}

.side-zones {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}

.graveyard-zone,
.exile-zone {
  width: 190px;
  background: rgba(100, 100, 100, 0.1);
  border: 1px solid rgba(100, 100, 100, 0.3);
}

.exile-zone {
  background: rgba(150, 80, 220, 0.08);
  border-color: rgba(180, 120, 255, 0.3);
}

.graveyard-zone.expanded,
.exile-zone.expanded {
  width: 280px;
}

.zone-header {
  color: var(--matrix-green);
  font-family: 'Courier New', monospace;
  font-size: 0.88rem;
  margin: 0;
  padding: 6px 10px;
  border-bottom: 1px solid rgba(0, 255, 65, 0.2);
  background: rgba(0, 0, 0, 0.3);
}

.graveyard-header {
  cursor: pointer;
  color: #aaa;
  display: flex;
  align-items: center;
  gap: 6px;
}
.graveyard-header:hover { color: #fff; }
.graveyard-toggle { font-size: 0.7rem; }

.zone-cards {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 6px;
  overflow-y: auto;
  align-content: flex-start;
}

.graveyard-cards {
  max-height: 200px;
}

.zone-card {
  width: 175px;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}
.zone-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 4px 12px rgba(0, 255, 65, 0.3);
}

/* Compact card style for playtest */
.zone-card :deep(.card) { height: auto; }
.zone-card :deep(.card-header) { padding: 5px 8px; }
.zone-card :deep(.card-name) { font-size: 0.8em; }
.zone-card :deep(.mana-cost) { font-size: 0.9em; }
.zone-card :deep(.art-container) { min-height: 76px; max-height: 76px; }
.zone-card :deep(.type-line) { padding: 3px 8px; font-size: 0.7em; }
.zone-card :deep(.text-box) { padding: 6px 8px; font-size: 0.7em; line-height: 1.25; }
.zone-card :deep(.pt-box) { bottom: 5px; right: 5px; padding: 2px 5px; font-size: 0.8em; }
.zone-card :deep(.card[data-pt="yes"] .text-box) { padding-bottom: 25px; }

.graveyard-card { opacity: 0.75; }
.graveyard-card:hover { opacity: 1; }

.empty-zone {
  color: #555;
  font-style: italic;
  font-size: 0.8rem;
  padding: 20px;
  text-align: center;
  width: 100%;
}

/* Hand Area */
.hand-area {
  display: flex;
  flex-direction: column;
}

.hand-header {
  color: var(--matrix-green);
  font-family: 'Courier New', monospace;
  font-size: 0.95rem;
  margin: 0 0 8px 0;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(0, 255, 65, 0.2);
}

.hand-cards {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  padding: 8px;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 4px;
}

.hand-cards.selection-mode {
  background: rgba(255, 200, 0, 0.05);
  border: 1px dashed rgba(255, 200, 0, 0.3);
}

.hand-card {
  position: relative;
  width: 195px;
  transition: transform 0.2s, box-shadow 0.2s;
}
.hand-card:hover { transform: translateY(-4px); }
.hand-card.selectable { cursor: pointer; }
.hand-card.selectable:hover {
  transform: translateY(-8px);
  box-shadow: 0 8px 20px rgba(0, 255, 65, 0.3);
}

/* Compact card style for hand */
.hand-card :deep(.card) { height: auto; }
.hand-card :deep(.card-header) { padding: 5px 8px; }
.hand-card :deep(.card-name) { font-size: 0.8em; }
.hand-card :deep(.mana-cost) { font-size: 0.9em; }
.hand-card :deep(.art-container) { min-height: 85px; max-height: 85px; }
.hand-card :deep(.type-line) { padding: 3px 8px; font-size: 0.7em; }
.hand-card :deep(.text-box) { padding: 6px 8px; font-size: 0.7em; line-height: 1.25; }
.hand-card :deep(.pt-box) { bottom: 5px; right: 5px; padding: 2px 5px; font-size: 0.8em; }
.hand-card :deep(.card[data-pt="yes"] .text-box) { padding-bottom: 25px; }

.select-overlay {
  position: absolute;
  inset: 0;
  background: rgba(255, 200, 0, 0.1);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 15px;
  opacity: 0;
  transition: opacity 0.2s;
  border-radius: 8px;
}
.hand-card.selectable:hover .select-overlay { opacity: 1; }
.select-hint {
  background: rgba(0, 0, 0, 0.8);
  color: #ffc800;
  padding: 3px 10px;
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  font-size: 0.75rem;
}

.empty-hand {
  color: #555;
  text-align: center;
  padding: 30px;
  font-style: italic;
  font-family: 'Courier New', monospace;
}

/* Context Menu */
.context-menu {
  position: fixed;
  background: rgba(20, 20, 20, 0.97);
  border: 1px solid var(--matrix-green);
  border-radius: 4px;
  padding: 4px 0;
  z-index: 1050;
  min-width: 195px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.65);
}

.menu-item {
  display: block;
  width: 100%;
  padding: 7px 14px;
  background: none;
  border: none;
  color: #ccc;
  font-family: 'Courier New', monospace;
  font-size: 0.82rem;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.menu-item:hover {
  background: rgba(0, 255, 65, 0.2);
  color: var(--matrix-green);
}

/* Inspect Card Overlay */
.inspect-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.85);
  z-index: 1100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.inspect-card-box {
  position: relative;
  max-width: 720px;
}

.inspect-close-btn {
  position: absolute;
  top: -12px;
  right: -12px;
  z-index: 10;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid var(--matrix-green);
  background: #111;
  color: var(--matrix-green);
  font-size: 1.3rem;
  cursor: pointer;
}

/* Responsive */
@media (max-width: 900px) {
  .play-area { flex-direction: column; }
  .side-zones { flex-direction: row; }
  .graveyard-zone, .exile-zone { flex: 1; width: auto; }
  .graveyard-zone.expanded, .exile-zone.expanded { width: auto; }
  .hand-card { width: 155px; }
  .zone-card { width: 140px; }
}
</style>

