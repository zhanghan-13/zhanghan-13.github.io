/** Verify the static output without network requests or access to the recovery archive. */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { load } from 'cheerio'
import { parse as parseYaml } from 'yaml'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(process.argv[2] || join(root, 'dist'))
const site = 'https://www.bugdesigner.cn'
const errors = []
const assert = (condition, message) => { if (!condition) errors.push(message) }
if (!existsSync(dist)) throw new Error('No dist directory. Run astro build before verifying the output.')

function walk(directory, extension) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? walk(path, extension) : entry.isFile() && path.endsWith(extension) ? [path] : []
  })
}
function outputPath(pathname) {
  let decoded
  try { decoded = decodeURIComponent(pathname) } catch { return undefined }
  const target = resolve(dist, '.' + decoded)
  if (target !== dist && !target.startsWith(dist + sep)) return undefined
  if (existsSync(target) && statSync(target).isFile()) return target
  const index = join(target, 'index.html')
  if (existsSync(index)) return index
  return undefined
}
function pageUrl(path) {
  let pathname = '/' + relative(dist, path).split(sep).join('/')
  if (pathname.endsWith('/index.html')) pathname = pathname.slice(0, -10)
  return new URL(pathname, site)
}
function parseUrl(value, base, context) {
  try { return new URL(value, base) } catch {
    errors.push(`${context}: invalid URL ${JSON.stringify(value)}`)
    return undefined
  }
}
function isLocalhost(url) { return /^(?:localhost|.*\.localhost|127(?:\.\d+){3}|0\.0\.0\.0|\[::1\])$/i.test(url.hostname) }
function postPath(id) { return `/posts/${encodeURIComponent(id)}/` }

const posts = walk(join(root, 'src/content/posts'), '.md').map(path => {
  const source = readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
  const match = source.match(/^---\r?\n([^]*?)\r?\n---(?:\r?\n|$)([^]*)$/)
  if (!match) throw new Error(`Missing frontmatter: ${relative(root, path)}`)
  const data = parseYaml(match[1])
  if (!data || typeof data.id !== 'string') throw new Error(`Missing stable article ID: ${relative(root, path)}`)
  return { data, body: match[2], path }
})
const published = posts.filter(post => !post.data.draft)
const drafts = posts.filter(post => post.data.draft)
assert(new Set(posts.map(post => post.data.id)).size === posts.length, 'Source articles contain duplicate IDs')
const documents = new Map()
const htmlPaths = walk(dist, '.html')
if (process.env.BLOG_COMMENTS_TOKEN) {
  for (const path of walk(dist, '')) {
    if (readFileSync(path).includes(process.env.BLOG_COMMENTS_TOKEN)) {
      throw new Error('A build-only credential was found in the Pages artifact')
    }
  }
}
for (const path of htmlPaths) documents.set(path, load(readFileSync(path, 'utf8')))
const snapshot = JSON.parse(readFileSync(join(dist, 'comment-counts.json'), 'utf8')).counts
const viewSnapshot = JSON.parse(readFileSync(join(dist, 'view-counts.json'), 'utf8'))
assert(viewSnapshot.site === site, 'Unexpected site in view snapshot')
const publishedIds = new Set(published.map(post => post.data.id))
if (process.env.GITHUB_EVENT_NAME === 'schedule') {
  const missing = [...publishedIds].filter(id => !Object.hasOwn(viewSnapshot.counts, id))
  assert(!missing.length, 'Hourly refresh is missing view counts for ' + missing.join(', '))
}
for (const [id, count] of Object.entries(viewSnapshot.counts)) {
  assert(publishedIds.has(id) && Number.isSafeInteger(count) && count >= 0, 'Invalid published view count for ' + id)
}
for (const [id, count] of Object.entries(snapshot)) {
  assert(publishedIds.has(id) && Number.isSafeInteger(count) && count >= 0, 'Invalid published comment count for ' + id)
}
let internalLinks = 0
let localImages = 0
let legacyImages = 0
let legacyCodeBlocks = 0

