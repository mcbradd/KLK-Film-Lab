from pathlib import Path
import json,struct,hashlib,numpy as np
from PIL import Image
import io
import base64,re,os
file=Path(os.environ['FILM_ROOT'])/'Senketsu-09.html'
blob=bytearray(base64.b64decode(re.search('data-resource="film">([^<]+)',file.read_text('utf8'))[1]))
print(hashlib.sha256(blob).hexdigest())
length=struct.unpack_from('<I',blob,12)[0]
doc=json.loads(blob[20:20+length])
mesh=next(m for m in doc['meshes'] if m['name']=='Shared | Tripo portrait')
prim=mesh['primitives'][0]
def read(key):
 acc=doc['accessors'][prim['attributes'][key]]
 view=doc['bufferViews'][acc['bufferView']]
 types={5121:'u1',5123:'<u2',5126:'<f4'}
 return np.frombuffer(blob,types[acc['componentType']],offset=28+length+view.get('byteOffset',0)+acc.get('byteOffset',0),count=acc['count']*{'VEC2':2,'VEC3':3,'VEC4':4}[acc['type']]).reshape(acc['count'],-1)
normal=read('NORMAL')
uv=read('TEXCOORD_0')
color=read('COLOR_0')
joint=read('JOINTS_0')
weight=read('WEIGHTS_0')
mat=doc['materials'][prim['material']]
print(mat)


ids=np.array([11222,11215,12443,11282])

a=doc['accessors'][prim['indices']]
view=doc['bufferViews'][a['bufferView']]
assert a['componentType']==5123 and a['count']==46206
assert view['byteLength']==a['count']*2
tri=np.frombuffer(blob,dtype='<u2',offset=28+length+view['byteOffset'],count=a['count']).reshape(-1,3)
def check(faces):
  a,b,c=uv[faces].transpose(1,0,2)
  det=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b[:,1]-a[:,1])*(c[:,0]-a[:,0])
  return det.astype(float).tolist()
A=ids[[[0,2,1],[0,3,2]]]
B=ids[[[1,3,2],[1,0,3]]]
neighbor=tri[np.isin(tri,ids).sum(1)>=2]
assert all(x<0 for x in check(B)+check(neighbor))
assert any(x>0 for x in check(A))
payload=bytearray(blob[28+length:])
start=len(payload)
payload.extend(np.vstack([tri,B]).astype('<u2').tobytes())
view['byteOffset']=start
view['byteLength']+=12
a['count']+=6
doc['buffers'][0]['byteLength']=len(payload)
j=json.dumps(doc,separators=(',',':')).encode()
j+=b' '*(-len(j)%4)
body=struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(payload),b'BIN\x00')+payload
output=struct.pack('<4sII',b'glTF',2,len(body)+12)+body
Path('B.glb').write_bytes(output)
result=dict(uvA=check(A),uvB=check(B),neighbor=check(neighbor),added=2,vertices=len(normal),sha256=hashlib.sha256(output).hexdigest())
Path('build.json').write_text(json.dumps(result,indent=2))
print(result)
