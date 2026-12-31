from pathlib import Path
import os,sys,base64,json,uuid,hashlib,re
root=Path(__file__).resolve().parent
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
raw=Path(sys.argv[1]).read_bytes()
actor=Path(sys.argv[2]).read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(raw)=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
assert sha(actor)=='5629a6681683eb37fd8432dde60a5a6c22a31b70e0c08e4e99e8214f20fc6eed'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
m=re.search(b'data-resource="film">([^<]+)',raw)
assert sha(base64.b64decode(m[1]))=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'
original=work/'original.html'
original.write_bytes(raw)
test=work/'candidate.html'
test.write_bytes(raw[:m.start(1)]+base64.b64encode(actor)+raw[m.end(1):])

observe=r'''
const raf=window.requestAnimationFrame.bind(window)
window.requestAnimationFrame=function(fn){
 if(fn.name!=='Iw')return raf(fn)
 return raf(ts=>{
   if(!window.recording){fn(ts);return}
   const ext=window.timer,gl=window.gl
   const query=ext?gl.createQuery():null
   if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
   const start=performance.now()
   fn(ts)
   const end=performance.now()
   if(query)gl.endQuery(ext.TIME_ELAPSED_EXT)
   const s=klk.snapshot()
   if(!s.playing)return
   const frame=s.frame
   const eye=window.sampleEye()
   const row={ts,start,end,frame,eye,gpuMS:null}
   const index=window.rows.push(row)
   if(query)window.pending.push({query,row})
   if(window.tag)window.tag.style.background='rgb('+(index*8)+',0,0)'
 })
}
'''
hook=r'''
window.sampleEye=()=>{
 const skin=dx.getObjectByName('Shared_|_Gaze')
 const bones=skin.skeleton.bones
 const head=bones.findIndex(b=>b.name.endsWith('Head'))
 skin.skeleton.update()
 const inv=new Rp.Matrix4().fromArray(skin.skeleton.boneMatrices,head*16).invert()
 const {position,skinIndex,skinWeight}=skin.geometry.attributes
 if(!window.pupils){
   window.pupils=['FaceGazeR','FaceGazeL'].map((name,j)=>{
     const center=[[-42.68,1535.77],[23.18,1537.37]][j]
     for(let i=0;i<position.count;i++){
       const p=new Rp.Vector3().fromBufferAttribute(position,i).applyMatrix4(skin.bindMatrix)
       if(Math.hypot(p.x*1000-center[0],p.y*1000-center[1])>2.34)continue
       for(let k=0;k<4;k++)if(bones[skinIndex.getComponent(i,k)].name===name&&skinWeight.getComponent(i,k)===1)return {i,p}
     }
     throw Error('Missing pupil')
   })
 }
 return window.pupils.map(({i,p})=>skin.getVertexPosition(i,new Rp.Vector3()).applyMatrix4(skin.matrixWorld).applyMatrix4(inv).sub(p).multiplyScalar(1000).toArray())
}
'''
for path in [original,test]:
    blob=path.read_bytes()
    anchor=b'function Rc(){'
    assert blob.count(anchor)==1
    path.write_bytes(blob.replace(anchor,hook.encode()+anchor))
with sync_playwright() as p:
 ctx=p.chromium.launch_persistent_context(str(work/'profile'),headless=True,channel='chrome',
    viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'profile/cache')])
 try:
  page=ctx.pages[0]
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.add_init_script(observe)
  cdp=ctx.new_cdp_session(page)
  out=dict(build=sha(raw),actor=sha(actor),chrome=ctx.browser.version,runs=[])
  images=[]
  def capture(evt):
    images.append((evt['metadata']['timestamp']*1000,evt['data']))
    cdp.send('Page.screencastFrameAck',{'sessionId':evt['sessionId']})
  cdp.on('Page.screencastFrame',capture)
  for name,url in [('original',original),('cubic',test)]:
   page.goto(url.as_uri())
   page.evaluate('klk.ready.then(()=>true)')
   page.evaluate('''async()=>{
      const raf=()=>new Promise(requestAnimationFrame)
      window.gl=document.querySelector('#film').getContext('webgl2')
      window.timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
      for(const f of [24,27,28,29,32,24])klk.sample(f,{portrait:true,zoom:2.1})
      await raf();await raf()
      window.tag=document.createElement('div')
      Object.assign(tag.style,{position:'fixed',top:'0',left:'0',width:'40px',height:'40px',zIndex:'99999',background:'black',pointerEvents:'none'})
      document.body.append(tag)
   }''')
   for pair in range(3):
    images=[]
    cdp.send('Page.startScreencast',dict(format='png',maxWidth=960,maxHeight=540,everyNthFrame=1))
    page.evaluate('''async()=>{
      const raf=()=>new Promise(requestAnimationFrame)
      klk.sample(24,{portrait:true,zoom:2.1})
      tag.style.background='black'
      window.rows=[]
      window.pending=[]
      await raf();await raf()
      window.recording=true
      window.playStart=performance.now()
      klk.play()
    }''')
    page.wait_for_function('rows.length&&rows.at(-1).frame>=32',timeout=5000)
    page.evaluate('()=>{recording=false;klk.pause()}')
    page.wait_for_timeout(120)
    cdp.send('Page.stopScreencast')
    result=page.evaluate('''()=>{
      if(timer&&!gl.getParameter(timer.GPU_DISJOINT_EXT))for(const item of pending){
        if(gl.getQueryParameter(item.query,gl.QUERY_RESULT_AVAILABLE))item.row.gpuMS=gl.getQueryParameter(item.query,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(item.query)
      }
      return {rows,origin:performance.timeOrigin,start:playStart,timer:!!timer}
    }''')
    assert not errors,errors
    folder=work/f'{name}-{pair}'
    folder.mkdir()
    for i,(stamp,rawImage) in enumerate(images):
      elapsed=round(stamp-result['origin']-result['start'],3)
      (folder/f'{i:03d}-{elapsed}.png').write_bytes(base64.b64decode(rawImage))
    print(name,pair,len(result['rows']),len(images),[round(r['frame'],3) for r in result['rows'] if 27<=r['frame']<29],flush=True)
    out['runs'].append(dict(name=name,pair=pair,**result))
    (work/'trace.json').write_text(json.dumps(out,separators=(',',':')))
 finally:ctx.close()
