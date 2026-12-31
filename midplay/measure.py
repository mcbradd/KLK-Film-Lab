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
path=prepare('idle')
if not args.run:
    print('Syntax verified. No browser launched.')
    sys.exit()
from playwright.async_api import async_playwright
import asyncio,time
async def execute(p,index):
    profile=work/f'profile-{index}'
    ctx=await p.chromium.launch_persistent_context(str(profile),channel='chrome',headless=True,
        viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
        args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(profile/'cache')])
    errors=[]
    try:
        page=ctx.pages[0]
        session=await ctx.new_cdp_session(page)
        sent=asyncio.Event()
        dispatch={}
        async def press():
            dispatch['beginEpochMS']=time.time_ns()/1e6
            key=dict(key=' ',code='Space',windowsVirtualKeyCode=32,nativeVirtualKeyCode=32)
            # No timestamp is supplied. Chrome assigns the actual input time.
            await session.send('Input.dispatchKeyEvent',dict(type='rawKeyDown',**key))
            dispatch['acceptedEpochMS']=time.time_ns()/1e6
            await session.send('Input.dispatchKeyEvent',dict(type='keyUp',**key))
            sent.set()
        def message(e):
            if e.text=='midplay-09-first-draw' and not dispatch.get('queued'):
                dispatch['queued']=True
                asyncio.create_task(press())
            if e.type=='error':errors.append(e.text)
        page.on('console',message)
        page.on('pageerror',lambda e:errors.append(str(e)))
        await page.add_init_script('''window.callbacks=[]
        const raf=window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame=fn=>fn.name!=='Iw'?raf(fn):raf(ts=>{
            fn(ts)
            if(window.klk&&window.posterTrial){
                const s=klk.snapshot()
                if(s.ready)callbacks.push([ts,s.frame,s.playing,s.poster,performance.now()])
            }
        })''')
        await page.goto(path.as_uri(),wait_until='domcontentloaded',timeout=30000)
        await asyncio.wait_for(sent.wait(),timeout=30)
        await page.wait_for_function('window.klk?.snapshot().playing===true',timeout=8000)
        await page.wait_for_function('!klk.snapshot().playing&&klk.snapshot().frame===360',timeout=25000)
        result=await page.evaluate('''()=>({trial:posterTrial,callbacks,origin:performance.timeOrigin,
            final:klk.snapshot(),overlay:!!document.querySelector("canvas[aria-hidden=true]")})''')
        t=result['trial']
        assert not errors and not t.get('error'),errors
        assert not result['overlay'] and result['final']['frame']==360 and not result['final']['playing']
        playing=[r for r in result['callbacks'] if r[2]]
        assert playing and playing[0][1]==0 and all(a[1]<=b[1] for a,b in zip(playing,playing[1:]))
        assert len(t['keys'])==1 and t['keys'][0]['trusted'] and t['keys'][0]['key']==' ' and t['playFrame']==0
        key=t['keys'][0]
        issued=key['issued']
        first=next(r for r in t['renders'] if r['playing'])
        confirmed=t['drawStart']<issued<t['drawEnd']<=key['time']
        summary=dict(confirmed=confirmed,drawStart=t['drawStart'],drawEnd=t['drawEnd'],
          eventMS=issued,handlerMS=key['time'],firstSubmitMS=first['now'],
          queueMS=key['time']-issued,handlerToSubmitMS=first['now']-key['time'],
          totalMS=first['now']-issued,remainingDrawMS=t['drawEnd']-issued,
          firstFrame=first['frame'],steps=[r['frame'] for r in t['steps']],
          callbackGapMS=max(b[0]-a[0] for a,b in zip(playing,playing[1:])),
          hostDispatchMS=dispatch['beginEpochMS']-result['origin'])
        return dict(index=index,build=sha,chrome=ctx.browser.version,summary=summary,dispatch=dispatch,**result)
    finally:
        await ctx.close()
async def main():
    records=[]
    async with async_playwright() as p:
        for i in range(5):
            row=await execute(p,i)
            records.append(row)
            print(row['summary'],flush=True)
            (work/'result.json').write_text(json.dumps(records,indent=2))
            if sum(r['summary']['confirmed'] for r in records)>=2:break
    if not any(r['summary']['confirmed'] for r in records):
        print('No verified mid-draw event. Report as inconclusive.')
asyncio.run(main())
