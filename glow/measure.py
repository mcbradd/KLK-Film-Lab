"""Run from DCC after clearance. No browser launch without --run."""
from pathlib import Path
import hashlib,json,os,io,base64,sys
from tempfile import TemporaryDirectory
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
root=Path(os.environ['PRIVATE_WORK']).resolve()
os.environ['TEMP']=os.environ['TMP']=str(root)
trial=root/'trial.html'
manifest=json.loads((root/'manifest.json').read_text())
assert hashlib.sha256(trial.read_bytes()).hexdigest()==manifest['trial']
views=[(f,yaw) for f in [1.125,2.265625,3.5,6.2,8] for yaw in [0,45,90,150,270]]
views+=[(1.015625,0),(1.5,0),(2,0),(2.5,0),(3,0),(4,0),(5,0),(11,0),(16,0)]
def compare(base,img):
    delta=np.max(np.abs(base.astype(np.int16)-img.astype(np.int16)),axis=2)
    lit=(delta>=8)
    y,x=np.nonzero(lit)
    return dict(changed=int(np.count_nonzero(delta)),changed8=int(lit.sum()),changed32=int((delta>=32).sum()),
        peak=int(delta.max()),mean=float(delta.mean()),box=[int(x.min()),int(y.min()),int(x.max()),int(y.max())] if len(x) else None)
def run():
    errors=[]
    rows=[]
    with TemporaryDirectory(dir=root,ignore_cleanup_errors=True) as tmp,sync_playwright() as pw:
        browser=pw.chromium.launch_persistent_context(tmp,channel='chrome',headless=True,
            viewport={'width':1920,'height':1080},device_scale_factor=1,args=['--enable-gpu','--mute-audio'])
        try:
            page=browser.new_page()
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(trial.as_uri())
            page.wait_for_function('!!window.klk')
            page.evaluate('async()=>{await klk.ready}')
            info=page.evaluate("""()=>{
                const gl=document.querySelector('#film').getContext('webgl2')
                return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
                    width:gl.drawingBufferWidth,height:gl.drawingBufferHeight}
            }""")
            assert [info['width'],info['height']]==[1920,1080]
            for f,yaw in views:
                outputs={}
                refs=[]
                light=[]
                points={}
                modes=['off','authored','peak','late','offAgain']
                for mode in modes:
                    shot=page.evaluate("""([frame,yaw,mode])=>{
                        window.glowMode=mode==='offAgain'?'off':mode
                        window.glowPoint=null
                        const data=klk.capture(frame,{effects:true,zoom:1,fit:false,portrait:false,yaw,pitch:0,wind:true,performance:true,look:'auto'})
                        const gl=document.querySelector('#film').getContext('webgl2')
                        const state=klk.snapshot()
                        return {data,light:window.glowLight,marker:window.glowPoint,camera:state.camera,frame:state.frame,error:gl.getError()}
                    }""",[f,yaw,mode])
                    assert shot['error']==0 and shot['frame']==f
                    assert bool(shot['marker'])==bool(mode in ['authored','peak','late'])
                    refs.append(shot['camera'])
                    light.append(shot['light'])
                    if shot['marker']:
                        m=shot['marker']
                        points[mode]=dict(offsetMM=float(np.linalg.norm(np.array(m['marker'])-m['center'])*1000),
                           wristMM=float(np.linalg.norm(np.array(m['wrist'])-m['center'])*1000))
                    raw=base64.b64decode(shot['data'].split(',')[1])
                    outputs[mode]=np.asarray(Image.open(io.BytesIO(raw)).convert('RGB'))
                assert all(camera==refs[0] for camera in refs)
                assert all(value==light[0] for value in light)
                stats={mode:compare(outputs['off'],img) for mode,img in outputs.items() if mode!='off'}
                if f>=6.2:stats['peakCompare']=compare(outputs['authored'],outputs['peak'])
                if f>=8:stats['lateCompare']=compare(outputs['authored'],outputs['late'])
                if yaw==0 and f in [1.125,2.265625,3.5,6.2]:
                    panel=Image.new('RGB',(4*480,270))
                    for col,mode in enumerate(modes[:4]):
                        panel.paste(Image.fromarray(outputs[mode]).resize((480,270),Image.Resampling.LANCZOS),(480*col,0))
                    panel.save(root/f'frame-{f}.png')
                rows.append(dict(frame=f,yaw=yaw,lightStable=True,lightIntensity=light[0][-1],points=points,stats=stats))
                (root/'partial.json').write_text(json.dumps(rows))
                print(f,yaw,[stats[name]['changed8'] for name in modes[1:]],stats.get('peakCompare',''),flush=True)
            result=dict(manifest=manifest,info=info,browser=browser.browser.version,rows=rows,errors=errors)
            (root/'trace.json').write_text(json.dumps(result,indent=2))
            assert not errors,errors
        finally:
            browser.close()
if __name__=='__main__':
    if sys.argv[1:]==['--run']:run()
    else:print('Dry run: trial verified,',len(views),'views. Browser idle.')
