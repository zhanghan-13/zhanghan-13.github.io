import rss from '@astrojs/rss'
import { getPostSummaries, postUrl } from '@/lib/posts'
export async function GET() {
  return rss({
    title: 'ZhangHan', description: 'ZhangHan 的个人博客', site: 'https://www.bugdesigner.cn',
    items: (await getPostSummaries()).map(post => ({
      title: post.title,
      // RSS requires a full timestamp. Keep legacy feed dates stable for existing subscribers.
      pubDate: new Date(post.publishedAt ?? `${post.date}T00:00:00+08:00`),
      description: post.excerpt, link: postUrl(post.id),
    })),
    customData: '<language>zh-cn</language>',
  })
}
