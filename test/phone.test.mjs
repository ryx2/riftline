import test from 'node:test'
import assert from 'node:assert/strict'
import { screenSize, axes } from '../src/phone.mjs'

test('portrait phones map physical drags to the same axes as a landscape camera', () => {
  assert.deepEqual(screenSize(true, 390, 844), { width: 844, height: 390, sideways: true })
  assert.deepEqual(screenSize(true, 844, 390), { width: 844, height: 390, sideways: false })
  assert.equal(screenSize(false, 390, 844).sideways, false)
  assert.equal(screenSize(true, 768, 1024).sideways, false)
  assert.deepEqual(axes(true, 20, 30), [30, -20])
  assert.deepEqual(axes(false, 30, -20), [30, -20])
})
