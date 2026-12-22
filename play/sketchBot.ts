import type { Line } from './catalog.ts'
import { pick } from '../server/games.ts'

function ring(cx: number, cy: number, r: number) {
  return Array.from({ length: 33 }, (_, i) => [
    Math.round(cx + r * Math.cos((i * Math.PI) / 16)),
    Math.round(cy + r * Math.sin((i * Math.PI) / 16)),
  ]).flat()
}
const outline: Record<string, number[]> = {
  circle: ring(300, 180, 125),
  triangle: [300, 40, 455, 300, 145, 300, 300, 40],
  square: [170, 50, 430, 50, 430, 310, 170, 310, 170, 50],
  star: [
    300, 30, 340, 135, 460, 135, 365, 198, 400, 310, 300, 240, 200, 310, 235, 198, 140, 135, 260,
    135, 300, 30,
  ],
  heart: [
    300, 310, 170, 178, 155, 117, 180, 69, 231, 57, 270, 70, 300, 106, 330, 70, 369, 57, 420, 69,
    445, 117, 430, 178, 300, 310,
  ],
}
const stroke = (ink: number, ...points: number[]): Line => ({ ink, size: 6, points })
const drawings: Record<string, Line[]> = {
  house: [
    stroke(0, 172, 161, 172, 306, 427, 306, 427, 161),
    stroke(1, 135, 175, 300, 46, 465, 175, 135, 175),
    stroke(9, 270, 305, 270, 225, 333, 225, 333, 305),
    stroke(4, 202, 200, 244, 200, 244, 244, 202, 244, 202, 200),
    stroke(4, 355, 200, 398, 200, 398, 244, 355, 244, 355, 200),
    stroke(3, 80, 308, 520, 308),
  ],
  fish: [
    stroke(
      4,
      125,
      180,
      195,
      120,
      290,
      104,
      363,
      125,
      418,
      180,
      363,
      235,
      290,
      256,
      195,
      240,
      125,
      180,
    ),
    stroke(7, 415, 178, 501, 118, 476, 180, 501, 243, 415, 178),
    stroke(0, ...ring(204, 164, 10)),
    stroke(4, 235, 130, 252, 179, 235, 222),
    stroke(7, 278, 172, 350, 147, 341, 203, 278, 172),
    stroke(4, ...ring(99, 137, 12)),
    stroke(4, ...ring(71, 96, 17)),
  ],
  sun: [
    stroke(2, ...ring(300, 180, 88)),
    ...Array.from({ length: 10 }, (_, i) => {
      const a = (i * Math.PI) / 5
      return stroke(
        7,
        ...[109, 152].flatMap((r) => [
          Math.round(300 + r * Math.cos(a)),
          Math.round(180 + r * Math.sin(a)),
        ]),
      )
    }),
  ],
  tree: [
    stroke(9, 260, 190, 250, 302, 350, 302, 340, 190),
    stroke(
      3,
      260,
      221,
      196,
      211,
      158,
      176,
      162,
      125,
      202,
      98,
      222,
      56,
      280,
      40,
      344,
      52,
      384,
      90,
      442,
      119,
      443,
      185,
      397,
      221,
      332,
      225,
      260,
      221,
    ),
    stroke(3, 135, 305, 478, 305),
    stroke(1, ...ring(247, 124, 12)),
    stroke(1, ...ring(349, 156, 12)),
    stroke(1, ...ring(315, 85, 12)),
  ],
  snowman: [
    stroke(4, ...ring(300, 235, 96)),
    stroke(4, ...ring(300, 83, 55)),
    stroke(0, ...ring(282, 75, 5)),
    stroke(0, ...ring(318, 75, 5)),
    stroke(7, 296, 86, 354, 100, 296, 103, 296, 86),
    stroke(9, 213, 192, 135, 125),
    stroke(9, 387, 192, 465, 125),
    stroke(0, ...ring(300, 201, 6)),
    stroke(0, ...ring(300, 242, 6)),
  ],
  flower: [
    stroke(3, 300, 183, 300, 320),
    stroke(3, 300, 278, 342, 236, 395, 225, 364, 264, 300, 278),
    stroke(2, ...ring(300, 129, 31)),
    ...Array.from({ length: 6 }, (_, i) =>
      stroke(
        8,
        ...ring(
          Math.round(300 + 62 * Math.cos((i * Math.PI) / 3)),
          Math.round(129 + 62 * Math.sin((i * Math.PI) / 3)),
          32,
        ),
      ),
    ),
  ],
}
export const shapeWord = (except?: string) => pick(Object.keys(outline).filter((k) => k !== except))
export const sketchWord = () => pick(Object.keys(drawings))
export const nextStroke = (word: string, n: number) => drawings[word]?.[n]

// Rasterise into a small normalized grid. Compare outlines in both directions
// so a few coincident points cannot match a complete shape.
function mask(lines: Line[]) {
  const pixels = new Set<number>()
  for (const line of lines) {
    const p = line.points
    for (let i = 2; i < p.length; i += 2) {
      const dx = p[i] - p[i - 2],
        dy = p[i + 1] - p[i - 1]
      const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4) || 1
      for (let j = 0; j <= steps; j++) {
        const x = Math.round((p[i - 2] + (dx * j) / steps) / 4),
          y = Math.round((p[i - 1] + (dy * j) / steps) / 4)
        const k = y * 160 + x
        if (line.ink === 6) {
          const radius = Math.ceil(line.size / 8)
          for (let a = -radius; a <= radius; a++)
            for (let b = -radius; b <= radius; b++) pixels.delete(k + a + b * 160)
        } else pixels.add(k)
      }
    }
  }
  const xs = [...pixels].map((i) => i % 160),
    ys = [...pixels].map((i) => Math.floor(i / 160))
  const left = Math.min(...xs),
    top = Math.min(...ys),
    w = Math.max(...xs) - left,
    h = Math.max(...ys) - top
  if (w < 6 || h < 6) return []
  const sample = new Set(
    xs.map((x, i) => Math.round((20 * (x - left)) / w) + 32 * Math.round((20 * (ys[i] - top)) / h)),
  )
  return [...sample].map((k) => [k % 32, Math.floor(k / 32)])
}
const models = Object.entries(outline).map(([word, p]) => ({
  word,
  points: mask([stroke(0, ...p)]),
}))
function distance(a: number[][], b: number[][]) {
  let sum = 0
  for (const [x, y] of a) {
    let nearest = Infinity
    for (const [u, v] of b) nearest = Math.min(nearest, (x - u) ** 2 + (y - v) ** 2)
    sum += nearest
  }
  return sum / a.length
}
export function recognize(lines: Line[]) {
  const sketch = mask(lines)
  if (sketch.length < 20) return
  let best = 11,
    guess
  for (const model of models) {
    const d = distance(model.points, sketch) + distance(sketch, model.points)
    if (d < best) {
      best = d
      guess = model.word
    }
  }
  return guess
}
