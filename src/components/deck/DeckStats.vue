<template>
  <div class="deck-stats">
    <div class="stats-row">
      <!-- Mana Curve -->
      <div class="stat-module curve-module">
        <h4>Mana Curve</h4>
        <div class="curve-chart">
          <div v-for="(count, cmc) in manaCurve" :key="cmc" class="curve-bar-container">
            <div class="curve-count">{{ count > 0 ? count : '' }}</div>
            <div class="curve-bar-wrapper">
              <div 
                class="curve-bar" 
                :style="{ height: getBarHeight(count) + '%' }"
                :title="count + ' cards'"
              ></div>
            </div>
            <div class="curve-label">{{ cmc }}</div>
          </div>
        </div>
      </div>

      <!-- Mana Pips vs Sources -->
      <div class="stat-module color-module">
        <h4>Mana Pips vs Sources</h4>
        <div class="color-list">
          <div v-for="color in colorBreakdown" :key="color.symbol" class="color-row">
            <i :class="['ms', 'ms-' + color.symbol.toLowerCase(), 'ms-cost']"></i>
            <div class="color-bar-bg">
              <div 
                class="color-bar-fill"
                :class="'bg-' + color.symbol"
                :style="{ width: getColorPercent(color.pips) + '%' }"
              ></div>
            </div>
            <span class="color-count" :title="`${formatPips(color.pips)} mana pips / ${color.sources} land sources`">
              {{ formatPips(color.pips) }}p / {{ color.sources }}s
            </span>
          </div>
        </div>
        <div class="deck-summary-row">
          <span>Avg MV: <strong>{{ averageMV }}</strong></span>
          <span>Creatures: <strong>{{ creatureCount }}</strong></span>
          <span>Lands: <strong>{{ landCount }}</strong></span>
        </div>
      </div>
    </div>

    <!-- Type Breakdown -->
    <div class="stat-module type-module">
      <h4>Card Types</h4>
      <div class="type-grid">
        <div v-for="(count, type) in typeBreakdown" :key="type" class="type-item">
          <span class="type-name">{{ type }}:</span>
          <span class="type-count">{{ count }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { calculateCMC } from '@/utils/cardUtils'
import { countManaPips } from '@/composables/useDeckBuilder'

const props = defineProps({
  deck: {
    type: Array,
    required: true
  },
  basicLands: {
    type: Object,
    default: () => ({})
  }
})

// Mana Curve Calculation
const manaCurve = computed(() => {
  const curve = { '0': 0, '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6+': 0 }
  
  props.deck.forEach(card => {
    if (card.type.toLowerCase().includes('land')) return // Skip lands for curve
    const cmc = calculateCMC(card.cost)
    if (cmc >= 6) curve['6+']++
    else if (curve[cmc.toString()] !== undefined) curve[cmc.toString()]++
  })
  
  return curve
})

const maxCurveCount = computed(() => {
  return Math.max(...Object.values(manaCurve.value), 1)
})

function getBarHeight(count) {
  return (count / maxCurveCount.value) * 100
}

const BASIC_COLOR_MAP = {
  W: 'Plains',
  U: 'Island',
  B: 'Swamp',
  R: 'Mountain',
  G: 'Forest'
}

// Count mana pips vs mana sources (basic + nonbasic lands)
const colorBreakdown = computed(() => {
  const pips = countManaPips(props.deck)
  const sources = { W: 0, U: 0, B: 0, R: 0, G: 0 }

  Object.entries(BASIC_COLOR_MAP).forEach(([sym, landName]) => {
    sources[sym] += props.basicLands?.[landName] || 0
  })

  props.deck.forEach(card => {
    if (!(card.type || '').toLowerCase().includes('land')) return
    const text = (card.text || []).join(' ')
    const isAnyColor = /add one mana of any color/i.test(text)
    for (const sym of ['W', 'U', 'B', 'R', 'G']) {
      if (isAnyColor || text.includes(`{${sym}}`)) {
        sources[sym]++
      }
    }
  })

  return ['W', 'U', 'B', 'R', 'G'].map(symbol => ({
    symbol,
    pips: pips[symbol] || 0,
    sources: sources[symbol] || 0
  }))
})

const totalPipCount = computed(() => {
  return colorBreakdown.value.reduce((sum, c) => sum + c.pips, 0) || 1
})

function getColorPercent(pipCount) {
  return (pipCount / totalPipCount.value) * 100
}

function formatPips(pips) {
  return Number.isInteger(pips) ? String(pips) : pips.toFixed(1)
}

const averageMV = computed(() => {
  const nonLands = props.deck.filter(c => !(c.type || '').toLowerCase().includes('land'))
  if (nonLands.length === 0) return '0.00'
  const total = nonLands.reduce((sum, c) => sum + calculateCMC(c.cost), 0)
  return (total / nonLands.length).toFixed(2)
})

const creatureCount = computed(() =>
  props.deck.filter(c => (c.type || '').toLowerCase().includes('creature')).length
)

const landCount = computed(() => {
  const nonBasicLands = props.deck.filter(c => (c.type || '').toLowerCase().includes('land')).length
  const basics = Object.values(props.basicLands || {}).reduce((sum, n) => sum + (n || 0), 0)
  return nonBasicLands + basics
})

// Type Breakdown
const typeBreakdown = computed(() => {
  const types = { 'Creature': 0, 'Instant': 0, 'Sorcery': 0, 'Enchantment': 0, 'Artifact': 0, 'Land': 0, 'Planeswalker': 0 }
  
  // Non-basics
  props.deck.forEach(card => {
    const t = card.type.toLowerCase()
    if (t.includes('creature')) types['Creature']++
    else if (t.includes('instant')) types['Instant']++
    else if (t.includes('sorcery')) types['Sorcery']++
    else if (t.includes('planeswalker')) types['Planeswalker']++
    else if (t.includes('enchantment')) types['Enchantment']++
    else if (t.includes('artifact')) types['Artifact']++
    else if (t.includes('land')) types['Land']++
  })

  // Basics
  Object.values(props.basicLands).forEach(count => {
    types['Land'] += count
  })

  // Filter out zero counts
  return Object.fromEntries(Object.entries(types).filter(([, c]) => c > 0))
})
</script>

<style scoped>
.deck-stats {
  background: rgba(0,0,0,0.8);
  border: 1px solid var(--matrix-green);
  padding: 15px;
  border-radius: 4px;
  color: #fff;
  font-family: 'Courier New', monospace;
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.stats-row {
  display: flex;
  gap: 20px;
}

.stat-module {
  flex: 1;
}

h4 {
  margin: 0 0 10px 0;
  color: var(--matrix-green);
  border-bottom: 1px solid rgba(0, 255, 65, 0.3);
  padding-bottom: 4px;
  font-size: 0.9rem;
  text-transform: uppercase;
}

/* Curve Chart */
.curve-chart {
  display: flex;
  gap: 6px;
  height: 130px;
  align-items: stretch;
}

.curve-bar-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  gap: 4px;
}

.curve-bar-wrapper {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.curve-bar {
  width: 80%;
  background: var(--matrix-green);
  min-height: 2px;
  border-radius: 2px 2px 0 0;
  transition: height 0.3s;
  opacity: 0.85;
}

.curve-label {
  font-size: 0.75rem;
  color: #a0a0a0;
}

.curve-count {
  font-size: 0.72rem;
  min-height: 14px;
  color: #fff;
  font-weight: bold;
}

/* Color List */
.color-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.color-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.color-bar-bg {
  flex: 1;
  height: 6px;
  background: #333;
  border-radius: 3px;
  overflow: hidden;
}

.color-bar-fill {
  height: 100%;
}

.color-count {
  font-size: 0.78rem;
  min-width: 68px;
  text-align: right;
  color: #ccc;
}

.deck-summary-row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid rgba(0, 255, 65, 0.2);
  font-size: 0.76rem;
  color: #aaa;
}

.deck-summary-row strong {
  color: var(--matrix-green);
}

.bg-W { background: #F0F2C0; }
.bg-U { background: #0E68AB; }
.bg-B { background: #A8A8A8; }
.bg-R { background: #D3202A; }
.bg-G { background: #00733E; }

/* Type Grid */
.type-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
  gap: 8px;
}

.type-item {
  display: flex;
  justify-content: space-between;
  background: rgba(255,255,255,0.05);
  padding: 4px 8px;
  border-radius: 2px;
}

.type-name {
  font-size: 0.75rem;
  color: #aaa;
}

.type-count {
  font-weight: bold;
  color: var(--matrix-green);
}
</style>
