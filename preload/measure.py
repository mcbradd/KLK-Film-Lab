"""Prepare private r09 viewers or run the explicitly authorized test from DCC."""
from pathlib import Path
import hashlib,json,os,sys,uuid,argparse,subprocess
root=Path(__file__).resolve().parent
os.environ['TEMP']=os.environ['TMP']=os.environ['TMPDIR']=str(root)
os.environ['PYTHONDONTWRITEBYTECODE']='1'
parser=argparse.ArgumentParser()
parser.add_argument('viewer',type=Path)
parser.add_argument('--run',action='store_true',help='Explicitly authorize Chrome and GPU playback')
parser.add_argument('--repeats',type=int,default=2)
args=parser.parse_args()
src=args.viewer.read_bytes()
sha=lambda blob:hashlib.sha256(blob).hexdigest()
assert sha(src)=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
observer=(root/'observe.js').read_bytes()
def replace(blob,old,new):
    assert blob.count(old)==1,old
    return blob.replace(old,new)
def prepare(mode):
    blob=replace(src,b'function Rc(){if(!qn||Ec)return;',b'function Rc(prime=false){if((!qn&&!prime)||Ec)return;')
    blob=replace(blob,b'fx=t.info??null,rn.render(dx,Rt),$a=!1,jt()',b'fx=t.info??null;if(prime)return;window.inspectRender(s);$a=!1;jt()')
    blob=replace(blob,b'$a)try{Rc()}catch(t)',b'$a)try{Rc();window.markTrial(s)}catch(t)')
    blob=replace(blob,b'Ls.copy(Rt);let e=Number.isFinite(ja.posterFrame)',b'Ls.copy(Rt);await window.warm();let e=Number.isFinite(ja.posterFrame)')
    blob=replace(blob,b'window.klk={ready:null',observer.replace(b'MODE',json.dumps(mode).encode())+b'window.klk={ready:null')
    script=blob.split(b'<script>(()=>',1)[1].split(b'</script>',1)[0]
    subprocess.run(['node','--check','--input-type=commonjs'],input=b'(()=>'+script,check=True)
    path=work/(mode+'.html')
    path.write_bytes(blob)
    return path
modes=['baseline','compile','draw']
paths={mode:prepare(mode) for mode in modes}
if not args.run:
    print('Syntax checked. No browser or GPU activity.')
    sys.exit()
from playwright.sync_api import sync_playwright
import numpy as np,cv2,base64
cv2.setNumThreads(1)
cv2.ocl.setUseOpenCL(False)
checks=[0,2,15,66,101,155,156,298,300,360]
baseline={}
errors=[]
def capture(page,frame):
    result=page.evaluate('''f=>{
        const image=klk.capture(f,{effects:true,fit:false,portrait:false,yaw:0,pitch:0,look:"auto"})
        const s=klk.snapshot()
        if(s.frame!==f||!s.render.triangles)throw Error('Invalid parity pose')
        return image
    }''',frame)
    return cv2.imdecode(np.frombuffer(base64.b64decode(result.split(',')[1]),dtype=np.uint8),cv2.IMREAD_COLOR)
def compare(image,reference):
    diff=np.abs(image.astype(np.int16)-reference).max(axis=2)
    return dict(peak=int(diff.max()),changed=int(np.count_nonzero(diff)),over8=int(np.count_nonzero(diff>8)))
def execute(p,mode,i):
    profile=work/f'profile-{i}'
    ctx=p.chromium.launch_persistent_context(str(profile),channel='chrome',headless=True,
        viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
        args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(profile/'cache')])
    try:
        page=ctx.pages[0]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.goto(paths[mode].as_uri())
        page.evaluate('async()=>{await klk.ready}')
        info=page.evaluate('''()=>{
            const s=klk.snapshot(),gl=document.querySelector('#film').getContext('webgl2')
            return {width:s.width,height:s.height,dpr:devicePixelRatio,frame:s.frame,
                renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}
        }''')
        assert [info['width'],info['height'],info['dpr'],info['frame']]==[1920,1080,1,0],info
        for name in ['cold','warm']:
            page.evaluate('''name=>{klk.reset();window.startTrial(name);klk.play()}''',name)
            page.wait_for_function('!klk.snapshot().playing&&klk.snapshot().frame===360',timeout=25000)
            page.evaluate('async()=>{await window.endTrial()}')
        trace=page.evaluate('()=>window.trial')
        assert not trace['disjoint'] and trace['timer'] and not errors,errors
        for phase in ['cold','warm']:
            samples=[r for r in trace['samples'] if r['phase']==phase and 'callbackMS' in r]
            assert len(samples)>300 and samples[0]['frame']<5 and samples[-1]['frame']==360
            assert all('gpuMS' in r for r in samples)
        parity=[]
        for f in checks:
            img=capture(page,f)
            if i==0:baseline[f]=img
            repeat=capture(page,f)
            parity.append(dict(frame=f,baseline=compare(img,baseline[f]),repeat=compare(repeat,img)))
        return dict(mode=mode,build=sha(src),chrome=ctx.browser.version,info=info,trace=trace,parity=parity)
    finally:
        ctx.close()
runs=[]
with sync_playwright() as p:
    for i,mode in enumerate((modes+modes[::-1])*args.repeats):
        row=execute(p,mode,i)
        runs.append(row)
        (work/'result.json').write_text(json.dumps(dict(runs=runs,errors=errors),indent=2))
        print(mode,row['trace']['readyMS'],flush=True)
assert not errors,errors
