import { useRef, useEffect, useCallback } from 'react'
import { COLORS, circumscribedCircle, fitEllipse } from '../constants'

const PLACING_MODES = new Set(['place-first', 'place-second', 'place-third', 'place-fourth'])

// Clamp panOffset so the image can never be dragged outside its own boundaries.
// When the image is larger than the canvas the viewport must stay inside the image.
// When the image is smaller the image must stay inside the canvas.
function clampPan(pan, zoom, image, canvasW, canvasH) {
  if (!image) return pan
  const iw = image.naturalWidth * zoom
  const ih = image.naturalHeight * zoom
  return {
    x: Math.min(Math.max(pan.x, Math.min(0, canvasW - iw)), Math.max(0, canvasW - iw)),
    y: Math.min(Math.max(pan.y, Math.min(0, canvasH - ih)), Math.max(0, canvasH - ih)),
  }
}

function PictureIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 14 14" fill="none" stroke="currentColor"
      strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"
      style={{ display: 'block', flexShrink: 0 }}>
      <rect x="1" y="2" width="12" height="10" rx="1.5" />
      <circle cx="10.5" cy="5" r="1.2" />
      <polyline points="1,9.5 4.5,6 7.5,9.5 9.5,7.5 13,9.5" />
    </svg>
  )
}

function ZoomPanIcon() {
  return (
    <svg
      width="52" height="22"
      viewBox="0 0 52 22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {/* ── Mouse with scroll wheel ── */}
      <rect x="3" y="1" width="12" height="18" rx="5.5" />
      {/* Left / right button divider */}
      <line x1="9" y1="1" x2="9" y2="7.5" />
      {/* Scroll wheel (filled pill) */}
      <rect x="7.5" y="2.5" width="3" height="4.5" rx="1.5" fill="currentColor" stroke="none" />

      {/* ── Four-way pan arrows (centre 38, 11) ── */}
      {/* Cross arms */}
      <line x1="38" y1="3.5" x2="38" y2="18.5" />
      <line x1="31" y1="11" x2="45" y2="11" />
      {/* Up */}
      <polyline points="35.5,6  38,3  40.5,6" />
      {/* Down */}
      <polyline points="35.5,16  38,19  40.5,16" />
      {/* Left */}
      <polyline points="33.5,8.5  31,11  33.5,13.5" />
      {/* Right */}
      <polyline points="42.5,8.5  45,11  42.5,13.5" />
    </svg>
  )
}

