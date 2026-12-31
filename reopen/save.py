"""Use a fresh output folder. Run in Blender 5.2 on the previous editable trial."""
import bpy,hashlib,json,os,numpy as np
from pathlib import Path
from mathutils import Matrix,Vector
root=Path(__file__).resolve().parent
work=Path(os.environ['OUTPUT_DIR'])
source=Path(bpy.data.filepath)
probe=json.loads(Path(root/'field.json').read_text())
digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert digest(source)=='94702a7af6c979c7303a61c3b32206d99bd2e6d56c1578a90493e5080f83606f'
work.mkdir(parents=True,exist_ok=True)
blend=work/'uniform-neck-trial.blend'
glb=blend.with_suffix('.glb')
assert not blend.exists() and not glb.exists()
def objects():
    return tuple(next(o for o in bpy.context.scene.objects if o.type==name) for name in ['MESH','ARMATURE'])
def coords(mesh):
    return np.array([mesh.matrix_world@v.co for v in mesh.data.vertices])
def weights(mesh):
    return [[(mesh.vertex_groups[v.group].name,v.weight) for v in p.groups] for p in mesh.data.vertices]
mesh,arm=objects()
base=coords(mesh)
baseWeights=weights(mesh)
assert len(base)==17908 and len(arm.data.bones)==65
convert=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
affected={}
for raw,weight in zip(probe['position'],probe['weight']):
    v=convert@Vector(raw)
    for i in np.flatnonzero(np.linalg.norm(base-np.asarray(v),axis=1)<1e-6):
        if int(i) in affected:assert abs(affected[int(i)]-weight)<1e-6
        affected[int(i)]=weight
assert len(affected)>0
shift=mesh.matrix_world.to_3x3().inverted()@(convert@Vector(probe['delta']))/1000
for i,weight in affected.items():
    mesh.data.vertices[i].co+=shift*weight
mesh.data.update()
bpy.context.view_layer.update()
edited=coords(mesh)
assert weights(mesh)==baseWeights
unchanged=np.delete(edited-base,list(affected),axis=0)
assert not unchanged.any()
bpy.ops.wm.save_as_mainfile(filepath=str(blend),copy=True)
bpy.ops.wm.open_mainfile(filepath=str(blend))
mesh,arm=objects()
assert np.array_equal(coords(mesh),edited)
assert weights(mesh)==baseWeights
assert bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_animations=False,export_yup=True)=={'FINISHED'}
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb),import_pack_images=True)
mesh,arm=objects()
assert len(arm.data.bones)==65
assert not arm.data.bones.get('neutral_bone')
assert digest(source)=='94702a7af6c979c7303a61c3b32206d99bd2e6d56c1578a90493e5080f83606f'
report=dict(source=digest(source),blend=digest(blend),glb=digest(glb),reopened=True,reimported=True,
    changedVertices=len(affected),sourceVertices=len(base),exportVertices=len(mesh.data.vertices),joints=len(arm.data.bones),
    maxMoveMM=float(np.max(np.linalg.norm(edited-base,axis=1))*1000),version=bpy.app.version_string)
print(report)
(root/'saved.json').write_text(json.dumps(report,indent=2))
