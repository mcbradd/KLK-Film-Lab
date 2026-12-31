from pathlib import Path
import json,struct,hashlib,numpy as np
from PIL import Image
import io
blob=bytearray(Path('normals.glb').read_bytes())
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
from scipy.spatial import cKDTree
data=json.load(open('mesh.json'))
p=np.array(data['rest'])
tri=np.array(data['tri']).reshape(-1,3)
w=np.array([[dict(v).get(k,0) for k in ['mixamorigHead','mixamorigNeck','FaceJaw','FaceSmirk']] for v in data['w']])
matrices=np.array(json.load(open('matrices.json'))).reshape(-1,4,4,4).transpose(0,1,3,2)[:,:,:3,:].copy()
matrices[:,:,:,3]*=1000
lookup=[71,70,0,0]
keys=[71,70,75,77]
w2=np.array([np.sum((joint==k)*weight,axis=1) for k in keys]).T

from itertools import combinations
u,first,idx=np.unique(p,axis=0,return_index=True,return_inverse=True)
idx=idx.ravel()
active=np.max(abs(w2-w),axis=1)>1e-6
region=np.unique(idx[active])
faces=np.flatnonzero(np.isin(idx[tri],region).any(1))
local=np.unique(tri[faces])
def unit(v):return v/np.maximum(1.e-10,np.linalg.norm(v,axis=-1,keepdims=True))
def geometry(pos):
 c=pos[tri[faces]]
 n=np.cross(c[:,1]-c[:,0],c[:,2]-c[:,0])
 summed=np.zeros_like(u)
 for k in range(3):np.add.at(summed,idx[tri[faces,k]],n)
 return unit(summed)[idx],unit(n)
def angles(a,b):return np.degrees(np.arccos(np.clip(np.sum(unit(a)*unit(b),axis=-1),-1,1)))
def pose(f):
 M=np.einsum('vk,kij->vij',w2,matrices[f*4])
 x=np.einsum('vij,vj->vi',M,np.c_[p,np.ones(len(p))])
 return x,M[:,:,:3]
from scipy.ndimage import map_coordinates
imgrec=doc['images'][doc['textures'][6]['source']]
view=doc['bufferViews'][imgrec['bufferView']]
start=28+length+view['byteOffset']
image=np.asarray(Image.open(io.BytesIO(blob[start:start+view['byteLength']]))).copy()
base=normal.copy()
links=[(10768,10770,[8123,8066],[8122,8064]),(10760,10764,[8067,8061],[8065,8057])]
def sample(img,uvs):
 coords=(uvs*4096-.5).T[::-1]
 return np.stack([map_coordinates(img[:,:,k],coords,order=1,output=np.float64,mode='nearest') for k in range(3)],axis=1)
def basis(ff,ids,normal,f,ts):
 pos,M=pose(f)
 n=unit(np.einsum('vij,vj->vi',M,normal))
 face=tri[ff]
 a,b,c=pos[face]
 ua,ub,uc=uv[face]
 d=np.stack([b-a,c-a],axis=1)@np.linalg.inv(np.stack([ub-ua,uc-ua],axis=1))
 N=unit((1-ts[:,None])*n[ids[0]]+ts[:,None]*n[ids[1]])
 sign=np.sign(np.sum(np.cross(*d.T)*N,axis=1))[:,None]
 T=np.cross(d[:,1],N)*sign
 B=np.cross(N,d[:,0])*sign
 scale=1/np.maximum(np.linalg.norm(T,axis=1),np.linalg.norm(B,axis=1))
 return np.stack([T*scale[:,None]*.79,B*scale[:,None]*.79,N],axis=2)
def coordinates(ids,ts):
 return (1-ts[:,None])*uv[ids[0]]+ts[:,None]*uv[ids[1]]
def evaluate(tex,normal,frame,ts):
 output=[]
 for left,right,a,b in links:
  maps=[]
  for ff,ids in [(left,a),(right,b)]:
   b0=basis(ff,ids,normal,frame,ts)
   rgba=sample(tex,coordinates(ids,ts))/127.5-1
   mapped=unit((b0@rgba[...,None])[...,0])
   maps.append(mapped)
  output.append(angles(*maps))
 return np.stack(output)
