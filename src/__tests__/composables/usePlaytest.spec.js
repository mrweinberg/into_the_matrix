import { describe, it, expect } from 'vitest'
import { usePlaytest } from '@/composables/usePlaytest'
import { BASIC_LAND_CARDS } from '@/composables/useDeckBuilder'

function createSampleDeck() {
  const deck = []
  for (let i = 1; i <= 25; i++) {
    deck.push({
      id: `C${String(i).padStart(3, '0')}`,
      name: `Test Creature ${i}`,
      type: 'Creature — Human',
      cost: '{1}{W}',
      hasBackFace: i === 1,
      text: i === 1 ? ['{1}{W}: Jack-in.'] : []
    })
  }
  return deck
}

describe('usePlaytest', () => {
  it('initializes game state with 7 cards in hand, turn 1, life 20, energy 0', () => {
    const pt = usePlaytest()
    pt.startPlaytest(createSampleDeck(), { Plains: 5, Island: 0, Swamp: 0, Mountain: 0, Forest: 0 }, BASIC_LAND_CARDS)

    expect(pt.isActive.value).toBe(true)
    expect(pt.turn.value).toBe(1)
    expect(pt.life.value).toBe(20)
    expect(pt.energy.value).toBe(0)
    expect(pt.handSize.value).toBe(7)
    expect(pt.librarySize.value).toBe(23)
    expect(pt.battlefieldSize.value).toBe(0)
    expect(pt.graveyardSize.value).toBe(0)
    expect(pt.exileSize.value).toBe(0)
  })

  it('handles London mulligan and putting cards on bottom', () => {
    const pt = usePlaytest()
    pt.startPlaytest(createSampleDeck(), {}, BASIC_LAND_CARDS)

    pt.mulligan()
    expect(pt.mulliganCount.value).toBe(1)
    expect(pt.handSize.value).toBe(7)

    pt.keepHand()
    expect(pt.needsToBottom.value).toBe(true)
    expect(pt.cardsToBottomRemaining.value).toBe(1)

    pt.putOnBottom(0)
    expect(pt.needsToBottom.value).toBe(false)
    expect(pt.handSize.value).toBe(6)
    expect(pt.librarySize.value).toBe(19)
  })

  it('tracks tap/untap, counters, DFC transform, life, energy, and nextTurn', () => {
    const pt = usePlaytest()
    const dfcDeck = Array.from({ length: 10 }, (_, i) => ({
      id: `D${i}`,
      name: `Operator ${i}`,
      type: 'Creature — Human',
      hasBackFace: true
    }))
    pt.startPlaytest(dfcDeck, {}, BASIC_LAND_CARDS)
    pt.keepHand()

    pt.playCard(0)
    expect(pt.battlefieldSize.value).toBe(1)
    expect(pt.battlefield.value[0].tapped).toBe(false)

    pt.toggleTap(0)
    expect(pt.battlefield.value[0].tapped).toBe(true)

    pt.toggleTransform(0)
    expect(pt.battlefield.value[0].transformed).toBe(true)

    pt.adjustCounters(0, 2)
    expect(pt.battlefield.value[0].counters).toBe(2)

    pt.adjustLife(-3)
    expect(pt.life.value).toBe(17)

    pt.adjustEnergy(3)
    pt.adjustEnergy(-5)
    expect(pt.energy.value).toBe(0)

    const handBefore = pt.handSize.value
    pt.nextTurn()
    expect(pt.turn.value).toBe(2)
    expect(pt.battlefield.value[0].tapped).toBe(false)
    expect(pt.handSize.value).toBe(handBefore + 1)
  })

  it('supports exile, graveyard reanimation, mill, and scry', () => {
    const pt = usePlaytest()
    pt.startPlaytest(createSampleDeck(), {}, BASIC_LAND_CARDS)
    pt.keepHand()

    pt.playCard(0)
    pt.exileFromBattlefield(0)
    expect(pt.battlefieldSize.value).toBe(0)
    expect(pt.exileSize.value).toBe(1)

    pt.returnFromExile(0, 'battlefield')
    expect(pt.exileSize.value).toBe(0)
    expect(pt.battlefieldSize.value).toBe(1)

    pt.mill(2)
    expect(pt.graveyardSize.value).toBe(2)
    pt.returnFromGraveyardToBattlefield(0)
    expect(pt.graveyardSize.value).toBe(1)
    expect(pt.battlefieldSize.value).toBe(2)

    const libBefore = pt.librarySize.value
    pt.startScry(2)
    expect(pt.scryCards.value.length).toBe(2)
    expect(pt.librarySize.value).toBe(libBefore - 2)

    pt.resolveScryCard(0, 'top')
    pt.resolveScryCard(0, 'bottom')
    expect(pt.scryCards.value.length).toBe(0)
    expect(pt.librarySize.value).toBe(libBefore)
  })

  it('creates Matrix tokens and removes them cleanly when they leave the battlefield', () => {
    const pt = usePlaytest()
    pt.startPlaytest(createSampleDeck(), {}, BASIC_LAND_CARDS)
    pt.keepHand()

    pt.createToken('gun')
    pt.createToken('robot')
    expect(pt.battlefieldSize.value).toBe(2)
    expect(pt.battlefield.value[0].name).toBe('Gun')
    expect(pt.battlefield.value[0].isToken).toBe(true)

    // Destroying a token removes it without putting it in graveyard
    pt.destroyCard(0)
    expect(pt.battlefieldSize.value).toBe(1)
    expect(pt.graveyardSize.value).toBe(0)

    // Bouncing a token removes it without putting it in hand
    const handBefore = pt.handSize.value
    pt.bounceToHand(0)
    expect(pt.battlefieldSize.value).toBe(0)
    expect(pt.handSize.value).toBe(handBefore)
  })
})
