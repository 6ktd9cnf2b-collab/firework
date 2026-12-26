import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'

const template = await readFile('src/index.html', 'utf8')
const style = (await Promise.all(['style','catalog','preferences','bindings','study','modes','editor'].map(file => readFile('src/'+file+'.css','utf8')))).join('\n')
const license = await readFile('node_modules/three/LICENSE', 'utf8')
const { outputFiles } = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: true,
  write: false,
})

for (const marker of ['<!-- STYLE -->', '<!-- GAME -->']) {
  if (!template.includes(marker)) throw new Error(`src/index.html fehlt ${marker}`)
}
const html = template
  .replace('<!-- STYLE -->', () => `<style>${style}</style>`)
  .replace('<!-- GAME -->', () => `<!--\n${license}-->\n<script>${outputFiles[0].text}</script>`)

await mkdir('dist', { recursive: true })
await writeFile('dist/Firework.html', html)
await writeFile('dist/Spieltest.html', html.replace('<body>', '<body data-study>'))
console.log(`dist/Firework.html (${Math.ceil(Buffer.byteLength(html) / 1024)} KiB)`)
