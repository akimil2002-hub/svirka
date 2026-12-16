import { describe, expect, it } from 'vitest'
import { chordsOverLyricsToChordPro, guessKey, isChordLine } from './convert'
import { parseChordPro } from './chordpro'

describe('isChordLine', () => {
  it('prepoznaje akorde', () => {
    expect(isChordLine('Am      Dm   G7  C/E')).toBe(true)
    expect(isChordLine('Hm  F#m  Bbmaj7 Esus4 | x2')).toBe(true)
  })
  it('tekst nije akord', () => {
    expect(isChordLine('A ja samo ruke podignem')).toBe(false)
    expect(isChordLine('Ej da sam musko')).toBe(false)
    expect(isChordLine('')).toBe(false)
  })
})

describe('chordsOverLyricsToChordPro', () => {
  it('stavlja akorde na pravo mjesto', () => {
    const src = 'Am        Dm\nSvjetla se gase'
    expect(chordsOverLyricsToChordPro(src)).toBe('[Am]Svjetla se [Dm]gase')
  })
  it('akord iza kraja reda', () => {
    expect(chordsOverLyricsToChordPro('C        G\nnoć')).toBe('[C]noć [G]')
  })
  it('sekcije i red samo s akordima', () => {
    const src = 'Intro:\nAm  Dm  E\n\nRefren\nF     G\nPjevaj sad'
    expect(chordsOverLyricsToChordPro(src)).toBe(
      '{comment: Intro}\n[Am] [Dm] [E]\n\n{comment: Refren}\n[F]Pjevaj [G]sad',
    )
  })
  it('obični tekst ostaje', () => {
    expect(chordsOverLyricsToChordPro('A ja samo ruke podignem')).toBe('A ja samo ruke podignem')
  })
  it('rezultat se može prikazati', () => {
    const lines = parseChordPro(chordsOverLyricsToChordPro('Am   Dm\nTekst ovdje'))
    expect(lines[0]).toMatchObject({ kind: 'lyrics' })
  })
})

describe('guessKey', () => {
  it('uzima prvi akord', () => {
    expect(guessKey('{comment: Intro}\n[Am7]la [Dm]la')).toBe('Am')
    expect(guessKey('bez akorda')).toBeNull()
  })
})
