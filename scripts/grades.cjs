// Render the same solver, voxel and terrain meshes as the editor, at a fixed camera.
const { chromium } = require('playwright')
const { build } = require('esbuild')
const fs = require('node:fs/promises')
;(async () => {
  const folder = process.env.SHOTS || 'dist/qa'
  await fs.mkdir(folder, { recursive: true })
  const { landFixture, landVolume } = await import('../tests/fixtures/land.js')

  const script = await build({
    stdin: {
      contents: `
 import {view} from './src/view.js'
 import {town} from './src/town.js'
 import {geometry} from './src/mesh.js'
 import {terrainScene} from './src/terrain-scene.js'
 import {readTerrain} from './src/terrain-file.js'
 import {sculpt} from './src/sculpt.js'
 import {passageWorld} from './src/passages.js'
 import {landGeometry} from './src/terrain-mesh.js'
 import {example} from './src/examples.js'
 const v=view(document.querySelector('#world'))
 v.resize()
 window.scene=async (label,base64)=>{
  let crossing=label==='crossing', path=label==='road'
  let uphill=!crossing&&!path
  let t=await readTerrain(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)))
  const brush=sculpt(t)
  const land=terrainScene(t)
  const state=crossing?example('crossing'):{seed:42716,lots:{}}
  if(uphill)for(let i=109;i<=115;i++)state.lots[i]={look:2,custom:{color:0,foundation:label==='piles'?2:1},h:1}
  if(path){
    for(let i=111;i<=113;i++)state.lots[i]={look:2,custom:{facade:2},h:2}
    brush.begin(50,6,{tool:'path',material:'dirt_path',radius:1})
    brush.move(50,88);brush.end()
  }
  const world=town(state)
  land.houses(world);land.calculate(true,'max',0)
  land.shifts=land.columns(world)
  const adapted=passageWorld(world,land.plan)
  v.landscape(null)
  v.home(false,{zoom:uphill?.97:1.35,pitch:uphill?.28:.25,aim:uphill?15:14,angle:uphill?.23:.3,centerZ:0})
  v.landscape(land,landGeometry(land),true)
  v.update(land.lift(geometry(adapted)),null,state,adapted)

  return {pillars:land.output.fill,pass:land.plan.passages.size}
 }
 `,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
  })
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1360, height: 800 } })
    await p.setContent(
      '<style>body{margin:0;background:#c5e2ec}canvas.sky,select{display:none}</style><canvas class="sky"></canvas><canvas id="world"></canvas><select id="motion"></select>',
    )
    await p.addScriptTag({ content: script.outputFiles[0].text })
    for (const name of process.argv.length > 2
      ? process.argv.slice(2)
      : ['slope', 'piles', 'road', 'crossing']) {
      const m = landVolume(100, 100, 48)
      m.voxels.fill(0)
      for (let z = 0; z < 100; z++)
        for (let x = 0; x < 100; x++) {
          const h =
            name === 'road' || name === 'crossing'
              ? 5
              : Math.floor(7 + (50 - x) * 0.128 + Math.cos(z * 0.26 + x * 0.12) * 0.65)
          for (let y = 0; y <= h; y++) m.voxels[x + 100 * z + 10000 * y] = y === h ? 2 : 1
        }
      const result = await p.evaluate(
        ([name, data]) => window.scene(name, data),
        [name, Buffer.from(await landFixture(2, m)).toString('base64')],
      )
      console.log(name, result.pillars, result.pass)
      await p.screenshot({ path: folder + '/' + name + '.png' })
    }
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
