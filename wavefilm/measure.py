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
     fragmentShader:header+'varying vec3 hit;void main(){float age=7./14.4;float alpha=.30*(1.-age*age)*nova*seeThrough(hit)*backLight;gl_FragColor=sRGBTransferEOTF(vec4(1.,.25,.34,alpha));\n#include <colorspace_fragment>\n}'
   })
   const R=.98836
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
     m.position.set(.0000927201,1.0385156482,-.2537289552)
     m.renderOrder=2
     dx.add(m)
     return m
   }
   window.rings={single:[ring(1,48)],triple:[0,1,2].map(axis=>ring(axis,16))}
 }
 for(const [name,items] of Object.entries(rings))for(const item of items)item.visible=window.wave===name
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
anchor=b'function Rc(){'
assert raw.count(anchor)==1
raw=raw.replace(anchor,hook.encode()+anchor)
anchor=b'fx=t.info??null,rn.render(dx,Rt)'
assert raw.count(anchor)==1
raw=raw.replace(anchor,b'fx=t.info??null,waveProbe(),maskProbe()')
with sync_playwright() as p:
 ctx=p.chromium.launch_persistent_context(str(work/'profile'),headless=True,channel='chrome',
    viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
    args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(work/'profile/cache')])
 try:
  page=ctx.pages[0]
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
  target=work/'test.html'
  target.write_bytes(raw)
  page.goto(target.as_uri())
  page.evaluate('klk.ready.then(()=>true)')
  for view,yaw in [('directed',0),('behind',180)]:
   for name in ['base','single','triple','mask']:
    data=page.evaluate('''([yaw,name])=>{
      window.wave=name
      window.mask=name==='mask'
      const data=klk.capture(310,{yaw,pitch:0,zoom:1})
      return {data,width:klk.snapshot().width}
    }''',[yaw,name])
    assert data['width']==1920
    assert not errors,errors
    (work/f'{view}-{name}.png').write_bytes(base64.b64decode(data['data'].split(',')[1]))
    print(view,name,flush=True)
 finally:ctx.close()
