import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

const require = createRequire(import.meta.url)
function loadSource(base, reactOverrides = {}, modules = new Map()) {
  if (modules.has(base)) return modules.get(base).exports
  const path = ['.ts', '.tsx'].map((ext) => base + ext).find(ts.sys.fileExists)
  const { outputText } = ts.transpileModule(readFileSync(path, 'utf8'), {
    fileName: path,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
    },
  })
  const module = { exports: {} }
  modules.set(base, module)
  new Function('module', 'exports', 'require', 'window', 'navigator', outputText)(
    module, module.exports,
    (id) => {
      if (id.startsWith('.')) return loadSource(resolve(dirname(path), id), reactOverrides, modules)
      const dependency = require(id)
      return id === 'react' ? { ...dependency, useLayoutEffect: dependency.useEffect, ...reactOverrides } : dependency
    },
    { matchMedia: () => ({ matches: false }) }, {},
  )
  return module.exports
}

const appPath = fileURLToPath(new URL('../src/App', import.meta.url))
const { Finder, GridMap } = loadSource(appPath)
const { planFixtures } = loadSource(resolve(dirname(appPath), 'planFixtures'))
const { readStoreLink } = loadSource(resolve(dirname(appPath), 'data'))
const render = (objects, theme, boxSizing = {}) => renderToStaticMarkup(createElement(Finder, {
  data: {
    format: 'warehouse-location-web', v: 1, store: '0000', store_name: '테스트',
    theme, generated: theme ? '2026-12-01' : '2026-11-10',
    groups: [{ id: 'G', name: '창고', n: 10, cols: 10, rows: 6, ar: 2.25, cells: [], passages: [], objects, ...boxSizing }],
    locations: [{ id: 'B-437', k: ['437'], g: 'G', w: 'B', f: '1', no: '437', x: 4, y: 2,
      box: [[.31, .15], [.35, .15], [.35, .19], [.31, .19]] }],
  },
}))
const measured = (c) => ({ c, x: 2, y: 3, ox: .38, oy: .5, fw: .12, fh: .05, r: 37 })

