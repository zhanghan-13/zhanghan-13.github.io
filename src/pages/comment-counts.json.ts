import { giscusConfig } from '@/lib/giscus'
import { getPostSummaries } from '@/lib/posts'

export async function GET() {
  const posts = await getPostSummaries()
  return Response.json({
    repo: giscusConfig.repo,
    categoryId: giscusConfig.categoryId,
    counts: Object.fromEntries(posts.map(post => [post.id, post.commentCount])),
  })
}
