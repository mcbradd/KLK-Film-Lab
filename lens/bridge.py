"""Supply the pinned viewer and, optionally, a new candidate output path."""
import base64,hashlib,json,math,sys,tempfile,re
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).parent
edit=json.loads((root/'../edit/result.json').read_text())
original=Path(sys.argv[1]).resolve()
data=original.read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(data)==edit['playerSHA256']
m=re.search(rb'data-resource="motion">([^<]+)',data)
motion=json.loads(base64.b64decode(m[1]))
assert len(motion['frames'])==len(edit['editedMm'])==361
for i,(f,lens) in enumerate(zip(motion['frames'],edit['editedMm'])):
 assert f['f']==i and f['camera']['fov']==edit['webDegrees'][i]
 if abs(lens-edit['baselineMm'])>1e-5:
  f['camera']['fov']=math.degrees(2*math.atan(edit['sensorHeightMm']/(2*lens)))
blob=base64.b64encode(json.dumps(motion,separators=(',',':')).encode())
html=data[:m.start(1)]+blob+data[m.end(1):]
stamp=b'content="__REVISION__"'
unstamped=re.sub(rb'content="[a-f0-9]{64}"',stamp,data,count=1)
assert unstamped.replace(stamp,b'content="'+sha(unstamped).encode()+b'"')==data and unstamped!=data
html=re.sub(rb'content="[a-f0-9]{64}"',stamp,html,count=1)
html=html.replace(stamp,b'content="'+sha(html).encode()+b'"')
out=dict(source=sha(data),candidate=sha(html),errors=[],samples=[])
with tempfile.TemporaryDirectory() as folder,sync_playwright() as p:
 alt=Path(folder)/'trial.html'
 alt.write_bytes(html)
 b=p.chromium.launch(channel='chrome',args=['--mute-audio','--enable-gpu'])
 out['chrome']=b.version
 for path in [original,alt]:
  t=b.new_page(viewport=dict(width=960,height=540))
  t.on('pageerror',lambda e:out['errors'].append(str(e)))
  t.goto(path.as_uri())
  t.evaluate('async()=>{await klk.ready}')
  for yaw in [0,180]:
   rows=t.evaluate("""yaw=>Array.from({length:361},(_,f)=>klk.sample(f,{fit:false,yaw}).camera.fov)""",yaw)
   out['samples'].append(dict(yaw=yaw,edited=path==alt,fov=rows))
  t.close()
 b.close()
assert not out['errors']
for s in out['samples']:
 expected=[f['camera']['fov'] for f in motion['frames']] if s['edited'] else edit['webDegrees']
 assert max(abs(a-b) for a,b in zip(expected,s['fov']))<1e-6
(root/'result.json').write_text(json.dumps(out))
if len(sys.argv)>2:
 with Path(sys.argv[2]).open('xb') as f:f.write(html)
