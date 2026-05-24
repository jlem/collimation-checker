import { useRef, useEffect } from 'react'

export default function Sidebar({
  image, mode, placingType, zoom, zoomAnchor, shapes, selectedId,
  onImageUpload, onZoomChange, onAcceptZoom, onNewCircle, onNewEllipse, onSelectShape,
}) {
  const fileInputRef = useRef(null)
  const thumbRef = useRef(null)

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    const reader = new FileReader()
    reader.onload = (ev) => {
      const img = new Image()
      img.onload = () => onImageUpload(img)
      img.src = ev.target.result
    }
    reader.readAsDataURL(file)
  }

  // Thumbnail
  useEffect(() => {
    const canvas = thumbRef.current
    if (!canvas || !image) return
    const W = canvas.offsetWidth || 226
    const H = Math.round(W * (image.naturalHeight / image.naturalWidth))
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, W, H)
    const scale = W / image.naturalWidth

    for (const s of shapes) {
      ctx.strokeStyle = s.color
      ctx.lineWidth = 1
      ctx.setLineDash([])

      if (s.type === 'circle') {
        const cx = s.cx * scale, cy = s.cy * scale, r = s.r * scale
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke()

      } else if (s.type === 'ellipse') {
        const cx = s.cx * scale, cy = s.cy * scale
        const a = s.a * scale, b = s.b * scale
        const cosA = Math.cos(s.angle), sinA = Math.sin(s.angle)
        const ext = 4 * a

        ctx.beginPath(); ctx.ellipse(cx, cy, a, b, s.angle, 0, Math.PI * 2); ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(cx - b * (-sinA), cy - b * cosA)
        ctx.lineTo(cx + b * (-sinA), cy + b * cosA)
        ctx.stroke()
        ctx.setLineDash([4, 3])
        ctx.lineWidth = 0.75
        ctx.beginPath()
        ctx.moveTo(cx - ext * cosA, cy - ext * sinA)
        ctx.lineTo(cx + ext * cosA, cy + ext * sinA)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.lineWidth = 1
      }
    }
  }, [image, shapes])

  const placing = mode === 'place-first' || mode === 'place-second' || mode === 'place-third' || mode === 'place-fourth'
  const inShapeMode = mode === 'idle' || placing

  const hintText = () => {
    if (!placing) return null
    const totalPts = placingType === 'ellipse' ? 4 : 3
    const placed = { 'place-first': 0, 'place-second': 1, 'place-third': 2, 'place-fourth': 3 }[mode]
    const next = placed + 1
    if (next < totalPts) return `Click point ${next} of ${totalPts} on the ${placingType === 'ellipse' ? "ellipse's" : "circle's"} edge.`
    return `Click point ${totalPts} of ${totalPts} to complete the ${placingType}.`
  }

  return (
    <div className="sidebar">
      <div className="sidebar-section">
        <button className="btn btn-blue" onClick={() => fileInputRef.current?.click()}>
          {image ? 'Change Image' : 'Upload Image'}
        </button>
        <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileChange} />
      </div>

      {image && (
        <>
          <div className="sidebar-section thumb-section">
            <canvas ref={thumbRef} style={{ width: '100%', height: 'auto', display: 'block' }} />
          </div>

          {mode === 'zoom-setup' && (
            <div className="sidebar-section">
              <div className="section-title">Zoom Setup</div>
              {!zoomAnchor
                ? <p className="hint">Double-click anywhere on the image to set a zoom center point.</p>
                : <>
                    <span className="label">Zoom: <strong>{zoom.toFixed(1)}×</strong></span>
                    <input type="range" min="1" max="10" step="0.1" value={zoom}
                      onChange={(e) => onZoomChange(parseFloat(e.target.value))} className="slider" />
                  </>
              }
              <button className="btn btn-green" onClick={onAcceptZoom}>
                {zoomAnchor ? 'Accept Zoom' : 'Skip Zoom'}
              </button>
            </div>
          )}

          {inShapeMode && (
            <div className="sidebar-section">
              <button className="btn btn-blue" onClick={onNewCircle} disabled={placing}>
                + New Circle
              </button>
              <button className="btn btn-blue" onClick={onNewEllipse} disabled={placing}>
                + New Ellipse
              </button>
              {hintText() && <p className="hint">{hintText()}</p>}
            </div>
          )}

          {shapes.length > 0 && inShapeMode && (
            <div className="sidebar-section">
              <div className="section-title">Shapes</div>
              {shapes.map((s, i) => (
                <div
                  key={s.id}
                  className={`circle-item${s.id === selectedId ? ' selected' : ''}`}
                  onClick={() => onSelectShape(s.id)}
                >
                  <span className="circle-dot" style={{ background: s.color }} />
                  <span>{s.type === 'ellipse' ? 'Ellipse' : 'Circle'} {i + 1}</span>
                </div>
              ))}
              {selectedId && <p className="hint">Arrow keys move · +/- resize</p>}
            </div>
          )}
        </>
      )}
    </div>
  )
}
