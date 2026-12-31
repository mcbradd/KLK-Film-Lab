from pathlib import Path
import os,sys,base64,hashlib,uuid,json
root=Path(__file__).resolve().parent
for key in ['TEMP','TMP','TMPDIR']:os.environ[key]=str(root)
from playwright.sync_api import sync_playwright
raw=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(raw).hexdigest()=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)

hook=r'''
function waveProbe(){
 if(!window.rings){
   const source=dx.getObjectByName('Nova | silk light rays').material
   const header=source.fragmentShader.split('varying vec2 local')[0]
   if(!header.includes('seeThrough'))throw Error('Missing stage header')
   const color=new Rp.ShaderMaterial({
     uniforms:source.uniforms,side:Rp.FrontSide,
     transparent:true,depthWrite:false,depthTest:true,blending:Rp.AdditiveBlending,toneMapped:false,
     vertexShader:'varying vec3 hit;void main(){hit=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(hit,1.);}',
     fragmentShader:header+'varying vec3 hit;void main(){float age=clamp((t-303.)/14.4,0.,1.);float alpha=.30*(1.-age*age)*nova*seeThrough(hit)*backLight;gl_FragColor=sRGBTransferEOTF(vec4(1.,.25,.34,alpha));\n#include <colorspace_fragment>\n}'
   })
   const R=1
   function ring(axis,count){
     const positions=[],indices=[]
     for(let i=0;i<count;i++){
       const t=i*2*Math.PI/count
       for(let j=0;j<12;j++){
         const u=j*2*Math.PI/12
         const r=R*(135+5*Math.cos(u))/140
         const h=R*3*Math.sin(u)/140
         const v=[r*Math.cos(t),r*Math.sin(t),h]
         positions.push(...(axis===0?[v[2],v[0],v[1]]:axis===1?[v[1],v[2],v[0]]:v))
         const a=i*12+j,b=((i+1)%count)*12+j,c=((i+1)%count)*12+(j+1)%12,d=i*12+(j+1)%12
         indices.push(a,b,c,a,c,d)
       }
     }
     const g=new Rp.BufferGeometry()
     g.setAttribute('position',new Rp.Float32BufferAttribute(positions,3))
     g.setIndex(indices)
     const m=new Rp.Mesh(g,color)
     m.position.copy(dx.getObjectByName("Flash | heart").position)
     m.renderOrder=2
     dx.add(m)
     return m
   }
   const guarded=color.clone()
   guarded.uniforms=source.uniforms
   guarded.fragmentShader=color.fragmentShader.replace('seeThrough(hit)*backLight','seeThrough(hit)*(.48+.52*backLight)')
   guarded.stencilWrite=true
   guarded.stencilRef=0
   guarded.stencilFunc=Rp.EqualStencilFunc
   guarded.stencilWriteMask=0
   const actor=dx.getObjectByName('Final_|_Tripo_1')
   let root=actor
   while(root.parent!==dx)root=root.parent
   root.traverse(o=>{
     if(!o.isMesh||!rn.getContext().getContextAttributes().stencil)return
     for(const m of [].concat(o.material)){
       m.stencilWrite=true
       m.stencilFunc=Rp.AlwaysStencilFunc
       m.stencilRef=1
       m.stencilZPass=Rp.ReplaceStencilOp
     }
   })
   window.rings={triple:[0,1,2].map(axis=>ring(axis,16)),guard:[0,1,2].map(axis=>ring(axis,16))}
   for(const item of rings.guard)item.material=guarded

 }
 const source=dx.getObjectByName('Nova | silk light rays').material
 const frame=source.uniforms.t.value
 const age=(frame-303)/14.4
 const radius=1.4*(.3+10*Math.sqrt(Math.max(0,age)))/10.3
 const origin=dx.getObjectByName('Flash | heart').position
 for(const [name,items] of Object.entries(rings))for(const item of items){
   item.visible=window.wave===name&&age>=0&&age<1
   item.scale.setScalar(radius)
   item.position.copy(origin)
 }
 window.geometryProbe={frame,radius,origin:origin.toArray()}
}
function maskProbe(){
 if(!window.mask)return rn.render(dx,Rt)
 const stage=dx.getObjectByName('Transformation | spatial stage')
 const bg=dx.background
 const saved=stage.visible
 dx.background=new Rp.Color(0)
 stage.visible=false
 dx.overrideMaterial=new Rp.MeshBasicMaterial({color:0xffffff,side:Rp.DoubleSide})
 rn.render(dx,Rt)
 dx.overrideMaterial.dispose()
 dx.overrideMaterial=null
 dx.background=bg
 stage.visible=saved
}
'''
enabled=raw.replace(b'canvas:zt,antialias:!0,alpha:!1,preserveDrawingBuffer:!1',b'canvas:zt,antialias:!0,stencil:!0,alpha:!1,preserveDrawingBuffer:!1')

