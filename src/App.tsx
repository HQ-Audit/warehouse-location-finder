import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Download, LocateFixed, Search, Share, Warehouse, X } from 'lucide-react'
import { findLocation, isFolderTheme, loadStoreData, readStoreLink } from './data'
import type { StoreLinkTheme } from './data'
import { channelLogos } from './brandLogos'
import { sportsLogo } from './sportsLogo'
import { planFixtures } from './planFixtures'
import { alignedLocationBoxes, boxTransform, compactMapHits, fixtureTargets, isRetailLocation } from './mapHit'
import { bindMapPinch, centeredMapScroll, resetPinch } from './mapFocus'
import { MapDecorations, svgPoints } from './MapDecorations'
import { FolderHighlightMark } from './FolderHighlightMark'
import type { AlignedBox, FixtureFootprint } from './mapHit'
import type { GridGroup, LocationEntry, SpaceObject, WebData } from './types'

function Brand({ folder = false, highlight = false }: { folder?: boolean; highlight?: boolean }) {
  return <div className="brand"><span className={`brand-mark${highlight ? ' highlight-brand-mark' : ''}`}>
    {highlight ? <FolderHighlightMark badge /> : folder ? 'FOLDER' : <img src="./abc-mart-black.svg" alt="" />}</span><span>창고 로케이션 찾기</span></div>
}

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isStandalone() {
  const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || navigatorWithStandalone.standalone === true
}

function InstallAppButton() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(isStandalone)
  const [showGuide, setShowGuide] = useState(false)
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent)

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setPromptEvent(event as InstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setPromptEvent(null)
      setShowGuide(false)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (installed) return null

  const install = async () => {
    if (promptEvent) {
      await promptEvent.prompt()
      const choice = await promptEvent.userChoice
      if (choice.outcome === 'accepted') setInstalled(true)
      setPromptEvent(null)
      return
    }
    setShowGuide(true)
  }

  return <>
    <button className="install-app-button" type="button" onClick={install} aria-label="홈 화면에 앱처럼 추가">
      <Download size={15} /><span>앱처럼 쓰기</span>
    </button>
    {showGuide && <div className="install-guide-backdrop" role="presentation" onClick={() => setShowGuide(false)}>
      <section className="install-guide" role="dialog" aria-modal="true" aria-labelledby="install-guide-title" onClick={(event) => event.stopPropagation()}>
        <button className="install-guide-close" type="button" onClick={() => setShowGuide(false)} aria-label="닫기"><X /></button>
        <img src="./abc-mart-black.svg" alt="ABC-MART" />
        <h2 id="install-guide-title">홈 화면에 추가하기</h2>
        {isIos ? <p><Share />Safari 아래의 <strong>공유</strong>를 누른 뒤<br /><strong>홈 화면에 추가</strong>를 선택하세요.</p>
          : <p>브라우저 메뉴의 <strong>앱 설치</strong> 또는<br /><strong>홈 화면에 추가</strong>를 선택하세요.</p>}
        <small>추가하면 기존 ABC-MART 아이콘으로 바로 실행할 수 있습니다.</small>
      </section>
    </div>}
  </>
}

function StoreAccess({ onAccess }: { onAccess: (data: WebData) => void }) {
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    if (!/^\d{4}$/.test(code)) { setError('매장 코드 숫자 4자리를 입력해 주세요.'); return }
    setLoading(true)
    try { onAccess(await loadStoreData(code)) }
    catch (reason) { setError(reason instanceof Error ? reason.message : '매장 데이터를 불러오지 못했습니다.') }
    finally { setLoading(false) }
  }
  return <main className="access-page">
    <section className="access-story">
      <Brand />
      <div className="story-copy">
        <p className="eyebrow">WAREHOUSE LOCATION</p>
        <h1>찾는 방향을<br /><em>한눈에.</em></h1>
        <p>로케이션 번호를 입력하면 창고에서<br />가장 먼저 향할 위치를 보여드립니다.</p>
      </div>
      <div className="story-rule"><LocateFixed /><div><span>인지형 공간 안내</span><strong>빠르고 일관된 집기 동선</strong></div></div>
    </section>
    <section className="access-panel">
      <form className="access-card" onSubmit={submit}>
        <div className="mobile-brand"><Brand /></div>
        <p className="eyebrow">STORE ACCESS</p>
        <h2>매장 접속</h2>
        <p className="help">우리 매장의 창고 그리드 데이터로 접속합니다.</p>
        <label>매장 코드<div className="input-wrap"><Warehouse size={19} /><input autoFocus inputMode="numeric" pattern="[0-9]*" maxLength={4} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} placeholder="숫자 4자리" /></div></label>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-button" disabled={loading}>{loading ? '확인 중…' : '접속하기'}<ArrowRight size={18} /></button>
        <p className="privacy-note">원본 도면 이미지는 웹 데이터에 저장하지 않습니다.</p>
      </form>
    </section>
  </main>
}

const hasMeasuredSize = (object: SpaceObject) => (object.fw ?? 0) > 0 && (object.fh ?? 0) > 0
const wallDefaults: Record<string, number> = { WALL: 3, WALL2: 2, WALL1: 1 }

function wallBayCount(object: SpaceObject) {
  if (!Object.hasOwn(wallDefaults, object.c)) return 0
  const savedBays = Number(object.b)
  if (Number.isInteger(savedBays) && savedBays > 0) return Math.min(12, savedBays)
  return hasMeasuredSize(object) ? wallDefaults[object.c] : 0
}

