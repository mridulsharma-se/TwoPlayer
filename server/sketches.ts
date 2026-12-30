// Small, original line drawings in the same 600x360 coordinate system as the board.
import type { Line } from '../play/catalog.ts'

const stroke = (...points: number[]): Line => ({ ink: 0, size: 6, points })

export const sketches: Record<string, Line[]> = {
  house: [
    stroke(180, 180, 300, 65, 420, 180, 180, 180),
    stroke(200, 180, 200, 295, 400, 295, 400, 180),
    stroke(275, 295, 275, 225, 325, 225, 325, 295),
    stroke(220, 211, 250, 211, 250, 247, 220, 247, 220, 211),
  ],
  tree: [
    stroke(280, 290, 280, 196, 320, 196, 320, 290, 280, 290),
    stroke(300, 45, 237, 115, 261, 115, 211, 179, 247, 179, 185, 225, 415, 225, 353, 179, 389, 179, 339, 115, 363, 115, 300, 45),
  ],
  star: [
    stroke(300, 40, 338, 135, 440, 142, 360, 207, 385, 309, 300, 251, 215, 309, 240, 207, 160, 142, 262, 135, 300, 40),
  ],
  fish: [
    stroke(170, 180, 220, 125, 310, 110, 385, 150, 410, 180, 385, 210, 310, 250, 220, 235, 170, 180),
    stroke(410, 180, 475, 120, 475, 240, 410, 180),
    stroke(235, 170, 238, 170),
    stroke(270, 148, 281, 180, 270, 212),
  ],
  rocket: [
    stroke(300, 35, 248, 110, 248, 245, 352, 245, 352, 110, 300, 35),
    stroke(248, 177, 197, 262, 248, 244),
    stroke(352, 177, 403, 262, 352, 244),
    stroke(300, 111, 327, 138, 300, 165, 273, 138, 300, 111),
    stroke(273, 260, 300, 330, 327, 260),
  ],
  umbrella: [
    stroke(130, 165, 155, 115, 207, 72, 300, 55, 393, 72, 445, 115, 470, 165, 400, 149, 350, 165, 300, 149, 250, 165, 200, 149, 130, 165),
    stroke(300, 55, 300, 280, 290, 302, 265, 307, 248, 289),
  ],
  pencil: [
    stroke(165, 248, 340, 73, 400, 133, 225, 308, 145, 328, 165, 248),
    stroke(165, 248, 225, 308),
    stroke(320, 93, 380, 153),
    stroke(188, 270, 360, 98),
    stroke(145, 328, 172, 291, 182, 318),
  ],
  balloon: [
    stroke(300, 40, 250, 51, 218, 95, 220, 145, 255, 190, 300, 217, 345, 190, 380, 145, 382, 95, 350, 51, 300, 40),
    stroke(300, 217, 285, 237, 315, 237, 300, 217),
    stroke(300, 237, 319, 266, 290, 297, 304, 335),
  ],
  clock: [
    stroke(300, 46, 380, 72, 426, 135, 435, 180, 420, 240, 375, 287, 300, 310, 225, 287, 180, 240, 165, 180, 180, 120, 225, 72, 300, 46),
    stroke(300, 180, 300, 95),
    stroke(300, 180, 360, 212),
    stroke(300, 55, 300, 72),
    stroke(300, 290, 300, 305),
    stroke(175, 180, 192, 180),
    stroke(408, 180, 425, 180),
  ],
  flower: [
    stroke(300, 172, 300, 315),
    stroke(300, 250, 240, 220, 218, 250, 300, 275),
    stroke(300, 275, 380, 225, 399, 250, 300, 288),
    stroke(280, 110, 250, 65, 280, 46, 300, 85, 327, 46, 355, 65, 320, 110, 370, 110, 370, 150, 320, 150, 342, 195, 300, 205, 280, 150, 230, 150, 230, 110, 280, 110),
  ],
  key: [
    stroke(225, 112, 180, 125, 157, 165, 170, 210, 215, 230, 258, 205, 275, 161, 250, 125, 225, 112),
    stroke(275, 161, 455, 161, 455, 200, 431, 200, 431, 185, 414, 185, 414, 215, 390, 215, 390, 185, 274, 185),
    stroke(205, 160, 230, 160, 230, 183, 205, 183, 205, 160),
  ],
  ladder: [
    stroke(230, 50, 230, 310),
    stroke(370, 50, 370, 310),
    stroke(230, 78, 370, 78),
    stroke(230, 130, 370, 130),
    stroke(230, 182, 370, 182),
    stroke(230, 234, 370, 234),
    stroke(230, 286, 370, 286),
  ],
  bicycle: [
    stroke(155, 250, 170, 205, 215, 187, 261, 207, 278, 250, 261, 293, 215, 311, 170, 293, 155, 250),
    stroke(322, 250, 339, 207, 385, 187, 430, 207, 447, 250, 430, 293, 385, 311, 339, 293, 322, 250),
    stroke(215, 250, 270, 155, 330, 250, 215, 250, 270, 155, 350, 155, 385, 250, 330, 250, 350, 155, 363, 112),
    stroke(346, 112, 390, 112), stroke(250, 143, 293, 143),
  ],
  guitar: [
    stroke(230, 310, 182, 293, 165, 249, 185, 214, 223, 201, 218, 175, 242, 144, 275, 148, 293, 174, 287, 203, 325, 222, 342, 262, 324, 297, 280, 315, 230, 310),
    stroke(250, 148, 322, 25, 351, 43, 280, 166),
    stroke(228, 234, 248, 216, 271, 230, 270, 255, 246, 265, 228, 234),
    stroke(232, 280, 284, 280), stroke(242, 280, 330, 35), stroke(254, 280, 341, 42),
  ],
  cactus: [
    stroke(268, 260, 268, 74, 281, 48, 307, 41, 332, 57, 337, 83, 337, 159, 365, 159, 365, 108, 382, 93, 402, 102, 407, 122, 407, 184, 391, 202, 337, 202, 337, 260),
    stroke(268, 201, 213, 201, 196, 175, 196, 135, 213, 122, 231, 136, 231, 165, 268, 165),
    stroke(220, 260, 380, 260, 356, 324, 244, 324, 220, 260),
    stroke(289, 80, 289, 240), stroke(313, 80, 313, 240),
  ],
  camera: [
    stroke(145, 112, 212, 112, 236, 81, 330, 81, 356, 112, 455, 112, 455, 286, 145, 286, 145, 112),
    stroke(300, 136, 347, 156, 368, 199, 347, 245, 300, 264, 252, 245, 232, 199, 252, 156, 300, 136),
    stroke(300, 160, 330, 173, 344, 200, 330, 229, 300, 240, 270, 229, 256, 200, 270, 173, 300, 160),
    stroke(397, 136, 435, 136, 435, 158, 397, 158, 397, 136),
  ],
  anchor: [
    stroke(300, 50, 326, 72, 300, 98, 274, 72, 300, 50),
    stroke(300, 98, 300, 303), stroke(248, 130, 352, 130),
    stroke(160, 228, 184, 275, 232, 306, 300, 315, 368, 306, 416, 275, 440, 228),
    stroke(141, 258, 160, 228, 194, 237), stroke(406, 237, 440, 228, 459, 258),
  ],
  pizza: [
    stroke(140, 80, 235, 45, 330, 46, 418, 85, 300, 321, 140, 80),
    stroke(151, 99, 235, 70, 330, 70, 406, 103),
    stroke(224, 125, 238, 113, 255, 125, 238, 143, 224, 125),
    stroke(316, 145, 331, 133, 348, 145, 331, 163, 316, 145),
    stroke(278, 215, 293, 203, 310, 215, 293, 231, 278, 215),
  ],
  butterfly: [
    stroke(300, 170, 251, 90, 190, 55, 143, 84, 135, 145, 181, 181, 250, 190, 170, 216, 167, 270, 225, 295, 278, 252, 300, 195),
    stroke(300, 170, 349, 90, 410, 55, 457, 84, 465, 145, 419, 181, 350, 190, 430, 216, 433, 270, 375, 295, 322, 252, 300, 195),
    stroke(300, 130, 286, 174, 300, 259, 314, 174, 300, 130),
    stroke(292, 135, 270, 102, 252, 95), stroke(308, 135, 330, 102, 348, 95),
  ],
  snowman: [
    stroke(300, 193, 236, 212, 207, 262, 233, 309, 300, 327, 367, 309, 393, 262, 364, 212, 300, 193),
    stroke(300, 83, 253, 100, 235, 142, 252, 184, 300, 201, 348, 184, 365, 142, 347, 100, 300, 83),
    stroke(248, 88, 352, 88), stroke(271, 88, 271, 40, 329, 40, 329, 88),
    stroke(280, 129, 285, 129), stroke(315, 129, 320, 129), stroke(300, 140, 333, 148, 300, 154),
    stroke(243, 220, 176, 184, 149, 159), stroke(357, 220, 424, 184, 451, 159),
    stroke(300, 239, 304, 239), stroke(300, 281, 304, 281),
  ],
  mountain: [
    stroke(82, 292, 225, 100, 281, 176, 380, 45, 520, 292, 82, 292),
    stroke(195, 140, 225, 100, 255, 141, 237, 131, 225, 151, 211, 131, 195, 140),
    stroke(342, 95, 380, 45, 411, 101, 390, 85, 380, 110, 367, 86, 342, 95),
    stroke(259, 292, 283, 260, 318, 236, 309, 208),
  ],
  tent: [
    stroke(130, 293, 300, 62, 470, 293, 130, 293),
    stroke(300, 62, 362, 293), stroke(300, 62, 238, 293),
    stroke(238, 293, 300, 178, 362, 293),
    stroke(108, 310, 154, 310), stroke(446, 310, 492, 310),
  ],
  mushroom: [
    stroke(162, 182, 180, 117, 231, 70, 300, 56, 369, 70, 420, 117, 438, 182, 162, 182),
    stroke(267, 182, 260, 294, 340, 294, 333, 182),
    stroke(219, 135, 235, 121, 250, 135, 235, 151, 219, 135),
    stroke(335, 99, 351, 88, 367, 99, 351, 115, 335, 99),
    stroke(304, 145, 319, 133, 335, 145, 319, 161, 304, 145),
  ],
  crown: [
    stroke(150, 115, 230, 182, 300, 83, 370, 182, 450, 115, 410, 266, 190, 266, 150, 115),
    stroke(190, 266, 410, 266, 410, 294, 190, 294, 190, 266),
    stroke(280, 224, 300, 205, 320, 224, 300, 243, 280, 224),
  ],
  turtle: [
    stroke(300, 95, 216, 118, 176, 187, 218, 253, 300, 280, 382, 253, 424, 187, 384, 118, 300, 95),
    stroke(424, 171, 462, 140, 500, 153, 500, 190, 464, 212, 424, 205),
    stroke(176, 188, 124, 205, 176, 217),
    stroke(222, 120, 195, 75, 159, 90, 194, 146),
    stroke(378, 120, 405, 75, 441, 90, 406, 146),
    stroke(222, 254, 195, 300, 159, 285, 194, 230),
    stroke(378, 254, 405, 300, 441, 285, 406, 230),
    stroke(248, 187, 274, 144, 326, 144, 352, 187, 326, 230, 274, 230, 248, 187),
  ],
  train: [
    stroke(120, 239, 120, 120, 275, 120, 275, 164, 465, 164, 465, 239, 120, 239),
    stroke(144, 146, 245, 146, 245, 199, 144, 199, 144, 146),
    stroke(415, 164, 415, 100, 450, 100, 450, 164),
    stroke(177, 239, 154, 261, 166, 287, 194, 292, 216, 270, 204, 245, 177, 239),
    stroke(310, 239, 286, 261, 298, 287, 326, 292, 348, 270, 336, 245, 310, 239),
    stroke(411, 239, 387, 261, 399, 287, 427, 292, 449, 270, 437, 245, 411, 239),
    stroke(88, 307, 505, 307),
  ],
  elephant: [
    stroke(180, 220, 172, 148, 215, 104, 313, 93, 375, 122, 400, 189, 395, 254, 350, 267, 337, 227, 223, 227, 214, 278, 176, 278, 180, 220),
    stroke(375, 122, 438, 114, 473, 149, 472, 216, 489, 262, 527, 251, 516, 282, 477, 295, 438, 266, 425, 222, 400, 189),
    stroke(385, 155, 352, 138, 339, 174, 361, 220, 393, 209, 385, 155),
    stroke(443, 163, 449, 163), stroke(176, 159, 140, 194, 139, 226),
  ],
  airplane: [
    stroke(80, 185, 220, 170, 285, 80, 320, 80, 300, 166, 475, 176, 520, 193, 475, 210, 300, 218, 320, 302, 285, 302, 220, 218, 80, 203, 80, 185),
    stroke(123, 182, 96, 125, 121, 125, 166, 176), stroke(123, 209, 96, 265, 121, 265, 166, 216),
  ],
  robot: [
    stroke(210, 55, 390, 55, 390, 165, 210, 165, 210, 55),
    stroke(300, 55, 300, 25, 315, 25), stroke(245, 95, 270, 95), stroke(330, 95, 355, 95),
    stroke(265, 132, 335, 132), stroke(205, 180, 395, 180, 395, 264, 205, 264, 205, 180),
    stroke(205, 190, 151, 218, 151, 275), stroke(395, 190, 449, 218, 449, 275),
    stroke(250, 264, 250, 326, 220, 326), stroke(350, 264, 350, 326, 380, 326),
  ],
  pineapple: [
    stroke(300, 123, 245, 129, 208, 166, 198, 228, 224, 288, 300, 315, 376, 288, 402, 228, 392, 166, 355, 129, 300, 123),
    stroke(270, 131, 237, 61, 280, 90, 300, 34, 320, 90, 363, 61, 330, 131),
    stroke(213, 172, 366, 278), stroke(203, 215, 326, 303), stroke(250, 143, 398, 245),
    stroke(387, 172, 234, 278), stroke(397, 215, 274, 303), stroke(350, 143, 202, 245),
  ],
}