def build(blob):
    anchor=b'function Rc(){'
    assert blob.count(anchor)==1
    blob=blob.replace(anchor,hook.encode()+anchor)
    anchor=b'fx=t.info??null,rn.render(dx,Rt)'
    assert blob.count(anchor)==1
    return blob.replace(anchor,b'fx=t.info??null,waveProbe(),maskProbe()')
observe=r'''
const raf=window.requestAnimationFrame.bind(window)
window.requestAnimationFrame=function(fn){
 if(fn.name!=='Iw')return raf(fn)
 return raf(ts=>{
   if(!window.track){fn(ts);return}
   const gl=window.gl,ext=window.ext
   const query=ext?gl.createQuery():null
   if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
   const start=performance.now()
   fn(ts)
   const end=performance.now()
   if(query)gl.endQuery(ext.TIME_ELAPSED_EXT)
   const s=klk.snapshot()
   if(!s.playing)return
   const row={ts,start,end,frame:s.info.frame,gpuMS:null}
   window.rows.push(row)
   if(query)window.queries.push({query,row})
 })
}
'''
with sync_playwright() as p:
 ctx=p.chromium.launch_persistent_context(str(work/'profile'),headless=True,channel='chrome',
    viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'profile/cache')])
 try:
  page=ctx.pages[0]
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
  page.add_init_script(observe)
  out=dict(chrome=ctx.browser.version,held=[],runs=[])
  for mode,blob in [('disabled',raw),('enabled',enabled)]:
   target=work/f'{mode}.html'
   target.write_bytes(build(blob))
   page.goto(target.as_uri())
   page.evaluate('klk.ready.then(()=>true)')
   info=page.evaluate('''()=>{
     window.gl=document.querySelector('#film').getContext('webgl2')
     window.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
     return {stencil:gl.getContextAttributes().stencil,bits:gl.getParameter(gl.STENCIL_BITS),timer:!!ext}
   }''')
   assert info['stencil']==(mode=='enabled') and (info['bits']>0)==info['stencil']
   print(mode,info,flush=True)
   for yaw in [0,130,180,225]:
    for frame in [303,307,310,312,315,317.5]:
     for name in (['base','triple'] if mode=='disabled' else ['base','guard','mask']):
      data=page.evaluate('''([yaw,frame,name])=>{
        window.wave=name
        window.mask=name==='mask'
        const data=klk.capture(frame,{yaw,pitch:0,zoom:1,fit:true})
        return {data,geometry:window.geometryProbe,width:klk.snapshot().width}
      }''',[yaw,frame,name])
      assert data['width']==1920 and not errors,errors
      (work/f'{mode}-{yaw}-{frame}-{name}.png').write_bytes(base64.b64decode(data.pop('data').split(',')[1]))
      out['held'].append(dict(mode=mode,yaw=yaw,frame=frame,name=name,**data))
    print(mode,yaw,'held',flush=True)
   for yaw in [0,130,180,225]:
    for name in (['base','triple'] if mode=='disabled' else ['base','guard']):
     for rep in range(2):
      page.evaluate('''async ([yaw,name])=>{
        window.wave=name
        window.mask=false
        const raf=()=>new Promise(requestAnimationFrame)
        for(const f of [303,307,310,315,302])klk.sample(f,{yaw,pitch:0,zoom:1,fit:true})
        const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
        gl.flush()
        while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)await raf()
        gl.deleteSync(fence)
        await raf();await raf()
        window.rows=[]
        window.queries=[]
        window.track=true
        klk.play()
      }''',[yaw,name])
      page.wait_for_function('rows.length&&rows.at(-1).frame>=318',timeout=8000)
      page.evaluate('()=>{track=false;klk.pause()}')
      page.wait_for_timeout(90)
      rows=page.evaluate('''()=>{
        if(ext&&!gl.getParameter(ext.GPU_DISJOINT_EXT))for(const {query,row} of queries){
           if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))row.gpuMS=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
           gl.deleteQuery(query)
        }
        return rows
      }''')
      assert not errors,errors
      out['runs'].append(dict(mode=mode,name=name,yaw=yaw,rep=rep,context=info,rows=rows))
      (work/'trace.json').write_text(json.dumps(out,separators=(',',':')))
      print(mode,name,yaw,rep,len(rows),max(round(b['ts']-a['ts'],2) for a,b in zip(rows,rows[1:])),flush=True)
 finally:ctx.close()
