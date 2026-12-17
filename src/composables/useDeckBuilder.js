import { ref, computed } from 'vue'
import { calculateCMC } from '@/utils/cardUtils'

const BASIC_LAND_BY_COLOR = {
    W: 'Plains',
    U: 'Island',
    B: 'Swamp',
    R: 'Mountain',
    G: 'Forest'
}

export const BASIC_LAND_CARDS = {
    Plains: { id: 'PL', name: 'Plains', type: 'Basic Land — Plains', displayType: 'Basic Land — Plains', rarity: 'Land', cost: '', cmc: 0, colorIndicator: 'w', fileName: 'plains.webp', text: ['({T}: Add {W}.)'] },
    Island: { id: 'IS', name: 'Island', type: 'Basic Land — Island', displayType: 'Basic Land — Island', rarity: 'Land', cost: '', cmc: 0, colorIndicator: 'u', fileName: 'island.webp', text: ['({T}: Add {U}.)'] },
    Swamp: { id: 'SW', name: 'Swamp', type: 'Basic Land — Swamp', displayType: 'Basic Land — Swamp', rarity: 'Land', cost: '', cmc: 0, colorIndicator: 'b', fileName: 'swamp.webp', text: ['({T}: Add {B}.)'] },
    Mountain: { id: 'MO', name: 'Mountain', type: 'Basic Land — Mountain', displayType: 'Basic Land — Mountain', rarity: 'Land', cost: '', cmc: 0, colorIndicator: 'r', fileName: 'mountain.webp', text: ['({T}: Add {R}.)'] },
    Forest: { id: 'FO', name: 'Forest', type: 'Basic Land — Forest', displayType: 'Basic Land — Forest', rarity: 'Land', cost: '', cmc: 0, colorIndicator: 'g', fileName: 'forest.webp', text: ['({T}: Add {G}.)'] }
}

/**
 * Count colored mana pips across an array of cards.
 * Hybrid symbols like {R/W} contribute 0.5 to each of their colors.
 */
export function countManaPips(cards) {
    const pips = { W: 0, U: 0, B: 0, R: 0, G: 0 }
    for (const card of cards || []) {
        const symbols = (card.cost || '').match(/\{[^{}]+\}/g) || []
        for (const sym of symbols) {
            const inner = sym.slice(1, -1).toUpperCase()
            const matched = ['W', 'U', 'B', 'R', 'G'].filter(c => inner.includes(c))
            if (matched.length === 1) {
                pips[matched[0]] += 1
            } else if (matched.length > 1) {
                const weight = 1 / matched.length
                matched.forEach(c => { pips[c] += weight })
            }
        }
    }
    return pips
}

