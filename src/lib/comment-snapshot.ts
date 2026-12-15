import { discussionTerm, fetchAllCounts, giscusConfig } from './giscus.ts'

// This module is imported only by the static build. Never send credentials to
// the published site or put them in the props hydrated by React.
export async function buildCommentSnapshot(site: string, token?: string) {
  try {
    const counts = await fetchAllCounts(token ? (input, init) => {
      const headers = new Headers(init?.headers)
      headers.set('Authorization', `Bearer ${token}`)
      return fetch(input, { ...init, headers, redirect: 'error' })
    } : undefined)
    console.info(`Comment snapshot: ${counts.size} discussions (${token ? 'authenticated' : 'public'}).`)
    return (id: string) => counts.get(discussionTerm(id)) ?? 0
  } catch (error) {
    console.warn('Comment snapshot refresh failed:', (error as Error).message)
  }

  // If GitHub is unavailable, carry forward only counts for previously
  // published articles. A new post missing from the old snapshot is unknown.
  try {
    const response = await fetch(new URL('/comment-counts.json', site), { signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = await response.json()
    if (data?.repo !== giscusConfig.repo || data?.categoryId !== giscusConfig.categoryId ||
        !data.counts || typeof data.counts !== 'object' || Array.isArray(data.counts)) {
      throw new Error('Invalid comment snapshot')
    }
    const previous = new Map<string, number>()
    for (const [id, count] of Object.entries(data.counts)) {
      if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) throw new Error('Invalid comment count')
      previous.set(id, count)
    }
    console.info(`Reusing published comment counts for ${previous.size} articles.`)
    return (id: string) => previous.get(id)
  } catch (error) {
    console.warn('No previous comment snapshot:', (error as Error).message)
    return null
  }
}
