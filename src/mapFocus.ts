// Keep the location centered where possible; retain the map edge for end bays.
export function centeredMapScroll(position: number, surfaceStart: number,
  surfaceSpan: number, viewportSpan: number, scrollSpan: number) {
  const target = surfaceStart + Math.max(0, Math.min(1, position)) * surfaceSpan - viewportSpan / 2
  return Math.max(0, Math.min(scrollSpan - viewportSpan, target))
}
