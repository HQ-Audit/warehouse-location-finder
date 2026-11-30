type MapLocation = {
  x: number
  y: number
  width: number
  height: number
  rotation: number
  item: { w: string }
}

const ANCHOR_RADIUS = 4
const RETAIL_TOUCH_RADIUS = 18
const WAREHOUSE_TOUCH_RADIUS = 14
const FIXTURE_TOUCH_PADDING = 4
const TIE_DISTANCE = 2

export function isRetailLocation(item: { w: string }) {
  return item.w.toUpperCase() === 'F'
}

// Positions use the SVG viewBox proportions; distance and hit slop use CSS pixels.
export function compactMapHits<T extends MapLocation>(
  locations: T[], x: number, y: number, width: number, height: number,
  fixtures: FixtureTarget<T>[] = [],
): T[] {
  const hits = locations.flatMap((location) => {
    const dx = x - location.x
    const dy = y - location.y
    const distance = Math.hypot(dx * width, dy * height)
    const angle = location.rotation * Math.PI / 180
    const horizontal = dx * Math.cos(angle) + dy * Math.sin(angle)
    const vertical = -dx * Math.sin(angle) + dy * Math.cos(angle)
    const retail = isRetailLocation(location.item)
    const direct = retail
      ? distance <= ANCHOR_RADIUS
      : Math.abs(horizontal) <= location.width / 2 && Math.abs(vertical) <= location.height / 2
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
