from pathlib import Path
import json,struct,hashlib,ctypes as c,os
import numpy as np
from scipy.spatial.transform import Rotation,Slerp
root=Path(__file__).resolve().parent
studio=Path(os.environ.get('STUDIO_DIRECTORY',root.parent/'rig09'))
paths={'armor':studio/'0.glb','uniform':studio/'1.glb','trial':studio/'revision2/uniform-weight-trial.glb',
       'lead':Path(os.environ.get('LEAD_GLB','C:/Projects/DCC/.dcc/movie/r09/tripo/Lead.glb')),'blend':studio/'revision2/uniform-weight-trial.blend'}
hashes={k:hashlib.sha256(v.read_bytes()).hexdigest() for k,v in paths.items()}
expected=['96d9356e8407fa9738dbe20d17adf82a1cc408daf37d59e7cb96a3b51e1f8226','a1a6896bd610f7c606e1775f4ee8fffc953dd7b30d75f0f0fd556a4641c664da','72a32ea184a0dedaa62f9a3293d0f403f30bad6fd584b4acee0ce920f8b497f5','662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7','94702a7af6c979c7303a61c3b32206d99bd2e6d56c1578a90493e5080f83606f']
assert list(hashes.values())==expected
lib=c.CDLL(os.environ.get('MESHOPT_LIBRARY','C:/Program Files/Blender Foundation/Blender 5.2/blender.shared/meshoptimizer.dll'))
dec=lib.meshopt_decodeVertexBuffer
dec.argtypes=[c.c_void_p,c.c_size_t,c.c_size_t,c.c_void_p,c.c_size_t]
class GLB:
 def __init__(self,path):
  b=path.read_bytes();n=struct.unpack_from('<I',b,12)[0]
  self.doc=json.loads(b[20:20+n]);self.blob=b[28+n:]
  self.skin=self.doc['skins'][0]
  self.names=[self.doc['nodes'][i]['name'] for i in self.skin['joints']]
  self.parents={j:i for i,v in enumerate(self.doc['nodes']) for j in v.get('children',[])}
 def read(self,i):
  a=self.doc['accessors'][i];v=self.doc['bufferViews'][a['bufferView']]
  dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
  size={'MAT4':16,'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
  ext=v.get('extensions',{}).get('EXT_meshopt_compression')
  if ext:
   assert ext['mode']=='ATTRIBUTES' and ext.get('filter','NONE') in ['NONE','EXPONENTIAL']
   payload=self.blob[ext['byteOffset']:ext['byteOffset']+ext['byteLength']]
   out=c.create_string_buffer(ext['count']*ext['byteStride'])
   assert dec(out,ext['count'],ext['byteStride'],payload,len(payload))==0
   if ext.get('filter')=='EXPONENTIAL':
    solve=lib.meshopt_decodeFilterExp
    solve.argtypes=[c.c_void_p,c.c_size_t,c.c_size_t]
    solve(out,ext['count'],ext['byteStride'])
   data=out;offset=a.get('byteOffset',0)
  else:
   data=self.blob;offset=v.get('byteOffset',0)+a.get('byteOffset',0)
  arr=np.frombuffer(data,dtype=dtype,count=a['count']*size,offset=offset).reshape(a['count'],size)
  if a.get('normalized'):arr=arr.astype(float)/np.iinfo(dtype).max
  return arr
 def triangles(self):
  primitive=self.doc['meshes'][0]['primitives'][0]
  a=self.doc['accessors'][primitive['indices']]
  v=self.doc['bufferViews'][a['bufferView']]
  if 'extensions' not in v:return self.read(primitive['indices']).reshape(-1,3)
  ext=v['extensions']['EXT_meshopt_compression']
  assert ext['mode']=='TRIANGLES' and ext['byteStride']==2
  payload=self.blob[ext['byteOffset']:ext['byteOffset']+ext['byteLength']]
  out=c.create_string_buffer(ext['count']*ext['byteStride'])
  decode=lib.meshopt_decodeIndexBuffer
  decode.argtypes=dec.argtypes
  assert decode(out,ext['count'],ext['byteStride'],payload,len(payload))==0
  return np.frombuffer(out,dtype='<u2').reshape(-1,3)
 def bind(self):
  return np.linalg.inv(self.read(self.skin['inverseBindMatrices']).astype(float).reshape(-1,4,4).transpose(0,2,1))
 def geometry(self):
  attr=self.doc['meshes'][0]['primitives'][0]['attributes']
  return tuple(self.read(attr[key]) for key in ['POSITION','JOINTS_0','WEIGHTS_0'])
 def world(self,i):
  node=self.doc['nodes'][i]
  m=np.eye(4);m[:3,:3]=Rotation.from_quat(node.get('rotation',[0,0,0,1])).as_matrix()*node.get('scale',[1,1,1]);m[:3,3]=node.get('translation',0)
  return self.world(self.parents[i])@m if i in self.parents else m
if __name__=='__main__':
 for key in ['armor','uniform','trial','lead']:
  glb=GLB(paths[key]);print(key,len(glb.names),np.max(np.abs(glb.bind()-np.array([glb.world(i) for i in glb.skin['joints']]))))
  if key!='lead':
   p,j,w=glb.geometry()
   print(p.shape,w.shape,glb.names[:2])
