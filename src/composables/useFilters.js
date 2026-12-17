import { ref, computed } from 'vue'
import { determineColorClass, getCardColors, calculateCMC } from '@/utils/cardUtils'
import { useCardNotes } from '@/composables/useCardNotes'

export const MECHANIC_FILTERS = [
  { id: 'Digital', label: 'Digital', test: (text) => /\bdigital\b/i.test(text) },
  { id: 'Jack-in', label: 'Jack-in', test: (text) => /\bjack-in\b/i.test(text) },
  { id: 'Eject', label: 'Eject', test: (text) => /\beject\b/i.test(text) },
  { id: 'Energy', label: 'Energy {E}', test: (text) => /\{E\}/i.test(text) },
  { id: 'Champion', label: 'Champion', test: (text) => /\bchampion\b/i.test(text) },
  { id: 'Gun Token', label: 'Gun Token', test: (text) => /\bgun tokens?\b/i.test(text) },
  { id: 'DFC', label: 'Transform', test: (_text, card) => !!card.hasBackFace }
]

const MECHANIC_BY_ID = new Map(MECHANIC_FILTERS.map(m => [m.id, m]))

export function useFilters(cards, allCards) {
  const { hasNote } = useCardNotes()
  const searchText = ref('')
  const activeRarities = ref([])
  const typeText = ref('')
  const activeColors = ref([])
  const activeMVs = ref([])
  const activeMechanics = ref([])
  const onlyWithNotes = ref(false)

  const backFaceById = computed(() => {
    const map = new Map()
    if (!allCards?.value) return map
    for (const c of allCards.value) {
      if (c.isBackFace) map.set(c.id, c)
    }
    return map
  })

  const filteredCards = computed(() => {
    const searchLower = searchText.value.toLowerCase()
    const typeLower = typeText.value.toLowerCase()
    const exclusiveTypes = ['Land', 'Artifact']
    const activeExclusive = activeColors.value.filter(c => exclusiveTypes.includes(c))
    const activeBasic = activeColors.value.filter(c => !exclusiveTypes.includes(c) && c !== 'Gold')
    const wantsGold = activeColors.value.includes('Gold')
    const hasRarityFilter = activeRarities.value.length > 0
    const hasMVFilter = activeMVs.value.length > 0
    const hasMechanicFilter = activeMechanics.value.length > 0
    const requireNotes = onlyWithNotes.value
    const backMap = backFaceById.value

    return cards.value.filter(card => {
      if (card.isBackFace) return false

      if (requireNotes && !hasNote(card.id)) {
        return false
      }

      const back = card.hasBackFace ? backMap.get(card.id) : null

      let matchSearch = searchLower === '' ||
        card.name.toLowerCase().includes(searchLower) ||
        (card.text || []).join(' ').toLowerCase().includes(searchLower)

      if (!matchSearch && back) {
        matchSearch = back.name.toLowerCase().includes(searchLower) ||
          (back.text || []).join(' ').toLowerCase().includes(searchLower)
      }
      if (!matchSearch) return false

      if (hasRarityFilter && !activeRarities.value.includes(card.rarity)) {
        return false
      }

      if (typeLower !== '') {
        const frontType = (card.type || '').toLowerCase()
        const backType = (back?.type || '').toLowerCase()
        if (!frontType.includes(typeLower) && !backType.includes(typeLower)) {
          return false
        }
      }

      // Complex Color Logic:
      // 1. Exclusive categories check (Land, Artifact)
      // 2. Color subset / Gold superset check (W, U, B, R, G, Gold)
      if (activeExclusive.length > 0) {
        const cardClass = determineColorClass(card)
        if (!activeExclusive.includes(cardClass)) return false
      } else if (activeBasic.length > 0 || wantsGold) {
        const cardColors = getCardColors(card)
        const isGold = cardColors.length > 1

        if (wantsGold && !isGold) return false

        if (activeBasic.length > 0) {
          if (wantsGold) {
            if (!activeBasic.every(c => cardColors.includes(c))) return false
          } else {
            if (cardColors.length === 0 || !cardColors.every(c => activeBasic.includes(c))) return false
          }
        }
      }

      // Mana Value filter
      if (hasMVFilter) {
        const cmc = calculateCMC(card.cost)
        const cmcKey = cmc >= 5 ? '5+' : cmc.toString()
        if (!activeMVs.value.includes(cmcKey)) return false
      }

      // Set Mechanics filter (card must match ALL active mechanic filters)
      if (hasMechanicFilter) {
        const combinedText = [
          ...(card.text || []),
          ...(back?.text || [])
        ].join(' ')
        for (const mechId of activeMechanics.value) {
          const def = MECHANIC_BY_ID.get(mechId)
          if (def && !def.test(combinedText, card)) {
            return false
          }
        }
      }

      return true
    })
  })

  function toggleColor(color) {
    const exclusive = ['Land', 'Artifact']

    if (exclusive.includes(color)) {
      if (activeColors.value.includes(color)) {
        activeColors.value = []
      } else {
        activeColors.value = [color]
      }
      return
    }

    const hasExclusive = activeColors.value.some(c => exclusive.includes(c))
    if (hasExclusive) {
      activeColors.value = [color]
      return
    }

    const index = activeColors.value.indexOf(color)
    if (index > -1) {
      activeColors.value.splice(index, 1)
    } else {
      activeColors.value.push(color)
    }
  }

  function toggleRarity(r) {
    const index = activeRarities.value.indexOf(r)
    if (index > -1) {
      activeRarities.value.splice(index, 1)
    } else {
      activeRarities.value.push(r)
    }
  }

  function toggleMV(mv) {
    const index = activeMVs.value.indexOf(mv)
    if (index > -1) {
      activeMVs.value.splice(index, 1)
    } else {
      activeMVs.value.push(mv)
    }
  }

  function toggleMechanic(mechId) {
    const index = activeMechanics.value.indexOf(mechId)
    if (index > -1) {
      activeMechanics.value.splice(index, 1)
    } else {
      activeMechanics.value.push(mechId)
    }
  }

  function toggleOnlyWithNotes() {
    onlyWithNotes.value = !onlyWithNotes.value
  }

  function resetFilters() {
    searchText.value = ''
    activeRarities.value = []
    typeText.value = ''
    activeColors.value = []
    activeMVs.value = []
    activeMechanics.value = []
    onlyWithNotes.value = false
  }

  return {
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
  }
}
