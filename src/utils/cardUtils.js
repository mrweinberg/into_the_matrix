export function determineColorClass(card) {
  if ((card.type || '').toLowerCase().includes("land")) return "Land"
  const colors = getCardColors(card)
  if (colors.length > 1) return "Gold"
  if (colors.length === 0) return "Artifact"

  return colors[0]
}

/**
 * Extract unique color symbols (W, U, B, R, G) from a mana cost string,
 * including colors inside hybrid symbols like {R/W} or {G/U}.
 */
export function extractColorsFromCost(cost) {
  if (!cost) return []
  const found = new Set()
  const symbols = cost.match(/{[^{}]+}/g) || []
  for (const sym of symbols) {
    const inner = sym.replace(/[{}]/g, '')
    for (const color of ['W', 'U', 'B', 'R', 'G']) {
      if (inner.includes(color)) found.add(color)
    }
  }
  return Array.from(found)
}

export function isDigital(card) {
  return (card.text || []).some(line => line.startsWith('Digital'))
}

export function calculateCMC(cost) {
  if (!cost) return 0
  let cmc = 0
  const symbols = cost.match(/{[^{}]+}/g) || []
  symbols.forEach(sym => {
    const inner = sym.replace(/[{}]/g, '')
    if (!isNaN(parseInt(inner))) {
      cmc += parseInt(inner)
    } else if (!inner.includes('X')) {
      cmc += 1
    }
  })
  return cmc
}

export function getCardColorIdentity(card) {
  if ((card.type || '').toLowerCase().includes('land')) return 7
  const colors = getCardColors(card)

  if (colors.length > 1) return 5  // Gold
  if (colors.length === 0) return 6 // Colorless
  const order = { W: 0, U: 1, B: 2, R: 3, G: 4 }
  return order[colors[0]] ?? 6
}

export function getCardColors(card) {
  const colors = new Set(extractColorsFromCost(card?.cost))

  if (card?.colorIndicator) {
    const indicator = card.colorIndicator.toLowerCase()
    if (indicator.includes('w')) colors.add('W')
    if (indicator.includes('u')) colors.add('U')
    if (indicator.includes('b')) colors.add('B')
    if (indicator.includes('r')) colors.add('R')
    if (indicator.includes('g')) colors.add('G')
  }
  return Array.from(colors)
}

const raritySort = { Mythic: 0, Rare: 1, Uncommon: 2, Common: 3, Land: 4 }

function getRarityRank(rarity) {
  if (!rarity) return 3
  if (raritySort[rarity] !== undefined) return raritySort[rarity]
  const normalized = rarity.charAt(0).toUpperCase() + rarity.slice(1).toLowerCase()
  return raritySort[normalized] ?? 3
}

export function sortCards(cards, criteria = 'color', direction = 'asc') {
  const multiplier = direction === 'desc' ? -1 : 1

  return [...cards].sort((a, b) => {
    let result = 0

    switch (criteria) {
      case 'name':
        result = a.name.localeCompare(b.name)
        break
      case 'code':
        result = a.id.localeCompare(b.id)
        break
      case 'rarity': {
        const rA = getRarityRank(a.rarity)
        const rB = getRarityRank(b.rarity)
        if (rA !== rB) result = rA - rB
        break
      }
      case 'mana': {
        const mvA = calculateCMC(a.cost)
        const mvB = calculateCMC(b.cost)
        if (mvA !== mvB) result = mvA - mvB
        break
      }
      case 'color':
      default: {
        const cA = getCardColorIdentity(a)
        const cB = getCardColorIdentity(b)
        if (cA !== cB) {
          result = cA - cB
        } else {
          // Secondary sort for color is usually Rarity then CMC then Name
          // These secondary sorts should typically ALWAYS be consistently ordered,
          // OR they should flip with the primary sort?
          // Usually primary sort flips, secondary sort stays same or flips too.
          // Let's apply multiplier to the WHOLE result for now.
          const rA = getRarityRank(a.rarity)
          const rB = getRarityRank(b.rarity)
          if (rA !== rB) {
            result = rA - rB
          } else {
            const mvA = calculateCMC(a.cost)
            const mvB = calculateCMC(b.cost)
            if (mvA !== mvB) result = mvA - mvB
          }
        }
        break
      }
    }

    if (result === 0) {
      // Tie-breaker: Name (always ascending usually, but let's follow direction for consistency)
      result = a.name.localeCompare(b.name)
    }

    return result * multiplier
  })
}
