import type { PostTime } from './post-time'

/** The client receives article summaries only; article bodies remain in static HTML. */
export interface PostSummary extends PostTime {
  id: string
  title: string
  excerpt: string
  category: string
  tags: string[]
  wordCount: number
  commentCount?: number
  viewCount?: number
}
