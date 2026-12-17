import { describe, it, expect, beforeEach } from 'vitest'
import { useCardNotes } from '@/composables/useCardNotes'

describe('useCardNotes', () => {
  beforeEach(() => {
    const { clearAllNotes } = useCardNotes()
    clearAllNotes()
  })

  it('sets, retrieves, and deletes notes cleanly', () => {
    const { setNote, getNote, hasNote, noteCount, deleteNote } = useCardNotes()

    setNote('C001', '  Needs playtesting  ', 'yellow')
    expect(hasNote('C001')).toBe(true)
    expect(getNote('C001')?.text).toBe('Needs playtesting')
    expect(getNote('C001')?.badge).toBe('yellow')
    expect(noteCount.value).toBe(1)

    deleteNote('C001')
    expect(hasNote('C001')).toBe(false)
    expect(noteCount.value).toBe(0)
  })

  it('rejects non-object JSON in importNotes', () => {
    const { importNotes, noteCount } = useCardNotes()

    expect(importNotes('[]')).toBe(false)
    expect(importNotes('"hello"')).toBe(false)
    expect(importNotes('null')).toBe(false)
    expect(importNotes('{invalid')).toBe(false)
    expect(noteCount.value).toBe(0)

    expect(importNotes(JSON.stringify({ C001: { text: 'Valid', badge: 'green', updatedAt: 1 } }))).toBe(true)
    expect(noteCount.value).toBe(1)
  })
})
