from inputs import *
from scipy.spatial import cKDTree
lead=GLB(paths['lead'])
source=GLB(paths[os.environ['RIG']])
pos,ji,wt=source.geometry()
neutral=source.names.index('neutral_bone') if 'neutral_bone' in source.names else -1
step=int(os.getenv('SUBSTEPS',1))
times=np.arange(361) if step==1 else np.arange(0,10*step+1)/step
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
active=np.arange(len(source.names))
transforms=np.zeros((len(times),len(active),3,4))
for index,k in enumerate(active):
 name=source.names[k]
 if k==neutral:
  transforms[:,index,:3,:3]=np.eye(3)
  continue
 r=pose(name)
 transforms[:,index,:3,:3]=r
 transforms[:,index,:,3]=roots[name]-np.einsum('nij,j->ni',r,rest[k,:3,3])
