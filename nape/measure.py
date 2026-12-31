"""Blender 5.2 CPU-only numeric probe. Run with --factory-startup -b Senketsu-09.blend -P measure.py."""
from pathlib import Path
import sys,json,math
sys.path.insert(0,str(Path(__file__).resolve().parent))
from geometry import *
body=objects[1]
head=objects[0]
rig=scene.objects['Performer']
tip=[6562,6563]
patch=[1874,1875,1876,1877,1878,1879]
x=2843
def plane(v):
 points=v[1][tri[1][x]]
 n=np.cross(points[1]-points[0],points[2]-points[0])
 n/=np.linalg.norm(n)
 return points[0],n
def points(v):
 anchor,n=plane(v)
 arr=v[0]
 result=[]
 for i in patch:
  ids=tri[0][i]
  intersections=[]
  for j,a in enumerate(ids):
   b=ids[(j+1)%3]
   d1=(arr[a]-anchor)@n
   d2=(arr[b]-anchor)@n
   if d1*d2<0:intersections.append(arr[a]+(arr[b]-arr[a])*d1/(d1-d2))
  if len(intersections)==2:result.append(intersections)
 return np.asarray(result)
def rays(v,f):
 pts=points(v)
 assert len(pts)==6
 samples=np.array([a+(b-a)*t for a,b in pts for t in [.1,.3,.5,.7,.9]])
 trees=[tree(g,t) for g,t in zip(v,tri)]
 extra=[o for o in scene.objects if o.type=='MESH' and not o.hide_render and o.name not in names]
 additional=[]
 for o in extra:
  coords=geo(o)
  if np.linalg.norm(np.maximum(np.maximum(coords.min(0)-samples.mean(0),samples.mean(0)-coords.max(0)),0))>.8:continue
  additional.append(tree(coords,faces(o)))
 trees+=additional
 directions=[]
 for elev in [-35,0,35,65]:
  for yaw in range(0,360,15):
   a,b=map(math.radians,(yaw,elev))
   directions.append((yaw,elev,np.array([math.sin(a)*math.cos(b),-math.cos(a)*math.cos(b),math.sin(b)])))
 camera=np.array(scene.camera.matrix_world.translation)
 directions.append(('directed',0,(camera-samples.mean(0))/np.linalg.norm(camera-samples.mean(0))))
 results=[]
 for yaw,elev,d in directions:
  visible=0
  blockers={}
  for point in samples:
   start=Vector(point+d*2)
   hits=[]
   for i,t in enumerate(trees):
    hit=t.ray_cast(start,Vector(-d),2.001)
    if hit[0] is not None:hits.append((hit[3],i))
   if hits and min(hits)[0]>=2-0.00002:visible+=1
   elif hits:
    blocker=min(hits)[1]
    label=names[blocker] if blocker<3 else 'other'
    blockers[label]=blockers.get(label,0)+1
  results.append(dict(yaw=yaw,elevation=elev,visible=visible,blocked=blockers))
 return dict(frame=f,segmentsMM=float(np.sum(np.linalg.norm(pts[:,1]-pts[:,0],axis=1))*1000),points=len(samples),directions=results)
def run():
 out=[]
 for i in range(31*64,35*64+1):
  f=i/64
  v,p=sample(f)
  anchor,n=plane(v)
  distance=float((v[0][tip[0]]-anchor)@n*1000)
  out.append(dict(frame=f,depthMM=distance,pairs=len(p),targetPairs=sum(j==x and k in patch for k,j in p)))
 return out
def collateral():
 rows=[]
 actors=[scene.objects[key+' | Tripo 1'] for key in ['Start','Mid','Final']]
 triangles=[faces(o) for o in actors]
 for f in range(361):
  scene.frame_set(f+1)
  index=0 if f<101 else 1 if f<298 else 2
  bodytree=tree(geo(actors[index]),triangles[index])
  local=tree(geo(head),tri[0][patch])
  hits=[[patch[a],b] for a,b in local.overlap(bodytree)]
  if hits:rows.append([f,hits])
 return rows
baseline=run()
before=collateral()
contact=[r for r in baseline if r['targetPairs']]
print('contact',len(contact),contact[0],contact[-1])
rayRows=[]
for frame in [32.875,33,33.0625]:
 v,p=sample(frame)
 rayRows.append(rays(v,frame))
 print('ray',frame,[(r['yaw'],r['elevation'],r['visible']) for r in rayRows[-1]['directions'] if r['visible']])
v,p=sample(33)
anchor,n=plane(v)
head_rg=rig.pose.bones['mixamorig:Head']
neck_rg=rig.pose.bones['mixamorig:Neck']
weights={head.vertex_groups[g.group].name:g.weight for g in head.data.vertices[tip[0]].groups}
def transform(bone):
 return np.array(rig.matrix_world@bone.matrix@bone.bone.matrix_local.inverted()@rig.matrix_world.inverted()@head.matrix_world)[:3,:3]
axis=sum(transform(b)*weights[b.name] for b in [head_rg,neck_rg])
change=np.linalg.solve(axis,n*.00135)
old=[head.data.vertices[i].co.copy() for i in tip]
for i,pt in zip(tip,old):head.data.vertices[i].co=pt+Vector(change)
head.data.update()
bpy.context.view_layer.update()
trial=run()
after=collateral()
print('trial',sum(r['pairs'] for r in trial),min(r['depthMM'] for r in trial))
maxShift=[]
for f in [31,32,33,34,35]:
 v,p=sample(f)
 maxShift.append([f, v[0][tip[0]].tolist()])
for i,pt in zip(tip,old):head.data.vertices[i].co=pt
head.data.update()
bpy.context.view_layer.update()
shift=[]
for f,point in maxShift:
 v,p=sample(f);shift.append([f,float(np.linalg.norm(v[0][tip[0]]-point)*1000)])
out=dict(before=before,after=after,hash=digest,version=bpy.app.version_string,baseline=baseline,trial=trial,
  rays=rayRows,shift=shift,tip=tip,patch=patch,target=x,weights=weights,
  thresholdMM=.02,frameRate=24,trialMM=1.35,directions=96)
(root/'trace.json').write_text(json.dumps(out,separators=(',',':')))
