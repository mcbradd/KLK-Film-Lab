from pathlib import Path
from scipy.ndimage import gaussian_filter1d
import sys,numpy as np,json
root=Path(sys.argv[1])
def load(name):
 return np.array(json.loads((root/name).read_bytes())['rows'])
centers=load('centers.json')
# Smooth the displacement relative to the existing travelling pivot.
delta=gaussian_filter1d(centers[:,4:7]-centers[:,1:4],6,axis=0,mode='nearest')
new=centers[::2,1:4]+delta[::2]
r=np.ones(361)
if len(sys.argv)>2:
 frames,need=load('radius.json').T
 # Limit the radius slope on both sides of a fast sweep. Include half keys.
 bound=need*1.075
 raw=(bound[:,None]-.034*np.maximum(0,abs(frames[:,None]-np.arange(361))-.5)).max(0)
 smooth=gaussian_filter1d(raw,2,mode='nearest')
 deficit=bound-np.interp(frames,np.arange(361),smooth)
 r=smooth+np.maximum(0,(deficit[:,None]*np.exp(-.5*((frames[:,None]-np.arange(361))/3)**2)).max(0))+.003
 print('range',r.min(),r.max(),'step',abs(np.diff(r)).max(),'margin',min(np.interp(frames,np.arange(361),r)-need))
(root/'fit.json').write_text(json.dumps(np.column_stack((new,r)).round(6).tolist(),separators=(',',':')))
