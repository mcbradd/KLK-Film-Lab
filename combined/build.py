"""Apply the revised wing light to a stamped method 4 review build only."""
from pathlib import Path
import hashlib,re,sys,json
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'turnlight'))
from shader import hook,patch
sha=lambda data:hashlib.sha256(data).hexdigest()
def apply(source,destination):
 data=source.read_bytes()
 if sha(data)!='a83957860357c49a38b235deccc2687507b60e861486c123928ed4a48360dbfd':
  raise ValueError('Expected the verified 07 lossless method 4 copy')
 assert data.count(hook.encode())==1
 data=data.replace(hook.encode(),patch.replace('mode:{value:0}','mode:{value:2}').encode())
 gains=json.loads((Path(__file__).parent/'../subhair/curves.json').read_text())['strict']
 assert len(gains)==361 and all(.5<=x<=1 for x in gains)
 key=b'hair:z.hair,windFrame:'
 assert data.count(key)==1
 helper='const reviewGains='+json.dumps(gains)+';function labGain(frame){const f=Math.max(0,Math.min(360,frame)),i=Math.floor(f);return reviewGains[i]+(reviewGains[Math.min(360,i+1)]-reviewGains[i])*(f-i)};'
 # Insert into the viewer module, before its renderer is initialized.
 assert data.count(b'window.klk={')==1
 data=data.replace(b'window.klk={',helper.encode()+b'window.klk={')
 data=data.replace(key,b'hair:z.hair*(z.loopWind?1:labGain(s)),windFrame:')
 marker=b'content="__REVISION__"'
 data,n=re.subn(rb'content="[0-9a-f]{64}"',marker,data,count=1)
 assert n==1
 data=data.replace(marker,b'content="'+sha(data).encode()+b'"',1)
 with destination.open('xb') as f:f.write(data)
 return sha(data)
if __name__=='__main__':print(apply(Path(sys.argv[1]),Path(sys.argv[2])))
