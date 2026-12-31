from pathlib import Path
import bpy,hashlib,math,json,numpy as np,sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree as Tree
root=Path(__file__).resolve().parent
source=Path(bpy.data.filepath)
digest=hashlib.sha256(source.read_bytes()).hexdigest()
assert digest=='7dbff29e62b56fee556ac509433f756eccdecca2b1842e49e65c7c22021bd84f'
scene=bpy.context.scene
dg=bpy.context.evaluated_depsgraph_get()
names=['Shared | Tripo portrait','Start | Tripo 1','Shared | Strands']
objects=[scene.objects[k] for k in names]
def geo(o):
 obj=o.evaluated_get(dg)
 a=np.empty(len(obj.data.vertices)*3,dtype='f')
 obj.data.vertices.foreach_get('co',a)
 w=np.array(obj.matrix_world)
 return a.reshape(-1,3)@w[:3,:3].T+w[:3,3]
def faces(o):
 o.data.calc_loop_triangles()
 a=np.empty(len(o.data.loop_triangles)*3,dtype='i')
 o.data.loop_triangles.foreach_get('vertices',a)
 return a.reshape(-1,3)
def dominant(o):
 groups={g.index:g.name.split(':')[-1] for g in o.vertex_groups}
 return [groups[max(v.groups,key=lambda x:x.weight).group] if v.groups else '-' for v in o.data.vertices]
def classification(k):
 if not k.startswith(('Left','Right')):return 0
 if 'Arm' in k:return 1
 if 'Hand' in k:return 2
 if 'Shoulder' in k:return 3
 return 0
def tree(v,t):return Tree.FromPolygons(v.tolist(),t.tolist(),all_triangles=True)
tri=[faces(o) for o in objects]
groups=[dominant(o) for o in objects]
tags=np.max(np.array([classification(k) for k in groups[1]])[tri[1]],axis=1)
shoulder=np.flatnonzero(tags==3)
def sample(f):
 scene.frame_set(int(f)+1,subframe=f%1)
 verts=[geo(o) for o in objects]
 t=tree(verts[0],tri[0])
 pairs=[(i,shoulder[j]) for i,j in t.overlap(tree(verts[1],tri[1][shoulder]))]
 return verts,pairs
if __name__=='__main__':
 v,p=sample(33)
 print('pairs',p)
 print('camera',scene.camera,scene.camera.matrix_world)
 for k in range(2):
  for i in sorted(set(a[k] for a in p)):
   ids=tri[k][i]
   print(k,i,ids,[groups[k][j] for j in ids],np.round(v[k][ids],5).tolist())