function objectStyle(object: SpaceObject, bounds: Bounds): React.CSSProperties {
  const x = object.x + (object.dx || 0)
  const y = object.y + (object.dy || 0)
  const measured = hasMeasuredSize(object)
  const mirror = (object.fx ? ' scaleX(-1)' : '') + (object.fy ? ' scaleY(-1)' : '')
  const style: React.CSSProperties = {
    left: `${(measured && object.ox != null ? object.ox : (x - bounds.minX + .5) / bounds.cols) * 100}%`,
    top: `${(measured && object.oy != null ? object.oy : (y - bounds.minY + .5) / bounds.rows) * 100}%`,
    transform: `translate(-50%, -50%) rotate(${object.r || 0}deg) scale(${measured ? 1 : object.s || 1})${mirror}`,
  }
  if (measured) {
    style.width = `${object.fw! * 100}%`
    style.height = `${object.fh! * 100}%`
    style.scale = 'none'
  }
  const bays = wallBayCount(object)
  if (bays) {
    if (!measured) style.width = `${({ WALL: 34, WALL2: 28, WALL1: 21 }[object.c as 'WALL' | 'WALL2' | 'WALL1']) * bays / wallDefaults[object.c]}px`
    style.background = '#dbe7f3'
  }
  return style
}

type Bounds = { minX: number; minY: number; maxX: number; maxY: number; cols: number; rows: number }

function gridBounds(group: GridGroup): Bounds {
  const points = [...group.cells, ...group.objects.map((object) => [object.x, object.y] as [number, number])]
  if (!points.length) return { minX: 1, minY: 1, maxX: group.n, maxY: group.n, cols: group.n, rows: group.n }
  const minX = Math.max(1, Math.min(...points.map(([x]) => x)))
  const minY = Math.max(1, Math.min(...points.map(([, y]) => y)))
  const maxX = Math.min(group.n, Math.max(...points.map(([x]) => x)))
  const maxY = Math.min(group.n, Math.max(...points.map(([, y]) => y)))
  return { minX, minY, maxX, maxY, cols: maxX - minX + 1, rows: maxY - minY + 1 }
}

// Existing exports keep the placement and sizes they had in the previous viewer.
function legacyLocationBoxes(items: LocationEntry[], aspectRatio: number): AlignedBox<LocationEntry>[] {
  const ar = Math.max(.1, Number(aspectRatio || 1))
  const values = items.flatMap((item) => {
    if (!item.box || item.box.length < 3) return []
    const points = item.box.map(([x, y]) => [Number(x), Number(y)] as [number, number])
    const center: [number, number] = [
      points.reduce((sum, point) => sum + point[0], 0) / points.length,
      points.reduce((sum, point) => sum + point[1], 0) / points.length,
    ]
    let twiceArea = 0
    points.forEach((point, index) => {
      const next = points[(index + 1) % points.length]
      twiceArea += point[0] * next[1] - next[0] * point[1]
    })
    const edges = points.map((point, index) => {
      const next = points[(index + 1) % points.length]
      const dx = next[0] - point[0]
      const dy = next[1] - point[1]
      return { length: Math.hypot(dx * ar, dy), dx, dy }
    })
    const longest = edges.reduce((best, value) => value.length > best.length ? value : best, edges[0] || { length: 0, dx: 1, dy: 0 })
    // The editor's explicit h/v type is authoritative. Some WGM files keep
    // the old axis-aligned polygon after the user changes only the box type,
    // so deriving orientation from the polygon lays vertical boxes down.
    const vertical = item.o === 'v'
    const base = vertical ? 90 : 0
    let rotation = Math.atan2(longest.dy, longest.dx) * 180 / Math.PI - base
    rotation = ((rotation + 90) % 180 + 180) % 180 - 90
    // Keep the residual free-rotation angle within the selected type's axis.
    // A 90-degree discrepancy is legacy geometry, not a request to swap h/v.
    if (rotation > 45) rotation -= 90
    else if (rotation < -45) rotation += 90
    return [{ item, center, side: Math.sqrt(Math.abs(twiceArea) / 2 / ar), rotation, vertical }]
  })
  const sides = values.map((value) => value.side).filter((value) => Number.isFinite(value) && value > .001).sort((a, b) => a - b)
  const median = sides.length ? sides[Math.floor(sides.length / 2)] : .018
  const snapSide = Math.max(.013, median * 1.45)
  const snapHeight = Math.max(.007, median * .78) * ar
  const side = Math.max(.021, median * 2.15)
  const height = Math.max(.012, median * 1.18) * ar
  const snapCenters = (axis: 0 | 1, tolerance: number) => {
    const ordered = [...values].sort((a, b) => a.center[axis] - b.center[axis])
    let cluster: typeof values = []
    const finish = () => {
      if (cluster.length >= 2) {
        const mean = cluster.reduce((sum, value) => sum + value.center[axis], 0) / cluster.length
        cluster.forEach((value) => { value.center[axis] = mean })
      }
      cluster = []
    }
    ordered.forEach((value) => {
      const mean = cluster.length ? cluster.reduce((sum, item) => sum + item.center[axis], 0) / cluster.length : value.center[axis]
      if (!cluster.length || Math.abs(value.center[axis] - mean) <= tolerance) cluster.push(value)
      else { finish(); cluster = [value] }
    })
    finish()
  }
  snapCenters(0, snapSide * .55)
  snapCenters(1, snapHeight * .70)
  return values.map((value) => {
    const vertical = value.vertical
    const width = vertical ? height / ar : side
    const boxHeight = vertical ? side * ar : height
    return {
      item: value.item,
      x: Math.min(1 - width / 2, Math.max(width / 2, value.center[0])),
      y: Math.min(1 - boxHeight / 2, Math.max(boxHeight / 2, value.center[1])),
      width,
      height: boxHeight,
      rotation: value.rotation,
    }
  })
}

