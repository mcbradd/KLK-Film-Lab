from inputs import *
from scipy.spatial import cKDTree
lead=GLB(paths['lead'])
source=GLB(paths['uniform'])
trial=GLB(paths['trial'])
armor=GLB(paths['armor'])
assert set(armor.names)==set(trial.names)==set(source.names)-{'neutral_bone'}
assert set(trial.names)<=set(lead.names)
pos,ji,wt=source.geometry()
fixed,fj,fw=trial.geometry()
neutral=source.names.index('neutral_bone')
bad=np.flatnonzero(((ji==neutral)&(wt>0)).any(axis=1))
good=np.setdiff1d(np.arange(len(pos)),bad)
assert len(bad)==8
def dense(glb,joints,weights):
 out=np.zeros((len(joints),len(source.names)))
 for i,j in enumerate(glb.names):
  out[:,source.names.index(j)]=np.sum(weights*(joints==i),axis=1)
 return out
weights=dense(source,ji,wt)
corrected=dense(trial,fj,fw)
tree=cKDTree(fixed)
exact=[]
for i,p in enumerate(pos):
 candidates=tree.query_ball_point(p,1e-6)
 assert candidates
 exact.append(min(candidates,key=lambda j:np.linalg.norm(weights[i]-corrected[j],ord=1) if i not in bad else np.linalg.norm(pos[i]-fixed[j])))
mapped=corrected[exact]
assert np.max(np.abs(weights[good]-mapped[good]))<2e-6
donors=[]
nearest=weights.copy()
alternate=weights.copy()
tree=cKDTree(pos[good])
for i in bad:
 dist,idx=tree.query(pos[i],k=32)
 donors_at=good[idx[dist<=dist[0]+1e-6]]
 neighbors=good[idx[dist<=dist[0]+0.0005]]
 diff=np.max(np.abs(weights[donors_at]-weights[donors_at[0]]))
 nearest[i]=weights[donors_at[0]]
 alternate[i]=weights[max(neighbors,key=lambda n:np.linalg.norm(weights[n]-nearest[i]))]
 assert np.max(np.abs(nearest[i]-mapped[i]))<2e-6
 donors.append(dict(vertex=int(i),distanceMM=float(dist[0]*1e3),ties=donors_at.tolist(),maxTieWeightDelta=float(diff),nearCount=len(neighbors),
   maxNearbyWeightDelta=float(np.max(np.abs(alternate[i]-nearest[i])))))
tri=source.triangles()
edges=np.unique(np.sort(np.concatenate([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]]),axis=1),axis=0)
incident=edges[np.isin(edges,bad).any(axis=1)]
ring=np.unique(incident)
adjacent=edges[np.isin(edges,ring).any(axis=1)&~np.isin(edges,bad).any(axis=1)]
seams=np.array([[i,d['ties'][0]] for i,d in zip(bad,donors) if d['distanceMM']<.001])
assert len(incident)==14 and len(seams)==6
selection=np.unique(np.r_[incident.ravel(),adjacent.ravel(),seams.ravel()])
print('local',len(selection),len(adjacent),donors)
times=np.arange(360*16+1)/16
animation=lead.doc['animations'][0]
tracks={(c['target']['node'],c['target']['path']):animation['samplers'][c['sampler']] for c in animation['channels']}
rotations={}
roots={}
def sampled(i,channel):
 s=tracks[i,channel]
 t=(lead.read(s['input']).ravel().astype(float)*24-1)
 values=lead.read(s['output']).astype(float)
 if s['interpolation']=='STEP':
  return values[np.clip(np.searchsorted(t,times,side='right')-1,0,len(t)-1)]
 assert s['interpolation']=='LINEAR'
 if channel=='rotation':return Slerp(t,Rotation.from_quat(values))(np.clip(times,t[0],t[-1])).as_matrix()
 return np.stack([np.interp(times,t,col) for col in values.T],axis=1)
rest=source.bind()
bind=lead.bind()
def rigid(a):
 r=a[:3,:3]
 return r/np.linalg.norm(r,axis=0)
def pose(name):
 if name in rotations:return rotations[name]
 k=source.names.index(name)
 i=lead.skin['joints'][lead.names.index(name)]
 t=lead.doc['nodes'][i]
 source_local=Rotation.from_quat(t.get('rotation',[0,0,0,1])).as_matrix()
 local=sampled(i,'rotation')
 if local.ndim==2:local=Rotation.from_quat(local).as_matrix()
 parent=lead.parents[i]
 parent_name=lead.doc['nodes'][parent]['name']
 parent_rest=rigid(lead.world(parent))
 delta=parent_rest@local@source_local.T@parent_rest.T
 if parent_name in source.names:
  prev=pose(parent_name)
  j=source.names.index(parent_name)
  center=roots[parent_name]+np.einsum('nij,j->ni',prev,rest[k,:3,3]-rest[j,:3,3])
  rot=prev@delta
 else:
  assert name=='mixamorig:Hips'
  translation=sampled(i,'translation')-t['translation']
  center=rest[k,:3,3]+translation@lead.world(parent)[:3,:3].T
  rot=delta
 rotations[name]=rot;roots[name]=center
 return rot
