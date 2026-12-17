<template>
  <div
    class="card"
    :data-color="colorClass"
    :data-digital="digital || undefined"
    :data-pt="card.pt ? 'yes' : 'no'"
    :role="clickable ? 'button' : undefined"
    :tabindex="clickable ? 0 : undefined"
    @click="handleClick($event)"
    @keydown.enter.prevent="clickable && handleClick($event)"
    @keydown.space.prevent="clickable && handleClick($event)"
    @contextmenu="handleRightClick"
  >
    <div class="card-header">
      <span class="card-name">{{ card.name }}</span>
      <span class="mana-cost" v-html="formattedCost"></span>
    </div>
    <div class="art-container">
      <!-- Note Indicator positioned on art corner so it never overlaps mana cost -->
      <button
        v-if="noteInfo"
        type="button"
        class="note-indicator"
        :title="noteInfo.text"
        :aria-label="'Edit note for ' + card.name"
        @click.stop="$emit('edit-note', card)"
      >
        {{ getBadgeIcon(noteInfo.badge) || '📝' }}
      </button>
      <div class="art-missing">{{ imageError ? 'Art Missing' : 'Loading...' }}<br>{{ card.fileName }}</div>
      <img
        v-show="!imageError"
        :src="imagePath"
        :alt="card.name"
        loading="lazy"
        decoding="async"
        @load="onImageLoad"
        @error="onImageError"
      >
    </div>
    <div class="type-line">
      <span>
        <i v-if="card.colorIndicator" :class="colorIndicatorClass"></i>
        {{ card.displayType }}
      </span>
      <span :class="rarityClass" :title="card.rarity">{{ cleanId }}</span>
    </div>
    <div class="text-box">
      <div class="oracle-text">
        <p v-for="(line, i) in card.text" :key="i" v-html="formatText(line)"></p>
      </div>
      <template v-if="card.flavor">
        <div class="flavor-separator"></div>
        <div class="flavor-text" v-html="formatText(card.flavor)"></div>
      </template>
    </div>
    <div v-if="card.pt" class="pt-box">{{ card.pt }}</div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { replaceSymbols, formatCardText } from '@/utils/manaSymbols'
import { determineColorClass, isDigital } from '@/utils/cardUtils'
import { useCardNotes } from '@/composables/useCardNotes'

const props = defineProps({
  card: {
    type: Object,
    required: true
  },
  clickable: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['click', 'edit-note'])

const { getNote } = useCardNotes()

const imageError = ref(false)
watch(() => props.card.fileName, () => {
  imageError.value = false
})

const colorClass = computed(() => determineColorClass(props.card))
const digital = computed(() => isDigital(props.card))
const formattedCost = computed(() => replaceSymbols(props.card.cost))
const imagePath = computed(() => `${import.meta.env.BASE_URL}cards/${props.card.fileName}`)
const cleanId = computed(() => props.card.id.replace(/[\[\]]/g, ''))
const rarityClass = computed(() => `rarity-symbol rarity-${props.card.rarity}`)
const colorIndicatorClass = computed(() =>
  props.card.colorIndicator ? `ms ms-ci ms-ci-${props.card.colorIndicator}` : ''
)

const noteInfo = computed(() => getNote(props.card.id))

function getBadgeIcon(badge) {
  if (!badge) return null
  const icons = { red: '🔴', yellow: '🟡', green: '🟢', blue: '🔵' }
  return icons[badge] || null
}

function formatText(text) {
  return formatCardText(text)
}

function handleClick(event) {
  if (props.clickable) {
    // Command-click (Mac) or Ctrl-click (Windows) opens notes modal
    if (event.metaKey || event.ctrlKey) {
      emit('edit-note', props.card)
    } else {
      emit('click', props.card)
    }
  }
}

function handleRightClick(event) {
  if (!props.clickable) return
  event.preventDefault()
  emit('edit-note', props.card)
}

function onImageLoad(e) {
  imageError.value = false
  e.target.style.zIndex = '2'
}

function onImageError() {
  imageError.value = true
}
</script>

<style scoped>
.note-indicator {
  position: absolute;
  top: 6px;
  left: 6px;
  z-index: 12;
  font-size: 0.9rem;
  background: rgba(0, 0, 0, 0.78);
  border: 1px solid rgba(0, 255, 65, 0.45);
  padding: 2px 5px;
  border-radius: 4px;
  cursor: pointer;
  line-height: 1.2;
}

.note-indicator:hover {
  border-color: var(--matrix-green);
  background: rgba(0, 0, 0, 0.92);
}
</style>

