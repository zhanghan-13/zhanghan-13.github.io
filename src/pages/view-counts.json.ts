import { getPostSummaries } from '@/lib/posts'

export async function GET() {
  const posts = await getPostSummaries()
  return Response.json({
    site: new URL(import.meta.env.SITE).origin,
    counts: Object.fromEntries(posts.map(post => [post.id, post.viewCount])),
  })
}
