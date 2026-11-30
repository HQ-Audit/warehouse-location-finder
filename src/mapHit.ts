type MapLocation = {
  x: number
  y: number
  width: number
  height: number
  rotation: number
  item: { w: string }
}

const ANCHOR_RADIUS = 4
const TOUCH_RADIUS = 14
const TIE_DISTANCE = 2

export function isRetailLocation(item: { w: string }) {
  return item.w.toUpperCase() === 'F'
}

// Positions use the SVG viewBox proportions; distance and hit slop use CSS pixels.
export function compactMapHits<T extends MapLocation>(
  locations: T[], x: number, y: number, width: number, height: number,
): T[] {
  const hits = locations.flatMap((location) => {
    const dx = x - location.x
    const dy = y - location.y
    const distance = Math.hypot(dx * width, dy * height)
    const angle = location.rotation * Math.PI / 180
    const horizontal = dx * Math.cos(angle) + dy * Math.sin(angle)
    const vertical = -dx * Math.sin(angle) + dy * Math.cos(angle)
    const direct = isRetailLocation(location.item)
      ? distance <= ANCHOR_RADIUS
      : Math.abs(horizontal) <= location.width / 2 && Math.abs(vertical) <= location.height / 2
    return direct || distance <= TOUCH_RADIUS ? [{ location, direct, distance }] : []
  })
  hits.sort((a, b) => Number(b.direct) - Number(a.direct) || a.distance - b.distance)
  const nearest = hits[0]
  return nearest ? hits
    .filter((hit) => hit.direct === nearest.direct && hit.distance - nearest.distance <= TIE_DISTANCE)
    .map((hit) => hit.location) : []
}
