<template>
  <div class="filter-bar">
    <div class="filter-row">
      <div class="filter-item search-item">
        <label class="filter-label" for="filter-search">SEARCH</label>
        <input
          id="filter-search"
          type="text"
          class="filter-input"
          placeholder="Name or text..."
          v-model="searchTextModel"
        />
      </div>
      <div class="filter-item rarity-item">
        <span class="filter-label">RARITY</span>
        <div class="rarity-pills" role="group" aria-label="Filter by rarity">
          <button
            v-for="r in rarityOptions"
            :key="r"
            type="button"
            :aria-pressed="activeRarities.includes(r)"
            :class="['rarity-pill', { active: activeRarities.includes(r) }]"
            @click="$emit('toggle-rarity', r)"
          >
            {{ r }}
          </button>
        </div>
      </div>
      <div class="filter-item">
        <label class="filter-label" for="filter-type">TYPE</label>
        <input
          id="filter-type"
          type="text"
          class="filter-input"
          placeholder="Creature, Artifact..."
          v-model="typeTextModel"
        />
      </div>
    </div>
    <div class="filter-row filter-row-secondary">
      <div class="filter-item colors-item">
        <span class="filter-label">COLOR</span>
        <div class="color-pills" role="group" aria-label="Filter by color">
          <button
            v-for="color in colorOptions"
            :key="color.id"
            type="button"
            :aria-label="color.name"
            :aria-pressed="activeColors.includes(color.id)"
            :class="['color-pill', 'pill-' + color.id, { active: activeColors.includes(color.id) }]"
            :title="color.name"
            @click="$emit('toggle-color', color.id)"
          >
            <i :class="color.icon" aria-hidden="true"></i>
          </button>
        </div>
      </div>
      <div class="filter-item mv-item">
        <span class="filter-label">MV</span>
        <div class="mv-pills" role="group" aria-label="Filter by mana value">
          <button
            v-for="mv in ['0', '1', '2', '3', '4', '5+']"
            :key="mv"
            type="button"
            :aria-pressed="activeMVs.includes(mv)"
            :class="['mv-pill', { active: activeMVs.includes(mv) }]"
            @click="$emit('toggle-mv', mv)"
          >
            {{ mv }}
          </button>
        </div>
      </div>
      <button v-if="hasActiveFilters" type="button" class="clear-btn" @click="$emit('reset-filters')">
        CLEAR
      </button>
    </div>
    <div class="filter-row filter-row-secondary">
      <div class="filter-item mechanics-item">
        <span class="filter-label">MECHANICS</span>
        <div class="mech-pills" role="group" aria-label="Filter by set mechanic">
          <button
            v-for="mech in mechanicOptions"
            :key="mech.id"
            type="button"
            :aria-pressed="activeMechanics.includes(mech.id)"
            :class="['mech-pill', { active: activeMechanics.includes(mech.id) }]"
            @click="$emit('toggle-mechanic', mech.id)"
          >
            {{ mech.label }}
          </button>
          <button
            v-if="noteCount > 0 || onlyWithNotes"
            type="button"
            :aria-pressed="onlyWithNotes"
            :class="['mech-pill', 'notes-pill', { active: onlyWithNotes }]"
            @click="$emit('toggle-only-notes')"
          >
            📝 Notes ({{ noteCount }})
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { MECHANIC_FILTERS } from '@/composables/useFilters'
import { useCardNotes } from '@/composables/useCardNotes'

const searchTextModel = defineModel('searchText', { type: String })
const activeRarities = defineModel('activeRarities', { type: Array })
const typeTextModel = defineModel('typeText', { type: String })
const activeColors = defineModel('activeColors', { type: Array })
const activeMVs = defineModel('activeMVs', { type: Array })
const activeMechanics = defineModel('activeMechanics', { type: Array, default: () => [] })
const onlyWithNotes = defineModel('onlyWithNotes', { type: Boolean, default: false })

defineEmits(['toggle-color', 'toggle-rarity', 'toggle-mv', 'toggle-mechanic', 'toggle-only-notes', 'reset-filters'])

const { noteCount } = useCardNotes()
const mechanicOptions = MECHANIC_FILTERS

const rarityOptions = ['Common', 'Uncommon', 'Rare', 'Mythic']

const colorOptions = [
  { id: 'W', name: 'White', icon: 'ms ms-w ms-cost' },
  { id: 'U', name: 'Blue', icon: 'ms ms-u ms-cost' },
  { id: 'B', name: 'Black', icon: 'ms ms-b ms-cost' },
  { id: 'R', name: 'Red', icon: 'ms ms-r ms-cost' },
  { id: 'G', name: 'Green', icon: 'ms ms-g ms-cost' },
  { id: 'Gold', name: 'Multicolor', icon: 'ms ms-ci ms-ci-5' },
  { id: 'Artifact', name: 'Colorless', icon: 'ms ms-artifact ms-cost' },
  { id: 'Land', name: 'Land', icon: 'ms ms-land ms-cost' }
]

const hasActiveFilters = computed(() =>
  searchTextModel.value !== '' ||
  activeRarities.value.length > 0 ||
  typeTextModel.value !== '' ||
  activeColors.value.length > 0 ||
  activeMVs.value.length > 0 ||
  activeMechanics.value.length > 0 ||
  onlyWithNotes.value
)
</script>

