import json,struct,numpy as np,zipfile,hashlib,pathlib,os
from pathlib import Path
from scipy.spatial.transform import Rotation,Slerp
root=Path(__file__).resolve().parent
def read(b):
 n=struct.unpack_from('<I',b,12)[0];doc=json.loads(b[20:20+n])
 m=next(m for m in doc['meshes'] if m['name']=='Start | Tripo 1')
 def arr(k):
  a=doc['accessors'][k];v=doc['bufferViews'][a['bufferView']]
  assert not v.get('byteStride')
  offset=28+n+v.get('byteOffset',0)+a.get('byteOffset',0)
  cols={'VEC3':3,'VEC4':4,'SCALAR':1,'MAT4':16}[a['type']]
  return np.frombuffer(b,dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']],count=a['count']*cols,offset=offset).reshape(a['count'],cols)
 prim=m['primitives'][0]
 skin=doc['skins'][0]
 names=np.array([doc['nodes'][k]['name'].split(':')[-1] for k in skin['joints']])
 joint=arr(prim['attributes']['JOINTS_0'])
 return dict(hash=hashlib.sha256(b).hexdigest(),doc=doc,read=arr,skin=skin,names=names,
  pos=arr(prim['attributes']['POSITION']),faces=arr(prim['indices']).reshape(-1,3),joint=joint,
  weights=arr(prim['attributes']['WEIGHTS_0']),labels=names[joint])
old=read(zipfile.ZipFile(os.environ['R06_ZIP']).read('tripo/Lead.glb'))
new=read(Path(os.environ['R09_GLB']).read_bytes())
assert old['hash']=='7cbf9fa56b160e9d2d6db5af0505e09fa8d61e2a46d00fd2e80e51877bc398cc'
assert new['hash']=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'
assert all(np.array_equal(old[key],new[key]) for key in ['faces','pos','weights'])
assert np.array_equal(old['labels'][old['weights']>0],new['labels'][new['weights']>0])
dominant=new['labels'][np.arange(len(new['pos'])),new['weights'].argmax(axis=1)]
faces=new['faces']
thumb=2864
marker=np.array([5249,2213,2210])
bary=np.array([.8841709722889667,.11582902771103333,0])
assert dominant[thumb]=='RightHandThumb3' and np.all(dominant[marker]=='LeftForeArm')
assert np.any(np.all(faces==marker,axis=1))
def mask(prefixes):
 return np.any([np.char.startswith(dominant,p) for p in prefixes],axis=0)
right=mask(['RightHand'])
left=mask(['LeftHand','LeftForeArm'])
leftCuff=dominant=='LeftForeArm'
right_faces=faces[np.all(right[faces],axis=1)]
left_faces=faces[np.all(left[faces],axis=1)]
cuff_faces=faces[np.all(leftCuff[faces],axis=1)]
if __name__=='__main__':
 print(len(right_faces),len(left_faces),len(cuff_faces),dominant[marker])
 print('nodes',[(i,n['name']) for i,n in enumerate(new['doc']['nodes']) if any(k in n['name'].lower() for k in ['trigger','glove','cuff','switch'])])
