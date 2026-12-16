// Jednostavan ChordPro parser: [Am]tekst, {title:}, {comment:}, {start_of_chorus}/{end_of_chorus}

export type Segment = { chord: string | null; text: string }
export type Line =
  | { kind: 'lyrics'; segments: Segment[]; chorus: boolean }
  | { kind: 'comment'; text: string }
  | { kind: 'empty' }

const DIRECTIVE = /^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}$/i

export function parseChordPro(src: string): Line[] {
  const out: Line[] = []
  let chorus = false
  for (const raw of src.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd()
    const d = line.trim().match(DIRECTIVE)
    if (d) {
      const name = d[1].toLowerCase()
      const val = d[2] ?? ''
      if (name === 'start_of_chorus' || name === 'soc') {
        chorus = true
        out.push({ kind: 'comment', text: val || 'Refren' })
      } else if (name === 'end_of_chorus' || name === 'eoc') {
        chorus = false
      } else if (name === 'comment' || name === 'c' || name === 'ci') {
        out.push({ kind: 'comment', text: val })
      }
      // title, artist, key i ostalo ne crtamo u tekstu
      continue
    }
    if (line.trim() === '') {
      out.push({ kind: 'empty' })
      continue
    }
    out.push({ kind: 'lyrics', segments: splitChords(line), chorus })
  }
  // bez praznih redova na početku i kraju
  while (out[0]?.kind === 'empty') out.shift()
  while (out[out.length - 1]?.kind === 'empty') out.pop()
  return out
}

function splitChords(line: string): Segment[] {
  const segs: Segment[] = []
  const re = /\[([^\]]*)\]/g
  let last = 0
  let chord: string | null = null
  let m: RegExpExecArray | null
  while ((m = re.exec(line))) {
    const text = line.slice(last, m.index)
    if (text || chord !== null) segs.push({ chord, text })
    chord = m[1].trim()
    last = m.index + m[0].length
  }
  segs.push({ chord, text: line.slice(last) })
  return segs.filter((s, i) => i > 0 || s.text || s.chord)
}