<style scoped>
.filter-bar {
  background: rgba(0, 0, 0, 0.9);
  border: 1px solid var(--matrix-green);
  border-top: none;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.filter-row {
  display: flex;
  gap: 15px;
  align-items: flex-end;
}

.filter-row-secondary {
  padding-top: 5px;
  border-top: 1px solid rgba(0, 255, 65, 0.15);
}

.filter-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.search-item {
  flex: 1;
  min-width: 180px;
}

.filter-label {
  font-size: 0.65rem;
  color: var(--matrix-green);
  letter-spacing: 2px;
}

.filter-input,
.filter-select {
  background: rgba(0, 0, 0, 0.8);
  border: 1px solid #444;
  color: #fff;
  padding: 8px 12px;
  font-family: inherit;
  font-size: 0.85rem;
  border-radius: 3px;
  transition: border-color 0.2s;
}

.filter-input:focus,
.filter-select:focus {
  outline: none;
  border-color: var(--matrix-green);
}

.filter-select {
  cursor: pointer;
}

/* Color Pills */
.colors-item {
  min-width: auto;
}

.color-pills {
  display: flex;
  gap: 6px;
}

.color-pill {
  width: 38px;
  height: 36px;
  border-radius: 4px;
  border: 1px solid #444;
  background: rgba(0, 0, 0, 0.5);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  font-size: 1.15rem;
  color: #999;
  opacity: 0.55;
}

.color-pill:hover {
  border-color: #888;
  opacity: 0.9;
}

.color-pill.active {
  border-color: var(--matrix-green);
  box-shadow: 0 0 8px rgba(0, 255, 65, 0.35);
  opacity: 1;
}

.pill-W.active { background: rgba(240, 242, 192, 0.3); }
.pill-U.active { background: rgba(14, 104, 171, 0.3); }
.pill-B.active { background: rgba(80, 60, 60, 0.4); }
.pill-R.active { background: rgba(211, 32, 42, 0.3); }
.pill-G.active { background: rgba(0, 115, 62, 0.3); }
.pill-Gold.active { background: rgba(212, 175, 55, 0.3); }
.pill-Artifact.active { background: rgba(140, 140, 140, 0.3); }
.pill-Land.active { background: rgba(191, 165, 134, 0.3); }

/* MV Pills */
.mv-item {
  min-width: auto;
}

.mv-pills {
  display: flex;
  gap: 6px;
}

.mv-pill {
  width: 38px;
  height: 36px;
  border-radius: 4px;
  border: 1px solid #444;
  background: rgba(0, 0, 0, 0.5);
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: bold;
  color: #999;
  transition: all 0.2s;
}

.mv-pill:hover {
  border-color: #888;
  color: #aaa;
}

.mv-pill.active {
  border-color: var(--matrix-green);
  color: var(--matrix-green);
  background: rgba(0, 255, 65, 0.1);
}

/* Rarity Pills */
.rarity-item {
  min-width: auto;
}

.rarity-pills {
  display: flex;
  gap: 6px;
}

.rarity-pill {
  padding: 0 10px;
  height: 36px;
  border-radius: 4px;
  border: 1px solid #444;
  background: rgba(0, 0, 0, 0.5);
  cursor: pointer;
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: bold;
  color: #999;
  letter-spacing: 0.5px;
  transition: all 0.2s;
}

.rarity-pill:hover {
  border-color: #888;
  color: #aaa;
}

.rarity-pill.active {
  border-color: var(--matrix-green);
  color: var(--matrix-green);
  background: rgba(0, 255, 65, 0.1);
}

/* Mechanics Pills */
.mechanics-item {
  width: 100%;
}

.mech-pills {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.mech-pill {
  padding: 5px 10px;
  border-radius: 4px;
  border: 1px solid #444;
  background: rgba(0, 0, 0, 0.5);
  cursor: pointer;
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: bold;
  color: #999;
  letter-spacing: 0.5px;
  transition: all 0.2s;
}

.mech-pill:hover {
  border-color: #888;
  color: #ccc;
}

.mech-pill.active {
  border-color: var(--matrix-green);
  color: var(--matrix-green);
  background: rgba(0, 255, 65, 0.12);
}

.notes-pill.active {
  border-color: #ffc800;
  color: #ffc800;
  background: rgba(255, 200, 0, 0.12);
}

/* Clear Button */
.clear-btn {
  padding: 8px 16px;
  background: transparent;
  border: 1px solid #666;
  color: #888;
  font-family: inherit;
  font-size: 0.75rem;
  letter-spacing: 1px;
  cursor: pointer;
  border-radius: 3px;
  transition: all 0.2s;
}

.clear-btn:hover {
  border-color: #ff6b6b;
  color: #ff6b6b;
}

@media (max-width: 600px) {
  .filter-bar {
    padding: 12px 10px;
    gap: 12px;
  }

  .filter-row {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }

  .filter-row-secondary {
    border-top: none;
    padding-top: 0;
  }

  .filter-item {
    width: 100%;
  }

  .search-item {
    min-width: auto;
  }

  .filter-input,
  .filter-select {
    font-size: 16px; /* Prevents iOS zoom on focus */
    padding: 10px 12px;
  }

  .filter-label {
    font-size: 0.6rem;
    letter-spacing: 1px;
  }

  .color-pills,
  .mv-pills,
  .rarity-pills {
    justify-content: flex-start;
    flex-wrap: wrap;
  }

  .color-pill {
    width: 38px;
    height: 36px;
    font-size: 1.05rem;
  }

  .mv-pill {
    width: 38px;
    height: 36px;
    font-size: 0.85rem;
  }

  .clear-btn {
    width: 100%;
    padding: 10px;
    margin-top: 5px;
  }
}
</style>
