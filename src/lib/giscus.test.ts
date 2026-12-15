import { test } from 'node:test'
import assert from 'node:assert/strict'
import { commentCountDisplay, discussionTerm, giscusConfig } from './giscus.ts'

let { getCommentState, receiveDiscussionCount, receiveDiscussionNotFound, refreshCommentCount } = await import('./giscus.ts')
let instance = 0
test.beforeEach(async () => {
  // Browser navigations get a new module instance; tests must not share cooldowns.
  ;({ getCommentState, receiveDiscussionCount, receiveDiscussionNotFound, refreshCommentCount } = await import(`./giscus.ts?test=${instance++}`))
})

const item = (postId: string, comments: unknown, number = 1, category = giscusConfig.categoryId as string) => ({
  title: discussionTerm(postId), number, comments, category: { node_id: category, name: giscusConfig.category },
})
const metadata = (comments = 2, replies = 3) => ({
  repository: { nameWithOwner: giscusConfig.repo }, url: `https://github.com/${giscusConfig.repo}/discussions/1`,
  totalCommentCount: comments, totalReplyCount: replies,
})
const json = (value: unknown, status = 200) => Response.json(value, { status })
const unknown = { count: null, status: 'unavailable' }
const outdated = { count: null, status: 'outdated' }

test('show verified counts including zero, never a dash that looks like one comment', async t => {
  const post = 'recent'
  assert.equal(commentCountDisplay(getCommentState(post)).text, '评论')
  assert.equal(commentCountDisplay(getCommentState(post), 0).text, '0 条评论')
  t.mock.method(globalThis, 'fetch', async () => json({}, 503))
  await refreshCommentCount(post)
  assert.equal(commentCountDisplay(getCommentState(post)).text, '评论')
  assert.equal(commentCountDisplay(getCommentState(post), 1).text, '1 条评论')
  t.mock.method(globalThis, 'fetch', async () => json([item('older', 3)]))
  await refreshCommentCount(post, true)
  assert.deepEqual(commentCountDisplay(getCommentState(post), 1), { text: '0 条评论' })
  assert.deepEqual(commentCountDisplay(getCommentState('older'), 0), { text: '3 条评论' })
  t.mock.method(globalThis, 'fetch', async () => json({}, 503))
  await refreshCommentCount(post, true)
  assert.deepEqual(commentCountDisplay(getCommentState('older'), 0), { text: '3 条评论', hint: '上次获取的评论数' })
})

test('all articles share one unauthenticated REST request and fresh cached results', async t => {
  const urls: URL[] = []
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    urls.push(url)
    assert.equal(url.origin, 'https://api.github.com')
    assert.equal(url.pathname, `/repos/${giscusConfig.repo}/discussions`)
    assert.equal(url.searchParams.get('per_page'), '100')
    assert.equal(url.searchParams.get('page'), '1')
    assert.equal(init?.credentials, 'omit')
    assert.equal(new Headers(init?.headers).has('Authorization'), false)
    return json([item('shared-a', 4), item('shared-b', 7, 2), item('loaded-later', 9, 3)])
  })
  const first = refreshCommentCount('shared-a', true)
  assert.equal(refreshCommentCount('shared-b'), first)
  assert.equal(refreshCommentCount('shared-c', true), first, 'force also shares a pending list')
  await first
  assert.deepEqual(getCommentState('shared-a'), { count: 4, status: 'ready' })
  assert.deepEqual(getCommentState('shared-b'), { count: 7, status: 'ready' })
  assert.deepEqual(getCommentState('shared-c'), { count: 0, status: 'ready' })
  assert.deepEqual(getCommentState('loaded-later'), { count: 9, status: 'ready' })
  await refreshCommentCount('loaded-later')
  assert.equal(urls.length, 1)
})

test('only an exact term in the configured category is counted, including REST reply totals', async t => {
  t.mock.method(globalThis, 'fetch', async () => json([
    item('中文 & article', 11),
    item('中文 & article-suffix', 90, 2),
    item('other-category', 50, 3, 'DIC_other'),
    { ...item('prefix', 60, 4), title: `prefix ${discussionTerm('prefix')}` },
  ]))
  await refreshCommentCount('中文 & article', true)
  assert.deepEqual(getCommentState('中文 & article'), { count: 11, status: 'ready' })
  assert.deepEqual(getCommentState('other-category'), { count: 0, status: 'ready' })
  assert.deepEqual(getCommentState('prefix'), { count: 0, status: 'ready' })
  assert.deepEqual(getCommentState('absent'), { count: 0, status: 'ready' })
})

