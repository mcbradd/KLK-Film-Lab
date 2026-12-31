from inputs import *
doc=new['doc']
parents={j:i for i,node in enumerate(doc['nodes']) for j in node.get('children',[])}
ani=doc['animations'][0]
tracks={(c['target']['node'],c['target']['path']):ani['samplers'][c['sampler']] for c in ani['channels']}
read=new['read']
bind=read(new['skin']['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float)
def poses(frames,full=False):
 n=len(frames)
 times=(frames+1)/24
 cache={}
 def world(i):
  if i in cache:return cache[i]
  node=doc['nodes'][i]
  def value(path,default):
   if (i,path) not in tracks:return np.tile(node.get(path,default),(n,1))
   sampler=tracks[i,path]
   t=read(sampler['input']).ravel().astype(float)
   vals=read(sampler['output']).astype(float)
   if sampler['interpolation']=='STEP':
    return vals[np.maximum(0,np.searchsorted(t,times,side='right')-1)]
   assert sampler['interpolation']=='LINEAR'
   if path=='rotation':
    return Slerp(t,Rotation.from_quat(vals))(np.clip(times,t[0],t[-1])).as_quat()
   return np.stack([np.interp(times,t,v) for v in vals.T],axis=1)
  mat=np.tile(np.eye(4),(n,1,1))
  mat[:,:3,:3]=Rotation.from_quat(value('rotation',[0,0,0,1])).as_matrix()*value('scale',[1,1,1])[:,None,:]
  mat[:,:3,3]=value('translation',[0,0,0])
  cache[i]=world(parents[i])@mat if i in parents else mat
  return cache[i]
 matrices=np.stack([world(i) for i in new['skin']['joints']],axis=1)
 transforms=matrices@bind
 points=np.c_[new['pos'],np.ones(len(new['pos']))]
 ids=np.arange(len(points)) if full else np.unique(faces[np.any((right|left)[faces],axis=1)].ravel())
 result=np.empty((n,len(points),3))
 for k in range(n):
  result[k,ids]=np.einsum('nkij,nj,nk->ni',transforms[k,new['joint'][ids],:3],points[ids],new['weights'][ids])*1000
 return result,matrices
if __name__=='__main__':
 p,m=poses(np.arange(8))
 for i,v in enumerate(p):
  markerpoint=bary@v[marker]
  loc=m[i,np.where(new['names']=='LeftHand')[0][0],:3,3]*1000
  print(i,np.linalg.norm(v[thumb]-markerpoint),np.linalg.norm(markerpoint-loc))
