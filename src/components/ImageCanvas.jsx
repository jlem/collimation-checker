import { useRef, useEffect, useCallback } from 'react'
import { COLORS, circumscribedCircle } from '../constants'

const TOOLTIP_TEXT = {
  'place-first': 'Place first point',
  'place-second': 'Place second point',
  'place-third': 'Place final point to complete the circle',
}

export default function ImageCanvas({
  image, mode, zoom, panOffset, setPanOffset,
  circles, selectedId, pendingPoints, zoomAnchor,
  onSetZoomAnchor, onCanvasClick, onSelectCircle, onMoveCircle, onResizeCircle, onCanvasSizeChange,
}) {
  const canvasRef = useRef(null)
  const tooltipRef = useRef(null)
  const stateRef = useRef({})
  const mousePosRef = useRef(null)
  const isDraggingRef = useRef(false)
  const dragStartRef = useRef(null)

  stateRef.current = {
    image, mode, zoom, panOffset, circles, selectedId, pendingPoints, zoomAnchor,
    onSetZoomAnchor, onCanvasClick, onSelectCircle, onMoveCircle, onResizeCircle,
  }

  // ─── Draw ───────────────────────────────────────────────────────────────────

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || canvas.width === 0) return
    const ctx = canvas.getContext('2d')
    const { image, mode, zoom, panOffset, circles, selectedId, pendingPoints, zoomAnchor } = stateRef.current
    const mousePos = mousePosRef.current
    const previewColor = COLORS[circles.length % COLORS.length]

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

    // Placed circles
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
      ctx.moveTo(c.cx - c.r, c.cy); ctx.lineTo(c.cx + c.r, c.cy)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(c.cx, c.cy - c.r); ctx.lineTo(c.cx, c.cy + c.r)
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

    // ── Placement previews ──────────────────────────────────────────────────

    // Numbered dots for each pending point
    if (pendingPoints.length > 0) {
      ctx.save()
      ctx.setTransform(zoom, 0, 0, zoom, panOffset.x, panOffset.y)
      const dotR = 7.5 / zoom
      for (let i = 0; i < pendingPoints.length; i++) {
        const pt = pendingPoints[i]
        ctx.setLineDash([])
        ctx.globalAlpha = 1

        ctx.fillStyle = previewColor
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, dotR, 0, Math.PI * 2)
        ctx.fill()

        ctx.strokeStyle = 'rgba(0,0,0,0.65)'
        ctx.lineWidth = 1 / zoom
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, dotR, 0, Math.PI * 2)
        ctx.stroke()

        ctx.fillStyle = '#fff'
        ctx.font = `bold ${15 / zoom}px system-ui`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(i + 1), pt.x, pt.y)
      }
      ctx.restore()
    }

    // Dashed guide line from point 1 to cursor (place-second)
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

    // Live circumscribed circle preview from points 1+2 to cursor (place-third)
    if (mode === 'place-third' && pendingPoints.length === 2 && mousePos) {
      const circ = circumscribedCircle(pendingPoints[0], pendingPoints[1], mousePos)
      if (circ && circ.r > 2 && circ.r < 1e6) {
        ctx.save()
        ctx.setTransform(zoom, 0, 0, zoom, panOffset.x, panOffset.y)
        ctx.globalAlpha = 0.65
        ctx.strokeStyle = previewColor
        ctx.lineWidth = 1.5 / zoom
        ctx.setLineDash([])

        ctx.beginPath()
        ctx.arc(circ.cx, circ.cy, circ.r, 0, Math.PI * 2)
        ctx.stroke()

        ctx.beginPath()
        ctx.moveTo(circ.cx - circ.r, circ.cy); ctx.lineTo(circ.cx + circ.r, circ.cy)
        ctx.stroke()

        ctx.beginPath()
        ctx.moveTo(circ.cx, circ.cy - circ.r); ctx.lineTo(circ.cx, circ.cy + circ.r)
        ctx.stroke()

        ctx.restore()
      }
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
  }, [image, mode, zoom, panOffset, circles, selectedId, pendingPoints, zoomAnchor, draw])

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
      mousePosRef.current = screenToImage(sx, sy)
      const { mode } = stateRef.current
      if (mode === 'place-second' || mode === 'place-third') draw()

      // Update tooltip position and visibility via direct DOM (avoids re-renders)
      const tip = tooltipRef.current
      if (tip) {
        const text = TOOLTIP_TEXT[mode]
        tip.style.left = `${sx + 16}px`
        tip.style.top = `${sy + 16}px`
        tip.style.opacity = text ? '1' : '0'
      }
    }
  }, [screenToImage, setPanOffset, draw])

  const handleMouseUp = useCallback(() => {
    dragStartRef.current = null
  }, [])

  const handleMouseLeave = useCallback(() => {
    dragStartRef.current = null
    if (tooltipRef.current) tooltipRef.current.style.opacity = '0'
    if (mousePosRef.current !== null) {
      mousePosRef.current = null
      const { mode } = stateRef.current
      if (mode === 'place-second' || mode === 'place-third') draw()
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

    if (mode === 'place-first' || mode === 'place-second' || mode === 'place-third') {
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
    mode === 'zoom-setup' || mode === 'place-first' || mode === 'place-second' || mode === 'place-third'
      ? 'crosshair'
      : 'default'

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
        onDoubleClick={handleDblClick}
      />
      <div ref={tooltipRef} className="canvas-tooltip">
        {TOOLTIP_TEXT[mode]}
      </div>
    </div>
  )
}
