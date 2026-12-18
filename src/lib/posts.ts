import { getCollection } from 'astro:content'
import { buildCommentSnapshot } from './comment-snapshot'
import { buildViewSnapshot } from './view-snapshot'
import type { PostSummary } from './types'
import { countWords, getPostBodyHtml } from './post-metrics'

export { countWords, getPostBodyHtml } from './post-metrics'

// All static routes share the same numbers, including the two JSON snapshots.
let summaries: Promise<PostSummary[]> | undefined

export async function getPosts() {
  return (await getCollection('posts', ({ data }) => !data.draft))
    .sort((a, b) => (b.data.publishedAt ?? b.data.date).localeCompare(a.data.publishedAt ?? a.data.date) || a.id.localeCompare(b.id))
}

export function getPostSummaries() {
  if (!import.meta.env.PROD) return summarizePosts()
  return summaries ??= summarizePosts()
}

async function summarizePosts(): Promise<PostSummary[]> {
  const posts = await getPosts()
  const [comments, views] = import.meta.env.PROD ? await Promise.all([
    buildCommentSnapshot(import.meta.env.SITE, process.env.BLOG_COMMENTS_TOKEN),
    buildViewSnapshot(import.meta.env.SITE, posts.map(post => post.id)),
  ]) : []
  return posts.map(post => ({
    id: post.id,
    title: post.data.title,
    date: post.data.date,
    publishedAt: post.data.publishedAt,
    updatedAt: post.data.updatedAt,
    excerpt: post.data.excerpt,
    category: post.data.category,
    tags: post.data.tags,
    wordCount: countWords(getPostBodyHtml(post)),
    commentCount: comments?.(post.id),
    viewCount: views?.get(post.id),
  }))
}

export { postUrl } from './post-url'
