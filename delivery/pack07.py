"""Create a separate review build. Usage: python pack07.py INPUT.html NEW.html [method]"""
import base64,hashlib,json,re,sys,time,struct
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'webp'))
from pack import repack
digest=lambda b:hashlib.sha256(b).hexdigest()
def build(source,dest,method):
 start=time.perf_counter()
 raw=source.read_bytes()
 if digest(raw)!='c7d813567700e48f5ba502e6399a9487f6c8ec4b27846a06ed1a2ed8f0954aef':
  raise ValueError('Expected the measured 07 release')
 marker=re.compile(rb'(<meta name="dcc-build" id="revision" content=")([a-f0-9]{64})(">)')
 html,count=marker.subn(rb'\g<1>__REVISION__\g<3>',raw)
 assert count==1 and digest(html).encode()==marker.search(raw)[2]
 m=re.search(rb'data-resource="film">([^<]+)',html)
 glb=base64.b64decode(m[1],validate=True)
 doc=json.loads(glb[20:20+struct.unpack_from('<I',glb,12)[0]])
 materials={x['pbrMetallicRoughness']['metallicRoughnessTexture']['index'] for x in doc['materials'] if 'metallicRoughnessTexture' in x['pbrMetallicRoughness']}
 assert materials=={i for i,t in enumerate(doc['textures']) if doc['images'][t['source']]['mimeType']=='image/png'}
 packed=repack(glb,method)
 html=html[:m.start(1)]+base64.b64encode(packed)+html[m.end(1):]
 stamp=digest(html)
 html=html.replace(b'__REVISION__',stamp.encode(),1)
 with dest.open('xb') as out:out.write(html)
 return dict(source=digest(raw),candidate=digest(html),buildId=stamp,method=method,sourceBytes=len(raw),candidateBytes=len(html),seconds=round(time.perf_counter()-start,3))
if __name__=='__main__':
 print(json.dumps(build(Path(sys.argv[1]),Path(sys.argv[2]),int(sys.argv[3]) if len(sys.argv)>3 else 4)))
