import { createElement, useEffect, useRef } from 'react'
import { commentCountDisplay, useCommentState } from '@/lib/giscus'
import { loadPostViews, rememberPostViews, viewCacheKey } from '@/lib/post-views'

interface Props { postId: string; initialComments?: number; initialViews?: number; detail?: boolean }

export default function PostCounts({ postId, initialComments, initialViews, detail = false }: Props) {
  const { text, hint } = commentCountDisplay(useCommentState(postId), initialComments)
  const counts = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!import.meta.env.PROD || !counts.current) return
    const load = () => {
      void loadPostViews(import.meta.env.SITE, window.location, postId, detail).then(count => {
        if (count !== null && count > (initialViews ?? -1)) rememberPostViews(postId, count)
      })
    }

    if (detail) {
      // Opening a background tab or prerendering a link is not a view until it is shown.
      const onVisible = () => {
        if (document.visibilityState !== 'visible') return
        document.removeEventListener('visibilitychange', onVisible)
        load()
      }
      document.addEventListener('visibilitychange', onVisible)
      onVisible()
      return () => document.removeEventListener('visibilitychange', onVisible)
    }

    const element = counts.current
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer.disconnect()
      load()
    }, { rootMargin: '160px' })
    observer.observe(element)
    const onReturn = (event: PageTransitionEvent) => {
      if (event.persisted) observer.observe(element)
    }
    window.addEventListener('pageshow', onReturn)
    return () => {
      observer.disconnect()
      window.removeEventListener('pageshow', onReturn)
    }
  }, [postId, detail, initialViews])

  return <span className="post-counts" ref={counts}>
    {createElement('post-views', {
      class: 'view-count', 'data-key': viewCacheKey(postId), 'data-initial': initialViews,
      title: '上次获取的浏览量',
    }, initialViews === undefined ? '浏览量' : `${initialViews.toLocaleString('zh-CN')} 次浏览`)}
    <span aria-hidden="true">·</span>
    <span className="comment-count" data-post-id={postId} title={hint}>
      {text}{hint && <span className="sr-only">（{hint}）</span>}
    </span>
  </span>
}
