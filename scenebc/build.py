from pathlib import Path
import os
import json,base64,hashlib
p=Path(os.environ['PRIVATE_WORK']).resolve()
p.mkdir(exist_ok=True,parents=True)
src=Path(os.environ.get('ORIGINAL_HTML','Senketsu-09.html')).read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(src)=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
blocks=Path(os.environ.get('BC7_CAPTURE',p.parent/'ktx09/capture'))
proof=json.loads((Path(__file__).resolve().parents[1]/'blocks'/'browser.json').read_text())
assert proof['format']==36492 and proof['three']=='188'
out=[]
manifest=[]
for row in proof['rows']:
    id=row['id']
    assert len(row['mips'])==13
    for level,meta in enumerate(row['mips']):
        assert meta['matches'] and meta['delta']==0
        data=(blocks/f'{id}-{level}.bc7').read_bytes()
        side=4096>>level
        assert len(data)==meta['bytes']==16*((side+3)//4)**2
        manifest.append(dict(id=id,level=level,width=side,bytes=len(data),sha=sha(data)))
        out.append(b'<script type="application/octet-stream" data-bc7="'+str(id).encode()+b'" data-level="'+str(level).encode()+b'">'+base64.b64encode(data)+b'</script>')
assert len(out)==39
old=b'let g=new It(m);g.needsUpdate=!0,f(g)'
new=b'let g=window.bc7Texture(m,hr,ac)||new It(m);g.needsUpdate=!0,f(g)'
assert src.count(old)==1
marker=b'<head>'
stamp=b'<meta name="dcc-review" content="r09-bc7-private-01">'
assert src.count(marker)==1
copy=src.replace(old,new).replace(marker,marker+stamp+b''.join(out))
assert copy.replace(new,old).replace(marker+stamp+b''.join(out),marker)==src
(p/'trial.html').write_bytes(copy)
(p/'manifest.json').write_text(json.dumps(dict(original=sha(src),trial=sha(copy),levels=manifest),indent=2))
print(len(copy),sha(copy),sum(m['bytes'] for m in manifest))