test('GSA QR links and saved GSA data both select the blue sports brand', () => {
  const link = readStoreLink('?store=0845&theme=gsa')
  assert.deepEqual(link, { store: '0845', theme: 'gsa' })
  const data = { store: link.store, theme: 'gs', output_theme: 'gsa', locations: [],
    groups: [{ id: '1', name: '창고', n: 4, cells: [], passages: [], objects: [] }] }
  const draw = (overrides) => renderToStaticMarkup(createElement(Finder, { data, ...overrides }))
  assert.match(draw({}), /data-theme="gsa"/)
  assert.match(draw({}), /data:image\/png;base64,[^"]+" alt="ABC-MART SPORTS"/)
  assert.match(draw({ data: { ...data, output_theme: undefined }, themeOverride: link.theme }), /data-theme="gsa"/)
  assert.match(draw({ themeOverride: 'gs' }), /data-theme="gs"/)
})

test('the Highlight palette is blue without changing the ordinary Folder palette', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
  assert.match(css, /\[data-theme="folder-highlight"\]\{--paper:#f4f7fc;--head:#143d91[^}]+--box-fill:#eef4ff;--box-stroke:#113e96/)
  assert.match(css, /\[data-theme="folder"\]\{--paper:#f1f1f1;--head:#fff/)
  assert.match(css, /\.finder-page\[data-theme\] \.box-map \.location-box\{[^}]+stroke:var\(--box-stroke,var\(--accent\)\)/)
  assert.doesNotMatch(css, /\.location-box:not\(\.active\)\{stroke:#525863\}/)
})

test('old Highlight map placements use the official artwork at their original position and angle', () => {
  const props = {
    group: { id: 'G', name: '매장', n: 10, cells: [], passages: [], objects: [], decorations: [
      { kind: 'logo', key: 'folder-highlight-color', label: 'HIGHLIGHT', style: 'color', x: .5, y: .25,
        width: .2, height: .12, angle: 27, opacity: .22 },
      { kind: 'logo', key: 'folder-color', label: 'FOLDER', style: 'color', x: .5, y: .6,
        width: .2, height: .12, angle: 0 },
    ] },
    decorationLogos: { 'folder-highlight-color': 'data:image/png;base64,b2xk', 'folder-color': 'data:image/png;base64,b3JpZw==' },
    locations: [], modernDoors: true, mapLabel: '', onPick() {}, enhanced: true,
  }
  const html = renderToStaticMarkup(createElement(GridMap, props))
  assert.match(html, /data-official-mark="folder-highlight"[^>]*left:50%;top:25%;width:20%;height:12%;opacity:0\.22;[^>]*rotate\(27deg\)/)
  assert.match(html, /width="280" height="5" fill="#113e96"/)
  assert.doesNotMatch(html, /b2xk/)
  assert.match(html, /b3JpZw==/)
})

test('recent fixtures, space markers, wall fills and freeform boxes retain their shapes', () => {
  const points = [[.1,.1],[.35,.15],[.31,.3],[.1,.29]]
  const location = { id: 'B-1-101', w: 'B', f: '1', no: '101', g: 'G', x: 2, y: 2,
    box: points, box_polygon: true, mx: .18, my: .15 }
  const group = { id: 'G', name: '매장', n: 10, ar: 3, cells: [[1,1],[2,2]], passages: [],
    objects: ['ESCALATOR_SINGLE', 'MODULE_MONITOR_DM', 'MODULE_END_CIRCLE_SPLIT', 'MODULE_TOP_OVAL'].map(measured),
    decorations: [
      { kind: 'space', channel: 'WC', name: '화장실', label: 'WC', points, x: .24, y: .28, fill: '#cde', stroke: '#456' },
      { kind: 'space', channel: 'ETC', label: '기타', points, x: .24, y: .28, fill: '#cde' },
      { kind: 'wall_fill', channel: 'charcoal', points },
    ] }
  const props = { group, locations: [location], selected: location, modernDoors: true,
    mapLabel: '', showSearchPin: true, onPick() {}, enhanced: true }
  const html = renderToStaticMarkup(createElement(GridMap, props))
  assert.match(html, /<polygon points="100,100 350,150 310,300 100,290" class="location-box active"/)
  assert.match(html, /fill="#53585e"/)
  assert.match(html, /map-stock-names[^>]*><span class="map-space-name"[^>]*>WC/)
  assert.match(html, /class="map-space-name"[^>]*>기타<\/span><\/div><div class="map-stock-names"/)
  assert.match(html, /class="escl-letter"[^>]*>ESCL/)
  assert.match(html, /map-search-pin" style="left:18%;top:15%/)
  for (const fixture of group.objects) assert.ok(html.includes(planFixtures[fixture.c].src))
  const legacy = renderToStaticMarkup(createElement(GridMap, { ...props, locations: [{ ...location, box: undefined }] }))
  assert.match(legacy, /legacy-location-targets/)
  assert.doesNotMatch(legacy, /cognitive-grid|grid-cell/)
  assert.equal((legacy.match(/<button /g) || []).length, 1)
})

test('a floor with a saved plan but no assigned locations has a floor tab and the right overview', () => {
  const data = { store: '0845', output_theme: 'gsa', default_floor: '2', floor_selector: true, map_ui: 'focus-v1',
    locations: [{ id: 'B-1-101', k: ['101'], g: 'G1', w: 'B', f: '1', no: '101', x: 2, y: 2 }],
    groups: ['1', '2'].map(floor => ({ id: 'G' + floor, floor, name: floor + '층 도면', n: 4, cells: [], passages: [], objects: [] })) }
  const html = renderToStaticMarkup(createElement(Finder, { data }))
  assert.match(html, /<button type="button" class="active">2층<\/button>/)
  assert.match(html, /placeholder="예: 128"/)
  assert.match(html, /2층 도면 ·/)
})

test('old map data can zoom without adopting new fixtures, sizes, or trimming', () => {
  const location = { id: 'B-1-102', w: 'B', f: '1', no: '102', g: 'G', x: 4, y: 2,
    box: [[.42, .48], [.46, .48], [.46, .52], [.42, .52]], box_display_size: [.018, .02] }
  const props = {
    group: { id: 'G', name: '창고', n: 10, ar: 4, cells: [], passages: [],
      box_depth: .03, box_size_mode: 'spacing', view_bounds: [.1, .25, .9, .75],
      objects: [measured('MODULE_COUNTER_BACK_STORAGE')] },
    locations: [location], selected: location, modernDoors: true, showSearchPin: true,
    mapLabel: '', onPick() {}, focusRequest: { location },
  }
  const overview = renderToStaticMarkup(createElement(GridMap, { ...props, focusRequest: null }))
  const old = renderToStaticMarkup(createElement(GridMap, props))
  const updated = renderToStaticMarkup(createElement(GridMap, { ...props, enhanced: true }))
  assert.doesNotMatch(overview, /map-focus-viewport/)
  assert.match(old, /map-focus-viewport is-focused/)
  assert.doesNotMatch(old, /is-trimmed|카운터 뒤 · 3칸 수납장/)
  assert.match(old, /width="46\.5" height="120"/)
  assert.match(old, /map-search-pin" style="left:44%;top:50%/)
  assert.match(updated, /map-focus-viewport is-focused/)
  assert.match(updated, /plan-window is-trimmed" style="aspect-ratio:6\.4"/)
  assert.match(updated, /카운터 뒤 · 3칸 수납장/)
  assert.match(updated, /width="18" height="20"/)
  assert.match(updated, /map-search-pin" style="left:44%;top:50%/)
  assert.match(updated, /<svg class="shape-overlay" data-refined-outline="true"/)
  assert.doesNotMatch(old, /data-refined-outline/)
})

test('refined outlines are thinner and below boxes without changing legacy or divider strokes', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
  assert.match(css, /\.shape-overlay\{position:absolute;z-index:5;/)
  assert.match(css, /\.shape-overlay path\{[^}]*stroke-width:5;/)
  assert.match(css, /\.box-map\{position:absolute;z-index:4;/)
  assert.match(css, /\.shape-overlay\[data-refined-outline\]\{z-index:3\}/)
  assert.match(css, /\.shape-overlay\[data-refined-outline\]>path:first-child\{stroke-width:3\}/)
  assert.match(css, /\.shape-overlay \.divider-line\{[^}]*stroke-width:2;/)
})

test('new measured pillars keep saved width and height and use the flat pillar finish', () => {
  const html = renderToStaticMarkup(createElement(GridMap, {
    group: { id: 'G', name: '매장', n: 10, ar: 3, cells: [], passages: [],
      objects: [{ ...measured('COL'), fw: .012, fh: .07 }] },
    locations: [], modernDoors: true, mapLabel: '', onPick() {}, enhanced: true,
  }))
  assert.match(html, /class="space-object column measured" style="[^"]*scale\(1\)[^"]*width:1\.2%;height:7(?:\.[0-9]+)?%;scale:none/)
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
  assert.match(css, /\.shape-overlay\[data-refined-outline\]~\.space-object\.column\.measured\{[^}]*border-radius:12%;background:#64748b;box-shadow:none/)
})

test('warehouse color and rotated brand watermark are optional non-interactive map layers', () => {
  const properties = {
    group: { id: 'G', name: '2층', n: 10, ar: 3, cells: [], passages: [], objects: [],
      decorations: [
        { kind: 'stock', channel: 'st', label: 'ST 창고', points: [[.1,.1],[.4,.1],[.4,.3]], x: .3, y: .2 },
        { kind: 'logo', key: 'gs-outline', label: 'GS 판매 로고', style: 'outline', x: .5, y: .6,
          width: .2, height: .12, angle: 25 },
      ],
    },
    decorationLogos: { 'gs-outline': 'data:image/png;base64,dGVzdA==' },
    locations: [], modernDoors: true, mapLabel: '', onPick() {},
  }
  const html = renderToStaticMarkup(createElement(GridMap, { ...properties, enhanced: true }))
  assert.match(html, /<polygon[^>]*fill="#fff2c2"/)
  assert.match(html, /map-stock-name[^>]*>ST 창고/)
  assert.match(html, /class="map-sale-logo"[^>]*rotate\(25deg\)[^>]*data:image\/png;base64,/)
  assert.doesNotMatch(renderToStaticMarkup(createElement(GridMap, properties)), /map-decorations/)
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
  assert.match(css, /\.map-decorations\{[^}]*z-index:1;pointer-events:none/)
})

test('search shows the whole map and pin; zoom is opt-in and resets on a new search', () => {
  const first = { id: 'B-1-102', k: ['102'], w: 'B', f: '1', no: '102', g: 'G', x: 4, y: 2 }
  const next = { ...first, id: 'B-1-103', k: ['103'], no: '103', x: 5 }
  const data = {
    store: '0000', groups: [{ id: 'G', name: '창고', n: 10, cells: [], passages: [], objects: [] }],
    locations: [first, next],
  }
  const state = []
  let cursor = 0
  const app = loadSource(appPath, {
    useState(initial) {
      const i = cursor++
      if (!(i in state)) state[i] = typeof initial === 'function' ? initial() : initial
      return [state[i], (value) => { state[i] = typeof value === 'function' ? value(state[i]) : value }]
    },
    useMemo: (fn) => fn(),
    useRef: (value) => ({ current: value }),
  })
  function find(node, predicate) {
    if (!node) return undefined
    if (Array.isArray(node)) {
      for (const child of node) {
        const result = find(child, predicate)
        if (result) return result
      }
    } else if (node.props) {
      return predicate(node) ? node : find(node.props.children, predicate)
    }
  }
  function current() {
    cursor = 0
    return app.Finder({ data })
  }
  const map = () => find(current(), (node) => node.type === app.GridMap).props
  const button = () => find(current(), (node) => node.props['aria-controls'] === 'mobile-map-viewport')
  const submit = (value) => {
    find(current(), (node) => node.type === 'input').props.onChange({ target: { value } })
    find(current(), (node) => node.type === 'form').props.onSubmit({ preventDefault() {} })
  }

  map().onPinch('manual')
  assert.equal(map().selected, null)
  assert.equal(button().props.children, '전체 지도')
  button().props.onClick()
  assert.equal(map().focusRequest, null)
  map().onPinch('manual')
  submit('102')
  assert.equal(map().focusRequest, null)
  map().onPick([next])
  assert.equal(map().selected, next)
  assert.equal(map().focusRequest, null)
  assert.equal(button().props.children, '주변 확대')
  submit('102')
  assert.equal(map().selected, first)
  assert.equal(map().focusRequest, null)
  assert.equal(map().enhanced, false)
  assert.equal(map().showSearchPin, true)
  assert.equal(button().props.children, '주변 확대')
  button().props.onClick()
  const focus = map().focusRequest
  assert.equal(focus.location, first)
  assert.equal(button().props.children, '전체 지도')
  map().onPick([next])
  assert.equal(map().selected, next)
  assert.equal(map().focusRequest, focus)
  button().props.onClick()
  assert.equal(map().focusRequest, null)
  assert.equal(map().selected, next)
  button().props.onClick()
  assert.equal(map().focusRequest.location, next)
  submit('103')
  assert.equal(map().selected, next)
  assert.equal(map().focusRequest, null)
  assert.equal(map().showSearchPin, true)
  submit('999')
  assert.equal(map().selected, null)
  assert.equal(map().focusRequest, null)
  assert.equal(button(), undefined)
})

test('only opt-in data uses the exported depth; legacy output is unchanged', () => {
  const size = { box_depth: .008, box_size_mode: 'spacing' }
  const html = render([], 'gs', size)
  const box = html.match(/<rect [^>]*width="([^"]+)" height="([^"]+)"[^>]*class="location-box"/)
  assert.ok(box)
  assert.ok(Math.abs(Number(box[1]) - 12.4) < 1e-9)
  assert.ok(Math.abs(Number(box[2]) - 18) < 1e-9)
  assert.equal(render([], 'gs', { box_depth: size.box_depth }), render([], 'gs'))
})

test('the square crew room retains its measured footprint and reflection', () => {
  const html = render([{ ...measured('CRW_ROOM_SQUARE'), fx: true }], 'gs')
  assert.match(html, /class="space-object plan-fixture measured"[^>]*title="크루 공간 · 사각형"/)
  assert.match(html, /width:12%;height:5%;left:38%;top:50%;transform:translate\(-50%, -50%\) rotate\(37deg\) scale\(1\) scaleX\(-1\)/)
  assert.doesNotMatch(html, /data-fixture-index/)
})

test('the four-pictogram crew room is used only by opt-in maps', () => {
  const props = {
    group: { id: 'G', name: '창고', n: 10, ar: 2.25, cells: [], passages: [],
      objects: [{ ...measured('CRW_ROOM_SQUARE'), fx: true }] },
    locations: [], modernDoors: true, mapLabel: '', onPick() {},
  }
  const old = renderToStaticMarkup(createElement(GridMap, props))
  const updated = renderToStaticMarkup(createElement(GridMap, { ...props, enhanced: true }))
  assert.notEqual(planFixtures.CRW_ROOM_SQUARE.src, planFixtures.CRW_ROOM_SQUARE_V2.src)
  assert.ok(old.includes(planFixtures.CRW_ROOM_SQUARE.src))
  assert.ok(updated.includes(planFixtures.CRW_ROOM_SQUARE_V2.src))
  for (const html of [old, updated]) {
    assert.match(html, /width:12%;height:5%;left:38%;top:50%/)
    assert.match(html, /scaleX\(-1\)/)
    assert.doesNotMatch(html, /data-fixture-index/)
  }
})

test('the new Yangju benches and rail components use their SVGs rather than generic boxes', () => {
  const codes = ['BENCH_BRIDGE_MANNEQUIN', 'BENCH_MANNEQUIN_SIDE_VERTICAL',
    'BENCH_TWIN_CENTER_RAIL', 'MODULE_RACK_SINGLE', 'MODULE_RAIL_CENTER_WIDE', 'MODULE_RAIL_END_WIDE']
  const html = render(codes.map(measured), 'gs')
  const badges = [...html.matchAll(/<span class="space-object plan-fixture measured"[^>]*><img src="data:image\/svg\+xml;base64,/g)]
  assert.equal(badges.length, codes.length)
  assert.doesNotMatch(html, /fixture-footprint/)
})

test('utility modules are not mistaken for retail fixture hit targets', () => {
  const html = render(['REST_AREA_PLAN', 'MODULE_COUNTER_SPAN', 'MODULE_POS_TERMINAL', 'MODULE_MONITOR_WALL'].map(measured), 'gs')
  assert.equal((html.match(/class="space-object plan-fixture measured"/g) || []).length, 4)
  assert.doesNotMatch(html, /data-fixture-index/)
})

test('new counter shelf, mall POS, short wall bay, and mirror use their plan symbols', () => {
  const codes = ['MODULE_COUNTER_SHELF', 'MODULE_POS_MALL', 'MODULE_SHELF_WALL_SHORT', 'MIRROR_WALL']
  const group = { id: 'G', name: '매장', n: 10, ar: 2.25, cells: [], passages: [],
    objects: codes.map(measured) }
  const props = { group, locations: [], modernDoors: true, mapLabel: '', onPick() {} }
  const html = renderToStaticMarkup(createElement(GridMap, { ...props, enhanced: true }))
  for (const code of codes) assert.ok(html.includes(planFixtures[code].src), code)
  assert.equal((html.match(/data-fixture-index=/g) || []).length, 1)
  assert.match(html, /data-fixture-index="2"/)
  const legacy = renderToStaticMarkup(createElement(GridMap, props))
  for (const code of codes) assert.ok(!legacy.includes(planFixtures[code].src), code)
})

test('single wall rail and wall landmarks render without expanding landmark tap targets', () => {
  const codes = ['MODULE_RAIL_WALL_1200', 'VISUAL_WALL', 'MONITOR_WALL_MARK']
  const props = {
    group: { id: 'G', name: '매장', n: 10, ar: 2.25, cells: [], passages: [], objects: codes.map(measured) },
    locations: [], modernDoors: true, mapLabel: '', onPick() {},
  }
  const html = renderToStaticMarkup(createElement(GridMap, { ...props, enhanced: true }))
  for (const code of codes) assert.ok(html.includes(planFixtures[code].src), code)
  assert.deepEqual(Array.from(html.matchAll(/data-fixture-index="(\d+)"/g), match => match[1]), ['0'])
  const legacy = renderToStaticMarkup(createElement(GridMap, props))
  for (const code of codes) assert.ok(!legacy.includes(planFixtures[code].src), code)
})

test('saved wall marks are slim, the V stays upright, and the clear shelf covers box strokes', () => {
  const codes = ['MIRROR_WALL', 'VISUAL_WALL', 'MODULE_SHELF_SEETHROUGH',
    'MODULE_SHELF_ACC_WALL', 'MODULE_STORAGE_HANGBAR']
  const objects = codes.map(measured)
  objects[1] = { ...objects[1], r: 90, fx: true }
  const props = {
    group: { id: 'G', name: '매장', n: 10, ar: 2.25, cells: [], passages: [], objects },
    locations: [], modernDoors: true, mapLabel: '', onPick() {},
  }
  const html = renderToStaticMarkup(createElement(GridMap, { ...props, enhanced: true }))
  for (const code of codes) assert.ok(html.includes(planFixtures[code].src), code)
  assert.ok(planFixtures.MIRROR_WALL.width / planFixtures.MIRROR_WALL.height < 1 / 3)
  assert.ok(planFixtures.VISUAL_WALL.width / planFixtures.VISUAL_WALL.height < 1 / 3)
  assert.match(html, /wall-visual-letter[^>]*scaleX\(-1\) scaleY\(1\) rotate\(-90deg\)[^>]*>V/)
  assert.deepEqual(Array.from(html.matchAll(/data-fixture-index="(\d+)"/g), match => match[1]), ['2', '3'])
  const clearSvg = Buffer.from(planFixtures.MODULE_SHELF_SEETHROUGH.src.split(',')[1], 'base64').toString()
  assert.match(clearSvg, /fill="#f0f7f8"/)
})

test('the mobile finder renders new fixture icons at their map-relative size, not code badges', () => {
  const codes = ['DESK_BLOCKS', 'DESK_SIDEBOX', 'FIX2_HEAD', 'HATCH1_END', 'KNTC_SLIM',
    'PILLAR_FACE', 'RAIL_REDHEAD', 'ENT_PLAN', 'POS_PLAN']
  const html = render([...codes.map(measured), { ...measured('WALL'), b: 5 }], 'st')
  assert.match(html, /data-theme="st"/)
  assert.match(html, /result-channel-logo/)
  assert.match(html, /grid-stage measured-map" style="aspect-ratio:2.25"/)
  assert.equal((html.match(/class="space-object plan-fixture measured"/g) || []).length, codes.length)
  assert.equal((html.match(/class="wall-bay-divider"/g) || []).length, 4)
  assert.match(html, /width:12%;height:5%;left:38%;top:50%;transform:translate\(-50%, -50%\) rotate\(37deg\) scale\(1\)/)
  for (const code of codes) assert.ok(!html.includes(`>${code}<`), code)
})

test('fitting-room cabins and all new floor-plan fixtures have real mobile symbols', () => {
  const codes = ['OVAL_PAIR', 'RAIL_PEDESTAL', 'BENCH_OFFSET_RAIL', 'DISPLAY_STEPPED',
    'DISPLAY_TWIN_NARROW', 'RAIL_DOUBLE_CAP', 'WORKTOP_OFFSET', 'WORKTOP_SIDE_RAIL', 'BENCH_RAIL',
    'DISPLAY_SLOT_ROW', 'DISPLAY_TWIN_MODULE', 'DISPLAY_STACK_3', 'DISPLAY_ROUND_2',
    'FIT_CABIN', 'FIT_PAIR']
  const html = render(codes.map(measured), 'st')
  const badges = [...html.matchAll(/<span class="space-object plan-fixture measured"([^>]*)>/g)]
  assert.equal(badges.length, codes.length)
  assert.equal(badges.filter((badge) => badge[1].includes('data-fixture-index')).length, codes.length - 2)
  assert.ok(badges.at(-1)[1].includes('피팅룸 · 2칸'))
  assert.match(html, /title="양끝 캡 · 세로 레일"/)
  assert.match(html, /title="세로 선반 · 2칸"/)
  assert.match(html, /title="좌측 세로 레일형 작업대"/)
  assert.match(html, /width:12%;height:5%;left:38%;top:50%/)
})

test('older data without a theme keeps classic styling and the dated DOOR label', () => {
  const html = render([{ c: 'DOOR', x: 1, y: 1 }, { c: 'CRW', x: 3, y: 1 }])
  assert.doesNotMatch(html, /data-theme=|result-channel-logo|measured-map/)
  assert.match(html, /class="space-object label door"[^>]*>DOOR</)
  assert.match(html, /class="space-object label crw"[^>]*>CRW</)
})

test('the ten additional plan symbols retain their footprints, and the shutter is not a retail hit target', () => {
  const codes = ['REDHEAD_NARROW_FRAME', 'REDHEAD_DISPLAY_2', 'KNTC_WIDE_2',
    'WORKTOP_SIDE_CABINET', 'DISPLAY_TABLET_PANEL', 'GRAYHEAD_RACK_PAIR',
    'GRAYHEAD_NECK_RAIL', 'GRAYHEAD_LONG_DISPLAY', 'GRAYHEAD_DISPLAY_2', 'SHUTTER_DIAGONAL']
  const html = render(codes.map(measured), 'gs')
  const badges = [...html.matchAll(/<span class="space-object plan-fixture measured"([^>]*)>/g)]
  assert.equal(badges.length, 10)
  assert.equal(badges.filter((badge) => badge[1].includes('data-fixture-index')).length, 9)
  assert.match(badges.at(-1)[1], /title="방화셔터 · 사선 표식"/)
  assert.ok(badges.every((badge) => badge[1].includes('width:12%;height:5%')))
})

test('unrecognized future fixture codes do not put an oversized text badge on the map', () => {
  const html = render([measured('FUTURE_FIXTURE'), { c: 'OTHER_NEW_FIXTURE', x: 5, y: 5 }], 'gs')
  assert.match(html, /data-theme="gs"/)
  assert.match(html, /class="space-object fixture-footprint measured"/)
  assert.doesNotMatch(html, /FUTURE_FIXTURE|OTHER_NEW_FIXTURE/)
})

test('channel palettes are present, with no theme applied to legacy data', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
  for (const [channel, color] of [['st', '#e60012'], ['gs', '#37ec59'], ['folder', '#161616']]) {
    assert.match(render([], channel), new RegExp(`data-theme="${channel}"`))
    const selector = `.finder-page[data-theme="${channel}"]{`
    const rule = css.split(selector)[1]?.split('}')[0]
    assert.ok(rule?.includes(`--button:${color}`))
  }
})

test('ST and GS QR links use one store code, changing only its presentation', () => {
  const data = {
    store: '0845', store_name: '테스트', theme: 'gs',
    groups: [{ id: 'G', name: '창고', n: 10, cells: [], passages: [], objects: [] }],
    locations: [],
  }
  const renderLink = (search) => {
    const link = readStoreLink(search)
    assert.equal(link.store, '0845')
    return renderToStaticMarkup(createElement(Finder, { data, themeOverride: link.theme }))
  }
  assert.match(renderLink('?store=0845&theme=st'), /data-theme="st"[\s\S]*ABC-MART STANDARD/)
  assert.match(renderLink('?store=0845&theme=gs'), /data-theme="gs"[\s\S]*ABC-MART GRAND STAGE/)
  assert.equal(renderLink('?store=0845'), renderLink('?store=0845&theme=unknown'))
  assert.match(renderLink('?store=0845'), /data-theme="gs"/)
  assert.deepEqual(readStoreLink('?store=845&theme=st'), { store: '' })
  assert.deepEqual(readStoreLink('?theme=st'), { store: '' })
})

test('FOLDER links select the new badges without changing legacy store maps', () => {
  const data = {
    store: '0845', store_name: '테스트', theme: 'folder',
    groups: [{ id: 'G', name: '창고', n: 10, cells: [], passages: [], objects: [] }],
    locations: [],
  }
  const preview = (search, payload = data) => {
    const link = readStoreLink(search)
    assert.equal(link.store, data.store)
    return renderToStaticMarkup(createElement(Finder, { data: payload, themeOverride: link.theme }))
  }
  const old = preview('?store=0845')
  assert.match(old, /data-theme="folder"/)
  assert.doesNotMatch(old, /folder-badges|folder-badge"/)
  const ordinary = preview('?store=0845&theme=folder')
  assert.match(ordinary, /data-theme="folder"[\s\S]*folder-badges\/folder\.png" alt="FOLDER"/)
  const highlight = preview('?store=0845&theme=folder-highlight')
  assert.match(highlight, /data-theme="folder-highlight"/)
  assert.equal((highlight.match(/aria-label="FOLDER HIGHLIGHT"/g) || []).length, 2)
  const newer = {
    ...data, output_theme: 'folder-highlight',
    folder_badges: { folder: 'data:image/png;base64,AA==', 'folder-highlight': 'data:image/png;base64,AQ==' },
  }
  const storedHighlight = preview('?store=0845', newer)
  assert.equal((storedHighlight.match(/aria-label="FOLDER HIGHLIGHT"/g) || []).length, 2)
  assert.doesNotMatch(storedHighlight, /AQ==|folder-highlight\.png/)
  assert.match(preview('?store=0845&theme=folder', newer), /data-theme="folder"[\s\S]*AA==" alt="FOLDER"/)
})

test('counter orientations keep their footprints and new pillar branches are separate selectable fixtures', () => {
  const markup = render(['POS_PLAN','POS_PLAN_MIRROR','POS_STRAIGHT','POS_STRAIGHT_MIRROR',
    'PILLAR_BRANCH_RAIL','GRAYHEAD_DISPLAY_1','GRAYHEAD_NECK_DISPLAY_2','WORKTOP_YELLOW_CORNER',
    'KNTC_TALL_2','ORANGEHEAD_SHORT_RAIL'].map(measured), 'st')
  const badges = [...markup.matchAll(/<span class="space-object plan-fixture measured"([^>]*)>/g)]
  assert.equal(badges.length, 10)
  assert.equal(badges.slice(0, 4).filter(badge => badge[1].includes('data-fixture-index')).length, 0)
  assert.ok(badges[4][1].includes('data-fixture-index'))
  assert.ok(badges.every(badge => badge[1].includes('width:12%;height:5%')))
})

test('modular bodies and crew layouts render as separate symbols without false crew hit targets', () => {
  const landmarkOnly = ['CRW_ROOM_PLAN','CRW_DESK','CRW_LOCKER','MODULE_HEAD_BENCH','MODULE_HEAD_GRAY']
  const fixtures = ['BENCH_BRIDGE_HANGERS','BENCH_SIDE_HANGER','BENCH_LONG_INSET','DISPLAY_DIAGONAL_STACK',
    'BENCH_SIDECAR_SHORT','SINGLE_GRAYHEAD_RACK_2','ACC_SMALL_DISPLAY','MODULE_DISPLAY_CUBE',
    'MODULE_SLOT_BAR','MODULE_LOW_TRAY','MODULE_RAIL_SLIM','MODULE_RACK_TICK_2']
  const markup = render([...landmarkOnly, ...fixtures].map(measured), 'st')
  const badges = [...markup.matchAll(/<span class="space-object plan-fixture measured"([^>]*)>/g)]
  assert.equal(badges.length, 17)
  assert.ok(badges.slice(0, landmarkOnly.length).every(badge => !badge[1].includes('data-fixture-index')))
  assert.ok(badges.slice(landmarkOnly.length).every(badge => badge[1].includes('data-fixture-index')))
})

const mapGroup = { id: 'G', name: '지도', n: 10, cols: 10, rows: 6, ar: 2.25,
  cells: [[4, 2]], passages: [], objects: [measured('FIX2_HEAD')] }
const pickedLocation = { id: 'B-437', k: ['437'], g: 'G', w: 'B', f: '1', no: '437', x: 4, y: 2,
  box: [[.31, .15], [.35, .15], [.35, .19], [.31, .19]] }
const renderMap = (Component, selected, showSearchPin, locations = [selected]) =>
  renderToStaticMarkup(createElement(Component, { group: mapGroup, selected, locations,
    showSearchPin, modernDoors: true, mapLabel: '', onPick: () => {} }))

test('a search shows a pin together with the exact warehouse box, while a map tap stays unchanged', () => {
  const searched = renderMap(GridMap, pickedLocation, true)
  assert.match(searched, /map-warehouse-selection/)
  const position = searched.match(/class="location-pin map-search-pin"[^>]*style="left:([\d.]+)%;top:([\d.]+)%"[^>]*>📍<\/span>/)
  assert.ok(position)
  assert.ok(Math.abs(Number(position[1]) - 33) < 1e-8)
  assert.ok(Math.abs(Number(position[2]) - 17) < 1e-8)
  assert.doesNotMatch(searched, /class="location-pin warehouse-pin"/)
  const tapped = renderMap(GridMap, pickedLocation, false)
  assert.match(tapped, /map-warehouse-selection/)
  assert.match(tapped, /class="location-pin warehouse-pin"/)
  assert.doesNotMatch(tapped, /map-search-pin/)
  assert.doesNotMatch(renderMap(GridMap, null, true, [pickedLocation]), /map-search-pin/)
})

test('a retail search still shows its pin when a compact map highlights the linked fixture', () => {
  const frame = { width: 324, height: 144,
    fixtures: [{ index: 0, x: 106.92, y: 24.48, width: 40, height: 12, rotation: 0 }] }
  const react = require('react')
  const { GridMap: CompactGrid } = loadSource(appPath, {
    useState: (value) => react.useState(value === null ? frame : value),
  })
  const retail = { ...pickedLocation, id: 'F-437', w: 'F' }
  const html = renderMap(CompactGrid, retail, true)
  assert.match(html, /class="space-object plan-fixture measured fixture-selected"/)
  assert.match(html, /class="location-pin map-search-pin"[^>]*>📍<\/span>/)
  assert.doesNotMatch(renderMap(CompactGrid, retail, false), /map-search-pin/)
})

test('search pins use the original red ball on grid-only results and do not inherit theme colors', () => {
  const grid = { ...pickedLocation, box: undefined }
  assert.match(renderMap(GridMap, grid, true), /class="location-pin map-search-pin"[^>]*>📍<\/span>/)
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
  assert.match(css, /\.location-pin\.map-search-pin\{display:block;font-size:clamp\(28px,7vw,40px\)/)
  assert.doesNotMatch(css, /\[data-theme[^\]]*\][^{\n]*\.map-search-pin\{/)
})

test('search pins bounce even on compact maps and respect reduced motion', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
  assert.match(css, /\.location-pin\.map-search-pin\{[^}]*animation:pin-bounce 1\.25s ease-in-out infinite/)
  assert.match(css, /@keyframes pin-bounce\{[^\n]*scale\(1\.12\)/)
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.map-position-overlay \.location-pin\.map-search-pin\{animation:none\}/)
})
