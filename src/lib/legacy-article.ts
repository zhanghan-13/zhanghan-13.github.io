import { load } from 'cheerio'

interface ArticleHeading {
  id: string
  text: string
  level: number
}

/** Restore paragraph indents and readable fragments without rewriting the archive. */
export function renderLegacyArticle(html: string, headings: readonly ArticleHeading[]) {
  const $ = load(html, null, false)
  const ids = new Set($('[id]').toArray().map(node => $(node).attr('id')!))
  const replacements = new Map<string, string>()

  // The old editor prefixed indented paragraphs with a zero-width or nonbreaking
  // space followed by spaces or tabs, which collapse in normal HTML layout.
  $('p').each((_, paragraph) => {
    const first = paragraph.firstChild
    if (first?.type !== 'text') return
    const indent = /^[\u200b\u00a0][ \t]+/
    if (!indent.test(first.data) || !$(paragraph).text().replace(indent, '').trim()) return
    first.data = first.data.replace(indent, '')
    $(paragraph).addClass('legacy-indent')
  })

  $('h1[id],h2[id],h3[id],h4[id],h5[id],h6[id]').each((_, node) => {
    const heading = $(node)
    const oldId = heading.attr('id')!
    let decoded: string
    try { decoded = decodeURIComponent(oldId) } catch { return }
    if (!decoded || decoded === oldId || /\s/.test(decoded)) return

    let id = decoded
    let suffix = 2
    // Keep every existing target, including non-heading IDs and old aliases.
    while (ids.has(id)) id = `${decoded}-${suffix++}`
    ids.add(id)
    replacements.set(oldId, id)
    heading.attr('id', id)
    heading.prepend($('<span></span>').attr({
      id: oldId,
      class: 'article-anchor-alias',
      'data-heading-alias': id,
      'aria-hidden': 'true',
    }))
  })

  return {
    html: $.html(),
    headings: headings.map(heading => ({ ...heading, id: replacements.get(heading.id) ?? heading.id })),
  }
}
