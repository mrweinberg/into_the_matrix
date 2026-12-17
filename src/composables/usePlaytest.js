import { ref, computed } from 'vue'

export const MATRIX_TOKEN_PRESETS = [
  {
    key: 'gun',
    label: 'Gun Token',
    card: {
      id: 'TOK-GUN',
      name: 'Gun',
      type: 'Token Artifact — Equipment',
      displayType: 'Token Artifact — Equipment',
      rarity: 'Common',
      cost: '',
      text: [
        'Equipped creature gets +1/+0 and has first strike while attacking.',
        'When equipped creature deals combat damage, sacrifice this artifact.',
        'Equip {1}'
      ],
      pt: ''
    }
  },
  {
    key: 'human',
    label: '1/1 Human',
    card: {
      id: 'TOK-HUM',
      name: 'Human',
      type: 'Token Creature — Human',
      displayType: 'Token Creature — Human',
      rarity: 'Common',
      cost: '',
      colorIndicator: 'w',
      text: [],
      pt: '1/1'
    }
  },
  {
    key: 'program',
    label: '1/1 Program (Digital)',
    card: {
      id: 'TOK-PRG',
      name: 'Program Citizen',
      type: 'Token Creature — Program Citizen',
      displayType: 'Token Creature — Program Citizen',
      rarity: 'Common',
      cost: '',
      colorIndicator: 'w',
      text: ['Digital (This creature can block or be blocked only by creatures with digital.)'],
      pt: '1/1'
    }
  },
  {
    key: 'robot',
    label: '2/2 Robot (Menace)',
    card: {
      id: 'TOK-BOT',
      name: 'Robot',
      type: 'Token Artifact Creature — Robot',
      displayType: 'Token Artifact Creature — Robot',
      rarity: 'Common',
      cost: '',
      text: ['Menace'],
      pt: '2/2'
    }
  },
  {
    key: 'treasure',
    label: 'Treasure',
    card: {
      id: 'TOK-TRS',
      name: 'Treasure',
      type: 'Token Artifact — Treasure',
      displayType: 'Token Artifact — Treasure',
      rarity: 'Common',
      cost: '',
      text: ['{T}, Sacrifice this artifact: Add one mana of any color.'],
      pt: ''
    }
  },
  {
    key: 'clue',
    label: 'Clue',
    card: {
      id: 'TOK-CLU',
      name: 'Clue',
      type: 'Token Artifact — Clue',
      displayType: 'Token Artifact — Clue',
      rarity: 'Common',
      cost: '',
      text: ['{2}, Sacrifice this artifact: Draw a card.'],
      pt: ''
    }
  }
]

let _tokenUid = 0

