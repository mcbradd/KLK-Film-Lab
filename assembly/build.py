"""Assemble a reversible, private r09 viewer from three measured actor exports."""
from pathlib import Path
import hashlib,struct,json,sys,re,base64
sha=lambda b:hashlib.sha256(b).hexdigest()
def unpack(actor):
 n=struct.unpack_from('<I',actor,12)[0]
 return json.loads(actor[20:20+n]),bytearray(actor[28+n:])
def encode(doc,buf):
 doc['buffers'][0]['byteLength']=len(buf)
 j=json.dumps(doc,separators=(',',':')).encode()
 j+=b' '*(-len(j)%4)
 return struct.pack('<4sIIII',b'glTF',2,28+len(j)+len(buf),len(j),0x4e4f534a)+j+struct.pack('<I4s',len(buf),b'BIN\0')+buf
viewer=Path(sys.argv[1]).read_bytes()
assert sha(viewer)=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
match=re.search(b'data-resource="film">([^<]+)',viewer)
original=base64.b64decode(match[1])
orig,base=unpack(original)
arm,gaze,chin=[Path(n).read_bytes() for n in sys.argv[2:5]]
assert list(map(sha,[arm,gaze,chin]))==['04594bb2bc202712126c59132498e6d9c5f26ce48999a40fafbb2501cac33638','5629a6681683eb37fd8432dde60a5a6c22a31b70e0c08e4e99e8214f20fc6eed','0d3279959ef34f18cb5894f01834e114f019bcbacaddf20872a5ae50c122500b']
doc,buf=unpack(arm)
eye,eb=unpack(gaze)
face,fb=unpack(chin)
assert face==orig and buf[:len(base)]==base
def span(i):
 view=orig['bufferViews'][i]
 return slice(view['byteOffset'],view['byteOffset']+view['byteLength'])
weight=orig['meshes'][4]['primitives'][0]['attributes']['WEIGHTS_0']
region=span(orig['accessors'][weight]['bufferView'])
buf[region]=fb[region]
normal=orig['meshes'][4]['primitives'][0]['attributes']['NORMAL']
region=span(orig['accessors'][normal]['bufferView'])
buf[region]=fb[region]
assert buf[:len(base)]==fb
# The gaze export appends a clock and reuses two output ranges.
clock=len(doc['accessors'])
doc['accessors'].append({**eye['accessors'][-1],'bufferView':len(doc['bufferViews'])})
doc['bufferViews'].append({**eye['bufferViews'][-1],'byteOffset':len(buf)})
buf.extend(eb[len(base):])
changes=0
for i,s in enumerate(eye['animations'][0]['samplers']):
 if s==orig['animations'][0]['samplers'][i]:continue
 assert s['interpolation']=='CUBICSPLINE' and s['input']==len(orig['accessors'])
 a=s['output']
 k=eye['accessors'][a]['bufferView']
 assert buf[span(k)]==base[span(k)]
 buf[span(k)]=eb[span(k)]
 doc['animations'][0]['samplers'][i]={**s,'input':clock}
 doc['accessors'][a]=eye['accessors'][a]
 doc['bufferViews'][k]=eye['bufferViews'][k]
 changes+=1
assert changes==2
combined=encode(doc,buf)
Path('assembled.glb').write_bytes(combined)
hook=b"""
function prepareStudy(frame){
 const body=dx.getObjectByName('Final_|_Tripo_1')
 if(body.morphTargetInfluences?.length===4 && frame<298)body.morphTargetInfluences.fill(0)
 const mat=dx.getObjectByName('Rift | fixed stars').material
 if(mat.uniforms.skyAnchor)return
 const needle='gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);'
 if(mat.vertexShader.split(needle).length!==2)throw Error('Unexpected sky shader')
 mat.uniforms.skyAnchor={value:new Rp.Vector3(.041203,1.007916,2.480664)}
 mat.vertexShader=mat.vertexShader.replace(needle,'gl_Position=projectionMatrix*viewMatrix*vec4(p+step(.5,star.w)*(cameraPosition-skyAnchor),1.);').replace('void main(){','uniform vec3 skyAnchor;void main(){')
 mat.needsUpdate=true
}
"""
def write(name,actor,sky=True):
 path=Path(name+'.html')
 if path.exists():raise FileExistsError(path)
 raw=viewer[:match.start(1)]+base64.b64encode(actor)+viewer[match.end(1):]
 if sky:
  assert raw.count(b'function Rc(){')==raw.count(b'ja.afterCamera?.(s,')==1
  raw=raw.replace(b'function Rc(){',hook+b'function Rc(){').replace(b'ja.afterCamera?.(s,',b'prepareStudy(s);ja.afterCamera?.(s,')
 path.write_bytes(raw)
 print(name,len(raw),sha(raw))
write('review',combined)
if '--controls' in sys.argv:
 for name,model in [('sky',original),('arm',arm),('gaze',gaze),('chin',chin)]:write(name,model)
 write('baseline',original,False)
print('actor',len(combined)-len(original),sha(combined))
