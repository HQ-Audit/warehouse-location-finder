type MapLocation = {
  x: number
  y: number
  width: number
  height: number
  rotation: number
  item: { w: string; box_polygon?: boolean; box?: [number, number][] }
}

type BoxSource = { box?: [number, number][]; o?: 'h' | 'v'; box_display_size?: [number, number] }
export type AlignedBox<T> = { item: T; x: number; y: number; width: number; height: number; rotation: number }

export function alignedLocationBoxes<T extends BoxSource>(items: T[], aspectRatio: number, exportedDepth = 0, useDrawnSizes = true): AlignedBox<T>[] {
  const ar = Math.max(.1, Number(aspectRatio || 1))
  const values = items.flatMap((item) => {
    if (!item.box || item.box.length < 3) return []
    const points = item.box
    const x = points.reduce((sum, p) => sum + p[0], 0) / points.length
    const y = points.reduce((sum, p) => sum + p[1], 0) / points.length
    let twiceArea = 0, edgeX = 1, edgeY = 0, longest = 0
    points.forEach(([px, py], i) => {
      const [nx, ny] = points[(i + 1) % points.length]
      twiceArea += px * ny - nx * py
      const dx = (nx - px) * ar, dy = ny - py
      const length = Math.hypot(dx, dy)
      if (length > longest) { longest = length; edgeX = dx; edgeY = dy }
    })
    const angle = Number((Math.atan2(edgeY, edgeX) * 180 / Math.PI).toFixed(9))
    const rotation = ((angle + 45) % 90 + 90) % 90 - 45
    return [{ item, x, y, side: Math.sqrt(Math.abs(twiceArea) / 2 / ar),
      rotation, vertical: item.o === 'v' }]
  })
  const sides = values.filter(({ item }) => !useDrawnSizes || !item.box_display_size).map(({ side }) => side)
    .filter((value) => Number.isFinite(value) && value > .001).sort((a, b) => a - b)
  const median = sides.length ? sides[Math.floor(sides.length / 2)] : .018
  const depth = Number.isFinite(exportedDepth) && exportedDepth > 0
    ? exportedDepth : Math.max(.014, median * 1.4)
  const length = depth * 1.55
  return values.map(({ item, x, y, rotation, vertical }) => {
    const [width, height] = item.box_display_size ?? [0, 0]
    const manual = useDrawnSizes && Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0
    return { item, x, y, rotation, width: manual ? width : (vertical ? depth : length),
      height: manual ? height : (vertical ? length : depth) * ar }
  })
}

export function boxTransform(box: Pick<MapLocation, 'x' | 'y' | 'rotation'>, aspectRatio: number) {
  const ar = Math.max(.1, Number(aspectRatio || 1)), angle = box.rotation * Math.PI / 180
  const c = Math.cos(angle), b = Math.sin(angle) * ar, d = -Math.sin(angle) / ar
  const x = box.x * 1000, y = box.y * 1000
  return `matrix(${c} ${b} ${d} ${c} ${(1 - c) * x - d * y} ${(1 - c) * y - b * x})`
}

const ANCHOR_RADIUS = 4
const RETAIL_TOUCH_RADIUS = 18
const WAREHOUSE_TOUCH_RADIUS = 14
const FIXTURE_TOUCH_PADDING = 4
const TIE_DISTANCE = 2

export function isRetailLocation(item: { w: string }) {
  return item.w.toUpperCase() === 'F'
}

function containsPolygon(points: [number, number][], x: number, y: number) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[j], [bx, by] = points[i]
    const dx = bx - ax, dy = by - ay
    const dot = (x - ax) * dx + (y - ay) * dy
    const lengthSquared = dx * dx + dy * dy
    if (lengthSquared > 0 && Math.abs((x - ax) * dy - (y - ay) * dx) < 1e-9 &&
        dot >= 0 && dot <= lengthSquared) return true
    if ((ay > y) !== (by > y) && x < ax + (y - ay) * dx / dy) inside = !inside
  }
  return inside
}

