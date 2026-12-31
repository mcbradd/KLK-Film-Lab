import numpy as np,json
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
from pathlib import Path
d=json.load(open('head.json'))
p=np.array(d['p'])*1000
references={
 'Start':[[295,363],[590,285],[475,507],[515,612],[550,720]],
 'Final':[[271,305],[507,251],[416,428],[433,512],[445,608]],
 'Mid':[[298,217],[489,181],[408,321],[420,390],[434,464]]}
def relative(a):
 x,y=a[:2]
 v=y-x
 unit=v/np.linalg.norm(v)
 return (a-(x+y)/2)@np.array([unit,[-unit[1],unit[0]]]).T/np.linalg.norm(v)
def features(frame):
 q=np.array(frame['pos']).reshape(-1,3)*1000
 v=np.array(frame['blockers'][0]['points']).reshape(-1,3)*1000
 eyes=[q[np.argmin(np.linalg.norm(p[:,:2]-[x,y],axis=1))] for x,y in [(-42.68,1535.77),(23.18,1537.37)]]
 def point(x,y,z):
    return v[np.argmin(np.linalg.norm(v-[x,y,z],axis=1))]
 return np.array(eyes+[point(-7,1501,92),point(-6,1474,73),point(-6,1445,59)])
def normalized(a):
 return relative(a*np.array([1,-1]))
def project(x,angles):
 R=Rotation.from_euler('yx',angles,degrees=True).as_matrix()
 return normalized((x@R.T)[:,:2])
def fit(a,y):
 def errors(x):
    return (project(a,x)[2:4]-y[2:4]).ravel()
 opt=least_squares(errors,[0,0],bounds=[[-25,-35],[25,35]])
 return opt.x,project(a,opt.x)

import hashlib,struct,os
def geom(name):
 b=(Path(os.environ['CAST_DIRECTORY'])/(name+'.glb')).read_bytes()
 n=struct.unpack_from('<I',b,12)[0]
 d=json.loads(b[20:n+20])
 def accessor(i):
  a=d['accessors'][i];v=d['bufferViews'][a['bufferView']]
  off=n+28+v.get('byteOffset',0)+a.get('byteOffset',0)
  assert not v.get('byteStride')
  size={'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]*{'5126':4,'5121':1,'5123':2}[str(a['componentType'])]
  return hashlib.sha256(b[off:off+size*a['count']]).hexdigest()
 return {m['name']:{k:accessor(v) for k,v in m['primitives'][0]['attributes'].items() if k in ['POSITION','JOINTS_0','WEIGHTS_0']} for m in d['meshes'] if m['name'].startswith('Shared')}
g=[geom(n) for n in ['Start','Mid','Final']]
print('same shared',g[0]==g[1]==g[2],list(g[0]))
refs=[np.array(references[n],float) for n in ['Start','Mid','Final']]
meshes=[features(r) for r in d['frames']]
def heldout(ann):
 targets=[relative(a) for a in ann]
 angles=[fit(meshes[i],targets[i])[0] for i in [0,2]]
 angle=np.mean(angles,axis=0)
 pred=[project(a,angle) for a in meshes]
 err=np.array([np.linalg.norm(r[2:]-p[2:],axis=1) for r,p in zip(targets,pred)])
 return angle,err,targets,pred
angle,err,target,pred=heldout(refs)
print('angles',angle,'errs',err)
print('mid signed',pred[1][2:]-target[1][2:])
print('reference values',np.array(target)[:,2:])
rng=np.random.default_rng(389)
sims=np.array([heldout([a+rng.uniform(-6,6,a.shape) for a in refs])[1] for _ in range(250)])
interval=np.quantile(sims,[.05,.95],axis=0)
print('uncertainty',interval)

out=dict(shared=g[0]==g[1]==g[2],angles=angle.tolist(),rows=[dict(look=key,frame=frame['f'],error=err[i].tolist(),reference=target[i][2:].tolist(),projected=pred[i][2:].tolist(),range90=interval[:,i].tolist()) for i,(key,frame) in enumerate(zip(['Start','Mid','Final'],d['frames']))])
Path('trace.json').write_text(json.dumps(out,indent=2))
