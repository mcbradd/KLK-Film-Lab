"""Independent animation-worker proof. Use only a private copy of the original viewer."""
import argparse,hashlib,json,os,subprocess,uuid,asyncio
from pathlib import Path
root=Path(__file__).resolve().parent
for name in ('TEMP','TMP','TMPDIR'):os.environ[name]=str(root)
os.environ['PYTHONDONTWRITEBYTECODE']='1'
parser=argparse.ArgumentParser()
parser.add_argument('viewer',type=Path)
parser.add_argument('--mode',choices=['delay','buffer','reference'],required=True)
parser.add_argument('--run',action='store_true')
parser.add_argument('--repeats',type=int,default=2)
args=parser.parse_args()
original=args.viewer.read_bytes()
digest=hashlib.sha256(original).hexdigest()
assert digest=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
def replace(source,a,b):
    assert source.count(a)==1,a
    return source.replace(a,b)
def trim(source,start,end,new):
    i=source.index(start)
    j=source.index(end,i)
    return source[:i]+new+source[j:]
def syntax(js):
    check=subprocess.run(['node','--check','--input-type=commonjs'],input=js,capture_output=True)
    if check.returncode:raise RuntimeError(check.stderr[-500:].decode())
start=b'<script>(()=>'
prefix,body=original.split(start,1)
script,suffix=body.split(b'</script>',1)
engine=script[:script.index(b'var fe=s=>document.getElementById')]
worker=b'(()=>{const MODE='+json.dumps(args.mode).encode()+b';'+engine.lstrip()[1:]+(root/'worker.js').read_bytes()+b'})();'
syntax(worker)
host=b'const MODE='+json.dumps(args.mode).encode()+b';'+(root/'host.js').read_bytes().replace(b'WORKER_SOURCE',json.dumps(worker.decode()).encode())
script=trim(script,b'function Rc(){',b'function vm(){',b'function Rc(){window.bridge.compose()}')
script=trim(script,b'function Qa(){',b'function Pw(',b'function Qa(){window.bridge.resize()}')
script=trim(script,b'async function Bw(){',b'window.klk={ready:null',host+b'async function Bw(){return window.bridge.launch()}')
script=replace(script,b'function Iw(s){if(xd=0,!qn||Ec)return;',b'function Iw(s){if(xd=0,!qn||Ec)return;if(window.bridge.tick(s))return;')
script=replace(script,b'function Sd(){if(sn){if(!O.playing',b'function Sd(){if(sn){if(window.bridge.waiting()||!O.playing')
script=replace(script,b'O.poster=!1,O.playing=!0,si=performance.now(),Kt(),jt(),St()',b'O.poster=!1,O.playing=!0,window.bridge.play(),si=performance.now(),Kt(),jt(),St()')
script=replace(script,b'function Td(){O.playing=!1,jt()',b'function Td(){O.playing=!1,window.bridge.pause(),jt()')
syntax(b'(()=>'+script)
output=work/'worker-trial.html'
output.write_bytes(prefix+start+script+b'</script>'+suffix)
if not args.run:
    print('Both scripts passed syntax checks.')
    raise SystemExit()
