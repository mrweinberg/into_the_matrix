import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useCardStore = defineStore('cards', () => {
  const cards = ref([])
  const designNotes = ref('')
  const setInfo = ref({
    title: 'INTO THE MATRIX',
    cardCount: '0',
    mechanics: []
  })
  const isLoaded = ref(false)
  const loadError = ref(null)

  const frontFaceCards = computed(() =>
    cards.value.filter(c => !c.isBackFace)
  )

  // O(1) lookup maps indexed by card ID
  const cardIndex = computed(() => {
    const frontById = new Map()
    const backById = new Map()
    for (const card of cards.value) {
      if (card.isBackFace) {
        backById.set(card.id, card)
      } else {
        frontById.set(card.id, card)
      }
    }
    return { frontById, backById }
  })

  async function loadData() {
    try {
      loadError.value = null
      const [cardsData, notesData, setInfoData] = await Promise.all([
        import('@/data/cards.json'),
        import('@/data/notes.json'),
        import('@/data/setInfo.json')
      ])

      designNotes.value = notesData.default
      setInfo.value = setInfoData.default
      cards.value = cardsData.default
      isLoaded.value = true
    } catch (error) {
      loadError.value = error?.message || 'Failed to load card data'
      console.error('Failed to load card data:', error)
    }
  }

  function getCardById(id, backFace = false) {
    return backFace
      ? cardIndex.value.backById.get(id)
      : cardIndex.value.frontById.get(id)
  }

  function getBackFace(card) {
    if (!card?.hasBackFace) return null
    return cardIndex.value.backById.get(card.id) || null
  }

  return {
    cards,
    designNotes,
    setInfo,
    isLoaded,
    loadError,
    frontFaceCards,
    loadData,
    getCardById,
    getBackFace
  }
})
