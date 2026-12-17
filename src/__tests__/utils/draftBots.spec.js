import { describe, it, expect } from 'vitest'
import { DraftBot } from '@/utils/draftBots'

describe('DraftBot', () => {
  it('does not include unpicked zero-count colors in archetype', () => {
    const bot = new DraftBot(0)

    bot.updateState({ id: 'C01', name: 'Artifact', cost: '{2}', type: 'Artifact', rarity: 'Common' })
    expect(bot.archetype).toEqual([])

    bot.updateState({ id: 'R01', name: 'Red Bomb', cost: '{2}{R}', type: 'Creature', rarity: 'Rare' })
    expect(bot.archetype).toEqual(['R'])
  })

  it('tracks top two picked colors accurately including hybrid/gold cards', () => {
    const bot = new DraftBot(1)

    bot.updateState({ id: 'R01', name: 'Red 1', cost: '{1}{R}', type: 'Creature', rarity: 'Common' })
    bot.updateState({ id: 'R02', name: 'Red 2', cost: '{2}{R}', type: 'Creature', rarity: 'Common' })
    bot.updateState({ id: 'G01', name: 'RG Gold', cost: '{R}{G}', type: 'Creature', rarity: 'Uncommon' })
    bot.updateState({ id: 'U01', name: 'Blue Splash', cost: '{1}{U}', type: 'Instant', rarity: 'Common' })

    expect(bot.colors.R).toBe(3)
    expect(bot.colors.G).toBe(1)
    expect(bot.colors.U).toBe(1)
    expect(bot.archetype).toHaveLength(2)
    expect(bot.archetype[0]).toBe('R')
  })

  it('picks a valid index from a pack and returns -1 for empty packs', () => {
    const bot = new DraftBot(2)
    expect(bot.pick([])).toBe(-1)

    const pack = [
      { id: 'C01', name: 'Common', cost: '{1}{W}', type: 'Creature', rarity: 'Common' },
      { id: 'M01', name: 'Mythic', cost: '{3}{U}', type: 'Creature', rarity: 'Mythic' }
    ]
    const idx = bot.pick(pack)
    expect(idx).toBe(1)
    expect(bot.pool).toHaveLength(1)
  })
})
