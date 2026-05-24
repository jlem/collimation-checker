import { useState, useRef, useCallback } from 'react'
import ImageCanvas from './components/ImageCanvas'
import Sidebar from './components/Sidebar'
import { COLORS, circumscribedCircle, fitEllipse } from './constants'
import './App.css'

export default function App() {
  const [image, setImage] = useState(null)
  // upload | zoom-setup | idle | place-first | place-second | place-third | place-fourth
  const [mode, setMode] = useState('upload')
  const [placingType, setPlacingType] = useState(null) // 'circle' | 'ellipse'
  const [zoom, setZoom] = useState(1)
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 })
  const [zoomAnchor, setZoomAnchor] = useState(null)
  const [shapes, setShapes] = useState([]) // { id, type:'circle'|'ellipse', color, ...params }
  const [selectedId, setSelectedId] = useState(null)
  const [pendingPoints, setPendingPoints] = useState([])
  const [pendingColor, setPendingColor] = useState(null)

  const canvasSizeRef = useRef({ width: 0, height: 0 })

  const handleCanvasSizeChange = useCallback((size) => {
    canvasSizeRef.current = size
  }, [])

  const handleImageUpload = useCallback((img) => {
    const { width, height } = canvasSizeRef.current
    setImage(img)
    setMode('zoom-setup')
    setZoom(1)
    setShapes([])
    setSelectedId(null)
    setPendingPoints([])
    setPlacingType(null)
    setZoomAnchor(null)
    setPanOffset({
      x: (width - img.naturalWidth) / 2,
      y: (height - img.naturalHeight) / 2,
    })
  }, [])

  const handleSetZoomAnchor = useCallback((pt) => setZoomAnchor(pt), [])

  const handleZoomChange = useCallback((newZoom) => {
    if (!zoomAnchor) return
    const { width, height } = canvasSizeRef.current
    setZoom(newZoom)
    setPanOffset({
      x: width / 2 - zoomAnchor.x * newZoom,
      y: height / 2 - zoomAnchor.y * newZoom,
    })
  }, [zoomAnchor])

  const handleAcceptZoom = useCallback(() => setMode('idle'), [])

  const handleNewCircle = useCallback(() => {
    const used = new Set(shapes.map(s => s.color))
    setPendingColor(COLORS.find(c => !used.has(c)) ?? COLORS[shapes.length % COLORS.length])
    setMode('place-first')
    setPlacingType('circle')
    setSelectedId(null)
    setPendingPoints([])
  }, [shapes])

  const handleNewEllipse = useCallback(() => {
    const used = new Set(shapes.map(s => s.color))
    setPendingColor(COLORS.find(c => !used.has(c)) ?? COLORS[shapes.length % COLORS.length])
    setMode('place-first')
    setPlacingType('ellipse')
    setSelectedId(null)
    setPendingPoints([])
  }, [shapes])

  const handleCanvasClick = useCallback((imagePoint) => {
    if (mode === 'place-first') {
      setPendingPoints([imagePoint])
      setMode('place-second')

    } else if (mode === 'place-second') {
      setPendingPoints(prev => [...prev, imagePoint])
      setMode('place-third')

    } else if (mode === 'place-third') {
      if (placingType === 'circle') {
        setPendingPoints(prev => {
          const [p1, p2] = prev
          const result = circumscribedCircle(p1, p2, imagePoint)
          if (result && result.r > 2) {
            const id = crypto.randomUUID()
            setShapes(s => [...s, { id, type: 'circle', color: pendingColor, ...result }])
            setSelectedId(id)
          }
          return []
        })
        setMode('idle')
      } else {
        setPendingPoints(prev => [...prev, imagePoint])
        setMode('place-fourth')
      }

    } else if (mode === 'place-fourth') {
      setPendingPoints(prev => {
        const result = fitEllipse([...prev, imagePoint])
        if (result && result.a > 2) {
          const id = crypto.randomUUID()
          setShapes(s => [...s, { id, type: 'ellipse', color: pendingColor, ...result }])
          setSelectedId(id)
        }
        return []
      })
      setMode('idle')
    }
  }, [mode, placingType, pendingColor])

  const handleSelectShape = useCallback((id) => setSelectedId(id), [])

  const handleColorChange = useCallback((id, color) => {
    setShapes(prev => prev.map(s => s.id === id ? { ...s, color } : s))
  }, [])

  const handleDeleteShape = useCallback((id) => {
    setShapes(prev => prev.filter(s => s.id !== id))
    setSelectedId(prev => prev === id ? null : prev)
  }, [])

  const handleMoveShape = useCallback((dx, dy) => {
    setShapes(prev => prev.map(s =>
      s.id === selectedId ? { ...s, cx: s.cx + dx, cy: s.cy + dy } : s
    ))
  }, [selectedId])

  const handleResizeShape = useCallback((dr) => {
    setShapes(prev => prev.map(s => {
      if (s.id !== selectedId) return s
      if (s.type === 'circle') return { ...s, r: Math.max(1, s.r + dr) }
      // For ellipses scale both axes proportionally
      const scale = (s.a + dr) / s.a
      if (scale <= 0) return s
      return { ...s, a: s.a * scale, b: s.b * scale }
    }))
  }, [selectedId])

  return (
    <div className="app">
      <div className="canvas-area">
        <ImageCanvas
          image={image}
          mode={mode}
          placingType={placingType}
          zoom={zoom}
          panOffset={panOffset}
          setPanOffset={setPanOffset}
          shapes={shapes}
          selectedId={selectedId}
          pendingPoints={pendingPoints}
          pendingColor={pendingColor}
          zoomAnchor={zoomAnchor}
          onSetZoomAnchor={handleSetZoomAnchor}
          onCanvasClick={handleCanvasClick}
          onSelectShape={handleSelectShape}
          onMoveShape={handleMoveShape}
          onResizeShape={handleResizeShape}
          onColorChange={handleColorChange}
          onCanvasSizeChange={handleCanvasSizeChange}
        />
      </div>
      <Sidebar
        image={image}
        mode={mode}
        placingType={placingType}
        zoom={zoom}
        zoomAnchor={zoomAnchor}
        shapes={shapes}
        selectedId={selectedId}
        onImageUpload={handleImageUpload}
        onZoomChange={handleZoomChange}
        onAcceptZoom={handleAcceptZoom}
        onNewCircle={handleNewCircle}
        onNewEllipse={handleNewEllipse}
        onSelectShape={handleSelectShape}
        onDeleteShape={handleDeleteShape}
      />
    </div>
  )
}
