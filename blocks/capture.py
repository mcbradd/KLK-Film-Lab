"""python blocks/capture.py Lead.glb KTX_EXE PRIVATE_SCRATCH"""
from pathlib import Path
from PIL import Image
import numpy as np,struct,json,hashlib,sys,io,subprocess,time
lead,ktx,work=map(lambda x:Path(x).resolve(),sys.argv[1:])
work.mkdir(exist_ok=True,parents=True)
src=lead.read_bytes()
sha=hashlib.sha256(src).hexdigest()
assert sha=='662b8fde07732f973ac4c61738236b0b315d3538bb939140f19531ae0f58b0d7'
n=struct.unpack_from('<I',src,12)[0]
doc=json.loads(src[20:20+n])
ids=sorted({doc['textures'][m['normalTexture']['index']]['source'] for m in doc['materials'] if 'normalTexture' in m})
assert ids==[0,3,6]
def tool(*args):
    subprocess.run([ktx,*args],check=True)
def measure(a,b):
    angles=[]
    for y in range(0,4096,64):
        def unit(p):
            v=p[y:y+64,:,:3].astype(np.float64)-127.5
            return v/np.linalg.norm(v,axis=2,keepdims=True)
        x,z=unit(a),unit(b)
        angles.append(np.degrees(np.arccos(np.clip((x*z).sum(axis=2),-1,1))).astype('f4'))
    deg=np.concatenate(angles)
    return dict(p50=float(np.median(deg)),p95=float(np.percentile(deg,95)),p99=float(np.percentile(deg,99)),maximum=float(deg.max()),over5=int((deg>5).sum()))
rows=[]
for i in ids:
    v=doc['bufferViews'][doc['images'][i]['bufferView']]
    start=28+n+v['byteOffset']
    image=Image.open(io.BytesIO(src[start:start+v['byteLength']])).convert('RGB')
    assert image.size==(4096,4096)
    png=work/f'{i}.png'
    image.save(png,compress_level=1)
    packed=work/f'{i}.ktx2'
    t=time.perf_counter()
    tool('create','--format','R8G8B8A8_UNORM','--assign-tf','linear','--assign-primaries','none','--generate-mipmap','--encode','uastc','--uastc-quality','2','--zstd','9','--threads','3',png,packed)
    elapsed=time.perf_counter()-t
    tool('validate',packed)
    header=packed.read_bytes()[:80]
    levels=struct.unpack_from('<I',header,40)[0]
    assert levels==13
    row=dict(image=i,jpeg=v['byteLength'],ktx2=packed.stat().st_size,encodeSec=round(elapsed,3),levels=levels,mips=[])
    for l in range(levels):
        raw=work/f'{i}-{l}.bc7'
        tool('extract','--level',str(l),'--transcode','bc7','--raw',packed,raw)
        w=4096>>l
        assert raw.stat().st_size==((w+3)//4)**2*16
        row['mips'].append(raw.stat().st_size)
        if l==0:
            decoded=Image.frombytes('RGBA',(w,w),raw.read_bytes(),'bcn',(7,'BC7'))
            row['angle']=measure(np.asarray(image),np.asarray(decoded))
    print(row,flush=True)
    rows.append(row)
    Path(__file__).with_name('trace.json').write_text(json.dumps(dict(sha=sha,rows=rows),indent=2)+'\n')
