import { useRef, useEffect } from 'react'

function PictureIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor"
      strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"
      style={{ display: 'block', flexShrink: 0 }}>
      <rect x="1" y="2" width="12" height="10" rx="1.5" />
      <circle cx="10.5" cy="5" r="1.2" />
      <polyline points="1,9.5 4.5,6 7.5,9.5 9.5,7.5 13,9.5" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <line x1="2" y1="3.5" x2="11" y2="3.5" />
      <path d="M4.5 3.5V2.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1" />
      <path d="M3.5 3.5l.5 7.5a1 1 0 0 0 1 .9h3a1 1 0 0 0 1-.9l.5-7.5" />
      <line x1="5.5" y1="6" x2="5.5" y2="9.5" />
      <line x1="7.5" y1="6" x2="7.5" y2="9.5" />
    </svg>
  )
}

export default function Sidebar({
  image, mode, placingType, shapes, selectedId,
  onUploadClick, onNewCircle, onNewEllipse, onSelectShape, onDeleteShape, onNameChange,
}) {
  const thumbRef = useRef(null)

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
        <button className="btn btn-blue"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}
          onClick={onUploadClick}>
          <PictureIcon />
          {image ? 'Change Image' : 'Upload Image'}
        </button>
      </div>

      {image && (
        <>
          <div className="sidebar-section thumb-section">
            <canvas ref={thumbRef} style={{ width: '100%', height: 'auto', display: 'block' }} />
          </div>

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
                  <input
                    className="shape-name-input"
                    value={s.name ?? (s.type === 'ellipse' ? `Ellipse ${i + 1}` : `Circle ${i + 1}`)}
                    onChange={e => onNameChange(s.id, e.target.value)}
                    onKeyDown={e => {
                      e.stopPropagation()
                      if (e.key === 'Enter') e.target.blur()
                    }}
                  />
                  <button
                    className="btn-delete"
                    title="Remove"
                    onClick={(e) => { e.stopPropagation(); onDeleteShape(s.id) }}
                  >
                    <TrashIcon />
                  </button>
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