function regionPath(points?: [number, number][]) {
  if (!points || points.length < 3) return ''
  return `M ${points.map(([x, y]) => `${Number(x) * 1000} ${Number(y) * 1000}`).join(' L ')} Z`
}

const newMapFixtures = new Set([
  'PODIUM_L_BENCH_PAIR', 'CROCS_TABLE_1800', 'APPAREL_BENCH_LONG',
  'GRAYHEAD_SHORT_RAIL_SHELF', 'GRAYHEAD_FLAT_2', 'TEAL_SHELF_PAIR',
  'REDHEAD_SIDE_BY_SIDE', 'MODULE_TOP_PILLAR_SIDE', 'MODULE_MONITOR_WALL_INSET',
  'MODULE_BASE_MANNEQUIN_SHR', 'MODULE_COUNTER_BACK_STORAGE', 'ENT_AIR_CURTAIN_PAIR',
  'MIRROR_WALL', 'MODULE_COUNTER_SHELF', 'MODULE_POS_MALL', 'MODULE_SHELF_WALL_SHORT',
  'MODULE_RAIL_WALL_1200', 'VISUAL_WALL', 'MONITOR_WALL_MARK',
  'MODULE_SHELF_SEETHROUGH', 'MODULE_SHELF_ACC_WALL', 'MODULE_STORAGE_HANGBAR',
])

function ObjectBadge({ object, bounds, modernDoors, index, highlighted, enhanced }: {
  object: SpaceObject; bounds: Bounds; modernDoors: boolean; index: number; highlighted: boolean
  enhanced: boolean
}) {
  const code = object.c
  const measured = hasMeasuredSize(object) ? ' measured' : ''
  const legacyDoor = code === 'DOOR'
  const iconDoor = code.startsWith('ENT_') || (legacyDoor && modernDoors)
  const symbolCode = enhanced && code === 'CRW_ROOM_SQUARE' ? 'CRW_ROOM_SQUARE_V2' : code
  if (Object.hasOwn(planFixtures, symbolCode) && (enhanced || !newMapFixtures.has(code))) {
    const symbol = planFixtures[symbolCode as keyof typeof planFixtures]
    const escalator = code === 'ESCALATOR_SINGLE'
    const navigational = /^(ENT|FIT|POS|CRW|REST|MODULE_HEAD|MODULE_MONITOR|MODULE_POS|MODULE_COUNTER)_/.test(code)
      || ['SHUTTER_DIAGONAL', 'MIRROR_WALL', 'VISUAL_WALL', 'MONITOR_WALL_MARK', 'MODULE_STORAGE_HANGBAR'].includes(code)
      || escalator
    const visual = code === 'VISUAL_WALL'
    return <span className={`space-object plan-fixture${measured}${highlighted ? ' fixture-selected' : ''}${visual ? ' wall-visual-marker' : ''}${escalator ? ' escalator-zone' : ''}`}
      data-fixture-index={navigational ? undefined : index} style={{ width: symbol.width, height: symbol.height, ...objectStyle(object, bounds) }}
      title={symbol.name}><img src={symbol.src} alt="" />{(visual || escalator) && <span aria-hidden="true"
        className={visual ? 'wall-visual-letter' : 'escl-letter'}
        style={{ transform: `translate(${visual ? -96 : -50}%,-50%) scaleX(${object.fx ? -1 : 1}) scaleY(${object.fy ? -1 : 1}) rotate(${-(object.r || 0)}deg)` }}>{visual ? 'V' : 'ESCL'}</span>}</span>
  }
  if (legacyDoor && !modernDoors) return <span className="space-object label door" style={objectStyle(object, bounds)} title="출입구">DOOR</span>
  if (iconDoor) return <span className="space-object entranceicon" style={objectStyle(object, bounds)} title="출입구" />
  if (code === 'COL') return <span className={`space-object column${measured}`} style={objectStyle(object, bounds)} title="기둥" />
  if (code === 'POS') return <span className={`space-object counter${measured}`} style={objectStyle(object, bounds)} title="COUNTER"><span className="counter-monitor" /><span className="counter-person" /></span>
  const pictograms: Record<string, [string, string]> = {
    FIX: ['fixture', '기본 집기'],
    FIX2: ['fixture2', '2칸 집기'], FIXS: ['fixtureslim', '슬림 집기'],
    FIXT: ['fixturet', 'T형 집기'], FIXX: ['fixturex', '십자형 집기'],
    FIXO: ['fixtureoval', '타원형 집기'], DESK: ['workdesk', '작업대형 집기'],
    KNTC: ['kntc', 'KNT C형 집기'], GLASS: ['glassunit', '유리 진열대형 집기'],
    MFP: ['printer', '복합기'], WALL1: ['wallcab1', '벽부장 1200'],
    RACK2: ['doublehanger', '양면 행거'], HEAD: ['headboard', '헤드보드형 중앙 집기'],
    TOWER: ['towerunit', '타워형 진열대'],
    WALL2: ['wallcab2', '벽부장 2400'], WALL: ['wallcab', '벽부장 3600'],
  }
  const pictogram = pictograms[code]
  const bays = wallBayCount(object)
  if (pictogram) return <span className={`space-object ${pictogram[0]}${measured}${highlighted ? ' fixture-selected' : ''}`}
    data-fixture-index={code === 'MFP' ? undefined : index} style={objectStyle(object, bounds)}
    title={bays ? `벽부장 ${bays}칸` : pictogram[1]}>
    {bays > 1 && Array.from({ length: bays - 1 }, (_, index) => (
      <span key={index} className="wall-bay-divider" aria-hidden="true" style={{ left: `${(index + 1) / bays * 100}%` }} />
    ))}
  </span>
  // A newer exporter can send a fixture before the website has its icon.
  // Keep its footprint, not a badge that can cover an entire aisle.
  if (measured) return <span className="space-object fixture-footprint measured"
    style={objectStyle(object, bounds)} title="집기" />
  if (code.includes('_')) return null
  return <span className={`space-object label ${code.toLowerCase()}`} style={objectStyle(object, bounds)}>{code}</span>
}