function CirclePlacementIcon() {
  const cx = 50, cy = 50, r = 38, dr = 10
  const pts = [
    { angle: -Math.PI / 2,      label: '1' },   // top
    { angle: Math.PI / 6,       label: '2' },   // lower-right (30°)
    { angle: 5 * Math.PI / 6,   label: '3' },   // lower-left  (150°)
  ]
  return (
    <svg width="80" height="80" viewBox="0 0 100 100" fill="none"
      stroke="currentColor" strokeWidth="1.5"
      style={{ display: 'block', flexShrink: 0 }}>
      <circle cx={cx} cy={cy} r={r} />
      {pts.map(({ angle, label }) => {
        const x = +(cx + r * Math.cos(angle)).toFixed(2)
        const y = +(cy + r * Math.sin(angle)).toFixed(2)
        return (
          <g key={label}>
            <circle cx={x} cy={y} r={dr} fill="#334155" stroke="none" />
            <text x={x} y={y} textAnchor="middle" dy="0.35em"
              fill="white" fontSize="12" fontWeight="bold" stroke="none">
              {label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function EllipsePlacementIcon() {
  const cx = 50, cy = 50, a = 28, b = 16, dr = 9
  const angle = 18 * Math.PI / 180
  const cosA = Math.cos(angle), sinA = Math.sin(angle)
  const pts = [
    { px: cx + a * cosA,  py: cy + a * sinA,  label: '1' },
    { px: cx - b * sinA,  py: cy + b * cosA,  label: '2' },
    { px: cx - a * cosA,  py: cy - a * sinA,  label: '3' },
    { px: cx + b * sinA,  py: cy - b * cosA,  label: '4' },
  ]
  return (
    <svg width="80" height="80" viewBox="0 0 100 100" fill="none"
      stroke="currentColor" strokeWidth="1.5"
      style={{ display: 'block', flexShrink: 0 }}>
      <ellipse cx={cx} cy={cy} rx={a} ry={b} transform={`rotate(18, ${cx}, ${cy})`} />
      {pts.map(({ px, py, label }) => (
        <g key={label}>
          <circle cx={+px.toFixed(2)} cy={+py.toFixed(2)} r={dr} fill="#334155" stroke="none" />
          <text x={+px.toFixed(2)} y={+py.toFixed(2)} textAnchor="middle" dy="0.35em"
            fill="white" fontSize="12" fontWeight="bold" stroke="none">
            {label}
          </text>
        </g>
      ))}
    </svg>
  )
}

function getTooltipContent(mode, placingType) {
  if (mode === 'place-first' && placingType === 'circle') {
    return (
      <>
        <CirclePlacementIcon />
        <span>Place 3 points around the perimeter of a circle in the image, such as the edge of the mirror.</span>
      </>
    )
  }
  if (mode === 'place-first' && placingType === 'ellipse') {
    return (
      <>
        <EllipsePlacementIcon />
        <span>Place 4 points around the perimeter of an elliptical shape in the image, such as the silhouette of the secondary mirror.</span>
      </>
    )
  }
  if (mode === 'place-second' && placingType === 'circle')  return 'Place point 2 of 3'
  if (mode === 'place-third'  && placingType === 'circle')  return 'Place final point to complete the circle'
  if (mode === 'place-second' && placingType === 'ellipse') return 'Place point 2 of 4'
  if (mode === 'place-third'  && placingType === 'ellipse') return 'Place point 3 of 4'
  if (mode === 'place-fourth' && placingType === 'ellipse') return 'Place final point to complete the ellipse'
  return null
}

export default function ImageCanvas({
  image, mode, placingType, zoom, panOffset, setPanOffset,
  shapes, selectedId, pendingPoints, pendingColor,
  onWheelZoom, showZoomHint, onDismissZoomHint,
  onCanvasClick, onSelectShape, onMoveShape, onResizeShape, onColorChange, onCanvasSizeChange,
  onUploadClick,
}) {
  const canvasRef = useRef(null)
  const tooltipRef = useRef(null)
  const zoomHintRef = useRef(null)
  const stateRef = useRef({})
  const mousePosRef = useRef(null)
  const isDraggingRef = useRef(false)
  const dragStartRef = useRef(null)

  stateRef.current = {
    image, mode, placingType, zoom, panOffset, shapes, selectedId, pendingPoints, pendingColor,
    onWheelZoom, showZoomHint, onDismissZoomHint,
    onCanvasClick, onSelectShape, onMoveShape, onResizeShape, onColorChange,
  }

  // ─── Draw ───────────────────────────────────────────────────────────────────

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || canvas.width === 0) return
    const ctx = canvas.getContext('2d')
    const { image, mode, placingType, zoom, panOffset, shapes, selectedId, pendingPoints, pendingColor, zoomAnchor } = stateRef.current
    const mousePos = mousePosRef.current
    const previewColor = pendingColor ?? COLORS[shapes.length % COLORS.length]

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#0d0d0d'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    if (!image) return

    // Image
    ctx.save()
    ctx.setTransform(zoom, 0, 0, zoom, panOffset.x, panOffset.y)
    ctx.drawImage(image, 0, 0)
    ctx.restore()

    // ── Placed shapes ───────────────────────────────────────────────────────
    ctx.save()
    ctx.setTransform(zoom, 0, 0, zoom, panOffset.x, panOffset.y)

    for (const s of shapes) {
      const isSelected = s.id === selectedId
      const lw = (isSelected ? 2.5 : 1.5) / zoom
      ctx.setLineDash([])
      ctx.strokeStyle = s.color

      if (s.type === 'circle') {
        ctx.lineWidth = lw
        ctx.beginPath(); ctx.arc(s.cx, s.cy, s.r, 0, Math.PI * 2); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(s.cx - s.r, s.cy); ctx.lineTo(s.cx + s.r, s.cy); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(s.cx, s.cy - s.r); ctx.lineTo(s.cx, s.cy + s.r); ctx.stroke()
        if (isSelected) {
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'
          ctx.lineWidth = 1 / zoom
          ctx.setLineDash([5 / zoom, 5 / zoom])
          ctx.beginPath(); ctx.arc(s.cx, s.cy, s.r + 6 / zoom, 0, Math.PI * 2); ctx.stroke()
          ctx.setLineDash([])
        }

      } else if (s.type === 'ellipse') {
        const cosA = Math.cos(s.angle), sinA = Math.sin(s.angle)
        const minorX = -sinA, minorY = cosA

        // Ellipse outline
        ctx.lineWidth = lw
        ctx.beginPath(); ctx.ellipse(s.cx, s.cy, s.a, s.b, s.angle, 0, Math.PI * 2); ctx.stroke()

        // Minor-axis crosshair (solid, within ellipse)
        ctx.beginPath()
        ctx.moveTo(s.cx - s.b * minorX, s.cy - s.b * minorY)
        ctx.lineTo(s.cx + s.b * minorX, s.cy + s.b * minorY)
        ctx.stroke()

        // Major-axis dashed line — extends 1.5× the full diameter past each edge
        // Each arm from center = a (to edge) + 1.5*2a (extension) = 4a
        const ext = 4 * s.a
        ctx.lineWidth = (isSelected ? 1.5 : 1) / zoom
        ctx.setLineDash([8 / zoom, 5 / zoom])
        ctx.beginPath()
        ctx.moveTo(s.cx - ext * cosA, s.cy - ext * sinA)
        ctx.lineTo(s.cx + ext * cosA, s.cy + ext * sinA)
        ctx.stroke()
        ctx.setLineDash([])

        if (isSelected) {
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'
          ctx.lineWidth = 1 / zoom
          ctx.setLineDash([5 / zoom, 5 / zoom])
          ctx.beginPath()
          ctx.ellipse(s.cx, s.cy, s.a + 6 / zoom, s.b + 6 / zoom, s.angle, 0, Math.PI * 2)
          ctx.stroke()
          ctx.setLineDash([])
        }
      }
    }
    ctx.restore()

    // ── Shape name labels (screen-space pill badges) ─────────────────────────
    if (shapes.length > 0) {
      ctx.save()
      ctx.font = 'bold 11px system-ui'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const ph = 18, pr = 9, padX = 7
      for (let i = 0; i < shapes.length; i++) {
        const s = shapes[i]
        let lx, ly
        const sq2 = Math.SQRT2
        if (s.type === 'circle') {
          lx = (s.cx + s.r / sq2) * zoom + panOffset.x
          ly = (s.cy - s.r / sq2) * zoom + panOffset.y
        } else {
          const cosA = Math.cos(s.angle), sinA = Math.sin(s.angle)
          lx = (s.cx + (s.a * cosA + s.b * sinA) / sq2) * zoom + panOffset.x
          ly = (s.cy + (s.a * sinA - s.b * cosA) / sq2) * zoom + panOffset.y
        }
        const label = s.name || String(i + 1)
        const pw = Math.max(ph, ctx.measureText(label).width + padX * 2)
        ctx.fillStyle = '#334155'
        ctx.beginPath()
        ctx.roundRect(lx - pw / 2, ly - ph / 2, pw, ph, pr)
        ctx.fill()
        ctx.fillStyle = '#fff'
        ctx.fillText(label, lx, ly)
      }
      ctx.restore()
    }

    // ── Placement previews ──────────────────────────────────────────────────

    // Numbered dots
    if (pendingPoints.length > 0) {
      ctx.save()
      ctx.setTransform(zoom, 0, 0, zoom, panOffset.x, panOffset.y)
      const dotR = 7.5 / zoom
      for (let i = 0; i < pendingPoints.length; i++) {
        const pt = pendingPoints[i]
        ctx.setLineDash([])
        ctx.globalAlpha = 1
        ctx.fillStyle = previewColor
        ctx.beginPath(); ctx.arc(pt.x, pt.y, dotR, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = 'rgba(0,0,0,0.65)'
        ctx.lineWidth = 1 / zoom
        ctx.beginPath(); ctx.arc(pt.x, pt.y, dotR, 0, Math.PI * 2); ctx.stroke()
        ctx.fillStyle = '#fff'
        ctx.font = `bold ${15 / zoom}px system-ui`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(i + 1), pt.x, pt.y)
      }
      ctx.restore()
    }

    // Dashed guide line after point 1 (circle or ellipse)
    if (mode === 'place-second' && pendingPoints.length === 1 && mousePos) {
      ctx.save()
      ctx.setTransform(zoom, 0, 0, zoom, panOffset.x, panOffset.y)
      ctx.globalAlpha = 0.4
      ctx.strokeStyle = previewColor
      ctx.lineWidth = 1 / zoom
      ctx.setLineDash([5 / zoom, 5 / zoom])
      ctx.beginPath()
      ctx.moveTo(pendingPoints[0].x, pendingPoints[0].y)
      ctx.lineTo(mousePos.x, mousePos.y)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.restore()
    }

    // Live circle preview after 2 points placed
    if (mode === 'place-third' && placingType === 'circle' && pendingPoints.length === 2 && mousePos) {
      const circ = circumscribedCircle(pendingPoints[0], pendingPoints[1], mousePos)
      if (circ && circ.r > 2) {
        ctx.save()
        ctx.setTransform(zoom, 0, 0, zoom, panOffset.x, panOffset.y)
        ctx.globalAlpha = 0.65
        ctx.strokeStyle = previewColor
        ctx.lineWidth = 1.5 / zoom
        ctx.setLineDash([])
        ctx.beginPath(); ctx.arc(circ.cx, circ.cy, circ.r, 0, Math.PI * 2); ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(circ.cx - circ.r, circ.cy); ctx.lineTo(circ.cx + circ.r, circ.cy)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(circ.cx, circ.cy - circ.r); ctx.lineTo(circ.cx, circ.cy + circ.r)
        ctx.stroke()
        ctx.restore()
      }
    }

    // Live ellipse preview after 3 points placed
    if (mode === 'place-fourth' && pendingPoints.length === 3 && mousePos) {
      const el = fitEllipse([...pendingPoints, mousePos])
      if (el && el.a > 2) {
        const cosA = Math.cos(el.angle), sinA = Math.sin(el.angle)
        const ext = 4 * el.a
        ctx.save()
        ctx.setTransform(zoom, 0, 0, zoom, panOffset.x, panOffset.y)
        ctx.globalAlpha = 0.65
        ctx.strokeStyle = previewColor
        ctx.lineWidth = 1.5 / zoom
        ctx.setLineDash([])
        ctx.beginPath(); ctx.ellipse(el.cx, el.cy, el.a, el.b, el.angle, 0, Math.PI * 2); ctx.stroke()
        // Minor axis
        ctx.beginPath()
        ctx.moveTo(el.cx - el.b * (-sinA), el.cy - el.b * cosA)
        ctx.lineTo(el.cx + el.b * (-sinA), el.cy + el.b * cosA)
        ctx.stroke()
        // Dashed major axis
        ctx.lineWidth = 1 / zoom
        ctx.setLineDash([8 / zoom, 5 / zoom])
        ctx.beginPath()
        ctx.moveTo(el.cx - ext * cosA, el.cy - ext * sinA)
        ctx.lineTo(el.cx + ext * cosA, el.cy + ext * sinA)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.restore()
      }
    }

  }, [])

  // ─── Canvas resize ───────────────────────────────────────────────────────────

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ro = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect()
      canvas.width = Math.round(rect.width)
      canvas.height = Math.round(rect.height)
      onCanvasSizeChange({ width: canvas.width, height: canvas.height })
      draw()
    })
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [draw, onCanvasSizeChange])

  useEffect(() => {
    draw()
  }, [image, mode, placingType, zoom, panOffset, shapes, selectedId, pendingPoints, pendingColor, draw])

  // ─── Coordinate helpers ──────────────────────────────────────────────────────

  const screenToImage = useCallback((sx, sy) => {
    const { zoom, panOffset } = stateRef.current
    return { x: (sx - panOffset.x) / zoom, y: (sy - panOffset.y) / zoom }
  }, [])

  const hitTestShape = useCallback((sx, sy) => {
    const { shapes, zoom, panOffset } = stateRef.current
    for (let i = shapes.length - 1; i >= 0; i--) {
      const s = shapes[i]
      if (s.type === 'circle') {
        const csx = s.cx * zoom + panOffset.x
        const csy = s.cy * zoom + panOffset.y
        const csr = s.r * zoom
        const dist = Math.hypot(sx - csx, sy - csy)
        if (Math.abs(dist - csr) < 8 || dist < 8) return s
      } else if (s.type === 'ellipse') {
        const dx = (sx - panOffset.x) / zoom - s.cx
        const dy = (sy - panOffset.y) / zoom - s.cy
        const cosA = Math.cos(-s.angle), sinA = Math.sin(-s.angle)
        const xr = dx * cosA - dy * sinA
        const yr = dx * sinA + dy * cosA
        const norm = Math.sqrt((xr / s.a) ** 2 + (yr / s.b) ** 2)
        const approxScreenDist = Math.abs(norm - 1) * Math.min(s.a, s.b) * zoom
        if (approxScreenDist < 8 || Math.hypot(dx * zoom, dy * zoom) < 8) return s
      }
    }
    return null
  }, [])

  // ─── Mouse events ────────────────────────────────────────────────────────────

  const handleMouseDown = useCallback((e) => {
    if (e.button !== 0) return
    const rect = canvasRef.current.getBoundingClientRect()
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top
    isDraggingRef.current = false
    dragStartRef.current = {
      mouseX: sx, mouseY: sy,
      panX: stateRef.current.panOffset.x,
      panY: stateRef.current.panOffset.y,
    }
  }, [])

  const handleMouseMove = useCallback((e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top

    if (e.buttons === 1 && dragStartRef.current) {
      const dx = sx - dragStartRef.current.mouseX
      const dy = sy - dragStartRef.current.mouseY
      if (!isDraggingRef.current && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
        isDraggingRef.current = true
        stateRef.current.onDismissZoomHint?.()
      }
      if (isDraggingRef.current) {
        const { image, zoom } = stateRef.current
        const canvas = canvasRef.current
        const raw = { x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy }
        setPanOffset(clampPan(raw, zoom, image, canvas.width, canvas.height))
      }
    } else {
      mousePosRef.current = screenToImage(sx, sy)
      const { mode, placingType, showZoomHint } = stateRef.current
      const needsPreviewDraw =
        mode === 'place-second' ||
        (mode === 'place-third' && placingType === 'circle') ||
        mode === 'place-fourth'
      if (needsPreviewDraw) draw()

      const tip = tooltipRef.current
      if (tip) {
        tip.style.left = `${sx + 16}px`
        tip.style.top = `${sy + 16}px`
        tip.style.opacity = PLACING_MODES.has(mode) ? '1' : '0'
      }

      const hint = zoomHintRef.current
      if (hint) {
        hint.style.left = `${sx + 16}px`
        hint.style.top = `${sy + 16}px`
        hint.style.opacity = showZoomHint && !PLACING_MODES.has(mode) ? '1' : '0'
      }
    }
  }, [screenToImage, setPanOffset, draw])

  const handleMouseUp = useCallback(() => { dragStartRef.current = null }, [])

  const handleMouseLeave = useCallback(() => {
    dragStartRef.current = null
    if (tooltipRef.current) tooltipRef.current.style.opacity = '0'
    if (zoomHintRef.current) zoomHintRef.current.style.opacity = '0'
    if (mousePosRef.current !== null) {
      mousePosRef.current = null
      const { mode, placingType } = stateRef.current
      const needsRedraw =
        mode === 'place-second' ||
        (mode === 'place-third' && placingType === 'circle') ||
        mode === 'place-fourth'
      if (needsRedraw) draw()
    }
  }, [draw])

  const handleClick = useCallback((e) => {
    if (isDraggingRef.current) { isDraggingRef.current = false; return }
    const rect = canvasRef.current.getBoundingClientRect()
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top
    const { mode, onCanvasClick, onSelectShape } = stateRef.current

    if (PLACING_MODES.has(mode)) {
      onCanvasClick(screenToImage(sx, sy))
    } else if (mode === 'idle') {
      const hit = hitTestShape(sx, sy)
      onSelectShape(hit ? hit.id : null)
    }
  }, [screenToImage, hitTestShape])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (e) => {
      e.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const sx = e.clientX - rect.left
      const sy = e.clientY - rect.top
      const { zoom, panOffset, onWheelZoom, image } = stateRef.current
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15
      const minZoom = image
        ? Math.max(canvas.width, canvas.height) / Math.max(image.naturalWidth, image.naturalHeight)
        : 0.1
      const newZoom = Math.min(20, Math.max(minZoom, zoom * factor))
      const ratio = newZoom / zoom
      const rawPan = {
        x: sx + (panOffset.x - sx) * ratio,
        y: sy + (panOffset.y - sy) * ratio,
      }
      onWheelZoom(newZoom, clampPan(rawPan, newZoom, image, canvas.width, canvas.height))
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [])

  // ─── Keyboard ────────────────────────────────────────────────────────────────

  useEffect(() => {
    const onKeyDown = (e) => {
      const { selectedId, mode, onMoveShape, onResizeShape } = stateRef.current
      if (!selectedId || mode !== 'idle') return
      const moves = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
      if (moves[e.key]) { e.preventDefault(); onMoveShape(...moves[e.key]) }
      else if (e.key === '-') { e.preventDefault(); onResizeShape(-1) }
      else if (e.key === '+') { e.preventDefault(); onResizeShape(1) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // ─── Cursor ──────────────────────────────────────────────────────────────────

  const cursor = PLACING_MODES.has(mode) ? 'crosshair' : 'default'

  // Color swatch overlay — shown to the right of the selected shape in idle mode
  let swatchOverlay = null
  if (selectedId && mode === 'idle') {
    const sel = shapes.find(s => s.id === selectedId)
    if (sel) {
      let rightEdge
      if (sel.type === 'circle') {
        rightEdge = sel.cx + sel.r
      } else {
        const hw = Math.sqrt((sel.a * Math.cos(sel.angle)) ** 2 + (sel.b * Math.sin(sel.angle)) ** 2)
        rightEdge = sel.cx + hw
      }
      const screenX = rightEdge * zoom + panOffset.x
      const screenY = sel.cy * zoom + panOffset.y
      const swatchSize = 20
      const gap = 6
      const totalH = COLORS.length * (swatchSize + gap) - gap
      swatchOverlay = (
        <div style={{
          position: 'absolute',
          left: Math.round(screenX) + 12,
          top: Math.round(screenY - totalH / 2),
          display: 'flex',
          flexDirection: 'column',
          gap: gap + 'px',
          pointerEvents: 'none',
        }}>
          {COLORS.map(c => (
            <div
              key={c}
              onMouseDown={e => e.stopPropagation()}
              onClick={e => { e.stopPropagation(); onColorChange(selectedId, c) }}
              style={{
                width: swatchSize,
                height: swatchSize,
                borderRadius: '50%',
                background: c,
                cursor: 'pointer',
                border: sel.color === c ? '2.5px solid #fff' : '2px solid rgba(255,255,255,0.25)',
                boxSizing: 'border-box',
                pointerEvents: 'auto',
              }}
            />
          ))}
        </div>
      )
    }
  }

  return (
    <div className="canvas-wrapper">
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block', cursor }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
      />
      {!image && (
        <button
          className="btn btn-blue"
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 14,
            padding: '10px 18px',
            pointerEvents: 'auto',
          }}
          onClick={onUploadClick}
        >
          <PictureIcon />
          Upload an image to get started
        </button>
      )}
      {swatchOverlay}
      <div ref={tooltipRef} className="canvas-tooltip"
        style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 12,
                 maxWidth: 340, whiteSpace: 'normal', lineHeight: 1.4 }}>
        {getTooltipContent(mode, placingType)}
      </div>
      <div ref={zoomHintRef} className="canvas-tooltip" style={{ maxWidth: 260, whiteSpace: 'normal', lineHeight: 1.5, display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <ZoomPanIcon />
        <span>Use mouse wheel to zoom in and out. Click and drag to pan around.</span>
      </div>
    </div>
  )
}
