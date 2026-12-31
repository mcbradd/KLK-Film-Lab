"""Run Blender 5.2 --factory-startup -b filament03.blend --python-exit-code 1 -P export.py."""
import bpy, json, hashlib
from pathlib import Path
from array import array

root = Path(__file__).resolve().parent
digest = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
source = Path(bpy.data.filepath)
assert digest(source) == '7dbff29e62b56fee556ac509433f756eccdecca2b1842e49e65c7c22021bd84f'
assert bpy.app.version == (5,2,0)
scene = bpy.context.scene
groom = scene.objects['Shared | Strands']
rig = groom.modifiers['Bob follow'].object
from mathutils import Vector
assert groom.data.shape_keys is None
groom.shape_key_add(name='Basis')
key=groom.shape_key_add(name='Clearance 259',from_mix=False)
for i in range(9):
    start=5604-3*i
    for j in range(start-3,start):
        key.data[j].co+=Vector((0,0,6))*(.001*min(1,(1-i/9)*1.4)**2)
for offset,gain in [(-1.75,0),(-.8,1),(0,1),(.5,0)]:
    key.value=gain
    key.keyframe_insert('value',frame=260+offset)
basis, key = groom.data.shape_keys.key_blocks
assert key.name == 'Clearance 259' and len(basis.data) == 7872
assert scene.render.fps == 24 and scene.render.fps_base == 1
def coordinates(vertices, transform=None):
    result = array('f')
    for vertex in vertices:
        x,y,z = transform @ vertex.co if transform is not None else vertex.co
        result.extend((x,z,-y))
    return result


scene.frame_set(259)
body,=[o for o in scene.objects if o.name.endswith('| Tripo 1') and not o.hide_render]
portrait=scene.objects['Shared | Tripo portrait']
objects=[groom,body,portrait]
frames=[258.25+i/16 for i in range(37)]
samples=[]
with (root/'wind09.bin').open('wb') as stream:
    for obj in objects:
        coordinates(obj.data.vertices,obj.matrix_world).tofile(stream)
    for f in frames:
        scene.frame_set(int(f),subframe=f%1)
        assert not body.hide_render
        samples.append([f,key.value])
        for obj in objects:
            posed=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
            coordinates(posed.data.vertices,posed.matrix_world).tofile(stream)
with (root/'authored09.bin').open('wb') as stream:
    key.mute=True
    for f in frames:
        scene.frame_set(int(f),subframe=f%1)
        for obj in objects:
            posed=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
            coordinates(posed.data.vertices,posed.matrix_world).tofile(stream)
    key.mute=False
scene.frame_set(259)
body.animation_data_clear()
body.hide_viewport=False
body.hide_render=False
scene.collection.objects.link(body)
bpy.ops.object.select_all(action='DESELECT')
for obj in [rig,*objects]:
    obj.select_set(True)
settings = dict(export_format='GLB',use_selection=True,export_yup=True,export_apply=False,
    export_materials='NONE',export_skins=True,export_morph=True,export_morph_normal=False,
    export_morph_animation=True,export_animations=True,export_animation_mode='SCENE',
    export_frame_range=True,export_frame_step=1,export_optimize_animation_size=False)
glb = root/'wind09.glb'
assert bpy.ops.export_scene.gltf(filepath=str(glb), **settings) == {'FINISHED'}
meta = dict(source=source.name,sha256=digest(source),blender=bpy.app.version_string,
    build=bpy.app.build_hash.decode(),object=groom.name,rig=rig.name,key=key.name,
    vertexCount=len(basis.data),fps=24,range=[scene.frame_start,scene.frame_end],
    coordinates='meters, Y up, Blender (x,z,-y)',samples=samples,settings=settings,trial="r08 filament03 offsets applied in memory to r09",objects=[[o.name,len(o.data.vertices)] for o in objects],
    glbSha256=digest(glb),referenceSha256=digest(root/'wind09.bin'))
(root/'wind09.json').write_text(json.dumps(meta,indent=2))
