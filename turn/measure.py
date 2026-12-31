"""Reference versus actual r09 joint and camera transforms. Run from DCC."""
from pathlib import Path
import json,hashlib,base64,re,struct,sys
import numpy as np
import cv2
from scipy.spatial.transform import Rotation,Slerp
cv2.setNumThreads(1)
cv2.ocl.setUseOpenCL(False)
here=Path(__file__).resolve().parent
if len(sys.argv)!=2:raise SystemExit('Run from DCC with python measure.py <path to KLK_Homage.mp4>')
ref=Path(sys.argv[1])
viewer=Path('Senketsu-09.html')
video=Path('Senketsu-09.mp4')
sha=lambda data:hashlib.sha256(data).hexdigest()
html=viewer.read_bytes()
assert sha(html)=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
def read(name):
    return base64.b64decode(re.search(b'data-resource="'+name.encode()+b'">([^<]+)',html)[1])
def frames(path):
    cap=cv2.VideoCapture(str(path),cv2.CAP_FFMPEG)
    assert cap.get(cv2.CAP_PROP_FRAME_COUNT)==361 and cap.get(cv2.CAP_PROP_FPS)==24
    result={}
    for i in range(55):
        ok,frame=cap.read()
        assert ok
        if i in [36,42,54]:
            result[i]=frame
    cap.release()
    return result
source=frames(ref)
cut=frames(video)
assert source[36].shape==(720,1280,3) and cut[36].shape==(1080,1920,3)
# Four-point stars with visible centers at all three times. Include lower-contrast
# examples, but retain only patches with normalized correlation >= 0.7.
stars=[(1126,95),(1215,174),(99,419),(319,103),(935,218),(1098,454),(1071,556),(387,541)]
def offsets(a,b,radius=35):
    rows=[]
    for x,y in stars:
        template=source[a][y-25:y+26,x-25:x+26,1]
        size=min(25,x,y,1279-x,719-y)
        margin=min(radius,x-size,y-size,1279-x-size,719-y-size)
        search=source[b][y-size-margin:y+size+margin+1,x-size-margin:x+size+margin+1,1]
        c=cv2.matchTemplate(search,template,cv2.TM_CCOEFF_NORMED)
        _,score,_,(u,v)=cv2.minMaxLoc(c)
        candidate=search[v:v+51,u:u+51]
        back=source[a][y-size-margin:y+size+margin+1,x-size-margin:x+size+margin+1,1]
        _,_,_,(bx,by)=cv2.minMaxLoc(cv2.matchTemplate(back,candidate,cv2.TM_CCOEFF_NORMED))
        rows.append(dict(center=[x,y],correlation=round(score,4),dx=u-margin,dy=v-margin,
                         returnError=float(np.hypot(bx-margin,by-margin))))
    matched=[r for r in rows if r['correlation']>=.7 and r['returnError']<=2]
    d=np.array([[r['dx'],r['dy']] for r in matched])
    return dict(start=a,end=b,matched=len(d),medianXY=np.median(d,0).tolist(),
                maxPixels=float(np.max(np.linalg.norm(d,axis=1))),patches=rows)
blob=read('film')
length=struct.unpack_from('<I',blob,12)[0]
doc=json.loads(blob[20:20+length])
nodes=doc['nodes']
clip=doc['animations'][0]
def array(i):
    ac=doc['accessors'][i]
    view=doc['bufferViews'][ac['bufferView']]
    assert ac['componentType']==5126 and not view.get('byteStride')
    count={'SCALAR':1,'VEC3':3,'VEC4':4}[ac['type']]
    start=28+length+view.get('byteOffset',0)+ac.get('byteOffset',0)
    return np.frombuffer(blob,'<f4',count*ac['count'],start).reshape(-1,count)
tracks={}
for ch in clip['channels']:
    s=clip['samplers'][ch['sampler']]
    assert s['interpolation'] in ['LINEAR','STEP']

    tracks[ch['target']['node'],ch['target']['path']]=array(s['input']).ravel(),array(s['output']),s['interpolation']
