import { getCollection } from 'astro:content'
import { buildCommentSnapshot } from './comment-snapshot'
import type { PostSummary } from './types'
import { countWords, getPostBodyHtml } from './post-metrics'

export { countWords, getPostBodyHtml } from './post-metrics'

// Share one complete snapshot across static pages. A failed request is not an empty list.
const buildCounts = import.meta.env.PROD
  ? buildCommentSnapshot(import.meta.env.SITE, process.env.BLOG_COMMENTS_TOKEN)
  : null

export async function getPosts() {
  return (await getCollection('posts', ({ data }) => !data.draft))
    .sort((a, b) => (b.data.publishedAt ?? b.data.date).localeCompare(a.data.publishedAt ?? a.data.date) || a.id.localeCompare(b.id))
}

export async function getPostSummaries(): Promise<PostSummary[]> {
  const counts = await buildCounts
  return (await getPosts()).map(post => ({
    id: post.id,
    title: post.data.title,
    date: post.data.date,
    publishedAt: post.data.publishedAt,
    updatedAt: post.data.updatedAt,
    excerpt: post.data.excerpt,
    category: post.data.category,
    tags: post.data.tags,
    wordCount: countWords(getPostBodyHtml(post)),
    commentCount: counts?.(post.id),
  }))
}

export { postUrl } from './post-url'
