from pathlib import Path
import json,struct,hashlib,os
import numpy as np
from scipy.spatial.transform import Rotation,Slerp
root=Path(os.environ['EXPOSED_RUN_DIR'])
studio=Path(os.environ['STUDIO_DIRECTORY'])
paths={'armor':studio/'0.glb',
       'lead':Path(os.environ['LEAD_GLB'])}
hashes={k:hashlib.sha256(v.read_bytes()).hexdigest() for k,v in paths.items()}
expected=['96d9356e8407fa9738dbe20d17adf82a1cc408daf37d59e7cb96a3b51e1f8226',

          '662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7']
assert list(hashes.values())==expected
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
   data=(root/f'view-{a["bufferView"]}.bin').read_bytes()
   offset=a.get('byteOffset',0)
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
  return np.frombuffer((root/f'view-{a["bufferView"]}.bin').read_bytes(),dtype='<u2').reshape(-1,3)
 def bind(self):
  return np.linalg.inv(self.read(self.skin['inverseBindMatrices']).astype(float).reshape(-1,4,4).transpose(0,2,1))
 def geometry(self):
  attr=self.doc['meshes'][0]['primitives'][0]['attributes']
  return tuple(self.read(attr[key]) for key in ['POSITION','JOINTS_0','WEIGHTS_0'])
 def world(self,i):
  node=self.doc['nodes'][i]
  m=np.eye(4);m[:3,:3]=Rotation.from_quat(node.get('rotation',[0,0,0,1])).as_matrix()*node.get('scale',[1,1,1]);m[:3,3]=node.get('translation',0)
  return self.world(self.parents[i])@m if i in self.parents else m