export function usePlaytest() {
  const library = ref([])
  const hand = ref([])
  const battlefield = ref([])
  const graveyard = ref([])
  const exile = ref([])
  const scryCards = ref([])

  const turn = ref(1)
  const life = ref(20)
  const energy = ref(0)
  const mulliganCount = ref(0)
  const hasKept = ref(false)
  const cardsToBottomRemaining = ref(0)
  const isActive = ref(false)

  // Store the original deck for reset
  const originalDeck = ref([])

  const librarySize = computed(() => library.value.length)
  const handSize = computed(() => hand.value.length)
  const battlefieldSize = computed(() => battlefield.value.length)
  const graveyardSize = computed(() => graveyard.value.length)
  const exileSize = computed(() => exile.value.length)
  const needsToBottom = computed(() => hasKept.value && cardsToBottomRemaining.value > 0)

  // Fisher-Yates shuffle
  function shuffle(array) {
    const arr = [...array]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
        ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }

  function resetCardBattlefieldState(card) {
    return {
      ...card,
      tapped: false,
      counters: 0,
      transformed: false
    }
  }

  function startPlaytest(deck, basicLands, basicLandCards) {
    const fullDeck = [...deck]

    if (basicLands && basicLandCards) {
      Object.entries(basicLands).forEach(([type, count]) => {
        for (let i = 0; i < count; i++) {
          fullDeck.push({ ...basicLandCards[type], playtestId: `basic-${type}-${i}` })
        }
      })
    }

    originalDeck.value = fullDeck.map((card, index) => ({
      ...card,
      playtestId: card.playtestId || `card-${index}`,
      tapped: false,
      counters: 0,
      transformed: false,
      isToken: false
    }))

    turn.value = 1
    life.value = 20
    energy.value = 0
    mulliganCount.value = 0
    hasKept.value = false
    cardsToBottomRemaining.value = 0
    hand.value = []
    battlefield.value = []
    graveyard.value = []
    exile.value = []
    scryCards.value = []

    library.value = shuffle(originalDeck.value.map(resetCardBattlefieldState))
    drawCards(7)
    isActive.value = true
  }

  function drawCards(count) {
    const toDraw = Math.min(count, library.value.length)
    for (let i = 0; i < toDraw; i++) {
      hand.value.push(library.value.shift())
    }
  }

  function mulligan() {
    if (mulliganCount.value >= 6) return
    mulliganCount.value++
    library.value = shuffle([...library.value, ...hand.value])
    hand.value = []
    drawCards(7)
  }

  function keepHand() {
    hasKept.value = true
    cardsToBottomRemaining.value = mulliganCount.value
  }

  function putOnBottom(cardIndex) {
    if (cardsToBottomRemaining.value <= 0) return
    if (cardIndex < 0 || cardIndex >= hand.value.length) return
    const card = hand.value.splice(cardIndex, 1)[0]
    library.value.push(card)
    cardsToBottomRemaining.value--
  }

  function drawStep() {
    if (library.value.length === 0) return
    drawCards(1)
  }

  function untapAll() {
    battlefield.value.forEach(card => {
      card.tapped = false
    })
  }

  function nextTurn() {
    turn.value++
    untapAll()
    drawStep()
  }

  function adjustLife(delta) {
    life.value += delta
  }

  function adjustEnergy(delta) {
    energy.value = Math.max(0, energy.value + delta)
  }

  function toggleTap(cardIndex) {
    const card = battlefield.value[cardIndex]
    if (!card) return
    card.tapped = !card.tapped
  }

  function toggleTransform(cardIndex) {
    const card = battlefield.value[cardIndex]
    if (!card || !card.hasBackFace) return
    card.transformed = !card.transformed
  }

  function adjustCounters(cardIndex, delta) {
    const card = battlefield.value[cardIndex]
    if (!card) return
    card.counters = (card.counters || 0) + delta
  }

  // Zone transitions
  function playCard(cardIndex) {
    if (cardIndex < 0 || cardIndex >= hand.value.length) return
    const card = resetCardBattlefieldState(hand.value.splice(cardIndex, 1)[0])
    battlefield.value.push(card)
  }

  function destroyCard(cardIndex) {
    if (cardIndex < 0 || cardIndex >= battlefield.value.length) return
    const card = battlefield.value.splice(cardIndex, 1)[0]
    if (!card.isToken) {
      graveyard.value.push(resetCardBattlefieldState(card))
    }
  }

  function exileFromBattlefield(cardIndex) {
    if (cardIndex < 0 || cardIndex >= battlefield.value.length) return
    const card = battlefield.value.splice(cardIndex, 1)[0]
    if (!card.isToken) {
      exile.value.push(resetCardBattlefieldState(card))
    }
  }

  function discardFromHand(cardIndex) {
    if (cardIndex < 0 || cardIndex >= hand.value.length) return
    const card = hand.value.splice(cardIndex, 1)[0]
    graveyard.value.push(resetCardBattlefieldState(card))
  }

  function exileFromHand(cardIndex) {
    if (cardIndex < 0 || cardIndex >= hand.value.length) return
    const card = hand.value.splice(cardIndex, 1)[0]
    exile.value.push(resetCardBattlefieldState(card))
  }

  function bounceToHand(cardIndex) {
    if (cardIndex < 0 || cardIndex >= battlefield.value.length) return
    const card = battlefield.value.splice(cardIndex, 1)[0]
    if (!card.isToken) {
      hand.value.push(resetCardBattlefieldState(card))
    }
  }

  function returnFromGraveyard(cardIndex) {
    if (cardIndex < 0 || cardIndex >= graveyard.value.length) return
    const card = graveyard.value.splice(cardIndex, 1)[0]
    hand.value.push(resetCardBattlefieldState(card))
  }

  function returnFromGraveyardToBattlefield(cardIndex) {
    if (cardIndex < 0 || cardIndex >= graveyard.value.length) return
    const card = graveyard.value.splice(cardIndex, 1)[0]
    battlefield.value.push(resetCardBattlefieldState(card))
  }

  function exileFromGraveyard(cardIndex) {
    if (cardIndex < 0 || cardIndex >= graveyard.value.length) return
    const card = graveyard.value.splice(cardIndex, 1)[0]
    exile.value.push(resetCardBattlefieldState(card))
  }

  function returnFromExile(cardIndex, destination = 'hand') {
    if (cardIndex < 0 || cardIndex >= exile.value.length) return
    const card = resetCardBattlefieldState(exile.value.splice(cardIndex, 1)[0])
    if (destination === 'battlefield') {
      battlefield.value.push(card)
    } else {
      hand.value.push(card)
    }
  }

  function mill(count = 1) {
    const toMill = Math.min(count, library.value.length)
    for (let i = 0; i < toMill; i++) {
      graveyard.value.push(resetCardBattlefieldState(library.value.shift()))
    }
  }

  function shuffleLibrary() {
    library.value = shuffle(library.value)
  }

  function startScry(count = 1) {
    if (library.value.length === 0) return
    const n = Math.min(count, library.value.length)
    for (let i = 0; i < n; i++) {
      scryCards.value.push(library.value.shift())
    }
  }

  function resolveScryCard(index, destination = 'top') {
    if (index < 0 || index >= scryCards.value.length) return
    const card = scryCards.value.splice(index, 1)[0]
    if (destination === 'bottom') {
      library.value.push(card)
    } else if (destination === 'graveyard') {
      graveyard.value.push(resetCardBattlefieldState(card))
    } else {
      library.value.unshift(card)
    }
  }

  function createToken(presetKey) {
    const preset = MATRIX_TOKEN_PRESETS.find(p => p.key === presetKey)
    if (!preset) return
    battlefield.value.push({
      ...preset.card,
      playtestId: `token-${preset.key}-${++_tokenUid}`,
      tapped: false,
      counters: 0,
      transformed: false,
      isToken: true
    })
  }

  function reset() {
    turn.value = 1
    life.value = 20
    energy.value = 0
    mulliganCount.value = 0
    hasKept.value = false
    cardsToBottomRemaining.value = 0
    hand.value = []
    battlefield.value = []
    graveyard.value = []
    exile.value = []
    scryCards.value = []
    library.value = shuffle(originalDeck.value.map(resetCardBattlefieldState))
    drawCards(7)
  }

  function endPlaytest() {
    isActive.value = false
    library.value = []
    hand.value = []
    battlefield.value = []
    graveyard.value = []
    exile.value = []
    scryCards.value = []
    originalDeck.value = []
    turn.value = 1
    life.value = 20
    energy.value = 0
    mulliganCount.value = 0
    hasKept.value = false
    cardsToBottomRemaining.value = 0
  }

  return {
    library,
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
    isActive,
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
  }
}

