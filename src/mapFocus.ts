// Keep the location centered where possible; retain the map edge for end bays.
export function centeredMapScroll(position: number, surfaceStart: number,
  surfaceSpan: number, viewportSpan: number, scrollSpan: number) {
  const target = surfaceStart + Math.max(0, Math.min(1, position)) * surfaceSpan - viewportSpan / 2
  return Math.max(0, Math.min(scrollSpan - viewportSpan, target))
}

export function pinchScale(start: number, distance: number, initialDistance: number) {
  return Math.min(5, Math.max(1, start * distance / Math.max(1, initialDistance)))
}

export function resetPinch(viewport: HTMLElement) {
  delete viewport.dataset.pinched
  viewport.style.removeProperty('--pinch-width')
  viewport.style.removeProperty('aspect-ratio')
}

// Resize the actual plan, not the page or a transformed screenshot. This keeps
// the native scroll area and the SVG location hit targets in the same units.
export function bindMapPinch(viewport: HTMLElement, setMode: (mode: 'manual' | null) => void) {
  const plan = viewport.querySelector<HTMLElement>('.plan-window')!
  let start: { distance: number; scale: number; x: number; y: number; aspect: number } | null = null
  let suppressUntil = 0

  function pair(event: TouchEvent) {
    if (event.touches.length !== 2) return null
    const [a, b] = event.touches
    if (!viewport.contains(a.target as Node) || !viewport.contains(b.target as Node)) return null
    return {
      x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2,
      distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    }
  }
  function begin(event: TouchEvent) {
    start = null
    if (event.touches.length === 1) suppressUntil = 0
    const point = pair(event)
    if (!point || !viewport.clientWidth || !viewport.clientHeight) return
    if (event.cancelable) event.preventDefault()
    const rect = plan.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    start = {
      distance: point.distance, scale: rect.width / viewport.clientWidth,
      x: (point.x - rect.left) / rect.width, y: (point.y - rect.top) / rect.height,
      aspect: viewport.clientWidth / viewport.clientHeight,
    }
  }
  function move(event: TouchEvent) {
    if (!start) return
    const point = pair(event)
    if (!point) return
    if (event.cancelable) event.preventDefault()
    const scale = pinchScale(start.scale, point.distance, start.distance)
    if (scale <= 1) {
      resetPinch(viewport)
      setMode(null)
      return
    }
    // Preserve the map frame even if the plan is very wide or cropped.
    viewport.style.aspectRatio = String(start.aspect)
    viewport.dataset.pinched = ''
    viewport.style.setProperty('--pinch-width', (scale * 100) + '%')
    setMode('manual')
    const rect = plan.getBoundingClientRect()
    viewport.scrollLeft += rect.left + start.x * rect.width - point.x
    viewport.scrollTop += rect.top + start.y * rect.height - point.y
  }
  function finish() {
    if (start || suppressUntil) suppressUntil = performance.now() + 400
    start = null
  }
  function guard(event: MouseEvent) {
    if (event.detail && performance.now() < suppressUntil) {
      event.preventDefault()
      event.stopPropagation()
    }
  }
  viewport.addEventListener('touchstart', begin, { passive: false })
  viewport.addEventListener('touchmove', move, { passive: false })
  viewport.addEventListener('touchend', finish)
  viewport.addEventListener('touchcancel', finish)
  viewport.addEventListener('click', guard, true)
  return () => {
    viewport.removeEventListener('touchstart', begin)
    viewport.removeEventListener('touchmove', move)
    viewport.removeEventListener('touchend', finish)
    viewport.removeEventListener('touchcancel', finish)
    viewport.removeEventListener('click', guard, true)
  }
}
