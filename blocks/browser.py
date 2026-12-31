"""Pass a private folder with Three r188 in package/ and the KTX outputs in capture/."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from PIL import Image
import json,sys,hashlib,base64,numpy as np
root=Path(sys.argv[1]).resolve()
assert json.loads((root/'package/package.json').read_text())['version']=='0.188.0'
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
    def log_message(self,*a):pass
    def do_GET(self):
        if self.path=='/':
            self.send_response(200)
            self.send_header('Content-Type','text/html')
            self.end_headers()
            self.wfile.write(b'<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/package/build/three.module.js"}}</script>')
        elif (self.path.startswith('/package/') or self.path in ('/capture/0.ktx2','/capture/3.ktx2','/capture/6.ktx2')) and Path(self.translate_path(self.path)).resolve().is_relative_to(root):super().do_GET()
        else:self.send_error(404)
script="""async ()=>{
 const T=await import('three')
 const {KTX2Loader}=await import('/package/examples/jsm/loaders/KTX2Loader.js')
 const renderer=new T.WebGLRenderer({antialias:false})
 const gl=renderer.getContext()
 const loader=new KTX2Loader().setWorkerLimit(1).setTranscoderPath('/package/examples/jsm/libs/basis/').detectSupport(renderer)
 const target=new T.WebGLRenderTarget(128,128,{depthBuffer:false})
 const scene=new T.Scene(),cam=new T.Camera()
 const mat=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:{normalTex:{value:null},level:{value:0}},
  vertexShader:'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'precision highp float;uniform sampler2D normalTex;uniform int level;out vec4 outColor;void main(){ivec2 s=textureSize(normalTex,level);ivec2 p=ivec2(gl_FragCoord.xy*vec2(s)/128.);outColor=texelFetch(normalTex,p,level);}'})
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
 const rows=[]
 for(const id of [0,3,6]){
  const t0=performance.now()
  const tex=await loader.loadAsync('/capture/'+id+'.ktx2')
  const loadMS=performance.now()-t0
  if(tex.format!==T.RGBA_BPTC_Format||tex.mipmaps.length!==13)throw Error('Expected BC7, got '+tex.format)
  renderer.initTexture(tex)
  mat.uniforms.normalTex.value=tex
  renderer.setRenderTarget(target)
  const mips=[]
  for(let i=0;i<13;i++){
   mat.uniforms.level.value=i
   renderer.render(scene,cam)
   const pix=new Uint8Array(128*128*4)
   renderer.readRenderTargetPixels(target,0,0,128,128,pix)
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',tex.mipmaps[i].data)),v=>v.toString(16).padStart(2,'0')).join('')
   mips.push({hash,bytes:tex.mipmaps[i].data.byteLength,pix:btoa(String.fromCharCode(...pix))})
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('GL error')
  rows.push({id,loadMS,mips})
  tex.dispose()
 }
 const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
 loader.dispose();renderer.dispose()
 return {gpu,three:T.REVISION,bptc:!!gl.getExtension('EXT_texture_compression_bptc'),astc:!!gl.getExtension('WEBGL_compressed_texture_astc'),format:T.RGBA_BPTC_Format,rows}
}"""
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    b=p.chromium.launch(channel='chrome',args=['--enable-gpu'])
    page=b.new_page()
    page.on('pageerror',lambda e:print(str(e)))
    page.on('console',lambda e:print(e.text[:250]) if e.type=='error' else None)
    page.goto('http://127.0.0.1:%s/'%server.server_port)
    result=page.evaluate(script)
    result['browser']=b.version
    b.close()
    server.shutdown()
for row in result['rows']:
    for l,m in enumerate(row['mips']):
        raw=(root/'capture'/f"{row['id']}-{l}.bc7").read_bytes()
        m['matches']=hashlib.sha256(raw).hexdigest()==m.pop('hash')
        w=4096>>l
        decoded=Image.frombytes('RGBA',(w,w),raw,'bcn',(7,'BC7'))
        points=((np.arange(128)+.5)*w/128).astype(int)
        a=np.asarray(decoded)[points[:,None],points,:].astype('i2')
        b=np.frombuffer(base64.b64decode(m.pop('pix')),'u1').reshape(a.shape)
        m['delta']=int(abs(a-b).max())
        m['different']=int((a!=b).any(axis=2).sum())
    print(row['id'],row['loadMS'],sum(m['matches'] for m in row['mips']),max(m['delta'] for m in row['mips']))
Path(__file__).with_name('browser.json').write_text(json.dumps(result,indent=2)+'\n')
