"""Independent segment-distance audit with NumPy.
Run with Python and NumPy. Check all five offsets at the published density and
four times that density. The fine grid is a sensitivity check, not proof of
continuous clearance. Values are in millimetres and frames.
"""
from pathlib import Path
import json
import numpy as np
def require(condition, message):
    if not condition:
        raise ValueError(message)

original=json.loads(Path(__file__).with_name('result.json').read_text())
def dot(a,b):
    return np.sum(a*b,axis=1)
def closest(a,b,c,d):
    # Enumerate the four boundaries and any in-range stationary point.
    u=b-a
    v=d-c
    w=a-c
    uu,vv,uv,uw,vw=dot(u,u),dot(v,v),dot(u,v),dot(u,w),dot(v,w)
    def gap(s,t):
        return np.linalg.norm(w+s[:,None]*u-t[:,None]*v,axis=1)
    zero=np.zeros(len(a))
    one=np.ones(len(a))
    clip=lambda x:np.clip(x,0,1)
    candidates=[gap(clip(-uw/uu),zero),gap(clip((uv-uw)/uu),one)]
    if np.all(vv==0):
        return candidates[0]
    candidates.extend([gap(zero,clip(vw/vv)),gap(one,clip((vw+uv)/vv))])
    det=uu*vv-uv*uv
    safe=np.where(det>0,det,np.inf)
    s=(uv*vw-vv*uw)/safe
    t=(uu*vw-uv*uw)/safe
    valid=(det>0)&(s>=0)&(s<=1)&(t>=0)&(t<=1)
    candidates.append(np.where(valid,gap(s,t),np.inf))
    return np.min(candidates,axis=0)
step=4096
time=np.arange(0,step*71//8+1)/step+1/32
spin=np.clip((time-2)/4,0,1)*2.4-1.2
bend=np.clip((time-3)/4,0,1)*.7-.35
xyz=lambda x,y,z:np.stack(np.broadcast_arrays(x,y,z,time*0)[:3],axis=1)
root=xyz(110*np.sin(spin),110*np.cos(spin),0)
joint=root+[0,0,120]
tip=joint+xyz(100*np.sin(bend),0,100*np.cos(bend))
print('Offset, layer, minimum gap in mm, crossings and missed windows at 4,097 samples')
for c in original['cases']:
    offset=c['offset']
    hinge=xyz(3,110+offset,142)
    edge=hinge+xyz(50*np.sin(bend),0,50*np.cos(bend))
    shoulder=xyz(11,110+offset,213)
    for layer,o1,o2,ra,rb in [('collar',hinge,edge,10,8),('shoulder',shoulder,shoulder,14,12)]:
        gaps=np.minimum(closest(root,joint,o1,o2)-ra,closest(joint,tip,o1,o2)-rb)
        require(np.max(np.abs(np.diff(gaps)))*step<=92.25+1e-8, 'Sampled speed exceeded bound')
        measured=c[layer]
        for stride in [4,1]:
            windows=np.array([gaps[i*step//8:i*step//8+step+1:stride] for i in range(64)])
            hits=windows.min(axis=1)<=0
            misses=hits&(windows[:,[0,-1]].min(axis=1)>0)
            require((hits.sum(),misses.sum())==(measured['hits'],measured['discreteMisses']), 'Window counts changed')
            if stride==4:
                require(round(float(windows.min()),6)==measured['minGap'], 'Minimum mismatch')
                if misses.any():
                    first=int(np.argmax(misses))
                    require(measured['firstMiss']['start']==first/8+1/32, 'First missed window changed')
                    require([round(float(x),6) for x in windows[first,[0,-1]]]==measured['firstMiss']['ends'], 'Endpoint mismatch')
            else:
                print(offset,layer,round(float(windows.min()),9),int(hits.sum()),int(misses.sum()))
