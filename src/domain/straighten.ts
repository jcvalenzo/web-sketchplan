// Enderezado: lleva segmentos casi horizontales, verticales o a 45° a esos ángulos
// y ajusta los largos medidos, moviendo los puntos lo menos posible.
//
// Cada segmento enderezable aporta restricciones lineales sobre las coordenadas:
//  - sin medida:  el vector del segmento es paralelo a la dirección d (1 ecuación);
//  - con medida:  el vector del segmento es exactamente medida·d (2 ecuaciones).
// Se busca la solución que cumple todas y minimiza el desplazamiento total
// (mínimos cuadrados con restricciones: x = x0 + Aᵀ(AAᵀ)⁺(b − A·x0)).
// Si el sistema no tiene solución, las medidas son incompatibles: se devuelve
// el conflicto y el plano no se modifica.
// Las coordenadas están en unidades del lienzo: las medidas (mm) se pasan a
// unidades con la escala del plano.
import type { Plan, Vec } from './plan'
import { dropChangedUnlocked, isLocked } from './plan'
import { EPSILON, STRAIGHTEN_RESIDUAL, STRAIGHTEN_ROUNDING, STRAIGHTEN_TOLERANCE_DEG } from './tolerances'

const H = Math.SQRT1_2
const DIRECTIONS: Array<{ deg: number; d: Vec }> = [
  { deg: 0, d: { x: 1, y: 0 } },
  { deg: 45, d: { x: H, y: H } },
  { deg: 90, d: { x: 0, y: 1 } },
  { deg: 135, d: { x: -H, y: H } },
  { deg: 180, d: { x: 1, y: 0 } },
]

/** Dirección de enderezado para un vector, o null si no está cerca de 0°, 45° ni 90°. */
export function snapDirection(v: Vec, toleranceDeg = STRAIGHTEN_TOLERANCE_DEG): Vec | null {
  if (Math.hypot(v.x, v.y) === 0) return null
  const angle = ((Math.atan2(v.y, v.x) * 180) / Math.PI + 180) % 180
  for (const { deg, d } of DIRECTIONS) {
    if (Math.abs(angle - deg) <= toleranceDeg) return d
  }
  return null
}

export type StraightenResult = { ok: true; plan: Plan } | { ok: false; conflicts: string[] }

interface Row {
  /** índices de variable y coeficientes */
  terms: Array<[number, number]>
  rhs: number
}

interface SegmentConstraint {
  segmentId: string
  measured: boolean
  rows: Row[]
  /** Solo la dirección, sin el largo (para buscar conflictos). */
  directionOnly: Row[]
}

export function straighten(plan: Plan): StraightenResult {
  const index = new Map(plan.points.map((p, i) => [p.id, i]))
  const x0 = plan.points.flatMap((p) => [p.x, p.y])
  const mmPerUnit = plan.scale?.mmPerUnit ?? 1

  const constraints: SegmentConstraint[] = []
  for (const s of plan.segments) {
    const i = index.get(s.start)
    const j = index.get(s.end)
    if (i === undefined || j === undefined || i === j) continue
    const v = { x: x0[2 * j] - x0[2 * i], y: x0[2 * j + 1] - x0[2 * i + 1] }
    const d = snapDirection(v)
    if (!d) continue
    const xi = 2 * i,
      yi = 2 * i + 1,
      xj = 2 * j,
      yj = 2 * j + 1
    // −d.y·Δx + d.x·Δy = 0
    const directionOnly: Row[] = [
      {
        terms: [
          [xj, -d.y],
          [xi, d.y],
          [yj, d.x],
          [yi, -d.x],
        ],
        rhs: 0,
      },
    ]
    // Solo las medidas bloqueadas fijan el largo; las desbloqueadas se quitan si su largo cambia (ver abajo).
    if (isLocked(s) && s.measure !== undefined) {
      const sign = v.x * d.x + v.y * d.y >= 0 ? 1 : -1
      const L = (s.measure / mmPerUnit) * sign
      constraints.push({
        segmentId: s.id,
        measured: true,
        rows: [
          {
            terms: [
              [xj, 1],
              [xi, -1],
            ],
            rhs: L * d.x,
          },
          {
            terms: [
              [yj, 1],
              [yi, -1],
            ],
            rhs: L * d.y,
          },
        ],
        directionOnly,
      })
    } else {
      constraints.push({ segmentId: s.id, measured: false, rows: directionOnly, directionOnly })
    }
  }

  const solution = solve(constraints, x0)
  if (!solution) return { ok: false, conflicts: findConflicts(constraints, x0) }

  const next = {
    ...plan,
    points: plan.points.map((p, k) => ({ ...p, x: round(solution[2 * k]), y: round(solution[2 * k + 1]) })),
  }
  return { ok: true, plan: dropChangedUnlocked(plan, next) }
}

