import test from 'node:test'
import assert from 'node:assert/strict'
import { trend } from '../src/trend.ts'

const now = Date.parse('2026-12-16T17:00:00Z')
test('Bangkok midnight and non-overlapping previous week', () => {
  const summary = trend([
    {day:'2026-12-03', clicks:99},
    {day:'2026-12-04', clicks:1},
    {day:'2026-12-10', clicks:3},
    {day:'2026-12-11', clicks:2},
    {day:'2026-12-17', clicks:4}
  ], 7, now)
  assert.deepEqual(summary.data.map(d=>d.clicks), [2,0,0,0,0,0,4])
  assert.equal(summary.previous, 4)
  assert.equal(summary.total, 6)
  assert.equal(summary.change, 50)
})

for (const days of [7,30,90]) {
  test(days + ' days without a prior baseline', () => {
    const result = trend([{day:'2026-12-17',clicks:1}], days, now)
    assert.equal(result.data.length, days)
    assert.equal(result.change, null)
    assert.equal(result.total, 1)
  })
}

test('aligns corresponding dates, counts quiet days and resolves ties to latest peak', () => {
  const result = trend([
    {day:'2026-12-04', clicks:5},
    {day:'2026-12-11', clicks:2},
    {day:'2026-12-16', clicks:2}
  ], 7, now)
  assert.equal(result.data[0].previousClicks, 5)
  assert.equal(result.data[0].delta, -3)
  assert.equal(result.data[5].delta, 2)
  assert.equal(result.change, -20)
  assert.equal(result.average, 4 / 7)
  assert.equal(result.peak, result.data[5])
  assert.equal(trend([], 7, now).peak, null)
})
