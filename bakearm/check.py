from bake import *
offset=target('revised')
delta=np.fromfile('roundtrip.bin').reshape(513,7,3)*1000-x[:,ids]
row=assess(delta,offset)
row['endMM']=float(np.linalg.norm(delta[-1],axis=1).max())
print(row)
Path('roundtrip.json').write_text(json.dumps(row,indent=2))

data=json.loads(Path('results.json').read_text())
data['roundtrip']=row
data['extraBytes']=Path('trial.glb').stat().st_size-len(__import__('inspectglb').b)
Path('samples.mjs').write_text('export default '+json.dumps(data,allow_nan=False)+'\n')
