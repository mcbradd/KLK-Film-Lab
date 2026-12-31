from project import *
film=Path(os.environ['FILM_JS'])
motion=Path(os.environ['MOTION_JSON'])
assert hashlib.sha256(film.read_bytes()).hexdigest()=='1f77344cdb3205e4ee753cfb0f4432d9b614e74c7ce143d7d679cf5274773955'
assert hashlib.sha256(motion.read_bytes()).hexdigest()=='c8428c12378ae2fa72aedecdbddb4c34b46f337c494b4a4e2701086eae770011'
assert b'orbitRing.position.copy(anchors.leftHand)' in film.read_bytes()
frames=np.arange(17*64+1)/64
points,matrices=poses(frames)
gap,hit,proper,pair=surface_gap(points[0][right_faces],points[0][left_faces])
assert not hit
rf=right_faces[pair[0]]
lf=left_faces[pair[1]]
a,b=closest_feature(points[0][rf],points[0][lf])
assert abs(np.linalg.norm(a-b)-gap)<1e-6
def barycentric(pt,face):
    t=np.linalg.lstsq((face[1:]-face[0]).T,pt-face[0],rcond=None)[0]
    return np.r_[1-t.sum(),t]
rw=barycentric(a,points[0][rf])
lw=barycentric(b,points[0][lf])
contact=lw@points[:,lf]
finger=rw@points[:,rf]
wrist=matrices[:,np.where(new['names']=='LeftHand')[0][0],:3,3]*1000
release=2.265625
def candidate(end):
    u=np.clip((frames-release)/(end-release),0,1)
    v=u*u*(3-2*u)
    return contact+(wrist-contact)*v[:,None]
variants={'authored':wrist,'peak':candidate(6.2),'later':candidate(8)}
rows=[]
for i,f in enumerate(frames):
    record=dict(frame=float(f),fingerGapMM=float(np.linalg.norm(contact[i]-finger[i])),centers={})
    for name,center in variants.items():
        record['centers'][name]=dict(contactMM=float(np.linalg.norm(center[i]-contact[i])),
            gapMM=float(point_gap(center[i:i+1],points[i][left_faces])),
            fingerMM=float(point_gap(center[i:i+1],points[i][right_faces])),
            wristMM=float(np.linalg.norm(center[i]-wrist[i])))
    rows.append(record)
print('anchors',rf,lf,rw,lw)
for f in [1,1.125,2,release,3.5,5,6.2,8,11]:
    i=round(f*64)
    print(f,[(k,round(v['contactMM'],2),round(v['gapMM'],2),round(v['fingerMM'],2)) for k,v in rows[i]['centers'].items()])
views=[]
exactPeak={}
for f in [1.015625,1.125,1.5,2,release,3.5,6.2,8,11]:
    i=round(f*64)
    if f!=frames[i]:
        exact,exactMat=poses(np.array([f]))
        body,tris=surfaces(exactMat[0])
        point=lw@exact[0][lf]
        tip=rw@exact[0][rf]
        rig=exactMat[0,np.where(new['names']=='LeftHand')[0][0],:3,3]*1000
    else:
        body,tris=surfaces(matrices[i])
        point=contact[i];tip=finger[i];rig=wrist[i]
    if f==6.2:
        for name in variants:
            pos=rig if name!='later' else point+(rig-point)*(lambda u:u*u*(3-2*u))((f-release)/(8-release))
            exactPeak[name]=dict(contactMM=float(np.linalg.norm(pos-point)),
               gapMM=float(point_gap(pos[None],exact[0][left_faces])),
               fingerMM=float(point_gap(pos[None],exact[0][right_faces])))
    for yaw in [0,45,90,150,270]:
        cam=cameras(motion,f,yaw)
        record=dict(frame=f,yaw=yaw,centers={})
        for name,center in variants.items():
            pos=center[i] if f==frames[i] else rig if name!='later' else point+(rig-point)*(lambda u:u*u*(3-2*u))((f-release)/(8-release))
            line,weights=arc(pos,f)
            seen=visibility(line,body,tris,cam)
            projection=projected(np.stack([pos,point,tip]),cam)
            record['centers'][name]=dict(centerVisible=bool(visibility(pos[None],body,tris,cam)[0]),
                contactPx=float(np.linalg.norm(projection[0,:2]-projection[1,:2])),
                fingerPx=float(np.linalg.norm(projection[0,:2]-projection[2,:2])),
                visibleFraction=float(np.average(seen,weights=weights)))
        views.append(record)
for name,center in variants.items():
    p=np.diff(center,axis=0)*64
    velocity=np.linalg.norm(p,axis=1)
    acceleration=np.linalg.norm(np.diff(p,axis=0)*64,axis=1)
    offsetVelocity=np.linalg.norm(np.diff(center-wrist,axis=0)*64,axis=1)
    print(name,np.max(velocity[64:512]),np.max(acceleration[64:512]),np.max(offsetVelocity[64:512]))
out=dict(exactPeak=exactPeak,firstPeak=6.2,inputs=[new['hash'],hashlib.sha256(film.read_bytes()).hexdigest(),hashlib.sha256(motion.read_bytes()).hexdigest()],
    marker=dict(right=rf.tolist(),left=lf.tolist(),rightWeights=rw.tolist(),leftWeights=lw.tolist()),
    release=release,rows=rows,views=views,visibleInterval=[1,17])
for name,center in variants.items():
    out[name]=dict(speedMMperFrame=np.linalg.norm(np.diff(center,axis=0)*64,axis=1).tolist(),
                   offsetSpeedMMperFrame=np.linalg.norm(np.diff(center-wrist,axis=0)*64,axis=1).tolist())
(root/'trace.json').write_text(json.dumps(out,separators=(',',':')))
