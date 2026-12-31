import sys,bpy,json
from pathlib import Path
from mathutils import Quaternion
import numpy as np
work=Path(sys.argv[-1])
rows=json.loads((work/'browserFraction.json').read_bytes())
scene=bpy.context.scene
arm=scene.objects['Performer']
bones={''.join(filter(str.isalnum,b.name)):b for b in arm.pose.bones}
def get(b,label):
    st=arm.animation_data.nla_tracks[label].strips[0]
    channels=st.action.layers[0].strips[0].channelbag(st.action_slot).fcurves
    curves=sorted([c for c in channels if c.data_path==b.path_from_id('rotation_quaternion')],key=lambda c:c.array_index)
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
    index=2 if name.startswith('Hair') else 0 if name.startswith('ClothTie') else 1
    label='Wind | '+['Scarf','Pleats','Hair'][index]
    curves[name]=(index,q(get(b,'Secondary | Rest'),0),get(b,label))
targets=[]
for f,gains,probes in rows:
    target={}
    for name,v,bind in probes:
        index,rest,anim=curves[name]
        expected=rest.slerp(q(anim,f),gains[index])
        target[name]=(rest,expected,browser(bind).inverted()@browser(v))
    targets.append(target)
data=[]
for i,(f,gains,probes) in enumerate(rows):
    for name,v,bind in probes:
        rest,expected,delta=targets[i][name]
        errors=[]
        for step in [4,2,1]:
            j=i//step*step
            k=min(j+step,len(rows)-1)
            a=targets[j][name][1]
            b=targets[k][name][1]
            if a.dot(b)<0:b=-b
            t=(i-j)/step
            interpolated=Quaternion([(1-t)*x+t*y for x,y in zip(a,b)]).normalized()
            errors.append(error(delta,rest.inverted()@interpolated))
        data.append([f,name,gains,*errors])
for col in [3,4,5]:
    print('MAX',max(data,key=lambda r:r[col]))
(work/'controlMetrics.json').write_text(json.dumps(data))
