from solve import *
tri=np.searchsorted(active,t[focus[t].any(axis=1)])
def normals(z):
 return np.cross(z[:,tri[:,1]]-z[:,tri[:,0]],z[:,tri[:,2]]-z[:,tri[:,0]])
reference=normals(p[active][None])
def read(name):
 return np.fromfile(name+'.bin').reshape(1441,len(active),3)
raw=read('original')
orig=strain(raw).max(0)
def measurement(z):
 ss=strain(z)
 worst=ss.max(0)
 norm=normals(z)
 area=np.linalg.norm(norm,axis=2)/np.linalg.norm(reference,axis=2)
 backward=(norm*reference).sum(2)<0
 distance=np.linalg.norm(z-raw,axis=2)
 print('max',ss.max(),'regress',max(worst-orig),'peak displacement',distance.max(),'min area',area.min(),'reversed',backward.sum(),backward.any(0).sum())
 return np.column_stack([ss.max(1),ss[:,core].max(1),distance.max(1),area.min(1),backward.sum(1)]).round(6).tolist(),worst.round(6).tolist()
q=np.load('con25.npy')
trial=read('trial')
positions=[raw,points(np.load('open.npy'),slice(None)),points(np.load('con12.npy'),slice(None)),trial]
errors=[np.linalg.norm(a-points(b,slice(None)),axis=-1).max() for a,b in [(raw,w),(trial,q)]]
print('replay',errors)
assert max(errors)<.001
assert np.all(w[:,2:]==q[:,2:])
changed=np.where(w[:,1]-q[:,1]>1e-7)[0]
ids=np.isin(idx,changed)
print('vertices',len(changed),ids.sum(),'faces',len(tri))
out=dict(edges=len(a),triangles=len(tri),locations=len(changed),records=int(ids.sum()),replayMM=errors,samples=list(map(measurement,positions)))
Path('samples.mjs').write_text('export default '+json.dumps(out,separators=(',',':'))+'\n')
