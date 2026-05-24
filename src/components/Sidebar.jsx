import { useRef, useEffect } from 'react'

export default function Sidebar({
  image, mode, zoom, zoomAnchor, circles, selectedId,
  onImageUpload, onZoomChange, onAcceptZoom, onNewCircle, onSelectCircle,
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

  // Thumbnail — redraws whenever image or circles change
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
    for (const c of circles) {
      const cx = c.cx * scale
      const cy = c.cy * scale
      const r = c.r * scale
      ctx.strokeStyle = c.color
      ctx.lineWidth = 1
      ctx.setLineDash([])
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke()
    }
  }, [image, circles])

  const inCircleMode = mode === 'idle' || mode === 'place-first' || mode === 'place-second'
  const isPlacing = mode === 'place-first' || mode === 'place-second'

  return (
    <div className="sidebar">
      <div className="sidebar-section">
        <button className="btn btn-blue" onClick={() => fileInputRef.current?.click()}>
          {image ? 'Change Image' : 'Upload Image'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
      </div>

      {image && (
        <>
          <div className="sidebar-section thumb-section">
            <canvas
              ref={thumbRef}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            />
          </div>

          {mode === 'zoom-setup' && (
            <div className="sidebar-section">
              <div className="section-title">Zoom Setup</div>
              {!zoomAnchor ? (
                <p className="hint">Double-click anywhere on the image to set a zoom center point.</p>
              ) : (
                <>
                  <span className="label">Zoom: <strong>{zoom.toFixed(1)}×</strong></span>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    step="0.1"
                    value={zoom}
                    onChange={(e) => onZoomChange(parseFloat(e.target.value))}
                    className="slider"
                  />
                </>
              )}
              <button className="btn btn-green" onClick={onAcceptZoom}>
                {zoomAnchor ? 'Accept Zoom' : 'Skip Zoom'}
              </button>
            </div>
          )}

          {inCircleMode && (
            <div className="sidebar-section">
              <button
                className="btn btn-blue"
                onClick={onNewCircle}
                disabled={isPlacing}
              >
                + New Circle
              </button>
              {mode === 'place-first' && (
                <p className="hint">Click a point on the image for one end of the diameter.</p>
              )}
              {mode === 'place-second' && (
                <p className="hint">Click a second point to complete the circle.</p>
              )}
            </div>
          )}

          {circles.length > 0 && inCircleMode && (
            <div className="sidebar-section">
              <div className="section-title">Circles</div>
              {circles.map((c, i) => (
                <div
                  key={c.id}
                  className={`circle-item${c.id === selectedId ? ' selected' : ''}`}
                  onClick={() => onSelectCircle(c.id)}
                >
                  <span className="circle-dot" style={{ background: c.color }} />
                  <span>Circle {i + 1}</span>
                </div>
              ))}
              {selectedId && (
                <p className="hint">Arrow keys move the selected circle 1 px at a time.</p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
