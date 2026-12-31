"""Run only after GPU clearance. No NVIDIA process or browser starts without --run."""
import argparse, csv, hashlib, json, os, shutil, subprocess, time, threading
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory
from contextlib import contextmanager
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent
FIELDS=['timestamp','clocks.current.graphics','clocks.current.memory','pstate','utilization.gpu']
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def parse_clock(line,received):
    stamp,graphics,memory,state,load=next(csv.reader([line],skipinitialspace=True))
    return dict(ms=datetime.strptime(stamp,'%Y/%m/%d %H:%M:%S.%f').timestamp()*1000,
        receivedMS=received,graphicsMHz=int(graphics),memoryMHz=int(memory),pstate=state,gpuPercent=int(load))

@contextmanager
def observe(enabled,args,trial):
    if not enabled:
        yield
        return
    command=[args.smi,'--id='+args.device,'--query-gpu='+','.join(FIELDS),
             '--format=csv,noheader,nounits','--loop-ms='+str(args.interval)]
    proc=subprocess.Popen(command,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,
        creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    ready=threading.Event()
    def pump():
        for line in proc.stdout:
            try:
                trial['clock'].append(parse_clock(line,time.time()*1000))
            except (ValueError,OverflowError):
                trial['clockErrors'].append(line[:220].strip())
            ready.set()
    worker=threading.Thread(target=pump,daemon=True)
    worker.start()
    try:
        if not ready.wait(5) or not trial['clock']:
            raise RuntimeError('NVIDIA clock reader unavailable: '+str(trial['clockErrors']))
        yield
    finally:
        proc.terminate()
        try:proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()
        worker.join(timeout=2)
        proc.stdout.close()

def trial(browser,filename,mode,args,script):
    name,source,sha=filename
    monitor,warm,reverse=mode
    record=dict(name=name,sha256=sha,monitored=monitor,warm=warm,reverse=reverse,
        clock=[],clockErrors=[],errors=[])
    config=dict(poses=[dict(frame=13,yaw=0,pitch=0,fit=False),
                       dict(frame=307,yaw=270,pitch=0,fit=False),
                       dict(frame=307,yaw=270,pitch=0,fit=True)],
        blocks=args.blocks,warmup=6,prewarm=args.warmframes if warm else 0,timeoutMS=3000)
    page=browser.new_page()
    page.on('pageerror',lambda error:record['errors'].append(str(error)))
    page.on('requestfailed',lambda req:record['errors'].append(req.url[:90]))
    try:
        page.goto(source.as_uri())
        page.wait_for_function('!!window.klk')
        page.evaluate('async()=>{await klk.ready}')
        with observe(monitor,args,record):
            record['profile']=page.evaluate('('+script+')',config)
    finally:
        page.close()
    result=record['profile']
    if record['errors'] or not result['ext'] or not result['counterBits'] or result['viewport']!=[1920,1080]:
        raise RuntimeError(str(record['errors'] or 'Unsupported renderer or query timer'))
    return record

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--original',type=Path,required=True)
    parser.add_argument('--inspection',type=Path,required=True)
    parser.add_argument('--output',type=Path,default=ROOT/'trace.json')
    parser.add_argument('--temp',type=Path,default=ROOT)
    parser.add_argument('--chrome',default='chrome')
    parser.add_argument('--smi',default=shutil.which('nvidia-smi') or 'nvidia-smi')
    parser.add_argument('--device',default='0')
    parser.add_argument('--interval',type=int,default=100)
    parser.add_argument('--blocks',type=int,default=6)
    parser.add_argument('--warmframes',type=int,default=180)
    parser.add_argument('--conditions',choices=['all','short','warm','baseline','monitored'],default='all')
    parser.add_argument('--run',action='store_true')
    args=parser.parse_args()
    if args.interval<50 or args.blocks<1 or args.warmframes<1:parser.error('Check intervals, block count and warm frames')
    files=[(name,path.resolve(),digest(path)) for name,path in [('original',args.original),('inspection',args.inspection)]]
    script=(ROOT/'profile.js').read_text()
    schedule=[(False,False,False),(True,False,True),(True,True,False),(False,True,True),
              (False,True,False),(True,True,True),(True,False,False),(False,False,True)]
    filter_map={'all':lambda m:True,'short':lambda m:not m[1],'warm':lambda m:m[1],
        'baseline':lambda m:not m[0],'monitored':lambda m:m[0]}
    schedule=[m for m in schedule if filter_map[args.conditions](m)]
    report=dict(files={name:sha for name,path,sha in files},scriptSha256=digest(ROOT/'profile.js'),
        clockFields=FIELDS,intervalMS=args.interval,device=args.device,schedule=schedule,runs=[])
    if not args.run:
        print(json.dumps(report,indent=2))
        return
    args.temp.mkdir(parents=True,exist_ok=True)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    if args.output.exists():parser.error('Choose a fresh --output path')
    os.environ['TEMP']=os.environ['TMP']=os.environ['TMPDIR']=str(args.temp.resolve())
    with sync_playwright() as pw:
        for mode in schedule:
            for item in (files[::-1] if mode[2] else files):
                with TemporaryDirectory(dir=args.temp,ignore_cleanup_errors=True) as tmp:
                    browser=pw.chromium.launch_persistent_context(tmp,channel=args.chrome,headless=True,
                        viewport=dict(width=1920,height=1080),device_scale_factor=1,args=['--enable-gpu','--mute-audio'])
                    try:
                        report['chrome']=browser.browser.version
                        record=trial(browser,item,mode,args,script)
                        report['runs'].append(record)
                        args.output.write_text(json.dumps(report,separators=(',',':')))
                        print(len(report['runs']),item[0],mode,len(record['clock']),flush=True)
                    finally:
                        browser.close()
if __name__=='__main__':
    main()
