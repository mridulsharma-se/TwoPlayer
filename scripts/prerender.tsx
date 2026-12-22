import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import App from '../play/App'
import { catalog, ids, type Game } from '../play/catalog'
import { collections, gamePath, guides } from '../play/discover'

const origin = 'https://twoplayer.online'
const home = origin + '/'
const website = { '@type': 'WebSite', '@id': home + '#website', name: 'TwoPlayers', url: home }
const shareImage = origin + '/share.jpg'
const shareAlt = 'TwoPlayers pixel buddies with chess pieces, a tic-tac-toe board and a sketchpad'

function Head({ game, url }: { game?: Game; url: string }) {
  const title = game
    ? 'Play ' + catalog[game].name + ' Online for Free | TwoPlayers'
    : 'TwoPlayers | Free Online Games for Two Players'
  const description = game
    ? guides[game].intro
    : 'Play ' +
      ids.length +
      ' free two-player games online with friends or strangers. Try Chess, Tic-Tac-Toe or Draw and Guess with live chat. No signup or download.'
  const page = {
    url,
    name: title,
    description,
    inLanguage: 'en',
    isPartOf: { '@id': website['@id'] },
  }
  const data = game
    ? {
        '@type': 'WebPage',
        ...page,
        breadcrumb: {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'All games', item: home },
            { '@type': 'ListItem', position: 2, name: catalog[game].name, item: url },
          ],
        },
        mainEntity: {
          '@type': 'VideoGame',
          name: catalog[game].name,
          url,
          description,
          image: origin + '/games/' + game + '.webp',
          gamePlatform: 'Web browser',
          playMode: 'https://schema.org/MultiPlayer',
          numberOfPlayers: { '@type': 'QuantitativeValue', value: 2 },
          isAccessibleForFree: true,
        },
      }
    : {
        '@type': 'CollectionPage',
        ...page,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: ids.length,
          itemListElement: collections
            .flatMap((group) => group.games)
            .map((g, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: catalog[g].name,
              url: origin + gamePath(g),
            })),
        },
      }
  const linkedData = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [website, data],
  }).replace(/</g, '\\u003c')
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta name="robots" content="max-image-preview:large" />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="TwoPlayers" />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={shareImage} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={shareAlt} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={shareImage} />
      <meta name="twitter:image:alt" content={shareAlt} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: linkedData }} />
    </>
  )
}

// Use the client build's template so every page loads the same hashed JS and CSS.
const template = readFileSync('dist/index.html', 'utf8')
const titleTag = '<title>TwoPlayers</title>'
const appTag = '<div id="root"></div>'
if (!template.includes(titleTag) || !template.includes(appTag))
  throw new Error('Missing HTML template tags')
const urls = new Set<string>()
const redirects: string[] = []
for (const game of [undefined, ...ids]) {
  const path = game ? gamePath(game) : '/'
  const url = origin + path
  if (urls.has(url) || (game && !/^\/games\/[a-z0-9-]+\/$/.test(path)))
    throw new Error('Invalid game URL ' + url)
  urls.add(url)
  // Workers otherwise responds with a temporary 307 for these aliases.
  redirects.push(path + 'index.html ' + path + ' 301')
  if (game) redirects.push(path.slice(0, -1) + ' ' + path + ' 301')
  const head = renderToStaticMarkup(<Head game={game} url={url} />)
  const html = renderToString(<App game={game} />)
  const document = template
    .replace(titleTag, () => head)
    .replace(appTag, () => '<div id="root">' + html + '</div>')
  const folder = join('dist', path)
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'index.html'), document)
}

writeFileSync('dist/_redirects', redirects.join('\n') + '\n')
const entries = Array.from(urls, (url) => '  <url><loc>' + url + '</loc></url>')
writeFileSync(
  'dist/sitemap.xml',
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n'),
)
writeFileSync('dist/robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: ' + origin + '/sitemap.xml\n')
console.log('Rendered ' + urls.size + ' public pages and sitemap for ' + origin)
