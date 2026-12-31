from pathlib import Path
import hashlib,json,base64,sys
src,work=map(Path,sys.argv[1:3])
sys.path.insert(0,str(src.resolve().parent))
from playback import STAMP,build_id
raw=src.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
build_id(src)
embedded=raw.split(b'data-resource="framing">')[1].split(b'<')[0]
info=json.loads(base64.b64decode(embedded))
poses=json.loads((work/'fit.json').read_bytes())
assert len(poses)==361
for key in ['samples','vertices','minimumClearanceMetres','range']:
    info.pop(key,None)
info.update(poses=poses,study='Orbit inspection 09')
data=raw.replace(embedded,base64.b64encode(json.dumps(info,separators=(',',':')).encode()))
m=STAMP.search(data)
data=data[:m.start(1)]+b'__REVISION__'+data[m.end(1):]
data=data.replace(b'__REVISION__',hashlib.sha256(data).hexdigest().encode(),1)
dst=work/'Senketsu-09-Inspection.html'
with dst.open('xb') as stream: stream.write(data)
print(build_id(dst))
