import { build } from 'esbuild'
import { copyFile, cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import thumbnails from '../src/thumbs.js'
import { catalog } from './catalog.mjs'
import { buildings } from '../src/buildings.js'
await mkdir('dist/assets', { recursive: true })
await cp('web/art', 'dist/assets/art', { recursive: true })
for (const path of ['logo.svg', 'site.css', 'editor.css'])
  await copyFile('web/' + path, 'dist/assets/' + path)
for (const locale of ['latin', 'cyrillic'])
  await copyFile(
    'node_modules/@fontsource-variable/inter/files/inter-' + locale + '-wght-normal.woff2',
    'dist/assets/inter-' + locale + '.woff2',
  )
await copyFile('web/site.html', 'dist/site.html')
await copyFile('web/editor.js', 'dist/assets/editor.js')
await copyFile('web/api.js', 'dist/assets/api.js')
await writeFile('dist/assets/styles.png', Buffer.from(thumbnails.split(',')[1], 'base64'))
const options = {
  bundle: true,
  minify: true,
  target: 'es2022',
  format: 'esm',
  outdir: 'dist/assets',
  legalComments: 'inline',
}
const worker = await build({ entryPoints: ['src/worker.js'], bundle: true, write: false, minify: true })
const cards = Object.fromEntries(
  Object.keys(buildings).map((id) => [id, ['/assets/art/' + id + '.webp']]),
)
await catalog()
const info = JSON.parse(await readFile('dist/catalog.json', 'utf8'))
for (const {
  id,
  dims: [w, d, h],
  count,
} of info)
  if (cards[id]) cards[id].push(w, h, d, count)
await build({
  ...options,
  entryPoints: { site: 'web/site.js', studio: 'src/main.js', 'studio-skin': 'src/style.css' },
  loader: { '.woff2': 'file' },
  publicPath: '/assets/',
  define: { __WORKER_SOURCE__: JSON.stringify(worker.outputFiles[0].text) },
  plugins: [
    {
      name: 'web-images',
      setup(b) {
        b.onLoad({ filter: /\/src\/thumbs\.js$/ }, () => ({
          contents: 'export default "/assets/styles.png"',
        }))
        b.onLoad({ filter: /\/src\/building-cards\.js$/ }, () => ({
          contents: 'export default ' + JSON.stringify(cards),
        }))
      },
    },
  ],
})
const html = (await readFile('index.html', 'utf8'))
  .replace('src/logo.svg', '/assets/logo.svg')
  .replace(
    'src/style.css" />',
    '/assets/studio-skin.css" /><link rel="stylesheet" href="/assets/editor.css" />',
  )
  .replace('src/main.js', '/assets/editor.js')
  .replace(
    '<button id="menuToggle"',
    '<a id="atlasHome" href="/projects" title="Мои проекты"><img src="/assets/logo.svg" alt="Мои проекты"></a><button id="menuToggle"',
  )
  .replace(
    '<button class="primary" id="export"',
    '<button id="accountSave" class="glass">Сохранить</button><button class="primary" id="export"',
  )
  .replace(
    '<div id="autosave"></div>',
    '<div id="accountTitle"></div><div id="autosave"></div><button id="menuSave">Сохранить в аккаунте</button>',
  )
if (!html.includes('id="atlasHome"')) throw Error('Missing menu')
await writeFile('dist/editor.html', html)
for (const path of [
  'site.html',
  'editor.html',
  ...(await readdir('dist/assets')).map((f) => 'assets/' + f),
]) {
  if (/\.(html|js|css|svg)$/.test(path))
    await writeFile('dist/' + path + '.gz', gzipSync(await readFile('dist/' + path), { level: 9 }))
}
