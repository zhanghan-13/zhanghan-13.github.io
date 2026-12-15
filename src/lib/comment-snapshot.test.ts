import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildCommentSnapshot } from './comment-snapshot.ts'
import { giscusConfig } from './giscus.ts'

const site = 'https://blog.example/'
const snapshot = { repo: giscusConfig.repo, categoryId: giscusConfig.categoryId, counts: { older: 4, empty: 0 } }

test('only the build request uses the token and the complete list confirms absent discussions', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json([
    { title: 'post/older', number: 1, comments: 9, category: { node_id: giscusConfig.categoryId } },
  ]))
  const count = await buildCommentSnapshot(site, 'test-only')
  const [input, options] = request.mock.calls[0].arguments
  assert.equal(new URL(String(input)).origin, 'https://api.github.com')
  assert.equal(new Headers(options?.headers).get('authorization'), 'Bearer test-only')
  assert.equal(options?.redirect, 'error')
  assert.equal(count?.('older'), 9)
  assert.equal(count?.('empty'), 0)
})

test('throttled builds carry forward only known totals without forwarding credentials', async t => {
  const request = t.mock.method(globalThis, 'fetch', async (url: string | URL | Request) =>
    String(url).startsWith(site) ? Response.json(snapshot) : new Response(null, { status: 429 }))
  const count = await buildCommentSnapshot(site, 'test-only')
  const [input, options] = request.mock.calls[1].arguments
  assert.equal(String(input), site + 'comment-counts.json')
  assert.equal(new Headers(options?.headers).has('authorization'), false)
  assert.equal(count?.('older'), 4)
  assert.equal(count?.('empty'), 0)
  assert.equal(count?.('new'), undefined)
})

test('foreign or malformed published counts never produce a zero', async t => {
  for (const invalid of [{ ...snapshot, repo: 'other/repo' }, { ...snapshot, categoryId: 'other' },
    { ...snapshot, counts: { invalid: -1 } }, { ...snapshot, counts: [] }]) {
    t.mock.method(globalThis, 'fetch', async () => Response.json(invalid))
    assert.equal(await buildCommentSnapshot(site), null)
  }
})
