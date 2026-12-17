import type { CSSProperties } from 'react'
import type { MapDecoration } from './types'
import { FolderHighlightMark } from './FolderHighlightMark'

export const svgPoints = (points: [number, number][]) =>
  points.map(([x, y]) => `${x * 1000},${y * 1000}`).join(' ')

type LabelledArea = Extract<MapDecoration, { kind: 'stock' | 'space' }>
const isLowSpace = (mark: LabelledArea) => mark.kind === 'space' && ['ESCL', 'ETC'].includes(mark.channel)

function AreaLabel({ mark }: { mark: LabelledArea }) {
  if (!mark.label) return null
  const space = mark.kind === 'space'
  const fitted = Number.isFinite(mark.label_size)
  const style = { left: `${mark.x * 100}%`, top: `${mark.y * 100}%`,
    color: space ? mark.stroke : undefined,
    ...(fitted ? { [space ? '--space-label-size' : '--stock-label-size']: `${mark.label_size! * 100}cqw` } : {}) } as CSSProperties
  return <span className={space ? 'map-space-name' : 'map-stock-name'}
    data-fitted={!space && fitted ? '' : undefined} style={style}>{mark.label}</span>
}

export function MapDecorations({ marks, logos }: {
  marks?: MapDecoration[]
  logos?: Record<string, string>
}) {
  if (!marks?.length) return null
  const areas = marks.filter((mark): mark is LabelledArea => mark.kind === 'stock' || mark.kind === 'space')
  const walls = marks.filter(mark => mark.kind === 'wall_fill')
  const topLabels = areas.filter(mark => mark.label && !isLowSpace(mark))
  const wordmarks = marks.filter(mark => mark.kind === 'logo')
  return <><div className="map-decorations" aria-hidden="true">
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">
      {areas.map((mark, i) => <polygon key={i} points={svgPoints(mark.points)}
        fill={mark.kind === 'space' ? mark.fill ?? 'none' : mark.channel === 'st' ? '#fff2c2' : '#e4f4e4'}
        stroke={mark.kind === 'space' ? mark.stroke : undefined}
        strokeWidth={mark.kind === 'space' ? 1.35 : undefined} vectorEffect="non-scaling-stroke">
        {mark.kind === 'space' && mark.name && <title>{mark.name}</title>}
      </polygon>)}
      {walls.map((mark, i) => <polygon key={'wall-' + i} points={svgPoints(mark.points)}
        fill={mark.fill || (mark.channel === 'red' ? '#cf1531' : mark.channel === 'charcoal' ? '#53585e' : '#171a18')} />)}
    </svg>
    {wordmarks.map((mark, i) => {
      const src = logos?.[mark.key]
      const style = { left: `${mark.x * 100}%`, top: `${mark.y * 100}%`,
        width: `${mark.width * 100}%`, height: `${mark.height * 100}%`, opacity: mark.opacity,
        transform: `translate(-50%,-50%) rotate(${mark.angle}deg)` }
      if (/^folder-highlight-(color|fill|outline)$/.test(mark.key)) {
        return <FolderHighlightMark key={'logo-' + i} mode={mark.style} style={style} />
      }
      return src?.startsWith('data:image/png;base64,')
        ? <img key={'logo-' + i} className="map-sale-logo" data-style={mark.style} style={style} src={src} alt="" />
        : <span key={'logo-' + i} className="map-sale-logo" data-style={mark.style} style={style}>{mark.label}</span>
    })}
    {areas.filter(isLowSpace).map((mark, i) => <AreaLabel key={i} mark={mark} />)}
  </div>
  {topLabels.length > 0 && <div className="map-stock-names" aria-hidden="true">
    {topLabels.map((mark, i) => <AreaLabel key={i} mark={mark} />)}
  </div>}</>
}
