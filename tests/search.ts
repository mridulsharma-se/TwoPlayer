import assert from 'node:assert/strict'
import { catalog, ids } from '../play/catalog.ts'
import { gamePath, guides } from '../play/discover.ts'

const canonical = 'https://twoplayer.online'

// Exercise actual public responses, with no JS or connection to the matchmaking lobby.
export async function checkSearchPages(origin: string) {
  async function get(path: string, type: RegExp) {
    const res = await fetch(origin + path, { redirect: 'manual' })
    assert.equal(res.status, 200, path)
    assert.match(res.headers.get('content-type') ?? '', type, path)
    assert.doesNotMatch(res.headers.get('x-robots-tag') ?? '', /noindex/i)
    return res
  }
  const robots = await (await get('/robots.txt', /^text\/plain/)).text()
  assert(robots.includes('Sitemap: ' + canonical + '/sitemap.xml'))
  const sitemap = await (await get('/sitemap.xml', /^(application|text)\/xml/)).text()
  const listed = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1])
  const routes = ['/', ...ids.map(gamePath)]
  assert.deepEqual(listed.sort(), routes.map((path) => canonical + path).sort())
  const titles = new Set<string>()
  const descriptions = new Set<string>()
  for (const game of [undefined, ...ids]) {
    const path = game ? gamePath(game) : '/'
    const url = canonical + path
    const html = await (await get(path, /^text\/html/)).text()
    assert.equal(html.match(/<h1\b/g)?.length, 1)
    assert.equal(html.match(/rel="canonical"/g)?.length, 1)
    assert(html.includes('rel="canonical" href="' + url + '"'))
    assert(html.includes('property="og:url" content="' + url + '"'))
    assert(html.includes('property="og:image" content="' + canonical + '/share.jpg"'))
    assert.doesNotMatch(html, /#invite=|noindex/i)
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1]
    const description = html.match(/name="description" content="([^"]+)"/)?.[1]
    assert(title && description)
    titles.add(title)
    descriptions.add(description)
    const json = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1]
    assert(json)
    const [site, page] = JSON.parse(json)['@graph']
    assert.equal(site.url, canonical + '/')
    assert.equal(page.url, url)
    const links = Array.from(html.matchAll(/<a href="([^"]+)"/g), (m) => m[1])
    assert(links.every((link) => routes.includes(link) && link !== path))
    if (game) {
      assert(title.includes(catalog[game].name))
      assert(html.includes(catalog[game].rules))
      assert(html.includes(guides[game].tipTitle))
      assert(links.includes('/') && links.length > 1)
      assert.equal(page.mainEntity.name, catalog[game].name)
      assert.equal(page.breadcrumb.itemListElement[1].item, url)
      const image = await get('/games/' + game + '.webp', /^image\/webp/)
      await image.arrayBuffer()
    } else {
      assert.deepEqual(links.sort(), ids.map(gamePath).sort())
      assert.equal(page.mainEntity.itemListElement.length, ids.length)
    }
  }
  assert.equal(titles.size, routes.length)
  assert.equal(descriptions.size, routes.length)
  const poster = await get('/share.jpg', /^image\/jpeg/)
  assert((await poster.arrayBuffer()).byteLength > 0)
  for (const [alias, target] of [
    ['/index.html', '/'],
    ['/games/chess?ref=test', '/games/chess/?ref=test'],
    ['/games/chess/index.html', '/games/chess/'],
  ]) {
    const redirect = await fetch(origin + alias, { redirect: 'manual' })
    assert([301, 308].includes(redirect.status), 'Missing permanent redirect for ' + alias)
    assert.equal(new URL(redirect.headers.get('location')!, origin).href, origin + target)
  }
  assert.equal((await fetch(origin + '/games/unknown/')).status, 404)
  assert.equal((await fetch(origin + '/health')).headers.get('x-robots-tag'), 'noindex')
}
