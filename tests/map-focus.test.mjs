import assert from 'node:assert/strict'
import { test } from 'node:test'
import { centeredMapScroll } from '../src/mapFocus.ts'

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