const floorLabel = (floor: string) => floor === '0' ? '지하 1층' : `${floor}층`
const categoryLabel = (category: string) => isRetailLocation({ w: category }) ? '매장' : '창고'
const locationLabel = (location: LocationEntry, includeFloor: boolean) =>
  `${categoryLabel(location.w)} ${includeFloor && location.f ? `${floorLabel(String(location.f))} ` : ''}${location.no}`
const boxGeometry = ({ x, y, width, height }: AlignedBox<LocationEntry>, ar: number, measured: boolean) => ({
  x: (x - width / 2) * 1000, y: (y - height / 2) * 1000,
  width: width * 1000, height: height * 1000, ...(measured ? { rx: 1, ry: ar } : { rx: 3 }),
})
const mapBoxTransform = (value: AlignedBox<LocationEntry>, ar: number, measured: boolean) =>
  measured ? boxTransform(value, ar) : `rotate(${value.rotation} ${value.x * 1000} ${value.y * 1000})`
const markerAnchor = (location: LocationEntry | null | undefined) =>
  location && Number.isFinite(location.mx) && Number.isFinite(location.my) ? { x: location.mx!, y: location.my! } : null
const boxPoints = (box: AlignedBox<LocationEntry>) => box.item.box_polygon && box.item.box ? svgPoints(box.item.box) : undefined
const isCompactMap = (map: Element) => getComputedStyle(map).getPropertyValue('--compact-locations').trim() === '1'

type MapFocusRequest = { location: LocationEntry } | 'manual'

