import numpy as np,json
from pathlib import Path
d=json.loads(Path('data.json').read_text())
rest=np.array(d['rest'])*1000
distance=np.linalg.norm(rest-np.array(d['joint'])*1000,axis=1)
bones=d['bones']
raw=np.fromfile('poses.bin').reshape(513,-1)
x=raw[:,:rest.size].reshape(513,-1,3)*1000
m=raw[:,rest.size:].reshape(513,-1,4,4).transpose(0,1,3,2).copy()
m[:,:,:3,3]*=1000
e=np.array([[a['a'],a['b']] for a in d['edges']])
f=np.array(d['faces'])
tri=np.array(d['tri']).reshape(-1,3)
lens=np.linalg.norm(rest[e[:,0]]-rest[e[:,1]],axis=-1)
def strain(x):return np.abs(np.linalg.norm(x[:,e[:,0]]-x[:,e[:,1]],axis=-1)/lens-1)*100
s=strain(x)
