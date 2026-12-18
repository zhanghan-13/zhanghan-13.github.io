import { loadPostViews } from './post-views.ts'

export async function buildViewSnapshot(site: string, ids: string[]) {
  const siteUrl = new URL(site)
  const counts = new Map<string, number>()
  const pending = ids.values()
  // Share a queue so a slow article doesn't block the others. Bound the wait during outages.
  const deadline = Date.now() + 20_000
  async function readNext() {
    for (const id of pending) {
      if (Date.now() >= deadline) return
      const count = await loadPostViews(site, siteUrl, id, false)
      if (count !== null) counts.set(id, count)
    }
  }
  await Promise.all(Array.from({ length: 4 }, readNext))
  console.info(`View snapshot: ${counts.size}/${ids.length} articles refreshed.`)
  if (counts.size === ids.length) return counts

  // Carry forward only known counts for articles that are still published.
  try {
    const response = await fetch(new URL('/view-counts.json', site), { signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = await response.json()
    if (data?.site !== siteUrl.origin || !data.counts || typeof data.counts !== 'object' || Array.isArray(data.counts)) {
      throw new Error('Invalid view snapshot')
    }
    for (const id of ids) {
      const count = data.counts[id]
      if (!counts.has(id) && Number.isSafeInteger(count) && count >= 0) counts.set(id, count)
    }
  } catch (error) {
    console.warn('No previous view snapshot:', (error as Error).message)
  }
  return counts
}