export function GridMap({ group, selected, locations, modernDoors, mapLabel, onPick, showSearchPin, focusRequest,
  decorationLogos, enhanced = false, onPinch }: {
  group: GridGroup; selected: LocationEntry | null; locations: LocationEntry[]; modernDoors: boolean
  showSearchPin?: boolean
  focusRequest?: MapFocusRequest | null
  onPinch?: (mode: 'manual' | null) => void
  decorationLogos?: Record<string, string>
  enhanced?: boolean
  mapLabel: string; onPick: (entries: LocationEntry[]) => void
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const focused = Boolean(focusRequest)
  const wrapped = enhanced || focused || !!onPinch
  useLayoutEffect(() => {
    if (viewportRef.current && onPinch) return bindMapPinch(viewportRef.current, onPinch)
  }, [group.id, onPinch])
  const boxMapRef = useRef<SVGSVGElement>(null)
  const [compactFrame, setCompactFrame] = useState<{
    width: number; height: number; fixtures: (FixtureFootprint & { index: number })[]
  } | null>(null)
  const savedDepth = group.box_size_mode === 'spacing' ? Number(group.box_depth || 0) : 0
  const groupDepth = Number.isFinite(savedDepth) && savedDepth > 0 ? savedDepth : 0
  const groupLocations = useMemo(() => locations.filter((item) => item.g === group.id), [group.id, locations])
  const measured = (enhanced && Boolean(group.floor || group.decorations?.length || groupLocations.some(item => markerAnchor(item) || item.box_polygon))) ||
    groupDepth > 0 || group.objects.some(hasMeasuredSize)
  const fullBounds: Bounds = { minX: 1, minY: 1, maxX: group.cols || group.n, maxY: group.rows || group.n, cols: group.cols || group.n, rows: group.rows || group.n }
  const legacyBounds = useMemo(() => gridBounds(group), [group])
  const bounds = measured ? fullBounds : legacyBounds
  const selectedFloor = selected?.f
  const locationBoxes = useMemo(() => groupLocations.filter((item) => (selectedFloor === undefined || item.f === selectedFloor) && item.box && item.box.length >= 3), [groupLocations, selectedFloor])
  const mapAspect = Math.max(.1, Number(group.ar || 1))
  const stageAspect = locationBoxes.length || measured ? mapAspect : bounds.cols / bounds.rows
  const frameBounds = enhanced ? group.view_bounds : undefined
  const crop = frameBounds?.length === 4 && frameBounds.every(Number.isFinite) &&
    frameBounds[2] > frameBounds[0] && frameBounds[3] > frameBounds[1]
    ? { x: frameBounds[0], y: frameBounds[1],
        width: frameBounds[2] - frameBounds[0], height: frameBounds[3] - frameBounds[1] }
    : null
  const alignedBoxes = useMemo(
    () => measured ? alignedLocationBoxes(locationBoxes, mapAspect, groupDepth, enhanced) : legacyLocationBoxes(locationBoxes, mapAspect),
    [measured, mapAspect, locationBoxes, groupDepth, enhanced],
  )
  const gridLocations = useMemo(() => {
    const cells = new Map<string, LocationEntry[]>()
    for (const item of groupLocations) {
      const key = `${item.x},${item.y}`
      const entries = cells.get(key)
      if (entries) entries.push(item)
      else cells.set(key, [item])
    }
    return cells
  }, [groupLocations])
  const selectedBox = alignedBoxes.find((value) => value.item.id === selected?.id)
  const retailBox = selectedBox && isRetailLocation(selectedBox.item) ? selectedBox : undefined
  const hasBoxes = locationBoxes.length > 0
  useLayoutEffect(() => {
    const stage = stageRef.current
    const map = boxMapRef.current
    if (!stage || !map || !hasBoxes) {
      setCompactFrame(null)
      return
    }
    const update = () => {
      if (!isCompactMap(map)) { setCompactFrame(null); return }
      const frame = map.getBoundingClientRect()
      const footprints = Array.from(stage.querySelectorAll<HTMLElement>('[data-fixture-index]')).map((node) => {
        const index = Number(node.dataset.fixtureIndex)
        const object = group.objects[index]
        const bounds = node.getBoundingClientRect()
        const scale = hasMeasuredSize(object) ? 1 : Math.abs(object.s || 1) * (parseFloat(getComputedStyle(node).scale) || 1)
        return {
          index, x: bounds.left - frame.left + bounds.width / 2, y: bounds.top - frame.top + bounds.height / 2,
          width: node.offsetWidth * scale, height: node.offsetHeight * scale, rotation: object.r || 0,
        }
      })
      setCompactFrame({ width: frame.width, height: frame.height, fixtures: footprints })
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [group.objects, hasBoxes, wrapped])
  const fixtureHits = useMemo(() => compactFrame
    ? fixtureTargets(alignedBoxes, compactFrame.fixtures, compactFrame.width, compactFrame.height)
    : [], [alignedBoxes, compactFrame])
  const fixtureMatch = retailBox ? fixtureHits.find((fixture) => fixture.locations.includes(retailBox))?.index : undefined
  const hasFixtureMatch = fixtureMatch !== undefined
  const labelAnchor = (measured && markerAnchor(selected)) || selectedBox || (!locationBoxes.length && selected ? {
    x: (selected.x - bounds.minX + .5) / bounds.cols,
    y: (selected.y - bounds.minY + .5) / bounds.rows,
  } : null)
  const locationAnchor = selected ? labelAnchor || {
    x: (selected.x - fullBounds.minX + .5) / fullBounds.cols,
    y: (selected.y - fullBounds.minY + .5) / fullBounds.rows,
  } : null
  const searchPinAnchor = showSearchPin ? locationAnchor : null
  const focusLocation = focusRequest === 'manual' ? undefined : focusRequest?.location
  const focusBox = focusLocation?.box
  const focusMarker = measured ? markerAnchor(focusLocation) : null
  const focusGrid = focusLocation && groupLocations.some((item) =>
    item.f === focusLocation.f && item.box && item.box.length >= 3) ? fullBounds : bounds
  // The requested center stays put while the user taps other locations or pans.
  const focusX = focusMarker?.x ?? (focusBox && focusBox.length >= 3
    ? focusBox.reduce((sum, [x]) => sum + Number(x), 0) / focusBox.length
    : focusLocation && (focusLocation.x - focusGrid.minX + .5) / focusGrid.cols)
  const focusY = focusMarker?.y ?? (focusBox && focusBox.length >= 3
    ? focusBox.reduce((sum, [, y]) => sum + Number(y), 0) / focusBox.length
    : focusLocation && (focusLocation.y - focusGrid.minY + .5) / focusGrid.rows)
  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const stage = stageRef.current
    if (!viewport || !stage || focusRequest === 'manual') return
    resetPinch(viewport)
    if (!focused || focusX === undefined || focusY === undefined) {
      viewport.scrollLeft = 0
      viewport.scrollTop = 0
      return
    }
    const center = () => {
      const frame = viewport.getBoundingClientRect()
      const surface = stage.getBoundingClientRect()
      viewport.scrollLeft = centeredMapScroll(focusX,
        viewport.scrollLeft + surface.left - frame.left - viewport.clientLeft,
        surface.width, viewport.clientWidth, viewport.scrollWidth)
      viewport.scrollTop = centeredMapScroll(focusY,
        viewport.scrollTop + surface.top - frame.top - viewport.clientTop,
        surface.height, viewport.clientHeight, viewport.scrollHeight)
    }
    center()
    window.addEventListener('resize', center)
    return () => window.removeEventListener('resize', center)
  }, [focusRequest, focused, focusX, focusY, group.id, frameBounds])
  const outlineRegions = group.outlines || [group.outline || [[0, 0], [1, 0], [1, 1], [0, 1]]]
  const holes = (group.voids || []).map(regionPath).join(' ')
  const pickMapPoint = (event: React.MouseEvent<SVGSVGElement>) => {
    const map = event.currentTarget
    const marker = (event.target as Element).closest('[data-location-id]')
    if (!isCompactMap(map) || (event.detail === 0 && !event.clientX && !event.clientY)) {
      const hit = alignedBoxes.find((value) => value.item.id === marker?.getAttribute('data-location-id'))
      if (hit) onPick([hit.item])
      return
    }
    const { left, top, width, height } = map.getBoundingClientRect()
    if (!width || !height) return
    const hits = compactMapHits(alignedBoxes, (event.clientX - left) / width, (event.clientY - top) / height, width, height, fixtureHits, measured)
    if (hits.length) onPick(hits.map(({ item }) => item))
  }
  const stage = <div ref={stageRef} id={wrapped ? undefined : 'mobile-map-viewport'}
    className={`grid-stage${measured ? ' measured-map' : ''}`} style={{
      aspectRatio: locationBoxes.length || measured || crop ? String(stageAspect) : `${bounds.cols} / ${bounds.rows}`,
      width: crop ? `${100 / crop.width}%` : undefined,
      left: crop ? `${-100 * crop.x / crop.width}%` : undefined,
      top: crop ? `${-100 * crop.y / crop.height}%` : undefined,
    }}>
    <MapDecorations marks={enhanced ? group.decorations : undefined} logos={decorationLogos} />
    {!hasBoxes && gridLocations.size > 0 && <div className="legacy-location-targets" style={{ gridTemplateColumns: `repeat(${bounds.cols}, 1fr)`, gridTemplateRows: `repeat(${bounds.rows}, 1fr)` }}>
      {[...gridLocations].map(([key, entries]) => {
        const { x, y } = entries[0]
        if (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY) return null
        const active = entries.some(item => item.id === selected?.id)
        const style = { gridColumn: x - bounds.minX + 1, gridRow: y - bounds.minY + 1 }
        return <button key={key} type="button" style={style} onClick={() => onPick(entries)}
          aria-pressed={active} aria-label={entries.length === 1 ? locationLabel(entries[0], true) : `로케이션 ${entries.length}개가 있는 위치`} />
      })}
    </div>}
    {locationBoxes.length > 0 && <svg ref={boxMapRef} className="box-map" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label="로케이션 지도" onClick={pickMapPoint}>
      {alignedBoxes.map((value) => {
        const points = boxPoints(value)
        const className = `location-box${isRetailLocation(value.item) ? ' retail-location-box' : ''}${value.item.id === selected?.id ? ' active' : ''}`
        return <g key={value.item.id}
        transform={points ? undefined : mapBoxTransform(value, mapAspect, measured)}
        role="button" tabIndex={0} aria-label={locationLabel(value.item, true)} aria-pressed={value.item.id === selected?.id}
        data-location-id={value.item.id}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          if (!event.repeat) onPick([value.item])
        }}>
        {points ? <polygon points={points} className={className} /> : <rect {...boxGeometry(value, mapAspect, measured)} className={className} />}
      </g>})}
    </svg>}
    <svg className="shape-overlay" data-refined-outline={enhanced ? true : undefined}
      viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
      <path d={`${regionPath(outlineRegions[0])} ${holes}`} fillRule="evenodd" />
      {outlineRegions.slice(1).map((region, index) => <path key={`additional-outline-${index}`} className="additional-outline" d={regionPath(region)} />)}
      {(group.dividers || []).map(([start, end], index) => <line key={`divider-${index}`} className="divider-line" x1={start[0] * 1000} y1={start[1] * 1000} x2={end[0] * 1000} y2={end[1] * 1000} />)}
    </svg>
    {group.objects.map((object, index) => <ObjectBadge key={`${object.c}-${object.x}-${object.y}-${index}`}
      object={object} bounds={locationBoxes.length ? fullBounds : bounds} modernDoors={modernDoors}
      index={index} highlighted={hasFixtureMatch && index === fixtureMatch} enhanced={enhanced} />)}
    <div className="map-position-overlay" aria-hidden="true">
      {selectedBox && !hasFixtureMatch && <>
        {retailBox
          ? <span className="map-selected-target" style={{ left: `${selectedBox.x * 100}%`, top: `${selectedBox.y * 100}%` }} />
          : <svg className="map-warehouse-selection" viewBox="0 0 1000 1000" preserveAspectRatio="none">
            {boxPoints(selectedBox) ? <polygon points={boxPoints(selectedBox)} /> :
              <rect {...boxGeometry(selectedBox, mapAspect, measured)} transform={mapBoxTransform(selectedBox, mapAspect, measured)} />}
          </svg>}
        {!searchPinAnchor && <span className={`location-pin${retailBox ? '' : ' warehouse-pin'}`}
          style={{ left: `${selectedBox.x * 100}%`, top: `${selectedBox.y * 100}%` }}>📍</span>}
      </>}
      {searchPinAnchor && <span className="location-pin map-search-pin"
        style={{ left: `${searchPinAnchor.x * 100}%`, top: `${searchPinAnchor.y * 100}%` }}>📍</span>}
      {!selectedBox && !searchPinAnchor && locationAnchor && <span className="location-pin"
        style={{ left: `${locationAnchor.x * 100}%`, top: `${locationAnchor.y * 100}%` }}>📍</span>}
      {mapLabel && labelAnchor && <span className="map-location-label" style={{
        left: `clamp(52px, ${labelAnchor.x * 100}%, calc(100% - 52px))`,
        top: labelAnchor.y < .23 ? `calc(${labelAnchor.y * 100}% + 22px)` : `max(13px, calc(${labelAnchor.y * 100}% - ${selectedBox ? 40 : 20}px))`,
      }}>{mapLabel}</span>}
    </div>
  </div>
  if (!wrapped) return stage
  return <div ref={viewportRef} id="mobile-map-viewport"
    className={`map-focus-viewport${focused ? ' is-focused' : ''}`}
    role={focused ? 'region' : undefined} aria-label={focused ? '확대 지도' : undefined}
    tabIndex={focused ? 0 : undefined}>
    <div className="map-focus-content">
      <div className={`plan-window${crop ? ' is-trimmed' : ''}`}
        style={crop ? { aspectRatio: stageAspect * crop.width / crop.height } : undefined}>
        {stage}
      </div>
    </div>
  </div>
}

