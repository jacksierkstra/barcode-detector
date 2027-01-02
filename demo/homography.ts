import type { Point } from '@jacksierkstra/barcode-detector'

/** Keeps the numbers of the equations near 1. */
const UNIT = 1000

/** Solves `rows`, each with the right-hand side as its last number, in place. */
function solve(rows: number[][]): number[] {
  for (let c = 0; c < rows.length; c++) {
    let best = c
    for (let r = c + 1; r < rows.length; r++) if (Math.abs(rows[r][c]) > Math.abs(rows[best][c])) best = r
    ;[rows[c], rows[best]] = [rows[best], rows[c]]
    for (const row of rows) {
      if (row === rows[c]) continue
      const factor = row[c] / rows[c][c]
      for (let j = c; j < row.length; j++) row[j] -= factor * rows[c][j]
    }
  }
  return rows.map((row, i) => row[rows.length] / row[i])
}

/** The perspective that takes the first point of every pair closest to the second: least squares, from four pairs or more. */
export function homography(pairs: [from: Point, to: Point][]): (point: Point) => Point {
  const equations = pairs.flatMap(([from, to]) => {
    const x = from.x / UNIT, y = from.y / UNIT, u = to.x / UNIT, v = to.y / UNIT
    return [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]
  })
  const normal = Array.from({ length: 8 }, (_, i) => Array.from({ length: 9 }, (_, j) => equations.reduce((sum, row) => sum + row[i] * row[j], 0)))
  const [a, b, c, d, e, f, g, h] = solve(normal)
  return (point) => {
    const x = point.x / UNIT, y = point.y / UNIT
    const z = (g * x + h * y + 1) / UNIT
    return { x: (a * x + b * y + c) / z, y: (d * x + e * y + f) / z }
  }
}
