import { postUrl } from './post-url.ts'

const endpoint = 'https://events.vercount.one/api/v2/log'
const recorded = new Map<string, Promise<number | null>>()

async function requestViews(url: string, record: boolean): Promise<number | null> {
  try {
    const options: RequestInit = {
      credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(6000),
    }
    const response = record
      ? await fetch(endpoint, {
          ...options, method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url, isNewUv: false }),
        })
      : await fetch(`${endpoint}?url=${encodeURIComponent(url)}`, { ...options, cache: 'no-store' })
    if (!response.ok) return null
    const result = await response.json()
    const count = result?.data?.page_pv
    // A completed increment must include at least this view.
    return result?.status === 'success' && Number.isSafeInteger(count) && count >= (record ? 1 : 0) ? count : null
  } catch {
    return null
  }
}

export function loadPostViews(site: string, page: Pick<Location, 'origin' | 'pathname'>, postId: string, detail: boolean) {
  const target = new URL(postUrl(postId), site)
  if (page.origin !== target.origin) return Promise.resolve(null)
  if (!detail) return requestViews(target.href, false)
  const path = page.pathname.replace(/\/(index\.html)?$/, '') + '/'
  if (path !== target.pathname) return Promise.resolve(null)

  // One write per document, including remounts and failed requests that may have reached the server.
  const previous = recorded.get(target.href)
  if (previous) return previous
  const pending = requestViews(target.href, true)
  recorded.set(target.href, pending)
  return pending
}