test('pagination reads the entire list before publishing counts or missing-term zeroes', async t => {
  const pages: number[] = []
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const page = Number(new URL(String(input)).searchParams.get('page'))
    pages.push(page)
    return json(page === 1 ? Array.from({ length: 100 }, (_, i) => item(`page-one-${i}`, i, i + 1)) : [item('page-two', 21, 101)])
  })
  await refreshCommentCount('page-two', true)
  assert.deepEqual(pages, [1, 2])
  assert.deepEqual(getCommentState('page-two'), { count: 21, status: 'ready' })
  assert.deepEqual(getCommentState('page-one-99'), { count: 99, status: 'ready' })

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const page = Number(new URL(String(input)).searchParams.get('page'))
    return page === 1 ? json(Array.from({ length: 100 }, (_, i) => item(`partial-${i}`, i, i + 1))) : json({ message: 'rate limited' }, 429)
  })
  await refreshCommentCount('partial-absent', true)
  assert.deepEqual(getCommentState('partial-absent'), { count: 0, status: 'cached' })
  assert.deepEqual(getCommentState('partial-1'), { count: 0, status: 'cached' }, 'ignore an incomplete second fetch')
  assert.deepEqual(getCommentState('page-two'), { count: 21, status: 'cached' }, 'keep the last complete list with an explicit hint')
})

test('HTTP errors, network errors, and invalid response structures never become zero', async t => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const responses = [
    () => json({ message: 'Forbidden' }, 403), () => json({ message: 'Rate limited' }, 429),
    () => json({ message: 'Not Found' }, 404), () => { throw new TypeError('Failed to fetch') },
    () => new Response('not JSON'), () => json({ items: [] }),
    ...[-1, 0.5, '4', null, Number.MAX_SAFE_INTEGER + 1].map(count => () => json([item('invalid', count)])),
    () => json([{ ...item('invalid', 1), category: {} }]),
    () => json([item('duplicate', 1), item('duplicate', 2, 2)]),
  ]
  for (const [index, respond] of responses.entries()) {
    now += 61_000
    t.mock.method(globalThis, 'fetch', async () => respond())
    const id = `failure-${index}`
    await refreshCommentCount(id, true)
    assert.deepEqual(getCommentState(id), unknown)
  }
})

test('rate limits survive force refresh and metadata signals until GitHub allows another request', async t => {
  let now = 2_000_000_000_000
  let calls = 0
  t.mock.method(Date, 'now', () => now)
  t.mock.method(globalThis, 'fetch', async () => {
    calls++
    return calls === 1
      ? Response.json({ message: 'API rate limit exceeded' }, { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String((now + 120_000) / 1000) } })
      : json([item('limited', 8)])
  })
  await refreshCommentCount('limited', true)
  await refreshCommentCount('limited', true)
  await receiveDiscussionCount('limited', metadata(2, 3))
  assert.equal(calls, 1)
  assert.deepEqual(getCommentState('limited'), outdated)
  assert.equal(commentCountDisplay(getCommentState('limited'), 0).text, '评论', 'do not reuse a stale zero after a comment')
  receiveDiscussionNotFound('no-discussion')
  assert.deepEqual(getCommentState('no-discussion'), { count: 0, status: 'ready' })
  assert.deepEqual(getCommentState('unverified'), unknown)
  now += 120_001
  await refreshCommentCount('limited')
  assert.equal(calls, 2)
  assert.deepEqual(getCommentState('limited'), { count: 8, status: 'ready' })
})

test('first widget message keeps a compatible build snapshot before and after throttling', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => json({}, 429))
  const pending = refreshCommentCount('early')
  await receiveDiscussionCount('early', metadata(2, 3), 8)
  await pending
  await receiveDiscussionCount('late', metadata(2, 3), 8)
  for (const id of ['early', 'late']) {
    assert.deepEqual(commentCountDisplay(getCommentState(id), 8), { text: '8 条评论', hint: '上次发布时的评论数' })
  }
  await receiveDiscussionCount('late', metadata(3, 3), 8)
  assert.deepEqual(getCommentState('late'), outdated, 'a later change invalidates that article only')
  await receiveDiscussionCount('new-comment', metadata(1, 0), 0)
  assert.deepEqual(getCommentState('new-comment'), outdated)
  assert.equal(request.mock.callCount(), 1)
})

test('secondary rate limiting respects Retry-After and preserves the last complete result', async t => {
  let now = 2_000_000_000_000
  let calls = 0
  t.mock.method(Date, 'now', () => now)
  t.mock.method(globalThis, 'fetch', async () => {
    calls++
    if (calls === 2) return new Response(null, { status: 403, headers: {
      'retry-after': '180', 'x-ratelimit-remaining': '100', 'x-ratelimit-reset': String((now + 1000_000) / 1000),
    } })
    return json([item('retry', calls)])
  })
  await refreshCommentCount('retry')
  await refreshCommentCount('retry', true)
  now += 179_999
  await refreshCommentCount('retry', true)
  assert.deepEqual(getCommentState('retry'), { count: 1, status: 'cached' })
  assert.equal(calls, 2)
  now++
  await refreshCommentCount('retry')
  assert.deepEqual(getCommentState('retry'), { count: 3, status: 'ready' })
})