// Positions use SVG proportions; distance uses CSS pixels.
export function compactMapHits<T extends MapLocation>(
  locations: T[], x: number, y: number, width: number, height: number,
  fixtures: FixtureTarget<T>[] = [], usePhysicalAngles = false,
): T[] {
  const hits = locations.flatMap((location) => {
    const dx = x - location.x
    const dy = y - location.y
    const distance = Math.hypot(dx * width, dy * height)
    const angle = location.rotation * Math.PI / 180
    const relativeX = usePhysicalAngles ? dx * width : dx
    const relativeY = usePhysicalAngles ? dy * height : dy
    const horizontal = relativeX * Math.cos(angle) + relativeY * Math.sin(angle)
    const vertical = -relativeX * Math.sin(angle) + relativeY * Math.cos(angle)
    const retail = isRetailLocation(location.item)
    const polygon = location.item.box_polygon ? location.item.box : undefined
    const direct = polygon && polygon.length >= 3
      ? containsPolygon(polygon, x, y)
      : retail
      ? distance <= ANCHOR_RADIUS
      : Math.abs(horizontal) <= location.width * (usePhysicalAngles ? width : 1) / 2
        && Math.abs(vertical) <= location.height * (usePhysicalAngles ? height : 1) / 2
    const priority = direct ? (retail ? 1 : 2) : 0
    return direct || distance <= (retail ? RETAIL_TOUCH_RADIUS : WAREHOUSE_TOUCH_RADIUS)
      ? [{ location, priority, distance }] : []
  }).sort((a, b) => b.priority - a.priority || a.distance - b.distance)
  const nearest = hits[0]
  // Visible warehouse boxes and precise retail anchors take precedence over
  // broad fixture targets, so adjacent boxes remain individually selectable.
  if (!nearest?.priority) {
    const fixture = matchNearbyFixture(fixtures, x * width, y * height, FIXTURE_TOUCH_PADDING)
    if (fixture?.locations.length) return fixture.locations
  }
  return nearest ? hits
    .filter((hit) => hit.priority === nearest.priority && hit.distance - nearest.distance <= TIE_DISTANCE)
    .map((hit) => hit.location) : []
}

export type FixtureFootprint = {
  x: number
  y: number
  width: number
  height: number
  rotation: number
}

type FixtureTarget<T> = FixtureFootprint & { locations: T[] }

// Screen pixels, using the actual displayed footprint rather than grid cells.
export function matchNearbyFixture<T extends FixtureFootprint>(fixtures: T[], x: number, y: number, maxGap = 8): T | undefined {
  const candidates = fixtures.flatMap((fixture) => {
    const angle = fixture.rotation * Math.PI / 180
    const dx = x - fixture.x
    const dy = y - fixture.y
    const horizontal = Math.abs(dx * Math.cos(angle) + dy * Math.sin(angle)) - fixture.width / 2
    const vertical = Math.abs(-dx * Math.sin(angle) + dy * Math.cos(angle)) - fixture.height / 2
    const distance = Math.hypot(Math.max(0, horizontal), Math.max(0, vertical))
    return distance <= maxGap ? [{ fixture, distance }] : []
  }).sort((a, b) => a.distance - b.distance)
  const [first, second] = candidates
  if (!first) return undefined
  if (second && (first.distance === 0 ? second.distance === 0 : second.distance - first.distance <= 3)) return undefined
  return first.fixture
}

export function fixtureTargets<T extends MapLocation, F extends FixtureFootprint>(
  locations: T[], fixtures: F[], width: number, height: number,
): (F & FixtureTarget<T>)[] {
  const targets = fixtures.map((fixture) => ({ ...fixture, locations: [] as T[] }))
  for (const location of locations) {
    if (!isRetailLocation(location.item)) continue
    const target = matchNearbyFixture(targets, location.x * width, location.y * height)
    target?.locations.push(location)
  }
  return targets
}
