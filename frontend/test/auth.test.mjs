import test from 'node:test'
import assert from 'node:assert/strict'
import { validEmail, masked, strength } from '../src/auth.ts'

test('email input validation and OTP destination masking',()=>{
  for(const value of ['abc','abc@','a@b','a @b.co']) assert.equal(validEmail(value),false)
  assert.ok(validEmail('name+tag@example.org'))
  assert.equal(masked('name+tag@example.org'),'n•••@example.org')
})

test('password meter requires letters and digits and rewards length and symbols',()=>{
  assert.equal(strength('12345678'),0)
  assert.equal(strength('abcdef1'),0)
  assert.equal(strength('abcdef12'),1)
  assert.equal(strength('abcdef123456'),2)
  assert.equal(strength('abcdef123456!'),3)
})
