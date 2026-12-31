"""Run in Blender 5.2 with -- followed by the capture directory."""
from pathlib import Path
import bpy,json,sys
from mathutils import Vector, Quaternion
d=Path(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=24
bpy.ops.import_scene.gltf(filepath=str(d/'Blade-09-xadaptive.glb'))
root=scene.objects['BladeCarrier']
rows=[]
def axis(v):return Vector((v[0],-v[2],v[1]))
for r in json.loads((d/'poses.json').read_bytes()):
    f=r[0]
    scene.frame_set(int(f)+1,subframe=f%1)
    m=root.matrix_world.copy()
    if f==68:
        assert max(m.to_scale())<1e-6
        continue
    rot=Quaternion((r[7],*r[4:7]))
    def point(x):return Vector(r[1:4])+rot@Vector((0,x*r[8],0))
    probe=max((m@axis((0,x,0))-axis(point(x))).length*1000 for x in (0,.126,-1))
    palm=(m@axis((0,.126,0))-axis(r[9:12])).length*1000 if f>=15 else None
    rows.append([f,round(probe,6),None if palm is None else round(palm,6)])
print('peak',max(rows,key=lambda r:r[1]),max(r[2] or 0 for r in rows))
target=Path(__file__).with_name('trace.json')
trace=json.loads(target.read_bytes())
trace['blender']=bpy.app.version_string
trace['runs']=trace['runs'][:4]+[dict(step='adaptive',keys=trace['runs'][3]['keys'],bytes=trace['runs'][3]['bytes'],rows=rows)]
target.write_text(json.dumps(trace,separators=(',',':')))
