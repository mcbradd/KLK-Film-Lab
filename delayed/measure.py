"""Private 09 observer. The default path makes syntax-checked copies only."""
from pathlib import Path
import argparse,hashlib,json,os,subprocess,uuid
root=Path(__file__).resolve().parent
for key in ('TEMP','TMP','TMPDIR'):os.environ[key]=str(root)
os.environ['PYTHONDONTWRITEBYTECODE']='1'
parser=argparse.ArgumentParser()
parser.add_argument('viewer',type=Path)
parser.add_argument('--run',action='store_true')
parser.add_argument('--modes',nargs='+',choices=['control','observe','delayed'],
                    default=['observe','delayed','delayed','observe'])
args=parser.parse_args()
src=args.viewer.read_bytes()
sha=hashlib.sha256(src).hexdigest()
assert sha=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
work=root/uuid.uuid4().hex
work.mkdir()
print(work,flush=True)
def replace(blob,old,new):
    assert blob.count(old)==1,old
    return blob.replace(old,new)
def prepare(mode):
    observer=(root/'observe.js').read_bytes().replace(b'MODE',json.dumps(mode).encode())
    blob=replace(src,b'window.klk={ready:null',observer+b'window.klk={ready:null')
    blob=replace(blob,b'function Rc(){if(!qn||Ec)return;let s=cn(O.frame,0,Yt);',
        b'function Rc(prime,prepare=false){if(!qn||Ec)return;let s=cn(prime??O.frame,0,Yt);')
    blob=replace(blob,b'fx=t.info??null,rn.render(dx,Rt),$a=!1,jt()',
        b'window.busyHooks.render(s,prepare);if(prime!==undefined)return;fx=t.info??null;$a=!1;jt()')
    blob=replace(blob,b'rn.setPixelRatio(1),Qa(),Ow()',b'window.busyHooks.attach(),rn.setPixelRatio(1),Qa(),Ow()')
    if mode=='delayed':
        diagnostics=(root/'diagnostics.js').read_bytes()
        blob=replace(blob,b'window.klk={ready:null',diagnostics+b'window.klk={ready:null')
        blob=replace(blob,b'function w(R){if(s.debug.checkShaderErrors){',
            b'function w(R){window.deferred.verify(i,p,y,E,R,()=>{if(s.debug.checkShaderErrors){')
        blob=replace(blob,b'i.deleteShader(y),i.deleteShader(E),x=new qa(i,p),M=A1(i,p)',
            b'i.deleteShader(y),i.deleteShader(E)});x=new qa(i,p),M=A1(i,p)')
    js=blob.split(b'<script>(()=>',1)[1].split(b'</script>',1)[0]
    subprocess.run(['node','--check','--input-type=commonjs'],input=b'(()=>'+js,check=True)
    path=work/(mode+'.html')
    path.write_bytes(blob)
    return path
paths={mode:prepare(mode) for mode in dict.fromkeys(args.modes)}
if not args.run:
    print('JavaScript syntax verified. No browser or GPU activity.')
    raise SystemExit()
from playwright.sync_api import sync_playwright
results=[]
with sync_playwright() as p:
    for i,mode in enumerate(args.modes):
        profile=work/f'profile-{i}'
        ctx=p.chromium.launch_persistent_context(str(profile),channel='chrome',headless=True,
            viewport={'width':1920,'height':1080},device_scale_factor=1,downloads_path=str(work),
            args=['--enable-gpu','--mute-audio','--disk-cache-dir='+str(profile/'cache')])
        try:
            errors=[]
            page=ctx.pages[0]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            page.goto(paths[mode].as_uri(),wait_until='domcontentloaded')
            page.wait_for_function('window.busyHooks?.trace.readyMS>0',timeout=30000)
            snapshot=page.evaluate('()=>klk.snapshot()')
            assert snapshot['frame']==0 and snapshot['poster'] and snapshot['effects']
            assert [snapshot['width'],snapshot['height']]==[1920,1080]
            trace=page.evaluate('()=>window.busyHooks.run()')
            if mode=='delayed':
                page.wait_for_function('window.deferred.pending.size===0',timeout=25000)
                diagnostics=page.evaluate('()=>({records:deferred.records,failures:deferred.failures})')
                assert len(diagnostics['records'])==trace['spans'][-1]['after'][0]
                assert all(r.get('checked') and r['linked'] and r['vertex'] and r['fragment'] for r in diagnostics['records'])
                assert not diagnostics['failures'],diagnostics['failures']
                trace['diagnostics']=diagnostics
            assert not errors,errors
            assert page.evaluate('()=>klk.snapshot().frame')==0
            assert [r['frame'] for r in trace['spans'] if r['phase']=='render'][-9:]==[2,2,66,66,156,156,300,300,0]
            for span in trace['spans']:
                if 'scene' in span:
                    span['sceneSHA']=hashlib.sha256(span.pop('scene').encode()).hexdigest()
            if results:
                prior=[s['sceneSHA'] for s in results[0]['trace']['spans'] if s['phase']=='render'][-9:]
                tested=[s['sceneSHA'] for s in trace['spans'] if s['phase']=='render'][-9:]
                assert tested==prior,'Scene drift'
            results.append(dict(mode=mode,chrome=ctx.browser.version,trace=trace))
            (work/'result.json').write_text(json.dumps(dict(build=sha,runs=results),indent=2))
            print(mode,[(x['frame'],round(x['wallMS'],2)) for x in trace['spans'] if x['phase']=='render'],flush=True)
        finally:
            ctx.close()
