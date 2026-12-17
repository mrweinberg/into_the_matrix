import { getCardColors } from '@/utils/cardUtils'

function getRandom(arr, count) {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, count)
}

function pickUnique(pool, usedIds) {
  const available = pool.filter(c => !usedIds.has(c.id))
  const source = available.length > 0 ? available : pool
  if (source.length === 0) return null
  const picked = source[Math.floor(Math.random() * source.length)]
  usedIds.add(picked.id)
  return picked
}

let _pickUid = 0

export function generateBoosterPackData(allCards) {
  const commons = allCards.filter(c => c.rarity === "Common" && !c.isBackFace)
  const uncommons = allCards.filter(c => c.rarity === "Uncommon" && !c.isBackFace)
  const rares = allCards.filter(c => c.rarity === "Rare" && !c.isBackFace)
  const mythics = allCards.filter(c => c.rarity === "Mythic" && !c.isBackFace)

  const pack = []
  const usedIds = new Set()

  // 8 commons with color collation (guarantee 1 of each WUBRG when available)
  if (commons.length) {
    const targetCommons = Math.min(8, commons.length)
    for (const color of ['W', 'U', 'B', 'R', 'G']) {
      if (pack.length >= targetCommons) break
      const colorCommons = commons.filter(c => {
        const cols = getCardColors(c)
        return cols.length === 1 && cols[0] === color && !usedIds.has(c.id)
      })
      if (colorCommons.length > 0) {
        const chosen = colorCommons[Math.floor(Math.random() * colorCommons.length)]
        pack.push(chosen)
        usedIds.add(chosen.id)
      }
    }

    const remainingCommons = commons.filter(c => !usedIds.has(c.id))
    const needed = targetCommons - pack.length
    if (needed > 0 && remainingCommons.length > 0) {
      for (const c of getRandom(remainingCommons, needed)) {
        pack.push(c)
        usedIds.add(c.id)
      }
    }
  }

  // 3 uncommons
  if (uncommons.length) {
    for (const u of getRandom(uncommons, 3)) {
      pack.push(u)
      usedIds.add(u.id)
    }
  }

  // Rare/Mythic slot (13% mythic chance)
  if (Math.random() > 0.87 && mythics.length > 0) {
    const m = pickUnique(mythics, usedIds)
    if (m) pack.push(m)
  } else if (rares.length > 0) {
    const r = pickUnique(rares, usedIds)
    if (r) pack.push(r)
  }

  // Two Wildcard slots (deduplicated against cards already in pack)
  for (let i = 0; i < 2; i++) {
    const wildcardRoll = Math.random()
    let picked = null
    if (wildcardRoll > 0.95 && mythics.length > 0) {
      picked = pickUnique(mythics, usedIds)
    } else if (wildcardRoll > 0.85 && rares.length > 0) {
      picked = pickUnique(rares, usedIds)
    } else if (wildcardRoll > 0.60 && uncommons.length > 0) {
      picked = pickUnique(uncommons, usedIds)
    } else if (commons.length > 0) {
      picked = pickUnique(commons, usedIds)
    }
    if (picked) pack.push(picked)
  }

  return pack.map(card => ({ ...card, pickId: `pick-${++_pickUid}` }))
}

export const rarityWeights = { Mythic: 4, Rare: 3, Uncommon: 2, Common: 1, Land: 0 }

export function sortPackByRarity(pack) {
  return [...pack].sort((a, b) => rarityWeights[b.rarity] - rarityWeights[a.rarity])
}

export function generateSealedPool(allCards) {
  let pool = []
  for (let i = 0; i < 6; i++) {
    pool.push(...generateBoosterPackData(allCards))
  }
  return pool
}
