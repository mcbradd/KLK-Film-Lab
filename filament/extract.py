import bpy, sys, json, hashlib
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree as BVH

D=Path(__file__).resolve().parent
dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert not dest.exists() and dest.suffix=='.blend'
digest=hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest()
assert digest=='e4e9e01b0a4eb33ee2b75d185328cfb694d861a2681555664cb58636e9a06b1b'
targets=[(74,[4704,4746,4788],(5,0,3)),(259,[5604],(0,0,6))]
def geo(o):
    obj=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    return BVH.FromPolygons([obj.matrix_world@v.co for v in obj.data.vertices],[tuple(t.vertices) for t in obj.data.polygons])
wide='--wide' in sys.argv
if wide: targets[1]=(259,[5604],(5,0,0))
else: targets[0]=(74,[],(0,0,0))
def capture():
    scene=bpy.context.scene
    out={}
    for center,_,_ in targets:
        for i in range(-48,49):
            f=center+i/16
            scene.frame_set(int(f)+1,subframe=f%1)
            body,=[o for o in scene.objects if o.name.endswith('| Tripo 1') and not o.hide_render]
            groom=geo(scene.objects['Shared | Strands'])
            out[f]=(set(groom.overlap(geo(body))),set(groom.overlap(geo(scene.objects['Shared | Tripo portrait']))))
    return out
ref=capture()
g=bpy.context.scene.objects['Shared | Strands']
assert not g.data.shape_keys and len(g.data.vertices)==7872
g.shape_key_add(name='Basis')
for center,ends,delta in targets:
    if center==74 and not wide: continue
    key=g.shape_key_add(name=f'Clearance {center}',from_mix=False)
    for end in ends:
        for i in range(9):
            start=end-3*i
            for j in range(start-3,start):
                key.data[j].co+=Vector(delta)*(.001*min(1,(1-i/9)*1.4)**2)
    curve=[(-3,0),(-1,1),(0,1),(2,0)] if wide else [(-1.75,0),(-.8,1),(0,1),(.5,0)]
    for offset,gain in curve:
        key.value=gain
        key.keyframe_insert('value',frame=center+1+offset)
bpy.context.scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(dest),copy=True)
bpy.ops.wm.open_mainfile(filepath=str(dest))
trial=capture()
rows=[]
for f,(a,b) in ref.items():
    c,d=trial[f]
    rows.append([f,len(a),len(c),len(c-a),len(d-b),len(b-d)])
print([r for r in rows if r[3] or r[4] or r[0] in [74,259]])
(D/('wide.json' if wide else 'trace.json')).write_text(json.dumps(dict(master=digest,version=bpy.app.version_string,targets=targets,rows=rows)))
