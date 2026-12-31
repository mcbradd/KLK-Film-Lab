import numpy as np,json
from pathlib import Path
from scipy.spatial import cKDTree
from scipy.spatial import ConvexHull
from scipy.spatial.distance import cdist
rows=json.load(open('angles.json'))
def unit(v):return v/np.maximum(1e-9,np.linalg.norm(v,axis=-1,keepdims=True))
def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1)
 return t*t*(3-2*t)
def centerlines():
 angles=np.arange(48)*np.pi/24
 return np.concatenate([np.roll(np.stack([np.cos(angles),np.sin(angles),np.zeros(48)],axis=1),k,axis=1) for k in range(3)])
def rays(row,cam):
 age=(row['frame']-303)/14.4
 radius=(.3+10*np.sqrt(age))/10.3
 points=np.array(row['origin'])+centerlines()*radius*.92
 ray=unit(points-cam)
 distance=np.linalg.norm(points-cam,axis=1)
 head=np.array(row['head'])+[0,.07,0]
 heart=np.array(row['heart'])
 hip=np.array(row['hip'])
 focus=heart*.82+head*.18
 dist=np.min([np.linalg.norm(np.cross(ray,x-cam),axis=1) for x in [focus,heart*.31+hip*.69,head]],axis=0)
 front=smooth(.012,.22,(ray@(focus-cam))-distance)
 old=1-front*.98*(1-smooth(.13,.47,dist))
 return points,ray,distance,dist,old
def mesh(frame):
 parts=json.load(open('frame'+str(frame)+'.json'))
 tris=[]
 for m in parts:
  p=np.array(m['pos']).reshape(-1,3)
  tris.append(p[np.array(m['tri']).reshape(-1,3)])
 return np.concatenate(tris)
def hit(tris,cam,ray,target):
 direction=unit(target-cam)
 x=unit(np.cross(direction,[0,1,0]))
 y=np.cross(x,direction)
 basis=np.stack([x,y],axis=1)
 rel=tris-cam
 projected=(rel@basis)/(rel@direction)[...,None]
 uv=(ray@basis)/(ray@direction)[:,None]
 lo,hi=projected.min(1),projected.max(1)
 possible=np.flatnonzero(((lo<=uv.max(0))&(hi>=uv.min(0))).all(1))
 if not len(possible):return np.full(len(ray),np.inf)
 center=(lo[possible]+hi[possible])*.5
 radius=np.linalg.norm(hi[possible]-lo[possible],axis=1)*.5+1e-9
 lists=cKDTree(uv).query_ball_point(center,radius)
 i=np.repeat(possible,list(map(len,lists)))
 j=np.concatenate(lists).astype(int)
 a,b,c=rel[i].transpose(1,0,2)
 u=b-a;v=c-a
 h=np.cross(ray[j],v)
 det=(u*h).sum(1)
 inv=np.divide(1,det,out=np.zeros_like(det),where=abs(det)>1e-12)
 A=(-a*h).sum(1)*inv
 q=np.cross(-a,u)
 B=(ray[j]*q).sum(1)*inv
 depth=(v*q).sum(1)*inv
 valid=(A>=-1e-8)&(B>=-1e-8)&(A+B<=1+1e-8)&(depth>0)
 out=np.full(len(ray),np.inf)
 np.minimum.at(out,j[valid],depth[valid])
 return out
def trial(row,cam,back,tris):
 points,ray,distance,dist,old=rays(row,cam)
 depth=hit(tris,cam,ray,np.array(row['target']))
 surface=np.isfinite(depth)
 front=surface&(distance<depth)
 visible=distance<depth
 w=.9*(1-((row['frame']-303)/14.4)**2)*row['nova']
 # Keep the original silhouette protection while allowing the exterior to recover.
 scale=.48+.52*back
 cap=smooth(.20,.52,dist)
 direction=unit(np.array(row['target'])-cam)
 axis=unit(np.cross(direction,[0,1,0]))
 basis=np.stack([axis,np.cross(axis,direction)],axis=1)
 uv=(ray@basis)/(ray@direction)[:,None]
 q=(tris-cam).reshape(-1,3)
 projected=(q@basis)/(q@direction)[:,None]
 left,right=projected.min(0),projected.max(0)
 outside=np.linalg.norm(np.maximum(0,np.maximum(left-uv,uv-right)),axis=1)
 box=smooth(0,.02,outside)
 methods={'box':scale*box*old,'preserve':scale*old*(~surface),'stage':back*old,'exterior':back*old+(scale-back)*cap,'hardDepth':scale*(~surface),'softDepth':scale*np.where(surface,0.,1.)*smooth(.10,.30,dist)}
 out={}
 for name,gain in methods.items():
  value=gain*visible*w
  out[name]=[float(value.mean()),int((value>=.18).sum()),int((front&(value>.01)).sum()),float(value[front].max(initial=0)),float(value[~surface].mean()) if (~surface).any() else 0.]
 return dict(frame=row['frame'],yaw=int(np.around(np.degrees(np.arctan2(cam[0]-row['target'][0],cam[2]-row['target'][2])))%360),front=int(front.sum()),behind=int((~visible).sum()),methods=out)
out=[]
for row in rows:
 if row['frame'] not in [303,307,310,312,315]:continue
 tris=mesh(row['frame'])
 for yaw,back,*cam in row['angles'][:72]:
  out.append(trial(row,np.array(cam),back,tris))
 print(row['frame'],len(tris),flush=True)
angles=[[r['frame'],r['direct'],r['nova'],[a[1] for a in r['angles'][:72]]] for r in rows]
Path('samples.mjs').write_text('export default '+json.dumps(dict(rows=out,angles=angles))+'\n')