export function useDeckBuilder(initialPool = [], initialDeck = null, initialBasicLands = null) {
    // initialPool should already have deck cards filtered out when restoring
    const pool = ref([...initialPool])
    const mainDeck = ref(initialDeck ? [...initialDeck] : [])
    const basicLands = ref(initialBasicLands ? { ...initialBasicLands } : {
        Plains: 0,
        Island: 0,
        Swamp: 0,
        Mountain: 0,
        Forest: 0
    })

    const basicLandCards = BASIC_LAND_CARDS

    const addToDeck = (cardId) => {
        const cardIndex = pool.value.findIndex(c => c.id === cardId)
        if (cardIndex !== -1) {
            mainDeck.value.push(pool.value[cardIndex])
            pool.value.splice(cardIndex, 1)
        }
    }

    const removeFromDeck = (cardIndex) => {
        if (cardIndex < 0 || cardIndex >= mainDeck.value.length) return
        const card = mainDeck.value[cardIndex]
        pool.value.push(card)
        mainDeck.value.splice(cardIndex, 1)
    }

    const addBasicLand = (type) => {
        if (basicLands.value[type] !== undefined) {
            basicLands.value[type]++
        }
    }

    const removeBasicLand = (type) => {
        if (basicLands.value[type] > 0) {
            basicLands.value[type]--
        }
    }

    const clearDeck = () => {
        if (mainDeck.value.length > 0) {
            pool.value.push(...mainDeck.value)
            mainDeck.value = []
        }
        basicLands.value = { Plains: 0, Island: 0, Swamp: 0, Mountain: 0, Forest: 0 }
    }

    /**
     * Auto-suggest basic land counts to reach targetDeckSize (default 40 for Limited)
     * proportional to colored mana pips in mainDeck.
     */
    const suggestBasicLands = (targetDeckSize = 40) => {
        const needed = Math.max(0, targetDeckSize - mainDeck.value.length)
        const result = { Plains: 0, Island: 0, Swamp: 0, Mountain: 0, Forest: 0 }

        if (needed === 0) {
            basicLands.value = result
            return result
        }

        const pips = countManaPips(mainDeck.value)
        const activeColors = Object.entries(pips).filter(([, count]) => count > 0)
        const totalPips = activeColors.reduce((sum, [, count]) => sum + count, 0)

        if (totalPips === 0) {
            basicLands.value = result
            return result
        }

        // Largest-remainder allocation with minimum 1 land per active color when possible
        const exact = activeColors.map(([color, count]) => {
            const raw = (count / totalPips) * needed
            const base = Math.floor(raw)
            return { color, raw, base, remainder: raw - base }
        })

        let allocated = exact.reduce((sum, item) => sum + item.base, 0)
        // Ensure every color with pips gets at least 1 land if needed >= activeColors.length
        if (needed >= exact.length) {
            for (const item of exact) {
                if (item.base === 0) {
                    item.base = 1
                    item.remainder = -1
                    allocated++
                }
            }
            // If minimum-1 bump overshot needed, trim from largest
            while (allocated > needed) {
                const largest = exact.filter(e => e.base > 1).sort((a, b) => b.base - a.base)[0]
                if (!largest) break
                largest.base--
                allocated--
            }
        }

        let remaining = needed - allocated
        const byRemainder = [...exact].sort((a, b) => b.remainder - a.remainder)
        for (let i = 0; i < remaining; i++) {
            byRemainder[i % byRemainder.length].base++
        }

        for (const item of exact) {
            result[BASIC_LAND_BY_COLOR[item.color]] = item.base
        }

        basicLands.value = result
        return result
    }

    const groupedPool = computed(() => {
        const groups = new Map()
        pool.value.forEach(card => {
            if (!groups.has(card.name)) {
                groups.set(card.name, { ...card, count: 0, ids: [] })
            }
            const g = groups.get(card.name)
            g.count++
            g.ids.push(card.id)
        })
        return Array.from(groups.values())
    })

    const deckByCMC = computed(() => {
        const groups = {
            '0': [],
            '1': [],
            '2': [],
            '3': [],
            '4': [],
            '5+': [],
            'Lands': []
        }

        // Helper to group items within a category
        const groupItems = (items) => {
            const grouped = new Map()
            items.forEach(item => {
                const key = item.isBasic ? item.basicType : item.name
                if (!grouped.has(key)) {
                    grouped.set(key, { ...item, count: 0, deckIndexes: [] })
                }
                const g = grouped.get(key)
                g.count++
                if (!item.isBasic) g.deckIndexes.push(item.deckIndex)
            })
            return Array.from(grouped.values())
        }

        const rawGroups = {
            '0': [], '1': [], '2': [], '3': [], '4': [], '5+': [], 'Lands': []
        }

        // Add normal cards
        mainDeck.value.forEach((card, index) => {
            const isLand = card.type.toLowerCase().includes('land')
            if (isLand) {
                rawGroups['Lands'].push({ ...card, deckIndex: index })
            } else {
                const cmc = calculateCMC(card.cost)
                const key = cmc >= 5 ? '5+' : cmc.toString()
                if (rawGroups[key]) {
                    rawGroups[key].push({ ...card, deckIndex: index })
                } else {
                    rawGroups['5+'].push({ ...card, deckIndex: index })
                }
            }
        })

        // Add basic lands to Lands group (preserve full `type: 'Basic Land — ...'`)
        Object.entries(basicLands.value).forEach(([basicType, count]) => {
            for (let i = 0; i < count; i++) {
                rawGroups['Lands'].push({ ...basicLandCards[basicType], isBasic: true, basicType })
            }
        })

        // Group the results
        Object.keys(groups).forEach(key => {
            groups[key] = groupItems(rawGroups[key])
        })

        return groups
    })

    const totalMainCount = computed(() => {
        const basicsCount = Object.values(basicLands.value).reduce((a, b) => a + b, 0)
        return mainDeck.value.length + basicsCount
    })

    const getDeckCardsWithBasics = () => {
        const cards = [...mainDeck.value]
        Object.entries(basicLands.value).forEach(([type, count]) => {
            for (let i = 0; i < count; i++) {
                cards.push({ ...basicLandCards[type] })
            }
        })
        return cards
    }

    const formatDeckList = () => {
        const counts = new Map()

        // Count non-basic cards
        mainDeck.value.forEach(c => {
            counts.set(c.name, (counts.get(c.name) || 0) + 1)
        })

        // Add basics
        Object.entries(basicLands.value).forEach(([type, count]) => {
            if (count > 0) {
                counts.set(type, (counts.get(type) || 0) + count)
            }
        })

        let text = ''
        counts.forEach((count, name) => {
            text += `${count} ${name}\n`
        })
        return text
    }

    const exportDeck = () => {
        const text = formatDeckList()
        const blob = new Blob([text], { type: 'text/plain' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'matrix-deck.txt'
        a.click()
        URL.revokeObjectURL(url)
    }

    return {
        pool,
        groupedPool,
        mainDeck,
        basicLands,
        basicLandCards,
        addToDeck,
        removeFromDeck,
        addBasicLand,
        removeBasicLand,
        clearDeck,
        suggestBasicLands,
        deckByCMC,
        totalMainCount,
        getDeckCardsWithBasics,
        formatDeckList,
        exportDeck
    }
}
