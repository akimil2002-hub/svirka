// Pretvara tekst s akordima IZNAD riječi u ChordPro.
// Primjer:
//   Am        Dm
//   Svjetla se gase
// postaje: [Am]Svjetla se [Dm]gase

const CHORD = /^\(?[A-H](?:#|b|♯|♭)?(?:m(?!aj)|min|maj|dim|aug|sus|add|M)?\d*(?:(?:maj|sus|add|dim|aug|b|#|\+|-)?\d+)*(?:\/[A-H](?:#|b|♯|♭)?)?\)?$/
const EXTRA = /^(?:\||\|\||x\d+|\d+x|-+|\/|%|N\.C\.|\(x\d+\))$/i

export function isChordToken(t: string): boolean {
  return CHORD.test(t)
}

export function isChordLine(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) return false
  const chords = tokens.filter(isChordToken).length
  const extras = tokens.filter((t) => EXTRA.test(t)).length
  return chords > 0 && chords + extras === tokens.length
}

const SECTION = /^\s*[[(]?\s*(refren|strofa|chorus|verse|intro|outro|bridge|most|pre-?refren|pre-?chorus|solo|kraj|instrumental|interlude|ref\.?|r\.?)\s*\d*\s*[\])]?\s*:?\s*$/i

function chordsAt(line: string): { col: number; chord: string }[] {
  const out: { col: number; chord: string }[] = []
  const re = /\S+/g
  let m: RegExpExecArray | null
  while ((m = re.exec(line))) {
    if (isChordToken(m[0])) out.push({ col: m.index, chord: m[0].replace(/[()]/g, '') })
  }
  return out
}

function merge(chordLine: string, lyric: string): string {
  const chords = chordsAt(chordLine)
  const inside = chords.filter((c) => c.col < lyric.length)
  const after = chords.filter((c) => c.col >= lyric.length)
  let text = lyric
  // od kraja prema početku, da se pozicije ne pomjeraju
  for (const { col, chord } of [...inside].reverse()) {
    let at = col
    // akord iznad razmaka: pomjeri ga na početak sljedeće riječi
    while (at < text.length && text[at] === ' ' && at - col < 3) at++
    if (at >= text.length || text[at] === ' ') at = col
    text = text.slice(0, at) + `[${chord}]` + text.slice(at)
  }
  text = text.trimEnd()
  if (after.length) text += ' ' + after.map((c) => `[${c.chord}]`).join(' ')
  return text
}

export function looksLikeChordPro(src: string): boolean {
  return /\[[A-H][^\]]{0,8}\]/.test(src) || /^\s*\{[a-z_]+/im.test(src)
}

export function chordsOverLyricsToChordPro(src: string): string {
  const lines = src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n')
  const out: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\s+$/, '')
    if (SECTION.test(line)) {
      const name = line.trim().replace(/^[[(]|[\])]?:?$/g, '').trim()
      out.push(`{comment: ${name.charAt(0).toUpperCase()}${name.slice(1)}}`)
      continue
    }
    if (isChordLine(line)) {
      const next = lines[i + 1]?.replace(/\s+$/, '') ?? ''
      if (next.trim() && !isChordLine(next) && !SECTION.test(next)) {
        out.push(merge(line, next))
        i++
      } else {
        out.push(chordsAt(line).map((c) => `[${c.chord}]`).join(' '))
      }
      continue
    }
    out.push(line)
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

// Prvi akord u pjesmi, kao prijedlog tonaliteta
export function guessKey(chordpro: string): string | null {
  const m = chordpro.match(/\[([A-H](?:#|b)?m?)[^\]]*\]/)
  return m ? m[1] : null
}