function round(v: number): number {
  return Math.round(v / STRAIGHTEN_ROUNDING) / (1 / STRAIGHTEN_ROUNDING)
}

/** Solución de mínimo desplazamiento, o null si las restricciones son incompatibles. */
function solve(constraints: SegmentConstraint[], x0: number[]): number[] | null {
  const rows = constraints.flatMap((c) => c.rows)
  const m = rows.length
  if (m === 0) return x0.slice()

  const dot = (a: Row, b: Row) => {
    let sum = 0
    for (const [va, ca] of a.terms) for (const [vb, cb] of b.terms) if (va === vb) sum += ca * cb
    return sum
  }
  const apply = (r: Row, x: number[]) => r.terms.reduce((acc, [v, c]) => acc + c * x[v], 0)

  // M = A·Aᵀ, r = b − A·x0
  const M = rows.map((a) => rows.map((b) => dot(a, b)))
  const r = rows.map((row) => row.rhs - apply(row, x0))
  const y = solveSymmetric(M, r)

  const x = x0.slice()
  rows.forEach((row, k) => {
    for (const [v, c] of row.terms) x[v] += c * y[k]
  })

  const ok = rows.every((row) => Math.abs(apply(row, x) - row.rhs) <= STRAIGHTEN_RESIDUAL)
  return ok ? x : null
}

/** Gauss-Jordan con pivoteo parcial; variables libres en 0 (sirve aunque M sea singular). */
function solveSymmetric(M: number[][], r: number[]): number[] {
  const n = r.length
  const a = M.map((row, i) => [...row, r[i]])
  const scale = Math.max(1, ...M.map((row) => Math.max(...row.map(Math.abs))))
  const pivotCols: number[] = []
  let rank = 0
  for (let col = 0; col < n && rank < n; col++) {
    let best = rank
    for (let i = rank + 1; i < n; i++) if (Math.abs(a[i][col]) > Math.abs(a[best][col])) best = i
    if (Math.abs(a[best][col]) <= EPSILON * scale) continue
    ;[a[rank], a[best]] = [a[best], a[rank]]
    const p = a[rank][col]
    for (let k = col; k <= n; k++) a[rank][k] /= p
    for (let i = 0; i < n; i++) {
      if (i === rank || a[i][col] === 0) continue
      const f = a[i][col]
      for (let k = col; k <= n; k++) a[i][k] -= f * a[rank][k]
    }
    pivotCols.push(col)
    rank++
  }
  const y = new Array<number>(n).fill(0)
  pivotCols.forEach((col, i) => (y[col] = a[i][n]))
  return y
}

/**
 * Las direcciones solas siempre son compatibles, así que el conflicto viene de las medidas.
 * Se prueba quitar la medida de cada segmento (dejando su dirección): si el conflicto
 * sigue sin ella, esa medida no es culpable. Las que quedan forman un conjunto mínimo.
 */
function findConflicts(constraints: SegmentConstraint[], x0: number[]): string[] {
  let set = constraints.slice()
  for (const c of constraints) {
    if (!c.measured) continue
    const relaxed = set.map((s) => (s === c ? { ...s, measured: false, rows: s.directionOnly } : s))
    if (!solve(relaxed, x0)) set = relaxed
  }
  return set.filter((c) => c.measured).map((c) => c.segmentId)
}
