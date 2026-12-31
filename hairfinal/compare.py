from pathlib import Path
import re,base64,json,struct,sys,hashlib
def source(path):
 raw=Path(path).read_bytes()
 blob=base64.b64decode(re.search(b'data-resource="film">([^<]+)',raw)[1])
 n=struct.unpack_from('<I',blob,12)[0]
 doc=json.loads(blob[20:20+n])
 p=next(m for m in doc['meshes'] if m['name']=='Shared | Tripo portrait')['primitives'][0]
 a=doc['accessors'][p['indices']]
 view=doc['bufferViews'][a['bufferView']]
 start=28+n+view['byteOffset']
 indices=blob[start:start+view['byteLength']]
 return raw,blob,doc,indices
a,b=[source(f) for f in sys.argv[1:]]
assert b[3]==a[3]+struct.pack('<6H',11215,11282,12443,11215,11222,11282)
lhs,rhs=[t[1][28+struct.unpack_from('<I',t[1],12)[0]:] for t in (a,b)]

start=a[2]['bufferViews'][38]['byteOffset']+len(a[3])
assert rhs==lhs[:start]+b[3][-12:]+lhs[start:]
changed=[k for k in a[2] if a[2][k]!=b[2][k]]
print('metadata',changed)
print('accessors',[i for i,(x,y) in enumerate(zip(a[2]['accessors'],b[2]['accessors'])) if x!=y])
def resource(t):return {k:hashlib.sha256(v).hexdigest() for k,v in re.findall(b'data-resource="([^"]+)">([^<]+)',t[0])}
ra,rb=resource(a),resource(b)
print('different resources',[k for k in ra if ra[k]!=rb[k]])
print('hashes',[hashlib.sha256(t[0]).hexdigest() for t in (a,b)])
