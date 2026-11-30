import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compactMapHits } from '../src/mapHit.ts'

const marker = (id, px, py, w = 'F', width = .06, height = .04, rotation = 0) =>
  ({ item: { id, w }, x: px / 320, y: py / 240, width, height, rotation })
const pick = (markers, x, y) => compactMapHits(markers, x / 320, y / 240, 320, 240)
  .map(({ item }) => item.id)

test('an unmarked retail location remains selectable from nearby, but not from empty aisles', () => {
  const markers = [marker('F-207', 100, 100)]
  assert.deepEqual(pick(markers, 110, 103), ['F-207'])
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
