from pathlib import Path
import json,struct,hashlib,numpy as np
from PIL import Image
import io
blob=bytearray(Path('seams.glb').read_bytes())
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
joint=read('JOINTS_0')
weight=read('WEIGHTS_0')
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
def unit(v):return v/np.maximum(1.e-10,np.linalg.norm(v,axis=-1,keepdims=True))
def angles(a,b):return np.degrees(np.arccos(np.clip(np.sum(unit(a)*unit(b),axis=-1),-1,1)))

blob2=blob
acc=doc['accessors'][prim['attributes']['NORMAL']]
view=doc['bufferViews'][acc['bufferView']]
base=np.frombuffer(blob2,dtype='<f4',offset=28+length+view['byteOffset'],count=3*len(p)).reshape(-1,3)
ids=np.flatnonzero(np.isin(idx,idx[[8014,7999]]))
faces=np.flatnonzero(np.isin(idx[tri],idx[ids]).any(1))
local=np.unique(tri[faces])
W=np.einsum('vk,tkij->tvij',w2[local],matrices)
x=np.einsum('tvij,vj->tvi',W,np.c_[p[local],np.ones(len(local))])
F=np.searchsorted(local,tri[faces])
c=x[:,F]
N=np.cross(c[:,:,1]-c[:,:,0],c[:,:,2]-c[:,:,0])
def assess(normal):
    errors=[];spread=[];bad=0
    for i in [8014,7999]:
        group=np.flatnonzero(idx==idx[i])
        incident=np.flatnonzero(np.isin(idx[tri[faces]],idx[i]).any(1))
        target=unit(N[:,incident].sum(1))
        basis=W[:,np.searchsorted(local,group),:,:3]
        pred=unit(np.einsum('tvij,vj->tvi',basis,normal[group]))
        errors.append(angles(pred,target[:,None,:]))
        spread.append(angles(pred[:,:,None,:],pred[:,None,:,:]))
        dots=(pred[:,:,None,:]*unit(N[:,incident])[:,None,:,:]).sum(-1)
        bad+=np.count_nonzero(dots<0)
    return dict(maxSplit=float(max(a.max() for a in spread)),meanError=float(np.mean(np.concatenate(errors,axis=1))),peakError=float(max(a.max() for a in errors)),opposed=int(bad))
before=assess(base)
trial=base.copy()
for i in [8014,7999]:
    group=np.flatnonzero(idx==idx[i])
    incident=np.flatnonzero(np.isin(idx[tri[faces]],idx[i]).any(1))
    target=unit(N[:,incident].sum(1))
    basis=W[:,np.searchsorted(local,group[0]),:,:3]
    coeff=np.linalg.lstsq(basis.reshape(-1,3),target.ravel(),rcond=None)[0]
    trial[group]=unit(coeff)
    print(i,'change',np.round(angles(trial[group],base[group]),2))
after=assess(trial)
print('before',before,'after',after)
base[ids]=trial[ids]
assert len(ids)==10
Path('join.glb').write_bytes(blob2)

def project(points):
    a=np.deg2rad(-25)
    eye=np.array([-6,1448,10])+730*np.array([0,np.sin(a),np.cos(a)])
    q=points-eye
    r=np.array([0,np.cos(a),-np.sin(a)])
    z=-np.array([0,np.sin(a),np.cos(a)])
    scale=540/np.tan(np.deg2rad(13.5))/(q@z)
    return np.c_[960+q[:,0]*scale,540-q@r*scale]
points=np.einsum('vk,kij,vj->vi',w2,matrices[1140],np.c_[p,np.ones(len(p))])
landmarks=[8023,8018,8014,7999,7897]
positions=project(points[landmarks])
pairs=[]
for left,right in zip(landmarks,landmarks[1:]):
    pair=np.flatnonzero(np.isin(idx[tri],idx[[left,right]]).sum(1)==2)
    pairs.append(pair.tolist())
assert np.all(np.isfinite(positions))
assert not np.any(np.isin(np.round(p[ids,1],3),[1407,1417,1424,1432]))
shell=np.isin(np.round(p[:,1],3),[1407,1417,1424,1432])
shellFaces=np.flatnonzero(shell[tri].all(1))
assert len(shellFaces)==240
shellIds=np.unique(tri[shellFaces])
shellGroups=np.unique(idx[shellIds])
splits=[]
for k in shellGroups:
    samples=base[idx==k]
    splits.append(float(np.max(angles(samples[:,None],samples[None,:]))))
shellStats=dict(faces=len(shellFaces),records=len(shellIds),maxSplit=float(max(splits)))
Path('trace.json').write_text(json.dumps(dict(before=before,after=after,ids=ids.tolist(),frames=1441,sha256=hashlib.sha256(blob2).hexdigest(),shell=shellStats,projection=positions.tolist(),triangles=pairs),indent=2))
