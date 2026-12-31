import sys,json,numpy as np
from scipy.spatial import cKDTree
from pathlib import Path
import os,importlib.util
spec=importlib.util.spec_from_file_location('anatomy',os.environ['ANATOMY_EXTRACTOR'])
anatomy=importlib.util.module_from_spec(spec)
spec.loader.exec_module(anatomy)
geometry,read=anatomy.geometry,anatomy.read
v,q,_=geometry()
_,g,_=read()
eye=np.array([v[np.unique(np.array(g[k])[:,:,0])].mean(0) for k in ['joint-l-eye','joint-r-eye']])
scale=65.86/np.linalg.norm(eye[0]-eye[1])
p=(v-eye.mean(0))[:,[0,2,1]]*[scale,-scale,scale]+[-9.75,-59.43,1536.57]
t=np.vstack([q[:,[0,1,2]],q[:,[0,2,3]]])
def load(name):
 a=np.load(name+'.npz')
 return a['p'],a['t']
models={'MPFB':(p,t),'Start':load('FittedRig-Start'),'Mid':load('FittedRig-Mid'),'Final':load('FittedRig-Final'),'shared':load('Senketsu-09-Shared'),'early':load('Senketsu-Shared')}
def profile(p,t):
    verts=p[t]
    values=[]
    for z in np.arange(1440,1581,2):
        mask=(verts[:,:,2].min(1)<=z)&(verts[:,:,2].max(1)>z)
        a=verts[mask]
        b=np.roll(a,-1,axis=1)
        i,j=np.where((a[:,:,2]<=z)!=(b[:,:,2]<=z))
        a=a[i,j];b=b[i,j]
        pts=a+(b-a)*((z-a[:,2])/(b[:,2]-a[:,2]))[:,None]
        if len(pts):
            values.append([int(z),float(-pts[:,1].min()),float(pts[:,0].min()),float(pts[:,0].max())])
    return np.array(values)
baseline=models['shared'][0]
region=(baseline[:,2]>=1465)&(baseline[:,2]<=1555)&(abs(baseline[:,0]+7)<48)&(baseline[:,1]<-40)
out={}
for k,(p,t) in models.items():
    points=p[np.unique(t)]
    nearest=cKDTree(points).query(baseline[region])[0]
    prof=profile(p,t)
    out[k]=dict(facePoints=int(region.sum()),matchedWithin001=int((nearest<.001).sum()),medianMM=float(np.median(nearest)),p95MM=float(np.percentile(nearest,95)),profile=prof.tolist())
    print(k,len(points),out[k]['matchedWithin001'],np.round(np.quantile(nearest,[.5,.95]),3),np.round(prof[::10,:2],2))
def cut(p,t,height):
    xyz=p[t]
    side=xyz[:,:,2]<=height
    i,j=np.where(side!=np.roll(side,-1,axis=1))
    a,b=xyz[i,j],xyz[i,(j+1)%3]
    return a+(b-a)*((height-a[:,2])/(b[:,2]-a[:,2]))[:,None]
for key,(p,t) in models.items():
    checks=[]
    for z in [1280,1320,1360,1390]:
        pts=cut(p,t,z)
        extent=[]
        for side in [-1,1]:
            part=pts[(pts[:,0]*side>90)&(pts[:,0]*side<175)]
            extent.append(None if not len(part) else [float(-part[:,1].min()),float(part[:,1].max())])
        checks.append(dict(zMM=z,sides=extent))
    out[key]['shoulder']=checks
    print(key,checks)
Path('result.json').write_text(json.dumps(out,indent=2))
