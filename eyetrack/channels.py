from pathlib import Path
import base64,re,json,struct,os,hashlib
file=Path(os.environ['FILM_ROOT'])/'Senketsu-09.html'
actor=base64.b64decode(re.search('data-resource="film">([^<]+)',file.read_text('utf8'))[1])
assert hashlib.sha256(actor).hexdigest()=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'
n=struct.unpack_from('<I',actor,12)[0]
doc=json.loads(actor[20:20+n])
anim=doc['animations'][0]
import ast,numpy as np
from collections import Counter
cuefile=Path(os.environ['FILM_ROOT'])/'.dcc/movie/r09/eyes.py'
assert hashlib.sha256(cuefile.read_bytes()).hexdigest()=='ec1b5284a13e91c667db236d8dd088b3f033b2309880a555ba0d53c42d179861'
tree=ast.parse(cuefile.read_text('utf-8-sig'))
cues=next(ast.literal_eval(s.value) for s in tree.body if isinstance(s,ast.Assign) and getattr(s.targets[0],'id',None)=='CUES')
frames=np.array([row[0] for row in cues],dtype=int)
assert frames[0]==0 and frames[-1]==360 and np.all(np.diff(frames)>0)
buf=bytearray(actor[28+n:])
channels=[c for c in anim['channels'] if doc['nodes'][c['target']['node']]['name'].startswith('Face.Gaze') and c['target']['path']=='translation']
assert len(channels)==2
originalCount=len(buf)
times=((frames+1)/24).astype('<f4')
clock=len(doc['accessors'])
doc['accessors'].append(dict(bufferView=len(doc['bufferViews']),componentType=5126,count=len(times),min=[float(times.min())],max=[float(times.max())],type='SCALAR'))
doc['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=times.nbytes))
buf.extend(times.tobytes())
for c in channels:
 s=anim['samplers'][c['sampler']]
 assert sum(t['sampler']==c['sampler'] for t in anim['channels'])==1
 assert s['interpolation']=='LINEAR'
 a=doc['accessors'][s['output']]
 assert sum(t['output']==s['output'] for t in anim['samplers'])==1
 assert sum(t.get('bufferView')==a['bufferView'] for t in doc['accessors'])==1
 v=doc['bufferViews'][a['bufferView']]
 assert v['byteLength']==361*12 and not a.get('byteOffset')
 u=v['byteOffset']
 values=np.frombuffer(buf,'<f4',361*3,u).reshape(361,3).copy()
 outputs=np.zeros((len(frames),3,3),dtype='<f4')
 outputs[:,1,:]=values[frames]
 assert outputs.nbytes<=v['byteLength']
 buf[u:u+v['byteLength']]=outputs.tobytes()+bytes(v['byteLength']-outputs.nbytes)
 v['byteLength']=outputs.nbytes
 a['count']=3*len(frames)
 s.update(input=clock,interpolation='CUBICSPLINE')
doc['buffers'][0]['byteLength']=len(buf)
j=json.dumps(doc,separators=(',',':')).encode()
j+=b' '*(-len(j)%4)
body=struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\x00')+buf
out=struct.pack('<4sII',b'glTF',2,len(body)+12)+body
Path('gaze.glb').write_bytes(out)
print(len(frames),len(out)-len(actor),hashlib.sha256(out).hexdigest())
