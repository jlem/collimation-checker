export const COLORS = ['orange', '#4caf50', '#2196f3', '#f44336']

// Returns { cx, cy, r } of the unique circle through three image-space points,
// or null if the points are collinear.
export function circumscribedCircle(p1, p2, p3) {
  const ax = p1.x, ay = p1.y
  const bx = p2.x, by = p2.y
  const cx = p3.x, cy = p3.y
  const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
  if (Math.abs(D) < 1e-10) return null
  const a2 = ax * ax + ay * ay
  const b2 = bx * bx + by * by
  const c2 = cx * cx + cy * cy
  const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / D
  const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / D
  return { cx: ux, cy: uy, r: Math.hypot(ax - ux, ay - uy) }
}

// Gaussian elimination solver for an n×n system Mx = b.
function gaussElim(M, b) {
  const n = b.length
  const aug = M.map((row, i) => [...row, b[i]])
  for (let col = 0; col < n; col++) {
    let maxRow = col
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(aug[row][col]) > Math.abs(aug[maxRow][col])) maxRow = row
    }
    ;[aug[col], aug[maxRow]] = [aug[maxRow], aug[col]]
    if (Math.abs(aug[col][col]) < 1e-12) return null
    for (let row = col + 1; row < n; row++) {
      const f = aug[row][col] / aug[col][col]
      for (let k = col; k <= n; k++) aug[row][k] -= f * aug[col][k]
    }
  }
  const x = new Array(n).fill(0)
  for (let i = n - 1; i >= 0; i--) {
    x[i] = aug[i][n]
    for (let j = i + 1; j < n; j++) x[i] -= aug[i][j] * x[j]
    x[i] /= aug[i][i]
  }
  return x
}

// Convert general conic coefficients Ax²+Bxy+Cy²+Dx+Ey+F=0 to
// geometric ellipse { cx, cy, a, b, angle } (a ≥ b, angle in [-π/2, π/2)).
// Returns null if the conic is not a real, finite ellipse.
function conicToEllipse(A, B, C, D, E, F) {
  if (B * B - 4 * A * C >= 0) return null           // not an ellipse
  const det = 4 * A * C - B * B                      // always > 0 here
  const cx = (B * E - 2 * C * D) / det
  const cy = (B * D - 2 * A * E) / det
  const Fc = A * cx * cx + B * cx * cy + C * cy * cy + D * cx + E * cy + F
  if (Math.abs(Fc) < 1e-10) return null

  const angle = 0.5 * Math.atan2(B, A - C)
  const cosT = Math.cos(angle), sinT = Math.sin(angle)
  const Ap = A * cosT * cosT + B * cosT * sinT + C * sinT * sinT
  const Cp = A * sinT * sinT - B * cosT * sinT + C * cosT * cosT

  // For a real ellipse, -Fc/Ap and -Fc/Cp must both be positive.
  // (Works whether Fc is negative, i.e. A,C > 0, or positive, i.e. A,C < 0.)
  if (-Fc / Ap <= 0 || -Fc / Cp <= 0) return null

  let a = Math.sqrt(-Fc / Ap)
  let b = Math.sqrt(-Fc / Cp)
  let ang = angle
  if (b > a) { ;[a, b] = [b, a]; ang += Math.PI / 2 }
  // Normalise to [-π/2, π/2)
  ang = ((ang % Math.PI) + Math.PI) % Math.PI
  if (ang > Math.PI / 2) ang -= Math.PI
  return { cx, cy, a, b, angle: ang }
}

// Fit the best algebraic ellipse to ≥ 4 image-space points.
// Uses a minimum-norm pseudoinverse solve (M† b) so no constraint is needed
// beyond fixing F = 1, making it numerically robust for any ellipse shape.
// Returns { cx, cy, a, b, angle } or null if the fit fails.
export function fitEllipse(points) {
  if (points.length < 4) return null

  // Normalise for numerical stability: translate to centroid, scale to unit RMS radius
  const n = points.length
  const mx = points.reduce((s, p) => s + p.x, 0) / n
  const my = points.reduce((s, p) => s + p.y, 0) / n
  const scale = Math.sqrt(points.reduce((s, p) => s + (p.x - mx) ** 2 + (p.y - my) ** 2, 0) / n) || 1
  const pts = points.map(p => ({ x: (p.x - mx) / scale, y: (p.y - my) / scale }))

  // Design matrix: each row is [x², xy, y², x, y] for the equation
  //   Ax² + Bxy + Cy² + Dx + Ey = -1  (i.e. F = 1)
  const M = pts.map(({ x, y }) => [x * x, x * y, y * y, x, y])
  const b = pts.map(() => -1)

  // Minimum-norm solution via pseudoinverse: coeffs = Mᵀ(MMᵀ)⁻¹ b
  const Mt = M[0].map((_, j) => M.map(row => row[j]))             // 5 × n
  const MMt = M.map(ri => M.map(rj => ri.reduce((s, v, k) => s + v * rj[k], 0)))  // n × n

  const y = gaussElim(MMt, b)
  if (!y) return null

  const coeffs = Mt.map(row => row.reduce((s, v, i) => s + v * y[i], 0))
  const [A, Bc, C, Dc, Ec] = coeffs

  const el = conicToEllipse(A, Bc, C, Dc, Ec, 1)
  if (!el) return null

  // Transform result back to image coordinates (rotation angle is unchanged)
  return {
    cx: el.cx * scale + mx,
    cy: el.cy * scale + my,
    a: el.a * scale,
    b: el.b * scale,
    angle: el.angle,
  }
}