for (const [path, $] of documents) {
  const url = pageUrl(path)
  const label = url.pathname
  assert($('.writing-summary').length === (label === '/writing/' ? 1 : 0), `${label}: misplaced or missing writing summary`)
  $('.comment-count').each((_, element) => {
    const node = $(element)
    const id = node.attr('data-post-id')
    const views = node.siblings('.view-count')
    const expectedViews = Object.hasOwn(viewSnapshot.counts, id) ? `${viewSnapshot.counts[id].toLocaleString('zh-CN')} 次浏览` : '浏览量'
    assert(views.text().trim() === expectedViews && views.next().text() === '·', `${label}: incorrect static view count or separator for ${id}`)
    const expected = Object.hasOwn(snapshot, id) ? `${snapshot[id]} 条评论` : '评论'
    assert(node.clone().children().remove().end().text().trim() === expected, `${label}: incorrect static comment count for ${id}`)
  })
  const canonical = $('link[rel="canonical"]')
  assert(canonical.length === 1, `${label}: expected one canonical link`)
  assert(canonical.attr('href') === url.href, `${label}: canonical must be ${url.href}, received ${canonical.attr('href')}`)
  assert($('html').attr('lang') === 'zh-CN', `${label}: missing Chinese page language`)

  // Source tutorials may legitimately contain localhost examples in <pre>.
  // Only actual navigational/resource URLs and executable scripts are checked.
  $('[href], [src], [action], meta[content]').each((_, element) => {
    const node = $(element)
    for (const attribute of ['href', 'src', 'action', 'content']) {
      const value = node.attr(attribute)
      if (!value || !/^(?:https?:)?\/\//i.test(value)) continue
      const reference = parseUrl(value, url, label)
      if (reference) assert(!isLocalhost(reference), `${label}: localhost URL in ${element.tagName}[${attribute}]`)
    }
  })
  $('script').each((_, element) => {
    assert(!/(?:https?:)?\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::|\/|["'])/i.test($(element).html() || ''), `${label}: development server URL in script`)
  })
  const html = readFileSync(path, 'utf8')
  assert(!/[CD]:[\\/](?:projects[\\/](?:bugdesigner-recovery|bugdesigner-halo-preview|personal-site-research)|Users[\\/]AlbertZhang[\\/](?:AppData|\.codex))/i.test(html), `${label}: local recovery/workspace path was published`)

  $('a[href]').each((_, element) => {
    const value = $(element).attr('href') || ''
    const target = parseUrl(value, url, label)
    if (!target || target.origin !== site) return
    internalLinks++
    const destination = outputPath(target.pathname)
    assert(Boolean(destination), `${label}: missing internal link destination ${target.pathname}`)
    if (!destination || !target.hash || !destination.endsWith('.html')) return
    let fragment
    try { fragment = decodeURIComponent(target.hash.slice(1)) } catch {
      errors.push(`${label}: invalid fragment ${target.hash}`)
      return
    }
    if (fragment.startsWith(':~:text=')) return
    const document = documents.get(destination)
    if (!document) return
    const found = document('[id], a[name]').toArray().some(node => document(node).attr('id') === fragment || document(node).attr('name') === fragment)
    assert(found, `${label}: missing anchor ${target.pathname}${target.hash}`)
  })
  $('img[src]').each((_, element) => {
    const node = $(element)
    const target = parseUrl(node.attr('src'), url, label)
    if (!target) return
    const inArticle = node.parents('.article-body').length > 0
    if (inArticle) assert(target.origin === site, `${label}: article image is not local: ${node.attr('src')}`)
    if (target.origin !== site) return
    localImages++
    assert(Boolean(outputPath(target.pathname)), `${label}: missing image ${target.pathname}`)
    assert(node.attr('alt') !== undefined, `${label}: image missing alt attribute`)
  })
  $('script[src], link[rel="stylesheet"][href]').each((_, element) => {
    const value = $(element).attr('src') || $(element).attr('href')
    const target = parseUrl(value, url, label)
    if (target?.origin === site) assert(Boolean(outputPath(target.pathname)), `${label}: missing script or stylesheet ${target.pathname}`)
  })
}

for (const { data, body } of published) {
  const pathname = postPath(data.id)
  const path = outputPath(pathname)
  assert(Boolean(path), `${pathname}: published article has no output HTML`)
  if (!path) continue
  const $ = documents.get(path)
  assert(Boolean($), `${pathname}: article output could not be parsed`)
  if (!$) continue
  const publishedAt = data.publishedAt ?? data.date
  const times = $('.article-heading .post-dates time')
  const expected = [publishedAt, data.updatedAt].filter(Boolean)
  assert(times.length === expected.length, `${pathname}: unexpected number of publication or update times`)
  expected.forEach((value, index) => {
    const time = times.eq(index)
    const display = value.slice(0, 16).replaceAll('-', '.').replace('T', ' ')
    const label = index === 0 ? '发布于' : '更新于'
    assert(time.attr('datetime') === value && time.parent().text().trim() === `${label} ${display}`, `${pathname}: incorrect ${label} timestamp`)
  })
  const structured = JSON.parse($('script[type="application/ld+json"]').first().text())
  assert(structured.datePublished === publishedAt && structured.dateModified === data.updatedAt, `${pathname}: inconsistent JSON-LD dates`)
  assert($('meta[property="article:published_time"]').attr('content') === publishedAt, `${pathname}: inconsistent published_time`)
  assert($('meta[property="article:modified_time"]').attr('content') === data.updatedAt, `${pathname}: inconsistent modified_time`)
  const article = $('.article-body')
  assert(article.length === 1, `${pathname}: expected one .article-body container`)
  const articleHeadings = article.find('h1,h2,h3,h4,h5,h6').toArray()
  const headingAliases = article.find('.article-anchor-alias').toArray()
  const headingAnchorIds = [...articleHeadings, ...headingAliases].map(node => $(node).attr('id')).filter(id => id !== undefined)
  assert(new Set(headingAnchorIds).size === headingAnchorIds.length, `${pathname}: duplicate heading or legacy alias IDs`)
  for (const alias of headingAliases) {
    const node = $(alias)
    const parent = node.parent()
    const target = node.attr('data-heading-alias')
    assert(node.is('span') && Boolean(node.attr('id')), `${pathname}: legacy heading alias must be a span with an ID`)
    assert(parent.is('h1,h2,h3,h4,h5,h6') && parent.attr('id') === target && Boolean(target), `${pathname}: legacy alias ${node.attr('id')} points to the wrong heading`)
    assert(parent.contents().get(0) === alias, `${pathname}: legacy alias ${node.attr('id')} must be the heading's first child`)
    assert(node.attr('aria-hidden') === 'true' && node.text() === '', `${pathname}: legacy alias ${node.attr('id')} must have no visible or accessible text`)
  }
  for (const heading of data.headings || []) {
    assert(typeof heading.id === 'string' && heading.id.length > 0, `${pathname}: heading has no stable ID`)
    if (typeof heading.id !== 'string' || !heading.id.length) continue
    let canonicalId = heading.id
    if (data.legacySlug) {
      try { canonicalId = decodeURIComponent(heading.id) } catch { /* Keep literal malformed percent IDs unchanged. */ }
    }
    const canonicalHeadings = articleHeadings.filter(node => $(node).attr('id') === canonicalId)
    assert(canonicalHeadings.length === 1, `${pathname}: expected one canonical heading ${canonicalId} for source ${heading.id}`)
    if (canonicalId === heading.id) continue
    const aliases = headingAliases.filter(node => $(node).attr('id') === heading.id)
    assert(aliases.length === 1, `${pathname}: missing or duplicate legacy alias ${heading.id}`)
    if (aliases.length === 1) {
      const alias = $(aliases[0])
      assert(alias.attr('data-heading-alias') === canonicalId && alias.parent().attr('id') === canonicalId, `${pathname}: legacy alias ${heading.id} must point to its single-decoded heading ${canonicalId}`)
    }
    assert(!articleHeadings.some(node => $(node).attr('id') === heading.id), `${pathname}: encoded legacy ID ${heading.id} remains on a heading`)
    $('.toc-link').each((_, link) => {
      const node = $(link)
      assert(node.attr('data-heading') !== heading.id, `${pathname}: table of contents still targets legacy heading ${heading.id}`)
      const href = node.attr('href') || ''
      if (!href.startsWith('#')) return
      let target
      try { target = decodeURIComponent(href.slice(1)) } catch { return }
      assert(target !== heading.id, `${pathname}: table of contents still links to encoded legacy ID ${heading.id}`)
    })
  }
  if (!data.legacySlug) continue
  const source = load(body)
  const originalCode = source('pre').toArray().map(node => source(node).text())
  const generatedCode = article.find('pre').toArray().map(node => $(node).text())
  assert(originalCode.length === generatedCode.length, `${pathname}: code block count changed (${originalCode.length} → ${generatedCode.length})`)
  originalCode.forEach((text, index) => assert(text === generatedCode[index], `${pathname}: code block ${index + 1} text changed during build`))
  const originalImages = source('img').toArray().map(node => source(node).attr('src'))
  const generatedImages = article.find('img').toArray().map(node => $(node).attr('src'))
  assert(JSON.stringify(originalImages) === JSON.stringify(generatedImages), `${pathname}: legacy image references changed during build`)
  article.find('img').each((index, image) => {
    const description = $(image).attr('alt')?.trim()
    assert(description && !/^(?:image-\d+|[a-f\d]{32})$/i.test(description),
      `${pathname}: expected descriptive text for legacy illustration ${index + 1}`)
  })
  legacyImages += originalImages.length
  legacyCodeBlocks += originalCode.length
}
for (const { data } of drafts) assert(!outputPath(postPath(data.id)), `${postPath(data.id)}: draft article was published`)

const rssPath = outputPath('/rss.xml')
assert(Boolean(rssPath), 'Missing /rss.xml')
if (rssPath) {
  const rss = load(readFileSync(rssPath, 'utf8'), { xmlMode: true })
  const links = new Map(rss('item').toArray().map(item => [rss(item).find('link').text().trim(), rss(item).find('pubDate').text()]))
  for (const { data } of published) {
    const link = site + postPath(data.id)
    assert(links.has(link), `RSS missing article ${data.id}`)
    if (data.publishedAt) assert(Date.parse(links.get(link)) === Date.parse(data.publishedAt), `RSS incorrect publication time for ${data.id}`)
  }
  for (const { data } of drafts) assert(!links.has(site + postPath(data.id)), `RSS contains draft ${data.id}`)
}

const sitemapRoot = outputPath('/sitemap-index.xml') || outputPath('/sitemap.xml')
assert(Boolean(sitemapRoot), 'Missing sitemap')
const sitemapPages = new Set()
const readSitemaps = new Set()
function readSitemap(path) {
  if (readSitemaps.has(path)) return
  readSitemaps.add(path)
  const xml = load(readFileSync(path, 'utf8'), { xmlMode: true })
  xml('loc').each((_, node) => {
    const value = xml(node).text().trim()
    const target = parseUrl(value, site, relative(dist, path))
    if (!target) return
    assert(target.origin === site, `Sitemap contains foreign URL ${value}`)
    const destination = outputPath(target.pathname)
    assert(Boolean(destination), `Sitemap target does not exist: ${value}`)
    if (!destination) return
    if (xml(node).parent().is('sitemap')) readSitemap(destination)
    else sitemapPages.add(target.href)
  })
}
if (sitemapRoot) readSitemap(sitemapRoot)
for (const { data } of published) assert(sitemapPages.has(site + postPath(data.id)), `Sitemap missing article ${data.id}`)
for (const { data } of drafts) assert(!sitemapPages.has(site + postPath(data.id)), `Sitemap contains draft ${data.id}`)

const summary = { htmlPages: htmlPaths.length, publishedPosts: published.length, unpublishedDrafts: drafts.length, internalLinks, localImageReferences: localImages, legacyImages, legacyCodeBlocks, sitemapPages: sitemapPages.size }
if (errors.length) {
  console.error('Static build verification failed:')
  for (const error of [...new Set(errors)]) console.error(`- ${error}`)
  console.error(JSON.stringify(summary))
  process.exitCode = 1
} else console.log('Static build verification passed: ' + JSON.stringify(summary))
