"""Full native desktop playback at 1920x1080 on local Chrome. Run from DCC."""
import hashlib, json, os, time, math
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import sys
root=Path(sys.argv[3]).resolve()
root.mkdir(parents=True,exist_ok=True)
fit=False
os.environ['TEMP']=os.environ['TMP']=str(root)
files=[
    ('original',Path(sys.argv[1]).resolve(),'53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'),
    ('inspection',Path(sys.argv[2]).resolve(),'32a0a97d2640fb5e2ed39bbe6e6919cadb8ffd30b9fdfa575e21828b9a0aa039')
]
for name,file,expected in files:
    assert hashlib.sha256(file.read_bytes()).hexdigest()==expected
observe="""
window.rows=[];
window.inputCount=0;
window.addEventListener('pointermove',e=>{if(e.buttons===1)inputCount++},{capture:true});
const raf=window.requestAnimationFrame.bind(window);
window.requestAnimationFrame=function(fn){
    if(fn.name!=='Iw')return raf(fn);
    return raf(ts=>{
        const begin=performance.now();
        fn(ts);
        const done=performance.now();
        if(!window.klk)return;
        const s=klk.snapshot();
        if(window.phase&&s.ready)rows.push([ts,begin,done,s.frame,s.yaw,s.pitch,s.playing,s.render.draws,s.render.triangles,inputCount]);
    });
}
window.addEventListener('klk-ready',()=>window.readyMS=performance.now(),{once:true});
"""
def metrics(values):
    values=sorted(values)
    n=len(values)
    return dict(n=n,median=(values[n//2]+values[(n-1)//2])/2,p95=values[math.ceil(.95*n)-1],max=values[-1],
        over33=sum(x>1000/30 for x in values),over50=sum(x>50 for x in values),over100=sum(x>100 for x in values))
def summarize(rows):
    timings=[(b[3],b[0]-a[0],b[1]-a[1],b[2]-b[1]) for a,b in zip(rows,rows[1:])]
    out={}
    for label,lo,hi in [('full',0,361),('opening',0,120),('middle',120,240),('final',240,361)]:
        items=[r for r in timings if lo<=r[0]<hi]
        out[label]=dict(raf=metrics([r[1] for r in items]),callback=metrics([r[2] for r in items]),js=metrics([r[3] for r in items]))
    return out
def run(page,passname):
    page.evaluate("""name=>{window.rows=[];window.inputCount=0;window.phase=name}""",passname)
    if passname.startswith('orbit'):
        page.mouse.move(960,540)
        page.mouse.down()
    page.keyboard.press('Space')
    if passname.startswith('orbit'):
        start=time.perf_counter()
        tick=0
        while True:
            dt=time.perf_counter()-start
            if dt>=15.04:break
            angle=dt*math.tau/7.52
            x=960+785*math.sin(angle)
            y=540+160*math.sin(2*angle)
            page.mouse.move(round(x),round(y))
            tick+=1
            target=start+tick/30
            if time.perf_counter()<target:time.sleep(target-time.perf_counter())
            else:tick=int((time.perf_counter()-start)*30)
        page.mouse.up()
    page.wait_for_function('!klk.snapshot().playing && klk.snapshot().frame===360',timeout=21000)
    raw=page.evaluate("""()=>{window.phase=null;return {rows,inputs:inputCount,state:klk.snapshot()}}""")
    rows=raw['rows']
    assert rows and rows[0][3]<5 and rows[-1][3]==360 and not rows[-1][6]
    assert all(a[3]<=b[3] or (360<=a[3]<361 and b[3]==360 and not b[6]) for a,b in zip(rows,rows[1:]))
    if passname.startswith('orbit'):
        assert raw['inputs']>300 and max(r[4] for r in rows)-min(r[4] for r in rows)>300
    stats=summarize(rows)
    result=dict(name=passname,inputs=raw['inputs'],elapsedMS=rows[-1][0]-rows[0][0],frames=len(rows),lastFrames=[r[3] for r in rows[-4:]],
        memory=[raw['state']['render'][x] for x in ('textures','geometries')],stats=stats)
    print(passname,stats['full']['raf'],flush=True)
    return result,rows
def main(use_fit):
    global fit
    fit=use_fit
    tag='-fit' if fit else ''
    errors=[]
    out=[]
    with sync_playwright() as pw:
        for name,file,expected in files:
            with TemporaryDirectory(dir=root,ignore_cleanup_errors=True) as tmp:
                browser=pw.chromium.launch_persistent_context(tmp,channel='chrome',headless=True,viewport=dict(width=1920,height=1080),
                    device_scale_factor=1,args=['--enable-gpu','--mute-audio'])
                page=browser.new_page()
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('requestfailed',lambda e:errors.append(e.url[:90]))
                page.on('console',lambda e:errors.append(e.text[:180]) if e.type=='error' else None)
                page.add_init_script(observe.replace('inputCount]);','inputCount,s.fit]);') if fit else observe)
                page.goto(file.as_uri())
                page.wait_for_function('!!window.readyMS')
                info=page.evaluate("""()=>{const s=klk.snapshot(),canvas=document.querySelector('#film'),gl=canvas.getContext('webgl2');
                return {width:s.width,height:s.height,dpr:devicePixelRatio,viewport:[innerWidth,innerHeight],client:[canvas.clientWidth,canvas.clientHeight],
                    readyMS:window.readyMS,renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
                    initial:s.frame,look:s.look,wind:s.wind,effects:s.effects,performance:s.performance}}""")
                print(name,info,flush=True)
                assert [info['width'],info['height']]==[1920,1080] and info['dpr']==1
                entry=dict(name=name,sha256=expected,bytes=file.stat().st_size,chrome=browser.browser.version,info=info,passes=[])
                for phase in ['orbit1','orbit2'] if fit else ['cold','orbit1','orbit2','warm']:
                    page.evaluate('klk.reset()')
                    if fit:page.keyboard.press('b')
                    page.wait_for_timeout(180)
                    if fit:
                        assert page.evaluate('klk.snapshot().fit')
                    result,rows=run(page,phase)
                    if fit:assert all(r[10] for r in rows)
                    entry['passes'].append(result)
                    (root/(name+tag+'-'+phase+'.json')).write_text(json.dumps(rows,separators=(',',':')))
                    (root/(name+tag+'.json')).write_text(json.dumps(entry,indent=2))
                browser.close()
                out.append(entry)
    assert not errors,errors

if __name__=='__main__':
    main(False)
    main(True)
