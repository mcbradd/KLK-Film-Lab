from pathlib import Path
import json,struct,hashlib,os,sys
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
os.environ['TEMP']=os.environ['TMP']=str(root)
film=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path('Senketsu-09.html').resolve()
source=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else Path('.dcc/movie/r09/tripo/Lead.glb')
digest=lambda b:hashlib.sha256(b).hexdigest()
b=source.read_bytes()
assert digest(b)=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'
assert digest(film.read_bytes())=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
n=struct.unpack_from('<I',b,12)[0]
doc=json.loads(b[20:20+n])
images=[]
for i,img in enumerate(doc['images']):
 v=doc['bufferViews'][img['bufferView']]
 start=28+n+v.get('byteOffset',0)
 images.append(dict(id=i,sha=digest(b[start:start+v['byteLength']]),bytes=v['byteLength'],role=['normal','color','packed'][i%3],look=['Final','Mid','Start'][i//3]))
errors=[]
with TemporaryDirectory(dir=root,ignore_cleanup_errors=True) as tmp,sync_playwright() as pw:
 browser=pw.chromium.launch_persistent_context(tmp,channel='chrome',headless=True,viewport={'width':1280,'height':720},device_scale_factor=1,args=['--enable-gpu','--mute-audio'])
 try:
  page=browser.new_page()
  page.on('pageerror',lambda error:errors.append(str(error)))
  page.add_init_script((root/'probe.js').read_text())
  page.goto(film.as_uri())
  page.wait_for_function('!!window.klk')
  trace=page.evaluate("""async()=>{
   await klk.ready
   let gl=document.querySelector('#film').getContext('webgl2')
   let steps=[]
   const snapshot=phase=>{
     let s=klk.snapshot()
     steps.push({phase,frame:s.frame,textures:s.render.textures,draws:s.render.draws,error:gl.getError()})
   }
   snapshot('load')
   for(let f of [0,15,66,156,300,360]){
    mapProbe.phase(String(f));klk.sample(f,{look:'auto',effects:true,wind:true,performance:true})
    await new Promise(requestAnimationFrame)
    snapshot(String(f))
   }
   let renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
   let support=['EXT_texture_compression_bptc','WEBGL_compressed_texture_astc'].map(x=>gl.getSupportedExtensions().includes(x))
   mapProbe.phase('dispose');klk.dispose()
   await new Promise(requestAnimationFrame)
   snapshot('dispose')
   return {renderer,support,steps,entries:await mapProbe.collect()}
  }""")
  trace.update(images=images,version=browser.browser.version,errors=errors,filmSha256=digest(film.read_bytes()),leadSha256=digest(b))
  (root/'trace.json').write_text(json.dumps(trace,indent=2))
  print(trace['steps'],trace['support'],errors)
  print([(r['id'],r['step'],r.get('deleted'),r.get('source',{}).get('sha','')[:12],r['levels'].get('0'),len(r['levels'])) for r in trace['entries']])
 finally:
  browser.close()
