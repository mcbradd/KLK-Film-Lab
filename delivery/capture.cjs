const fs=require('node:fs'), path=require('node:path'),{pathToFileURL}=require('node:url')
const pw=require(process.env.PW_CORE||'playwright-core')
const [source,alt,dir,engine]=process.argv.slice(2)
const tests=[[0,0],[100,180],[101,0],[170,180],[297,90],[298,270],[360,0],[170,180],[0,0]]
;(async()=>{
 const browser=await pw[engine].launch(engine==='chromium'?{channel:'chrome',args:['--mute-audio','--enable-gpu']}:{})
 const info={version:browser.version(),engine,runs:[],errors:[]}
 try{
 for(const [i,file] of [source,alt,alt,source].entries()){
  const tab=await browser.newPage({viewport:{width:960,height:540}})
  tab.on('pageerror',e=>info.errors.push(e.name))
  const start=performance.now()
  await tab.goto(pathToFileURL(path.resolve(file)).href)
  await tab.evaluate(async()=>{await klk.ready})
  const loadMs=Math.round(performance.now()-start)
  const gpu=await tab.evaluate(()=>{const g=document.querySelector('canvas').getContext('webgl2'),ext=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:g.RENDERER)})
  const run={candidate:file===alt,loadMs,gpu,views:[]}
  for(const [j,[f,y]] of tests.entries()){
   const [png,frame,yaw,w,h]=await tab.evaluate(([f,y])=>{const png=klk.capture(f,{yaw:y});const s=klk.snapshot();return [png,s.frame,s.yaw,s.width,s.height]},[f,y])
   if(frame!==f||yaw!==y||w!==960||h!==540) throw Error('Unexpected camera state')
   fs.writeFileSync(path.join(dir,i+'-'+j+'.png'),Buffer.from(png.split(',')[1],'base64'))
   run.views.push({frame,yaw})
  }
  info.runs.push(run)
  await tab.close()
 }
 }catch(e){info.failure=e.message.split('\n')[0].replace(/file:.*/,'local build').slice(0,120)}
 finally{await browser.close()}
 console.log(JSON.stringify(info))
})().catch(e=>{console.error(e.name);process.exitCode=1})
