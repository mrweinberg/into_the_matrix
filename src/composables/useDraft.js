import { reactive, computed, toRefs } from 'vue'
import { generateBoosterPackData } from '@/utils/boosterLogic'
import { calculateCMC, determineColorClass } from '@/utils/cardUtils'
import { DraftBot } from '@/utils/draftBots'

export function useDraft(allCards) {
  const state = reactive({
    active: false,
    round: 1,
    pick: 1,
    packs: [],
    pool: [],
    bots: [], // Array of 7 DraftBot instances
    botRecap: [], // Persisted summary after draft ends
    history: [], // Undo snapshots for current round
    isReviewingPool: false,
    isOpen: false
  })

  const currentPack = computed(() => state.packs[0] || [])

  const passDirection = computed(() =>
    state.round === 2 ? 'right' : 'left'
  )

  const canUndo = computed(() => state.active && state.history.length > 0)

  const sortedPool = computed(() => {
    return [...state.pool].sort((a, b) => {
      const cmcA = calculateCMC(a.cost)
      const cmcB = calculateCMC(b.cost)
      if (cmcA !== cmcB) return cmcA - cmcB
      return determineColorClass(a).localeCompare(determineColorClass(b))
    })
  })

  function buildBotRecap() {
    return state.bots.map((bot, idx) => ({
      seat: idx + 2,
      colors: [...bot.archetype],
      colorCounts: { ...bot.colors },
      poolCount: bot.pool.length,
      rares: bot.pool.filter(c => c.rarity === 'Rare' || c.rarity === 'Mythic').map(c => c.name)
    }))
  }

  function startDraft() {
    state.active = true
    state.round = 1
    state.pick = 1
    state.packs = []
    state.pool = []
    state.bots = []
    state.botRecap = []
    state.history = []
    state.isReviewingPool = false
    state.isOpen = true

    // Initialize 7 bots
    for (let i = 0; i < 7; i++) {
      state.bots.push(new DraftBot(i))
    }

    // Generate 8 packs (User + 7 Bots)
    // Index 0 is User's pack
    for (let i = 0; i < 8; i++) {
      state.packs.push(generateBoosterPackData(allCards.value))
    }
  }

  function snapshotState() {
    return {
      round: state.round,
      pick: state.pick,
      packs: state.packs.map(p => [...p]),
      pool: [...state.pool],
      bots: state.bots.map(b => b.toJSON())
    }
  }

  function pickCard(cardId) {
    if (!state.packs[0] || state.packs[0].length === 0) return
    const cardIndex = state.packs[0].findIndex(c => (c.pickId || c.id) === cardId)
    if (cardIndex === -1) return

    // Save undo snapshot (capped to last 15 picks to keep memory tiny)
    state.history.push(snapshotState())
    if (state.history.length > 15) {
      state.history.shift()
    }

    // 1. User picks card
    state.pool.push(state.packs[0][cardIndex])
    state.packs[0].splice(cardIndex, 1)

    // 2. Bots pick from their packs (indices 1-7)
    for (let i = 1; i < 8; i++) {
      const botIndex = i - 1
      const pack = state.packs[i]
      if (pack.length > 0) {
        const pickedIndex = state.bots[botIndex].pick(pack)
        if (pickedIndex !== -1) {
          pack.splice(pickedIndex, 1)
        }
      }
    }

    // 3. Rotate packs
    if (state.round === 2) {
      const last = state.packs.pop()
      state.packs.unshift(last)
    } else {
      const first = state.packs.shift()
      state.packs.push(first)
    }

    state.pick++

    // Check for round/draft end
    if (state.packs[0].length === 0) {
      if (state.round === 3) {
        endDraft()
      } else {
        state.round++
        state.pick = 1
        state.packs = []
        state.history = []
        for (let i = 0; i < 8; i++) {
          state.packs.push(generateBoosterPackData(allCards.value))
        }
      }
    }
  }

  function undoLastPick() {
    if (!state.active || state.history.length === 0) return false
    const prev = state.history.pop()
    state.round = prev.round
    state.pick = prev.pick
    state.packs = prev.packs
    state.pool = prev.pool
    state.bots = prev.bots.map(b => DraftBot.fromJSON(b))
    return true
  }

  function serializeDraftState() {
    if (!state.active) return null
    return {
      inProgress: true,
      round: state.round,
      pick: state.pick,
      packs: state.packs,
      bots: state.bots.map(b => b.toJSON())
    }
  }

  function restoreDraftState(savedPool, draftMeta) {
    if (!draftMeta || !draftMeta.inProgress || !Array.isArray(draftMeta.packs)) return false
    state.pool = Array.isArray(savedPool) ? [...savedPool] : []
    state.round = draftMeta.round || 1
    state.pick = draftMeta.pick || 1
    state.packs = draftMeta.packs.map(p => [...p])
    state.bots = Array.isArray(draftMeta.bots)
      ? draftMeta.bots.map(b => DraftBot.fromJSON(b))
      : Array.from({ length: 7 }, (_, i) => new DraftBot(i))
    state.history = []
    state.botRecap = []
    state.active = true
    state.isReviewingPool = false
    state.isOpen = true
    return true
  }

  function endDraft() {
    state.botRecap = buildBotRecap()
    state.active = false
    state.isReviewingPool = true
    state.history = []
  }

  function closeDraft() {
    state.isOpen = false
    state.active = false
    state.isReviewingPool = false
    state.bots = [] // Reset bots
    state.history = []
  }

  function downloadDeck() {
    const text = state.pool.map(c => `1 ${c.name}`).join('\n')
    const blob = new Blob([text], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'matrix-draft-deck.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  return {
    ...toRefs(state),
    currentPack,
    passDirection,
    canUndo,
    sortedPool,
    startDraft,
    pickCard,
    undoLastPick,
    serializeDraftState,
    restoreDraftState,
    endDraft,
    closeDraft,
    downloadDeck
  }
}
