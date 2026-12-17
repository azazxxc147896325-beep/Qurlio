import test from 'node:test'
import assert from 'node:assert/strict'
import { recentIds, remember } from '../src/recents.ts'
import { titleOf } from '../src/api.ts'

test('picker keeps five unique selections in order and tolerates blocked storage', () => {
  let value = 'invalid'
  const storage = {getItem:()=>value, setItem:(_,text)=>{value=text}}
  const ids = Array.from({length:6},()=>crypto.randomUUID())
  assert.deepEqual(recentIds(storage),[])
  for (const id of ids) remember(id,storage)
  remember(ids[2],storage)
  assert.deepEqual(recentIds(storage),[ids[2],ids[5],ids[4],ids[3],ids[1]])
  value = JSON.stringify(['-'.repeat(36),null,ids[0].toUpperCase(),ids[0],ids[1]])
  assert.deepEqual(recentIds(storage),[ids[0],ids[1]])
  const blocked = () => { throw new Error('Blocked') }
  assert.deepEqual(recentIds({getItem:blocked}),[])
  assert.doesNotThrow(()=>remember(ids[0],{getItem:blocked,setItem:blocked}))
})

test('display alias or domain without URL path or query', () => {
  const link = {alias:null, originalUrl:'https://example.org/path?q=1'}
  assert.equal(titleOf(link),'example.org')
  assert.equal(titleOf({...link, alias:'โปรโมชัน'}),'โปรโมชัน')
})
