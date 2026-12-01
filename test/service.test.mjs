import test from 'node:test'
import assert from 'node:assert/strict'
import { roleForMember } from '../lib/service.js'

test('Team Presets adapter infers stable policy roles from member identity', () => {
  assert.equal(roleForMember('security-reviewer', '安全审查'), 'reviewer')
  assert.equal(roleForMember('system-architect', '系统架构'), 'architect')
  assert.equal(roleForMember('source-scout', '源码侦查'), 'scout')
  assert.equal(roleForMember('executor', '实现者'), 'builder')
})
