"""CPU validation in a clean Blender session, no edits saved."""
import bpy,json,hashlib,numpy as np
from pathlib import Path
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
root=Path(__file__).resolve().parent
trace=json.loads((root/'trace.json').read_text())
probe=json.loads((root/'checks.json').read_text())
assert hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest()==trace['hashes']['blend']
mesh=next(o for o in bpy.context.scene.objects if o.type=='MESH')
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
convert=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
rest=np.array([mesh.matrix_world@v.co for v in mesh.data.vertices])
# Resolve duplicated points by matching triangle sets in the local neighborhood.
indices=[]
for p in probe['rest']:
 v=convert@Vector(p)
 distances=np.linalg.norm(rest-np.asarray(v),axis=1)
 assert distances.min()<1e-6
 indices.append(int(np.argmin(distances)))
affected={}
for raw,weight in zip(probe['position'],probe['weight']):
 v=convert@Vector(raw)
 for i in np.flatnonzero(np.linalg.norm(rest-np.asarray(v),axis=1)<1e-6):
  affected[int(i)]=weight
original={i:mesh.data.vertices[i].co.copy() for i in affected}
shift=mesh.matrix_world.to_3x3().inverted()@(convert@Vector(probe['delta']))/1000
cases=[]
for sample in probe['samples']:
    for name,m in sample['transforms'].items():
        bone=arm.pose.bones[name]
        deformation=convert@Matrix(m+[[0,0,0,1]])@convert.inverted()
        bone.matrix=arm.matrix_world.inverted()@deformation@arm.matrix_world@bone.bone.matrix_local
        bpy.context.view_layer.update()
    obj=mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
    actual=np.array([obj.matrix_world@obj.data.vertices[i].co for i in indices])
    target=np.array([convert@Vector(p) for p in sample['coords']])
    err=np.linalg.norm(actual*1000-target,axis=1)
    faces=np.searchsorted(probe['indices'],probe['faces'])
    tree1=BVHTree.FromPolygons(actual.tolist(),faces[:6].tolist(),all_triangles=True)
    tree2=BVHTree.FromPolygons(actual.tolist(),faces[6:].tolist(),all_triangles=True)
    hits=tree1.overlap(tree2)
    for i,base in original.items():mesh.data.vertices[i].co=base+shift*affected[i]
    mesh.data.update()
    bpy.context.view_layer.update()
    obj=mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
    revised=np.array([obj.matrix_world@obj.data.vertices[i].co for i in indices])
    updated=BVHTree.FromPolygons(revised.tolist(),faces[:6].tolist(),all_triangles=True)
    other=BVHTree.FromPolygons(revised.tolist(),faces[6:].tolist(),all_triangles=True)
    cases.append(dict(frame=sample['frame'],maxMM=float(err.max()),before=len(hits),after=len(updated.overlap(other))))
    for i,base in original.items():mesh.data.vertices[i].co=base
    mesh.data.update();bpy.context.view_layer.update()
print(cases)
(root/'verify.json').write_text(json.dumps(cases,indent=2))
