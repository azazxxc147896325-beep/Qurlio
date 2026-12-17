import test from 'node:test'
import assert from 'node:assert/strict'
import {chartData,totals} from '../src/comparison.ts'

const bucket={index:0,link:1,qr:2,unknown:4}
const report={today:'2026-01-01',items:Array.from({length:5},(_,i)=>({
  id:String(i),daily:[{...bucket,index:6}],hourly:[{...bucket,index:23,qr:i}]
}))}

test('comparison keeps the selected order, midnight and empty hours',()=>{
  const points=chartData(report,7,'hourly','qr')
  assert.equal(points.length,24)
  assert.equal(points[0].label,'00:00')
  assert.deepEqual(points[0].counts,[0,0,0,0,0])
  assert.deepEqual(points[23].counts,[0,1,2,3,4])
})
test('historical clicks stay separate, chart crosses calendar years',()=>{
  assert.deepEqual(totals([bucket]),{link:1,qr:2,unknown:4,all:7})
  const data=chartData(report,7,'daily','all')
  assert.equal(data[6].counts[0],7)
  assert.match(data[5].label,/31/)
  assert.match(data[6].label,/^1 /)
  assert.equal(chartData(report,7,'daily','link')[6].counts[0],1)
})