active=np.flatnonzero(np.any(weights[selection]+mapped[selection]+alternate[selection],axis=0))
transforms=np.zeros((len(times),len(active),3,4))
for index,k in enumerate(active):
 name=source.names[k]
 if k==neutral:
  transforms[:,index,:3,:3]=np.eye(3)
  continue
 r=pose(name)
 transforms[:,index,:3,:3]=r
 transforms[:,index,:,3]=roots[name]-np.einsum('nij,j->ni',r,rest[k,:3,3])
def evaluated(p,w):
 points=np.c_[p,np.ones(len(p))]
 return np.einsum('tkij,nk,nj->tni',transforms,w[:,active],points,optimize=True)
def stats(x):
 index=np.unravel_index(np.argmax(x),x.shape)
 return dict(peak=float(x[index]),frame=float(times[index[0]]),median=float(np.median(np.max(x,axis=1))),p95=float(np.percentile(np.max(x,axis=1),95)))
def edge_metrics(points,edges):
 i,j=np.searchsorted(selection,edges).T
 length=np.linalg.norm(points[:,i]-points[:,j],axis=2)*1000
 base=np.linalg.norm(pos[edges[:,0]]-pos[edges[:,1]],axis=1)*1000
 return length,base
def measure(points):
 gap,_=edge_metrics(points,seams)
 length,base=edge_metrics(points,incident)
 around,near=edge_metrics(points,adjacent)
 return dict(seamMM=stats(gap),edgeChangeMM=stats(np.abs(length-base)),neighborMM=stats(np.abs(around-near)),
   maxStretchRatio=float(np.max(length/base)),minLengthRatio=float(np.min(length/base)))
orig=evaluated(pos[selection],weights[selection])
correct=evaluated(fixed[np.array(exact)[selection]],mapped[selection])
alt=evaluated(pos[selection],alternate[selection])
nearest_pose=evaluated(pos[selection],nearest[selection])
for k in ['mixamorig:Head','mixamorig:Neck']:pose(k)
angles={}
for k in ['mixamorig:Head','mixamorig:Neck']:
 i=lead.skin['joints'][lead.names.index(k)]
 local=sampled(i,'rotation')
 ref=Rotation.from_quat(lead.doc['nodes'][i]['rotation']).as_matrix()
 angles[k]=stats(np.rad2deg(Rotation.from_matrix(local@ref.T).magnitude())[:,None])
result=dict(hashes=hashes,frames=len(times),samplesPerFrame=16,donors=donors,angles=angles,incident=len(incident),neighbors=len(adjacent),
   original=measure(orig),corrected=measure(correct),alternative=measure(alt),
   nearestVsTrialMM=stats(np.linalg.norm(nearest_pose-correct,axis=2)*1000),
   ambiguousMM=stats(np.linalg.norm(alt-nearest_pose,axis=2)*1000),
   unaffectedMM=stats(np.linalg.norm(orig[:,~np.isin(selection,bad)]-correct[:,~np.isin(selection,bad)],axis=2)*1000))
(root/'measurements.json').write_text(json.dumps(result,indent=2))
print(json.dumps({k:result[k] for k in ['angles','original','corrected','alternative','nearestVsTrialMM','ambiguousMM','unaffectedMM']},indent=2))

probe_frames=[0,20,49,222,285,295.8125,360]
probe_idx=[int(f*16) for f in probe_frames]
checks=[]
for f,i in zip(probe_frames,probe_idx):
 checks.append(dict(frame=f,transforms={source.names[k]:transforms[i,a].tolist() for a,k in enumerate(active)},original=orig[i].tolist(),trial=correct[i].tolist()))
(root/'checks.json').write_text(json.dumps(dict(selection=selection.tolist(),samples=checks)))

rows=[]
for points in [orig,correct,alt]:
 gap,_=edge_metrics(points,seams)
 length,base=edge_metrics(points,incident)
 around,near=edge_metrics(points,adjacent)
 rows.append(np.stack([gap.max(axis=1),abs(length-base).max(axis=1),abs(around-near).max(axis=1),
   (length/base).max(axis=1),(length/base).min(axis=1)],axis=1).round(9).tolist())
trace=dict(samplesPerFrame=16,hashes=hashes,donors=donors,angles=angles,incident=len(incident),neighbors=len(adjacent),
            rows=rows,unaffectedMM=result['unaffectedMM']['peak'],nearestVsTrialMM=result['nearestVsTrialMM']['peak'],ambiguousMM=result['ambiguousMM']['peak'])
(root/'trace.json').write_text(json.dumps(trace,separators=(',',':')))
