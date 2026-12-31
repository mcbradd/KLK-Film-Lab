from pathlib import Path
import hashlib,json,struct
def inspect(p):
 b=p.read_bytes()
 magic,version,n,l,chunk=struct.unpack_from('<4s4I',b)
 assert magic==b'glTF' and version==2 and n==len(b) and chunk==0x4e4f534a
 g=json.loads(b[20:20+l])
 assert not any('uri' in x for k in ('buffers','images') for x in g.get(k,[]))
 parts=[v for m in g['meshes'] for v in m['primitives']]
 assert all(x.get('mode',4)==4 for x in parts)
 return dict(sha256=hashlib.sha256(b).hexdigest(),bytes=n,meshes=len(g['meshes']),faces=sum(g['accessors'][x['indices']]['count']//3 for x in parts),skins=len(g.get('skins',[])))
rows={p.name:inspect(p) for p in Path('High Poly Model').glob('*.glb')}
print(rows)
Path('masters.json').write_text(json.dumps(rows,indent=2)+'\n','utf8')
