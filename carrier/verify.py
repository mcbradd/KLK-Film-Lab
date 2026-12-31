"""Compare the independent GLTFLoader playback against captured world transforms."""
import os,sys,json,hashlib
from pathlib import Path
work=Path(sys.argv[1]).resolve()
for key in ['TEMP','TMP','TMPDIR']:
    os.environ[key]=str(work)
os.environ['PYTHONDONTWRITEBYTECODE']='1'
from playwright.sync_api import sync_playwright
three=Path(sys.argv[2]).resolve()
file=work/'Senketsu-09-Wings-Mounted.glb'
html="""<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>
<script type="module">
import * as T from 'three'
import {GLTFLoader} from '/examples/jsm/loaders/GLTFLoader.js'
const asset=await new GLTFLoader().loadAsync('/mounted.glb')
const mixer=new T.AnimationMixer(asset.scene)
const action=mixer.clipAction(asset.animations[0])
action.setLoop(T.LoopOnce,1)
action.clampWhenFinished=true
action.play()
const meshes=new Map()
asset.scene.traverse(node=>{if(node.isMesh)meshes.set(node.name,node)})
const root=asset.scene.children[0]
function sample(frame){
  action.enabled=true
  action.paused=false
  mixer.setTime((frame+1)/24)
  asset.scene.updateMatrixWorld(true)
}
window.check=async()=>{
  const rows=await (await fetch('/samples.json')).json()
  const local=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),m=new T.Matrix4()
  let vertices=0
  for(const mesh of meshes.values()) vertices+=mesh.geometry.attributes.position.count
  const metrics=[]
  for(const [frame,position,rotation,reference] of rows){
    sample(frame)
    if(root.scale.x!==1||reference.length!==meshes.size)throw Error('Missing wings '+frame)
    const positionMM=root.position.distanceTo(local.fromArray(position))*1000
    const q=new T.Quaternion().fromArray(rotation)
    const dot=Math.min(1,Math.abs(q.dot(root.quaternion))/(q.length()*root.quaternion.length()))
    const rotationDegrees=2*Math.acos(dot)*180/Math.PI
    let maxMM=0
    for(const [name,matrix] of reference){
      const mesh=meshes.get(name)
      const attr=mesh.geometry.attributes.position
      m.fromArray(matrix)
      for(let i=0;i<attr.count;i++){
        local.fromBufferAttribute(attr,i)
        a.copy(local).applyMatrix4(m)
        b.copy(local).applyMatrix4(mesh.matrixWorld)
        maxMM=Math.max(maxMM,a.distanceToSquared(b))
      }
    }
    metrics.push([frame,positionMM,rotationDegrees,Math.sqrt(maxMM)*1000])
  }
  const gate=[0,154.999,155,297.999,298,360].map(f=>{sample(f);return root.scale.x})
  return {three:T.REVISION,meshes:meshes.size,vertices,tracks:asset.animations[0].tracks.length,gate,metrics}
}
</script>"""
def serve(route):
    path=route.request.url.split('local.invalid/',1)[1]
    if not path:
        return route.fulfill(body=html,content_type='text/html')
    if path=='mounted.glb':return route.fulfill(path=str(file),content_type='model/gltf-binary')
    if path=='samples.json':return route.fulfill(path=str(work/path),content_type='application/json')
    if path.endswith('.js') and (three/path).resolve().is_relative_to(three):
        return route.fulfill(path=str(three/path),content_type='text/javascript')
    route.abort()
with sync_playwright() as p:
    context=p.chromium.launch_persistent_context(str(work/'checkProfile'),channel='chrome',
        downloads_path=str(work),args=['--mute-audio','--disk-cache-dir='+str(work/'checkCache')])
    tab=context.pages[0]
    errors=[]
    tab.on('pageerror',lambda e:errors.append(str(e)))
    tab.route('**/*',serve)
    tab.goto('https://local.invalid/')
    tab.wait_for_function('()=>!!window.check',timeout=10000)
    data=tab.evaluate('()=>window.check()')
    context.close()
assert not errors and data['gate']==[0,0,1,1,0,0]
rows=data.pop('metrics')
def summary(rows):
    return dict(samples=len(rows),peakSocketMM=max(r[1] for r in rows),
        peakRotationDegrees=max(r[2] for r in rows),peakVertexMM=max(r[3] for r in rows),
        peakFrame=max(rows,key=lambda r:r[3])[0])
data.update(json.loads((work/'capture.json').read_bytes()),sha=hashlib.sha256(file.read_bytes()).hexdigest(),
    bytes=file.stat().st_size,keys=summary(rows[::2]+[rows[-1]]),between=summary(rows[1:-1:2]),
    frames=[summary(rows[i:i+32]) for i in range(0,len(rows),32)])
print({k:v for k,v in data.items() if k!='frames'})
Path(__file__).with_name('result.json').write_text(json.dumps(data,indent=2)+'\n')
