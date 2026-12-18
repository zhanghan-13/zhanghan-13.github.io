import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadPostViews, rememberPostViews, viewCacheKey } from './post-views.ts'

const site = 'https://blog.example'
const result = (count: unknown) => Response.json({ status: 'success', data: { site_pv: 999, page_pv: count } })

test('view cache keeps each article’s highest confirmed count for the next visit', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  const data = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  } })
  rememberPostViews('first', 4)
  rememberPostViews('first', 12)
  rememberPostViews('first', 5)
  rememberPostViews('first', Infinity)
  rememberPostViews('empty', 0)
  assert.equal(data.get(viewCacheKey('first')), '12')
  assert.equal(data.get(viewCacheKey('empty')), '0')
  Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('blocked') } })
  assert.doesNotThrow(() => rememberPostViews('first', 13))
})

test('listing an article is read-only and zero is a valid page count', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => result(0))
  assert.equal(await loadPostViews(site, new URL(site + '/writing/?year=2026'), 'hello', false), 0)
  const [url, options] = fetch.mock.calls[0].arguments
  assert.equal(new URL(String(url)).searchParams.get('url'), site + '/posts/hello/')
  assert.equal(options?.method ?? 'GET', 'GET')
  assert.equal(options?.credentials, 'omit')
  assert.equal(options?.referrerPolicy, 'no-referrer')
})

test('detail records only the canonical post once per document, ignoring query and hash', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => result(42))
  const page = new URL(site + '/posts/hello/?share=abc#first')
  const load = () => loadPostViews(site, page, 'hello', true)
  assert.deepEqual(await Promise.all([load(), load()]), [42, 42])
  page.hash = '#comments'
  assert.equal(await load(), 42)
  page.pathname = '/posts/hello/index.html'
  assert.equal(await load(), 42)
  page.pathname = '/posts/hello'
  assert.equal(await load(), 42)
  assert.equal(fetch.mock.callCount(), 1)
  const [, options] = fetch.mock.calls[0].arguments
  assert.equal(options?.method, 'POST')
  assert.deepEqual(JSON.parse(String(options?.body)), { url: site + '/posts/hello/', isNewUv: false })
})

test('previews and mismatched article routes cannot increment a post', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => result(1))
  const preview = new URL('http://localhost:4321/posts/a/')
  assert.equal(await loadPostViews(site, preview, 'a', false), null)
  assert.equal(await loadPostViews(site, preview, 'a', true), null)
  assert.equal(await loadPostViews(site, new URL(site + '/posts/b/'), 'a', true), null)
  assert.equal(fetch.mock.callCount(), 0)
})

test('zero after a write cannot be a confirmed view count', async t => {
  t.mock.method(globalThis, 'fetch', async () => result(0))
  assert.equal(await loadPostViews(site, new URL(site + '/posts/zero/'), 'zero', true), null)
})

test('failed writes are never retried and bad data never looks like zero views', async t => {
  const page = new URL(site + '/posts/failure/')
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('timeout') })
  assert.equal(await loadPostViews(site, page, 'failure', true), null)
  assert.equal(await loadPostViews(site, page, 'failure', true), null)
  assert.equal(fetch.mock.callCount(), 1)
  for (const response of [
    new Response('busy', { status: 429 }), new Response('not JSON'),
    Response.json({ status: 'error', data: { page_pv: 0 } }),
    ...[null, undefined, '12', -1, 0.5, Number.MAX_SAFE_INTEGER + 1].map(result),
  ]) {
    t.mock.method(globalThis, 'fetch', async () => response)
    assert.equal(await loadPostViews(site, page, 'failure', false), null)
  }
})
