// The band's layout: parts kept by priority as the band narrows. Pure, no engine.

/** One run of text in the band, with no spaces of its own: the band puts them in. */
export type Piece = { t: string; color?: string; dim?: boolean; bold?: boolean }
/** One part of the band; the lower `prio`, the longer it stays as the band narrows. */
export type Segment = { key: string; prio: number; pieces: Piece[]; /** A shorter way to say it, used when the full parts do not all fit. */ short?: Piece[] }

/** Between parts, as the status line joins its fields. Inside a part, pieces stand one space apart. */
export const SEP = ' · '
export const GAP = ' '

export const widthOf = (s: Segment): number =>
  s.pieces.reduce((n, p) => n + p.t.length, 0) + GAP.length * Math.max(0, s.pieces.length - 1)

const widthAll = (segs: Iterable<Segment>): number => {
  let n = 0
  let i = 0
  for (const s of segs) n += widthOf(s) + (i++ > 0 ? SEP.length : 0)
  return n
}

/**
 * The parts that fit in `columns` with `reserve` kept free (the Details
 * button), in their reading order, taken strictly by priority. The part with
 * the lowest priority is always drawn: when it does not fit beside the
 * reserve, the reserve goes (`withReserve` false), and when it does not fit
 * at all the surface clips it.
 *
 * A part is said shorter only to keep a part at least as important as it:
 * a less important part (the account) drops before a limit loses its reset
 * time, and among the parts that may go short the least important goes first.
 */
export const fit = (segs: readonly Segment[], columns: number, reserve: number): { shown: Segment[]; withReserve: boolean } => {
  const byPrio = [...segs].sort((a, b) => a.prio - b.prio)
  const first = byPrio[0]
  if (!first) return { shown: [], withReserve: true }
  const withReserve = widthOf(first) <= columns - reserve
  const room = withReserve ? columns - reserve : columns
  // Reading order is kept by the map's insertion order, re-sorted at the end.
  let kept = new Map<string, Segment>([[first.key, first]])
  for (const s of byPrio.slice(1)) {
    const before = kept
    kept = new Map(before)
    kept.set(s.key, s)
    if (widthAll(kept.values()) <= room) continue
    const shortenable = [...kept.values()].filter(x => x.short && x.prio >= s.prio).reverse().sort((a, b) => b.prio - a.prio)
    for (const x of shortenable) {
      kept.set(x.key, { ...x, pieces: x.short! })
      if (widthAll(kept.values()) <= room) break
    }
    // Strictly by priority: a part that does not fit even so ends the band, and nothing was shortened for it.
    if (widthAll(kept.values()) > room) {
      kept = before
      break
    }
  }
  return { shown: segs.filter(s => kept.has(s.key)).map(s => kept.get(s.key)!), withReserve }
}

/** A part's pieces with the single spaces between them, as the band draws them. */
export const spaced = (pieces: readonly Piece[]): Piece[] =>
  pieces.flatMap((p, i) => (i === 0 ? [p] : [{ t: GAP }, p]))
