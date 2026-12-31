import json
from pathlib import Path
from thin import *
from numba import njit
@njit
def raster(q,tri,w,h):
    z=np.full((h,w),np.inf)
    for i in range(len(tri)):
        a,b,c=tri[i]
        x1,y1,z1=q[a]
        x2,y2,z2=q[b]
        x3,y3,z3=q[c]
        left=max(0,int(np.ceil(min(x1,x2,x3))))
        right=min(w-1,int(np.floor(max(x1,x2,x3))))
        top=max(0,int(np.ceil(min(y1,y2,y3))))
        bottom=min(h-1,int(np.floor(max(y1,y2,y3))))
        det=(x2-x1)*(y3-y1)-(y2-y1)*(x3-x1)
        if abs(det)<1e-10:continue
        for y in range(top,bottom+1):
            for x in range(left,right+1):
                u=((x-x1)*(y3-y1)-(y-y1)*(x3-x1))/det
                v=((y-y1)*(x2-x1)-(x-x1)*(y2-y1))/det
                if u>=0 and v>=0 and u+v<=1:
                    depth=z1+u*(z2-z1)+v*(z3-z1)
                    if depth<z[y,x]:z[y,x]=depth
    return z
def project(p,m,w,h):
    pts=np.c_[p,np.ones(len(p))]@m.T
    xyz=pts[:,:3]/pts[:,3,None]
    xyz[:,0]=(xyz[:,0]+1)*w*.5-.5
    xyz[:,1]=(1-xyz[:,1])*h*.5-.5
    return xyz
def geometry(layout):
    v=[];tri=[];k=0
    for n in layouts[layout]:
        a,b=torus(np.array(n),48//len(layouts[layout]))
        v.append(a);tri.append(b+k);k+=len(a)
    return np.vstack(v),np.vstack(tri)
def run(f,variants,w=640):
    h=w*9//16
    d=json.load(open('pose'+str(f)+'.json'))
    points=[];tri=[];k=0
    for obj in d['objects']:
        v=np.array(obj['pos']).reshape(-1,3)
        points.append(v);tri.append(np.array(obj['tri']).reshape(-1,3)+k)
        k+=len(v)
    p,t=np.vstack(points),np.vstack(tri)
    result=[]
    for c in d['cameras']:
        m=np.array(c['view']).reshape(4,4).T
        depth=raster(project(p,m,w,h),t,w,h)
        eye=np.array(c['eye'])
        a=np.array(d['anchors'])
        v=np.array([a[1]*.82+a[0]*.18,a[1]*.31+a[2]*.69,a[0]])-eye
        def smooth(x):
            x=np.clip(x,0,1)
            return x*x*(3-2*x)
        back=.205+.795*smooth(((eye[2]/np.linalg.norm(eye-[0,1,0]))+.91)/1.03)
        body=np.isfinite(depth)
        for name,origin,radius in variants:
            v,b=geometry(name)
            v=v*radius+np.array(d['centers'][origin])
            z=raster(project(v,m,w,h),b,w,h)
            pixels=np.isfinite(z)
            ahead=pixels & body & (z<depth)
            covered=np.count_nonzero(ahead)
            outside=np.count_nonzero(pixels&~body)
            y,x=np.nonzero(ahead)
            clip=np.stack([(x+.5)*2/w-1,1-(y+.5)*2/h,z[y,x],np.ones(len(x))],axis=1)
            world=clip@np.linalg.inv(m).T
            ray=world[:,:3]/world[:,3,None]-eye
            mag=np.linalg.norm(ray,axis=1)
            ray=ray/mag[:,None]
            dist=np.min([np.linalg.norm(np.cross(ray,focus),axis=1) for focus in v],axis=0)
            front=smooth(((ray@v[0])-mag-.012)/.208)
            transmission=1-front*.98*(1-smooth((dist-.13)/.34))
            aged=(f-303)/14.4
            gain=.30*(1-aged**2)*back*float(d['nova'])
            opacity=transmission*gain
            result.append(dict(frame=f,view=c['name'],layout=name,origin=origin,radius=radius,
                effectivePct=float(100*opacity.sum()/body.sum()),strongPct=float(100*(opacity>.18).sum()/body.sum()),overlapPct=float(100*covered/body.sum()),outsidePct=float(100*outside/(w*h)),
                visiblePct=float(100*(outside+covered)/(w*h)),actor=int(body.sum()),covered=int(covered)))
    return result

rows=[]
for f in [306,308,310,312,314,316]:
    age=(f-303)/14.4
    radius=1.4*(.3+10*np.sqrt(age))/10.3
    rows+=run(f,[(name,1,radius) for name in ['single','orthogonal']])
Path('timed.json').write_text(json.dumps(rows))
r=1.4*(.3+10*np.sqrt(7/14.4))/10.3
Path('resolution.json').write_text(json.dumps(run(310,[(name,1,r) for name in ['single','orthogonal']],1280)))
for f in [306,308,310,312,314,316]:
 for name in ['single','orthogonal']:
    a=[r for r in rows if r['frame']==f and r['layout']==name]
    print(f,name,round(a[0]['radius'],3),[(k,round(a[0][k],2),round(max(r[k] for r in a[1:]),2)) for k in ['overlapPct','effectivePct','strongPct','outsidePct']])