def edit(normal):
 ts=np.linspace(0,1,101)
 edits={}
 for left,right,a,b in links:
  coords=[coordinates(ids,ts) for ids in [a,b]]
  tex=[sample(image,uvs)/127.5-1 for uvs in coords]
  changes=[[],[]]
  for frame in [49,145,268,285,289,310,354]:
   bases=[basis(ff,ids,normal,frame,ts) for ff,ids in [(left,a),(right,b)]]
   mapped=[unit((T@N[...,None])[...,0]) for T,N in zip(bases,tex)]
   shared=unit(mapped[0]+mapped[1])
   for j in range(2):
    target=unit(np.linalg.solve(bases[j],shared[...,None])[...,0])
    changes[j].append((target-tex[j])*127.5)
  for uvs,ds in zip(coords,changes):
   correction=np.mean(ds,axis=0)
   start,end=uvs[[0,-1]]*4096-.5
   span=end-start
   lo=np.floor(np.minimum(start,end)-3).astype(int)
   hi=np.ceil(np.maximum(start,end)+3).astype(int)
   for y in range(lo[1],hi[1]+1):
    for x in range(lo[0],hi[0]+1):
     t=np.clip(np.dot([x,y]-start,span)/np.dot(span,span),0,1)
     distance=np.linalg.norm([x,y]-start-span*t)
     if distance>2.5:continue
     q=np.clip((distance-.6)/1.9,0,1)
     blend=1-q*q*(3-2*q)
     delta=np.array([np.interp(t,ts,c) for c in correction.T])
     edits.setdefault((y,x),[]).append((blend,delta))
 out=image.copy()
 for ij,weights in edits.items():
  w=max(v for v,_ in weights)
  delta=np.mean([v for _,v in weights],axis=0)
  out[ij]=np.rint(np.clip(image[ij]+w*delta,0,255))
 return out

tex=edit(base)
delta=np.abs(image.astype(int)-tex).max(2)
yy,xx=np.where(delta)
coords=np.stack([xx+.5,yy+.5],axis=1)/4096
affected=[]
for i,t in enumerate(tri):
 u=uv[t]
 if not np.any(np.all((coords>=u.min(0))&(coords<=u.max(0)),axis=1)):continue
 a,b,c=u
 mat=np.stack([b-a,c-a],axis=1)
 if abs(np.linalg.det(mat))<1e-12:continue
 q=(coords-a)@np.linalg.inv(mat).T
 if np.any((q.min(1)>=0)&(q.sum(1)<=1)):affected.append(i)
assert np.isin(affected,faces).all()
ts=np.linspace(.023,.978,32)
rows=[]
for frame in [0,49,145,268,285,289,310,354]:
 rows.append([frame,*[np.percentile(evaluate(t,base,frame,ts),[50,95,100],axis=1).tolist() for t in [image,tex]]])
mips=[]
for k in [0,1,2,3]:
 if k:
  image0=np.asarray(Image.fromarray(image).resize((4096//2**k,)*2,Image.Resampling.BOX))
  image1=np.asarray(Image.fromarray(tex).resize((4096//2**k,)*2,Image.Resampling.BOX))
 else:image0,image1=image,tex
 def sample(img,uvs):
  coords=(uvs*len(img)-.5).T[::-1]
  return np.stack([map_coordinates(img[:,:,a],coords,order=1,output=np.float64,mode='nearest') for a in range(3)],axis=1)
 mips.append([2**k,*[np.percentile(evaluate(img,base,285,ts),[50,95],axis=1).tolist() for img in [image0,image1]]])
# Local rectangular uploads retain the original decoded texels beyond the two narrow strips.
patches=[]
copy=image.copy()
for side in [xx<3000,(xx>=3000)&(yy<923),(xx>=3000)&(yy>=923)]:
 x0,x1=xx[side].min(),xx[side].max()+1
 y0,y1=yy[side].min(),yy[side].max()+1
 tile=tex[y0:y1,x0:x1]
 rgba=np.concatenate([tile,np.full((*tile.shape[:2],1),255,dtype='u1')],axis=2)
 copy[y0:y1,x0:x1]=rgba[:,:,:3]
 patches.append([int(x0),int(y0),int(x1-x0),int(y1-y0),int(rgba.nbytes)])
 Path('tile'+str(len(patches))+'.rgba').write_bytes(rgba.tobytes())
assert np.array_equal(tex,copy)
result=dict(rows=rows,mips=mips,affected=affected,changed=len(xx),maxChannel=int(delta.max()),patches=patches)
Path('samples.mjs').write_text('export default '+json.dumps(result,allow_nan=False)+'\n')
print(patches)
