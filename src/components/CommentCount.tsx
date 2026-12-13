import { commentCountDisplay, useCommentState } from '@/lib/giscus'

export function CommentCount({ postId, initialCount }: { postId: string; initialCount?: number }) {
  const { text, hint } = commentCountDisplay(useCommentState(postId), initialCount)

  return <span className="comment-count" data-post-id={postId} title={hint}>
    {text}{hint && <span className="sr-only">（{hint}）</span>}
  </span>
}

export default CommentCount