export function Finder({ data, themeOverride }: { data: WebData; themeOverride?: StoreLinkTheme }) {
  const enhanced = data.map_ui === 'focus-v1'
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<LocationEntry | null>(null)
  const [focusRequest, setFocusRequest] = useState<MapFocusRequest | null>(null)
  const mapFocused = focusRequest !== null
  const [pickedOnMap, setPickedOnMap] = useState(false)
  const [mapChoices, setMapChoices] = useState<LocationEntry[]>([])
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const locationFloors = useMemo(() => [...new Set(data.locations.map(location => String(location.f ?? '')).filter(Boolean))], [data])
  const floors = useMemo(() => [...new Set([...data.groups.map(group => group.floor), ...locationFloors]
    .map(floor => String(floor ?? '')).filter(Boolean))].sort((a, b) => Number(a) - Number(b)), [data.groups, locationFloors])
  const categories = useMemo(() => [...new Set(data.locations.map((location) => String(location.w || '').toUpperCase()).filter((value) => value === 'B' || value === 'F'))], [data])
  const showCategories = categories.includes('B') && categories.includes('F')
  const showFloors = Boolean(data.floor_selector && floors.length > 1)
  const modernDoors = String(data.generated || '').slice(0, 10) >= '2026-11-19'
  const [selectedFloor, setSelectedFloor] = useState(() => floors.includes(String(data.default_floor || '')) ? String(data.default_floor) : (floors[0] || ''))
  const [selectedCategory, setSelectedCategory] = useState(() => categories.includes('B') ? 'B' : (categories[0] || ''))
  const storeLabel = data.store_name?.trim() || data.store
  const shortSearch = locationFloors.length <= 1 || showFloors
  const visibleLocations = useMemo(() => showFloors ? data.locations.filter((location) => String(location.f) === selectedFloor) : data.locations, [data, selectedFloor, showFloors])
  const overviewLocation = visibleLocations.find((location) => !showCategories || String(location.w).toUpperCase() === selectedCategory) || visibleLocations[0]
  const group = selected ? data.groups.find((item) => item.id === selected.g) :
    data.groups.find((item) => item.id === overviewLocation?.g) ||
    (showFloors ? data.groups.find((item) => String(item.floor) === selectedFloor) : undefined) || data.groups[0]
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setFocusRequest(null)
    setPickedOnMap(false); setMapChoices([])
    const found = findLocation(data, query, showFloors ? selectedFloor : undefined, showCategories ? selectedCategory : undefined)
    if (!found) {
      setSelected(null)
      const scope = [showCategories ? categoryLabel(selectedCategory) : '', showFloors ? floorLabel(selectedFloor) : ''].filter(Boolean).join(' ')
      setError(scope ? `${scope}에는 해당 로케이션이 없습니다.` : '해당 로케이션을 찾지 못했습니다. 번호를 다시 확인해 주세요.')
      return
    }
    setSelected(found); setError('')
  }
  const clearSelection = () => {
    setFocusRequest(null)
    setQuery(''); setSelected(null); setError(''); setMapChoices([]); setPickedOnMap(false)
  }
  const resetSearch = () => {
    clearSelection()
    setTimeout(() => inputRef.current?.focus(), 0)
  }
  const pickLocation = (entries: LocationEntry[]) => {
    setError('')
    if (entries.length !== 1) {
      setMapChoices(entries)
      return
    }
    const [item] = entries
    setQuery('')
    setSelected(item)
    setPickedOnMap(true)
    setMapChoices([])
    const category = String(item.w).toUpperCase()
    if (showCategories && (category === 'B' || category === 'F')) setSelectedCategory(category)
  }
  const title = selected ? locationLabel(selected, floors.length > 1) : ''
  const channels = { st: 'ABC-MART STANDARD', gs: 'ABC-MART GRAND STAGE', gsa: 'ABC-MART SPORTS', folder: 'FOLDER', 'folder-highlight': 'FOLDER HIGHLIGHT' }
  const savedFolderTheme = isFolderTheme(data.output_theme) ? data.output_theme : undefined
  const theme = themeOverride || (data.output_theme === 'gsa' ? 'gsa' : savedFolderTheme) ||
    (data.theme && Object.hasOwn(channels, data.theme) ? data.theme : undefined)
  const newFolderBadge = isFolderTheme(theme) && (isFolderTheme(themeOverride) || savedFolderTheme !== undefined)
  const highlight = theme === 'folder-highlight'
  const embeddedBadge = newFolderBadge && theme === 'folder' ? data.folder_badges?.folder : undefined
  const resultLogo = !theme || highlight ? undefined : theme === 'gsa' ? sportsLogo :
    newFolderBadge && theme === 'folder' ? (embeddedBadge?.startsWith('data:image/png;base64,') ? embeddedBadge : './folder-badges/folder.png') : channelLogos[theme]
  return <main className="finder-page" data-theme={theme}>
    <header><Brand folder={isFolderTheme(theme)} highlight={highlight} /><div className="header-actions"><InstallAppButton /></div></header>
    <div className="finder-content">
      <section className="finder-heading"><p className="eyebrow">{theme ? channels[theme] : 'LOCATION FINDER'}</p><h1>로케이션 찾기</h1><p>{storeLabel} · 로케이션 번호를 입력하세요.</p></section>
      {showCategories && <nav className="scope-tabs category-tabs" aria-label="로케이션 구분 선택">{(['B', 'F'] as const).map((category) => <button type="button" key={category} className={category === selectedCategory ? 'active' : ''} onClick={() => { setSelectedCategory(category); clearSelection() }}>{categoryLabel(category)}</button>)}</nav>}
      {showFloors && <nav className="floor-tabs" aria-label="창고 층 선택">{floors.map((floor) => <button type="button" key={floor} className={floor === selectedFloor ? 'active' : ''} onClick={() => { setSelectedFloor(floor); clearSelection() }}>{floorLabel(floor)}</button>)}</nav>}
      <form className={`location-search ${selected ? 'has-reset' : ''}`} onSubmit={submit}>
        <div className="search-input"><Search /><input ref={inputRef} autoFocus inputMode="numeric" value={query} onChange={(event) => setQuery(event.target.value.replace(/[^0-9A-Za-z가-힣-]/g, ''))} placeholder={shortSearch ? '예: 128' : '예: 1128'} /></div>
        <div className={`search-actions ${selected ? 'has-reset' : ''}`}>
          <button className="primary-button">위치 보기</button>
          {selected && <button type="button" className="search-reset-button" onClick={resetSearch}><ArrowLeft />다른 위치 찾기</button>}
        </div>
      </form>
      {error && <p className="form-error result-error">{error}</p>}
      {group && <section className={`result-card ${selected ? '' : 'overview'}`}>
        <div className="result-title">
          {theme ? <span className={`result-channel-logo${newFolderBadge ? ' folder-badge' : ''}`}>
            {highlight ? <FolderHighlightMark badge /> : <img src={resultLogo} alt={channels[theme]} />}</span> : <span><Check /></span>}
          <div aria-live="polite"><p>{selected ? (pickedOnMap ? '지도에서 선택한 위치' : '검색 결과') : '로케이션 배치'}</p><h2>{selected ? title : `${showCategories ? `${categoryLabel(selectedCategory)} ` : ''}${showFloors ? `${floorLabel(selectedFloor)} ` : ''}전체 배치`}</h2><small>{selected?.box ? `${group.name} · 실제 로케이션 박스` : selected ? `${group.name} · Grid (${selected.x}, ${selected.y})` : `${group.name} · 지도에서 칸을 눌러 번호를 확인하세요.`}</small></div>
        </div>
        <div className="map-focus-tools">
          {(selected || mapFocused) && <button type="button" className="secondary-button map-focus-toggle"
            aria-controls="mobile-map-viewport" aria-pressed={mapFocused}
            onClick={() => setFocusRequest((request) => request || !selected ? null : { location: selected })}>
            {mapFocused ? '전체 지도' : '주변 확대'}
          </button>}
          {mapFocused ? <span>밀어서 주변 보기</span> : <span className="map-pinch-hint">두 손가락으로 지도 확대</span>}
        </div>
        <GridMap group={group} selected={selected} locations={visibleLocations} modernDoors={modernDoors} showSearchPin={!pickedOnMap}
          focusRequest={focusRequest} onPinch={setFocusRequest} enhanced={enhanced} decorationLogos={data.decoration_logos}
          mapLabel={pickedOnMap && selected ? locationLabel(selected, false) : ''} onPick={pickLocation} />
        {mapChoices.length > 1 && <div className="map-location-choices">
          <p role="status">가까운 로케이션이 여러 개예요. 번호를 선택하세요.</p>
          {mapChoices.map((item) => <button key={item.id} type="button" className="secondary-button"
            onClick={() => pickLocation([item])}>{locationLabel(item, floors.length > 1)}</button>)}
        </div>}
        <div className="result-guide"><LocateFixed /><p><strong>{selected ? '다른 위치를 눌러 번호를 확인할 수 있어요.' : '번호를 검색하거나 지도에서 위치를 눌러보세요.'}</strong><span>{selected ? '지도에서 강조된 곳이 선택한 위치입니다.' : selectedCategory === 'F' ? '등록된 집기 주변을 누르면 위치 번호가 표시됩니다.' : shortSearch ? '위 검색창에 로케이션 번호를 입력하세요. 예: 128' : '위 검색창에 층과 로케이션 번호를 입력하세요. 예: 1128'}</span></p></div>
      </section>}
    </div>
  </main>
}

