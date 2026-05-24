import { useState, useRef, useCallback } from 'react'
import ImageCanvas from './components/ImageCanvas'
import Sidebar from './components/Sidebar'
import { COLORS } from './constants'
import './App.css'

export default function App() {
  const [image, setImage] = useState(null)
  const [mode, setMode] = useState('upload') // upload | zoom-setup | idle | place-first | place-second
  const [zoom, setZoom] = useState(1)
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 })
  const [zoomAnchor, setZoomAnchor] = useState(null) // image-space {x,y}
  const [circles, setCircles] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [pendingPoint, setPendingPoint] = useState(null) // first click when placing a circle

  const canvasSizeRef = useRef({ width: 0, height: 0 })

  const handleCanvasSizeChange = useCallback((size) => {
    canvasSizeRef.current = size
  }, [])

  const handleImageUpload = useCallback((img) => {
    const { width, height } = canvasSizeRef.current
    setImage(img)
    setMode('zoom-setup')
    setZoom(1)
    setCircles([])
    setSelectedId(null)
    setPendingPoint(null)
    setZoomAnchor(null)
    setPanOffset({
      x: (width - img.naturalWidth) / 2,
      y: (height - img.naturalHeight) / 2,
    })
  }, [])

  const handleSetZoomAnchor = useCallback((pt) => {
    setZoomAnchor(pt)
  }, [])

  const handleZoomChange = useCallback((newZoom) => {
    if (!zoomAnchor) return
    const { width, height } = canvasSizeRef.current
    setZoom(newZoom)
    setPanOffset({
      x: width / 2 - zoomAnchor.x * newZoom,
      y: height / 2 - zoomAnchor.y * newZoom,
    })
  }, [zoomAnchor])

  const handleAcceptZoom = useCallback(() => {
    setMode('idle')
  }, [])

  const handleNewCircle = useCallback(() => {
    setMode('place-first')
    setSelectedId(null)
    setPendingPoint(null)
  }, [])

  const handleCanvasClick = useCallback((imagePoint) => {
    if (mode === 'place-first') {
      setPendingPoint(imagePoint)
      setMode('place-second')
    } else if (mode === 'place-second' && pendingPoint) {
      const p1 = pendingPoint
      const p2 = imagePoint
      const cx = (p1.x + p2.x) / 2
      const cy = (p1.y + p2.y) / 2
      const r = Math.hypot(p2.x - p1.x, p2.y - p1.y) / 2
      if (r > 2) {
        const id = crypto.randomUUID()
        setCircles(prev => {
          const color = COLORS[prev.length % COLORS.length]
          return [...prev, { id, cx, cy, r, color }]
        })
        setSelectedId(id)
      }
      setPendingPoint(null)
      setMode('idle')
    }
  }, [mode, pendingPoint])

  const handleSelectCircle = useCallback((id) => {
    setSelectedId(id)
  }, [])

  const handleMoveCircle = useCallback((dx, dy) => {
    setCircles(prev => prev.map(c =>
      c.id === selectedId ? { ...c, cx: c.cx + dx, cy: c.cy + dy } : c
    ))
  }, [selectedId])

  const handleResizeCircle = useCallback((dr) => {
    setCircles(prev => prev.map(c =>
      c.id === selectedId ? { ...c, r: Math.max(1, c.r + dr) } : c
    ))
  }, [selectedId])

  return (
    <div className="app">
      <div className="canvas-area">
        <ImageCanvas
          image={image}
          mode={mode}
          zoom={zoom}
          panOffset={panOffset}
          setPanOffset={setPanOffset}
          circles={circles}
          selectedId={selectedId}
          pendingPoint={pendingPoint}
          zoomAnchor={zoomAnchor}
          onSetZoomAnchor={handleSetZoomAnchor}
          onCanvasClick={handleCanvasClick}
          onSelectCircle={handleSelectCircle}
          onMoveCircle={handleMoveCircle}
          onResizeCircle={handleResizeCircle}
          onCanvasSizeChange={handleCanvasSizeChange}
        />
      </div>
      <Sidebar
        image={image}
        mode={mode}
        zoom={zoom}
        zoomAnchor={zoomAnchor}
        circles={circles}
        selectedId={selectedId}
        onImageUpload={handleImageUpload}
        onZoomChange={handleZoomChange}
        onAcceptZoom={handleAcceptZoom}
        onNewCircle={handleNewCircle}
        onSelectCircle={handleSelectCircle}
      />
    </div>
  )
}
