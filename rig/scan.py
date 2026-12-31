import json,struct,hashlib,pathlib
def parse(p):
 data=p.read_bytes()
 g=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
 return dict(file=p.name,sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),skins=[[g['nodes'][i]['name'] for i in s['joints']] for s in g['skins']],meshes=len(g['meshes']),clips=len(g.get('animations',[])))
base=pathlib.Path('.dcc/movie')
print(json.dumps([parse(p) for p in [*sorted((base/'r05/tripo').glob('Tripo-*.glb')),base/'r06/tripo/Lead.glb']],indent=2))
