import { useEffect, useRef, useState } from 'react'
import { commentCountDisplay, useCommentState } from '@/lib/giscus'
import { loadPostViews } from '@/lib/post-views'

interface Props { postId: string; initialComments?: number; initialViews?: number; detail?: boolean }

export default function PostCounts({ postId, initialComments, initialViews, detail = false }: Props) {
  const { text, hint } = commentCountDisplay(useCommentState(postId), initialComments)
  const [liveViews, setLiveViews] = useState<number | null>(null)
  const views = liveViews ?? initialViews
  const viewHint = views === undefined ? '暂无浏览量数据' : liveViews === null ? '上次发布时的浏览量' : undefined
  const counts = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!import.meta.env.PROD || !counts.current) return
    let active = true
    const load = () => {
      void loadPostViews(import.meta.env.SITE, window.location, postId, detail).then(count => {
        if (active && count !== null) setLiveViews(count)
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
      return () => {
        active = false
        document.removeEventListener('visibilitychange', onVisible)
      }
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
      active = false
      observer.disconnect()
      window.removeEventListener('pageshow', onReturn)
    }
  }, [postId, detail])

  return <span className="post-counts" ref={counts}>
    <span className="view-count" title={viewHint}>
      {views === undefined ? '浏览量' : <><span>{views.toLocaleString('zh-CN')}</span> 次浏览</>}
    </span>
    <span aria-hidden="true">·</span>
    <span className="comment-count" data-post-id={postId} title={hint}>
      {text}{hint && <span className="sr-only">（{hint}）</span>}
    </span>
  </span>
}
