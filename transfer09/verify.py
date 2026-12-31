"""CPU-only check of the two local meshes against a sampled GLB deformation. No saves."""
import bpy,json,hashlib,os
from mathutils import Matrix,Vector
from pathlib import Path
root=Path(__file__).resolve().parent
scratch=json.loads((root/'checks.json').read_text())
result=json.loads((root/'measurements.json').read_text())
source=Path(os.environ.get('STUDIO_DIRECTORY',root.parent/'rig09'))
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert digest(Path(bpy.data.filepath))==result['hashes']['blend']
mesh=next(o for o in bpy.context.scene.objects if o.type=='MESH')
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
def check(label):
    assert len(mesh.data.vertices)==17908
    rows=[]
    convert=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
    for sample in scratch['samples']:
        for name,m in sample['transforms'].items():
            if name=='neutral_bone' and label=='trial':continue
            bone=arm.pose.bones[name]
            deformation=convert@Matrix(m+[[0,0,0,1]])@convert.inverted()
            bone.matrix=arm.matrix_world.inverted()@deformation@arm.matrix_world@bone.bone.matrix_local
            bpy.context.view_layer.update()
        obj=mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
        errors=[]
        for k,index in enumerate(scratch['selection']):
            expected=convert@Vector(sample[label][k])
            actual=obj.matrix_world@obj.data.vertices[index].co
            errors.append((actual-expected).length*1000)
        rows.append([sample['frame'],max(errors)])
    return rows
out={'trial':check('trial')}
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source/'1.glb'))
mesh=next(o for o in bpy.context.scene.objects if o.type=='MESH')
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
out['original']=check('original')
print(out)
(root/'verification.json').write_text(json.dumps(out,indent=2))
