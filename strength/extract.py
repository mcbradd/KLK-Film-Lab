"""Blender 5.2 --factory-startup -b SINGLE.blend -P FilmLab/strength/extract.py"""
import bpy,sys,json,hashlib,numpy as np
from pathlib import Path
from mathutils.bvhtree import BVHTree as BVH
D=Path(__file__).resolve().parent
source=bpy.data.filepath
sys.path.insert(0,str(D.parents[1]/'.dcc/movie/r08/tripo'))
from apply_mix import bake
runs=[]
def geo(o):
    obj=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    return BVH.FromPolygons([obj.matrix_world@v.co for v in obj.data.vertices],[tuple(t.vertices) for t in obj.data.polygons])
for gain in [0,.25,.5,.55,.60,.65,.70,.75,.8,.85,.9,.95,1]:
    bpy.ops.wm.open_mainfile(filepath=source)
    if gain!=1: assert bake(np.array([np.ones(361),np.ones(361),np.full(361,float(gain))]))['hair']==24
    s=bpy.context.scene
    g=s.objects['Shared | Strands']
    key=g.data.shape_keys.key_blocks['Clearance 259']
    key.slider_max=1.0
    rows=[]
    for i in range(37):
        f=257.25+i/16
        s.frame_set(int(f)+1,subframe=f%1)
        weight=key.value
        limit=min(1,max(0,(gain-.5)*4))
        key.value=weight*limit
        g.data.update()
        h=geo(s.objects['Shared | Tripo portrait'])
        body,=[o for o in s.objects if o.name.endswith('| Tripo 1') and not o.hide_render]
        b=geo(body)
        def pairs(mute):
            key.mute=mute
            g.data.update()
            groom=geo(g)
            return set(groom.overlap(b)),set(groom.overlap(h))
        a,u=pairs(True)
        c,v=pairs(False)
        assert abs(key.value-weight*limit)<1e-6
        rows.append([f,len(a),len(c),len(c-a),len(v-u),len(u-v)])
    runs.append(dict(gain=gain,rows=rows))
    print(gain,np.sum(np.array(rows)[:,1:],axis=0),flush=True)
(D/'trace.json').write_text(json.dumps(dict(runs=runs,blender=bpy.app.version_string,sha256=hashlib.sha256(Path(source).read_bytes()).hexdigest())))
