from common import *
angles=Rotation.from_matrix(rot[:,k-1].transpose(0,2,1)@rot[:,k]).magnitude()*180/np.pi
drive=np.clip((angles-110)/15,0,1)
drive=drive**2*(3-2*drive)
ids=np.flatnonzero(drive>0)
poses=[]
for i in ids:
 m=transforms[i]
 z=np.einsum('nkij,nk->nij',m[ji],wt)
 base=np.einsum('nij,nj->ni',z,xyz)
 pairs=intersections(base)
 locked=np.unique(weld[np.array(list(pairs)).ravel()]) if pairs else []
 print(i,round(float(angles[i]),1),len(pairs),len(set(locked)&set(inv[p].ravel())))
 poses.append((base,z[:,:,:3],pairs,locked))
