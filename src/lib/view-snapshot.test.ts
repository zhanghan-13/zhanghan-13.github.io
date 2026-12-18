import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildViewSnapshot } from './view-snapshot.ts'

const site = 'https://blog.example'
const snapshotUrl = site + '/view-counts.json'
const endpoint = 'https://events.vercount.one/api/v2/log'
const result = (count: unknown) => Response.json({ status: 'success', data: { site_pv: 999, page_pv: count } })

test('builds read canonical page views and carry forward only missing published counts', async t => {
  const request = t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = new URL(String(input))
    if (url.href === snapshotUrl) {
      return Response.json({ site, counts: { fresh: 3, limited: 7, invalid: 0, removed: 42 } })
    }
    switch (url.searchParams.get('url')) {
      case site + '/posts/fresh/': return result(12)
      case site + '/posts/empty/': return result(0)
      case site + '/posts/invalid/': return result('10')
      default: return new Response(null, { status: 429 })
    }
  })
  const counts = await buildViewSnapshot(site + '/', ['fresh', 'empty', 'limited', 'invalid', 'unknown'])
  assert.deepEqual(Object.fromEntries(counts), { fresh: 12, empty: 0, limited: 7, invalid: 0 })
  for (const { arguments: [input, options] } of request.mock.calls) {
    assert.equal(options?.method ?? 'GET', 'GET')
    const url = new URL(String(input))
    if (url.href !== snapshotUrl) assert.equal(url.origin + url.pathname, endpoint)
  }
})

test('an outage preserves valid entries but never fabricates zero or trusts another site', async t => {
  const counts = { valid: 8, negative: -1, fractional: 0.5, text: '2', unsafe: Number.MAX_SAFE_INTEGER + 1 }
  let previousSite = site
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    if (String(input) === snapshotUrl) return Response.json({ site: previousSite, counts })
    throw new Error('offline')
  })
  const ids = Object.keys(counts)
  assert.deepEqual(Object.fromEntries(await buildViewSnapshot(site, ids)), { valid: 8 })
  previousSite = 'https://another.example'
  assert.equal((await buildViewSnapshot(site, ids)).size, 0)
})
