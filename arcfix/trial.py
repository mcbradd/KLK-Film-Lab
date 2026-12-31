from data import *
from scipy.spatial.transform import Rotation
from scipy.optimize import minimize
from itertools import product
import sys

from geometry import hits
upper=bones.index('mixamorigLeftArm')
lower=bones.index('mixamorigLeftForeArm')
def cross(xx,ff):
 a,b,c=xx[:,ff].transpose(2,0,1,3)
 return np.cross(b-a,c-a)
def unit(a):return a/np.linalg.norm(a,axis=-1,keepdims=True)
def normal(y,ff,expectedOnly=False):
 q=Rotation.from_matrix(m[:,:,:3,:3].reshape(-1,3,3)).as_quat().reshape(513,-1,4)
 ref=unit(cross(rest[None],ff))[0]
 expected=np.zeros((513,len(ff),3))
 for j in range(3):
  weights=[d['weights'][i] for i in ff[:,j]]
  anchor=q[:,[w[0][0] for w in weights]]
  value=np.zeros_like(anchor)
  for k in range(4):
   v=q[:,[w[k][0] if len(w)>k else 0 for w in weights]]
   w=np.array([w[k][1] if len(w)>k else 0 for w in weights])
   value+=v*(np.sign((anchor*v).sum(2))*w)[...,None]
  value=unit(value)
  expected+=Rotation.from_quat(value.reshape(-1,4)).apply(np.tile(ref,(513,1))).reshape(513,-1,3)
 if expectedOnly:return unit(expected)
 return (unit(cross(y,ff))*unit(expected)).sum(2)
def pairs(y,ids):
 changed=np.flatnonzero(np.isin(tri,ids).any(1))
 weld=np.unique(np.round(rest,5),axis=0,return_inverse=True)[1].ravel()
 out=set()
 for t,xx in enumerate(y):
  c=xx[tri]
  low=c.min(1);high=c.max(1)
  nearby=np.flatnonzero(((low<=high[changed].max(0))&(high>=low[changed].min(0))).all(1))
  i,j=np.where(((low[changed,None]<=high[nearby])&(high[changed,None]>=low[nearby])).all(2))
  i=changed[i];j=nearby[j]
  valid=~(weld[tri[i]][:,:,None]==weld[tri[j]][:,None,:]).any((1,2))
  i=i[valid];j=j[valid]
  hit=hits(c[i],c[j])[1]|hits(c[j],c[i])[1]
  out.update((t,min(a,b),max(a,b)) for a,b in zip(i[hit],j[hit]))
 return out
