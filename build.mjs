import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const options = { bundle: true, minify: true, write: false, target: 'es2020', legalComments: 'inline' }
const bundle = async (entry, opts = {}) =>
  (await build({ ...options, entryPoints: [entry], ...opts })).outputFiles[0].text
const worker = await bundle('src/worker.js')
const script = await bundle('src/main.js', {
  define: { __WORKER_SOURCE__: JSON.stringify(worker) },
  format: 'esm',
})
const css = await bundle('src/style.css', { loader: { '.woff2': 'dataurl' } })
const logo = (await readFile('src/logo.svg')).toString('base64')
const licenses = await Promise.all(
  ['three', 'lucide', '@fontsource-variable/inter', '@fontsource-variable/manrope'].map(
    async (name) => name + '\n' + (await readFile('node_modules/' + name + '/LICENSE', 'utf8')),
  ),
)
licenses.push('fflate\n' + (await readFile('src/fflate-LICENSE.txt', 'utf8')))
const html = (await readFile('index.html', 'utf8'))
  .replace(
    '</head>',
    () => '<script type="text/plain" id="licenses">' + licenses.join('\n') + '</script></head>',
  )
  .replaceAll('src/logo.svg', 'data:image/svg+xml;base64,' + logo)
  .replace('<link rel="stylesheet" href="src/style.css" />', () => '<style>' + css + '</style>')
  .replace(
    '<script type="module" src="src/main.js"></script>',
    () => '<script type="module">' + script.replaceAll('</script', '<\\/script') + '</script>',
  )
await mkdir('dist', { recursive: true })
await writeFile('dist/index.html', html)
