"""CPU validation in a clean Blender session, no edits saved."""
import bpy,json,hashlib,numpy as np
from pathlib import Path
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
root=Path(__file__).resolve().parent
trace=json.loads((root/'trace.json').read_text())
probe=json.loads((root/'checks.json').read_text())
assert hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest()==trace['saved']['blend']
def evaluate():
 mesh=next(o for o in bpy.context.scene.objects if o.type=='MESH')
 arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
 convert=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
 rest=np.array([mesh.matrix_world@v.co for v in mesh.data.vertices])
 # Match the closest rest point and use the exported local triangle indices.
 indices=[]
 for p in probe['rest']:
  v=convert@Vector(p)
  distances=np.linalg.norm(rest-np.asarray(v),axis=1)
  assert distances.min()<1e-6
  indices.append(int(np.argmin(distances)))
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
     tree1=BVHTree.FromPolygons(actual.tolist(),faces[:probe['patchSize']].tolist(),all_triangles=True)
     tree2=BVHTree.FromPolygons(actual.tolist(),faces[probe['patchSize']:].tolist(),all_triangles=True)
     hits=tree1.overlap(tree2)
     count=len(hits)
     hits=[(i,j) for i,j in hits if not any(np.linalg.norm(rest[indices[x]]-rest[indices[y]])<1e-6 for x in faces[i] for y in faces[probe['patchSize']+j])]
     cases.append(dict(frame=sample['frame'],maxMM=float(err.max()),pairs=len(hits),excludedAdjacent=count-len(hits)))
 return cases
source=evaluate()
glb=Path(bpy.data.filepath).with_suffix('.glb')
assert hashlib.sha256(glb.read_bytes()).hexdigest()==trace['saved']['glb']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb),import_pack_images=True)
reimport=evaluate()
assert all(row['pairs']==0 for row in source+reimport)
(root/'verify.json').write_text(json.dumps(dict(blend=source,glb=reimport),indent=2))
