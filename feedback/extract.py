import json,sys
from pathlib import Path
def joins(root,trial):
    data=json.loads((root/f'trace-{trial}.json').read_bytes())['traceEvents']
    start=next(e['ts'] for e in data if e.get('name')=='feedback-space')
    end=next((e['ts'] for e in data if e.get('name')=='feedback-hide'),start+2100000)
    steps={}
    reporters={}
    for e in data:
        args=e.get('args',{})
        if p:=args.get('chrome_graphics_pipeline'):
            steps.setdefault(p.get('step'),[]).append(e)
        if r:=args.get('frame_reporter'):
            reporters.setdefault((e['pid'],e['tid'],r.get('surface_frame_trace_id')),[]).append(e)
    out=[]
    display_times=[x['ts'] for x in data if x.get('name')=='Display::FrameDisplayed' and start<=x['ts']<=end+80000]
    for e in sorted(data,key=lambda item:item.get('ts',0)):
        if not start<=e.get('ts',0)<=end+80000 or e.get('name')!='LayerTreeHostImpl:snapshot':continue
        a=e['args']
        for rp in a.get('snapshot',{}).get('frame',{}).get('render_passes',[]):
            states=rp['shared_quad_state_list']
            quads=[q for q in rp['quad_list'] if q['material']==9 and q['rect']==[0,0,1920,1080] and states[q['shared_quad_state']['index']]['opacity']==1]
            if not quads:continue
            q=quads[0]
            tag=q['rect_as_target_space_quad'][0]
            assert tag==states[q['shared_quad_state']['index']]['quad_to_target_transform'][3] and tag in range(13)
            gen=[x for x in steps['STEP_GENERATE_COMPOSITOR_FRAME'] if x['pid']==e['pid'] and x['tid']==e['tid'] and x['ts']<=e['ts']<=x['ts']+x.get('dur',0)]
            assert len(gen)==1
            surface=gen[0]['args']['chrome_graphics_pipeline']['surface_frame_trace_id']
            submit=[x for x in steps['STEP_SUBMIT_COMPOSITOR_FRAME'] if x['pid']==e['pid'] and x['tid']==e['tid'] and x['args']['chrome_graphics_pipeline']['surface_frame_trace_id']==surface]
            reports=reporters.get((e['pid'],e['tid'],surface),[])
            reports=[r for r in reports if r['args']['frame_reporter']['layer_tree_host_id']==a['layerTreeId']]
            assert len(submit)==1 and len(reports)==1
            report=reports[0]
            r=report['args']['frame_reporter']
            assert report['ph']=='b'
            term=min(x['ts'] for x in data if x.get('name')=='PipelineReporter' and x['ph']=='e' and x['pid']==report['pid'] and x['tid']==report['tid'] and x.get('id2')==report.get('id2') and x['ts']>report['ts'])
            matching=[x for x in data if x.get('name')=='SubmitCompositorFrameToPresentationCompositorFrame' and x['ph']=='e' and x['pid']==report['pid'] and x['tid']==report['tid'] and x.get('id2')==report.get('id2') and x['ts']==term]
            assert len(matching)==1 and term>e['ts']
            aggregate=[x for x in steps['STEP_SURFACE_AGGREGATION'] if x['args']['chrome_graphics_pipeline'].get('display_trace_id')==r.get('display_trace_id') and surface in x['args']['chrome_graphics_pipeline'].get('aggregated_surface_frame_trace_ids',[])]
            assert len(aggregate)==1 and r['state']=='STATE_PRESENTED_ALL'
            assert term in display_times
            out.append([tag,round((term-start)/1000,3),display_times.count(term)])
    return out

import numpy as np
from PIL import Image
def images(root,index,row):
    for c in sorted(row['capture'],key=lambda c:c['time']):
        if not 0<=c['time']<=2200:continue
        file=next((root/f'images-{index}').glob(f"{c['index']:04d}-*.jpg"))
        with Image.open(file) as image:
            assert image.size==(960,540)
            yield c['time'],np.asarray(image,dtype=np.float32)[90:440,130:830]

def references(root,index,row):
    samples=[]
    for t,image in images(root,index,row):
        if not samples or float(np.abs(image-samples[-1][1]).mean())>1:samples.append((t,image))
    print('calibration',[(i,t) for i,(t,_) in enumerate(samples)])
    if len(samples)!=13:raise ValueError('Incomplete calibration')
    return samples


ref,root=map(Path,sys.argv[1:3])
control=json.loads((ref/'result.json').read_bytes())[0]
samples=references(ref,0,control)
assert len(samples)==13 and not control['traceLoss']
calibration=joins(ref,0)
assert sorted(set(i[0] for i in calibration))==list(range(13))
records=json.loads((root/'result.json').read_bytes())
data=dict(build=control['build'],chrome=control['chrome'],resolution=[1920,1080],
          calibrationCount=len(samples),trials=[])
for i,row in enumerate(records):
    assert row['build']==data['build'] and row['chrome']==data['chrome']
    assert row['summary']['confirmed'] and row['traceLoss'] is False
    assert len({c['sessionId'] for c in row['capture']})==1
    assert len(row['trial']['tags'])==13
    tags=joins(root,i)
    captures=[]
    for time,img in images(root,i,row):
        errors=[float(np.abs(img-ref).mean()) for _,ref in samples]
        tag=int(np.argmin(errors))
        if errors[tag]<0.01:captures.append([tag,time,round(errors[tag],5)])
    data['trials'].append(dict(confirmed=True,readyMS=round(row['trial']['readyMS'],1),
        queueMS=round(row['summary']['queueMS'],1),presentations=tags,captures=captures))
Path(__file__).with_name('metrics.json').write_text(json.dumps(data,separators=(',',':')))
