import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatArticleTime, validTimeOrder } from './post-time.ts'

test('article timestamps show Beijing hours and minutes without converting to the reader’s timezone', () => {
  assert.equal(formatArticleTime('2026-12-13T20:45:31+08:00'), '2026.12.13 20:45')
  assert.equal(formatArticleTime('2026-12-14T01:03:00+08:00'), '2026.12.14 01:03')
  assert.equal(formatArticleTime('2026-12-14T00:00:00+08:00'), '2026.12.14 00:00')
  assert.equal(formatArticleTime('2023-10-11'), '2023.10.11')
})

test('a date-only article may gain an update without inventing a publication time', () => {
  const date = '2023-10-11'
  assert.ok(validTimeOrder({ date }))
  assert.ok(validTimeOrder({ date, updatedAt: '2026-12-14T01:03:00+08:00' }))
  assert.ok(!validTimeOrder({ date, updatedAt: '2023-10-10T23:59:59+08:00' }))
})

test('precise publication and update dates cannot contradict the original calendar date or each other', () => {
  const date = '2026-12-13'
  const publishedAt = '2026-12-13T20:45:31+08:00'
  assert.ok(validTimeOrder({ date, publishedAt }))
  assert.ok(validTimeOrder({ date, publishedAt, updatedAt: '2026-12-13T20:46:10+08:00' }))
  assert.ok(!validTimeOrder({ date: '2026-12-14', publishedAt }))
  assert.ok(!validTimeOrder({ date, publishedAt, updatedAt: publishedAt }))
  assert.ok(!validTimeOrder({ date, publishedAt, updatedAt: '2026-12-13T20:45:30+08:00' }))
})
