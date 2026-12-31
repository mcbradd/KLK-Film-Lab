"""Run Blender 5.2 --factory-startup -b filament03.blend --python-exit-code 1 -P export.py."""
import bpy, json, hashlib
from pathlib import Path
from array import array

root = Path(__file__).resolve().parent
digest = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
source = Path(bpy.data.filepath)
assert digest(source) == 'dde3e8dde3d156f6ff139ec665136b5d19c1fa777b3f591440d9caade4f37df2'
assert bpy.app.version == (5,2,0)
scene = bpy.context.scene
groom = scene.objects['Shared | Strands']
rig = groom.modifiers['Bob follow'].object
basis, key = groom.data.shape_keys.key_blocks
assert key.name == 'Clearance 259' and len(basis.data) == 7872
assert scene.render.fps == 24 and scene.render.fps_base == 1
def coordinates(vertices, transform=None):
    result = array('f')
    for vertex in vertices:
        x,y,z = transform @ vertex.co if transform is not None else vertex.co
        result.extend((x,z,-y))
    return result

def evaluated():
    bpy.context.view_layer.update()
    obj = groom.evaluated_get(bpy.context.evaluated_depsgraph_get())
    return coordinates(obj.data.vertices, obj.matrix_world)

def sample(frame):
    scene.frame_set(int(frame), subframe=frame%1)
    weight = key.value
    posed = evaluated()
    key.mute = True
    base = evaluated()
    key.mute = False
    return weight, posed, base

frames = [256+i/16 for i in range(129)]
samples = []
with (root/'reference.bin').open('wb') as stream:
    coordinates(basis.data).tofile(stream)
    coordinates(key.data).tofile(stream)
    for frame in frames:
        weight, posed, base = sample(frame)
        samples.append([frame,weight])
        posed.tofile(stream)
        base.tofile(stream)
scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
for obj in [rig,groom]:
    obj.select_set(True)
settings = dict(export_format='GLB',use_selection=True,export_yup=True,export_apply=False,
    export_materials='NONE',export_skins=True,export_morph=True,export_morph_normal=False,
    export_morph_animation=True,export_animations=True,export_animation_mode='SCENE',
    export_frame_range=True,export_frame_step=1,export_optimize_animation_size=False)
glb = root/'groom.glb'
assert bpy.ops.export_scene.gltf(filepath=str(glb), **settings) == {'FINISHED'}
meta = dict(source=source.name,sha256=digest(source),blender=bpy.app.version_string,
    build=bpy.app.build_hash.decode(),object=groom.name,rig=rig.name,key=key.name,
    vertexCount=len(basis.data),fps=24,range=[scene.frame_start,scene.frame_end],
    coordinates='meters, Y up, Blender (x,z,-y)',samples=samples,settings=settings,
    glbSha256=digest(glb),referenceSha256=digest(root/'reference.bin'))
(root/'reference.json').write_text(json.dumps(meta,indent=2))
