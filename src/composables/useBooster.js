import { ref } from 'vue'
import { generateBoosterPackData, sortPackByRarity } from '@/utils/boosterLogic'

export function useBooster(allCards) {
  const currentPack = ref([])
  const isOpen = ref(false)
  const packCount = ref(0)

  function openPack() {
    currentPack.value = sortPackByRarity(generateBoosterPackData(allCards.value))
    packCount.value++
    isOpen.value = true
  }

  function closePack() {
    isOpen.value = false
  }

  return {
    currentPack,
    isOpen,
    packCount,
    openPack,
    closePack
  }
}
