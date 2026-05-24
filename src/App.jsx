import { useState, useRef, useCallback } from 'react'
import ImageCanvas from './components/ImageCanvas'
import Sidebar from './components/Sidebar'
import { COLORS, circumscribedCircle } from './constants'
import './App.css'

export default function App() {
  const [image, setImage] = useState(null)
  const [mode, setMode] = useState('upload') // upload | zoom-setup | idle | place-first | place-second | place-third
  const [zoom, setZoom] = useState(1)
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 })
  const [zoomAnchor, setZoomAnchor] = useState(null)
  const [circles, setCircles] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [pendingPoints, setPendingPoints] = useState([]) // accumulates up to 2 points before circle is placed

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
    setPendingPoints([])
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
    setPendingPoints([])
  }, [])

  const handleCanvasClick = useCallback((imagePoint) => {
    if (mode === 'place-first') {
      setPendingPoints([imagePoint])
      setMode('place-second')
    } else if (mode === 'place-second') {
      setPendingPoints(prev => [...prev, imagePoint])
      setMode('place-third')
    } else if (mode === 'place-third') {
      setPendingPoints(prev => {
        const [p1, p2] = prev
        const result = circumscribedCircle(p1, p2, imagePoint)
        if (result && result.r > 2) {
          const id = crypto.randomUUID()
          setCircles(c => {
            const color = COLORS[c.length % COLORS.length]
            return [...c, { id, ...result, color }]
          })
          setSelectedId(id)
        }
        return []
      })
      setMode('idle')
    }
  }, [mode])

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
          pendingPoints={pendingPoints}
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
