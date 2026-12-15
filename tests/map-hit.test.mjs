import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compactMapHits, fixtureTargets, matchNearbyFixture } from '../src/mapHit.ts'

const marker = (id, px, py, w = 'F', width = .06, height = .04, rotation = 0) =>
  ({ item: { id, w }, x: px / 320, y: py / 240, width, height, rotation })
const pick = (markers, x, y, fixtures = []) => compactMapHits(markers, x / 320, y / 240, 320, 240,
  fixtureTargets(markers, fixtures, 320, 240))
  .map(({ item }) => item.id)

test('an unmarked retail location remains selectable from nearby, but not from empty aisles', () => {
  const markers = [marker('F-207', 100, 100)]
  assert.deepEqual(pick(markers, 110, 103), ['F-207'])
  assert.deepEqual(pick(markers, 117, 100), ['F-207'])
  assert.deepEqual(pick(markers, 122, 100), [])
})

test('direct hits take precedence and nearly equal nearby targets offer a choice', () => {
  const markers = [marker('F-207', 100, 100), marker('F-208', 117, 100)]
  assert.deepEqual(pick(markers, 103, 100), ['F-207'])
  assert.deepEqual(pick(markers, 108, 100), ['F-207', 'F-208'])
  assert.deepEqual(pick(markers, 115, 100), ['F-208'])
})

test('taps on a rotated warehouse box still work outside its center radius', () => {
  const markers = [marker('B-105', 100, 100, 'B', .16, .04, 90)]
  assert.deepEqual(pick(markers, 100, 117), ['B-105'])
  assert.deepEqual(pick(markers, 118, 100), [])
})

test('direct warehouse hits distinguish the two sides of adjacent boxes', () => {
  const markers = [marker('B-253', 100, 100, 'B', .02), marker('B-254', 107, 100, 'B', .02)]
  assert.deepEqual(pick(markers, 103, 100), ['B-253'])
  assert.deepEqual(pick(markers, 104, 100), ['B-254'])
})

test('tapping the narrow tip of a saved freeform box uses its polygon rather than its centers', () => {
  const box = marker('B-101', 100, 100, 'B', .05, .02)
  box.item.box_polygon = true
  box.item.box = [[65, 90], [130, 98], [133, 104], [66, 107]]
    .map(([x, y]) => [x / 320, y / 240])
  assert.deepEqual(pick([box], 130, 100), ['B-101'])
  assert.deepEqual(pick([box], 130, 89), [])
})

const fixture = (id, x, y, rotation = 0) => ({ id, x, y, width: 28, height: 8, rotation })

test('matches inside and slightly offset retail positions to a unique rotated fixture', () => {
  const fixtures = [fixture('vertical', 100, 100, 90), fixture('other', 125, 100)]
  assert.equal(matchNearbyFixture(fixtures, 100, 112)?.id, 'vertical')
  assert.equal(matchNearbyFixture(fixtures, 94, 112)?.id, 'vertical')
  assert.equal(matchNearbyFixture(fixtures, 90, 135), undefined)
})

test('leaves a pin instead of guessing between shared or equally close fixtures', () => {
  assert.equal(matchNearbyFixture([fixture(1, 100, 100), fixture(2, 100, 106)], 100, 103), undefined)
  assert.equal(matchNearbyFixture([fixture(1, 100, 100), fixture(2, 100, 115)], 100, 108), undefined)
})

test('tapping the far end or edge of a matched fixture selects its location', () => {
  const fixtures = [{ ...fixture(1, 100, 100), width: 50 }]
  const markers = [marker('F-207', 80, 100)]
  assert.deepEqual(pick(markers, 124, 100, fixtures), ['F-207'])
  assert.deepEqual(pick(markers, 124, 107, fixtures), ['F-207'])
  assert.deepEqual(pick(markers, 124, 110, fixtures), [])
})

test('a direct warehouse box hit still wins on top of a retail fixture', () => {
  const fixtures = [{ ...fixture(1, 100, 100), width: 50 }]
  const markers = [marker('F-207', 80, 100), marker('B-254', 124, 100, 'B', .02)]
  assert.deepEqual(pick(markers, 124, 100, fixtures), ['B-254'])
})

test('a shared fixture does not guess which retail location was tapped', () => {
  const fixtures = [{ ...fixture(1, 100, 100), width: 50 }]
  const markers = [marker('F-207', 80, 100), marker('F-208', 120, 100)]
  assert.deepEqual(pick(markers, 98, 100, fixtures), ['F-207', 'F-208'])
  assert.deepEqual(pick(markers, 121, 100, fixtures), ['F-208'])
})
