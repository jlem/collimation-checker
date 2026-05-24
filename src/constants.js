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
