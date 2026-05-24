import { useRef, useEffect, useCallback } from 'react'
import { COLORS } from '../constants'

export default function ImageCanvas({
  image, mode, zoom, panOffset, setPanOffset,
  circles, selectedId, pendingPoint, zoomAnchor,
  onSetZoomAnchor, onCanvasClick, onSelectCircle, onMoveCircle, onResizeCircle, onCanvasSizeChange,
}) {
  const canvasRef = useRef(null)
  const stateRef = useRef({})
  const mousePosRef = useRef(null)   // image-space coords of cursor
  const isDraggingRef = useRef(false)
  const dragStartRef = useRef(null)  // { mouseX, mouseY, panX, panY }

  // Keep stateRef current every render so event handlers never have stale closures
  stateRef.current = {
    image, mode, zoom, panOffset, circles, selectedId, pendingPoint, zoomAnchor,
    onSetZoomAnchor, onCanvasClick, onSelectCircle, onMoveCircle, onResizeCircle,
  }

  // ─── Draw ───────────────────────────────────────────────────────────────────

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || canvas.width === 0) return
    const ctx = canvas.getContext('2d')
    const { image, mode, zoom, panOffset, circles, selectedId, pendingPoint, zoomAnchor } = stateRef.current
    const mousePos = mousePosRef.current

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#0d0d0d'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    if (!image) {
      ctx.fillStyle = '#444'
      ctx.font = '15px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('Upload an image to get started', canvas.width / 2, canvas.height / 2)
      return
    }

    // Image
    ctx.save()
    ctx.setTransform(zoom, 0, 0, zoom, panOffset.x, panOffset.y)
    ctx.drawImage(image, 0, 0)
    ctx.restore()

    // Circles (drawn in image-space so lines scale correctly)
    ctx.save()
    ctx.setTransform(zoom, 0, 0, zoom, panOffset.x, panOffset.y)
    for (const c of circles) {
      const isSelected = c.id === selectedId
      ctx.setLineDash([])
      ctx.strokeStyle = c.color
      ctx.lineWidth = (isSelected ? 2.5 : 1.5) / zoom

      ctx.beginPath()
      ctx.arc(c.cx, c.cy, c.r, 0, Math.PI * 2)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(c.cx - c.r, c.cy)
      ctx.lineTo(c.cx + c.r, c.cy)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(c.cx, c.cy - c.r)
      ctx.lineTo(c.cx, c.cy + c.r)
      ctx.stroke()

      if (isSelected) {
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'
        ctx.lineWidth = 1 / zoom
        ctx.setLineDash([5 / zoom, 5 / zoom])
        ctx.beginPath()
        ctx.arc(c.cx, c.cy, c.r + 6 / zoom, 0, Math.PI * 2)
        ctx.stroke()
        ctx.setLineDash([])
      }
    }
    ctx.restore()

    // Live preview while placing second diameter point
    if (mode === 'place-second' && pendingPoint && mousePos) {
      const p1 = pendingPoint
      const p2 = mousePos
      const cx = (p1.x + p2.x) / 2
      const cy = (p1.y + p2.y) / 2
      const r = Math.hypot(p2.x - p1.x, p2.y - p1.y) / 2
      const previewColor = COLORS[circles.length % COLORS.length]

      ctx.save()
      ctx.setTransform(zoom, 0, 0, zoom, panOffset.x, panOffset.y)
      ctx.globalAlpha = 0.65
      ctx.strokeStyle = previewColor
      ctx.lineWidth = 1.5 / zoom

      if (r > 2) {
        ctx.setLineDash([])
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(cx - r, cy)
        ctx.lineTo(cx + r, cy)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(cx, cy - r)
        ctx.lineTo(cx, cy + r)
        ctx.stroke()
      }

      // Diameter guide line
      ctx.setLineDash([5 / zoom, 5 / zoom])
      ctx.beginPath()
      ctx.moveTo(p1.x, p1.y)
      ctx.lineTo(p2.x, p2.y)
      ctx.stroke()
      ctx.setLineDash([])

      // First-point dot
      ctx.globalAlpha = 1
      ctx.fillStyle = previewColor
      ctx.beginPath()
      ctx.arc(p1.x, p1.y, 4 / zoom, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // Zoom anchor crosshair
    if (mode === 'zoom-setup' && zoomAnchor) {
      const sx = zoomAnchor.x * zoom + panOffset.x
      const sy = zoomAnchor.y * zoom + panOffset.y
      const arm = 14
      ctx.save()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(sx - arm, sy); ctx.lineTo(sx + arm, sy)
      ctx.moveTo(sx, sy - arm); ctx.lineTo(sx, sy + arm)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(sx, sy, 5, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
  }, []) // reads everything from refs — no deps needed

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

  // Redraw on any state change
  useEffect(() => {
    draw()
  }, [image, mode, zoom, panOffset, circles, selectedId, pendingPoint, zoomAnchor, draw])

  // ─── Coordinate helpers ──────────────────────────────────────────────────────

  const screenToImage = useCallback((sx, sy) => {
    const { zoom, panOffset } = stateRef.current
    return { x: (sx - panOffset.x) / zoom, y: (sy - panOffset.y) / zoom }
  }, [])

  const hitTestCircle = useCallback((sx, sy) => {
    const { circles, zoom, panOffset } = stateRef.current
    for (let i = circles.length - 1; i >= 0; i--) {
      const c = circles[i]
      const csx = c.cx * zoom + panOffset.x
      const csy = c.cy * zoom + panOffset.y
      const csr = c.r * zoom
      const dist = Math.hypot(sx - csx, sy - csy)
      if (Math.abs(dist - csr) < 8 || dist < 8) return c
    }
    return null
  }, [])

  // ─── Mouse events ────────────────────────────────────────────────────────────

  const handleMouseDown = useCallback((e) => {
    if (e.button !== 0) return
    const rect = canvasRef.current.getBoundingClientRect()
    const sx = e.clientX - rect.left
    const sy = e.clientY - rect.top
    isDraggingRef.current = false
    dragStartRef.current = {
      mouseX: sx, mouseY: sy,
      panX: stateRef.current.panOffset.x,
      panY: stateRef.current.panOffset.y,
    }
  }, [])

  const handleMouseMove = useCallback((e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    const sx = e.clientX - rect.left
    const sy = e.clientY - rect.top

    if (e.buttons === 1 && dragStartRef.current) {
      const dx = sx - dragStartRef.current.mouseX
      const dy = sy - dragStartRef.current.mouseY
      if (!isDraggingRef.current && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
        isDraggingRef.current = true
      }
      if (isDraggingRef.current) {
        setPanOffset({
          x: dragStartRef.current.panX + dx,
          y: dragStartRef.current.panY + dy,
        })
      }
    } else {
      // Hover — update cursor position for live preview
      mousePosRef.current = screenToImage(sx, sy)
      if (stateRef.current.mode === 'place-second') draw()
    }
  }, [screenToImage, setPanOffset, draw])

  const handleMouseUp = useCallback(() => {
    dragStartRef.current = null
  }, [])

  const handleMouseLeave = useCallback(() => {
    dragStartRef.current = null
    if (mousePosRef.current !== null) {
      mousePosRef.current = null
      if (stateRef.current.mode === 'place-second') draw()
    }
  }, [draw])

  const handleClick = useCallback((e) => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false
      return
    }
    const rect = canvasRef.current.getBoundingClientRect()
    const sx = e.clientX - rect.left
    const sy = e.clientY - rect.top
    const { mode, onCanvasClick, onSelectCircle } = stateRef.current

    if (mode === 'place-first' || mode === 'place-second') {
      onCanvasClick(screenToImage(sx, sy))
    } else if (mode === 'idle') {
      const hit = hitTestCircle(sx, sy)
      onSelectCircle(hit ? hit.id : null)
    }
  }, [screenToImage, hitTestCircle])

  const handleDblClick = useCallback((e) => {
    if (stateRef.current.mode !== 'zoom-setup') return
    const rect = canvasRef.current.getBoundingClientRect()
    const sx = e.clientX - rect.left
    const sy = e.clientY - rect.top
    stateRef.current.onSetZoomAnchor(screenToImage(sx, sy))
  }, [screenToImage])

  // ─── Keyboard ────────────────────────────────────────────────────────────────

  useEffect(() => {
    const onKeyDown = (e) => {
      const { selectedId, mode, onMoveCircle, onResizeCircle } = stateRef.current
      if (!selectedId || mode !== 'idle') return
      const moves = {
        ArrowUp: [0, -1], ArrowDown: [0, 1],
        ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      }
      if (moves[e.key]) {
        e.preventDefault()
        onMoveCircle(...moves[e.key])
      } else if (e.key === '-') {
        e.preventDefault()
        onResizeCircle(-1)
      } else if (e.key === '+') {
        e.preventDefault()
        onResizeCircle(1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // ─── Cursor ──────────────────────────────────────────────────────────────────

  const cursor =
    mode === 'zoom-setup' || mode === 'place-first' || mode === 'place-second'
      ? 'crosshair'
      : 'default'

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', cursor }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      onDoubleClick={handleDblClick}
    />
  )
}
