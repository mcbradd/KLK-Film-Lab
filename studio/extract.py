"""Run from DCC with the Studio GLB path and Three.js meshopt_decoder.module.js path. Publish derived joint positions only."""
from pathlib import Path
import subprocess,struct,hashlib,json,sys,numpy as np
def extract(p):
 data=p.read_bytes()
 n=struct.unpack_from('<I',data,12)[0]
 doc=json.loads(data[20:20+n])
 skin=doc['skins'][0]
 a=doc['accessors'][skin['inverseBindMatrices']]
 v=doc['bufferViews'][a['bufferView']]
 assert a['type']=='MAT4' and a['componentType']==5126 and v.get('byteStride',64)==64
 packed=v.get('extensions',{}).get('EXT_meshopt_compression')
 if packed:
  assert packed['mode']=='ATTRIBUTES' and packed['buffer']==0 and packed['byteStride']==64 and packed['count']==65
  start=28+n+packed['byteOffset']
  code="""const {MeshoptDecoder:d}=await import(require_url);
  await d.ready;const out=new Uint8Array(65*64);
  d.decodeGltfBuffer(out,65,64,(await import('node:fs')).readFileSync(0),'ATTRIBUTES');
  process.stdout.write(out)"""
  binary=subprocess.check_output(['node','--input-type=module','-e',code.replace('require_url',json.dumps(Path(sys.argv[2]).resolve().as_uri()))],input=data[start:start+packed['byteLength']])
  offset=0
 else:
  assert v['buffer']==0
  binary=data
  offset=28+n+v.get('byteOffset',0)+a.get('byteOffset',0)
 mats=np.frombuffer(binary,dtype='<f4',offset=offset,count=a['count']*16).reshape(-1,4,4).transpose(0,2,1)
 points=np.linalg.inv(mats)[:,:3,3]
 names=[doc['nodes'][i]['name'].split(':')[-1] for i in skin['joints']]
 assert len(set(names))==len(points)==65
 return dict(sha=hashlib.sha256(data).hexdigest(),points=dict(zip(names,points.tolist())),triangles=sum(doc['accessors'][p['indices']]['count']//3 for mesh in doc['meshes'] for p in mesh['primitives']))
inputs={'Studio':extract(Path(sys.argv[1]))}
for name in ['Start','Mid','Final']:
 inputs[name]=extract(Path('.dcc/movie/r05/tripo')/('Tripo-'+name+'.glb'))
Path(__file__).with_name('input.mjs').write_text('export default '+json.dumps(inputs)+'\n')
