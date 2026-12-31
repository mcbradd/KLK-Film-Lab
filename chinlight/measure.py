from pathlib import Path
import json,struct,hashlib,numpy as np
from PIL import Image
import io
blob=bytearray(Path('extend30.glb').read_bytes())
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
def mapdata(key):
 image=doc['images'][doc['textures'][mat[key]['index']]['source']]
 view=doc['bufferViews'][image['bufferView']]
 start=28+length+view['byteOffset']
 rgb=np.array(Image.open(io.BytesIO(blob[start:start+view['byteLength']])),dtype=float)
 xy=(uv*rgb.shape[1::-1]).astype(int)%rgb.shape[1::-1]
 return rgb[xy[:,1],xy[:,0]]
texture=mapdata('pbrMetallicRoughness') if False else None
mat['baseColorTexture']=mat['pbrMetallicRoughness']['baseColorTexture']
tex=mapdata('baseColorTexture')
normtex=mapdata('normalTexture')
pairs=np.array([q for k in region for q in combinations(np.flatnonzero(idx==k),2)])

vertices=np.flatnonzero(active)
full=np.unique(np.r_[vertices,tri[faces].ravel()])
weights=matrices[:,:,:3,:3]
M=np.einsum('vk,tkij->tvij',w2[full],weights)
a=np.column_stack((p[full],np.ones(len(full))))
x=np.einsum('vk,tkij,vj->tvi',w2[full],matrices,a)
localfaces=np.searchsorted(full,tri[faces])
face=x[:,localfaces]
area=np.cross(face[:,:,1]-face[:,:,0],face[:,:,2]-face[:,:,0])
sumN=np.zeros((1441,len(region),3))
for j in range(3):
 for k,v in enumerate(idx[tri[faces,j]]):
  if v in region:sumN[:,np.searchsorted(region,v)]+=area[:,k]
target=unit(sumN)
old=normal[vertices]
fidx=np.searchsorted(full,vertices)
localM=M[:,fidx]
groups=np.searchsorted(region,idx[vertices])
A=localM.transpose(0,1,3,2)
gain=np.linalg.solve(np.mean(A[::4]@localM[::4],axis=0),np.mean(A[::4]@target[::4,groups,:,None],axis=0))[...,0]
gain=unit(gain)
def test(tag,s):
 pred=unit(np.einsum('tvij,vj->tvi',localM,s))
 errors=angles(pred,target[:,groups])
 lookup=np.full(len(p),-1)
 lookup[vertices]=np.arange(len(vertices))
 seam=angles(pred[:,lookup[pairs[:,0]]],pred[:,lookup[pairs[:,1]]])
 faceNormal=unit(area)
 faceIdx=np.flatnonzero(np.isin(tri[faces],vertices).all(1))
 dots=np.sum(pred[:,lookup[tri[faces[faceIdx]]]]*faceNormal[:,faceIdx,None],axis=-1)
 print(tag,'errors',np.round(np.percentile(errors,[50,95,100]),3),'285',np.round(np.percentile(errors[1140],[50,95,100]),3),'seam',np.round(np.percentile(seam,[50,95,100]),3),'flips',np.sum(dots<0),'normal change',np.round(np.max(angles(s,old)),2))
 return dict(name=tag,changed=int(np.any(s!=old,axis=1).sum()),errors=np.percentile(errors,[50,95,100]).tolist(),at285=np.percentile(errors[1140],[50,95,100]).tolist(),seamMax=float(seam.max()),opposed=int(np.sum(dots<0)))


sx=old.copy()
sx[np.isin(vertices,pairs)]=gain[np.isin(vertices,pairs)]
rows=[test('original',old),test('normals',gain.astype('f4')),test('seams',sx.astype('f4'))]
for name,values in [('normals',gain),('seams',sx)]:
 normal[vertices]=values.astype('f4')
 Path(name+'.glb').write_bytes(blob)
normal[vertices]=old

v,M=pose(285)
skinned=unit(np.einsum('vij,vj->vi',M,normal))
def mapped(face,i):
 ids=tri[face]
 p0,p1,p2=v[ids]
 a,b,c=uv[ids]
 e=np.stack([p1-p0,p2-p0],axis=1)
 t=e@np.linalg.inv(np.stack([b-a,c-a],axis=1))
 n=skinned[i]
 tangent=unit(t[:,0]-n*np.dot(t[:,0],n))
 bitan=unit(t[:,1]-n*np.dot(t[:,1],n))
 sample=normtex[i]/127.5-1
 return unit(n*sample[2]+.79*(tangent*sample[0]+bitan*sample[1]))

tangent=[]
for left,right,a,b in [(10768,10770,8123,8122),(10768,10770,8066,8064),(10760,10764,8067,8065),(10760,10764,8061,8057)]:
 tangent.append([left,right,a,b,float(angles(skinned[a],skinned[b])),float(angles(mapped(left,a),mapped(right,b)))])
data=dict(rows=rows,tangent=tangent,poses=1441,locations=len(region),pairs=len(pairs),maxTintDelta=float(np.max(abs(color[pairs[:,0]].astype(float)-color[pairs[:,1]]))))
Path('samples.mjs').write_text('export default '+json.dumps(data,allow_nan=False)+'\n')
