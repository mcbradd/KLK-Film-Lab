import sys,json
from pathlib import Path
import bpy
import numpy as np
from mathutils import Quaternion
work=Path(sys.argv[-1])
rows=json.loads((work/'browserFraction.json').read_bytes())
scene=bpy.context.scene
arm=scene.objects['Performer']
bones={''.join(filter(str.isalnum,b.name)):b for b in arm.pose.bones}
def track(label):
    st=arm.animation_data.nla_tracks[label].strips[0]
    return st.action.layers[0].strips[0].channelbag(st.action_slot).fcurves
def get(b,label):
    curves=sorted([c for c in track(label) if c.data_path==b.path_from_id('rotation_quaternion')],key=lambda c:c.array_index)
    assert len(curves)==4
    return curves
def q(curves,f):
    return Quaternion([c.evaluate(f+1) for c in curves]).normalized()
def browser(v):
    return Quaternion([v[3],*v[:3]]).normalized()
def error(a,b):
    a=np.array(a,dtype=float)
    b=np.array(b,dtype=float)
    a/=np.linalg.norm(a)
    b/=np.linalg.norm(b)
    return np.degrees(4*np.arcsin(min(np.linalg.norm(a-b),np.linalg.norm(a+b))/2))
curves={}
for name,_,_ in rows[0][2]:
    b=bones[name]
    label='Wind | '+('Hair' if name.startswith('Hair') else 'Scarf' if name.startswith('ClothTie') else 'Pleats')
    curves[name]=(q(get(b,'Secondary | Rest'),0),get(b,label))
data=[]
for f,gains,probes in rows:
    scene.frame_set(int(f)+1,subframe=f%1)
    for name,v,bind in probes:
        rest,anim=curves[name]
        actual=q(anim,f)
        evaluated=bones[name].rotation_quaternion.normalized()
        delta=browser(bind).inverted()@browser(v)
        e=error(delta,rest.inverted()@actual)
        d=error(evaluated,actual)
        data.append([f,name,gains,e,d])
for subset in [data,[r for r in data if r[0]%1],[r for r in data if not r[0]%1]]:
    print('MAX',max(subset,key=lambda v:v[3]),max(subset,key=lambda v:v[4]))
    for prefix in ['ClothTie','ClothHem','Hair']:
        print(prefix,max([r for r in subset if r[1].startswith(prefix)],key=lambda v:v[3]))
(work/'fractionMetrics.json').write_text(json.dumps(data))