def transforms(frame=None):
    world={}
    def visit(i,parent):
        n=nodes[i]
        def value(path,default):
            if frame is None or (i,path) not in tracks:return n.get(path,default)
            t,a,mode=tracks[i,path]
            time=np.clip((frame+1)/24,t[0],t[-1])
            if mode=='STEP':return a[np.searchsorted(t,time,side='right')-1]
            if path=='rotation':return Slerp(t,Rotation.from_quat(a))(time).as_quat()
            return [np.interp(time,t,c) for c in a.T]
        m=np.eye(4)
        m[:3,:3]=Rotation.from_quat(value('rotation',[0,0,0,1])).as_matrix()*value('scale',[1,1,1])
        m[:3,3]=value('translation',[0,0,0])
        world[n['name'].split(':')[-1]]=parent@m
        for child in n.get('children',[]):visit(child,parent@m)
    for i in doc['scenes'][doc['scene']]['nodes']:visit(i,np.eye(4))
    return world
bind=transforms()
motion=json.loads(read('motion'))['frames']
def pose(f):
    m=transforms(f)
    c=motion[f]['camera']
    camera=np.array(c['position'])
    target=np.array(c['target'])
    axis=camera-target
    distance=np.linalg.norm(axis)
    def yaw(v):return np.degrees(np.arctan2(v[0],v[2]))%360
    def local_yaw(bone):
        delta=m[bone]@np.linalg.inv(bind[bone])
        return yaw(delta[:3,2])
    def screen(bone):
        p=m[bone][:3,3]-camera
        assert axis[0]==axis[1]==0 and c['roll']==0
        return np.array([640,360])+np.array([1,-1])*p[:2]/(-p[2])*360/np.tan(np.radians(c['fov']/2))
    a,b=screen('LeftArm'),screen('RightArm')
    return dict(frame=f,camera=camera.tolist(),target=target.tolist(),azimuth=yaw(axis),fov=c['fov'],distance=distance,
        pelvis=local_yaw('Hips'),chest=local_yaw('Spine2'),head=local_yaw('Head'),
        projectedShoulderWidth=np.linalg.norm(a-b),projectedShoulderVector=(a-b).tolist(),
        authored=[motion[f]['heading'],motion[f]['chest'][0],motion[f]['gaze'][0]])
poses=[pose(i) for i in source]
def configuration(a,b):
    # Wider search checks whether a stronger alignment beats the same location.
    data=offsets(a,b,150)
    return data
def camera_delta(a,b):
    t=np.array(b['camera'])-np.array(a['camera'])
    return dict(start=a['frame'],end=b['frame'],translationM=t.tolist(),
                cameraAzimuthDelta=b['azimuth']-a['azimuth'],
                gainAtZ0=a['distance']/b['distance'],
                yawDelta=[b[key]-a[key] for key in ('pelvis','chest','head')])
def cycle(records):
    check=[]
    for i,(a,b,c) in enumerate(zip(*(r['patches'] for r in records))):
        residual=np.hypot(a['dx']+b['dx']-c['dx'],a['dy']+b['dy']-c['dy'])
        if all(r['correlation']>=.7 and r['returnError']<=2 for r in [a,b,c]) and residual<=3:
            check.append(dict(center=a['center'],residual=float(residual),
                              largestShift=float(max(np.hypot(r['dx'],r['dy']) for r in (a,b,c)))))
    return check
result=dict(source=sha(ref.read_bytes()),viewer=sha(html),film=sha(video.read_bytes()),fps=24,frameBase=0,referencePixels=[1280,720],
            starMotion=[offsets(a,b) for a,b in [(36,42),(42,54),(36,54)]],
            wideSearch=[configuration(a,b) for a,b in [(36,42),(42,54),(36,54)]],
            cameraDelta=[camera_delta(a,b) for a,b in [(poses[0],poses[1]),(poses[1],poses[2]),(poses[0],poses[2])]],poses=poses)
result['cycle']=cycle(result['wideSearch'])
print(result['cycle'])
(here/'result.json').write_text(json.dumps(result,indent=2)+'\n')
print(result["cameraDelta"])
print([{k:v for k,v in r.items() if k!='patches'} for r in result['wideSearch']])
