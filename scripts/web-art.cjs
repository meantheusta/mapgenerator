const { chromium } = require('playwright')
const { build } = require('esbuild')
const fs = require('node:fs/promises')
;(async () => {
  const script = await build({
    stdin: {
      contents: `
  import {view} from './src/view.js'
  import {town} from './src/town.js'
  import {geometry} from './src/mesh.js'
  import {models} from './web/models.mjs'
  const canvas=document.querySelector('#world'),v=view(canvas)
  v.resize()
  window.list=Object.keys(models)
  window.shot=(name)=>{
   const {state,scene,group}=models[name]
   let model=town(state)
   const pose={...scene,zoom:scene.zoom*.79,pitch:group==='Пустыня'?.42:.32,aim:scene.aim-2, angle:Math.sign(scene.angle||1)*Math.max(.48,Math.abs(scene.angle||0))}
   if(group==='Поселения') Object.assign(pose,{aim:17,pitch:.42,angle:.33,zoom:scene.zoom*.87})
   v.home(false,pose)
   v.update(geometry(model),null,state,model)
   let w=canvas.width,h=canvas.height
   let shot=document.createElement('canvas')
   shot.width=w;shot.height=h
   const ctx=shot.getContext('2d')
   ctx.drawImage(canvas,0,0)
   let pixels=ctx.getImageData(0,0,w,h).data
   let x0=w,x1=0,y0=h,y1=0
   for(let j=3;j<pixels.length;j+=4)if(pixels[j]>96){
     let x=(j>>2)%w,y=Math.floor(j/4/w)
     x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
   }
   const dest=document.createElement('canvas')
   let dx=x1+1-x0,dy=y1+1-y0
   let factor=Math.min(1,650/dx,510/dy)
   dest.width=Math.round(dx*factor);dest.height=Math.round(dy*factor)
   let c=dest.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(shot,x0,y0,dx,dy,0,0,dest.width,dest.height)
   return [dest.toDataURL('image/webp',.86),[x0,y0,w-x1-1,h-y1-1].join(',')]
  }
 `,
      resolveDir: process.cwd(),
    },
    plugins: [
      {
        name: 'isolate',
        setup: (b) =>
          b.onLoad({ filter: /src\/view\.js$/ }, async ({ path }) => ({
            contents: (await fs.readFile(path, 'utf8'))
              .replace('scene.add(road)', 'road.visible=false;scene.add(road)')
              .replace('scene.background = cache.texture', 'scene.background = null'),
          })),
      },
    ],
    bundle: true,
    write: false,
  })
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 940, height: 760 } })
    p.on('pageerror', (e) => console.log(e.message))
    await p.setContent(
      '<canvas class="sky"></canvas><canvas id="world"></canvas><select id="motion"></select>',
    )
    await p.addScriptTag({ content: script.outputFiles[0].text })
    for (const name of process.argv.length > 2
      ? process.argv.slice(2)
      : await p.evaluate(() => window.list)) {
      const [data, edges] = await p.evaluate((name) => window.shot(name), name)
      console.log(name, edges)
      await fs.writeFile('web/art/' + name + '.webp', Buffer.from(data.split(',')[1], 'base64'))
    }
  } finally {
    await b.close()
  }
})()