export const practiceWords = Object.keys(sketches)


/** Progressively reveal geometric strokes, with a consistent small per-player
 * variation in scale/position. Drawing moves are still validated by the game. */
export function drawingPlan(word: string, seed: number): Line[] {
  const source = sketches[word] ?? []
  const scale = 0.90 + (seed % 5) * 0.045
  const dx = (seed % 7 - 3) * 5, dy = (seed % 5 - 2) * 4
  const out: Line[] = []
  for (const line of source) {
    const points = line.points.map((n, i) => {
      const center = i % 2 ? 180 : 300
      const offset = i % 2 ? dy : dx
      return Math.max(0, Math.min(i % 2 ? 360 : 600, Math.round((n - center) * scale + center + offset)))
    })
    // Break long strokes into smaller, joined segments instead of producing
    // the entire object in one move.
    for (let i = 0; i < points.length - 2; i += 10) {
      out.push({ ...line, points: points.slice(i, i + 12) })
    }
  }
  return out
}

type Signature = { pixels: Set<number>; aspect: number }
const N = 24
function signature(lines: Line[]): Signature {
  // Bound work on huge user drawings; the board engine already bounds each line.
  const segments = lines.slice(0, 100).map((line) => {
    const pairs = Array.from({ length: line.points.length / 2 }, (_, i) => [line.points[2 * i], line.points[2 * i + 1]])
    const step = Math.max(1, Math.ceil(pairs.length / 50))
    return pairs.filter((_, i) => i % step === 0 || i === pairs.length - 1)
  })
  const all = segments.flat()
  if (all.length < 2) return { pixels: new Set(), aspect: 0 }
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1])
  const x0 = Math.min(...xs), y0 = Math.min(...ys)
  const w = Math.max(1, Math.max(...xs) - x0), h = Math.max(1, Math.max(...ys) - y0)
  const factor = (N - 4) / Math.max(w, h)
  const pixels = new Set<number>()
  const coords = (p: number[]) => [
    (p[0] - x0) * factor + (N - w * factor) / 2,
    (p[1] - y0) * factor + (N - h * factor) / 2,
  ]
  for (const line of segments) {
    const scaled = line.map(coords)
    for (let i = 1; i < scaled.length; i++) {
      const [x, y] = scaled[i - 1], [xx, yy] = scaled[i]
      const steps = Math.max(1, Math.ceil(Math.hypot(xx - x, yy - y) * 2))
      for (let j = 0; j <= steps; j++) {
        const cx = Math.round(x + (xx - x) * j / steps)
        const cy = Math.round(y + (yy - y) * j / steps)
        if (cx >= 0 && cx < N && cy >= 0 && cy < N) pixels.add(cy * N + cx)
      }
    }
  }
  return { pixels, aspect: Math.log(w / h) }
}
function coverage(a: Set<number>, b: Set<number>) {
  let hits = 0
  for (const p of a) {
    const x = p % N, y = Math.floor(p / N)
    let near = false
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (x + dx >= 0 && x + dx < N && y + dy >= 0 && y + dy < N && b.has((y + dy) * N + x + dx)) near = true
    }
    if (near) hits++
  }
  return a.size ? hits / a.size : 0
}
const templates = Object.fromEntries(Object.entries(sketches).map(([word, lines]) => [word, signature(lines)]))

/** Use the visible clue, visible strokes, and an original template library.
 * A weak or incomplete drawing can go unguessed. No hidden word is read. */
export function recognizeSketch(lines: Line[], clue: string, guesses: string[], skill: number) {
  const drawing = signature(lines)
  if (drawing.pixels.size < 18 || !clue.includes('_')) return
  const candidates = practiceWords.filter((word) =>
    !guesses.includes(word) && word.length === clue.length &&
    [...clue].every((letter, i) => letter === '_' || letter === word[i])
  ).map((word) => {
    const t = templates[word]
    const shape = (coverage(drawing.pixels, t.pixels) + coverage(t.pixels, drawing.pixels)) / 2
    const aspect = Math.exp(-Math.abs(drawing.aspect - t.aspect) * 0.4)
    return { word, score: shape * 0.85 + aspect * 0.15 }
  }).sort((a, b) => b.score - a.score)
  const best = candidates[0]
  if (!best || best.score < (skill > 0.7 ? 0.60 : 0.68)) return
  // Lower-skill opponents may confuse two similar sketches, but they do not
  // brute-force through every word of the correct length.
  const second = candidates[1]
  return second && second.score >= 0.60 && best.score - second.score < 0.06 &&
    Math.random() > skill ? second.word : best.word
}
