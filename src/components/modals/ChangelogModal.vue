<template>
  <BaseModal :show="show" title="CARD CHANGELOG" @close="$emit('close')">
    <div class="changelog-toolbar">
      <input
        v-model="searchQuery"
        type="text"
        class="changelog-search"
        placeholder="Filter changelog by card name, ID (e.g. C001), or keyword..."
        aria-label="Filter changelog"
      />
      <button
        v-if="searchQuery"
        type="button"
        class="changelog-clear-btn"
        @click="searchQuery = ''"
      >
        Clear
      </button>
      <span class="changelog-hint">Hover or click any [ID] to inspect card</span>
    </div>
    <div
      class="changelog-container markdown-body"
      v-html="parsedChangelog"
      @mouseover="onHover"
      @mouseout="onHoverEnd"
      @click="onClickRef"
    ></div>
  </BaseModal>
  <Teleport to="body">
    <div v-if="hoverCard" class="changelog-hover-preview" :style="previewStyle">
      <HoverPreview :card="hoverCard" />
    </div>
  </Teleport>
</template>

<script setup>
import { ref, watch, computed } from 'vue'
import { marked } from 'marked'
import BaseModal from './BaseModal.vue'
import HoverPreview from './HoverPreview.vue'
import { useCardStore } from '@/stores/cardStore'
import { sanitizeHtml } from '@/utils/manaSymbols'

const props = defineProps({
  show: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['close', 'view-card'])

const cardStore = useCardStore()
const changelogContent = ref('')
const hasLoaded = ref(false)
const searchQuery = ref('')
const hoverCard = ref(null)
const previewX = ref(0)
const previewY = ref(0)

async function loadChangelog() {
  if (hasLoaded.value) return
  hasLoaded.value = true
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}card_changelog.md`)
    if (response.ok) {
      changelogContent.value = await response.text()
    } else {
      changelogContent.value = '# Changelog not found\n\nCould not load the changelog file.'
    }
  } catch (error) {
    changelogContent.value = '# Error loading changelog\n\n' + error.message
  }
}

watch(() => props.show, (isVisible) => {
  if (isVisible) {
    loadChangelog()
  } else {
    hoverCard.value = null
  }
}, { immediate: true })

function filterMarkdownByQuery(markdown, query) {
  const q = query.trim().toLowerCase()
  if (!q) return markdown

  const lines = markdown.split('\n')
  const out = []
  let currentH2 = null
  let currentH3 = null
  let pendingH2 = false
  let pendingH3 = false
  let matchCount = 0

  for (const line of lines) {
    if (line.startsWith('## ')) {
      currentH2 = line
      currentH3 = null
      pendingH2 = true
      pendingH3 = false
      if (line.toLowerCase().includes(q)) {
        out.push('', line)
        pendingH2 = false
        matchCount++
      }
    } else if (line.startsWith('### ')) {
      currentH3 = line
      pendingH3 = true
      if (line.toLowerCase().includes(q)) {
        if (pendingH2 && currentH2) {
          out.push('', currentH2)
          pendingH2 = false
        }
        out.push('', line)
        pendingH3 = false
        matchCount++
      }
    } else if (line.trim() !== '' && line.toLowerCase().includes(q)) {
      if (pendingH2 && currentH2) {
        out.push('', currentH2)
        pendingH2 = false
      }
      if (pendingH3 && currentH3) {
        out.push('', currentH3)
        pendingH3 = false
      }
      out.push(line)
      matchCount++
    }
  }

  if (matchCount === 0) {
    return `*No changelog entries match "${query.trim()}".*`
  }
  return out.join('\n')
}

const parsedChangelog = computed(() => {
  const raw = changelogContent.value || ''
  const stripped = raw.replace(/^#\s+.*\n+/, '')
  const filtered = filterMarkdownByQuery(stripped, searchQuery.value)
  const html = sanitizeHtml(marked.parse(filtered))
  // Wrap [C001]-style card IDs in interactive spans
  return html.replace(
    /\[([CURM]\d+)\]/g,
    '<span class="changelog-card-ref" data-card-id="$1" role="button" tabindex="0">[$1]</span>'
  )
})

const previewStyle = computed(() => ({
  left: `${previewX.value}px`,
  top: `${previewY.value}px`
}))

function onHover(e) {
  const target = e.target.closest('.changelog-card-ref')
  if (!target) return
  const cardId = target.dataset.cardId
  if (!cardId) return
  const card = cardStore.getCardById(cardId)
  if (!card) return
  hoverCard.value = card
  const rect = target.getBoundingClientRect()
  const previewWidth = 280
  const margin = 16
  const preferredRight = rect.right + margin
  const fallbackLeft = rect.left - previewWidth - margin
  previewX.value = preferredRight + previewWidth <= window.innerWidth - margin
    ? preferredRight
    : Math.max(margin, fallbackLeft)
  previewY.value = Math.min(Math.max(rect.top, 220), window.innerHeight - 220)
}

function onHoverEnd(e) {
  const related = e.relatedTarget
  if (related && related.closest && related.closest('.changelog-card-ref')) return
  hoverCard.value = null
}

function onClickRef(e) {
  const target = e.target.closest('.changelog-card-ref')
  if (!target) return
  const cardId = target.dataset.cardId
  if (!cardId) return
  const card = cardStore.getCardById(cardId)
  if (!card) return
  hoverCard.value = null
  emit('view-card', card)
}
</script>

<style scoped>
.changelog-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(0, 255, 65, 0.2);
}

.changelog-search {
  flex: 1;
  min-width: 220px;
  padding: 7px 12px;
  background: rgba(0, 0, 0, 0.7);
  border: 1px solid rgba(0, 255, 65, 0.35);
  border-radius: 4px;
  color: #fff;
  font-family: 'Courier New', monospace;
  font-size: 0.85rem;
}

.changelog-search:focus {
  outline: none;
  border-color: var(--matrix-green);
}

.changelog-clear-btn {
  padding: 6px 12px;
  background: transparent;
  border: 1px solid #ff6b6b;
  color: #ff6b6b;
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  font-size: 0.78rem;
  cursor: pointer;
}

.changelog-clear-btn:hover {
  background: rgba(255, 107, 107, 0.2);
}

.changelog-hint {
  color: #888;
  font-family: 'Courier New', monospace;
  font-size: 0.75rem;
}

.changelog-container {
  max-height: 66vh;
  overflow-y: auto;
  padding-right: 10px;
}

.changelog-container::-webkit-scrollbar {
  width: 8px;
}

.changelog-container::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.3);
}

.changelog-container::-webkit-scrollbar-thumb {
  background: var(--matrix-green);
  border-radius: 4px;
}

.changelog-container::-webkit-scrollbar-thumb:hover {
  background: #00ff41;
}

.changelog-container :deep(.changelog-card-ref) {
  color: var(--matrix-green);
  cursor: pointer;
  border-bottom: 1px dotted var(--matrix-green);
}

.changelog-container :deep(.changelog-card-ref:hover) {
  color: #00ff41;
  text-shadow: 0 0 6px rgba(0, 255, 65, 0.4);
}
</style>

<style>
.changelog-hover-preview {
  position: fixed;
  z-index: 1200;
  pointer-events: none;
  width: 280px;
  transform: translateY(-50%);
}

/* Override global .hover-preview positioning from draft.css so it sits inside this container */
.changelog-hover-preview .hover-preview {
  position: static;
  right: auto;
  top: auto;
  transform: none;
  width: 100%;
}

@media (max-width: 900px) {
  .changelog-hover-preview {
    display: none;
  }
}
</style>
