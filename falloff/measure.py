from pathlib import Path
import sys,json
sys.path.insert(0,str(Path(__file__).resolve().parent))
from topology import *
rig=scene.objects['Performer']
actors=[scene.objects[key+' | Tripo 1'] for key in ['Start','Mid','Final']]
btri=[faces(o) for o in actors]
tip=[6562,6563]
peak=33
radii=[0,5,10,16,24,32,44]
sel=np.flatnonzero(dist<max(radii))
edge=np.array([e.vertices[:] for e in head.data.edges])
edge=edge[np.isin(edge,sel).any(axis=1)]
faceset=np.flatnonzero(np.isin(tri[0],sel).any(axis=1))
patch=tri[0][faceset]
seams=np.array([(i,j) for group in vmap.values() for i in group for j in group if i<j and (i in sel or j in sel)])
indices=np.unique(np.r_[edge.ravel(),patch.ravel(),seams.ravel()])
edge=np.searchsorted(indices,edge)
patch=np.searchsorted(indices,patch)
seams=np.searchsorted(indices,seams)
weights=[{head.vertex_groups[g.group].name:g.weight for g in head.data.vertices[i].groups} for i in indices]
def transforms():
 out={}
 for name in set().union(*weights):
  bone=rig.pose.bones[name]
  out[name]=np.array(rig.matrix_world@bone.matrix@bone.bone.matrix_local.inverted()@rig.matrix_world.inverted()@head.matrix_world)[:3,:3]
 return np.array([sum(out[n]*w for n,w in ws.items()) for ws in weights])
def plane(coords):
 face=coords[btri[0][2843]]
 n=np.cross(face[1]-face[0],face[2]-face[0]);n/=np.linalg.norm(n)
 return face[0],n
v,p=sample(33)
origin,n=plane(v[1])
tipIndex=np.searchsorted(indices,tip[0])
delta=np.linalg.solve(transforms()[tipIndex],n*.00135)
def falloff(r):
 if r==0:return (dist[indices]==0).astype(float)
 x=np.clip(dist[indices]/r,0,1)
 return 1-x*x*(3-2*x)
curves=np.array([falloff(r) for r in radii])
def metrics(before,after,affected):
 mask=np.any(affected[edge],axis=1)
 active=edge[mask]
 old=np.linalg.norm(before[active[:,0]]-before[active[:,1]],axis=1)
 new=np.linalg.norm(after[active[:,0]]-after[active[:,1]],axis=1)
 area=lambda points:np.cross(points[patch[:,1]]-points[patch[:,0]],points[patch[:,2]]-points[patch[:,0]])
 prev,next=area(before),area(after)
 valid=np.any(affected[patch],axis=1)&(np.linalg.norm(prev,axis=1)>1e-12)
 a,b=prev[valid],next[valid]
 length=np.linalg.norm(a,axis=1);length2=np.linalg.norm(b,axis=1)
 angle=np.degrees(np.arccos(np.clip((a*b).sum(axis=1)/(length*length2),-1,1)))
 gap=lambda points:np.linalg.norm(points[seams[:,0]]-points[seams[:,1]],axis=1)
 return dict(edgePercent=float(np.max(np.abs(new/old-1))*100),edgeMM=float(np.max(np.abs(new-old))*1000),
             areaPercent=float(np.max(np.abs(length2/length-1))*100),normalDegrees=float(angle.max()),
             flips=int(np.sum(angle>=90)),seamDeltaMM=float(np.max(np.abs(gap(after)-gap(before)))*1000),
             maxShiftMM=float(np.linalg.norm(after-before,axis=1).max()*1000))
frames=sorted(set(range(361))|{i/64 for i in range(31*64,35*64+1)})
out=[dict(radiusMM=r,points=int(np.sum(c>0)),rows=[]) for r,c in zip(radii,curves)]
for f in frames:
 scene.frame_set(int(f)+1,subframe=f%1)
 index=0 if f<101 else 1 if f<298 else 2
 v=geo(head)[indices]
 body=geo(actors[index]);bodytree=tree(body,btri[index])
 original=set(tree(v,patch).overlap(bodytree))
 change=transforms()@delta
 for row,c in zip(out,curves):
  current=v+c[:,None]*change
  nearby=set(tree(current,patch).overlap(bodytree))
  result=metrics(v,current,c>0)
  result.update(frame=f,added=len(nearby-original),removed=len(original-nearby),total=len(nearby))
  if 31<=f<=35:
   center,normal=plane(body)
   result['gapMM']=float((current[tipIndex]-center)@normal*1000)
  row['rows'].append(result)
for row in out:
 rows=row['rows']
 summary={k:max(r[k] for r in rows) for k in ['edgePercent','edgeMM','areaPercent','normalDegrees','flips','seamDeltaMM','maxShiftMM','added']}
 summary.update(gapMM=min(r['gapMM'] for r in rows if 'gapMM' in r),total=sum(r['total'] for r in rows),addedPoses=sum(r['added']>0 for r in rows))
 row['summary']=summary
 print(row['radiusMM'],row['points'],summary)
(root/'trace.json').write_text(json.dumps(dict(hash=digest,frames=len(frames),results=out),separators=(',',':')))
