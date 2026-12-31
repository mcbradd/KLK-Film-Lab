from fit import *
q=np.load('con25.npy')
def full(weights,f):
 return np.einsum('kij,vkj->vi',m[f*4],weights[:,:,None]*np.c_[p,np.ones(len(p))][:,None,:])
def proj(v):
 ang=np.deg2rad(-25)
 eye=np.array([-6,1448,10])+730*np.array([0,np.sin(ang),np.cos(ang)])
 vec=v-eye
 r=np.array([0,np.cos(ang),-np.sin(ang)])
 z=-vec@np.array([0,np.sin(ang),np.cos(ang)])
 return np.c_[960+vec[:,0]*540/np.tan(np.deg2rad(13.5))/z,540-vec@r*540/np.tan(np.deg2rad(13.5))/z,z]
