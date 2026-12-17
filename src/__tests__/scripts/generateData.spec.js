import { describe, it, expect } from 'vitest'
import path from 'node:path'
import { parseIndicator, parseDesignBible } from '../../../scripts/generate_data.mjs'

describe('generate_data parser', () => {
  describe('parseIndicator', () => {
    it('parses single color names without false substring matches', () => {
      expect(parseIndicator('Digital Avatar (Color Indicator: White)')).toBe('w')
      expect(parseIndicator('Deep-Dive Hacker (Color Indicator: Blue)')).toBe('u')
      expect(parseIndicator('Shadow Agent (Color Indicator: Black)')).toBe('b')
      expect(parseIndicator('Expert Sniper (Color Indicator: Red)')).toBe('r')
      expect(parseIndicator('Overgrown Simulation (Color Indicator: Green)')).toBe('g')
    })

    it('parses multicolor shorthand indicators', () => {
      expect(parseIndicator('Trinity (Color Indicator: R/W)')).toBe('wr')
      expect(parseIndicator('Morpheus (Color Indicator: W/U)')).toBe('wu')
      expect(parseIndicator('Neo (Color Indicator: U/W/R)')).toBe('wur')
    })

    it('returns null when no indicator is present', () => {
      expect(parseIndicator('Plain Card Name')).toBeNull()
    })
  })

  describe('parseDesignBible on MTG INTO THE MATRIX.txt', () => {
    const biblePath = path.resolve(process.cwd(), 'MTG INTO THE MATRIX.txt')
    const { setInfo, cards } = parseDesignBible(biblePath)

    it('matches declared card count and parses all front and back faces', () => {
      const frontFaces = cards.filter(c => !c.isBackFace)
      const backFaces = cards.filter(c => c.isBackFace)

      expect(frontFaces.length).toBe(273)
      expect(Number(setInfo.cardCount)).toBe(frontFaces.length)
      expect(backFaces.length).toBe(20)
      expect(backFaces.every(c => Boolean(c.colorIndicator))).toBe(true)
    })

    it('parses Champion as its own mechanic and omits removed Override', () => {
      const names = setInfo.mechanics.map(m => m.name)
      expect(names.some(n => n.startsWith('Champion'))).toBe(true)
      expect(names.some(n => n.startsWith('Override'))).toBe(false)
    })

    it('assigns C/U/R rarities to nonbasic lands instead of Land rarity', () => {
      const c170 = cards.find(c => c.id === 'C170')
      const u160 = cards.find(c => c.id === 'U160')
      const r150 = cards.find(c => c.id === 'R150')

      expect(c170?.rarity).toBe('Common')
      expect(u160?.rarity).toBe('Uncommon')
      expect(r150?.rarity).toBe('Rare')
    })

    it('does not leave leading spaces in parsed flavor text', () => {
      const withLeadingSpace = cards.filter(c => c.flavor && c.flavor.startsWith(' '))
      expect(withLeadingSpace).toHaveLength(0)
    })
  })
})