export default function App() {
  const [data, setData] = useState<WebData | null>(null)
  const [directLoading, setDirectLoading] = useState(false)
  const directLink = useMemo(() => {
    const link = readStoreLink(window.location.search)
    if (link.store) {
      localStorage.setItem('warehouse-location:last-store', link.store)
      return link
    }
    return { store: localStorage.getItem('warehouse-location:last-store')?.trim() || '', theme: undefined }
  }, [])
  const directStoreCode = directLink.store

  const acceptData = (value: WebData) => {
    setData(value)
    if (/^\d{4}$/.test(String(value.store))) {
      localStorage.setItem('warehouse-location:last-store', String(value.store))
    }
  }

  useEffect(() => {
    if (!/^\d{4}$/.test(directStoreCode)) return
    setDirectLoading(true)
    loadStoreData(directStoreCode)
      .then(acceptData)
      .catch(() => setDirectLoading(false))
  }, [directStoreCode])

  if (directLoading && !data) {
    return <main className="access-page"><section className="access-panel"><div className="access-card"><Brand /><p className="help">매장 지도를 불러오는 중입니다…</p></div></section></main>
  }
  return data ? <Finder data={data}
    themeOverride={data.store === directStoreCode ? directLink.theme : undefined} />
    : <StoreAccess onAccess={acceptData} />
}
