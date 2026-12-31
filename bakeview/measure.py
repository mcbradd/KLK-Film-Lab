"""Private r09 actor replacement and paired Chromium measurements."""
from pathlib import Path
import os,sys,hashlib,json,base64,uuid,re
root=Path(__file__).resolve().parent
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
viewer=Path(sys.argv[1]).resolve()
raw=viewer.read_bytes()
actor=Path(sys.argv[2]).read_bytes()
sha=lambda v:hashlib.sha256(v).hexdigest()
assert sha(raw)=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
assert sha(actor)=='a3d77d389c0258449c106af9b85fc82fcbcf572a6b3337f62dde4015b23e11d7'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
hook="""
const ids=[5745,5747,6016,6026,6027,6028,6029]
function bakeProbe(frame){
 const n=dx.getObjectByName('Final_|_Tripo_1')
 const vec=()=>new Rp.Vector3()
 if(window.tight){
   const joint=n.skeleton.bones.find(b=>b.name.endsWith('LeftForeArm')).getWorldPosition(vec())
   const dir=Rt.position.clone().sub(joint).normalize()
   Rt.position.copy(joint).addScaledVector(dir,.45)
   Rt.lookAt(joint)
   Rt.fov=22
   Rt.updateProjectionMatrix()
   Rt.updateMatrixWorld()
 }
 if(window.probe){
   const positions=ids.map(i=>n.getVertexPosition(i,vec()).applyMatrix4(n.matrixWorld))
   window.measure={frame,weights:n.morphTargetInfluences?.slice()??[],positions:positions.map(v=>v.toArray()),
     projected:positions.map(v=>v.clone().project(Rt).toArray())}
 }
}
"""
anchor=b'function Rc(){'
assert raw.count(anchor)==1
raw=raw.replace(anchor,hook.encode()+anchor)
anchor=b'ja.afterCamera?.(s,'
assert raw.count(anchor)==1
raw=raw.replace(anchor,b'bakeProbe(s);'+anchor)
match=re.search(b'data-resource="film">([^<]+)',raw)
original=base64.b64decode(match[1])
assert sha(original)=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'
(work/'original.html').write_bytes(raw)
(work/'baked.html').write_bytes(raw[:match.start(1)]+base64.b64encode(actor)+raw[match.end(1):])
observe="""
const raf=window.requestAnimationFrame.bind(window)
window.gpuStats=[]
window.pendingFences=[]
window.pendingQueries=[]
window.requestAnimationFrame=function(fn){
 if(fn.name!=='Iw')return raf(fn)
 return raf(ts=>{
   const gl=window.gl
   const ext=window.ext
   let query=null
   if(window.tracking){
     for(const item of pendingFences){
       const status=gl.clientWaitSync(item.fence,0,0)
       if(status===gl.WAIT_FAILED)throw Error('Fence failure')
       if(status!==gl.TIMEOUT_EXPIRED){
          item.stats.firstObservedMS=performance.now()-item.start
          gl.deleteSync(item.fence)
          item.fence=null
       }
     }
     window.pendingFences=pendingFences.filter(item=>item.fence)
     if(ext){
       for(const item of pendingQueries){
         if(gl.getQueryParameter(item.query,gl.QUERY_RESULT_AVAILABLE)){
           if(!gl.getParameter(ext.GPU_DISJOINT_EXT))item.stats.gpuMS=gl.getQueryParameter(item.query,gl.QUERY_RESULT)/1e6
           gl.deleteQuery(item.query)
           item.query=null
         }
       }
       window.pendingQueries=pendingQueries.filter(item=>item.query)
       query=gl.createQuery()
       gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
     }
   }
   const start=performance.now()
   fn(ts)
   const end=performance.now()
   if(query)gl.endQuery(ext.TIME_ELAPSED_EXT)
   if(window.tracking){
      const stats={frame:klk.snapshot().info.frame,firstObservedMS:null,gpuMS:null}
      const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
      pendingFences.push({fence,stats,start:end})
      if(query)pendingQueries.push({query,stats})
      gpuStats.push(stats)
   }
   if(!window.tracking)return
   const s=klk.snapshot()
   if(s.playing)tracking.push([ts,start,end,s.info.frame])
 })
}
"""
out=dict(actorSHA=sha(actor),originalSHA=sha(original),runs=[],captures={},scrub={},scan={})
with sync_playwright() as p:
 ctx=p.chromium.launch_persistent_context(str(work/'profile'),headless=True,channel='chrome',
    viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'profile/cache')])
 try:
  out['chrome']=ctx.browser.version
  pages={}
  for name in ['original','baked']:
   page=ctx.pages[0] if name=='original' else ctx.new_page()
   pages[name]=page
   errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.add_init_script(observe)
   page.goto((work/f'{name}.html').as_uri())
   page.evaluate('klk.ready.then(()=>true)')
   page.bring_to_front()
   assert page.evaluate('klk.snapshot().width')==1920
   out['captures'][name]=[]
   for view in ['directed','tight','orbit']:
    for frame in [298,298.5,299,300]:
     data=page.evaluate("""([f,v])=>{
       window.probe=true
       window.tight=v==='tight'
       const raw=klk.capture(f,{yaw:v==='orbit'?30:0,pitch:v==='orbit'?12:0})
       return {raw,pose:window.measure}
     }""",[frame,view])
     (work/f'{name}-{view}-{frame}.png').write_bytes(base64.b64decode(data['raw'].split(',')[1]))
     out['captures'][name].append(dict(view=view,**data['pose']))
   checks=page.evaluate("""()=>{
     window.tight=false
     const rows=[]
     for(const f of [298,298.03125,298.5,299,299.96875,300,300.001,301,297.999,298,299,300,298.5,298]){
       const start=performance.now()
       klk.sample(f,{yaw:0,pitch:0})
       rows.push({...window.measure,submitMS:performance.now()-start})
     }
     return rows
   }""")
   assert checks[0]['positions']==checks[9]['positions']==checks[-1]['positions']
   if name=='baked':
    assert all(len(r['weights'])==4 for r in checks)
    assert all(not any(r['weights']) for r in checks if r['frame']>=300)
   out['scrub'][name]=checks
   out['scan'][name]=page.evaluate("""()=>{
     const rows=[]
     for(let i=0;i<=512;i++){
       klk.sample(298+i/256)
       rows.push(window.measure.positions)
     }
     window.probe=false
     return rows
   }""")
   assert not errors,errors
   print(name,'capture done',flush=True)
  for i,name in enumerate(['original','baked','baked','original','original','baked']):
   page=pages[name]
   page.bring_to_front()
   prep=page.evaluate("""async()=>{
     const raf=()=>new Promise(requestAnimationFrame)
     const gl=document.querySelector('#film').getContext('webgl2')
     const samples=[]
     for(let i=0;i<3;i++)for(const f of [296,298,298.5,299,300,301,303,296]){
       const start=performance.now()
       klk.sample(f)
       samples.push(performance.now()-start)
     }
     const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
     gl.flush()
     while(true){
       const status=gl.clientWaitSync(fence,0,0)
       if(status===gl.WAIT_FAILED)throw Error('Fence failure')
       if(status!==gl.TIMEOUT_EXPIRED)break
       await raf()
     }
     gl.deleteSync(fence)
     await raf()
     await raf()
     window.gl=gl
     window.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
     window.gpuStats=[]
     window.tracking=[]
     klk.play()
     return samples
   }""")
   page.wait_for_function('tracking.length>0&&tracking.at(-1)[3]>=304',timeout=8000)
   rows=page.evaluate('()=>{klk.pause();const rows=tracking;tracking=null;return rows}')
   assert rows[0][3]<297 and rows[-1][3]>=304
   assert not errors,errors
   print(name,'rows',len(rows),'max gap',max(round(b[0]-a[0],2) for a,b in zip(rows,rows[1:])),flush=True)
   gpu=page.evaluate('()=>({stats:gpuStats,extension:!!window.ext})')
   print('GPU timer',gpu['extension'],'samples',len(gpu['stats']),flush=True)
   out['runs'].append(dict(name=name,prep=prep,rows=rows,gpu=gpu))
  (work/'state.json').write_text(json.dumps(out,separators=(',',':')))
 finally:ctx.close()
