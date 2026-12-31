"""Prepare temporary copies and check syntax. Chrome runs only with explicit --run."""
import argparse,hashlib,json,os,sys,subprocess,uuid
from pathlib import Path
root=Path(__file__).resolve().parent
for key in ('TEMP','TMP','TMPDIR'):os.environ[key]=str(root)
os.environ['PYTHONDONTWRITEBYTECODE']='1'
parser=argparse.ArgumentParser()
parser.add_argument('viewer',type=Path)
parser.add_argument('--run',action='store_true')
args=parser.parse_args()
blob=args.viewer.read_bytes()
sha=hashlib.sha256(blob).hexdigest()
assert sha=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
def replace(source,old,new):
    assert source.count(old)==1,old
    return source.replace(old,new)
def prepare(mode):
    observer=(root/'observer.js').read_bytes().replace(b'MODE',json.dumps(mode).encode())
    source=replace(blob,b'window.klk={ready:null',observer+b'window.klk={ready:null')
    source=replace(source,b'function Rc(){if(!qn||Ec)return;let s=cn(O.frame,0,Yt);',
        b'function Rc(prime){if(!qn||Ec)return;if(prime===undefined)window.posterHooks.compose();let s=cn(prime??O.frame,0,Yt);')
    source=replace(source,b'fx=t.info??null,rn.render(dx,Rt),$a=!1,jt()',
        b'window.posterHooks.render(s,prime);if(prime!==undefined)return;fx=t.info??null;$a=!1;jt()')
    if mode=='idle':source=replace(source,b'function _x(){!qn||O.playing||(',b'function _x(){!qn||O.playing||(window.posterHooks.beforePlay(),')
    source=replace(source,b'function Iw(s){if(xd=0,!qn||Ec)return;',b'function Iw(s){if(xd=0,!qn||Ec)return;window.posterHooks.resetClock(s);')
    js=source.split(b'<script>(()=>',1)[1].split(b'</script>',1)[0]
    subprocess.run(['node','--check','--input-type=commonjs'],input=b'(()=>'+js,check=True)
    path=work/(mode+'.html')
    path.write_bytes(source)
    return path
paths={mode:prepare(mode) for mode in ['baseline','idle']}
if not args.run:
    print('Both temporary copies passed syntax checks. No browser launched.')
    sys.exit()
from playwright.sync_api import sync_playwright
import cv2,numpy as np
cv2.setNumThreads(1)
cv2.ocl.setUseOpenCL(False)
errors=[]
def read(page):
    raw=page.screenshot()
    return cv2.imdecode(np.frombuffer(raw,np.uint8),cv2.IMREAD_COLOR)
def compare(a,b):
    d=np.abs(a.astype(np.int16)-b).max(axis=2)
    return dict(peak=int(d.max()),changed=int(np.count_nonzero(d)),over8=int(np.count_nonzero(d>8)))
def execute(p,mode,interruption,i):
    profile=work/f'profile-{i}'
    ctx=p.chromium.launch_persistent_context(str(profile),channel='chrome',headless=True,
        viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
        args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(profile/'cache')])
    print("Profile ready",mode,flush=True)
    try:
        page=ctx.pages[0]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.add_init_script('''window.callbacks=[]
        const raf=window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame=fn=>fn.name!=='Iw'?raf(fn):raf(ts=>{
            fn(ts)
            if(window.klk&&window.posterTrial){
                const s=klk.snapshot()
                if(s.ready)callbacks.push([ts,s.frame,s.playing,s.poster])
            }
        })''')
        print("Navigating",flush=True)
        page.goto(paths[mode].as_uri(),wait_until="domcontentloaded",timeout=30000)
        print("Document ready",flush=True)
        page.wait_for_function('window.posterTrial?.readyMS>0',timeout=30000)
        print('Poster ready',flush=True)
        info=page.evaluate('''()=>{const s=klk.snapshot(),gl=document.querySelector('#film').getContext('webgl2')
            return {width:s.width,height:s.height,dpr:devicePixelRatio,frame:s.frame,poster:s.poster,
                renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}
        }''')
        assert [info['width'],info['height'],info['dpr'],info['frame'],info['poster']]==[1920,1080,1,0,True],info
        if interruption:
            page.wait_for_function('posterTrial.steps.length>=1 && !posterTrial.finished',timeout=8000)
            marker=page.evaluate('()=>[performance.now(),posterTrial.steps.length]')
            page.keyboard.press('Space')
        else:
            print('Capturing poster',flush=True)
            initial=read(page)
            if mode=='idle':page.wait_for_function('posterTrial.finished>0',timeout=20000)
            else:page.wait_for_timeout(150)
            final=read(page)
            marker=None
            page.keyboard.press('Space')
        print('Start playback',flush=True)
        page.wait_for_function('klk.snapshot().playing',timeout=8000)
        page.wait_for_function('!klk.snapshot().playing&&klk.snapshot().frame===360',timeout=25000)
        data=page.evaluate('()=>({trial:posterTrial,callbacks,final:klk.snapshot()})')
        assert not errors and not data['trial'].get('error'),errors
        assert data['final']['frame']==360 and not data['final']['playing']
        assert not page.locator('canvas[aria-hidden="true"]').count()
        if interruption:
            assert data['trial']['reason']=='keydown' and len(data['trial']['steps'])<4
            assert data['trial']['playFrame']==0
        elif mode=='idle':
            assert data['trial']['reason']=='complete' and len(data['trial']['steps'])==4
        playing=[r for r in data['callbacks'] if r[2]]
        assert playing and all(a[1]<=b[1] for a,b in zip(playing,playing[1:]))
        if mode=='idle':assert playing[0][1]==0
        return dict(mode=mode,interruption=interruption,marker=marker,chrome=ctx.browser.version,
            info=info,trial=data['trial'],callbacks=data['callbacks'],
            posterParity=compare(initial,final) if not interruption else None)
    finally:
        ctx.close()
runs=[]
with sync_playwright() as p:
    for i,(mode,interrupt) in enumerate([('baseline',False),('idle',False),('idle',True),('idle',False),('baseline',False)]):
        row=execute(p,mode,interrupt,i)
        runs.append(row)
        (work/'result.json').write_text(json.dumps(dict(build=sha,runs=runs,errors=errors),indent=2))
        print(mode,interrupt,row['trial']['readyMS'],row['trial'].get('reason'),flush=True)
