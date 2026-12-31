from pathlib import Path
import sys,json
sys.path.insert(0,str(Path(__file__).resolve().parent))
from topology import *
rig=scene.objects['Performer']
actors=[scene.objects[key+' | Tripo 1'] for key in ['Start','Mid','Final']]
btri=[faces(o) for o in actors]
tip=[6562,6563]
peak=33
radii=[0,5,10,16,24,32,44]
sel=np.flatnonzero(dist<max(radii))
edge=np.array([e.vertices[:] for e in head.data.edges])
edge=edge[np.isin(edge,sel).any(axis=1)]
faceset=np.flatnonzero(np.isin(tri[0],sel).any(axis=1))
patch=tri[0][faceset]
seams=np.array([(i,j) for group in vmap.values() for i in group for j in group if i<j and (i in sel or j in sel)])
indices=np.unique(np.r_[edge.ravel(),patch.ravel(),seams.ravel()])
edge=np.searchsorted(indices,edge)
patch=np.searchsorted(indices,patch)
seams=np.searchsorted(indices,seams)
weights=[{head.vertex_groups[g.group].name:g.weight for g in head.data.vertices[i].groups} for i in indices]
def transforms():
 out={}
 for name in set().union(*weights):
  bone=rig.pose.bones[name]
  out[name]=np.array(rig.matrix_world@bone.matrix@bone.bone.matrix_local.inverted()@rig.matrix_world.inverted()@head.matrix_world)[:3,:3]
 return np.array([sum(out[n]*w for n,w in ws.items()) for ws in weights])
def plane(coords):
 face=coords[btri[0][2843]]
 n=np.cross(face[1]-face[0],face[2]-face[0]);n/=np.linalg.norm(n)
 return face[0],n
v,p=sample(33)
origin,n=plane(v[1])
tipIndex=np.searchsorted(indices,tip[0])
delta=np.linalg.solve(transforms()[tipIndex],n*.00135)
def falloff(r):
 if r==0:return (dist[indices]==0).astype(float)
 x=np.clip(dist[indices]/r,0,1)
 return 1-x*x*(3-2*x)
curves=np.array([falloff(r) for r in radii])
