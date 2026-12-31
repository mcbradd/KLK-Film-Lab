import json
from pathlib import Path
from rings import *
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
        body=np.isfinite(depth)
        for name,origin,radius in variants:
            v,b=geometry(name)
            v=v*radius+np.array(d['centers'][origin])
            z=raster(project(v,m,w,h),b,w,h)
            pixels=np.isfinite(z)
            ahead=pixels & body & (z<depth)
            covered=np.count_nonzero(ahead)
            outside=np.count_nonzero(pixels&~body)
            result.append(dict(frame=f,view=c['name'],layout=name,origin=origin,radius=radius,
                overlapPct=float(100*covered/body.sum()),outsidePct=float(100*outside/(w*h)),
                visiblePct=float(100*(outside+covered)/(w*h)),actor=int(body.sum()),covered=int(covered)))
    return result
if __name__=='__main__':
    variants=[(name,origin,radius) for name in ['single','orthogonal'] for origin in [1] for radius in [1.]]
    rows=run(310,variants)
    Path('peak.json').write_text(json.dumps(rows))
    for variant in variants:
        a=[r for r in rows if (r['layout'],r['origin'],r['radius'])==variant]
        print(variant,'direct',round(a[0]['overlapPct'],2),round(a[0]['outsidePct'],2),'fit max',round(max(r['overlapPct'] for r in a[1:]),2),'min outside',round(min(r['outsidePct'] for r in a[1:]),2))