from playwright.async_api import async_playwright
async def execute(p,i):
    profile=work/f'profile-{i}'
    ctx=await p.chromium.launch_persistent_context(str(profile),channel='chrome',headless=True,
        viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
        args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(profile/'cache')])
    try:
        errors=[]
        page=ctx.pages[0]
        session=await ctx.new_cdp_session(page)
        sent=asyncio.Event()
        images=[]
        async def frame(payload):
            await session.send('Page.screencastFrameAck',{'sessionId':payload['sessionId']})
            images.append((payload['metadata']['timestamp']*1000,payload['data']))
        session.on('Page.screencastFrame',lambda payload:asyncio.create_task(frame(payload)))
        await session.send('Page.startScreencast',dict(format='jpeg',quality=90,maxWidth=960,maxHeight=540,everyNthFrame=1))
        async def press():
            key=dict(key=' ',code='Space',windowsVirtualKeyCode=32,nativeVirtualKeyCode=32)
            await session.send('Input.dispatchKeyEvent',dict(type='rawKeyDown',**key))
            await session.send('Input.dispatchKeyEvent',dict(type='keyUp',**key))
            sent.set()
        def message(e):
            if e.text=='offscreen09-first-draw':asyncio.create_task(press())
            if e.type=='error':errors.append(e.text)
        page.on('console',message)
        page.on('pageerror',lambda e:errors.append(str(e)))
        await page.goto(output.as_uri(),wait_until='domcontentloaded',timeout=30000)
        await page.wait_for_function('window.workerTrial?.readyMS>0||document.querySelector("#retry")?.hidden===false',timeout=30000)
        assert not errors,errors
        await asyncio.wait_for(sent.wait(),timeout=15)
        await page.wait_for_function('window.workerTrial?.ackMS>0',timeout=12000)
        await asyncio.sleep(2.4 if args.mode=='reference' else 1.25)
        await session.send('Page.stopScreencast')
        if args.mode=='reference':await page.evaluate('()=>document.querySelector("div[aria-hidden=true]")?.remove()')
        await page.wait_for_function('!klk.snapshot().playing&&klk.snapshot().frame===360',timeout=25000)
        await page.wait_for_function('workerTrial.frames.at(-1)?.frame===360',timeout=5000)
        result=await page.evaluate('()=>({trial:workerTrial,final:klk.snapshot(),overlay:!!document.querySelector("canvas[aria-hidden=true]")})')
        t=result['trial']
        assert not errors,errors
        assert not result['overlay'] and not result['final']['playing'] and result['final']['frame']==360
        key=t['key']
        assert key['trusted'] and t['firstFrame']==0 and t['playFrame']==0
        prime=next((r for r in t['frames'] if r['phase']=='prime' and r['frame']==66),t['frames'][0])
        play=next(r for r in t['frames'] if r['phase']=='play')
        assert all(a[1]<=b[1] for a,b in zip(t['callbacks'],t['callbacks'][1:]))
        gaps=[b[0]-a[0] for a,b in zip(t['callbacks'],t['callbacks'][1:])]
        assert t['playLabel']=='Pause'
        submissions=[r for r in t['frames'] if r['phase'] in ['play','playback']]
        assert all(a['info']['frame']<=b['info']['frame'] for a,b in zip(submissions,submissions[1:]))
        submittedGaps=[b['drawEnd']-a['drawEnd'] for a,b in zip(submissions,submissions[1:])]
        summary=dict(confirmed=prime['drawStart']<key['issued']<prime['drawEnd'],
            drawMS=prime['drawEnd']-prime['drawStart'],queueMS=key['handled']-key['issued'],
            firstRAFms=t['firstRAF']-key['issued'],hudMS=t['hudMS']-key['issued'],firstSubmitMS=play['drawEnd']-key['issued'],
            ackMS=t['ackMS']-key['issued'],firstFrame=play['frame'],
            remainingMS=prime['drawEnd']-key['issued'],peakGapMS=max(gaps),
            maxSubmitGapMS=max(submittedGaps),submittedOverBudget=sum(g>1000/24 for g in submittedGaps),
            primed=[r['frame'] for r in t['frames'] if r['phase']=='prime'])
        import base64
        imagefolder=work/f'images-{i}'
        imagefolder.mkdir()
        for index,(time,image) in enumerate(images):
            time=round(time-key['issued'],2)
            (imagefolder/f'{index:04d}-{time}.jpg').write_bytes(base64.b64decode(image))
        print('ready',t['readyMS'],'play',t['playMS']-key['issued'])
        print('captured',len(images),'preview ms',t['previewMS']-key['issued'])
        return dict(build=digest,chrome=ctx.browser.version,summary=summary,**result)
    finally:
        await ctx.close()
async def main():
    runs=[]
    async with async_playwright() as p:
        for i in range(args.repeats):
            row=await execute(p,i)
            runs.append(row)
            print(row['summary'],flush=True)
            (work/'result.json').write_text(json.dumps(runs,indent=2))
asyncio.run(main())
