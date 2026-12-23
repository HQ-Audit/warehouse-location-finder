import assert from 'node:assert/strict'
import { test } from 'node:test'
import { centeredMapScroll, pinchScale } from '../src/mapFocus.ts'

test('pinch is relative to the current map scale including around-location zoom', () => {
  assert.equal(pinchScale(1, 140, 70), 2)
  assert.equal(pinchScale(2.5, 90, 60), 3.75)
  assert.equal(pinchScale(4, 45, 90), 2)
  assert.equal(pinchScale(2, 30, 120), 1)
  assert.equal(pinchScale(3, 120, 40), 5)
})

test('centers a location on the full enlarged surface including its inset', () => {
  assert.equal(centeredMapScroll(.45, 20, 780, 320, 820), 211)
})

test('clips the camera at the near and far ends of a long floor plan', () => {
  assert.equal(centeredMapScroll(.02, 20, 780, 320, 820), 0)
  assert.equal(centeredMapScroll(.98, 20, 780, 320, 820), 500)
})

test('does not scroll an axis that already fits the viewport', () => {
  assert.equal(centeredMapScroll(.9, 38, 125, 200, 187), 0)
})
