import type { CSSProperties } from 'react'
import type { MapDecoration } from './types'

export function MapDecorations({ marks, logos }: {
  marks?: MapDecoration[]
  logos?: Record<string, string>
}) {
  if (!marks?.length) return null
  const stocks = marks.filter(mark => mark.kind === 'stock')
  const wordmarks = marks.filter(mark => mark.kind === 'logo')
  return <><div className="map-decorations" aria-hidden="true">
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">
      {stocks.map((mark, i) => <polygon key={i}
        points={mark.points.map(([x, y]) => [x * 1000, y * 1000].join(',')).join(' ')}
        fill={mark.channel === 'st' ? '#fff2c2' : '#e4f4e4'} />)}
    </svg>
    {wordmarks.map((mark, i) => {
      const src = logos?.[mark.key]
      const style = { left: `${mark.x * 100}%`, top: `${mark.y * 100}%`,
        width: `${mark.width * 100}%`, height: `${mark.height * 100}%`, opacity: mark.opacity,
        transform: `translate(-50%,-50%) rotate(${mark.angle}deg)` }
      return src?.startsWith('data:image/png;base64,')
        ? <img key={'logo-' + i} className="map-sale-logo" data-style={mark.style} style={style} src={src} alt="" />
        : <span key={'logo-' + i} className="map-sale-logo" data-style={mark.style} style={style}>{mark.label}</span>
    })}
  </div>
  {stocks.length > 0 && <div className="map-stock-names" aria-hidden="true">
    {stocks.map((mark, i) => {
      const fitted = Number.isFinite(mark.label_size)
      const style = { left: `${mark.x * 100}%`, top: `${mark.y * 100}%`,
        ...(fitted ? { '--stock-label-size': `${mark.label_size! * 100}cqw` } : {}) } as CSSProperties
      return <span key={'stock-' + i} className="map-stock-name" data-fitted={fitted ? '' : undefined}
        style={style}>{mark.label}</span>
    })}
  </div>}</>
}
