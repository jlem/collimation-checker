import { useState, useRef, useCallback } from 'react'
import ImageCanvas from './components/ImageCanvas'
import Sidebar from './components/Sidebar'
import { COLORS, circumscribedCircle, fitEllipse } from './constants'
import './App.css'

export default function App() {
  const [image, setImage] = useState(null)
  // upload | idle | place-first | place-second | place-third | place-fourth
  const [mode, setMode] = useState('upload')
  const [placingType, setPlacingType] = useState(null) // 'circle' | 'ellipse'
  const [zoom, setZoom] = useState(1)
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 })
  const [shapes, setShapes] = useState([]) // { id, type:'circle'|'ellipse', color, ...params }
  const [selectedId, setSelectedId] = useState(null)
  const [pendingPoints, setPendingPoints] = useState([])
  const [pendingColor, setPendingColor] = useState(null)
  const [showZoomHint, setShowZoomHint] = useState(false)

  const canvasSizeRef = useRef({ width: 0, height: 0 })
  const fileInputRef = useRef(null)

  const handleCanvasSizeChange = useCallback((size) => {
    canvasSizeRef.current = size
  }, [])

  const handleImageUpload = useCallback((img) => {
    const { width, height } = canvasSizeRef.current
    setImage(img)
    setMode('idle')
    setShowZoomHint(true)
    setZoom(1)
    setShapes([])
    setSelectedId(null)
    setPendingPoints([])
    setPlacingType(null)
    setPanOffset({
      x: (width - img.naturalWidth) / 2,
      y: (height - img.naturalHeight) / 2,
    })
  }, [])

  const handleFileChange = useCallback((e) => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    const reader = new FileReader()
    reader.onload = (ev) => {
      const img = new Image()
      img.onload = () => handleImageUpload(img)
      img.src = ev.target.result
    }
    reader.readAsDataURL(file)
  }, [handleImageUpload])

  const handleUploadClick = useCallback(() => fileInputRef.current?.click(), [])

  const handleWheelZoom = useCallback((newZoom, newPanOffset) => {
    setZoom(newZoom)
    setPanOffset(newPanOffset)
    setShowZoomHint(false)
  }, [])

  const handleDismissZoomHint = useCallback(() => setShowZoomHint(false), [])

  const handleNewCircle = useCallback(() => {
    const used = new Set(shapes.map(s => s.color))
    setPendingColor(COLORS.find(c => !used.has(c)) ?? COLORS[shapes.length % COLORS.length])
    setMode('place-first')
    setPlacingType('circle')
    setSelectedId(null)
    setPendingPoints([])
    setShowZoomHint(false)
  }, [shapes])

  const handleNewEllipse = useCallback(() => {
    const used = new Set(shapes.map(s => s.color))
    setPendingColor(COLORS.find(c => !used.has(c)) ?? COLORS[shapes.length % COLORS.length])
    setMode('place-first')
    setPlacingType('ellipse')
    setSelectedId(null)
    setPendingPoints([])
    setShowZoomHint(false)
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
            setShapes(s => {
              const n = s.filter(sh => sh.type === 'circle').length + 1
              return [...s, { id, type: 'circle', name: `Circle ${n}`, color: pendingColor, ...result }]
            })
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
          setShapes(s => {
            const n = s.filter(sh => sh.type === 'ellipse').length + 1
            return [...s, { id, type: 'ellipse', name: `Ellipse ${n}`, color: pendingColor, ...result }]
          })
          setSelectedId(id)
        }
        return []
      })
      setMode('idle')
    }
  }, [mode, placingType, pendingColor])

  const handleSelectShape = useCallback((id) => setSelectedId(id), [])

  const handleNameChange = useCallback((id, name) => {
    setShapes(prev => prev.map(s => s.id === id ? { ...s, name } : s))
  }, [])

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
      const scale = (s.a + dr) / s.a
      if (scale <= 0) return s
      return { ...s, a: s.a * scale, b: s.b * scale }
    }))
  }, [selectedId])

  return (
    <div className="app">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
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
          onWheelZoom={handleWheelZoom}
          showZoomHint={showZoomHint}
          onDismissZoomHint={handleDismissZoomHint}
          onCanvasClick={handleCanvasClick}
          onSelectShape={handleSelectShape}
          onMoveShape={handleMoveShape}
          onResizeShape={handleResizeShape}
          onColorChange={handleColorChange}
          onCanvasSizeChange={handleCanvasSizeChange}
          onUploadClick={handleUploadClick}
        />
      </div>
      <Sidebar
        image={image}
        mode={mode}
        placingType={placingType}
        shapes={shapes}
        selectedId={selectedId}
        onUploadClick={handleUploadClick}
        onNewCircle={handleNewCircle}
        onNewEllipse={handleNewEllipse}
        onSelectShape={handleSelectShape}
        onDeleteShape={handleDeleteShape}
        onNameChange={handleNameChange}
      />
    </div>
  )
}
