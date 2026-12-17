import { ref, computed } from 'vue'
import { determineColorClass, getCardColors, calculateCMC } from '@/utils/cardUtils'

export function useFilters(cards, allCards) {
  const searchText = ref('')
  const activeRarities = ref([])
  const typeText = ref('')
  const activeColors = ref([])
  const activeMVs = ref([])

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
    const backMap = backFaceById.value

    return cards.value.filter(card => {
      if (card.isBackFace) return false

      let matchSearch = searchLower === '' ||
        card.name.toLowerCase().includes(searchLower) ||
        (card.text || []).join(' ').toLowerCase().includes(searchLower)

      if (!matchSearch && card.hasBackFace) {
        const back = backMap.get(card.id)
        if (back) {
          matchSearch = back.name.toLowerCase().includes(searchLower) ||
            (back.text || []).join(' ').toLowerCase().includes(searchLower)
        }
      }
      if (!matchSearch) return false

      if (hasRarityFilter && !activeRarities.value.includes(card.rarity)) {
        return false
      }

      if (typeLower !== '' && !(card.type || '').toLowerCase().includes(typeLower)) {
        return false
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

      return true
    })
  })

  function toggleColor(color) {
    // Exclusive categories that CLEAR others when selected?
    // User wants Gold to mix.
    // Let's keep Land and Artifact exclusive for now as they represent "Types" vs "Colors".
    const exclusive = ['Land', 'Artifact']

    // If clicking an exclusive type
    if (exclusive.includes(color)) {
      if (activeColors.value.includes(color)) {
        activeColors.value = []
      } else {
        // Clear all filters, set this exclusive one
        activeColors.value = [color]
      }
      return
    }

    // If clicking a Basic Color or Gold
    // First, clear any exclusive types (Land/Artifact) if strictly switching?
    // Or just remove them.
    const hasExclusive = activeColors.value.some(c => exclusive.includes(c))
    if (hasExclusive) {
      // If we were in Land mode, and click W -> Switch to W (clear Land)
      activeColors.value = [color]
      return
    }

    // Standard Toggle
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

  function resetFilters() {
    searchText.value = ''
    activeRarities.value = []
    typeText.value = ''
    activeColors.value = []
    activeMVs.value = []
  }

  return {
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
  }
}