test('confirmed empty widget stays zero after a failed request, and creation invalidates that zero', async t => {
  let release!: () => void
  t.mock.method(globalThis, 'fetch', async () => {
    await new Promise<void>(resolve => { release = resolve })
    return json({ message: 'Unavailable' }, 503)
  })
  const request = refreshCommentCount('empty-then-created', true)
  await Promise.resolve()
  receiveDiscussionNotFound('empty-then-created')
  release()
  await request
  assert.deepEqual(getCommentState('empty-then-created'), { count: 0, status: 'ready' })
  t.mock.method(globalThis, 'fetch', async () => json([item('empty-then-created', 5)]))
  await receiveDiscussionCount('empty-then-created', metadata(1, 4))
  assert.deepEqual(getCommentState('empty-then-created'), { count: 5, status: 'ready' })
})

test('verified zero metadata needs no additional GitHub request', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('must not fetch') })
  await receiveDiscussionCount('empty-metadata', metadata(0, 0))
  assert.deepEqual(getCommentState('empty-metadata'), { count: 0, status: 'ready' })
})

test('a full twentieth page stops safely instead of declaring the list complete', async t => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    const base = calls++ * 100
    return json(Array.from({ length: 100 }, (_, i) => item(`limit-${base + i}`, 1, base + i + 1)))
  })
  await refreshCommentCount('beyond-safe-limit', true)
  assert.equal(calls, 20)
  assert.deepEqual(getCommentState('beyond-safe-limit'), unknown)
})

test('the shared five-minute cache expires and explicit refresh bypasses it', async t => {
  let now = 2_000_000_000_000
  let calls = 0
  t.mock.method(Date, 'now', () => now)
  t.mock.method(globalThis, 'fetch', async () => { calls++; return json([]) })
  await refreshCommentCount('cache-clock', true)
  now += 299_999
  await refreshCommentCount('cache-other')
  assert.equal(calls, 1)
  now++
  await refreshCommentCount('cache-other')
  assert.equal(calls, 2)
  await refreshCommentCount('cache-other', true)
  assert.equal(calls, 3)
})

test('metadata validates repository, URL, and both counts; REST remains authoritative', async t => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => { calls++; return json([item('metadata-article', 42)]) })
  await refreshCommentCount('metadata-article', true)
  for (const invalid of [
    null, {}, { ...metadata(), repository: { nameWithOwner: 'wrong/repository' } },
    ...['https://evil.test/zhanghan-13/blog-comments/discussions/1', `https://github.com/${giscusConfig.repo}/issues/1`, `https://github.com/${giscusConfig.repo}/discussions/1?x=1`, `https://github.com/wrong/repo/discussions/1`].map(url => ({ ...metadata(), url })),
    { ...metadata(), title: discussionTerm('another-article') },
    ...[-1, 1.5, NaN, Infinity, '7', undefined].map(count => ({ ...metadata(), totalCommentCount: count })),
    ...[-1, 0.5, '3', undefined].map(count => ({ ...metadata(), totalReplyCount: count })),
  ]) await receiveDiscussionCount('metadata-article', invalid)
  assert.equal(calls, 1)
  await receiveDiscussionCount('metadata-article', metadata())
  assert.equal(calls, 1, 'first metadata preserves the fresh complete cache')
  assert.deepEqual(getCommentState('metadata-article'), { count: 42, status: 'ready' }, 'do not substitute widget top-level count or its sum')
  await receiveDiscussionCount('metadata-article', metadata())
  assert.equal(calls, 1, 'repeated periodic metadata must not refetch')
  await receiveDiscussionCount('metadata-article', metadata(2, 4))
  assert.equal(calls, 2, 'a reply-only change also refreshes the total')
})

test('first metadata refreshes a cached total that is lower than the widget already proves', async t => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => json([item('outdated-cache', ++calls === 1 ? 1 : 8)]))
  await refreshCommentCount('outdated-cache')
  await receiveDiscussionCount('outdated-cache', metadata(2, 3))
  assert.equal(calls, 2)
  assert.deepEqual(getCommentState('outdated-cache'), { count: 8, status: 'ready' })
})

test('metadata changes during a pending list coalesce into one follow-up refresh', { timeout: 3000 }, async t => {
  let release!: () => void
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    calls++
    if (calls === 1) await new Promise<void>(resolve => { release = resolve })
    return json([item('metadata-during-fetch', calls === 1 ? 1 : 8)])
  })
  const first = refreshCommentCount('metadata-during-fetch', true)
  await Promise.resolve()
  const update = receiveDiscussionCount('metadata-during-fetch', metadata(1, 1))
  assert.equal(receiveDiscussionCount('metadata-during-fetch', metadata(1, 2)), update)
  assert.equal(receiveDiscussionCount('metadata-during-fetch', metadata(1, 2)), update)
  await Promise.resolve()
  release()
  await Promise.all([first, update])
  assert.equal(calls, 2)
  assert.deepEqual(getCommentState('metadata-during-fetch'), { count: 8, status: 'ready' })
})
