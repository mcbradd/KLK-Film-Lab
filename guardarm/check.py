from bake import *
from inspectglb import b
offset=target('revised')
delta=np.fromfile('guarded.bin').reshape(513,7,3)*1000-x[:,ids]
row=assess(delta,offset)
row['endMM']=float(np.linalg.norm(delta[-1],axis=1).max())
row['extraBytes']=Path('guard.glb').stat().st_size-len(b)
start=np.float32(299/24)
guard=np.nextafter(start,np.float32(-np.inf))
out=dict(guardSeconds=float(guard),activeSeconds=float(start),roundtrip=row,rows=json.loads(Path('forced.json').read_text()))
Path('samples.mjs').write_text('export default '+json.dumps(out,allow_nan=False)+'\n')
print(row)
